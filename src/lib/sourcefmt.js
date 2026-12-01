// ─── Plain-text format for real-source excerpts ──────────────────────────────
// One file per piece. Header lines (key: value), then one block per staff,
// each starting with a line "[excerpt]". See src/data/sources/README.md.
//
// Notes:  <pitch><value>   e.g. D4Sb  Bb3M  F#3Br  G3L
// Rests:  br  l  sb  m     (lower case, no pitch)
// Values: Mx (maxima)  L  Br  Sb  M  Sm (semiminima)  Fu (fusa); rests l br sb m sm fu
// Extras: "|" on its own is an editor's tempus boundary (not drawn);
//         a trailing "." is a dot after the note; a trailing "*" makes it
//         colored (red in black notation); "[" and "]" wrap a ligature; a
//         trailing "~" joins a note to the next one in an oblique; "^" or "_"
//         right after the value makes it a plica, ascending or descending
//         (e.g. C4Br_ is a plica brevis descendens).
import { parse, TPM, baseTicks, isPerfectLevel } from './engine.js'
import { computeAnswer } from './ligature.js'

const VAL = { Mx: 'X', L: 'L', Br: 'B', Sb: 'S', Sm: 'SM', Fu: 'FU', M: 'M', l: 'L', br: 'B', sb: 'S', sm: 'SM', fu: 'FU', m: 'M' }
const LETTERS = 'cdefgab'

// A stroke (C|, O|, or ¢ / ⦶) is diminution: a tempo sign. The note values
// and the 1:4 transcription are the same as without it.
export function mensFromCode(code, modus) {
  const c = code.trim().replace('·', '.').replace('⊙', 'O.').replace('¢', 'C|').replace('⦶', 'O|')
  const t = c.startsWith('O') ? 3 : 2
  const p = c.includes('.') ? 3 : 2
  const cut = c.includes('|')
  const m = /perf/i.test(modus || '') ? 3 : 2
  const names = { '3,2': 'tempus perfectum, prolatio minor', '2,2': 'tempus imperfectum, prolatio minor', '3,3': 'tempus perfectum, prolatio maior', '2,3': 'tempus imperfectum, prolatio maior' }
  const symbol = cut ? { '3,2': '⦶', '2,2': '¢' }[`${t},${p}`] : { '3,2': 'O', '2,2': 'C', '3,3': '⊙', '2,3': 'C·' }[`${t},${p}`]
  if (!symbol) throw new Error(`mensuration "${code}": a stroke only goes with O or C here`)
  const name = names[`${t},${p}`] + (cut ? ', diminished' : '')
  return { m, t, p, cut, sign: (t === 3 ? 'O' : 'C') + (p === 3 ? '.' : '') + (cut ? '|' : ''), symbol, name, label: `${name} (${symbol})${m === 3 ? ', modus perfectus' : ''}` }
}

function clefInfo(code, lines = 5) {
  const m = /^([CFG])(\d)$/i.exec(code.trim())
  if (!m) throw new Error(`clef "${code}": use a letter and a staff line counted from the bottom, e.g. C4 or F5`)
  const shape = m[1].toUpperCase(), line = Number(m[2])
  const ref = shape === 'C' ? 4 * 7 : shape === 'F' ? 3 * 7 + 3 : 4 * 7 + 4
  return { shape, line, ref, lines }
}

const diatonic = (letter, oct) => oct * 7 + LETTERS.indexOf(letter.toLowerCase())
const yFor = (clef, d) => (clef.lines - clef.line) * 2 - (d - clef.ref)

function parseNotes(str, clef) {
  const out = []
  let inLig = false
  let pending = null
  for (const raw of str.trim().split(/\s+/)) {
    let w = raw
    // "|": an editor's tempus boundary after the previous note. The engine
    // reads it like a dot of division, but nothing is drawn.
    if (w === '|') {
      const prev = out[out.length - 1]
      if (!prev || prev.dot) throw new Error('"|" must follow an undotted note or rest')
      prev.dot = true; prev.hiddenDot = true
      continue
    }
    const open = w.startsWith('['); if (open) { w = w.slice(1); inLig = true }
    const close = w.endsWith(']'); if (close) w = w.slice(0, -1)
    // a sign on its own (e.g. "Bb3"): drawn just before the next note or rest, where the scribe put it
    const lone = /^([A-Ga-g])([#bn])(-?\d)$/.exec(w)
    if (lone) { pending = { acc: lone[2], y: yFor(clef, diatonic(lone[1], Number(lone[3]))) }; continue }
    const m = /^(?:([A-Ga-g])([#bn]?)(-?\d))?(Mx|Br|br|Sb|sb|Sm|sm|Fu|fu|L|l|M|m)([\^_]?)(\.?)(\*?)(~?)$/.exec(w)
    if (!m) throw new Error(`can't read "${raw}"`)
    const [, letter, acc, oct, val, plica, dot, col, obl] = m
    const t = { k: VAL[val] }
    if (val[0] === val[0].toLowerCase() && val !== 'Mx') {
      if (letter) throw new Error(`"${raw}": rests take no pitch (use lower case only)`)
      t.rest = true
    } else {
      if (!letter) throw new Error(`"${raw}": notes need a pitch, e.g. D4${val}`)
      t.d = diatonic(letter, Number(oct))
      t.y = yFor(clef, t.d)
      t.pitch = letter.toUpperCase() + (acc === 'n' ? '' : acc || '') + oct
      if (acc) t.acc = acc
    }
    if (pending) { t.preAcc = pending; pending = null }
    if (plica) {
      if (t.rest || !['L', 'B'].includes(t.k)) throw new Error(`"${raw}": only longae and breves take a plica`)
      t.plica = plica === '^' ? 'up' : 'down'
    }
    if (dot) t.dot = true
    if (col) t.col = true
    if (obl) t.obl = true
    if (inLig) t.inLig = true
    if (open) t.ligStart = true
    if (close) { t.ligEnd = true; inLig = false }
    out.push(t)
  }
  return out
}

// Build a drawable ligature (same shape conventions as the Ligatures game) from
// written values and pitches. Returns null if the shape can't be expressed.
export function ligatureSpec(toks) {
  const n = toks.length
  if (n < 2) return null
  const notes = toks.map((t, i) => ({ dy: i ? t.y - toks[i - 1].y : 0 }))
  if (notes.slice(1).some(x => x.dy === 0)) return null
  const v = toks.map(t => t.k).join('')
  const spec = { notes, obliquePairs: [] }
  toks.forEach((t, i) => { if (t.obl && i < n - 1) spec.obliquePairs.push([i, i + 1]) })
  if (v[0] === 'S' && v[1] === 'S') spec.upStemFirst = true
  else if (v[0] === 'B' && notes[1].dy > 0) spec.downStemFirstLeft = true
  else if (v[0] === 'L' && notes[1].dy < 0) spec.downStemFirstLeft = true
  const last = v[n - 1], lastDy = notes[n - 1].dy
  const lastIsCop = spec.upStemFirst && n === 2
  if (!lastIsCop && !spec.obliquePairs.some(p => p[1] === n - 1)) {
    if (last === 'L' && lastDy < 0) spec.downStemLastRight = true
    if (last === 'B' && lastDy > 0) {
      spec.obliquePairs.push([n - 2, n - 1])
      if (n === 2 && v[0] === 'B') spec.downStemFirstLeft = true
    }
  }
  return computeAnswer(spec) === v ? spec : null
}

function header(lines) {
  const h = {}
  for (const l of lines) {
    const m = /^([a-z]+):\s*(.*)$/i.exec(l)
    if (m) h[m[1].toLowerCase()] = m[2].trim()
  }
  return h
}

export function parsePiece(text, fileName = '') {
  const blocks = text.replace(/\r/g, '').split(/^\s*\[excerpt\]\s*$/m)
  const strip = b => b.split('\n').map(l => l.replace(/\s+#.*$/, '').replace(/^#.*$/, '').trim()).filter(Boolean)
  const meta = header(strip(blocks[0]))
  const mens = mensFromCode(meta.mensuration || 'O', meta.modus)
  const era = /white/i.test(meta.notation || '') ? 'white' : 'black'
  const pieceId = fileName.replace(/^.*\//, '').replace(/\.txt$/, '')
  const raw = blocks.slice(1).map((b, i) => {
    const h = header(strip(b))
    const clef = clefInfo(h.clef || meta.clef || 'C4', Number(h.lines || meta.lines || 5))
    const tokens = parseNotes(h.notes || '', clef)
    const then = h.then ? parseNotes(h.then, clef) : []
    return { i, h, clef, tokens, then, voice: h.voice || 'Cantus' }
  })

  // parse each voice as one continuous line
  const byVoice = {}
  raw.forEach(e => (byVoice[e.voice] ||= []).push(e))
  const excerpts = []
  const errors = []
  for (const [voice, list] of Object.entries(byVoice)) {
    const all = list.flatMap(e => e.tokens)
    const tail = list[list.length - 1].then
    // a voice may have its own sign (mensuration canons, a tenor in ⊙ against O)
    const vh = list[0].h
    const vmens = vh.mensuration ? mensFromCode(vh.mensuration, vh.modus || meta.modus) : mens
    // augmentation / proportion against the other voices, e.g. "2" or "2/3"
    const scale = (([a, b = 1]) => Number(a) / Number(b))((vh.scale || '1').split('/'))
    const res = parse([...all, ...tail], vmens, { relaxed: true, lenient: true, partial: true, colorImperfect: /imperf/i.test(meta.coloration || '') })
    if (!res.ok) { errors.push(`${pieceId} · ${voice}: ${res.reason} (note ${res.at + 1})`); continue }
    const unit = baseTicks('B', vmens)
    let k = 0
    list.forEach((e, si) => {
      const n = e.tokens.length
      const answer = res.vals.slice(k, k + n).map(v => Math.round(v * scale))
      const why = res.why.slice(k, k + n)
      const unscored = new Set()
      const isLast = si === list.length - 1
      const endTick = res.pos[k + n - 1] + res.vals[k + n - 1]
      const lastK = e.tokens[n - 1].k
      const PARENT = { M: 'S', S: 'B', B: 'L', L: 'L' }
      const couldChange = !e.tokens[n - 1].col && (isPerfectLevel(lastK, vmens) || isPerfectLevel(PARENT[lastK], vmens))
      if (isLast && !tail.length && endTick % unit !== 0 && !e.tokens[n - 1].rest && couldChange) {
        unscored.add(n - 1)
        why[n - 1] = 'not scored: its value depends on what comes after this staff'
      }
      // ligatures
      const ligatures = []
      let startIdx = -1
      e.tokens.forEach((t, j) => {
        if (t.ligStart) startIdx = j
        if (t.ligEnd && startIdx >= 0) {
          const notes = e.tokens.slice(startIdx, j + 1)
          ligatures.push({ start: startIdx, end: j, spec: ligatureSpec(notes), values: notes.map(x => x.k) })
          startIdx = -1
        }
      })
      const tokens = e.tokens.map((t, j) => {
        const lig = ligatures.find(L => j >= L.start && j <= L.end)
        const out = { k: t.k, y: t.y }
        const keyAccs = (e.h.key ?? meta.key ?? '').split(/[\s,]+/).filter(Boolean).map(x => x.toUpperCase())
        if (t.acc && (t.acc === 'n' || !keyAccs.includes(t.pitch.replace(/-?\d+$/, '').toUpperCase()))) out.acc = t.acc
        if (t.rest) out.rest = true
        if (t.dot && !t.hiddenDot) out.dot = true
        if (t.col) out.col = true
        if (t.preAcc) out.preAcc = t.preAcc
        if (t.plica) {
          out.plica = t.plica
          why[j] = `${why[j] ? why[j] + '; ' : ''}plica ${t.plica === 'up' ? 'ascendens' : 'descendens'}: the stroke${t.k === 'L' ? 's (right one longer)' : 's (left one longer)'} add a passing note a step ${t.plica === 'up' ? 'above' : 'below'}, sung in the last part of the note. Its value comes out of this note, so the total is unchanged`
        }
        if (lig) out.lig = j === lig.start ? 'start' : j === lig.end ? 'end' : 'mid'
        return out
      })
      const difficulty = rateExcerpt(e.tokens, answer, why, res.pos.slice(k, k + n), vmens, ligatures, era, { scale, canon: !!vh.canon })
      excerpts.push({
        id: `${pieceId}-${voice.toLowerCase().replace(/\W+/g, '-')}-${si + 1}`,
        voice: voice + (list.length > 1 ? `, staff ${si + 1}` : ''),
        first: si === 0,
        mens: vmens, scale, canon: vh.canon || null,
        level: difficulty.label, difficulty,
        image: e.h.image || meta.image,
        link: e.h.link || meta.link,
        clef: e.clef, key: (e.h.key ?? meta.key ?? '').trim(),
        tokens, answer, why, unscored, ligatures,
        pitches: e.tokens.map(t => t.pitch),
      })
      k += n
    })
  }
  // mensuration canons: the readings of one written staff, in file order
  const groups = {}
  excerpts.forEach(ex => { if (ex.canon) (groups[ex.canon] ||= []).push(ex) })
  excerpts.forEach(ex => { if (ex.canon) ex.canonReadings = groups[ex.canon].filter(x => x.first).map(x => ({ voice: x.voice.replace(/, staff \d+$/, ''), mens: x.mens })) })
  return {
    id: pieceId,
    title: meta.title || pieceId, composer: meta.composer || '', genre: meta.genre || '',
    source: meta.source || '', credit: meta.credit || '', checked: /^y/i.test(meta.checked || ''),
    era,
    draft: /^y/i.test(meta.draft || ''),
    mens, excerpts, errors,
  }
}

// ─── Difficulty ──────────────────────────────────────────────────────────────
// Rated from what the staff actually asks of the reader: ligatures, context
// rules, coloration, syncopation, dots, plicae, mensuration and length.
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced', 'Expert']
export function rateExcerpt(tokens, answer, why, pos, mens, ligatures, era = 'black', extra = {}) {
  const Bt = baseTicks('B', mens), St = baseTicks('S', mens)
  const count = re => why.filter(w => re.test(w || '')).length
  const notes = tokens.filter(t => !t.rest).length
  const ligNotes = ligatures.reduce((a, L) => a + L.values.length, 0)
  const hardLig = ligatures.filter(L => L.values.length >= 3 || L.values.includes('L') || (L.spec && L.spec.obliquePairs?.length)).length
  const imp = count(/imperfected/), alt = count(/altered/)
  const colored = tokens.filter(t => t.col).length
  const shown = tokens.map(t => t.dot && !t.hiddenDot)
  // dots of addition (dotted minims in white notation) are routine; dots of division are not
  const addDots = shown.filter((d, j) => d && /dot of addition/.test(why[j] || '')).length
  const dots = shown.filter(Boolean).length - addDots
  // in black notation any dot needs working out; in white notation a dot of
  // addition (the dotted minim) is routine
  const hardDots = era === 'white' ? dots : dots + addDots
  const semi = tokens.filter(t => t.k === 'SM').length
  const fusae = tokens.filter(t => t.k === 'FU').length
  const plica = tokens.filter(t => t.plica).length
  let sync = 0
  tokens.forEach((t, j) => {
    if (t.rest || t.col) return
    if ((t.k === 'B' || t.k === 'L') && pos[j] % Bt !== 0) sync++
    else if (t.k === 'S' && pos[j] % St !== 0) sync++
  })
  // events per staff, damped for length so a long easy staff doesn't outrank
  // a short hard one; then fixed costs for the kinds of reading involved
  const events = ligatures.length * 0.8 + hardLig * 0.8 + ligNotes * 0.15 + imp * 0.9 + alt * 1.3 +
    Math.min(colored, 8) * 0.4 + Math.min(sync, 8) * 0.6 + hardDots * 0.8 + (era === 'white' ? addDots * 0.25 : 0) + plica * 1.5
  const kinds = (extra.canon ? 2 : 0) + (extra.scale && extra.scale !== 1 ? 2.5 : 0) + (colored ? 3 : 0) + (sync ? 2 : 0) + (plica ? 1.5 : 0) + (hardDots ? 1 : 0) +
    (mens.p === 3 ? 1.5 : 0) + ((mens.m || 2) === 3 ? 2 : 0)
  const score = events / Math.sqrt(Math.max(1, notes / 14)) + kinds + Math.min(notes, 40) / 20
  const reasons = []
  if (extra.canon) reasons.push('mensuration canon')
  if (extra.scale && extra.scale !== 1) reasons.push(extra.scale > 1 ? 'augmentation' : 'proportion')
  if (ligatures.length) reasons.push(`${ligatures.length} ligature${ligatures.length > 1 ? 's' : ''}`)
  if (imp + alt) reasons.push([imp && `${imp} imperfection${imp > 1 ? 's' : ''}`, alt && `${alt} alteration${alt > 1 ? 's' : ''}`].filter(Boolean).join(', '))
  if (colored) reasons.push('coloration')
  if (sync) reasons.push('syncopation')
  if (dots) reasons.push(`dot${dots > 1 ? 's' : ''} of division`)
  if (addDots) reasons.push(`dot${addDots > 1 ? 's' : ''} of addition`)
  if (semi) reasons.push('semiminimae')
  if (fusae) reasons.push('fusae')
  if (plica) reasons.push('plica')
  if ((mens.m || 2) === 3) reasons.push('perfect modus')
  if (mens.p === 3) reasons.push('major prolation')
  const i = score < 4.5 ? 0 : score < 8 ? 1 : score < 13 ? 2 : 3
  return { score: Math.round(score * 10) / 10, rank: i, label: LEVELS[i], reasons }
}

// key signature: "Bb" or "Bb Eb" → staff positions for the flats
export function keyPositions(key, clef) {
  if (!key) return []
  return key.split(/[\s,]+/).filter(Boolean).map(k => {
    const letter = k[0].toLowerCase(), acc = k.slice(1)
    let best = null
    for (let oct = 6; oct >= 0; oct--) {
      const y = yFor(clef, diatonic(letter, oct))
      if (y >= 0 && y <= (clef.lines - 1) * 2) { best = y; break }
    }
    return { y: best ?? 4, acc: acc === '#' ? '♯' : '♭' }
  })
}

export { TPM }
