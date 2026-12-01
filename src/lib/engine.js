// ─── Plica rules engine ──────────────────────────────────────────────────────
// Durations are integer "ticks": 1 minim = TPM ticks, so that colored values
// (two thirds of a minim, four thirds of a minim …) stay whole numbers.
//
// A token is { k: 'L'|'B'|'S'|'M'|'SM'|'FU', rest?, dot?, col?, y? }
//   k    note kind (longa, brevis, semibrevis, minima, semiminima, fusa)
//   rest true if it is a rest of that value
//   dot  a punctus written after the token
//   col  colored (red in black notation, blackened in white notation)
// A mensuration is { m, t, p } — modus, tempus, prolatio — each 2 or 3.
//
// parse() applies the rules in the order the textbooks give them:
//   coloration first, then each perfect level from the lowest upward
//   (prolatio → tempus → modus). Within a level, the notes between two
//   "large" notes are counted in units of the next value down and the
//   standard rules are applied (similis ante similem, a parte post before
//   a parte ante, alteration of the second of two, dots as boundaries).
// Anything the rules don't settle cleanly is rejected, so the games only
// ever ask questions with one defensible answer.

export const TPM = 36
export const RANK = { X: -1, L: 0, B: 1, S: 2, M: 3, SM: 4, FU: 5 }
const KIND_AT = ['L', 'B', 'S', 'M']
export const NAME = { X: 'maxima', L: 'longa', B: 'brevis', S: 'semibrevis', M: 'minima', SM: 'semiminima', FU: 'fusa' }
export const PLURAL = { X: 'maximae', L: 'longae', B: 'breves', S: 'semibreves', M: 'minimae', SM: 'semiminimae', FU: 'fusae' }
export const ABBR = { L: 'L', B: 'B', S: 'S', M: 'M', SM: 'Sm', FU: 'Fu' }

export function baseTicks(kind, mens) {
  const M = TPM, S = mens.p * M, B = mens.t * S, L = (mens.m || 2) * B
  // the semiminima (half a minim) and fusa (a quarter) are always imperfect
  return { X: 2 * L, L, B, S, M, SM: M / 2, FU: M / 4 }[kind] // maximodus is always imperfect here
}

// Is the note's own level of division ternary?
export function isPerfectLevel(kind, mens) {
  if (kind === 'L') return (mens.m || 2) === 3
  if (kind === 'B') return mens.t === 3
  if (kind === 'S') return mens.p === 3
  return false
}

export function parse(tokens, mens, opts = {}) {
  const n = tokens.length
  const hardFail = (reason, at) => ({ ok: false, reason, at })
  let leniency = null
  const fail = (reason, at) => {
    if (opts.lenient && !/syncopation|do not fill|end on a whole|begins in the middle|stray|two dots|rest cannot/.test(reason)) { leniency = { ok: 'soft', reason, at }; return null }
    return hardFail(reason, at)
  }
  // opts.colorImperfect (Machaut's red): coloration means "imperfect", so a
  // colored value that is already imperfect keeps its value
  if (opts.colorImperfect) {
    const red = tokens.map(t => t.col && !isPerfectLevel(t.k, mens))
    if (red.some(Boolean)) {
      const res = parse(tokens.map((t, i) => red[i] ? { ...t, col: false } : t), mens, { ...opts, colorImperfect: false })
      if (res.vals) red.forEach((r, i) => { if (r) res.why[i] = [res.why[i], 'colored: already imperfect, so the red changes nothing'].filter(Boolean).join('; ') })
      return res
    }
  }
  const st = tokens.map(t => {
    const base = baseTicks(t.k, mens)
    const s = { val: base, imp: 0, alt: false, why: [] }
    if (t.col) {
      s.val = base * 2 / 3
      s.why.push(isPerfectLevel(t.k, mens)
        ? 'colored: a perfect value made imperfect (loses a third)'
        : 'colored: three in the time of two')
    }
    if (t.rest) s.why.push('rest: fixed value')
    return s
  })
  // real sources: a dot after a rest can only be a dot of division
  if (!opts.relaxed && tokens.some(t => t.dot && t.rest)) return fail('a rest cannot take a dot of perfection or addition')
  const dotUsed = tokens.map(t => !t.dot)
  if (opts.relaxed) {
    tokens.forEach((t, i) => {
      if (!t.dot || t.rest || t.col || isPerfectLevel(t.k, mens) || t.k === 'L' || t.k === 'X') return
      for (let j = i + 1; j < n; j++) {
        const u = tokens[j]
        if (u.rest || u.dot || RANK[u.k] < RANK[t.k]) break
        if (RANK[u.k] > RANK[t.k]) {
          st[i].val = st[i].val * 3 / 2; dotUsed[i] = true
          st[i].why.push('dot of addition: half again its value')
          break
        }
      }
    })
  }

  const levels = []
  if (mens.p === 3) levels.push(2)
  if (mens.t === 3) levels.push(1)
  if ((mens.m || 2) === 3) levels.push(0)

  for (const R of levels) {
    const small = KIND_AT[R + 1]
    const large = KIND_AT[R]
    const unit = baseTicks(small, mens)
    const anchors = [-1]
    tokens.forEach((t, i) => { if (RANK[t.k] <= R) anchors.push(i) })
    anchors.push(n)

    const isLargeNote = i => i >= 0 && i < n && RANK[tokens[i].k] === R && !tokens[i].rest && !tokens[i].col
    const isBiggerNote = i => i >= 0 && i < n && RANK[tokens[i].k] < R && !tokens[i].rest
    // a maxima holds two longae, so at the modus level each side can take one away
    const maxImp = i => (tokens[i].k === 'X' && R === 0 ? 2 : 1)
    const canImp = i => (isLargeNote(i) || (opts.partial && isBiggerNote(i) && !tokens[i].col)) && st[i].imp < maxImp(i)
    const part = i => (RANK[tokens[i].k] < R ? ` (in part: one of its ${PLURAL[large]})` : '')
    const impX = i => {
      if (!canImp(i)) return false
      st[i].val -= unit; st[i].imp++
      st[i].why.push(`imperfected a parte post by the following ${NAME[small]}${part(i)}`)
      return true
    }
    const impY = i => {
      if (!canImp(i)) return false
      st[i].val -= unit; st[i].imp++
      st[i].why.push(`imperfected a parte ante by the preceding ${NAME[small]}${part(i)}`)
      return true
    }

    let colRun = 0
    span: for (let a = 0; a < anchors.length - 1; a++) {
      const xi = anchors[a], yi = anchors[a + 1]
      const X = xi >= 0 ? tokens[xi] : null
      const Y = yi < n ? tokens[yi] : null

      // group the notes between X and Y into units of the smaller value
      const items = []
      let cur = [], acc = 0, dotAt = null, colStraddle = false
      if (X && X.dot && !dotUsed[xi] && (RANK[X.k] === R || (X.k === 'X' && R === 0))) { dotAt = 0; dotUsed[xi] = true }
      for (let i = xi + 1; i < yi; i++) {
        const before = acc % unit
        // colored notes may straddle the grouping (three in the time of two),
        // as long as the colored run fills whole units together
        if (before + st[i].val > unit && !opts.relaxed) {
          if (tokens[i].col) colStraddle = true
          else { const f_ = fail('a value straddles the grouping (syncopation)', i); if (f_) return f_; continue span }
        }
        cur.push(i); acc += st[i].val
        if (acc % unit === 0) {
          items.push(cur); cur = []
          if (tokens[i].dot && !dotUsed[i]) {
            if (dotAt !== null) { const f_ = fail('two dots in one span', i); if (f_) return f_; continue span }
            const nx = tokens[i + 1]
            if (nx && RANK[nx.k] > RANK[tokens[i].k]) { const f_ = fail('dot could be read as a dot of addition', i); if (f_) return f_; continue span }
            dotAt = items.length; dotUsed[i] = true
          }
        }
      }
      // real sources: syncopation may leave a part-unit that is made up in a later span
      if (cur.length && !opts.relaxed) { const f_ = fail(`the notes do not fill whole ${PLURAL[small]}`, cur[0]); if (f_) return f_; continue span }
      if (cur.length) items.push(cur)
      const u = opts.relaxed || colStraddle ? Math.round(acc / unit) : items.length

      const single = item => item.length === 1 && tokens[item[0]].k === small &&
        !tokens[item[0]].rest && !tokens[item[0]].col && st[item[0]].val === unit && !st[item[0]].alt
      const canAlterBefore = Y && !Y.col && (RANK[Y.k] === R || (opts.partial && RANK[Y.k] < R)) // real sources: also before a larger note
      const alter = item => {
        const i = item[0]
        st[i].val *= 2; st[i].alt = true
        st[i].why.push(`altered: the second of two ${PLURAL[small]} before a ${NAME[Y.k]}${Y.rest ? " rest" : ""}`)
      }

      // colored large notes: a run of three makes two perfections;
      // a single colored note is completed by the next smaller value
      if (X && X.col && RANK[X.k] === R) {
        colRun++
        if (u === 0 && Y && Y.col && RANK[Y.k] === R) continue
        const r = colRun % 3
        colRun = 0
        if (r === 2) { const f_ = fail('colored notes do not complete a perfection', xi); if (f_) return f_; continue span }
        if (r === 1) {
          if (u < 1) { const f_ = fail('a lone colored note needs its completing value', xi); if (f_) return f_; continue span }
          if (dotAt !== null && dotAt !== 1) { const f_ = fail('dot conflicts with coloration', xi); if (f_) return f_; continue span }
          st[xi].why.push(`completed by the following ${NAME[small]}`)
          dotAt = 1
        } else if (dotAt === null) dotAt = 0
      } else colRun = 0

      const fallbackY = () => {
        if (isBiggerNote(yi) && !opts.partial) return false
        return impY(yi)
      }

      if (dotAt === null) {
        if (u === 0) continue
        // a larger note on either side can't be imperfected at this level
        // (that would be partial imperfection, which the games leave out)
        if (!opts.partial && isBiggerNote(xi) && isBiggerNote(yi) && u % 3 !== 0) { const f_ = fail('would need partial imperfection', xi); if (f_) return f_; continue span }
        if (u === 2) {
          if (items[1] && single(items[1]) && canAlterBefore) alter(items[1])
          else {
            if (!(canImp(xi) && canImp(yi))) { const f_ = fail('two units with nothing to alter or imperfect', xi); if (f_) return f_; continue span }
            impX(xi); impY(yi)
          }
          continue
        }
        const r = u % 3
        if (u >= 4 && r === 0 && !opts.relaxed) { const f_ = fail('ambiguous: a multiple of three between large notes', xi); if (f_) return f_; continue span }
        if (r === 1) {
          // partial imperfection of a larger note before is a last resort:
          // imperfect the next note a parte ante if it can be
          if (opts.partial && isBiggerNote(xi) && isLargeNote(yi) && canImp(yi)) { impY(yi); continue }
          // real sources: a lone rest between two large notes belongs with the
          // note after it, which it imperfects a parte ante (Machaut, Rose, liz:
          // G | sb D, read G perfect, D imperfect)
          if (opts.partial && u === 1 && items[0].length === 1 && tokens[items[0][0]].rest && isLargeNote(xi) && isLargeNote(yi) && canImp(yi)) { impY(yi); continue }
          if (!impX(xi)) {
            if (isBiggerNote(xi) && !opts.partial) { const f_ = fail('would need partial imperfection', xi); if (f_) return f_; continue span }
            if (xi >= 0 && !tokens[xi].rest && !tokens[xi].col && st[xi].imp === 0) { const f_ = fail('cannot imperfect', xi); if (f_) return f_; continue span }
            if (!fallbackY()) { const f_ = fail('nothing to imperfect', xi); if (f_) return f_; continue span }
          }
        } else if (r === 2) {
          // before a larger note (a longa after semibreves under O), imperfecting
          // it would be partial imperfection; real sources alter the last
          // semibrevis instead (Machaut, Esperance: B m M S S S S L)
          if (opts.partial && u >= 5 && (isBiggerNote(xi) || isBiggerNote(yi)) && Y && !Y.rest && !Y.col && single(items[items.length - 1]) && canAlterBefore) { alter(items[items.length - 1]); continue }
          if (!(canImp(xi) && canImp(yi))) { const f_ = fail('cannot imperfect on both sides', xi); if (f_) return f_; continue span }
          impX(xi); impY(yi)
        }
      } else {
        const aU = dotAt, bU = u - dotAt
        // a dot of division just before the larger note (real sources): the
        // larger note after it stays perfect, so the group is read from the
        // front: imperfect the note before if needed, alter the last unit
        // (Solage, Tres gentil cuer: S C | A B C | D C(altered) · S)
        if (opts.relaxed && aU === u && u >= 2 && !(X && X.col)) {
          const r0 = u % 3
          const lastSingle = !!items.length && single(items[items.length - 1]) && canAlterBefore
          if (r0 === 1) { if (!impX(xi)) { const f_ = fail('dot of division with nothing to imperfect', xi); if (f_) return f_; continue span } }
          else if (r0 === 2) { if (lastSingle) alter(items[items.length - 1]); else { const f_ = fail('two units before a dot with nothing to alter', xi); if (f_) return f_; continue span } }
          else if (u >= 6 && lastSingle && impX(xi)) alter(items[items.length - 1])
          continue
        }
        if (aU > 1) { const f_ = fail('unsupported dot placement', xi); if (f_) return f_; continue span }
        if (aU === 1 && !(X && X.col) && !impX(xi)) { const f_ = fail('dot of division with nothing to imperfect', xi); if (f_) return f_; continue span }
        const rb = bU % 3
        if (rb === 1 && !fallbackY()) { const f_ = fail('nothing to imperfect after the dot', yi); if (f_) return f_; continue span }
        if (rb === 2) {
          if (items.length && single(items[items.length - 1]) && canAlterBefore) alter(items[items.length - 1])
          else { const f_ = fail('two units after a dot with nothing to alter', yi); if (f_) return f_; continue span }
        }
      }
    }
    if (colRun % 3 === 2 && !opts.lenient) return hardFail('colored notes do not complete a perfection')
  }

  if (dotUsed.some(d => !d) && !opts.lenient) return hardFail('a dot that no rule explains', dotUsed.findIndex(d => !d))

  // positions and alignment for the imperfect levels
  const pos = []
  let acc = 0
  for (let i = 0; i < n; i++) { pos.push(acc); acc += st[i].val }
  const Bt = baseTicks('B', mens), St = baseTicks('S', mens), Lt = baseTicks('L', mens)
  for (let i = 0; i < n; i++) {
    const t = tokens[i]
    if (t.col) continue
    if (mens.p === 2 && RANK[t.k] <= 2 && pos[i] % St !== 0 && !opts.relaxed) return fail('a semibrevis begins in the middle of a semibrevis', i)
    if (mens.t === 2 && RANK[t.k] <= 1 && pos[i] % Bt !== 0 && !opts.relaxed) return fail('a brevis begins in the middle of a tempus', i)
    if ((mens.m || 2) === 2 && t.k === 'L' && pos[i] % Lt !== 0 && !opts.relaxed) return fail('a longa begins in the middle of a modus', i)
  }
  if (acc % Bt !== 0 && !opts.relaxed) return fail('the passage does not end on a whole tempus')
  if (opts.wholeModus && acc % Lt !== 0) return fail('the passage does not end on a whole modus')

  // describe the untouched notes
  for (let i = 0; i < n; i++) {
    const t = tokens[i], s = st[i]
    if (s.why.length) continue
    if (isPerfectLevel(t.k, mens)) {
      const nx = tokens[i + 1]
      s.why.push(nx && nx.k === t.k ? `perfect: before a like ${nx.rest ? 'rest' : 'note'} (similis ante similem)` : 'perfect')
    } else s.why.push('regular value')
  }
  return { ok: true, vals: st.map(s => s.val), why: st.map(s => s.why.join('; ')), pos, total: acc, st, leniency }
}

// ─── Mensurations ────────────────────────────────────────────────────────────
export const MENS = {
  O:  { id: 'O',  m: 2, t: 3, p: 2, sign: 'O',  name: 'tempus perfectum, prolatio minor', modern: '3/4', per: 6 },
  C:  { id: 'C',  m: 2, t: 2, p: 2, sign: 'C',  name: 'tempus imperfectum, prolatio minor', modern: '2/4', per: 4 },
  Od: { id: 'Od', m: 2, t: 3, p: 3, sign: 'O.', name: 'tempus perfectum, prolatio maior', modern: '9/8', per: 9 },
  Cd: { id: 'Cd', m: 2, t: 2, p: 3, sign: 'C.', name: 'tempus imperfectum, prolatio maior', modern: '6/8', per: 6 },
}
export const MENS_LIST = [MENS.Od, MENS.O, MENS.Cd, MENS.C]

// ─── Random helpers ──────────────────────────────────────────────────────────
export const rand = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a
export const pick = arr => arr[Math.floor(Math.random() * arr.length)]
export const shuffle = arr => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  return a
}
function weighted(pairs) {
  const tot = pairs.reduce((s, [, w]) => s + w, 0)
  let r = Math.random() * tot
  for (const [v, w] of pairs) { if ((r -= w) < 0) return v }
  return pairs[pairs.length - 1][0]
}

// give notes a plausible melodic contour (staff position in half-spaces, 0 = top line)
export function addPitches(tokens) {
  let y = rand(3, 6)
  for (const t of tokens) {
    if (t.rest) continue
    y = Math.max(1, Math.min(8, y + pick([-2, -1, -1, 0, 1, 1, 2])))
    t.y = y
  }
  return tokens
}

// ─── Perfection-game generator ───────────────────────────────────────────────
// level: which perfect level the question exercises
export const PERFECTION_SETUPS = {
  tempus:   { mens: { m: 2, t: 3, p: 2 }, N: 'B', n: 'S', label: 'O', sign: 'O' },
  prolatio: { mens: { m: 2, t: 2, p: 3 }, N: 'S', n: 'M', label: 'C·', sign: 'C.' },
  modus:    { mens: { m: 3, t: 2, p: 2 }, N: 'L', n: 'B', label: 'perfect modus, imperfect tempus', sign: null },
  both:     { mens: { m: 2, t: 3, p: 3 }, N: 'B', n: 'S', label: '⊙', sign: 'O.' },
}

function interesting(res) {
  return res.st.some(s => s.imp || s.alt)
}

export function genPerfection(setupId, difficulty) {
  const setup = PERFECTION_SETUPS[setupId]
  const { mens, N, n } = setup
  for (let tries = 0; tries < 4000; tries++) {
    const toks = []
    const spans = difficulty === 'easy' ? rand(2, 3) : difficulty === 'medium' ? rand(3, 4) : rand(3, 5)
    const uDist = difficulty === 'easy'
      ? [[0, 1], [1, 3], [2, 3], [3, 2]]
      : [[0, 1], [1, 3], [2, 3], [3, 2], [4, 2], [5, 2]]
    const restP = difficulty === 'easy' ? 0 : 0.18
    const dotP = difficulty === 'easy' ? 0 : difficulty === 'medium' ? 0.35 : 0.4
    toks.push({ k: N })
    for (let s = 0; s < spans; s++) {
      const u = weighted(uDist)
      const dotted = Math.random() < dotP && u >= 1
      const dotPos = dotted ? pick(u >= 2 ? [0, 1] : [0]) : -1
      if (dotPos === 0) toks[toks.length - 1].dot = true
      for (let j = 0; j < u; j++) {
        // in O at harder levels, a semibrevis may be split into minims
        if (setupId === 'tempus' && difficulty !== 'easy' && Math.random() < 0.2) {
          toks.push({ k: 'M' }, { k: 'M' })
        } else if (setupId === 'both' && Math.random() < 0.3) {
          toks.push(...pick([[{ k: 'M' }, { k: 'M' }, { k: 'M' }], [{ k: 'S' }, { k: 'M' }], [{ k: 'M' }, { k: 'S' }]]))
        } else {
          toks.push({ k: n, rest: Math.random() < restP })
        }
        if (dotPos === j + 1) toks[toks.length - 1].dot = true
      }
      toks.push({ k: N, rest: s < spans - 1 && Math.random() < restP / 2 })
    }
    if (toks[toks.length - 1].rest) continue
    if (toks.length > { easy: 10, medium: 14, expert: 16 }[difficulty]) continue
    const res = parse(toks, mens, { wholeModus: setupId === 'modus' })
    if (!res.ok) continue
    if (difficulty !== 'easy' && !interesting(res)) continue
    if (!toks.some((t, i) => !t.rest && res.st[i].imp) && !toks.some((t, i) => res.st[i].alt) && Math.random() < 0.7) continue
    if (difficulty === 'medium' && !toks.some(t => t.dot || t.rest) && Math.random() < 0.6) continue
    return { tokens: addPitches(toks), mens, res, setup }
  }
  return null
}

// ─── Guess-the-mensuration generator ─────────────────────────────────────────
// Builds a passage in a hidden mensuration, then keeps it only if exactly one
// of the four mensurations parses it cleanly.
const PATTERNS = {
  O:  [['B'], ['S', 'S', 'S'], ['B', 'S'], ['S', 'B'], ['S', 'S'], ['S', 'M', 'M', 'S'], ['M', 'M', 'S', 'S'], ['S', 'S', 'M', 'M'], ['Sr', 'S', 'S'], ['Br']],
  C:  [['B'], ['S', 'S'], ['S', 'M', 'M'], ['M', 'M', 'S'], ['Sr', 'S'], ['Br'], ['M', 'M', 'M', 'M']],
  Cd: [['B'], ['S', 'S'], ['S', 'M', 'S'], ['M', 'M', 'M', 'S'], ['S', 'M', 'M', 'M'], ['S', 'M', 'M'], ['Sr', 'S'], ['Br']],
  Od: [['B'], ['S', 'S', 'S'], ['B', 'S'], ['S', 'B'], ['S', 'M', 'M', 'M', 'S'], ['M', 'M', 'M', 'S', 'S'], ['S', 'M', 'M', 'S', 'S'], ['S', 'S'], ['Br']],
}
function tok(code) { return code.endsWith('r') ? { k: code[0], rest: true } : { k: code } }

// failures that only mean "the engine won't decide", not "impossible"
const SOFT = /partial|ambiguous|unsupported|addition/
export function classify(tokens) {
  return MENS_LIST.filter(m => { const r = parse(tokens, m); return r.ok || SOFT.test(r.reason) })
}

export function genGuess(targetId) {
  for (let tries = 0; tries < 3000; tries++) {
    const toks = [{ k: 'B' }]
    const len = rand(3, 5)
    for (let i = 0; i < len; i++) toks.push(...pick(PATTERNS[targetId]).map(tok))
    toks.push({ k: 'B' })
    if (toks.filter(t => t.k === 'M' || t.k === 'S').length < 4 || toks.length > 16) continue
    const ok = classify(toks)
    if (ok.length === 1 && ok[0].id === targetId) {
      const res = parse(toks, MENS[targetId])
      if (!res.ok) continue
      return { tokens: addPitches(toks), mens: MENS[targetId], res }
    }
  }
  return null
}

// ─── Coloration generator ────────────────────────────────────────────────────
// Each recipe: context chunks (one perfection each) and colored chunks.
// Coloration comes in groups: scribes colored a single note only when the
// rules alone would have read it as perfect, so the games stick to groups.
const COLOR_RECIPES = {
  O: {
    mens: MENS.O,
    plain: [['B'], ['S', 'S', 'S'], ['B', 'S'], ['S', 'S']],
    // expert context: notes that need their own imperfection or alteration
    hardPlain: [['B'], ['S', 'S', 'S'], ['B', 'S'], ['S', 'M', 'M', 'S'], ['Sr', 'S', 'S'], ['M', 'M', 'S', 'S']],
    colored: {
      easy: [['Bc', 'Bc', 'Bc']],
      medium: [['Bc', 'Bc', 'Bc']],
      // a colored semibrevis is 4/3 minims (three in the time of two), so three
      // of them plus one plain semibrevis fill a tempus
      expert: [['Bc', 'Bc', 'Bc'], ['Bc', 'Bc', 'Bc', 'Bc', 'Bc', 'Bc'], ['Sc', 'Sc', 'Sc', 'S'], ['S', 'Sc', 'Sc', 'Sc'],
        ['Mc', 'Mc', 'Mc', 'S', 'S'], ['S', 'Mc', 'Mc', 'Mc', 'S'], ['Bc', 'Brc', 'Bc'], ['Sc', 'Src', 'Sc', 'S'], ['Bc', 'Bc', 'Bc', 'Sc', 'Sc', 'Sc', 'S']],
    },
  },
  C: {
    mens: MENS.C,
    plain: [['B'], ['S', 'S'], ['S', 'M', 'M']],
    hardPlain: [['B'], ['S', 'S'], ['S', 'M', 'M'], ['M', 'M', 'S'], ['Sr', 'S'], ['M', 'Mr', 'S']],
    colored: {
      easy: [['Sc', 'Sc', 'Sc']],
      medium: [['Sc', 'Sc', 'Sc'], ['Bc', 'Bc', 'Bc']],
      expert: [['Sc', 'Sc', 'Sc'], ['Bc', 'Bc', 'Bc'], ['S', 'Mc', 'Mc', 'Mc'], ['Sc', 'Src', 'Sc'],
        ['Sc', 'Sc', 'Sc', 'Sc', 'Sc', 'Sc'], ['Mc', 'Mc', 'Mc', 'Mc', 'Mc', 'Mc'], ['Sc', 'Sc', 'Sc', 'S', 'Mc', 'Mc', 'Mc']],
    },
  },
  Cd: {
    mens: MENS.Cd,
    plain: [['B'], ['S', 'S'], ['S', 'M', 'S'], ['M', 'M', 'M', 'S']],
    hardPlain: [['B'], ['S', 'S'], ['S', 'M', 'S'], ['M', 'M', 'M', 'S'], ['S', 'M', 'M', 'S'], ['Sr', 'M', 'M', 'M']],
    colored: {
      easy: [['Sc', 'Sc', 'Sc']],
      medium: [['Sc', 'Sc', 'Sc']],
      expert: [['Sc', 'Sc', 'Sc'], ['Sc', 'Sc', 'Sc', 'Sc', 'Sc', 'Sc'], ['Bc', 'Bc', 'Bc'], ['Sc', 'Src', 'Sc'], ['Bc', 'Bc', 'Bc', 'Sc', 'Sc', 'Sc']],
    },
  },
  Od: {
    mens: MENS.Od,
    plain: [['B'], ['S', 'S', 'S']],
    hardPlain: [['B'], ['S', 'S', 'S'], ['B', 'S'], ['S', 'M', 'M', 'S', 'S'], ['S', 'S', 'M', 'S']],
    colored: {
      // under ⊙ a colored brevis is 6 minims and a colored semibrevis 2
      expert: [['Bc', 'Bc', 'Bc'], ['Sc', 'Sc', 'Sc', 'S'], ['S', 'Sc', 'Sc', 'Sc'], ['Bc', 'Bc', 'Bc', 'Sc', 'Sc', 'Sc', 'S']],
    },
  },
}
function ctok(code) {
  const t = { k: code[0] }
  if (code.includes('c')) t.col = true
  if (code.includes('r')) t.rest = true
  return t
}

// Six, nine… small notes next to a large note that could be imperfected have
// no single agreed reading (2 1 | 1 1 1 | 1 2 vs whole perfections), so the
// generated exercises leave them out, as the guide promises.
function ambiguousRun(tokens, vals, mens) {
  // count with the minim level already worked out (alterations of minims under ⊙)
  const low = mens.p === 3 && mens.t === 3 ? parse(tokens, { ...mens, t: 2 }, { relaxed: true, lenient: true }).vals : null
  const levels = []
  if (mens.p === 3) levels.push(2)
  if (mens.t === 3) levels.push(1)
  for (const R of levels) {
    const unit = baseTicks(KIND_AT[R + 1], mens)
    const anchors = [-1, ...tokens.flatMap((t, i) => (RANK[t.k] <= R ? [i] : [])), tokens.length]
    const plainLarge = i => i >= 0 && i < tokens.length && !tokens[i].rest && !tokens[i].col && RANK[tokens[i].k] === R
    for (let a = 0; a < anchors.length - 1; a++) {
      const x = anchors[a], y = anchors[a + 1]
      let sum = 0
      for (let i = x + 1; i < y; i++) sum += R === 1 && low ? low[i] : baseTicks(tokens[i].k, mens) * (tokens[i].col ? 2 / 3 : 1)
      const u = Math.round(sum / unit)
      if (u >= 6 && u % 3 === 0 && (plainLarge(x) || plainLarge(y))) return true
    }
  }
  return false
}

export function genColoration(difficulty, mensId) {
  for (let tries = 0; tries < 3000; tries++) {
    const hard = difficulty === 'expert'
    const id = mensId || pick(hard ? ['O', 'O', 'C', 'Cd', 'Cd', 'Od'] : ['O', 'C', 'Cd'])
    const rec = COLOR_RECIPES[id]
    const plain = hard ? rec.hardPlain : rec.plain
    const chunks = []
    const before = rand(1, 2), after = rand(1, 2)
    for (let i = 0; i < before; i++) chunks.push(pick(plain))
    chunks.push(pick(rec.colored[difficulty]))
    // expert: always a second colored group, sometimes right after the first
    if (hard) { if (Math.random() < 0.7) chunks.push(pick(plain)); chunks.push(pick(rec.colored[difficulty])) }
    else if (difficulty !== 'easy' && Math.random() < 0.3) { chunks.push(pick(plain)); chunks.push(pick(rec.colored[difficulty])) }
    for (let i = 0; i < after; i++) chunks.push(pick(plain))
    const toks = chunks.flat().map(ctok)
    if (toks[toks.length - 1].k === 'M') continue
    const res = parse(toks, rec.mens)
    if (!res.ok || ambiguousRun(toks, res.vals, rec.mens)) continue
    return { tokens: addPitches(toks), mens: rec.mens, res }
  }
  return null
}
