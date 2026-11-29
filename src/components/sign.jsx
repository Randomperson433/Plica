/* eslint-disable react-refresh/only-export-components */
import { cloneElement, isValidElement, Fragment } from 'react'

// Inline mensuration sign, drawn to look like the written sign
export function Sg({ s }) {
  const circle = s.startsWith('O')
  const dot = s.includes('d')
  const cut = s.includes('cut')
  return (
    <svg className="sg" viewBox="0 0 20 22" aria-label={s} role="img">
      {circle
        ? <circle cx="10" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.7" />
        : <path d="M15.6 6.2 A7 7 0 1 0 15.6 15.8" fill="none" stroke="currentColor" strokeWidth="1.7" />}
      {dot && <circle cx="10" cy="11" r="1.6" fill="currentColor" />}
      {cut && <line x1="10" y1="1" x2="10" y2="21" stroke="currentColor" strokeWidth="1.6" />}
    </svg>
  )
}

export const S = {
  O: <Sg s="O" />, C: <Sg s="C" />, Od: <Sg s="Od" />, Cd: <Sg s="Cd" />,
  Ocut: <Sg s="Ocut" />, Ccut: <Sg s="Ccut" />,
}

// Text shorthand → drawn signs. "C·" = C with dot, "⊙", "¢", "⦶".
// Plain O and C count as signs only when they stand alone (or before a numeral, as in O2).
const RE = /(C·|⊙|¢|⦶|(?<![A-Za-z’'])[OC](?![A-Za-z·’']))/
const MAP = { 'C·': 'Cd', '⊙': 'Od', '¢': 'Ccut', '⦶': 'Ocut', O: 'O', C: 'C' }

export function rich(str) {
  if (typeof str !== 'string' || !RE.test(str)) return str
  const parts = str.split(RE).filter(p => p !== '')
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
