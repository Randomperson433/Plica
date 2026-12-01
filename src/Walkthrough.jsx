// Step-by-step walkthroughs: one worked example per topic, advanced a step at
// a time. Each step highlights the notes it's about and reveals values as
// they're worked out.
import { useEffect, useRef, useState, useCallback } from 'react'
import { Passage } from './components/ui'
import { useEra } from './lib/era'
import { renderLigatures } from './lib/ligature'
import { parse, MENS, TPM } from './lib/engine'
import { ModernValue } from './lib/modern'
import { rich } from './components/sign'

const CLEF = { type: 'clef' }
const T = (k, y, extra = {}) => ({ k, y, ...extra })
const R = (k, extra = {}) => ({ k, rest: true, ...extra })
const all = n => [...Array(n).keys()]

// ─── The walkthroughs ────────────────────────────────────────────────────────
// passage walks: { tokens, mens | vals (minims), sign, inserts, steps: [{ title, text, hi, show, bars }] }
//   hi: indices to highlight; show: indices whose value is revealed; bars: draw tempus barlines
// ligature walks: { spec, steps: [{ title, text, values }] }  values: string shown under the ligature

const LIG = {
  ligatures: [
    {
      title: 'Reading a four-note ligature',
      kind: 'ligature',
      spec: { notes: [{ dy: 0 }, { dy: -2 }, { dy: -1 }, { dy: 3 }], upStemFirst: true, obliquePairs: [[2, 3]] },
      steps: [
        { title: 'Count the notes', text: 'Four noteheads are joined into one shape. An oblique stroke counts as two notes, one at each end. So this is a quaternaria: four values to find.', values: '?  ?  ?  ?' },
        { title: 'Look at the start', text: 'There is a tail going **up** from the left side of the first note. That is *cum opposita proprietate*: the first **two** notes are semibreves.', values: 'S  S  ?  ?' },
        { title: 'Look at the end', text: 'The ligature ends in a descending **oblique**. The second half of an oblique is a **brevis**.', values: 'S  S  ?  B' },
        { title: 'Fill the middle', text: 'Every note between the start and the end is a **brevis**.', values: 'S  S  B  B' },
        { title: 'Done', text: 'S S B B. From here imperfection and alteration apply to these notes exactly as if they were written separately.', values: 'S  S  B  B' },
      ],
    },
    {
      title: 'Plain shapes, no tails',
      kind: 'ligature',
      spec: { notes: [{ dy: 0 }, { dy: 2 }, { dy: -2 }] },
      steps: [
        { title: 'Count the notes', text: 'Three square notes joined: a ternaria.', values: '?  ?  ?' },
        { title: 'The first note', text: 'No tail, and the line **descends** from the first note to the second. A plain descending start is a **longa**.', values: 'L  ?  ?' },
        { title: 'The last note', text: 'The final note is approached **from below** (the line rises to it) and has no tail: a **brevis**.', values: 'L  ?  B' },
        { title: 'The middle', text: 'Middle notes are always **breves**.', values: 'L  B  B' },
      ],
    },
  ],
}

function walksFor(topic, era) {
  if (LIG[topic]) return LIG[topic]
  const O = MENS.O, C = MENS.C
  if (topic === 'perfection') return [
    {
      title: 'Four semibreves between two breves (O)',
      tokens: [T('B', 4), T('S', 5), T('S', 6), T('S', 5), T('S', 4), T('B', 3)], mens: O, sign: 'O',
      steps: [
        { title: 'Know the mensuration', text: 'The sign is **O**: perfect tempus, minor prolation. A brevis is worth **three** semibreves unless something makes it imperfect.', hi: [] },
        { title: 'Find the large notes', text: 'At the tempus level the large notes are the **breves**. Find the next brevis after this one.', hi: [0, 5] },
        { title: 'Count what lies between', text: 'Between the two breves there are **four** semibreves.', hi: [1, 2, 3, 4] },
        { title: 'Three make a perfection', text: 'Three semibreves fill a perfect tempus on their own. Take the last three as that group.', hi: [2, 3, 4], show: [2, 3, 4] },
        { title: 'One is left over', text: 'A single leftover semibrevis **imperfects the brevis before it** (*a parte post*). That brevis loses a third: 2 semibreves instead of 3.', hi: [0, 1], show: [0, 1, 2, 3, 4] },
        { title: 'The last brevis', text: 'Nothing is left to imperfect the second brevis, so it stays **perfect**.', hi: [5], show: all(6) },
        { title: 'Check the barlines', text: 'Every tempus is full: B+S, S S S, B. The passage comes out even.', show: all(6), bars: true },
      ],
    },
    {
      title: 'Two semibreves: alteration (O)',
      tokens: [T('B', 4), T('S', 5), T('S', 6), T('B', 4)], mens: O, sign: 'O',
      steps: [
        { title: 'Find the large notes', text: 'Two breves, under O.', hi: [0, 3] },
        { title: 'Count', text: '**Two** semibreves lie between them. Two can’t make a perfection of three.', hi: [1, 2] },
        { title: 'Alter the second', text: 'The rule for two: the **second** is altered, doubled to 2 semibreves, so the pair fills a tempus (1 + 2).', hi: [2], show: [1, 2] },
        { title: 'Both breves stay perfect', text: 'Because the pair fills its own tempus, neither brevis is imperfected.', show: all(4), bars: true },
      ],
    },
  ]
  if (topic === 'coloration') return [
    {
      title: era === 'black' ? 'Red breves under O' : 'Blackened breves under O',
      tokens: [T('B', 4), { k: 'B', y: 5, col: true }, { k: 'B', y: 4, col: true }, { k: 'B', y: 3, col: true }, T('B', 4)], mens: O, sign: 'O',
      steps: [
        { title: 'Know the mensuration', text: 'Under **O** a plain brevis is perfect: 3 semibreves.', hi: [0], show: [0] },
        { title: 'Spot the colored group', text: era === 'black' ? 'Three breves are written in **red**.' : 'Three breves are **blackened**.', hi: [1, 2, 3] },
        { title: 'Perfect or imperfect value?', text: 'The colored value (the brevis) is **perfect** under O. Coloration on a perfect value means imperfection: each loses a third, 2 semibreves instead of 3.', hi: [1, 2, 3], show: [0, 1, 2, 3] },
        { title: 'Group them', text: 'Three colored breves (3 × 2 = 6 semibreves) take the time of **two** perfect breves. That is a hemiola.', hi: [1, 2, 3], show: [0, 1, 2, 3], bars: true },
        { title: 'Back to black', text: 'The last brevis is plain again, so it is perfect. Colored notes are never altered and don’t imperfect anything around them.', show: all(5), bars: true },
      ],
    },
    {
      title: 'Colored semibreves under C: a triplet',
      tokens: [T('B', 4), { k: 'S', y: 5, col: true }, { k: 'S', y: 4, col: true }, { k: 'S', y: 3, col: true }, T('B', 4)], mens: C, sign: 'C',
      steps: [
        { title: 'Know the mensuration', text: 'Under **C** the brevis is imperfect: 2 semibreves. The semibrevis is already imperfect too.', hi: [0], show: [0] },
        { title: 'Imperfect value colored', text: 'There is nothing to take away, so coloration here means **three in the time of two**: each colored semibrevis lasts ⅔ of a plain one.', hi: [1, 2, 3], show: [0, 1, 2, 3] },
        { title: 'Read it as a triplet', text: 'At 1:4 the three are triplet quarters, together filling one brevis.', show: all(5), bars: true },
      ],
    },
    ...(era === 'black' ? [{
      title: 'Senleches: red longa (Fuions de ci)',
      tokens: [T('S', 1), R('M'), T('S', 6), T('S', 4), T('M', 5), { k: 'L', y: 6, col: true }, T('B', -1)], vals: [2, 1, 2, 2, 1, 8, 4], sign: 'O',
      steps: [
        { title: 'The mensuration', text: 'O with imperfect modus: a brevis is 3 semibreves, a longa two breves (6 semibreves).', hi: [] },
        { title: 'The black notes', text: 'Semibreves and minims, with a minim rest. They already run off the beat: 2½ semibreves, then 2½ more.', hi: [0, 1, 2, 3, 4], show: [0, 1, 2, 3, 4] },
        { title: 'The red longa', text: 'Stoessel: in this piece red marks **imperfect longae and breves**. An imperfect longa of imperfect breves is 2 × 2 = **4 semibreves**.', hi: [5], show: [0, 1, 2, 3, 4, 5] },
        { title: 'Syncopation', text: 'Count in minims: the red longa starts 8 minims in, partway through the second tempus, and ends 16 minims in, partway through the third. It runs across the barlines: *syncopa colorata*. More black notes later bring the voice back onto the beat.', hi: [5], show: all(7) },
      ],
    }] : []),
  ]
  if (topic === 'mensuration') return [
    {
      title: 'Working out the mensuration from the notes',
      tokens: [T('B', 4), T('S', 5), T('S', 4), T('S', 3), T('B', 4), R('S'), T('S', 5), T('S', 6), T('B', 6)], mens: O,
      steps: [
        { title: 'No sign', text: 'Most fourteenth-century music has no mensuration sign. You infer it from the groups of notes.', hi: [] },
        { title: 'Look between breves', text: '**Three** semibreves between the first two breves.', hi: [1, 2, 3] },
        { title: 'Try imperfect tempus (C)', text: 'Under C a tempus holds only two semibreves: the third would push the second brevis off the beat.', hi: [3, 4] },
        { title: 'Try perfect tempus (O)', text: 'Under O three semibreves fill a tempus exactly. The breves fall on the beat.', hi: [1, 2, 3], show: [0, 1, 2, 3] },
        { title: 'Check the rest of the passage', text: 'A semibrevis rest and two semibreves: another three. Everything lands on a tempus.', hi: [5, 6, 7], show: all(9), bars: true },
        { title: 'Conclusion', text: 'Perfect tempus, minor prolation: **O**.', show: all(9), bars: true },
      ],
    },
  ]
  if (topic === 'proportions') return [
    {
      title: 'Sesquialtera: 3/2 after C',
      tokens: [T('S', 4), T('S', 5), T('B', 4), T('S', 5), T('S', 6), T('S', 5), T('S', 4), T('S', 3), T('S', 4)], vals: [2, 2, 4, 4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3], sign: 'C',
      inserts: { 3: [{ type: 'sign', sign: '3/2' }] },
      steps: [
        { title: 'Integer valor', text: 'Under **C** a semibrevis is 2 minims (a quarter at 1:4), a brevis 4.', hi: [0, 1, 2], show: [0, 1, 2] },
        { title: 'Read the numbers', text: '**3/2**: three notes now in the time of two before. Each note lasts 2 ÷ 3 of its normal value.', hi: [] , show: [0, 1, 2] },
        { title: 'Apply it', text: 'Each semibrevis after the sign is ⅔ of 2 minims = 1⅓ minims: triplet quarters at 1:4.', hi: [3, 4, 5], show: [0, 1, 2, 3, 4, 5] },
        { title: 'Check', text: 'Six semibreves under 3/2 fill the time of four plain ones (two breves of C).', hi: [3, 4, 5, 6, 7, 8], show: all(9) },
      ],
    },
  ]
  return []
}

// ─── Rendering ───────────────────────────────────────────────────────────────
// **bold** and *italic* in step text, then mensuration signs
function md(text) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((p, k) =>
    p.startsWith('**') ? <b key={k}>{rich(p.slice(2, -2))}</b>
      : p.startsWith('*') ? <i key={k}>{rich(p.slice(1, -1))}</i>
        : <span key={k}>{rich(p)}</span>)
}

function LigCanvas({ spec }) {
  const ref = useRef(null)
  const { era } = useEra()
  useEffect(() => { if (ref.current) renderLigatures(ref.current, [spec], { hollow: era === 'white', scale: 1.5 }) }, [spec, era])
  return <canvas ref={ref} />
}

function barsFor(walk, vals) {
  const unit = (walk.mens || MENS.O).t * (walk.mens || MENS.O).p * TPM
  const bars = new Set()
  let acc = 0
  vals.forEach((v, i) => { acc += v; if (acc % unit === 0 && i < vals.length - 1) bars.add(i) })
  return bars
}

function WalkFigure({ walk, step }) {
  const { era } = useEra()
  if (walk.kind === 'ligature') return (
    <div className="walk-lig">
      <LigCanvas spec={walk.spec} />
      <div className="walk-values">{step.values}</div>
    </div>
  )
  const vals = walk.vals ? walk.vals.map(v => v * TPM) : (parse(walk.tokens, walk.mens).vals || [])
  const show = new Set(step.show || [])
  const labels = walk.tokens.map((t, k) => show.has(k) && vals[k] != null ? <ModernValue ticks={vals[k]} rest={t.rest} /> : <span className="walk-q">{t.rest ? '' : '?'}</span>)
  const prefix = walk.sign && (era === 'white' || walk.vals) ? [CLEF, { type: 'sign', sign: walk.sign }] : [CLEF]
  return <Passage tokens={walk.tokens} prefix={prefix} labels={labels} hi={step.hi} inserts={walk.inserts} bars={step.bars ? barsFor(walk, vals) : undefined} />
}

function Walk({ walk }) {
  const [i, setI] = useState(0)
  const n = walk.steps.length
  const step = walk.steps[i]
  const next = useCallback(() => setI(k => Math.min(n - 1, k + 1)), [n])
  const back = useCallback(() => setI(k => Math.max(0, k - 1)), [])
  const ref = useRef(null)
  const onKey = e => { if (e.key === 'ArrowRight') { e.preventDefault(); next() } if (e.key === 'ArrowLeft') { e.preventDefault(); back() } }
  return (
    <section className="walk" tabIndex={0} ref={ref} onKeyDown={onKey} aria-label={walk.title}>
      <div className="walk-head">
        <span className="walk-title">{walk.title}</span>
        <span className="walk-count">Step {i + 1} of {n}</span>
      </div>
      <div className="walk-fig"><WalkFigure walk={walk} step={step} /></div>
      <div className="walk-text" aria-live="polite">
        <h3>{step.title}</h3>
        <p>{md(step.text)}</p>
      </div>
      <div className="walk-nav">
        <button className="btn btn-ghost" onClick={back} disabled={i === 0}>Back</button>
        <div className="walk-dots">{walk.steps.map((_, k) => <button key={k} className={k === i ? 'on' : k < i ? 'done' : ''} onClick={() => setI(k)} aria-label={`Step ${k + 1}`} />)}</div>
        {i < n - 1
          ? <button className="btn" onClick={next}>Next</button>
          : <button className="btn btn-ghost" onClick={() => setI(0)}>Start over</button>}
      </div>
    </section>
  )
}

export default function Walkthrough({ topic }) {
  const { era } = useEra()
  const walks = walksFor(topic, era)
  if (!walks.length) return <p>No walkthrough for this topic yet.</p>
  return (
    <div className="walks">
      <p className="glede">Work through each example one step at a time. Use Next and Back, or the arrow keys.</p>
      {walks.map(w => <Walk key={`${era}-${w.title}`} walk={w} />)}
    </div>
  )
}
