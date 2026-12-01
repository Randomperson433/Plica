/* eslint-disable react-refresh/only-export-components */
import { cloneElement, isValidElement, Fragment } from 'react'

// Unicode mensural signs (set in Noto Music). There is no code point for a
// cut O, so that one is drawn.
const GLYPH = { O: '\u{1D1C8}', Od: '\u{1D1C7}', C: '\u{1D1CB}', Cd: '\u{1D1CA}', Ccut: '\u{1D1CC}', Odcut: '\u{1D1C9}' }

// Cut signs are drawn: there is no Unicode cut O, and the cut C glyph reads as
// a cent sign. The drawing matches Noto Music's O and C (measured at 100 units
// per em: circle 38 wide, centred 50 above the baseline, 5 from the left).
const CUT = {
  Ocut: { w: 47.8, path: 'M41.25 30 A17.25 17.25 0 1 1 6.75 30 A17.25 17.25 0 1 1 41.25 30' },
  Ccut: { w: 42.8, path: 'M36.82 18.46 A17.25 17.25 0 1 0 36.82 41.54' },
}

export function Sg({ s }) {
  const cut = CUT[s]
  if (cut) return (
    <svg className="sg sg-drawn" viewBox={`0 2 ${cut.w} 56`} style={{ width: `${cut.w / 100}em` }} aria-label={s === 'Ocut' ? 'cut O' : 'cut C'} role="img">
      <path d={cut.path} fill="none" stroke="currentColor" strokeWidth="2.9" />
      <line x1="24" y1="3.5" x2="24" y2="56.5" stroke="currentColor" strokeWidth="2.9" />
    </svg>
  )
  return <span className="sg" role="img" aria-label={s}>{GLYPH[s]}</span>
}

export const S = {
  O: <Sg s="O" />, C: <Sg s="C" />, Od: <Sg s="Od" />, Cd: <Sg s="Cd" />,
  Ocut: <Sg s="Ocut" />, Ccut: <Sg s="Ccut" />,
}

// Text shorthand → signs: "C·", "⊙", "¢", "⦶", the Unicode signs themselves,
// and a plain O or C standing alone (or before a numeral, as in O2).
const RE = /(C·|⊙|¢|⦶|\u{1D1C7}|\u{1D1C8}|\u{1D1C9}|\u{1D1CA}|\u{1D1CB}|\u{1D1CC}|(?<![A-Za-z’'])[OC](?![A-Za-z·’']))/u
const MAP = {
  'C·': 'Cd', '⊙': 'Od', '¢': 'Ccut', '⦶': 'Ocut', O: 'O', C: 'C',
  ...Object.fromEntries(Object.entries(GLYPH).map(([k, v]) => [v, k])),
}

export function rich(str) {
  if (typeof str !== 'string' || !RE.test(str)) return str
  const parts = str.split(RE).filter(p => p !== '' && p !== undefined)
  return <>{parts.map((p, i) => (MAP[p] ? <Sg key={i} s={MAP[p]} /> : <Fragment key={i}>{p}</Fragment>))}</>
}

// Apply rich() through a tree of not-yet-rendered elements
export function richNode(n) {
  if (typeof n === 'string') return rich(n)
  if (Array.isArray(n)) return n.map((c, i) => { const r = richNode(c); return isValidElement(r) && r.key == null ? cloneElement(r, { key: 'r' + i }) : r })
  if (isValidElement(n) && n.props && n.props.children !== undefined) {
    const c = n.props.children
    return Array.isArray(c) ? cloneElement(n, undefined, ...c.map(richNode)) : cloneElement(n, undefined, richNode(c))
  }
  return n
}

export function Rich({ children }) { return richNode(children) }
