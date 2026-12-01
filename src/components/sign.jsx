/* eslint-disable react-refresh/only-export-components */
import { cloneElement, isValidElement, Fragment } from 'react'

// Unicode mensural signs (set in Noto Music). There is no code point for a
// cut O, so that one is drawn.
const GLYPH = { O: '\u{1D1C8}', Od: '\u{1D1C7}', C: '\u{1D1CB}', Cd: '\u{1D1CA}', Ccut: '\u{1D1CC}', Odcut: '\u{1D1C9}' }

export function Sg({ s }) {
  // cut C is drawn too: the Unicode sign looks like a cent sign in most fonts
  if (s === 'Ccut') return (
    <svg className="sg sg-drawn" viewBox="0 0 20 22" aria-label="cut C" role="img">
      <path d="M14.95 6.05 A7 7 0 1 0 14.95 15.95" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <line x1="10" y1="1" x2="10" y2="21" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
  if (GLYPH[s]) return <span className="sg" role="img" aria-label={s}>{GLYPH[s]}</span>
  return (
    <svg className="sg sg-drawn" viewBox="0 0 20 22" aria-label={s} role="img">
      <circle cx="10" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <line x1="10" y1="1" x2="10" y2="21" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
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
