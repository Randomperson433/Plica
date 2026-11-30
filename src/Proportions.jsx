import { useState, useMemo } from 'react'
import { Shell, ModeCards, Runner, Passage } from './components/ui'
import { useEra } from './lib/era'
import { TPM, NAME, pick, shuffle } from './lib/engine'
import { mc, fromBank, paletteFor, tokenName } from './lib/questions'
import { minimsLabel } from './lib/modern'
import {
  genSingle, genChain, genVoid, genReversedC, genBlackMinims,
  latinName, genus, fmt, sig, inv, reduce, mul, same,
} from './lib/proportion'

const ACCENT = '#5c3d7a'
const CLEF = { type: 'clef' }
const SIGN_TEXT = { O: 'O', C: 'C', Cd: 'C·', Od: '⊙' }

const Frac = ({ r }) => <span className="frac"><sup>{r[0]}</sup>⁄<sub>{r[1]}</sub></span>
const lasts = ([p, q]) => (q === 1 ? `1/${p}` : `${q}/${p}`) // each value lasts q/p as long

function Equiv({ r, mensId }) {
  const [p, q] = reduce(r)
  return <span className="given">Under <Frac r={r} />, {p} notes take the time of {q} of the same kind under {SIGN_TEXT[mensId]}: each lasts {lasts(r)} of its value.</span>
}

// transcribe question from a generated proportional passage
function propTranscribe(g, { tag, prompt, explanation, era }) {
  return {
    kind: 'transcribe', tag, prompt, era,
    tokens: g.tokens,
    prefix: [CLEF, { type: 'sign', sign: g.mens.sign }],
    inserts: g.inserts,
    answer: g.vals,
    why: g.tokens.map((t, i) => {
      if (t.void && t.col) return t.flag ? 'flagged void red: 4/3 × 3/2 = 2/1, half a minim' : 'void red: 4:3, three quarters of a minim'
      if (t.col && t.k === 'M' && era === 'white') return Math.abs(g.vals[i] - TPM / 2) < 1e-9 ? 'black minim, one of a pair: dupla' : 'black minim, one of three: sesquialtera'
      const f = g.factors?.[i]
      if (!f || same(f, [1, 1])) return ''
      return `under a running ${fmt(f)}: ${lasts(f)} of its value`
    }),
    names: g.tokens.map(t => tokenName(t, era)),
    palette: paletteFor(g.vals, g.tokens),
    bars: g.bars,
    explanation,
  }
}

// ── white notation ──────────────────────────────────────────────────────────
const RATIOS = [[2, 1], [3, 1], [4, 1], [3, 2], [4, 3], [9, 8], [5, 3], [9, 4], [8, 3], [5, 4]]

function nameQuestion() {
  const kind = pick(['name', 'sign', 'genus', 'cancel', 'sub', 'value'])
  const r = pick(RATIOS)
  const others = shuffle(RATIOS.filter(x => !same(x, r)))
  if (kind === 'name') {
    return mc(<>What is the proportion <Frac r={r} /> called?</>, latinName(r), others.slice(0, 3).map(latinName),
      { tag: 'Names', explanation: <>{fmt(r)} is {latinName(r)}, of the {genus(r)} genus. {EXPLAIN_NAMES}</> })
  }
  if (kind === 'sign') {
    return mc(<>How is <i>proportio {latinName(r)}</i> written?</>, sig(r), others.slice(0, 3).map(sig),
      { tag: 'Names', explanation: <>{latinName(r)} = {sig(r)}: {r[0]} notes in the time of {r[1]}. Tinctoris wants every proportion written with both numbers, the larger on top when more notes follow.</> })
  }
  if (kind === 'genus') {
    const G = ['multiplex', 'superparticular', 'superpartient', 'multiplex superparticular', 'multiplex superpartient']
    return mc(<>Which genus does <Frac r={r} /> ({latinName(r)}) belong to?</>, genus(r), shuffle(G.filter(x => x !== genus(r))).slice(0, 3),
      { tag: 'Genus', explanation: <>Multiplex: n to 1. Superparticular: one more than the lower number (3/2, 4/3). Superpartient: more than one more, but less than double (5/3). The multiplex compounds go past double: 9/4 is double plus a quarter, 8/3 double plus two thirds.</> })
  }
  if (kind === 'cancel') {
    return mc(<>A voice is singing in <Frac r={r} />. Which proportion brings it back to integer valor?</>, sig(inv(r)),
      shuffle([sig(r), sig([r[0], r[1] + 1]), sig([r[1], r[0] + 1]), sig([r[0] * 2, r[1]])].filter(x => x !== sig(inv(r)))).slice(0, 3),
      { tag: 'Cancelling', explanation: <>The inverse, {sig(inv(r))} ({latinName(inv(r))}), multiplies the running ratio back to 1. Restating the original mensuration sign also does it.</> })
  }
  if (kind === 'sub') {
    const s = inv(r)
    return mc(<>What does <Frac r={s} /> mean?</>, `${s[0]} notes in the time of ${s[1]}: slower`,
      [`${s[1]} notes in the time of ${s[0]}: faster`, 'The same as ' + sig(r), 'Nothing: the smaller number cannot go on top'],
      { tag: 'Sub-proportions', explanation: <>With the smaller number on top the proportion is a <i>sub-</i> proportion: {latinName(s)}. Each value lasts {lasts(s)} of its integer value, so the music slows down. It is mostly used to cancel {sig(r)}.</> })
  }
  // value
  const v = pick(['S', 'B', 'M'])
  const base = { C: { B: 4, S: 2, M: 1 }, O: { B: 6, S: 2, M: 1 } }
  const m = pick(['C', 'O'])
  const R2 = pick([[2, 1], [3, 1], [3, 2], [4, 3]])
  const right = base[m][v] * R2[1] / R2[0]
  const cands = [base[m][v], base[m][v] * R2[0] / R2[1], base[m][v] / 2, base[m][v] * 2 / 3, base[m][v] * 3 / 4, base[m][v] / 3].filter(x => Math.abs(x - right) > 1e-9)
  return mc(<>Under {SIGN_TEXT[m]} followed by <Frac r={R2} />, how long is a {NAME[v]}?</>, minimsLabel(right * TPM),
    shuffle([...new Set(cands.map(x => minimsLabel(x * TPM)))]).slice(0, 3),
    { tag: 'Values', figure: <Passage tokens={[]} prefix={[CLEF, { type: 'sign', sign: m }, { type: 'gap' }, { type: 'sign', sign: sig(R2) }]} />,
      explanation: <>A {NAME[v]} under {SIGN_TEXT[m]} is {minimsLabel(base[m][v] * TPM)}. Under {sig(R2)} it lasts {lasts(R2)} as long: {minimsLabel(right * TPM)}. The sign {SIGN_TEXT[m]} still decides perfection (Tinctoris): a proportion never changes the mensuration.</> })
}
const EXPLAIN_NAMES = 'The Latin names count how far the top number goes past the bottom one: sesqui- adds one part, super-bi-partiens two parts, and dupla, tripla… double or triple first.'

function singleTranscribe(level) {
  const g = genSingle(level)
  const back = g.back === 'inverse' ? <> Then {sig(inv(g.r))} cancels it.</> : g.back === 'sign' ? <> Then the sign {SIGN_TEXT[g.mensId]} returns: back to integer valor.</> : null
  return propTranscribe(g, {
    tag: level === 'easy' ? 'Transcribe' : 'Transcribe · medium',
    prompt: <>Give each note its modern value at 1:4 (minima = eighth note). <Equiv r={g.r} mensId={g.mensId} /></>,
    explanation: <>Under {sig(g.r)} ({latinName(g.r)}) each value lasts {lasts(g.r)} as long as under {SIGN_TEXT[g.mensId]}.{back} {g.mensId === 'O' ? 'The breves stay perfect inside the proportion, because the proportion does not change the mensuration.' : ''}</>,
  })
}

function chainTranscribe() {
  const g = genChain('cumulative')
  return propTranscribe(g, {
    tag: 'Expert · two proportions',
    prompt: <>Two proportions in a row. Follow Tinctoris: the second one counts from the first. Give each note its value at 1:4.</>,
    explanation: <>{sig(g.a)} then {sig(g.b)}: {fmt(g.a)} × {fmt(g.b)} = {fmt(g.runB)} against integer valor ({latinName(g.runB)}), so in the last section each value lasts {lasts(g.runB)} as long.</>,
  })
}

function blackMinims(era) {
  const g = genBlackMinims()
  return propTranscribe(g, {
    tag: 'Expert · blackened minims',
    era,
    prompt: <>Blackened minims under C. Tinctoris: two of them in the time of one integer minim are dupla; three in the time of two are sesquialtera. Give each note its value at 1:4.</>,
    explanation: <>Tinctoris (Proportionale I.6) reads a pair of black minims as dupla (½ minim each) and a group of three as sesquialtera (⅔ each). He insists they are not semiminims, even though a pair sounds the same.</>,
  })
}

function runningQuestion(convention) {
  const g = genChain(convention)
  const right = g.runB
  const wrong = shuffle([g.b, g.a, inv(right), mul(g.a, inv(g.b)), [1, 1]].filter(x => !same(x, right)))
  const uniq = []
  wrong.forEach(w => { if (!uniq.some(u => same(u, w))) uniq.push(w) })
  const prefix = [CLEF, { type: 'sign', sign: g.mens.sign }, { type: 'gap' }, { type: 'sign', sign: sig(g.a) }, { type: 'gap' }, { type: 'sign', sign: sig(g.b) }]
  const label = r => `${fmt(r)} (${latinName(r)})`
  if (convention === 'cumulative') {
    return mc(<>{SIGN_TEXT[g.mensId]}, then {sig(g.a)}, then {sig(g.b)} in the same voice. Following Tinctoris, where does the last section stand against integer valor?</>, label(right), uniq.slice(0, 3).map(label),
      { tag: 'Running total', figure: <Passage tokens={[]} prefix={prefix} />,
        explanation: <>Tinctoris's proportions are cumulative: each new one relates to the one before, so multiply. {fmt(g.a)} × {fmt(g.b)} = {fmt(right)}. To get back, write {sig(inv(right))}, or restate {SIGN_TEXT[g.mensId]}.</> })
  }
  return mc(<>{SIGN_TEXT[g.mensId]}, then {sig(g.a)}, then {sig(g.b)}. This piece is from before Tinctoris, where each sign counts from integer valor. Where does the last section stand?</>, label(right), uniq.slice(0, 3).map(label),
    { tag: 'Older practice', figure: <Passage tokens={[]} prefix={prefix} />,
      explanation: <>Before Tinctoris, Busse Berger argues, proportions behaved like mensuration signs and were not cumulative: {sig(g.b)} simply means {fmt(right)} against integer valor. Under Tinctoris's rule the same signs would give {fmt(mul(g.a, g.b))}.</> })
}

function cancelQuestion() {
  const g = genChain('cumulative')
  const back = inv(g.runB)
  if (same(back, [1, 1])) return runningQuestion('cumulative')
  const wrongs = [...new Set([sig(inv(g.b)), sig(inv(g.a)), sig(g.runB)])].filter(x => x !== sig(back))
  return mc(<>{SIGN_TEXT[g.mensId]}, then {sig(g.a)}, then {sig(g.b)}. Under Tinctoris's rule, which single proportion now returns the voice to integer valor?</>, sig(back), [...wrongs, 'None: only a new mensuration sign can'].slice(0, 3),
    { tag: 'Cancelling', figure: <Passage tokens={[]} prefix={[CLEF, { type: 'sign', sign: g.mens.sign }, { type: 'gap' }, { type: 'sign', sign: sig(g.a) }, { type: 'gap' }, { type: 'sign', sign: sig(g.b) }]} />,
      explanation: <>The running ratio is {fmt(g.a)} × {fmt(g.b)} = {fmt(g.runB)}, so its inverse {sig(back)} cancels it. Cancelling only {sig(g.b)} with {sig(inv(g.b))} would leave the voice in {sig(g.a)}.</> })
}

const WHITE_EXPERT = [
  () => mc('Tinctoris: three breves under O against two breves under C. What proportion is that?', '9/4, dupla sesquiquarta', ['3/2, sesquialtera', '1/1, equality', '2/1, dupla'],
    { tag: 'Like with like', explanation: <>A proportion compares notes of the same kind and value. Three perfect breves hold 9 semibreves; two imperfect ones hold 4. So 9:4. Tinctoris says Du Fay should have written 9/4 in the Qui cum patre of his Missa S. Antonii.</> }),
  () => mc('And three breves under C against two breves under O?', '1/1, equality: 6 semibreves each', ['3/2, sesquialtera', '9/4, dupla sesquiquarta', '2/3, subsesquialtera'],
    { tag: 'Like with like', explanation: <>Three imperfect breves hold 6 semibreves, and so do two perfect ones: no proportion at all.</> }),
  () => mc('A section in C carries the proportion 3/2. According to Tinctoris, are its breves perfect?', 'No: the sign before the proportion decides, and C makes them imperfect', ['Yes: sesquialtera is a ternary proportion', 'Only if they are blackened', 'Only the first one'],
    { tag: 'Tinctoris', explanation: <>Proportions “cannot change the nature of the quantities in which they occur.” If you want ternary groups, write O 3/2. In practice, later composers often grouped C3 or 3 sections in perfect breves anyway.</> }),
  () => mc('Why does Tinctoris object to a lone 3 as a proportion sign?', 'It could relate to 1, 2, 4 or 5: the bottom number is missing', ['It looks like a mensuration sign', 'Three is an imperfect number', 'It was only for instruments'],
    { tag: 'Signs', explanation: <>He wants both numbers written (3/1, 3/2). Gaffurius repeats the complaint: a lone 3 may mean 3:2, 3:1 or 3:4, at the composer's whim.</> }),
  () => mc('For Tinctoris, what does the stroke in ¢ signify?', 'A quicker measure (acceleratio mensurae), not strictly a proportion', ['Dupla, exactly like 2/1', 'Sesquialtera', 'Perfect tempus'],
    { tag: 'Scholars disagree', explanation: <>Tinctoris tolerates ¢ for dupla only because singing “ad medium” comes out the same. Gaffurius treats it as dupla in effect. Wegman reads the stroke as a faster beat; Scheerer (2026) argues the idea of acceleratio mensurae itself is a modern construct.</> }),
  () => mc('To Tinctoris, how do blackening and the numeral 3/2 relate?', 'They are one and the same proportion, sesquialtera', ['Blackening is imperfection, 3/2 is proportion', 'Blackening is twice as fast', 'They cannot appear in the same piece'],
    { tag: 'Coloration', explanation: <>He mocks singers who distinguish emiolia (by blackening) from sesquialtera: “one and the same proportion, though of different name.”</> }),
  () => mc('Josquin’s Agnus Dei II of the Missa L’homme armé super voces musicales sings one line in three voices at once. How?', 'A mensuration canon: the same notes under different signs, in the ratio 3:1:2', ['A canon at the fifth', 'Each voice reads a different clef', 'In retrograde'],
    { tag: 'Canon', explanation: <>“Ex una voce tres.” The signs alone change the values, the cleanest proof that signs govern duration. Glarean reprinted it.</> }),
  () => mc('Under Tinctoris’s rule, 4/3 followed by 2/1 gives…', '8/3, dupla superbipartiens tertias', ['6/3, i.e. dupla', '4/3: the 2/1 replaces it', '3/8'],
    { tag: 'Running total', explanation: <>4/3 × 2/1 = 8/3. Obrecht’s Regina celi duo in Segovia runs through a chain like this, sesquitertia, dupla, superbipartiens.</> }),
  () => mc('Ockeghem’s L’autre d’antan has O3 in every voice. How does Tinctoris read it, according to Wegman?', 'As a proportion of the tempus that only makes the piece go faster, like a quick sesquialtera', ['As modus cum tempore', 'As tripla against the tenor', 'As an error with no meaning'],
    { tag: 'Scholars disagree', explanation: <>Busse Berger reads Tinctoris as wanting a stroked modus-tempus sign; Wegman (1992) reads O3 as a tempus-proportion. Still unresolved.</> }),
]

// ── black notation ──────────────────────────────────────────────────────────
function voidTranscribe(level, era) {
  const g = genVoid(level)
  return propTranscribe(g, {
    tag: level === 'expert' ? 'Expert · flagged void red' : 'Void red',
    era,
    prompt: level === 'expert'
      ? <>C· with void red minims, as in Senleches: plain void red is 4:3 (¾ minim each); a flag adds a further 3:2, so a flagged void red minim is half a minim. Give each note its value at 1:4.</>
      : <>C· with void red minims, as in Senleches: in this piece void red means sesquitertia at the minim, four in the time of three. Give each note its value at 1:4.</>,
    explanation: level === 'expert'
      ? <>4/3 × 3/2 = 2/1: a flagged void red minim is a semiminim in value. In the Modena copy of En attendant esperance two void red minims and three flagged ones fill a perfect semibreve: 2 × ¾ + 3 × ½ = 3 minims (Stoessel).</>
      : <>Four void red minims fill the time of three black ones, one perfect semibreve under C·. Each is ¾ of a minim: a dotted sixteenth at 1:4.</>,
  })
}

function reversedCTranscribe(era) {
  const g = genReversedC()
  return propTranscribe(g, {
    tag: 'Ↄ: sesquitertia', era,
    prompt: <>Under C, then Ↄ, then C again. In this piece Ↄ means sesquitertia (4:3). Give each note its value at 1:4.</>,
    explanation: <>Ↄ is the most common ars subtilior proportion sign, usually 4:3 (Hufnagel; Prosdocimus and Ugolino report it too). Every value lasts ¾ as long until C returns.</>,
  })
}

function minimTest() {
  const cases = [
    { d: 'Red breves under O, worth 4 minims each; the minims stay the same length.', a: 'A change of mensuration (imperfection)' },
    { d: 'Three red minims fill the time of two black minims.', a: 'A proportion' },
    { d: 'Red semibreves under C·, worth 2 minims each; minims unchanged.', a: 'A change of mensuration (imperfection)' },
    { d: 'Four void red minims fill the time of three black minims.', a: 'A proportion' },
  ]
  const c = pick(cases)
  return mc(<>{c.d} Is this a change of mensuration or a proportion?</>, c.a, [c.a.startsWith('A proportion') ? 'A change of mensuration (imperfection)' : 'A proportion', 'Neither: red here only marks the plainsong'],
    { tag: 'The minim test', explanation: <>Bent, Ovenden and Hufnagel draw the line in the same place: if the minim keeps its length, it is a change of mensuration; if the minim changes, it is a proportion.</> })
}

const BLACK_BANK = [
  () => mc('In the ars subtilior, what does Ↄ (reversed C) usually mean?', 'Sesquitertia, 4:3', ['Dupla', 'Tempus imperfectum, prolatio maior', 'Retrograde'],
    { tag: 'Signs', explanation: <>Hufnagel finds Ↄ the most frequent proportion sign, mostly for 4:3. By the 1470s Tinctoris calls Ↄ for sesquitertia “frivolous.”</> }),
  () => mc('Stacked numerals 3/2 in an ars subtilior source mean…', 'Sesquialtera, 3:2, every time', ['Sometimes 3:1, sometimes 3:2', 'Tempus perfectum', 'A cue for three voices'],
    { tag: 'Signs', explanation: <>Hufnagel: stacked 3/2 is used only for sesquialtera, but a lone 2 can be 2:1 or 2:3, and a lone 3 can be 3:1 or 3:2.</> }),
  () => mc('What is a dragma worth?', 'It depends on the piece: from 4/9 of a minim to 1½ minims', ['Always two minims', 'Always half a minim', 'Nothing: it is an ornament'],
    { tag: 'Special shapes', explanation: <>Apel: 1½ minims in Anthonello, 4/9 in Philipoctus’s Par les bons Gedeons, 2/3 in Il n’est nulz homs. Shapes mean what a piece says they mean.</> }),
  () => mc('Should a theorist’s table of sign meanings overrule what a manuscript does?', 'No: meanings can change from piece to piece, even within one source', ['Yes: treatises set the rules', 'Only for Chantilly', 'Only for red notes'],
    { tag: 'Method', explanation: <>Hufnagel: “it is time to abandon the idea that signs have to bear the same meaning throughout a specific manuscript.” In one Ciconia song (Stone), even a 3 produces 4:3 at the minim.</> }),
  () => mc('In Old Hall, how does Byttering reach 9:8 in his Gloria?', 'In steps: 3:4, then 3:2 (3/4 × 3/2 = 9/8)', ['Directly, with a sign 9/8', 'By coloring every note blue', 'He doesn’t: 9:8 is impossible'],
    { tag: 'Prepared proportions', explanation: <>Ovenden: in Old Hall every proportion harder than 4:3 is reached by steps, like the inductiones Dygon later describes.</> }),
  () => mc('Power’s Gloria in Old Hall uses blue notes. What are they worth against black?', '9:4, reached through red at 3:2', ['3:2', 'Equality', '2:1'],
    { tag: 'Old Hall', explanation: <>Blue coloration is unique to Old Hall. Red at 3:2 prepares blue, which is 3/2 × 3/2 = 9/4 against black (Ovenden).</> }),
  () => mc('In the Chantilly copy of En attendant esperance, a later hand erased the flag from the last of five void red minims. What goes wrong?', '4 × ½ + ¾ = 2¾ minims: the group no longer fills a perfect semibreve', ['Nothing: the flag was decorative', 'The group becomes 4 minims', 'The ligature breaks'],
    { tag: 'Find the error', explanation: <>Stoessel calls these “clumsy modifications” and the Chantilly source of this song “extremely corrupted.” The Modena copy keeps the flags.</> }),
  () => mc('Philippus de Caserta: a voided perfect semibreve under ⊙…', 'Loses a third: 2 minims instead of 3', ['Doubles: 6 minims', 'Gains a third: 4 minims', 'Is a rest'],
    { tag: 'Void black', explanation: <>He gives nine void semibreves for two tempora of ⊙: 9 against 6, sesquialtera at the semibreve.</> }),
]

const MODES = {
  white: [
    { id: 'names', level: 'Easy', label: 'Names and numbers', desc: 'Dupla, sesquialtera, superbipartiens tertias: what each ratio is called, how it is written, what cancels it.' },
    { id: 'transcribe', level: 'Medium', label: 'Transcribe', desc: 'A proportion in the middle of a passage. Drag in modern values at 1:4.' },
    { id: 'running', level: 'Medium', label: 'Running totals', desc: 'Two proportions in a row: Tinctoris’s cumulative rule, and the older integer-valor reading.' },
    { id: 'expert', level: 'Expert', label: 'Expert', desc: 'Cumulative chains, blackened minims, like-with-like comparisons and the disputed signs.' },
  ],
  black: [
    { id: 'names', level: 'Easy', label: 'Signs and colors', desc: 'Ↄ, stacked numerals, the minim test: is it a change of mensuration or a proportion?' },
    { id: 'transcribe', level: 'Medium', label: 'Transcribe', desc: 'Void red minims at 4:3 and sections under Ↄ. Drag in modern values at 1:4.' },
    { id: 'expert', level: 'Expert', label: 'Expert', desc: 'Flagged void red as in En attendant esperance, prepared proportions, scribal errors.' },
  ],
}

function makeFor(mode, era) {
  if (era === 'white') {
    if (mode === 'names') return () => nameQuestion()
    if (mode === 'transcribe') return i => singleTranscribe(i < 3 ? 'easy' : 'medium')
    if (mode === 'running') return i => (i % 3 === 2 ? cancelQuestion() : runningQuestion(i % 3 === 0 ? 'cumulative' : pick(['cumulative', 'integer'])))
    if (mode === 'expert') {
      const bank = fromBank(WHITE_EXPERT)
      return i => [chainTranscribe, bank, () => blackMinims(era), bank][i % 4]()
    }
  } else {
    if (mode === 'names') { const bank = fromBank(BLACK_BANK.slice(0, 4)); return i => (i % 2 ? bank() : minimTest()) }
    if (mode === 'transcribe') return i => (i % 2 ? reversedCTranscribe(era) : voidTranscribe('medium', era))
    if (mode === 'expert') { const bank = fromBank(BLACK_BANK); return i => (i % 2 ? bank() : voidTranscribe('expert', era)) }
  }
  return null
}

export default function Proportions() {
  const { era } = useEra()
  const [mode, setMode] = useState(null)
  const make = useMemo(() => makeFor(mode, era), [mode, era])
  const modes = MODES[era]
  const current = modes.some(m => m.id === mode) ? mode : null
  return (
    <Shell title="Proportions" accent={ACCENT} guide="/guide/proportions" onTitle={() => setMode(null)}>
      {!current ? (
        <>
          <h1 className="game-title">Proportions</h1>
          <p className="game-lede">{era === 'black'
            ? 'Late-fourteenth-century proportions: void and red notes, special shapes and the first proportion signs. Their meanings belong to each piece, so every question says what a sign means there.'
            : 'Numerals that make notes faster or slower against integer valor: dupla, tripla, sesquialtera, sesquitertia, and how they add up.'}</p>
          <ModeCards modes={modes} onPick={setMode} />
        </>
      ) : (
        <Runner key={current + era} total={8} make={make} onExit={() => setMode(null)}
          endNote={r => (r >= 0.9 ? 'In perfect proportion.' : r >= 0.6 ? 'Good. The guide has the arithmetic.' : 'Worth reading the guide first.')} />
      )}
    </Shell>
  )
}
