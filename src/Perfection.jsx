import { useState, useMemo } from 'react'
import { Shell, ModeCards, Runner } from './components/ui'
import { useEra } from './lib/era'
import { genPerfection, pick } from './lib/engine'
import { transcribeQuestion } from './lib/questions'

const ACCENT = '#3f4f8a'
const CLEF = { type: 'clef' }

const SETUP_TEXT = {
  tempus: { sign: 'O', name: 'tempus perfectum, prolatio minor', level: 'breves and semibreves', unit: 'B' },
  prolatio: { sign: 'C.', name: 'tempus imperfectum, prolatio maior', level: 'semibreves and minims', unit: 'B' },
  both: { sign: 'O.', name: 'tempus perfectum, prolatio maior', level: 'both levels at once', unit: 'B' },
  modus: { sign: null, name: 'modus perfectus, tempus imperfectum, prolatio minor', level: 'longae and breves', unit: 'L' },
}

const DIFF_TAG = { easy: 'Easy', medium: 'Medium', expert: 'Expert' }

function question(setupId, diff, era) {
  const gen = genPerfection(setupId, diff)
  const s = SETUP_TEXT[setupId]
  const showSign = era === 'white' && s.sign
  const prefix = showSign ? [CLEF, { type: 'sign', sign: s.sign }] : [CLEF]
  return transcribeQuestion({
    gen, era,
    tag: `${DIFF_TAG[diff]} · ${s.level}`,
    prompt: <>Give each note its modern value at 1:4 (minima = eighth note). {showSign ? '' : <span className="given">Mensuration: {s.name}.</span>}</>,
    prefix,
    unitKind: s.unit,
    explanation: diff === 'easy' ? <>Count the smaller notes between each pair of larger ones: three make a perfection, one imperfects (a parte post first), two means alteration of the second.</> : null,
  })
}

const MODES = {
  black: [
    { id: 'tempus:easy', level: 'Easy', label: 'Breves and semibreves', desc: 'Tempus perfectum: imperfection, alteration, similis ante similem.' },
    { id: 'prolatio:easy', level: 'Easy', label: 'Semibreves and minims', desc: 'Prolatio maior: the same rules one level down.' },
    { id: 'mixed:medium', level: 'Medium', label: 'Dots and rests', desc: 'Dots and rests, mixing O, C· and ⊙ so you have to watch the mensuration.' },
    { id: 'modus:expert', level: 'Expert', label: 'Longae and breves', desc: 'Perfect modus, as in motet tenors.' },
    { id: 'both:expert', level: 'Expert', label: 'Two levels at once', desc: 'Tempus perfectum with prolatio maior: semibreves and breves both perfect.' },
  ],
  white: [
    { id: 'tempus:easy', level: 'Easy', label: 'Breves and semibreves', desc: 'Under O: imperfection, alteration, similis ante similem.' },
    { id: 'prolatio:easy', level: 'Easy', label: 'Semibreves and minims', desc: 'Under C·: the same rules one level down.' },
    { id: 'mixed:medium', level: 'Medium', label: 'Dots and rests', desc: 'Dots and rests, mixing O, C· and ⊙ so you have to watch the mensuration.' },
    { id: 'both:expert', level: 'Expert', label: 'Two levels at once', desc: 'Under ⊙: semibreves and breves both perfect.' },
  ],
}

export default function Perfection() {
  const { era } = useEra()
  const [mode, setMode] = useState(null)
  const make = useMemo(() => {
    if (!mode) return null
    const [setup, diff] = mode.split(':')
    return () => question(setup === 'mixed' ? pick(['tempus', 'prolatio', 'both']) : setup, diff, era)
  }, [mode, era])
  const modes = MODES[era]
  const active = mode && modes.some(m => m.id === mode)
  return (
    <Shell title="Imperfection & Alteration" accent={ACCENT} guide="/guide/perfection" onTitle={() => setMode(null)}>
      {!active ? (
        <>
          <h1 className="game-title">Imperfection &amp; Alteration</h1>
          <p className="game-lede">Each passage is checked by a rules engine. Questions where the rules leave a choice are never generated, so every answer can be defended from the treatises.</p>
          <ModeCards modes={modes} onPick={setMode} />
        </>
      ) : (
        <Runner key={mode + era} total={8} make={make} onExit={() => setMode(null)}
          endNote={r => (r >= 0.9 ? 'Tinctoris would approve.' : r >= 0.6 ? 'Good work. The guide walks through the trickier cases.' : 'Have a look at the guide, then try again.')} />
      )}
    </Shell>
  )
}
