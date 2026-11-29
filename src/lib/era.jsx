/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from 'react'

const EraCtx = createContext({ era: 'black', setEra: () => {} })

function readEra() {
  try { return localStorage.getItem('plica-era') === 'white' ? 'white' : 'black' } catch { return 'black' }
}

export function EraProvider({ children }) {
  const [era, setEra] = useState(readEra)
  useEffect(() => { try { localStorage.setItem('plica-era', era) } catch { /* storage unavailable */ } }, [era])
  return <EraCtx.Provider value={{ era, setEra }}>{children}</EraCtx.Provider>
}

export const useEra = () => useContext(EraCtx)

export const ERA_LABEL = {
  black: { short: 'Black', long: 'Black notation', sub: 'Ars Nova & Trecento · 14th c.' },
  white: { short: 'White', long: 'White notation', sub: '15th century' },
}

export function EraToggle({ compact }) {
  const { era, setEra } = useEra()
  return (
    <div className={`era-toggle${compact ? ' era-compact' : ''}`} role="radiogroup" aria-label="Notation era">
      {['black', 'white'].map(e => (
        <button key={e} role="radio" aria-checked={era === e}
          className={`era-opt${era === e ? ' on' : ''}`} onClick={() => setEra(e)}>
          <span className={`era-swatch era-swatch-${e}`} />
          <span className="era-text">
            <span className="era-name">{ERA_LABEL[e].long}</span>
            {!compact && <span className="era-sub">{ERA_LABEL[e].sub}</span>}
          </span>
        </button>
      ))}
    </div>
  )
}
