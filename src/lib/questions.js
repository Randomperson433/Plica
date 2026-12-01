import { TPM, NAME, baseTicks, shuffle } from './engine'

export function tokenName(t, era) {
  const color = t.col ? (era === 'black' ? 'red ' : 'black ') : ''
  return `${color}${NAME[t.k]}${t.rest ? ' rest' : ''}${t.dot ? ' + dot' : ''}`
}

const ALL = [1, 2, 3, 4, 6, 8, 12].map(m => m * TPM)
// (5, 9 and 10 minims appear only when a passage needs them)
// fractional values (triplets, proportions) join the pool when a passage needs them
const FRAC = [1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 4 / 3, 3 / 2, 8 / 3].map(m => m * TPM)

// Palette: every value needed, plus a few plausible distractors
export function paletteFor(answer, tokens, extra = []) {
  const need = new Set(answer.filter((_, k) => !tokens[k].rest))
  const pool = [...ALL, ...(answer.some(v => v % TPM) ? FRAC : [])]
  const near = pool.filter(v => !need.has(v)).sort((a, b) => {
    const d = x => Math.min(...[...need].map(n => Math.abs(Math.log(x / n))))
    return d(a) - d(b)
  })
  const vals = new Set([...need, ...extra])
  for (const v of near) { if (vals.size >= Math.max(5, need.size + 2)) break; vals.add(v) }
  return [...vals].sort((a, b) => a - b)
}

export function barsFor(res, mens, unitKind = 'B') {
  const unit = baseTicks(unitKind, mens)
  const bars = new Set()
  let acc = 0
  res.vals.forEach((v, k) => { acc += v; if (acc % unit === 0 && k < res.vals.length - 1) bars.add(k) })
  return bars
}

export function transcribeQuestion({ gen, era, prompt, tag, prefix, unitKind, explanation }) {
  const { tokens, mens, res } = gen
  return {
    kind: 'transcribe', tag, prompt, tokens, prefix,
    answer: res.vals,
    why: res.why,
    names: tokens.map(t => tokenName(t, era)),
    palette: paletteFor(res.vals, tokens),
    bars: barsFor(res, mens, unitKind),
    explanation,
  }
}

export function mc(prompt, correct, wrongs, extra = {}) {
  const options = shuffle([{ label: correct, correct: true }, ...wrongs.map(w => ({ label: w }))])
  return { kind: 'mc', prompt, options, ...extra }
}

// turn a bank of question factories into a make(i) function without repeats
export function fromBank(bank) {
  let order = shuffle(bank.map((_, k) => k)), pos = 0
  return () => {
    if (pos >= order.length) { order = shuffle(order); pos = 0 }
    return bank[order[pos++]]()
  }
}
