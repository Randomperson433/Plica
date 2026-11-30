/* eslint-disable react-refresh/only-export-components */
// Modern equivalents at 1:4 reduction (minima = eighth note), drawn in SVG
import { TPM } from './engine'

const R = { W: '\u{1D13B}', H: '\u{1D13C}', Q: '\u{1D13D}', E: '\u{1D13E}' }

// ticks → list of tied parts
const PARTS = {
  [TPM * 1]: [{ g: 'E' }],
  [TPM * 2]: [{ g: 'Q' }],
  [TPM * 3]: [{ g: 'Q', dot: true }],
  [TPM * 4]: [{ g: 'H' }],
  [TPM * 5]: [{ g: 'H' }, { g: 'E' }],
  [TPM * 6]: [{ g: 'H', dot: true }],
  [TPM * 8]: [{ g: 'W' }],
  [TPM * 9]: [{ g: 'H', dot: true }, { g: 'Q', dot: true }],
  [TPM * 10]: [{ g: 'W' }, { g: 'Q' }],
  [TPM * 12]: [{ g: 'W', dot: true }],
  [TPM * 2 / 3]: [{ g: 'E', trip: true }],
  [TPM * 4 / 3]: [{ g: 'Q', trip: true }],
  [TPM * 8 / 3]: [{ g: 'H', trip: true }],
}

const NAMES = {
  [TPM * 1]: 'eighth', [TPM * 2]: 'quarter', [TPM * 3]: 'dotted quarter', [TPM * 4]: 'half',
  [TPM * 5]: 'half tied to eighth', [TPM * 6]: 'dotted half', [TPM * 8]: 'whole',
  [TPM * 9]: 'dotted half tied to dotted quarter', [TPM * 10]: 'whole tied to quarter', [TPM * 12]: 'dotted whole',
  [TPM * 2 / 3]: 'triplet eighth', [TPM * 4 / 3]: 'triplet quarter', [TPM * 8 / 3]: 'triplet half',
}

export const modernName = ticks => NAMES[ticks] || `${ticks / TPM} minims`
export const hasModern = ticks => !!PARTS[ticks]

// geometry (px)
const H = 56, CY = 38, NOTE_W = 14, DOT_W = 7, TIE_GAP = 9

function Note({ x, p }) {
  const whole = p.g === 'W'
  const filled = p.g === 'Q' || p.g === 'E'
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
    if (p.g === 'E') els.push(<path key="f" d={`M${stemX - 0.6} ${CY - 24} L${stemX + 0.6} ${CY - 24} C${stemX + 1.4} ${CY - 19} ${stemX + 8} ${CY - 16} ${stemX + 6} ${CY - 8} C${stemX + 6.5} ${CY - 13} ${stemX + 3} ${CY - 16} ${stemX + 0.6} ${CY - 17} Z`} fill="currentColor" />)
  }
  // augmentation dot: level with the notehead, just to its right
  if (p.dot) els.push(<circle key="d" cx={cx + rx + 4} cy={CY - 0.5} r="1.6" fill="currentColor" />)
  if (p.trip) els.push(<text key="t" x={whole ? cx : stemX} y={CY - 28} textAnchor="middle" className="mv-trip">3</text>)
  return <g>{els}</g>
}

export function ModernValue({ ticks, rest }) {
  const parts = PARTS[ticks]
  if (!parts) return <span className="mv mv-text">{ticks / TPM}</span>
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
  const thirds = Math.round(m * 3)
  return `${thirds}/3 minim`
}
