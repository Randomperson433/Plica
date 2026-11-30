// ─── Proportions ─────────────────────────────────────────────────────────────
// Passages are built from small cells that each fill one brevis (one tempus)
// of the governing mensuration, with their values fixed in advance, so every
// question has one defensible answer. A proportion scales every value:
// under p/q, p notes take the time of q notes of the same kind at integer
// valor, so each lasts q/p as long. Following Tinctoris, the proportion does
// not change the mensuration (O stays O: breves stay perfect), and successive
// proportions in one voice multiply (cumulative), unless a question says it
// follows the older integer-valor convention.
import { TPM, MENS, pick } from './engine.js'

// ── arithmetic ──
export const gcd = (a, b) => (b ? gcd(b, a % b) : a)
export const reduce = ([p, q]) => { const g = gcd(p, q); return [p / g, q / g] }
export const mul = (a, b) => reduce([a[0] * b[0], a[1] * b[1]])
export const inv = ([p, q]) => [q, p]
export const same = (a, b) => a[0] * b[1] === a[1] * b[0]
export const fmt = ([p, q]) => (q === 1 ? `${p}` : `${p}/${q}`)
// as written in the sources Tinctoris approved of: always two numerals
export const sig = ([p, q]) => `${p}/${q}`

// Latin names (Tinctoris, Proportionale I–II; Gaffurius IV)
const ORD = { 2: 'altera', 3: 'tertia', 4: 'quarta', 5: 'quinta', 6: 'sexta', 7: 'septima', 8: 'octava' }
const MULT = { 1: '', 2: 'dupla', 3: 'tripla', 4: 'quadrupla', 5: 'quintupla', 6: 'sextupla' }
const PART = { 2: 'bi', 3: 'tri', 4: 'quadri' }
const ORDPL = { 3: 'tertias', 4: 'quartas', 5: 'quintas', 7: 'septimas', 8: 'octavas' }

export function latinName(r) {
  const [p0, q0] = reduce(r)
  const sub = p0 < q0
  const [p, q] = sub ? [q0, p0] : [p0, q0]
  let name
  if (p === q) name = 'aequalitas'
  else if (q === 1) name = MULT[p] || `${p}:1`
  else {
    const n = Math.floor(p / q), k = p % q
    const mult = n > 1 ? MULT[n] + ' ' : ''
    if (k === 1) name = `${mult}sesqui${ORD[q]}`
    else name = `${mult}super${PART[k] || k}partiens ${ORDPL[q] || q}`
  }
  return sub ? 'sub' + name : name
}

export function genus(r) {
  const [p0, q0] = reduce(r)
  const [p, q] = p0 < q0 ? [q0, p0] : [p0, q0]
  if (q === 1) return 'multiplex'
  const n = Math.floor(p / q), k = p % q
  if (n === 1) return k === 1 ? 'superparticular' : 'superpartient'
  return k === 1 ? 'multiplex superparticular' : 'multiplex superpartient'
}

// ── cells (one brevis of the governing mensuration, values in minims) ──
// k: value; v: minims at integer valor; col: blackened (white notation)
const n = (k, v, extra = {}) => ({ k, v, ...extra })
const CELLS = {
  // C: B = 2 S = 4 M
  C: [
    [n('B', 4)],
    [n('S', 2), n('S', 2)],
    [n('S', 2), n('M', 1), n('M', 1)],
    [n('M', 1), n('M', 1), n('S', 2)],
    [n('S', 3, { dot: true }), n('M', 1)],
    [n('S', 2), n('S', 2, { rest: true })],
  ],
  // O: B = 3 S = 6 M (cells always fill a whole perfect brevis)
  O: [
    [n('B', 6)],
    [n('S', 2), n('S', 2), n('S', 2)],
    [n('S', 2), n('S', 2), n('M', 1), n('M', 1)],
    [n('M', 1), n('M', 1), n('S', 2), n('S', 2)],
    [n('S', 2), n('M', 1), n('M', 1), n('S', 2)],
  ],
  // C·: B = 2 S = 6 M (perfect semibreves)
  Cd: [
    [n('B', 6)],
    [n('S', 3), n('S', 3)],
    [n('S', 3), n('M', 1), n('M', 1), n('M', 1)],
  ],
}

const STEPS = [0, 1, -1, 2, -2, 3, -3, 1, -1]
function addPitches(tokens, start = 4) {
  let y = start
  for (const t of tokens) {
    if (t.rest) continue
    y = Math.max(1, Math.min(7, y + pick(STEPS)))
    t.y = y
  }
  return tokens
}

function cells(mensId, count, simple) {
  const pool = simple ? CELLS[mensId].slice(0, 3) : CELLS[mensId]
  const out = []
  for (let i = 0; i < count; i++) out.push(...pick(pool).map(c => ({ ...c })))
  // never start a cell list with a rest, never two rests in a row
  return out.filter((t, i, a) => !(t.rest && (i === 0 || a[i - 1].rest)))
}

// How many cells (breves) must a section under running ratio r contain so
// that it ends on a whole brevis of integer valor? (cells × q / p integer)
function cellsFor(r, base = 1) {
  const [p] = reduce(r)
  return p * base
}

// Build a passage. sections: [{ sign: '3/2' | null, rel: [p,q] (as written),
//   run: [p,q] (running ratio vs integer valor), cells }]
function build(mensId, sections, opts = {}) {
  const tokens = [], vals = [], inserts = {}, factors = []
  for (const sec of sections) {
    const list = cells(mensId, sec.cells, opts.simple)
    if (sec.sign) inserts[tokens.length] = [{ type: 'sign', sign: sec.sign }]
    for (const t of list) {
      tokens.push({ k: t.k, rest: t.rest, dot: t.dot, col: t.col, void: t.void, flag: t.flag })
      const [p, q] = sec.run
      vals.push(t.v * TPM * q / p)
      factors.push(sec.run)
    }
  }
  addPitches(tokens)
  return { tokens, vals, inserts, factors }
}

// bars at each whole brevis of integer valor
export function barsAt(vals, unitMinims) {
  const unit = unitMinims * TPM, bars = new Set()
  let acc = 0
  vals.forEach((v, k) => { acc += v; if (Math.abs(acc / unit - Math.round(acc / unit)) < 1e-9 && k < vals.length - 1) bars.add(k) })
  return bars
}

// check every section ends on a whole brevis of integer valor
function aligned(vals, unitMinims, sectionEnds) {
  let acc = 0
  return vals.every((v, k) => {
    acc += v
    return !sectionEnds.has(k) || Math.abs(acc / (unitMinims * TPM) - Math.round(acc / (unitMinims * TPM))) < 1e-9
  })
}

// ── generators ──

// A single proportion, then a return to integer valor (by the inverse or by
// restating the sign)
export function genSingle(level = 'easy', mensPool = ['C', 'O']) {
  for (let tries = 0; tries < 50; tries++) {
    const mensId = pick(mensPool)
    const mens = MENS[mensId]
    const R = level === 'easy' ? [[2, 1], [3, 2]] : [[2, 1], [3, 1], [3, 2], [4, 3]]
    const r = pick(R)
    const back = pick(['inverse', 'sign'])
    const secs = [
      { sign: null, run: [1, 1], cells: pick([1, 2]) },
      { sign: sig(r), rel: r, run: r, cells: cellsFor(r) },
    ]
    if (level !== 'easy' || Math.random() < 0.5) {
      secs.push({ sign: back === 'inverse' ? sig(inv(r)) : mens.sign, rel: inv(r), run: [1, 1], cells: 1 })
    }
    const out = finish(mensId, secs, { simple: level === 'easy' })
    if (out) return { ...out, r, back: secs.length > 2 ? back : null }
  }
  throw new Error('genSingle failed')
}

// Two proportions in a row. Cumulative (Tinctoris): the second multiplies the
// first. Integer valor (older practice): each counts from the start.
export function genChain(convention = 'cumulative', mensPool = ['C', 'O']) {
  const CH = [[[3, 2], [2, 1]], [[2, 1], [3, 2]], [[3, 2], [2, 3]], [[2, 1], [1, 2]], [[4, 3], [3, 2]], [[3, 1], [1, 3]], [[2, 1], [3, 1]]]
  for (let tries = 0; tries < 80; tries++) {
    const mensId = pick(mensPool)
    const [a, b] = pick(CH)
    const runB = convention === 'cumulative' ? mul(a, b) : b
    if (runB[0] / runB[1] > 6 || runB[1] / runB[0] > 2) continue // keep values drawable
    const secs = [
      { sign: null, run: [1, 1], cells: 1 },
      { sign: sig(a), rel: a, run: a, cells: cellsFor(a) },
      { sign: sig(b), rel: b, run: runB, cells: cellsFor(runB) },
    ]
    const out = finish(mensId, secs, { simple: true })
    if (out) return { ...out, a, b, runB, convention }
  }
  throw new Error('genChain failed')
}

function finish(mensId, secs, opts) {
  const mens = MENS[mensId]
  const g = build(mensId, secs, opts)
  // every token must have a modern value we can draw; every section must end
  // on a whole brevis of integer valor
  const ends = new Set()
  const unitMinims = mens.t * mens.p
  const starts = Object.keys(g.inserts).map(Number).sort((a, b) => a - b)
  starts.forEach(st => { if (st > 0) ends.add(st - 1) })
  ends.add(g.vals.length - 1)
  if (!aligned(g.vals, unitMinims, ends)) return null
  if (g.vals.some(v => !drawable(v))) return null
  if (g.tokens.length > 16) return null
  return { mensId, mens, ...g, bars: barsAt(g.vals, unitMinims) }
}

const DRAW = [1 / 3, 1 / 2, 2 / 3, 3 / 4, 1, 4 / 3, 3 / 2, 2, 8 / 3, 3, 4, 16 / 3, 6, 8, 12]
export const drawable = v => DRAW.some(d => Math.abs(d * TPM - v) < 1e-6)

// Black notation: void red minims at 4:3 (each worth ¾ of a minim), as in
// Senleches. In C· four of them fill a perfect semibreve. Expert passages add
// flagged void red minims (a further 3:2, so ½ minim each), as in the Modena
// copy of En attendant esperance.
export function genVoid(level = 'medium') {
  const V = { k: 'M', v: 3 / 4, col: true, void: true }
  const F = { k: 'M', v: 1 / 2, col: true, void: true, flag: true }
  const groups = level === 'expert'
    ? [[V, V, V, V], [V, V, F, F, F], [F, F, F, V, V], [V, F, F, F, V]]
    : [[V, V, V, V]]
  const S = { k: 'S', v: 3 }, B = { k: 'B', v: 6 }, Mn = { k: 'M', v: 1 }
  const cellsP = [
    () => [B],
    () => [S, S],
    () => [S, ...pick(groups)],
    () => [...pick(groups), S],
    () => [S, Mn, Mn, Mn],
  ]
  for (let tries = 0; tries < 50; tries++) {
    const list = []
    const count = level === 'expert' ? 3 : 2
    for (let i = 0; i < count; i++) list.push(...pick(cellsP)())
    if (!list.some(t => t.void)) continue
    if (level === 'expert' && !list.some(t => t.flag)) continue
    if (list.length > 16) continue
    const tokens = addPitches(list.map(t => ({ k: t.k, col: t.col, void: t.void, flag: t.flag })))
    const vals = list.map(t => t.v * TPM)
    return { mensId: 'Cd', mens: MENS.Cd, tokens, vals, inserts: {}, bars: barsAt(vals, 6) }
  }
  throw new Error('genVoid failed')
}

// Black notation: a section under Ↄ (sesquitertia, 4:3 at the minim, the most
// common ars subtilior proportion sign per Hufnagel), then back to C.
export function genReversedC() {
  for (let tries = 0; tries < 50; tries++) {
    const secs = [
      { sign: null, run: [1, 1], cells: 1 },
      { sign: 'D', rel: [4, 3], run: [4, 3], cells: 4 },
      { sign: 'C', rel: [3, 4], run: [1, 1], cells: 1 },
    ]
    const out = finish('C', secs, { simple: true })
    if (out) return { ...out, r: [4, 3] }
  }
  throw new Error('genReversedC failed')
}

// Tinctoris's blackened minims (Proportionale I.6) in white notation under C:
// two black minims in the time of one = dupla; three in the time of two =
// sesquialtera.
export function genBlackMinims() {
  const D = { k: 'M', v: 1 / 2, col: true }, T = { k: 'M', v: 2 / 3, col: true }
  const cellsB = [
    () => [{ k: 'S', v: 2 }, { k: 'M', v: 1 }, D, D],
    () => [D, D, { k: 'M', v: 1 }, { k: 'S', v: 2 }],
    () => [{ k: 'S', v: 2 }, T, T, T],
    () => [T, T, T, { k: 'S', v: 2 }],
    () => [{ k: 'B', v: 4 }],
    () => [{ k: 'S', v: 2 }, { k: 'S', v: 2 }],
  ]
  for (let tries = 0; tries < 50; tries++) {
    const list = [...pick(cellsB.slice(0, 4))(), ...pick(cellsB)()]
    const tokens = addPitches(list.map(t => ({ k: t.k, col: t.col })))
    const vals = list.map(t => t.v * TPM)
    return { mensId: 'C', mens: MENS.C, tokens, vals, inserts: {}, bars: barsAt(vals, 4) }
  }
  throw new Error('genBlackMinims failed')
}
