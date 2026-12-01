// The guides in interactive form: each topic is a tour that starts from
// "what is it?" and works through every section of the written guide, one
// step at a time, with drawn illustrations (value trees, timelines, notation).
import { useEffect, useRef, useState, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { Passage } from './components/ui'
import { useEra } from './lib/era'
import { renderLigatures } from './lib/ligature'
import { parse, MENS, TPM } from './lib/engine'
import { ModernValue } from './lib/modern'
import { rich, Sg } from './components/sign'
import { RED } from './lib/draw'

const CLEF = { type: 'clef' }
const T = (k, y, extra = {}) => ({ k, y, ...extra })
const R = (k, extra = {}) => ({ k, rest: true, ...extra })
const C_ = (k, y, extra = {}) => ({ k, y, col: true, ...extra })
const range = n => [...Array(n).keys()]
const NAME = { X: 'maxima', L: 'longa', B: 'brevis', S: 'semibrevis', M: 'minima', SM: 'semiminima', FU: 'fusa' }

// ─── Illustrations ───────────────────────────────────────────────────────────
// A mensural note drawn in SVG, centred on (x, y)
function NoteGlyph({ k, x, y, red, hollow, s = 1 }) {
  const col = red ? RED : '#1c1b19'
  // the semiminima and fusa are blackened even in white notation
  const solid = !hollow || k === 'SM' || k === 'FU'
  const fill = solid ? col : 'none'
  const sw = solid ? 0 : 1.6
  const w = 15 * s, h = 13 * s
  if (k === 'L' || k === 'B' || k === 'X') {
    const bw = k === 'X' ? w * 2 : w
    return <g>
      <rect x={x - bw / 2} y={y - h / 2} width={bw} height={h} fill={fill} stroke={col} strokeWidth={sw} />
      {/* the stem continues the right side: on a void note the outline is centred on the edge */}
      {k !== 'B' && <line x1={solid ? x + bw / 2 - 0.8 : x + bw / 2} y1={y} x2={solid ? x + bw / 2 - 0.8 : x + bw / 2} y2={y + 30 * s} stroke={col} strokeWidth={1.6} />}
    </g>
  }
  const d = `M${x},${y - h * 0.62} L${x + w * 0.45},${y} L${x},${y + h * 0.62} L${x - w * 0.45},${y} Z`
  return <g>
    <path d={d} fill={fill} stroke={col} strokeWidth={sw} />
    {(k === 'M' || k === 'SM' || k === 'FU') && <line x1={x} y1={y - h * 0.62} x2={x} y2={y - h * 0.62 - 24 * s} stroke={col} strokeWidth={1.5} />}
    {k === 'FU' && <path d={`M${x},${y - h * 0.62 - 24 * s} q${7 * s},${3 * s} ${8 * s},${11 * s}`} fill="none" stroke={col} strokeWidth={1.5} />}
  </g>
}

// A division tree: a value split into the next smaller ones, level by level.
// levels: [{ k: 'B', n: 3, label: 'tempus perfectum' }, { k: 'S', n: 2, ... }, { k: 'M' }]
function Tree({ levels, hollow, red }) {
  const leaves = levels.slice(0, -1).reduce((a, l) => a * l.n, 1)
  const W = Math.max(260, leaves * 34 + 160), rowH = 76
  const H = levels.length * rowH + 10
  const nodes = []
  let xs = [W / 2 + 60]
  levels.forEach((lv, li) => {
    const y = 34 + li * rowH
    xs.forEach((x, i) => nodes.push(<NoteGlyph key={`n${li}-${i}`} k={lv.k} x={x} y={y} hollow={hollow} red={red && li === 0} />))
    nodes.push(<text key={`t${li}`} x={8} y={y + 4} className="tree-label">{NAME[lv.k]}{lv.label ? <tspan className="tree-sub"> · {svgRich(lv.label)}</tspan> : null}</text>)
    if (li < levels.length - 1) {
      const n = lv.n, span = (W - 170) / (xs.length * n)
      const next = []
      xs.forEach((x, i) => {
        const base = 160 + span * n * i
        for (let c = 0; c < n; c++) {
          const cx = base + span * (c + 0.5)
          next.push(cx)
          nodes.push(<line key={`l${li}-${i}-${c}`} x1={x} y1={y + 14} x2={cx} y2={y + rowH - 22} className="tree-edge" />)
        }
      })
      xs = next
    }
  })
  return <svg className="walk-svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img">{nodes}</svg>
}

// Mensuration signs inside SVG text: the Noto Music glyphs, in a tspan
const SVG_SIGN = { '⊙': '\u{1D1C7}', 'C·': '\u{1D1CA}', O: '\u{1D1C8}', C: '\u{1D1CB}' }
function svgRich(str) {
  if (typeof str !== 'string') return str
  return str.split(/(⊙|C·|(?<![A-Za-z])[OC](?![A-Za-z·]))/).filter(Boolean)
    .map((p, i) => SVG_SIGN[p] ? <tspan key={i} className="tl-sign">{SVG_SIGN[p]}</tspan> : p)
}

// Durations as blocks on a line. rows: [{ label, segs: [{ v (minims), t, c: 'ink'|'red'|'accent'|'faint'|'gone', k }] }]
// grid: minims per tempus (dashed lines)
function Timeline({ rows, grid, unit = 26 }) {
  const total = Math.max(...rows.map(r => r.segs.reduce((a, s) => a + s.v, 0)))
  const L = 150, W = L + total * unit + 12, rowH = 46, H = rows.length * rowH + 14
  const els = []
  if (grid) for (let m = 0; m <= total + 1e-9; m += grid) els.push(<line key={`g${m}`} x1={L + m * unit} x2={L + m * unit} y1={2} y2={H - 4} className="tl-grid" />)
  rows.forEach((r, ri) => {
    const y = 8 + ri * rowH
    els.push(<text key={`lab${ri}`} x={0} y={y + 22} className="tl-label">{svgRich(r.label)}</text>)
    let x = L
    r.segs.forEach((s, si) => {
      const w = s.v * unit
      els.push(<g key={`s${ri}-${si}`} className={`tl-seg tl-${s.c || 'ink'}`}>
        <rect x={x + 1.5} y={y + 4} width={Math.max(0, w - 3)} height={rowH - 14} rx={5} />
        {s.t && <text x={x + w / 2} y={y + 22} textAnchor="middle">{s.t}</text>}
      </g>)
      x += w
    })
  })
  return <svg className="walk-svg" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img">{els}</svg>
}

function Signs({ items }) {
  return <div className="walk-signs">{items.map(([s, cap]) => <div key={cap} className="walk-sign"><span className="walk-sign-g"><Sg s={s} /></span><span>{cap}</span></div>)}</div>
}

function LigCanvas({ spec, scale = 1.5 }) {
  const ref = useRef(null)
  const { era } = useEra()
  useEffect(() => { if (ref.current) renderLigatures(ref.current, [spec], { hollow: era === 'white', scale }) }, [spec, era, scale])
  return <canvas ref={ref} />
}

function barsFor(mens, vals) {
  const unit = mens.t * mens.p * TPM
  const bars = new Set()
  let acc = 0
  vals.forEach((v, i) => { acc += v; if (acc % unit === 0 && i < vals.length - 1) bars.add(i) })
  return bars
}

function Notation({ f }) {
  const { era } = useEra()
  const mens = f.mens || MENS.O
  const vals = f.vals ? f.vals.map(v => v * TPM) : (parse(f.tokens, mens).vals || [])
  const show = new Set(f.show === 'all' ? range(f.tokens.length) : f.show || [])
  const labels = f.noLabels ? undefined : f.tokens.map((t, k) => show.has(k) && vals[k] != null ? <ModernValue ticks={vals[k]} rest={t.rest} /> : <span className="walk-q">{t.rest || f.blank ? '' : '?'}</span>)
  const signed = f.sign && (era === 'white' || f.forceSign)
  const prefix = signed ? [CLEF, { type: 'sign', sign: f.sign }] : [CLEF]
  return <Passage tokens={f.tokens} prefix={prefix} labels={labels} hi={f.hi} inserts={f.inserts} bars={f.bars ? barsFor(mens, vals) : undefined} />
}

function Figure({ f }) {
  if (!f) return null
  if (f.type === 'tree') return <Tree {...f} />
  if (f.type === 'timeline') return <Timeline {...f} />
  if (f.type === 'signs') return <Signs items={f.items} />
  if (f.type === 'lig') return (
    <div className="walk-ligs">
      {f.specs.map((s, i) => (
        <div key={i} className="walk-lig">
          <LigCanvas spec={s.spec} />
          <div className="walk-values">{s.values}</div>
        </div>
      ))}
    </div>
  )
  if (f.type === 'stack') return <div className="walk-stack">{f.items.map((x, i) => <Figure key={i} f={x} />)}</div>
  return <Notation f={f} />
}

// **bold** and *italic* in step text, then mensuration signs
function md(text) {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).filter(Boolean).map((p, k) =>
    p.startsWith('**') ? <b key={k}>{rich(p.slice(2, -2))}</b>
      : p.startsWith('*') ? <i key={k}>{rich(p.slice(1, -1))}</i>
        : <span key={k}>{rich(p)}</span>)
}

// ─── Tours ───────────────────────────────────────────────────────────────────
// Each tour: chapters [{ name, steps: [{ title, text, fig }] }]
const TL = (rows, grid, unit) => ({ type: 'timeline', rows, grid, unit })
const seg = (v, t, c) => ({ v, t, c })
const Ss = (n, c = 'ink', t = 'S') => range(n).map(() => seg(2, t, c))

function ligaturesTour(era) {
  const L = (spec, values) => ({ spec, values })
  return [
    { name: 'What is a ligature?', steps: [
      { title: 'One shape, several notes', text: 'A **ligature** is two or more notes written joined together as one shape. Scribes used them for groups of notes sung on a single syllable, inherited from the note-groups of chant.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: 2 }, { dy: -2 }] }, ''), L({ notes: [{ dy: 0 }, { dy: -2 }], upStemFirst: true }, '')] } },
      { title: 'Why it matters', text: 'Inside a ligature, a square note does **not** automatically mean a brevis. Its value comes from its **position** and the **shape** around it. Reading a ligature means turning the shape back into separate values.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: 2 }, { dy: -2 }] }, 'L  B  B')] } },
      { title: 'The two questions', text: 'Every ligature is read with two questions: what is the **first** note (its *proprietas*), and what is the **last** note (its *perfectio*)? Everything in between is a **brevis**.' },
    ] },
    { name: 'The first note', steps: [
      { title: 'Plain descending start', text: 'A plain square that **descends** to the second note begins with a **longa**.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: 2 }] }, 'L  L')] } },
      { title: 'Plain ascending start', text: 'A plain square that **ascends** to the second note begins with a **brevis**.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }] }, 'B  B')] } },
      { title: 'A downward tail on the left', text: 'A **downward tail** on the left reverses this: a descending start becomes a brevis, an ascending one a longa.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: 2 }], downStemFirstLeft: true }, 'B  L')] } },
      { title: 'An upward tail: two semibreves', text: 'An **upward tail** on the left makes the first **two** notes semibreves, whatever the direction. This is *cum opposita proprietate* (c.o.p.), the most common ligature of all in later music.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }], upStemFirst: true }, 'S  S'), L({ notes: [{ dy: 0 }, { dy: 2 }, { dy: 1 }], upStemFirst: true }, 'S  S  L')] } },
    ] },
    { name: 'The last note', steps: [
      { title: 'Approached from above', text: 'A final square that the line **descends** to is a **longa**.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }, { dy: 2 }] }, 'B  B  L')] } },
      { title: 'Approached from below', text: 'A final square that the line **rises** to is a **brevis**.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: 2 }, { dy: -2 }] }, 'L  B  B')] } },
      { title: 'A right tail', text: 'A **downward tail on the right** of an ascending final note makes it a longa.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }], downStemLastRight: true }, 'B  L')] } },
      { title: 'Obliques', text: 'An **oblique** (a slanted stroke) stands for just two notes, one at each end. When it closes the ligature, its second note is a **brevis**.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: 2 }], obliquePairs: [[0, 1]] }, 'L  B')] } },
    ] },
    { name: 'Putting it together', steps: [
      { title: 'Count the notes', text: 'Four noteheads; the oblique counts as two. A quaternaria.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }, { dy: -1 }, { dy: 3 }], upStemFirst: true, obliquePairs: [[2, 3]] }, '?  ?  ?  ?')] } },
      { title: 'The start', text: 'An upward tail: the first two are **semibreves**.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }, { dy: -1 }, { dy: 3 }], upStemFirst: true, obliquePairs: [[2, 3]] }, 'S  S  ?  ?')] } },
      { title: 'The end', text: 'A descending oblique: its second note is a **brevis**.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }, { dy: -1 }, { dy: 3 }], upStemFirst: true, obliquePairs: [[2, 3]] }, 'S  S  ?  B')] } },
      { title: 'The middle', text: 'Everything else is a **brevis**. From here, imperfection and alteration apply to these notes as if they were written separately.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }, { dy: -1 }, { dy: 3 }], upStemFirst: true, obliquePairs: [[2, 3]] }, 'S  S  B  B')] } },
    ] },
    ...(era === 'black' ? [{ name: 'The plica', steps: [
      { title: 'What is a plica?', text: 'A **plica** (“fold”) is a longa or brevis with two extra strokes. It adds a short passing note a step above or below, sung at the end of the main note, often on a consonant like l, m, n or r. This site is named after it.', fig: { tokens: [T('L', 3, { plica: 'down' }), T('L', 5, { plica: 'up' }), T('B', 3, { plica: 'down' }), T('B', 5, { plica: 'up' })], noLabels: true } },
      { title: 'Reading the strokes', text: 'Strokes **up**: the passing note is above (*ascendens*). Strokes **down**: below (*descendens*). On a **longa** the right stroke is longer; on a **brevis**, the left one.', fig: { tokens: [T('L', 3, { plica: 'down' }), T('B', 3, { plica: 'down' })], noLabels: true, hi: [1] } },
      { title: 'It adds no time', text: 'The passing note takes its share out of the main note. For perfection and alteration, a plica counts exactly like a plain longa or brevis.', fig: TL([{ label: 'plica brevis', segs: [seg(3, 'C', 'ink'), seg(1, 'B♭', 'accent')] }, { label: 'plain brevis', segs: [seg(4, 'C', 'ink')] }]) },
      { title: 'In the sources', text: 'Machaut’s Mass is one of the last French works to use it; the Agnus Dei tenor in *From the sources* has one. Editors disagree on the passing note’s length: Leech-Wilkinson writes a dotted quarter and an eighth, Cross two quarters.' },
    ] }] : []),
    { name: 'Both eras', steps: [
      { title: 'Black and white', text: era === 'black' ? 'The same rules hold in white notation later on; white ligatures are just void. In black notation the shapes are full.' : 'The rules are unchanged from black notation; white ligatures are void. By the late fifteenth century the c.o.p. pair (S S) was by far the most common.', fig: { type: 'lig', specs: [L({ notes: [{ dy: 0 }, { dy: -2 }], upStemFirst: true }, 'S  S')] } },
      { title: 'Practice', text: 'The Ligatures game asks for L, B or S for each note, in order.' },
    ] },
  ]
}

function mensurationTour(era) {
  const hollow = era === 'white'
  return [
    { name: 'What is mensuration?', steps: [
      { title: 'No time signatures, no fixed lengths', text: 'In mensural notation a note shape does not have a fixed length. A brevis can be worth **three** semibreves or **two**. **Mensuration** is the system that says which.', fig: TL([{ label: 'brevis, perfect', segs: Ss(3) }, { label: 'brevis, imperfect', segs: Ss(2) }]) },
      { title: 'Perfect and imperfect', text: 'Division into **three** is called **perfect**, after the Trinity; division into **two** is **imperfect**. Every level of the system is one or the other.', fig: { type: 'tree', hollow, levels: [{ k: 'B', n: 3, label: 'perfect: 3' }, { k: 'S' }] } },
      { title: 'The note values', text: 'From long to short: **maxima, longa, brevis, semibrevis, minima**. Each is divided into the next one down, in twos or threes.', fig: { tokens: [T('X', 4), T('L', 4), T('B', 4), T('S', 4), T('M', 4)], noLabels: true } },
      ...(era === 'white' ? [
        { title: 'Below the minima', text: 'White notation adds two smaller values, both always **imperfect**: a minima is two **semiminimae**, a semiminima two **fusae**. The semiminima is a blackened minima; the fusa adds a flag. At 1:4 they are a sixteenth and a thirty-second.', fig: { type: 'tree', hollow, levels: [{ k: 'M', n: 2, label: 'always 2' }, { k: 'SM', n: 2, label: 'always 2' }, { k: 'FU' }] } },
        { title: 'Blackened, not colored', text: 'Two semiminimae look like two colored minims. A group of **three** blackened minims is usually coloration (three in the time of two); a **pair** is usually semiminimae.', fig: { tokens: [T('S', 4), T('SM', 5), T('SM', 4), T('S', 3), { type: 'gap' }, T('S', 4), C_('M', 4), C_('M', 5), C_('M', 4), T('S', 3)], noLabels: true } },
      ] : []),
    ] },
    { name: 'Three levels', steps: [
      { title: 'Modus: longa into breves', text: '**Modus** says how many breves make a longa.', fig: { type: 'tree', hollow, levels: [{ k: 'L', n: 2, label: 'modus imperfectus' }, { k: 'B' }] } },
      { title: 'Tempus: brevis into semibreves', text: '**Tempus** says how many semibreves make a brevis. This is the level that matters most: it sets the length of the “bar”.', fig: { type: 'tree', hollow, levels: [{ k: 'B', n: 3, label: 'tempus perfectum' }, { k: 'S' }] } },
      { title: 'Prolatio: semibrevis into minims', text: '**Prolatio** says how many minims make a semibrevis: **major** (3) or **minor** (2).', fig: { type: 'tree', hollow, levels: [{ k: 'S', n: 3, label: 'prolatio maior' }, { k: 'M' }] } },
      { title: 'All together', text: 'Tempus and prolation together give the inside of one brevis. Here: perfect tempus, minor prolation. 3 × 2 = **6 minims** per brevis.', fig: { type: 'tree', hollow, levels: [{ k: 'B', n: 3, label: 'tempus perfectum' }, { k: 'S', n: 2, label: 'prolatio minor' }, { k: 'M' }] } },
    ] },
    { name: 'The four mensurations', steps: [
      { title: 'Circle and semicircle', text: 'A **circle** means perfect tempus; a **semicircle**, imperfect. A **dot** inside means major prolation.', fig: { type: 'signs', items: [['Od', 'perfect, major'], ['O', 'perfect, minor'], ['Cd', 'imperfect, major'], ['C', 'imperfect, minor']] } },
      { title: 'One brevis in each', text: 'The minim is the same length in all four, so the brevis comes out 9, 6, 6 or 4 minims long.', fig: TL([
        { label: '⊙  (9/8)', segs: range(3).map(() => seg(3, 'S', 'ink')) },
        { label: 'O  (3/4)', segs: Ss(3) },
        { label: 'C·  (6/8)', segs: range(2).map(() => seg(3, 'S', 'ink')) },
        { label: 'C  (2/4)', segs: Ss(2) },
      ], null, 22) },
      { title: 'At 1:4', text: 'The games transcribe with minima = eighth note. So under O a brevis is a dotted half (3/4), under C a half (2/4), under C· a dotted half (6/8), under ⊙ a dotted half tied to a dotted quarter (9/8).', fig: { tokens: [T('B', 4), T('S', 5), T('S', 4), T('S', 3)], mens: MENS.O, sign: 'O', show: 'all' } },
    ] },
    ...(era === 'black' ? [
      { name: 'Inferring it (14th c.)', steps: [
        { title: 'Usually no sign', text: 'Fourteenth-century scribes rarely wrote the sign. You work it out from the notes.', fig: { tokens: [T('B', 4), T('S', 5), T('S', 4), T('S', 3), T('B', 4), R('S'), T('S', 5), T('S', 6), T('B', 6)], mens: MENS.O } },
        { title: 'Groups between breves', text: '**Three** semibreves between two breves fill a perfect tempus. Under C the third would push the next brevis off the beat.', fig: { tokens: [T('B', 4), T('S', 5), T('S', 4), T('S', 3), T('B', 4), R('S'), T('S', 5), T('S', 6), T('B', 6)], mens: MENS.O, hi: [1, 2, 3] } },
        { title: 'It all comes out even', text: 'Read as O, every brevis lands on a tempus. That settles it.', fig: { tokens: [T('B', 4), T('S', 5), T('S', 4), T('S', 3), T('B', 4), R('S'), T('S', 5), T('S', 6), T('B', 6)], mens: MENS.O, show: 'all', bars: true } },
        { title: 'Other clues', text: 'Minims in **threes** suggest major prolation, in twos minor. **Rests** never change length, so they are reliable: a longa rest spanning three spaces is perfect.', fig: { tokens: [R('L', { perfect: true }), R('L', { perfect: true }), { type: 'gap' }, R('L'), R('L')], noLabels: true } },
      ] },
      { name: 'Modus', steps: [
        { title: 'Modus in motet tenors', text: 'Modus matters in long tenor lines. It is shown by long rests, by red notes, or in Vitry by a square with three strokes (perfect) or two (imperfect).', fig: { type: 'tree', hollow, levels: [{ k: 'L', n: 3, label: 'modus perfectus' }, { k: 'B' }] } },
        { title: 'Same rules, one level up', text: 'In perfect modus a longa before a longa is worth three tempora, and the second of two breves between longae is altered.', fig: { tokens: [T('L', 4), T('B', 5), T('B', 6), T('L', 4)], mens: { ...MENS.C, m: 3 }, show: 'all' } },
      ] },
      { name: 'Italian divisiones', steps: [
        { title: 'Dividing the brevis directly', text: 'Marchetto of Padua’s system divides the brevis straight into minims and marks the division with a letter: .q. (4), .i. (6, imperfect), .p. (6, perfect), .n. (9), .o. (8), .d. (12).', fig: TL([{ label: '.q. quaternaria', segs: range(4).map(() => seg(1.5, 'M')) }, { label: '.p. senaria perfecta', segs: range(6).map(() => seg(1, 'M')) }, { label: '.n. novenaria', segs: range(9).map(() => seg(2 / 3, '')) }], null, 36) },
        { title: 'Via naturae, via artis', text: 'Each brevis is closed off by dots; there is no alteration. With too few semibreves, *via naturae* lengthens the **last** one (2 + 4 in .p.); a downward tail lengthens the first instead (*via artis*, 4 + 2).', fig: TL([{ label: 'via naturae', segs: [seg(2, 'S'), seg(4, 'S', 'accent')] }, { label: 'via artis', segs: [seg(4, 'S', 'accent'), seg(2, 'S')] }], 6, 30) },
      ] },
      { name: 'Ars subtilior', steps: [
        { title: 'New shapes and numbers', text: 'Late-century sources add numerals, special note shapes and many kinds of coloration. Meanings can change from source to source; see the Coloration and Proportions tours.' },
      ] },
    ] : [
      { name: 'Fifteenth century', steps: [
        { title: 'The sign is written', text: 'By now the mensuration sign is normally written. C· is common early in the century; from the second quarter O takes over.', fig: { type: 'signs', items: [['O', 'perfect, minor'], ['C', 'imperfect, minor'], ['Cd', 'imperfect, major'], ['Od', 'perfect, major']] } },
        { title: 'Cut signs', text: 'A stroke through the sign (¢, ⦶) keeps the relationships but speeds the notes up: the beat moves from the semibrevis to the brevis. Against an uncut sign it is exactly 2:1.', fig: { type: 'signs', items: [['C', 'beat on S'], ['Ccut', 'beat on B']] } },
        { title: 'Disputed: successive cut signs', text: 'Whether ¢ after C means exactly twice as fast is still argued. Tinctoris says “somewhat faster”; Heyden teaches strict 2:1.' },
        { title: 'Proportions and numbers', text: 'Numerals (2, 3/2, 4/3) scale the values; the Proportions tour covers them. O3 and C3 are genuinely ambiguous, so the games keep them out.' },
        { title: 'Modus and augmentation', text: 'Modus is usually shown by long rests. O2 or C2 can mean *modus cum tempore*; after about 1480, ⊙ or C· against other signs usually means augmentation for a cantus firmus.' },
      ] },
    ]),
  ]
}

function perfectionTour(era) {
  const O = MENS.O
  const between = (n, extra = {}) => ({ tokens: [T('B', 4), ...range(n).map(i => T('S', [5, 6, 5, 4, 3][i])), T('B', 3)], mens: O, sign: 'O', ...extra })
  return [
    { name: 'What is imperfection?', steps: [
      { title: 'A perfect note can lose a third', text: 'Under O a brevis is **perfect**: three semibreves. But when a semibrevis sits next to it, the brevis can give up one of its three to make room. That is **imperfection**.', fig: TL([{ label: 'perfect brevis', segs: Ss(3) }, { label: 'imperfected', segs: [...Ss(2), seg(2, 'S', 'gone')] }], 6) },
      { title: 'Why?', text: 'The tempus must stay full. A brevis and a lone semibrevis would make 4 semibreves, which is no whole tempus. So the brevis shrinks to 2, and the pair fills exactly one tempus of 3.', fig: TL([{ label: 'written', segs: [seg(6, 'B'), seg(2, 'S', 'accent')] }, { label: 'sung', segs: [seg(4, 'B (2)'), seg(2, 'S', 'accent')] }], 6) },
      { title: 'And alteration', text: 'The opposite also happens: a small note can **double** to fill a perfection. That is **alteration**.', fig: TL([{ label: 'two semibreves', segs: [seg(2, 'S'), seg(2, 'S', 'gone')] }, { label: 'second altered', segs: [seg(2, 'S'), seg(4, 'S × 2', 'accent')] }], 6) },
      { title: 'The method', text: 'Find two large notes (say breves under O), count the small notes (semibreves) between them, and apply the rule for that number.' },
    ] },
    { name: 'Counting', steps: [
      { title: 'None: perfect', text: 'Nothing between two breves: the first stays perfect. *Similis ante similem perfecta*.', fig: { tokens: [T('B', 4), T('B', 3)], mens: O, sign: 'O', show: 'all', bars: true } },
      { title: 'One: imperfection', text: 'One semibrevis imperfects the brevis **before** it (*a parte post*).', fig: between(1, { show: 'all', hi: [0, 1], bars: true }) },
      { title: 'Two: alteration', text: 'Two semibreves: the **second** is altered.', fig: between(2, { show: 'all', hi: [2], bars: true }) },
      { title: 'Three: a perfection', text: 'Three fill a tempus on their own; both breves stay perfect.', fig: between(3, { show: 'all', hi: [1, 2, 3], bars: true }) },
      { title: 'Four: three plus one', text: 'Three make a perfection; the one left over imperfects the first brevis.', fig: between(4, { show: 'all', hi: [0, 1], bars: true }) },
      { title: 'Five: three plus two', text: 'Three make a perfection and the remaining two imperfect **both** breves, one each.', fig: between(5, { show: 'all', hi: [0, 1, 5, 4], bars: true }) },
    ] },
    { name: 'Step through one', steps: [
      { title: 'Find the large notes', text: 'Under O, the breves.', fig: between(4, { hi: [0, 5] }) },
      { title: 'Count', text: 'Four semibreves between them.', fig: between(4, { hi: [1, 2, 3, 4] }) },
      { title: 'Three make a perfection', text: 'Take the last three.', fig: between(4, { hi: [2, 3, 4], show: [2, 3, 4] }) },
      { title: 'One is left', text: 'It imperfects the brevis before it: 2 instead of 3.', fig: between(4, { hi: [0, 1], show: [0, 1, 2, 3, 4] }) },
      { title: 'Check', text: 'B+S, S S S, B: every tempus is full.', fig: between(4, { show: 'all', bars: true }) },
    ] },
    { name: 'Rests', steps: [
      { title: 'Rests never change', text: 'A rest can cause imperfection, and can stand first in a pair before an altered note, but a rest is never imperfected or altered itself.', fig: { tokens: [T('B', 4), T('S', 5), R('S'), T('B', 4)], mens: O, sign: 'O', show: 'all', hi: [2] } },
      { title: 'So here: imperfection on both sides', text: 'The second unit is a rest, so it can’t be altered. Instead both breves are imperfected.', fig: { tokens: [T('B', 4), T('S', 5), R('S'), T('B', 4)], mens: O, sign: 'O', show: 'all', bars: true, hi: [0, 3] } },
    ] },
    { name: 'Dots', steps: [
      { title: 'Dot of perfection', text: 'A dot after a large note keeps it **perfect**. A lone semibrevis after it then imperfects the **next** brevis (*a parte ante*).', fig: { tokens: [T('B', 4, { dot: true }), T('S', 5), T('B', 4)], mens: O, sign: 'O', show: 'all', hi: [0, 2], bars: true } },
      { title: 'Dot of division', text: 'Between small notes a dot marks a boundary between perfections. Here it blocks the alteration, so both breves are imperfected.', fig: { tokens: [T('B', 4), T('S', 5, { dot: true }), T('S', 6), T('B', 4)], mens: O, sign: 'O', show: 'all', hi: [1], bars: true } },
      { title: 'Dot of addition', text: 'After a value whose own level is imperfect, a dot adds half, just as today.', fig: { tokens: [T('S', 4, { dot: true }), T('M', 5), T('S', 4)], mens: MENS.C, sign: 'C', show: 'all' } },
    ] },
    { name: 'Other levels', steps: [
      { title: 'Under C·', text: 'Read the same patterns one level down: semibreves are the large notes, minims the small ones.', fig: { tokens: [T('S', 4), T('M', 3), T('M', 4), T('S', 5), T('M', 6), T('S', 5)], mens: MENS.Cd, sign: 'C.', show: 'all', hi: [2, 4] } },
      { title: 'Under ⊙ and in perfect modus', text: era === 'black' ? 'Under ⊙ both levels are perfect: work out the minims first, then the semibreves. In perfect modus the same patterns apply to longae and breves, common in motet tenors.' : 'Under ⊙ both levels are perfect: work out the minims first, then the semibreves. Perfect modus survives mainly in cantus firmus tenors.' },
    ] },
    { name: 'Left out', steps: [
      { title: 'What the games avoid', text: 'Six small notes between large ones, a dotted semibrevis then a minim under O, and imperfection by a note two levels smaller have no single agreed reading, so the games never generate them.' },
      { title: 'Transcribing', text: 'At 1:4 a perfect brevis under O is a dotted half; imperfect, a half. After checking, barlines show each tempus.', fig: between(1, { show: 'all', bars: true }) },
    ] },
  ]
}

function colorationTour(era) {
  const black = era === 'black'
  const c = black ? 'red' : 'blackened'
  const tlc = black ? 'red' : 'ink'
  return [
    { name: 'What is coloration?', steps: [
      { title: black ? 'Red notes' : 'Filled-in notes', text: black ? 'In black notation, **coloration** means writing notes in **red** ink (or, in some later sources, void). The color changes how long the notes are.' : 'In white notation the noteheads are normally void (hollow). **Coloration** means filling them in. The color changes how long the notes are.', fig: { tokens: [T('B', 4), C_('B', 5), C_('B', 4), C_('B', 3), T('B', 4)], noLabels: true, hi: [1, 2, 3] } },
      { title: 'The core idea', text: 'A colored note is worth **two thirds** of its plain value. What that sounds like depends on whether the colored value is perfect or imperfect.', fig: TL([{ label: 'plain', segs: [seg(3, 'B')] }, { label: c, segs: [seg(2, 'B', tlc)] }], null, 40) },
    ] },
    { name: 'On a perfect value', steps: [
      { title: 'Coloration = imperfection', text: 'Under O a brevis is perfect (3 S). Colored, it loses a third: **2 S**.', fig: { tokens: [T('B', 4), C_('B', 5), T('B', 4)], mens: MENS.O, sign: 'O', show: [0, 1], hi: [1] } },
      { title: 'Three for two: hemiola', text: `Three ${c} breves (3 × 2 = 6 S) fill the time of **two** perfect ones.`, fig: TL([{ label: 'black', segs: [seg(6, 'B'), seg(6, 'B')] }, { label: c, segs: [seg(4, 'B', tlc), seg(4, 'B', tlc), seg(4, 'B', tlc)] }], 6, 22) },
      { title: 'In notation', text: 'Barlines at each tempus: the colored breves run across them in twos.', fig: { tokens: [T('B', 4), C_('B', 5), C_('B', 4), C_('B', 3), T('B', 4)], mens: MENS.O, sign: 'O', show: 'all', bars: true } },
    ] },
    { name: 'On an imperfect value', steps: [
      { title: 'Coloration = triplet', text: 'Under C the semibrevis is already imperfect. Colored, three take the time of two: a **triplet**.', fig: TL([{ label: 'black', segs: [seg(2, 'S'), seg(2, 'S')] }, { label: c, segs: range(3).map(() => seg(4 / 3, 'S', tlc)) }], 2, 40) },
      { title: 'In notation', text: 'At 1:4, triplet quarters.', fig: { tokens: [T('B', 4), C_('S', 5), C_('S', 4), C_('S', 3), T('B', 4)], mens: MENS.C, sign: 'C', show: 'all', bars: true } },
    ] },
    { name: 'Rules', steps: [
      { title: 'Values at a glance (minims)', text: 'O: colored brevis = 4. C: colored brevis = 8/3, semibrevis = 4/3. C·: colored semibrevis = 2. Any colored minim = 2/3.', fig: TL([{ label: 'B under O', segs: [seg(4, '4', tlc)] }, { label: 'B under C', segs: [seg(8 / 3, '8/3', tlc)] }, { label: 'S under C', segs: [seg(4 / 3, '4/3', tlc)] }, { label: 'S under C·', segs: [seg(2, '2', tlc)] }, { label: 'M', segs: [seg(2 / 3, '', tlc)] }], null, 40) },
      { title: 'Groups, not single notes', text: 'Colored notes are never altered and not imperfected further. Coloration nearly always comes in groups; a scribe colored a lone note only when the rules couldn’t produce its value any other way.' },
      { title: 'Rests and ligatures', text: 'In white notation rests inside a colored passage count like notes. In a partly colored ligature only the colored note changes.' },
    ] },
    ...(black ? [
      { name: 'Red in the 14th century', steps: [
        { title: 'Vitry’s list', text: 'Vitry’s *Ars nova* gives red several jobs: a different mensuration from the black notes; three red tempora in the time of two; octave transposition; marking the plainsong; and overriding the usual rules (stopping an alteration).' },
        { title: 'Machaut', text: 'Machaut uses red to change modus in Motets 5 and 23, and simply to make breves imperfect under O. Later copies sometimes write void black instead of red, with the same meaning.' },
      ] },
      { name: 'Ars subtilior', steps: [
        { title: 'No single meaning', text: 'In the late fourteenth century red still says “read these differently,” but how differently is decided **piece by piece**: by a canon, by numerals, or by what makes the voices fit.' },
        { title: 'Proportions', text: 'Red can mean a true **proportion**: 3:2 where the minim itself changes. Void red often means **4:3** at the minim.', fig: TL([{ label: 'black minims', segs: range(3).map(() => seg(1, 'M')) }, { label: 'void red (4:3)', segs: range(4).map(() => seg(0.75, '', 'red')) }], 3, 60) },
        { title: 'Syncopa colorata', text: 'Senleches uses red to push a line **across the beat**. In *Fuions de ci* the red marks imperfect longae and breves (Stoessel): a red longa is an imperfect longa of imperfect breves, 2 × 2 = **4 semibreves**.', fig: { tokens: [T('S', 1), R('M'), T('S', 6), T('S', 4), T('M', 5), C_('L', 6), T('B', -1)], vals: [2, 1, 2, 2, 1, 8, 4], sign: 'O', forceSign: true, show: 'all', hi: [5] } },
        { title: 'Fixed values and reversals', text: 'In some Senleches parts perfection is switched off: black always binary, red always ternary (*Je me merveil*). Elsewhere red means major prolation and black minor (*Inclite flos*).' },
        { title: 'Canons', text: 'Sometimes a rubric spells it out. *Medee fu* in Chantilly: figure 3 = sesquialtera, 2 = sesquitertia, 4 = dupla.' },
        { title: 'Reading an unexplained red note', text: '1: look for a canon or numeral. 2: find the black mensuration. 3: read ligatures first. 4: try plain imperfection. 5: test against the other voices; if cadences don’t line up, try a change of mensuration, then a proportion, then fixed values. 6: compare the manuscripts.' },
      ] },
    ] : [
      { name: 'Further cases', steps: [
        { title: 'Minor color', text: 'A blackened semibrevis then a blackened minima: always 2 minims together, read as a triplet (Apel) or a dotted figure (later practice).', fig: { tokens: [T('S', 4), C_('S', 5), C_('M', 4), T('S', 4)], mens: MENS.C, sign: 'C', show: 'all', hi: [1, 2] } },
        { title: 'Look-alikes', text: 'Colored minims look like semiminims. Three in a row are usually colored minims; two, semiminims.' },
        { title: 'Under ⊙, and symbolic black', text: 'Under ⊙ coloration can apply at either level, so only the group tells you which. Josquin’s *Nymphes des bois* is in black notes as mourning, with no change of value.' },
      ] },
    ]),
  ]
}

function proportionsTour(era) {
  if (era === 'black') return [
    { name: 'What is a proportion?', steps: [
      { title: 'Notes in a ratio', text: 'A **proportion** makes notes go faster or slower by a fixed ratio against the normal ones: three in the time of two, four in the time of three.', fig: TL([{ label: 'normal', segs: [seg(2, 'S'), seg(2, 'S')] }, { label: '3:2', segs: range(3).map(() => seg(4 / 3, 'S', 'accent')) }], 4, 40) },
      { title: 'In the fourteenth century', text: 'Late-fourteenth-century composers wrote proportions mostly with **colors** and **note shapes**, and only slowly with signs. The meanings were not a fixed system.' },
    ] },
    { name: 'The minim test', steps: [
      { title: 'Does the minim change?', text: 'If a red or void note leaves the minim the same length, it is a **change of mensuration** (Machaut’s red breves). If the minim changes, it is a **proportion**.', fig: TL([{ label: 'black', segs: range(6).map(() => seg(1, 'M')) }, { label: 'change of mensuration', segs: range(6).map(() => seg(1, 'M', 'red')) }, { label: 'proportion 3:2', segs: range(9).map(() => seg(2 / 3, '', 'red')) }], 2, 40) },
    ] },
    { name: 'Void red at 4:3', steps: [
      { title: 'Sesquitertia', text: 'In Senleches and others, **void red** minims often go 4 in the time of 3: each is ¾ of a minim. Under C· four fill a perfect semibrevis.', fig: TL([{ label: 'black minims', segs: range(3).map(() => seg(1, 'M')) }, { label: 'void red', segs: range(4).map(() => seg(0.75, '', 'red')) }], 3, 60) },
      { title: 'Shapes multiply', text: 'A flag on a void red minim adds 3:2: 4/3 × 3/2 = 2/1. In *En attendant esperance* (Modena), two void red minims and three flagged ones fill one perfect semibrevis: 2 × ¾ + 3 × ½ = 3.', fig: TL([{ label: 'one S under C·', segs: [seg(3, 'S')] }, { label: 'void red + flagged', segs: [seg(0.75, '', 'red'), seg(0.75, '', 'red'), seg(0.5, '', 'accent'), seg(0.5, '', 'accent'), seg(0.5, '', 'accent')] }], 3, 60) },
      { title: 'Not always 4:3', text: 'In Old Hall void red is dupla in a Pycard piece and 9:4 in a Power Credo. Always look for what the piece itself establishes.' },
    ] },
    { name: 'Signs and shapes', steps: [
      { title: 'Ↄ and numerals', text: 'A reversed C (Ↄ) is the commonest sign, usually 4:3. Stacked 3/2 is always sesquialtera; a lone 2 or 3 depends on the piece.', fig: { tokens: [T('S', 4), T('S', 5), T('S', 4), T('S', 3), T('S', 4), T('S', 5)], inserts: { 2: [{ type: 'sign', sign: 'D' }] }, vals: [2, 2, 1.5, 1.5, 1.5, 1.5], sign: 'C', forceSign: true, show: 'all' } },
      { title: 'The dragma', text: 'A note with stems up and down has **no fixed value**: Apel finds 1½ minims in Anthonello, ⁴⁄₉ in one Philipoctus song, ⅔ in another.' },
      { title: 'Counting', text: 'There is no cumulative rule here: work out every value against the plain black notes of the governing mensuration. Hard ratios were reached in steps (Byttering: 3:4 then 3:2 = 9:8).' },
    ] },
  ]
  return [
    { name: 'What is a proportion?', steps: [
      { title: 'Notes in a ratio', text: 'A **proportion** puts one number of notes in the time of another number of the **same** notes. Under 3/2, three semibreves take the time of two.', fig: TL([{ label: 'integer valor', segs: [seg(2, 'S'), seg(2, 'S')] }, { label: '3/2', segs: range(3).map(() => seg(4 / 3, 'S', 'accent')) }], 4, 40) },
      { title: 'Integer valor', text: 'Every value is scaled against its normal length under the governing sign: the *integer valor*. The rules here follow Tinctoris’s *Proportionale musices* (c. 1472).' },
    ] },
    { name: 'Reading the numbers', steps: [
      { title: 'Top over bottom', text: 'The top number counts the notes now, the bottom the notes they replace. Each lasts bottom ÷ top: ⅔ under 3/2, ½ under 2/1, ¾ under 4/3.', fig: TL([{ label: 'integer: 2 S', segs: [seg(2, 'S'), seg(2, 'S')] }, { label: '2/1: 4 in 2', segs: range(4).map(() => seg(1, 'S', 'accent')) }, { label: '3/2: 3 in 2', segs: range(3).map(() => seg(4 / 3, 'S', 'accent')) }, { label: 'integer: 3 S', segs: range(3).map(() => seg(2, 'S')) }, { label: '4/3: 4 in 3', segs: range(4).map(() => seg(1.5, 'S', 'accent')) }], null, 40) },
      { title: 'In notation', text: 'C then 3/2: six semibreves in the time of four.', fig: { tokens: [T('S', 4), T('S', 5), T('B', 4), T('S', 5), T('S', 6), T('S', 5), T('S', 4), T('S', 3), T('S', 4)], inserts: { 3: [{ type: 'sign', sign: '3/2' }] }, vals: [2, 2, 4, 4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3], sign: 'C', show: 'all' } },
      { title: 'A lone numeral', text: 'Tinctoris wants both numbers. Composers often wrote just one, so a plain 3 may mean tripla or sesquialtera.' },
    ] },
    { name: 'Names', steps: [
      { title: 'Five families', text: '**Multiplex** (2/1, 3/1), **superparticular** (3/2, 4/3), **superpartient** (5/3), and the two mixed kinds (5/2, 8/3). Each has a *sub-* form with the numbers reversed, used mostly to cancel.' },
    ] },
    { name: 'Key rules', steps: [
      { title: 'The mensuration stays', text: 'Under C then 3/2 the breves are still **imperfect**, even though the ratio is ternary. For perfect breves you write O 3/2.', fig: { tokens: [T('B', 4), T('B', 5), T('S', 4), T('S', 3), T('S', 4)], inserts: { 2: [{ type: 'sign', sign: '3/2' }] }, vals: [6, 4, 4 / 3, 4 / 3, 4 / 3], sign: 'O', show: 'all' } },
      { title: 'Like with like', text: 'Three breves of C against two of O is no proportion at all: six semibreves against six.' },
      { title: 'One after another', text: 'For Tinctoris proportions **multiply**: 3/2 then 2/1 gives 3/1. Before him each sign counted from the integer valor.', fig: TL([{ label: '3/2', segs: range(3).map(() => seg(4 / 3, '', 'accent')) }, { label: 'then 2/1 (Tinctoris)', segs: range(6).map(() => seg(2 / 3, '', 'accent')) }], 4, 40) },
      { title: 'Blackening', text: 'Tinctoris counts coloration as a proportion: two black minims in the time of one are dupla, three in the time of two sesquialtera.' },
    ] },
    { name: 'Disputed signs', steps: [
      { title: 'Cut signs and O3', text: 'Whether ¢ is a true proportion, and how to read O3 and C3, are still argued (Busse Berger, Wegman). The games keep them out of scored questions.' },
      { title: 'Between voices', text: 'In a mensuration canon one line is sung under several signs at once: Josquin’s *L’homme armé super voces musicales* Agnus II, Ockeghem’s *Missa prolationum*.' },
      { title: 'Transcribing', text: 'The games keep 1:4 throughout, so the ratio shows in the values: 3/2 semibreves become triplet quarters, 2/1 eighths, 4/3 dotted eighths.' },
    ] },
  ]
}

const TOURS = { ligatures: ligaturesTour, mensuration: mensurationTour, perfection: perfectionTour, coloration: colorationTour, proportions: proportionsTour }
const GAME = { ligatures: '/ligatures', mensuration: '/mensuration', perfection: '/perfection', coloration: '/coloration', proportions: '/proportions' }

// ─── Player ──────────────────────────────────────────────────────────────────
export default function Walkthrough({ topic }) {
  const { era } = useEra()
  const chapters = (TOURS[topic] || (() => []))(era)
  const flat = chapters.flatMap((ch, ci) => ch.steps.map((s, si) => ({ ...s, ci, si })))
  const n = flat.length
  const [i, setI] = useState(0)
  const at = Math.min(i, n - 1)
  const step = flat[at]
  const next = useCallback(() => setI(k => Math.min(n - 1, k + 1)), [n])
  const back = useCallback(() => setI(k => Math.max(0, k - 1)), [])
  useEffect(() => {
    const onKey = e => {
      if (e.target.closest && e.target.closest('input, textarea, select')) return
      if (e.key === 'ArrowRight') next()
      if (e.key === 'ArrowLeft') back()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [next, back])
  if (!n) return <p>No walkthrough for this topic yet.</p>
  const ch = chapters[step.ci]
  const firstOf = ci => flat.findIndex(s => s.ci === ci)
  return (
    <div className="tour">
      <nav className="tour-chapters" aria-label="Sections">
        {chapters.map((c, ci) => (
          <button key={c.name} className={ci === step.ci ? 'on' : ci < step.ci ? 'done' : ''} onClick={() => setI(firstOf(ci))}>{rich(c.name)}</button>
        ))}
      </nav>
      <div className="tour-bar"><div style={{ width: `${((at + 1) / n) * 100}%` }} /></div>
      <section className="walk" aria-live="polite">
        <div className="walk-head">
          <span className="walk-title">{rich(ch.name)}</span>
          <span className="walk-count">{step.si + 1} / {ch.steps.length} · step {at + 1} of {n}</span>
        </div>
        {step.fig && <div className="walk-fig" key={`f${at}`}><Figure f={step.fig} /></div>}
        <div className="walk-text">
          <h3>{rich(step.title)}</h3>
          <p>{md(step.text)}</p>
        </div>
        <div className="walk-nav">
          <button className="btn btn-ghost" onClick={back} disabled={at === 0}>Back</button>
          <span className="walk-hint">← → keys work too</span>
          {at < n - 1
            ? <button className="btn" onClick={next}>Next</button>
            : <Link className="btn" to={GAME[topic]}>Practice now</Link>}
        </div>
      </section>
    </div>
  )
}
