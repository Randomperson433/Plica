// Independent check of every coloration exercise the generator can make.
// A separate, plain implementation of the rules (Apel / Muris / Tinctoris),
// compared against the engine on many random passages, plus sanity checks on
// what the player sees (modern values exist, palette has every answer, bars).
import { genColoration, MENS, TPM, baseTicks } from '../src/lib/engine.js'
import { paletteFor } from '../src/lib/questions.js'
import { hasModern } from '../src/lib/modern.jsx'

const RANK = { L: 0, B: 1, S: 2, M: 3 }
const KIND = ['L', 'B', 'S', 'M']

function reference(tokens, mens) {
  const base = k => ({ M: 1, S: mens.p, B: mens.p * mens.t, L: mens.p * mens.t * (mens.m || 2) })[k]
  const v = tokens.map(t => base(t.k) * (t.col ? 2 / 3 : 1))
  const imp = tokens.map(() => 0)
  const altered = tokens.map(() => false)
  const levels = []
  if (mens.p === 3) levels.push(2)
  if (mens.t === 3) levels.push(1)
  for (const R of levels) {
    const unit = base(KIND[R + 1])
    const anchors = [-1, ...tokens.flatMap((t, i) => (RANK[t.k] <= R ? [i] : [])), tokens.length]
    const canImp = i => i >= 0 && i < tokens.length && !tokens[i].rest && !tokens[i].col && RANK[tokens[i].k] === R && imp[i] === 0
    for (let a = 0; a < anchors.length - 1; a++) {
      const x = anchors[a], y = anchors[a + 1]
      let sum = 0
      for (let i = x + 1; i < y; i++) sum += v[i]
      const u = sum / unit
      if (Math.abs(u - Math.round(u)) > 1e-9) return { bad: `span after ${x} is ${u} units` }
      const n = Math.round(u)
      if (n === 0 || n === 3) continue
      if (n > 3 && n % 3 === 0) { if (canImp(x) || canImp(y)) return { bad: `ambiguous ${n} units` }; continue }
      const r = n % 3
      if (r === 1) {
        if (canImp(x)) { v[x] -= unit; imp[x]++ } else if (canImp(y)) { v[y] -= unit; imp[y]++ } else return { bad: 'nothing to imperfect' }
      } else {
        // two units: alter the second if it is a single plain small note and a large note or rest follows
        const last = y - 1
        const single = n === 2 && last > x && !tokens[last].rest && !tokens[last].col && tokens[last].k === KIND[R + 1] &&
          Math.abs(v[last] - unit) < 1e-9 && y < tokens.length
        const singleLast = last > x && !tokens[last].rest && !tokens[last].col && tokens[last].k === KIND[R + 1] && Math.abs(v[last] - unit) < 1e-9 && y < tokens.length
        // n = 2, or the group before can't be imperfected (it closes a perfection,
        // like a dot): the second of the last two is altered
        if (single || (!canImp(x) && singleLast)) { v[last] *= 2; altered[last] = true } else if (canImp(x) && canImp(y)) { v[x] -= unit; v[y] -= unit; imp[x]++; imp[y]++ } else return { bad: 'two units, nothing to do' }
      }
    }
  }
  return { v }
}

// a colored run must start and end on a boundary of the colored value's
// own grouping (the semibrevis for colored semibreves, etc.)
function alignment(tokens, vals, mens) {
  const pos = []; let acc = 0
  vals.forEach(x => { pos.push(acc); acc += x })
  const B = baseTicks('B', mens)
  if (acc % B !== 0) return 'does not end on a whole tempus'
  let i = 0
  while (i < tokens.length) {
    if (!tokens[i].col) { i++; continue }
    let j = i; let len = 0
    while (j < tokens.length && tokens[j].col) { len += vals[j]; j++ }
    const big = Math.min(...tokens.slice(i, j).map(t => RANK[t.k]))
    const grid = baseTicks(KIND[big] === 'L' ? 'L' : KIND[big + 1] || 'M', mens) // smallest unit the run must fill
    if (pos[i] % grid !== 0 || len % grid !== 0) return `colored run at ${i} off the grid`
    i = j
  }
  return null
}

let total = 0, problems = 0
const tally = {}
for (const diff of ['easy', 'medium', 'expert']) {
  for (const id of ['O', 'C', 'Cd', 'Od']) {
    if (diff !== 'expert' && id === 'Od') continue
    for (let k = 0; k < 10000; k++) {
      const g = genColoration(diff, id)
      if (!g) { problems++; console.log('NO PASSAGE', diff, id); break }
      total++
      const key = `${diff}/${id}`; tally[key] = (tally[key] || 0) + 1
      const ref = reference(g.tokens, g.mens)
      const eng = g.res.vals.map(x => x / TPM)
      const show = () => g.tokens.map((t, i) => `${t.rest ? t.k.toLowerCase() : t.k}${t.col ? '*' : ''}=${+eng[i].toFixed(2)}`).join(' ')
      const fail = msg => { problems++; if (problems < 400) console.log(key, msg, '|', show()) }
      if (ref.bad) { fail('reference rejects: ' + ref.bad); continue }
      if (ref.v.some((x, i) => Math.abs(x - eng[i]) > 1e-9)) { fail('values differ, reference: ' + ref.v.map(x => +x.toFixed(2)).join(' ')); continue }
      const al = alignment(g.tokens, g.res.vals, g.mens)
      if (al) { fail(al); continue }
      const bad = g.res.vals.filter((x, i) => !g.tokens[i].rest && !hasModern(x))
      if (bad.length) { fail('no modern value for ' + bad.map(x => x / TPM)); continue }
      const pal = paletteFor(g.res.vals, g.tokens)
      if (g.res.vals.some((x, i) => !g.tokens[i].rest && !pal.includes(x))) fail('palette missing an answer')
      if (!g.tokens.some(t => t.col)) fail('no colored notes')
    }
  }
}
console.log(tally)
console.log(`${total} passages checked, ${problems} problems`)
