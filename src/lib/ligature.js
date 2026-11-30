// Ligature renderer (shared by the Ligatures game, the guide and the home icon).
// Void (white-notation) ligatures are drawn as outlines.
const W = 13.5, H = 12, SP = H / 2, STEP = SP, TAIL = 44

export function layoutSpec(spec) {
  const notes = spec.notes, n = notes.length
  const oblFirst = new Set((spec.obliquePairs || []).map(p => p[0]))
  const rawY = [0]
  for (let i = 1; i < n; i++) rawY.push(rawY[i - 1] + notes[i].dy * STEP)
  const minY = Math.min(...rawY)
  const ny = rawY.map(y => y - minY)
  const rawX = [0]
  for (let i = 1; i < n; i++) rawX.push(oblFirst.has(i - 1) ? rawX[i - 1] + W + 12 : rawX[i - 1] + W)
  return { rawX, ny, noteW: rawX[n - 1] + W, minY, maxY: Math.max(...rawY) }
}

// White (void) ligature, drawn as one pen-made shape: thick horizontal (or
// slanted) strokes for each note, and a single hairline at every junction, so
// the joins are never thicker than the outer sides.
function drawHollow(ctx, spec, xOff, yOff, color) {
  const n = spec.notes.length
  const oblFirst = new Set((spec.obliquePairs || []).map(p => p[0]))
  const { rawX, ny } = layoutSpec(spec)
  const NX = i => xOff + rawX[i]
  const NY = i => yOff + ny[i]
  const TH = H * 0.25, LW = 1.2
  ctx.fillStyle = color
  const segs = []
  for (let i = 0; i < n; i++) {
    if (oblFirst.has(i)) {
      segs.push({ obl: true, x0: NX(i), yL: NY(i), x1: NX(i + 1) + W, yR: NY(i + 1) })
      i++
    } else segs.push({ obl: false, x0: NX(i), yL: NY(i), x1: NX(i) + W, yR: NY(i) })
  }
  for (const g of segs) {
    if (!g.obl) {
      ctx.fillRect(g.x0, g.yL, g.x1 - g.x0, TH)
      ctx.fillRect(g.x0, g.yL + H - TH, g.x1 - g.x0, TH)
    } else {
      ctx.beginPath()
      ctx.moveTo(g.x0, g.yL); ctx.lineTo(g.x1, g.yR); ctx.lineTo(g.x1, g.yR + TH); ctx.lineTo(g.x0, g.yL + TH); ctx.closePath()
      ctx.moveTo(g.x0, g.yL + H - TH); ctx.lineTo(g.x1, g.yR + H - TH); ctx.lineTo(g.x1, g.yR + H); ctx.lineTo(g.x0, g.yL + H); ctx.closePath()
      ctx.fill()
    }
  }
  const vert = (x, ya, yb, align) => {
    const t = Math.min(ya, yb), b = Math.max(ya, yb) + H
    const xx = align === 'left' ? x : align === 'right' ? x - LW : x - LW / 2
    ctx.fillRect(xx, t, LW, b - t)
  }
  vert(segs[0].x0, segs[0].yL, segs[0].yL, 'left')
  for (let k = 0; k < segs.length - 1; k++) vert(segs[k].x1, segs[k].yR, segs[k + 1].yL, 'mid')
  const last = segs[segs.length - 1]
  vert(last.x1, last.yR, last.yR, 'right')
  if (spec.upStemFirst) ctx.fillRect(NX(0), NY(0) - 38, LW, 38)
  if (spec.downStemFirstLeft) ctx.fillRect(NX(0), NY(0), LW, TAIL)
  if (spec.downStemLastRight) ctx.fillRect(last.x1 - LW, NY(n - 1), LW, TAIL)
}

function drawSpec(ctx, spec, xOff, yOff, { hollow, color }) {
  if (hollow) { drawHollow(ctx, spec, xOff, yOff, color); return }
  const notes = spec.notes, n = notes.length
  const oblFirst = new Set((spec.obliquePairs || []).map(p => p[0]))
  const oblSecond = new Set((spec.obliquePairs || []).map(p => p[1]))
  const { rawX, ny } = layoutSpec(spec)
  const NX = i => xOff + rawX[i]
  const NY = i => yOff + ny[i]
  ctx.fillStyle = color; ctx.strokeStyle = color
  const conn = (x, ya, yb) => { const t = Math.min(ya, yb), b = Math.max(ya, yb) + H; ctx.fillRect(x, t, 1.4, b - t) }
  // void boxes: thick horizontal pen strokes, hairline sides (as in the sources)
  const TH = H * 0.25
  const box = (x, y) => {
    if (!hollow) { ctx.fillRect(x, y, W, H); return }
    ctx.fillRect(x, y, W, TH); ctx.fillRect(x, y + H - TH, W, TH)
    ctx.fillRect(x, y, 1.1, H); ctx.fillRect(x + W - 1.1, y, 1.1, H)
  }
  for (let i = 0; i < n; i++) {
    const x = NX(i), y = NY(i)
    if (oblFirst.has(i)) {
      const x2 = NX(i + 1) + W, y2 = NY(i + 1)
      ctx.beginPath()
      ctx.moveTo(x, y); ctx.lineTo(x, y + H); ctx.lineTo(x2, y2 + H); ctx.lineTo(x2, y2)
      ctx.closePath()
      if (hollow) {
        // thick slanted strokes top and bottom, hairline ends
        ctx.beginPath()
        ctx.moveTo(x, y); ctx.lineTo(x2, y2); ctx.lineTo(x2, y2 + TH); ctx.lineTo(x, y + TH); ctx.closePath()
        ctx.moveTo(x, y + H - TH); ctx.lineTo(x2, y2 + H - TH); ctx.lineTo(x2, y2 + H); ctx.lineTo(x, y + H); ctx.closePath()
        ctx.fill()
        ctx.fillRect(x, y, 1.1, H); ctx.fillRect(x2 - 1.1, y2, 1.1, H)
      } else ctx.fill()
      if (i > 0 && !oblFirst.has(i - 1) && !oblSecond.has(i - 1)) conn(x, NY(i - 1), y)
      if (i + 2 < n && !oblFirst.has(i + 1)) conn(x2 - 1, y2, NY(i + 2))
    } else if (!oblSecond.has(i)) {
      box(x, y)
      if (i > 0 && !oblFirst.has(i - 1) && !oblSecond.has(i - 1)) conn(x, NY(i - 1), y)
    }
  }
  if (spec.upStemFirst) ctx.fillRect(NX(0), NY(0) - 38, 1.4, 38)
  if (spec.downStemFirstLeft) ctx.fillRect(NX(0), NY(0), 1.4, TAIL)
  if (spec.downStemLastRight) ctx.fillRect(NX(n - 1) + W - 1.4, NY(n - 1), 1.4, TAIL)
}

export function renderLigatures(canvas, specs, opts = {}) {
  if (!Array.isArray(specs)) specs = [specs]
  const { hollow = false, color = '#1c1b19', staff = true, scale = 1 } = opts
  const layouts = specs.map(layoutSpec)
  const allMinY = Math.min(...layouts.map(l => l.minY))
  const allMaxY = Math.max(...layouts.map(l => l.maxY))
  const noteRange = allMaxY - allMinY
  const anyTail = specs.some(sp => sp.downStemFirstLeft || sp.downStemLastRight)
  const PT = 7 * SP, PB = (anyTail || opts.uniformHeight !== false ? TAIL : 10) + 14, PL = 18, GAP = 22
  const totalNoteW = layouts.reduce((s, l) => s + l.noteW, 0) + GAP * (specs.length - 1)
  const cw = totalNoteW + PL * 2
  const ch = noteRange + H + PT + PB
  const dpr = Math.max(2, window.devicePixelRatio || 1)
  canvas.width = cw * dpr * scale; canvas.height = ch * dpr * scale
  canvas.style.width = cw * scale + 'px'; canvas.style.height = ch * scale + 'px'
  const ctx = canvas.getContext('2d')
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0)
  if (staff) {
    const staffMid = PT + Math.round(noteRange / (2 * SP)) * SP + SP
    const staffTop = Math.round((staffMid - 2 * H) / SP) * SP
    ctx.strokeStyle = 'rgba(28,27,25,0.28)'; ctx.lineWidth = 0.8
    for (let k = 0; k <= 4; k++) {
      const sy = staffTop + k * H
      ctx.beginPath(); ctx.moveTo(4, sy); ctx.lineTo(cw - 4, sy); ctx.stroke()
    }
  }
  let curX = PL
  specs.forEach((spec, si) => {
    drawSpec(ctx, spec, curX, PT + (layouts[si].minY - allMinY), { hollow, color })
    curX += layouts[si].noteW + GAP
  })
}

// Values of a ligature's notes, read from its shape (same rules as the Ligatures game)
export function computeAnswer(spec) {
  const notes = spec.notes, n = notes.length
  const oblFirst  = new Set((spec.obliquePairs||[]).map(p=>p[0]))
  const oblSecond = new Set((spec.obliquePairs||[]).map(p=>p[1]))
  const result = new Array(n).fill('B')
  if (spec.upStemFirst) {
    result[0]='S'; result[1]='S'
    if (n>2 && !oblSecond.has(n-1)) result[n-1] = lastVal(n-1)
    return result.join('')
  }
  if (oblFirst.has(0)) {
    result[0] = spec.downStemFirstLeft ? 'B' : 'L'
    result[1] = 'B'
  } else {
    const def = notes[1].dy > 0 ? 'L' : 'B'
    result[0] = spec.downStemFirstLeft ? (def==='L' ? 'B' : 'L') : def
  }
  if (n>1 && !oblSecond.has(n-1)) result[n-1] = lastVal(n-1)
  return result.join('')
  function lastVal(i) {
    if (spec.downStemLastRight) return 'L'
    return notes[i].dy > 0 ? 'L' : 'B'
  }
}
