/* eslint-disable react-refresh/only-export-components */
// Modern equivalents at 1:4 reduction (minima = eighth note), drawn in SVG
import { TPM } from './engine'

const R = { W: '\u{1D13B}', H: '\u{1D13C}', Q: '\u{1D13D}', E: '\u{1D13E}', X: '\u{1D13F}', T: '\u{1D140}' }

// single written values, in minims (1:4 reduction: minim = eighth)
const BASE = { T: 0.25, X: 0.5, E: 1, Q: 2, H: 4, W: 8 }
const BASE_NAME = { T: 'thirty-second', X: 'sixteenth', E: 'eighth', Q: 'quarter', H: 'half', W: 'whole' }

// longer values written as tied notes
const TIED = {
  5: [{ g: 'H' }, { g: 'E' }],
  9: [{ g: 'H', dot: true }, { g: 'Q', dot: true }],
  10: [{ g: 'W' }, { g: 'Q' }],
}

const eq = (a, b) => Math.abs(a - b) < 1e-6

// ticks → list of (tied) parts. A single note if possible: plain, dotted, or
// a triplet value (two thirds of a plain one).
function partsFor(ticks) {
  const m = ticks / TPM
  for (const g of Object.keys(BASE)) {
    if (eq(m, BASE[g])) return [{ g }]
    if (eq(m, BASE[g] * 1.5)) return [{ g, dot: true }]
    if (eq(m, BASE[g] * 2 / 3)) return [{ g, trip: true }]
  }
  if (eq(m, 12)) return [{ g: 'W', dot: true }]
  const k = Object.keys(TIED).find(x => eq(m, +x))
  if (k) return TIED[k]
  // long values (longae, maximae): tie dotted wholes and smaller values
  if (m > 12 && Number.isInteger(m)) {
    const out = []
    let left = m
    for (const [v, part] of [[12, { g: 'W', dot: true }], [8, { g: 'W' }], [6, { g: 'H', dot: true }], [4, { g: 'H' }], [3, { g: 'Q', dot: true }], [2, { g: 'Q' }], [1, { g: 'E' }]]) {
      while (left >= v) { out.push(part); left -= v }
    }
    return out
  }
  return null
}

function nameFor(ticks) {
  const parts = partsFor(ticks)
  if (!parts) return null
  return parts.map(p => `${p.trip ? 'triplet ' : ''}${p.dot ? 'dotted ' : ''}${BASE_NAME[p.g]}`).join(' tied to ')
}

export const modernName = ticks => nameFor(ticks) || `${+(ticks / TPM).toFixed(3)} minims`
export const hasModern = ticks => !!partsFor(ticks)

// geometry (px)
const H = 56, CY = 38, NOTE_W = 14, DOT_W = 7, TIE_GAP = 9

function Note({ x, p }) {
  const whole = p.g === 'W'
  const filled = p.g === 'Q' || p.g === 'E' || p.g === 'X' || p.g === 'T'
  const cx = x + (whole ? 7 : 6)
  const rx = whole ? 6.2 : 4.9, ry = whole ? 4 : 3.6
  const stemX = cx + rx - 0.7
  const els = []
  const ell = (a, b) => `M${cx - a} ${CY} a${a} ${b} 0 1 0 ${2 * a} 0 a${a} ${b} 0 1 0 ${-2 * a} 0 Z`
  if (whole) {
    // outer head minus a tilted inner hole
    els.push(<path key="h" fillRule="evenodd" fill="currentColor"
      d={ell(rx, ry) + ' ' + `M${cx - 1.88} ${CY + 0.68} a2 3.1 -20 1 1 3.76 -1.37 a2 3.1 -20 1 1 -3.76 1.37 Z`} />)
  } else {
    els.push(<path key="h" fillRule="evenodd" fill="currentColor" transform={`rotate(-22 ${cx} ${CY})`}
      d={ell(rx, ry) + (filled ? '' : ' ' + `M${cx - 3.8} ${CY} a3.8 1.7 0 1 1 7.6 0 a3.8 1.7 0 1 1 -7.6 0 Z`)} />)
    els.push(<line key="s" x1={stemX} y1={CY - 1} x2={stemX} y2={CY - 24} stroke="currentColor" strokeWidth="1.2" />)
    const flag = dy => <path key={'f' + dy} d={`M${stemX - 0.6} ${CY - 24 + dy} L${stemX + 0.6} ${CY - 24 + dy} C${stemX + 1.4} ${CY - 19 + dy} ${stemX + 8} ${CY - 16 + dy} ${stemX + 6} ${CY - 8 + dy} C${stemX + 6.5} ${CY - 13 + dy} ${stemX + 3} ${CY - 16 + dy} ${stemX + 0.6} ${CY - 17 + dy} Z`} fill="currentColor" />
    if (p.g === 'E') els.push(flag(0))
    if (p.g === 'X') els.push(flag(0), flag(5.5))
    if (p.g === 'T') els.push(flag(0), flag(5.5), flag(11))
  }
  // augmentation dot: level with the notehead, just to its right
  if (p.dot) els.push(<circle key="d" cx={cx + rx + 4} cy={CY - 0.5} r="1.6" fill="currentColor" />)
  if (p.trip) els.push(<text key="t" x={whole ? cx : stemX} y={CY - 28} textAnchor="middle" className="mv-trip">3</text>)
  return <g>{els}</g>
}

export function ModernValue({ ticks, rest }) {
  const parts = partsFor(ticks)
  if (!parts) return <span className="mv mv-text">{+(ticks / TPM).toFixed(3)}</span>
  if (rest) {
    return (
      <span className="mv mv-rest" title={modernName(ticks) + ' rest'}>
        {parts.map((p, i) => <span key={i} className="mv-glyph">{R[p.g]}{p.dot && <span className="mv-rdot">.</span>}</span>)}
      </span>
    )
  }
  const xs = []
  let x = 1
  for (const p of parts) { xs.push(x); x += NOTE_W + (p.dot ? DOT_W : 0) + TIE_GAP }
  const w = x - TIE_GAP + 1
  return (
    <svg className="mv" width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={modernName(ticks)}>
      {parts.map((p, i) => <Note key={i} x={xs[i]} p={p} />)}
      {parts.slice(1).map((p, i) => {
        // tie: a curve under the noteheads, from one note to the next
        const a = xs[i] + 7, b = xs[i + 1] + 5
        return <path key={'tie' + i} d={`M${a} ${CY + 7.5} Q${(a + b) / 2} ${CY + 15} ${b} ${CY + 7.5}`} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      })}
    </svg>
  )
}

export function minimsLabel(ticks) {
  const m = ticks / TPM
  if (Number.isInteger(m)) return `${m} minim${m === 1 ? '' : 's'}`
  for (const d of [2, 3, 4, 9]) {
    const n = Math.round(m * d)
    if (eq(n / d, m)) {
      const w = Math.floor(n / d), r = n % d
      return `${w ? w + ' ' : ''}${r}/${d} minim${m > 1 ? 's' : ''}`
    }
  }
  return `${+m.toFixed(3)} minims`
}
