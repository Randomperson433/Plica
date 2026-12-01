// ─── Mensural glyph drawing (Canvas 2D) ──────────────────────────────────────
// Staff positions are in half-spaces from the top line: 0 = top line,
// 1 = top space, … 8 = bottom line. SP is the distance between lines.

export const SP = 14
export const STAFF_TOP = 3 * SP
export const COL_H = STAFF_TOP + 5 * SP + 2.4 * SP

export const INK = '#1c1b19'
export const RED = '#b3261e'
export const STAFF = 'rgba(28,27,25,0.28)'

export const yOf = pos => STAFF_TOP + pos * SP / 2

// widths of a column for each glyph
export function glyphWidth(t) {
  if (t.type === 'rawlig') return rawLigWidth(t)
  if (t.type === 'sign') return 3.4 * SP
  if (t.type === 'clef') return 2 * SP
  if (t.type === 'letter') return 3.6 * SP
  if (t.type === 'square') return 3 * SP
  if (t.type === 'bar') return 1.2 * SP
  if (t.type === 'key') return (0.9 * t.marks.length + 0.6) * SP
  if (t.type === 'gap') return t.w ?? 1.4 * SP
  let w = t.rest ? 1.2 * SP : t.k === 'X' ? 2.8 * SP : t.k === 'L' ? 2 * SP : t.k === 'B' ? 1.8 * SP : 1.5 * SP
  if (t.dot) w += 0.7 * SP
  if (t.acc) w += 1 * SP
  if (t.preAcc) w += 1 * SP
  return w
}

// ─── A ligature as written, in staff coordinates ─────────────────────────────
// notes: tokens with y (staff position), col, dot, preAcc; spec: shape from
// sourcefmt (obliquePairs, upStemFirst, downStemFirstLeft, downStemLastRight).
// The shape is drawn compactly, as in the sources; the column is widened so
// one answer slot per note fits underneath.
const LW_ = SP * 0.98
function rawLigLayout(t) {
  const n = t.notes.length
  const oblFirst = new Set((t.spec.obliquePairs || []).map(p => p[0]))
  const pad = t.notes[0].preAcc || t.notes[0].acc ? SP * 1.1 : SP * 0.3
  const xs = [pad]
  for (let i = 1; i < n; i++) {
    const gap = oblFirst.has(i - 1) ? LW_ * 1.9 : LW_
    const dot = t.notes[i - 1].dot ? SP * 0.7 : 0
    const acc = t.notes[i].preAcc || t.notes[i].acc ? SP * 1 : 0
    xs.push(xs[i - 1] + gap + dot + acc)
  }
  const inner = xs[n - 1] + LW_ + (t.notes[n - 1].dot ? SP * 0.8 : 0) + SP * 0.3
  return { xs, inner }
}
export function rawLigWidth(t) { return Math.max(rawLigLayout(t).inner, t.notes.length * (t.slotW || 36)) }

function drawRawLigature(ctx, t, x0, w, era) {
  const { xs, inner } = rawLigLayout(t)
  const off = x0 + (w - inner) / 2
  const notes = t.notes, n = notes.length, sp = t.spec
  const oblFirst = new Set((sp.obliquePairs || []).map(p => p[0]))
  const oblSecond = new Set((sp.obliquePairs || []).map(p => p[1]))
  const h = SP * 0.98, TH = h * 0.25, TAIL = SP * 2.9
  const hollow = era === 'white'
  const color = i => (era === 'black' && notes[i].col ? RED : INK)
  const solid = i => !hollow || (era === 'white' && notes[i].col)
  const X = i => off + xs[i], Y = i => yOf(notes[i].y ?? 4) - h / 2
  const box = i => {
    ctx.fillStyle = color(i)
    if (solid(i)) { ctx.fillRect(X(i), Y(i), LW_, h); return }
    ctx.fillRect(X(i), Y(i), LW_, TH); ctx.fillRect(X(i), Y(i) + h - TH, LW_, TH)
    ctx.fillRect(X(i), Y(i), 1.1, h); ctx.fillRect(X(i) + LW_ - 1.1, Y(i), 1.1, h)
  }
  const oblique = i => {
    const xa = X(i), ya = Y(i), xb = X(i + 1) + LW_, yb = Y(i + 1)
    const xm = (xa + xb) / 2, ym = (ya + yb) / 2
    // each half in its own note's color (a half-colored oblique colors one end)
    const half = (k, x1, y1, x2, y2) => {
      ctx.fillStyle = color(k)
      if (solid(k)) {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 + h); ctx.lineTo(x1, y1 + h); ctx.closePath(); ctx.fill()
      } else {
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 + TH); ctx.lineTo(x1, y1 + TH); ctx.closePath(); ctx.fill()
        ctx.beginPath(); ctx.moveTo(x1, y1 + h - TH); ctx.lineTo(x2, y2 + h - TH); ctx.lineTo(x2, y2 + h); ctx.lineTo(x1, y1 + h); ctx.closePath(); ctx.fill()
      }
    }
    half(i, xa, ya, xm, ym); half(i + 1, xm, ym, xb, yb)
    ctx.fillStyle = color(i); ctx.fillRect(xa, ya, 1.2, h)
    ctx.fillStyle = color(i + 1); ctx.fillRect(xb - 1.2, yb, 1.2, h)
  }
  // connecting strokes: from the right edge of one shape down/up to the next
  const conn = (x, ya, yb, c) => { ctx.fillStyle = c; ctx.fillRect(x - 0.7, Math.min(ya, yb), 1.4, Math.abs(yb - ya) + h) }
  for (let i = 0; i < n; i++) {
    if (oblFirst.has(i)) oblique(i)
    else if (!oblSecond.has(i)) box(i)
    // a stroke joins this shape to the next square (an oblique joins itself)
    if (i < n - 1 && !oblFirst.has(i)) conn(X(i + 1), Y(i), Y(i + 1), color(i + 1))
    const nt = notes[i]
    if (nt.preAcc) drawAccidental(ctx, nt.preAcc.acc, X(i) - SP * 0.95, nt.preAcc.y)
    else if (nt.acc) drawAccidental(ctx, nt.acc, X(i) - SP * 0.95, nt.y ?? 4)
    if (nt.dot) {
      const dy = yOf(((nt.y ?? 4) % 2 === 0) ? (nt.y ?? 4) - 1 : (nt.y ?? 4))
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(X(i) + LW_ + SP * 0.4, dy, 1.7, 0, Math.PI * 2); ctx.fill()
    }
  }
  ctx.fillStyle = color(0)
  if (sp.upStemFirst) ctx.fillRect(X(0), Y(0) - TAIL, 1.4, TAIL)
  if (sp.downStemFirstLeft) ctx.fillRect(X(0), Y(0), 1.4, TAIL)
  ctx.fillStyle = color(n - 1)
  if (sp.downStemLastRight) ctx.fillRect(X(n - 1) + LW_ - 1.4, Y(n - 1), 1.4, TAIL)
}

// Accidentals in the shapes the scribes used: a "b" with a pointed bowl, and a
// slanted double cross for the sharp.
export function drawAccidental(ctx, acc, x, pos) {
  const cy = yOf(pos)
  ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineCap = 'round'
  if (acc === 'b') {
    ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(x, cy - SP * 1.55); ctx.lineTo(x, cy + SP * 0.45); ctx.stroke()
    ctx.lineWidth = 1.9
    ctx.beginPath()
    ctx.moveTo(x, cy - SP * 0.1)
    ctx.quadraticCurveTo(x + SP * 0.85, cy - SP * 0.55, x + SP * 0.62, cy + SP * 0.02)
    ctx.lineTo(x + 0.3, cy + SP * 0.45)
    ctx.stroke()
  } else if (acc === '#' || acc === 'n') {
    ctx.lineWidth = 1.2
    for (const dx of [0.2, 0.55]) { ctx.beginPath(); ctx.moveTo(x + SP * dx + 2, cy - SP * 0.75); ctx.lineTo(x + SP * dx - 2, cy + SP * 0.75); ctx.stroke() }
    ctx.lineWidth = 1.9
    for (const dy of [-0.22, 0.22]) { ctx.beginPath(); ctx.moveTo(x - SP * 0.05, cy + SP * dy + 1.5); ctx.lineTo(x + SP * 0.8, cy + SP * dy - 1.5); ctx.stroke() }
  }
  ctx.lineCap = 'butt'
}

export function setupCanvas(canvas, w, h) {
  const dpr = Math.max(2, window.devicePixelRatio || 1)
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  canvas.style.width = w + 'px'
  canvas.style.height = h + 'px'
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return ctx
}

export function drawStaff(ctx, x0, x1, lines = 5) {
  ctx.strokeStyle = STAFF
  ctx.lineWidth = 0.8
  for (let k = 0; k < lines; k++) {
    const y = STAFF_TOP + k * SP
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
  }
}

// era: 'black' | 'white'. In black notation notes are full; colored = red.
// In white notation notes are void; colored = full black.
// A token may also be `void` (hollow) in black notation, as in the
// late-14th-century void red and void black notes.
export function noteStyle(t, era) {
  if (era === 'black') return { fill: !t.void, color: t.col ? RED : INK }
  return { fill: !!t.col || t.k === 'SM' || t.k === 'FU', color: INK }
}

// Void (white) noteheads imitate a broad-nib pen, as in the sources and in
// Bravura's mensural glyphs: a brevis is two thick horizontal strokes joined by
// hairline sides that overshoot slightly; a semibrevis lozenge has thick
// upper-right and lower-left edges and hairline upper-left and lower-right edges.
function inset(pts, th) {
  // offset each edge i (pts[i] → pts[i+1]) inward by th[i], return inner polygon
  const n = pts.length, lines = []
  for (let i = 0; i < n; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % n]
    const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy)
    const nx = -dy / len, ny = dx / len // inward normal for clockwise points (canvas y-down)
    lines.push([x1 + nx * th[i], y1 + ny * th[i], dx, dy])
  }
  const out = []
  for (let i = 0; i < n; i++) {
    const [ax, ay, adx, ady] = lines[(i + n - 1) % n], [bx, by, bdx, bdy] = lines[i]
    const den = adx * bdy - ady * bdx
    const t = ((bx - ax) * bdy - (by - ay) * bdx) / den
    out.push([ax + adx * t, ay + ady * t])
  }
  return out
}

function body(ctx, shape, cx, cy, w, h, fill, color) {
  ctx.fillStyle = color; ctx.strokeStyle = color
  if (fill) {
    ctx.beginPath()
    if (shape === 'rect') ctx.rect(cx - w / 2, cy - h / 2, w, h)
    else { ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + w / 2, cy); ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - w / 2, cy); ctx.closePath() }
    ctx.fill()
    return
  }
  if (shape === 'rect') {
    const thick = h * 0.25, thin = 1.1, over = h * 0.16
    const x0 = cx - w / 2, y0 = cy - h / 2
    ctx.fillRect(x0, y0, w, thick)
    ctx.fillRect(x0, y0 + h - thick, w, thick)
    ctx.fillRect(x0, y0 - over, thin, h + 2 * over)
    ctx.fillRect(x0 + w - thin, y0 - over, thin, h + 2 * over)
    return
  }
  // lozenge: points clockwise from the top
  const pts = [[cx, cy - h / 2], [cx + w / 2, cy], [cx, cy + h / 2], [cx - w / 2, cy]]
  const T = w * 0.2, t = 0.9
  const inner = inset(pts, [T, t, T, t]) // top→right thick, right→bottom thin, bottom→left thick, left→top thin
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath()
  inner.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath()
  ctx.fill('evenodd')
}

// A stem growing out of a side of a brevis-shaped body, flush with that
// side: on a void (white) note it continues the hairline side exactly.
function stem(ctx, edgeX, cy, len, side, fill, color) {
  // outer edge flush with the body; a void note's stem a hair wider than its 1.1 side
  const w = fill ? 1.6 : 1.35
  const x = side === 'right' ? edgeX - w : edgeX
  ctx.fillStyle = color
  ctx.fillRect(x, Math.min(cy, cy + len), w, Math.abs(len))
}

function line(ctx, x1, y1, x2, y2, lw, color) {
  ctx.strokeStyle = color; ctx.lineWidth = lw
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke()
}

// Draw a note or rest token centred in a column [x, x+w]
export function drawToken(ctx, t, x, w, era) {
  if (t.preAcc) { drawAccidental(ctx, t.preAcc.acc, x + SP * 0.25, t.preAcc.y); x += SP; w -= SP }
  if (t.acc && !t.rest) { drawAccidental(ctx, t.acc, x + SP * 0.25, t.y ?? 4); x += SP; w -= SP }
  const cx = x + (t.dot ? (w - 0.7 * SP) / 2 : w / 2)
  const { fill, color } = noteStyle(t, era)
  if (t.rest) {
    ctx.fillStyle = color
    const rw = 2.6
    let y1, y2
    if (t.k === 'L') { y1 = yOf(t.perfect ? 0 : 2); y2 = yOf(6) }
    else if (t.k === 'B') { y1 = yOf(2); y2 = yOf(4) }
    else if (t.k === 'S') { y1 = yOf(4); y2 = yOf(5) }
    else { y1 = yOf(3); y2 = yOf(4) }
    ctx.fillRect(cx - rw / 2, y1, rw, y2 - y1)
    // semiminima rest: the minim rest with a hook to the right at the top
    if (t.k === 'SM' || t.k === 'FU') ctx.fillRect(cx - rw / 2, y1, SP * 0.6, rw * 0.8)
    // fusa rest: a second hook below the first
    if (t.k === 'FU') ctx.fillRect(cx - rw / 2, y1 + SP * 0.45, SP * 0.6, rw * 0.8)
  } else {
    const cy = yOf(t.y ?? 4)
    const h = SP * 0.98
    if (t.k === 'X' || t.k === 'L' || t.k === 'B') {
      const bw = t.k === 'X' ? SP * 2 : SP * 0.98
      body(ctx, 'rect', cx, cy, bw, h, fill, color)
      if (t.plica) {
        // two strokes in the plica's direction: the right one longer on a longa, the left one on a brevis
        const dir = t.plica === 'up' ? -1 : 1
        const long = SP * 2.4, short = SP * 1.5
        const [ll, rl] = t.k === 'B' ? [long, short] : [short, long]
        stem(ctx, cx - bw / 2, cy, dir * ll, 'left', fill, color)
        stem(ctx, cx + bw / 2, cy, dir * rl, 'right', fill, color)
      } else if (t.k === 'L' || t.k === 'X') stem(ctx, cx + bw / 2, cy, SP * 2.6, 'right', fill, color)
    } else {
      const dw = SP * 0.95
      body(ctx, 'diamond', cx, cy, dw, h * 1.05, fill, color)
      if (t.k === 'M' || t.k === 'SM' || t.k === 'FU') {
        const top = cy - h / 2 - SP * 2.3
        line(ctx, cx, cy - h / 2, cx, top, 1.4, color)
        // a semiminima is a blackened minim in white notation; in black
        // notation it is a flagged minim
        // a fusa is a blackened minim with a flag (white notation)
        if (t.flag || t.k === 'FU' || (t.k === 'SM' && era === 'black')) { // a flag to the right at the top of the stem (semiminim, or a flagged void minim)
          ctx.beginPath(); ctx.moveTo(cx, top); ctx.quadraticCurveTo(cx + SP * 0.5, top + SP * 0.15, cx + SP * 0.7, top + SP * 0.75)
          ctx.lineWidth = 1.5; ctx.strokeStyle = color; ctx.stroke()
        }
      }
      if (t.caudata) line(ctx, cx, cy + h / 2, cx, cy + h / 2 + SP * 2.3, 1.4, color)
    }
  }
  if (t.dot) {
    const dy = t.rest ? yOf(3) : yOf(((t.y ?? 4) % 2 === 0) ? (t.y ?? 4) - 1 : (t.y ?? 4))
    ctx.fillStyle = INK
    ctx.beginPath(); ctx.arc(x + w - 0.55 * SP, dy, 1.7, 0, Math.PI * 2); ctx.fill()
  }
}

// Mensuration signs: 'O', 'C', 'O.', 'C.', 'O|', 'C|', 'O.|', 'C.|',
// optionally followed by numerals, e.g. 'C3', 'O2', '3/2', '3'
export function drawSign(ctx, sign, x, w) {
  const cx = x + w / 2, cy = yOf(4)
  const r = SP * 1.05
  ctx.strokeStyle = INK; ctx.fillStyle = INK; ctx.lineWidth = 1.6
  const m = /^([OCD]?)(\.?)(\|?)(.*)$/.exec(sign) // D = reversed C (Ↄ)
  const [, shape, dot, cut, num] = m
  let sx = shape && num ? cx - SP * 0.6 : cx
  if (shape === 'O') { ctx.beginPath(); ctx.arc(sx, cy, r, 0, Math.PI * 2); ctx.stroke() }
  if (shape === 'C') { ctx.beginPath(); ctx.arc(sx, cy, r, 0.75, Math.PI * 2 - 0.75); ctx.stroke() }
  if (shape === 'D') { ctx.beginPath(); ctx.arc(sx, cy, r, Math.PI + 0.75, Math.PI - 0.75); ctx.stroke() }
  if (dot) { ctx.beginPath(); ctx.arc(sx, cy, 1.7, 0, Math.PI * 2); ctx.fill() }
  if (cut) line(ctx, sx, cy - r - SP * 0.55, sx, cy + r + SP * 0.55, 1.6, INK)
  if (num) {
    ctx.font = `600 ${SP * 1.5}px "EB Garamond", Georgia, serif`
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    if (num.includes('/')) {
      const [a, b] = num.split('/')
      const nx = shape ? sx + r + SP * 0.9 : cx
      ctx.fillText(a, nx, yOf(2.8)); ctx.fillText(b, nx, yOf(5.3))
    } else {
      ctx.fillText(num, shape ? sx + r + SP * 0.9 : cx, cy + 1)
    }
  }
}

export function drawClef(ctx, x, w, pos = 2, shape = 'C') {
  // mensural C clef: two small squares joined by a vertical stroke.
  // The F clef adds a second, taller stroke with a square to its left.
  const cx = x + w / 2 + (shape === 'F' ? 4 : 0), cy = yOf(pos)
  ctx.fillStyle = INK
  ctx.fillRect(cx - 4, cy - SP * 0.95, 6, SP * 0.75)
  ctx.fillRect(cx - 4, cy + SP * 0.2, 6, SP * 0.75)
  ctx.fillRect(cx - 4, cy - SP * 0.95, 1.6, SP * 1.9)
  if (shape === 'F') {
    ctx.fillRect(cx - 13, cy - SP * 0.55, 5, SP * 0.8)
    ctx.fillRect(cx - 13, cy - SP * 0.55, 1.4, SP * 2.2)
  }
}

export function drawLetter(ctx, text, x, w) {
  ctx.fillStyle = INK
  ctx.font = `italic 500 ${SP * 1.7}px "EB Garamond", Georgia, serif`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(text, x + w / 2, yOf(2.2))
}

// Vitry's modus sign: a square (rectangle) with 2 or 3 strokes
export function drawSquare(ctx, strokes, x, w) {
  const cx = x + w / 2
  ctx.strokeStyle = INK; ctx.lineWidth = 1.4
  const bw = SP * 2.2, top = yOf(1), bot = yOf(7)
  ctx.strokeRect(cx - bw / 2, top, bw, bot - top)
  for (let i = 0; i < strokes; i++) {
    const sx = cx - bw / 2 + (bw / (strokes + 1)) * (i + 1)
    line(ctx, sx, top + 3, sx, bot - 3, 1.4, INK)
  }
}

export function drawColumn(canvas, t, era, opts = {}) {
  const w = glyphWidth(t)
  const ctx = setupCanvas(canvas, w, COL_H)
  if (opts.staff) drawStaff(ctx, 0, w)
  if (t.type === 'sign') drawSign(ctx, t.sign, 0, w)
  else if (t.type === 'clef') drawClef(ctx, 0, w, t.pos ?? 2, t.shape)
  else if (t.type === 'letter') drawLetter(ctx, t.text, 0, w)
  else if (t.type === 'square') drawSquare(ctx, t.strokes, 0, w)
  else if (t.type === 'bar') line(ctx, w / 2, STAFF_TOP, w / 2, STAFF_TOP + 4 * SP, 1, 'rgba(28,27,25,0.55)')
  else if (t.type === 'gap') { /* staff only */ }
  else if (t.type === 'rawlig') drawRawLigature(ctx, t, 0, w, era)
  else if (t.type === 'key') {
    ctx.fillStyle = INK
    ctx.font = `${SP * 1.9}px "Noto Music", "EB Garamond", serif`
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'
    t.marks.forEach((mk, i) => drawAccidental(ctx, mk.acc === '♯' ? '#' : 'b', SP * (0.3 + 0.9 * i), mk.y))
  }
  else drawToken(ctx, t, 0, w, era)
}
