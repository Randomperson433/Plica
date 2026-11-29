/* eslint-disable react-refresh/only-export-components */
// Modern equivalents at 1:4 reduction (minima = eighth note)
import { TPM } from './engine'

const G = { W: '\u{1D15D}', H: '\u{1D15E}', Q: '\u{1D15F}', E: '\u{1D160}' }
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
  [TPM * 12]: [{ g: 'W', dot: true }],
  [TPM * 2 / 3]: [{ g: 'E', trip: true }],
  [TPM * 4 / 3]: [{ g: 'Q', trip: true }],
  [TPM * 8 / 3]: [{ g: 'H', trip: true }],
}

const NAMES = {
  [TPM * 1]: 'eighth', [TPM * 2]: 'quarter', [TPM * 3]: 'dotted quarter', [TPM * 4]: 'half',
  [TPM * 5]: 'half tied to eighth', [TPM * 6]: 'dotted half', [TPM * 8]: 'whole',
  [TPM * 9]: 'dotted half tied to dotted quarter', [TPM * 12]: 'dotted whole',
  [TPM * 2 / 3]: 'triplet eighth', [TPM * 4 / 3]: 'triplet quarter', [TPM * 8 / 3]: 'triplet half',
}

export const modernName = ticks => NAMES[ticks] || `${ticks / TPM} minims`
export const hasModern = ticks => !!PARTS[ticks]

export function ModernValue({ ticks, rest }) {
  const parts = PARTS[ticks]
  if (!parts) return <span className="mv mv-text">{ticks / TPM}</span>
  return (
    <span className="mv" title={modernName(ticks) + (rest ? ' rest' : '')}>
      {parts.map((p, i) => (
        <span key={i} className="mv-part">
          {i > 0 && <span className="mv-tie">‿</span>}
          <span className="mv-glyph">{rest ? R[p.g] : G[p.g]}</span>
          {p.dot && <span className="mv-dot">.</span>}
          {p.trip && <span className="mv-trip">3</span>}
        </span>
      ))}
    </span>
  )
}

export function minimsLabel(ticks) {
  const m = ticks / TPM
  if (Number.isInteger(m)) return `${m} minim${m === 1 ? '' : 's'}`
  const thirds = Math.round(m * 3)
  return `${thirds}/3 minim`
}
