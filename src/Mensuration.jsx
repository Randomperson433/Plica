import { useState } from 'react'
import { Shell, ModeCards, Runner, Glyph, Passage } from './components/ui'
import { useEra } from './lib/era'
import { MENS, MENS_LIST, genGuess, parse, pick, shuffle, TPM } from './lib/engine'
import { mc, fromBank } from './lib/questions'
import { ModernValue } from './lib/modern'

const ACCENT = '#2d5f6e'
const CLEF = { type: 'clef' }

const SignIcon = ({ sign }) => <span className="opt-sign"><Glyph t={{ type: 'sign', sign }} /></span>
const SignFig = ({ sign }) => <Passage tokens={[]} prefix={[CLEF, { type: 'sign', sign }]} />
const SIGN_TEXT = { O: 'O', C: 'C', Od: '⊙', Cd: 'C·' }
const signOpt = m => <span className="opt-with-sign"><SignIcon sign={m.sign} /><span>{m.name}</span></span>

// ─── Basic signs (both eras) ─────────────────────────────────────────────────
function signQuestion(era) {
  const m = pick(MENS_LIST)
  const others = MENS_LIST.filter(x => x !== m)
  const B = m.t, S = m.p
  const caveat = era === 'black'
    ? ' In fourteenth-century sources the sign itself is rare: the reader usually inferred this from the notes.'
    : ''
  const type = pick(['minims', 'relations', 'name', 'modern', 'reverse'])
  const fig = <SignFig sign={m.sign} />
  if (type === 'minims') {
    return mc('How many minims fill one brevis under this sign?', String(m.per), shuffle(['4', '6', '9', '12'].filter(x => x !== String(m.per))).slice(0, 3),
      { figure: fig, tag: 'Signs', explanation: <>{SIGN_TEXT[m.id]} is {m.name}: B = {B} S and S = {S} M, so a brevis holds {B} × {S} = {m.per} minims.{caveat}</> })
  }
  if (type === 'relations') {
    const lab = x => `B = ${x.t} S · S = ${x.p} M`
    return mc('What does this sign tell you?', lab(m), others.map(lab),
      { figure: fig, tag: 'Signs', explanation: <>The circle or semicircle gives the tempus (B → S); the dot gives the prolation (S → M). {SIGN_TEXT[m.id]} = {m.name}.{caveat}</> })
  }
  if (type === 'name') {
    return mc('Name this mensuration.', m.name, others.map(x => x.name),
      { figure: fig, tag: 'Signs', explanation: <>Circle = perfect tempus, semicircle = imperfect; a dot = major prolation. {caveat}</> })
  }
  if (type === 'modern') {
    return mc('At a 1:4 reduction (minima = eighth note), which modern meter fits one brevis?', m.modern, others.map(x => x.modern),
      { figure: fig, tag: 'Signs', explanation: <>One brevis = {m.per} minims = {m.per} eighths, grouped {S === 3 ? 'in threes' : 'in twos'}: {m.modern}.</> })
  }
  return {
    kind: 'mc', tag: 'Signs', prompt: `Which sign means ${m.name}?`,
    options: shuffle([{ label: <SignIcon sign={m.sign} />, correct: true }, ...others.map(x => ({ label: <SignIcon sign={x.sign} /> }))]),
    explanation: <>Circle = tempus perfectum, semicircle = tempus imperfectum; the dot marks prolatio maior.</>,
    optionsInline: true,
  }
}

// ─── Guess the mensuration ───────────────────────────────────────────────────
const REASON = {
  'a brevis begins in the middle of a tempus': 'a brevis would start in the middle of a tempus',
  'a semibrevis begins in the middle of a semibrevis': 'a semibrevis would start in the middle of another',
  'the passage does not end on a whole tempus': 'the passage would not fill whole tempora',
  'a value straddles the grouping (syncopation)': 'a note would straddle two perfections',
  'nothing to imperfect': 'a lone smaller note would have nothing it could imperfect',
  'two units with nothing to alter or imperfect': 'two smaller notes could be neither altered nor absorbed by imperfection',
  'cannot imperfect on both sides': 'the leftover notes could not imperfect the notes on either side',
}
// Scribes spaced the notes by perfection: a little extra room after each
// tempus, and in major prolation a slight gap after each group of three minims.
function groupGaps(g, m) {
  const gaps = {}
  const Bt = m.t * m.p * TPM, St = m.p * TPM
  g.res.vals.forEach((v, i) => {
    if (i === g.res.vals.length - 1) return
    const end = g.res.pos[i] + v
    if (end % Bt === 0) gaps[i] = 14
    else if (m.p === 3 && end % St === 0 && (g.tokens[i].k === 'M' || g.tokens[i + 1].k === 'M')) gaps[i] = 7
  })
  return gaps
}

function guessQuestion() {
  const target = pick(MENS_LIST)
  const g = genGuess(target.id)
  const others = MENS_LIST.filter(x => x !== target)
  const why = others.map(o => {
    const r = parse(g.tokens, o)
    return <li key={o.id}><b>{SIGN_TEXT[o.id]}</b>: {REASON[r.reason] || r.reason}.</li>
  })
  return {
    kind: 'mc', tag: 'Guess the mensuration',
    prompt: 'No sign is given. Which mensuration makes this passage work?',
    figure: <Passage tokens={g.tokens} prefix={[CLEF]} gaps={groupGaps(g, target)} />,
    options: shuffle(MENS_LIST.map(m => ({ label: signOpt(m), correct: m === target }))),
    explanation: (
      <>
        <p>Read in {SIGN_TEXT[target.id]} ({target.name}), it groups cleanly:</p>
        <Passage tokens={g.tokens} prefix={[CLEF, { type: 'sign', sign: target.sign }]} labels={g.res.vals.map((v, k) => <ModernValue key={k} ticks={v} rest={g.tokens[k].rest} />)} />
        <p>The other readings break down:</p>
        <ul className="tight">{why}</ul>
      </>
    ),
  }
}

// ─── Black notation: modus, Vitry ───────────────────────────────────────────
const MODUS_BANK = [
  () => {
    const perfect = Math.random() < 0.5
    return mc('This long rest stands at the start of a tenor. What does it tell you?',
      perfect ? 'Perfect modus (L = 3 B)' : 'Imperfect modus (L = 2 B)',
      [perfect ? 'Imperfect modus (L = 2 B)' : 'Perfect modus (L = 3 B)', 'Perfect tempus (B = 3 S)', 'Major prolation (S = 3 M)'],
      {
        tag: 'Modus', figure: <Passage tokens={[{ k: 'L', rest: true, perfect }, { k: 'L', rest: true, perfect }]} prefix={[CLEF]} />,
        explanation: <>A longa rest spanning three spaces is worth three breves (perfect modus); one spanning two spaces is worth two (imperfect). Vitry: where several rests of three tempora appear, the modus is perfect.</>,
      })
  },
  () => {
    const three = Math.random() < 0.5
    return mc("In Vitry's Ars nova, what does this sign indicate?", three ? 'Perfect modus' : 'Imperfect modus',
      [three ? 'Imperfect modus' : 'Perfect modus', 'Perfect tempus', 'Imperfect tempus'],
      { tag: 'Vitry', figure: <Passage tokens={[]} prefix={[CLEF, { type: 'square', strokes: three ? 3 : 2 }]} />, explanation: <>Vitry describes a square with three strokes for perfect modus and two strokes for imperfect modus. Circles and semicircles are his tempus signs.</> })
  },
  () => mc("Vitry says some scribes use another mark for perfect tempus instead of a circle. Which?", 'Three oblique strokes', ['Two strokes', 'A dot', 'A red note'],
    { tag: 'Vitry', explanation: <>“Some use three oblique strokes; these indications mean the same thing.” Two strokes (or a semicircle) mark imperfect tempus.</> }),
  () => mc('In perfect modus, a longa before another longa is worth…', 'Three tempora', ['Two tempora', 'Four tempora', 'Six tempora'],
    { tag: 'Modus', explanation: <>Similis ante similem perfecta: a longa followed by a longa stays perfect (3 B) unless a single brevis imperfects it.</> }),
  () => mc('In perfect modus, two breves stand between two longae. What happens?', 'The second brevis is altered (worth 2 B)', ['The first longa is imperfected', 'Both breves are worth 1½ B', 'Nothing: the passage is wrong'],
    { tag: 'Modus', explanation: <>Vitry: “the second of two breves between two longs is altered. In imperfect modus, however, it cannot be altered.”</> }),
  () => mc('Which clue is one of the most reliable signs of imperfect modus in a Machaut tenor?', 'An imperfect long rest between two longae', ['Three semibreves between breves', 'Groups of three minims', 'A red brevis'],
    { tag: 'Modus', explanation: <>Long rests have fixed lengths, so a two-space rest between longae shows the longae are binary.</> }),
  () => mc('How often do fourteenth-century French sources write a mensuration sign?', 'Rarely: mensuration is usually inferred from the notes', ['Always, at the start of each voice', 'Only in Italian sources', 'Only with red notes'],
    { tag: 'Context', explanation: <>Only one motet with mensuration signs survives from the first half of the century; others appear from the 1380s on. Treatises tell singers to read the rhythm to find the mensuration.</> }),
]

// ─── Black notation: Italian divisiones (Marchetto) ─────────────────────────
const DIVS = [
  { l: '.q.', name: 'quaternaria', per: 4, fr: 'C', frName: 'tempus imperfectum, prolatio minor' },
  { l: '.i.', name: 'senaria imperfecta (gallica)', per: 6, fr: 'Cd', frName: 'tempus imperfectum, prolatio maior' },
  { l: '.p.', name: 'senaria perfecta (ytalica)', per: 6, fr: 'O', frName: 'tempus perfectum, prolatio minor' },
  { l: '.n.', name: 'novenaria', per: 9, fr: 'Od', frName: 'tempus perfectum, prolatio maior' },
  { l: '.o.', name: 'octonaria', per: 8 },
  { l: '.d.', name: 'duodenaria', per: 12 },
]
const letterFig = (l, notes = []) => <Passage tokens={notes} prefix={[CLEF, { type: 'letter', text: l }]} />
const ITALIAN_BANK = [
  () => {
    const d = pick(DIVS)
    return mc(`How many minims make up the brevis in ${d.name}?`, String(d.per), shuffle(['4', '6', '8', '9', '12'].filter(x => x !== String(d.per))).slice(0, 3),
      { tag: 'Italian divisiones', figure: letterFig(d.l), explanation: <>{d.l} = {d.name}: {d.per} minims to the brevis. (Marchetto of Padua, Pomerium.)</> })
  },
  () => {
    const d = pick(DIVS.slice(0, 4))
    const others = DIVS.slice(0, 4).filter(x => x !== d)
    return mc(`Which French mensuration matches ${d.l} (${d.name})?`, d.frName, others.map(x => x.frName),
      { tag: 'Italian divisiones', figure: letterFig(d.l), explanation: <>The four divisiones secundae line up with the four French mensurations: .q. = C, .i. = C·, .p. = O, .n. = ⊙.</> })
  },
  () => mc('In senaria perfecta (.p.), two plain semibreves fill a brevis. How are they divided (via naturae)?', '2 + 4 minims', ['4 + 2 minims', '3 + 3 minims', '2 + 2 minims'],
    { tag: 'Via naturae', figure: letterFig('.p.', [{ k: 'S', y: 4 }, { k: 'S', y: 3 }]), explanation: <>Via naturae, the last note is lengthened. Marchetto: the more perfect parts are taken “a parte finis et non a parte principii.”</> }),
  () => mc('In .p., the first of two semibreves has a downward tail (semibrevis caudata). How are they divided?', '4 + 2 minims', ['2 + 4 minims', '3 + 3 minims', '6 + 0 minims'],
    { tag: 'Via artis', figure: letterFig('.p.', [{ k: 'S', y: 4, caudata: true }, { k: 'S', y: 3 }]), explanation: <>Via artis: a downward tail on the first note makes it the longer one. The tail is only allowed on the initial note.</> }),
  () => mc('In octonaria (.o.), two semibreves fill a brevis. How long is each?', '4 + 4 minims', ['2 + 6 minims', '6 + 2 minims', '3 + 5 minims'],
    { tag: 'Italian divisiones', figure: letterFig('.o.', [{ k: 'S', y: 5 }, { k: 'S', y: 4 }]), explanation: <>De diversis maneriebus: in octonaria two semibreves are equal and each is worth four minims.</> }),
  () => mc('In octonaria (.o.), three plain semibreves fill a brevis. How are they divided?', '2 + 2 + 4 minims', ['4 + 2 + 2 minims', '3 + 3 + 2 minims', '2 + 4 + 2 minims'],
    { tag: 'Via naturae', figure: letterFig('.o.', [{ k: 'S', y: 5 }, { k: 'S', y: 4 }, { k: 'S', y: 3 }]), explanation: <>Via naturae again: the extra length goes to the last note.</> }),
  () => mc('In duodenaria (.d.), how much is a semibrevis caudata worth?', '8 minims (two thirds of the brevis)', ['6 minims', '4 minims', '9 minims'],
    { tag: 'Via artis', figure: letterFig('.d.', [{ k: 'S', y: 4, caudata: true }, { k: 'S', y: 5 }]), explanation: <>In .d. the brevis holds 12 minims; the caudata takes two thirds of it.</> }),
  () => mc('Can a brevis be imperfected or altered in Italian notation?', 'No: the brevis is a closed, fixed unit', ['Yes, exactly as in French notation', 'Only in novenaria', 'Only when colored red'],
    { tag: 'Italian notation', explanation: <>Each brevis is closed off by puncti divisionis; groups inside it are read by via naturae or via artis. Alteration never appears, since the minim has a fixed length.</> }),
  () => {
    const opts = [['O', '3'], ['C', '1⅓'], ['Od', '4½'], ['Cd', '2']]
    const [id, val] = pick(opts)
    return mc(<>In ars subtilior sources, the French semibrevis caudata changes value with the mensuration. Under {SIGN_TEXT[id]}, what is it worth?</>, `${val} minims`, opts.filter(o => o[0] !== id).map(o => `${o[1]} minims`),
      { tag: 'Ars subtilior', explanation: <>Stoessel's tables (The Captive Scribe) show an inverse relationship: [3,3] 4½, [3,2] 3, [2,3] 2, [2,2] 1⅓ minims. It is a rare shape, and its meaning can vary by source.</> })
  },
]

// ─── White notation: diminution and proportion ──────────────────────────────
const CUT_BANK = [
  () => mc('Compared with C, what does ¢ (cut C) change?', 'The beat moves to the brevis: same note relations, notionally twice as fast', ['The brevis becomes perfect', 'Every semibrevis is worth three minims', 'Nothing; the stroke is decorative'],
    { tag: 'Diminution', figure: <SignFig sign="C|" />, explanation: <>The stroke diminishes: relations stay B = 2 S, S = 2 M, and the tactus moves from semibrevis to brevis. Against an uncut sign sounding at the same time, it is an exact 2:1.</> }),
  () => mc('Under ⦶ (cut O), which value carries the tactus?', 'The brevis', ['The semibrevis', 'The minima', 'The longa'],
    { tag: 'Diminution', figure: <SignFig sign="O|" />, explanation: <>Duffin: under the cut signs the brevis becomes the counting unit.</> }),
  () => mc('Is the stroke always an exact halving of the tempo?', 'Debated: Tinctoris calls it “somewhat faster”; others teach a strict 2:1', ['Yes, always exactly 2:1', 'No: it always means one third faster', 'No: it means slower'],
    { tag: 'Scholars disagree', figure: <SignFig sign="C|" />, explanation: <>Tinctoris (1473) describes acceleratio mensurae; Heyden (1540) teaches 2:1. Busse Berger argues ⦶ halves the values and calls “diminution by a third” a myth; Wegman reads Tinctoris differently.</> }),
  () => mc('What does the proportion 3/2 mean?', 'Three notes in the time of two (sesquialtera)', ['Two notes in the time of three', 'Every value tripled', 'Three beats per measure'],
    { tag: 'Proportion', figure: <Passage tokens={[]} prefix={[CLEF, { type: 'sign', sign: 'C' }, { type: 'gap' }, { type: 'sign', sign: '3/2' }]} />, explanation: <>Proportions compare written values to the integer valor: 3/2 puts three in the time of two, so each value lasts two thirds as long.</> }),
  () => mc('What does a plain 2 (proportio dupla) do?', 'Each value lasts half as long', ['Each value lasts twice as long', 'Breves become perfect', 'Two semibreves per brevis'],
    { tag: 'Proportion', figure: <Passage tokens={[]} prefix={[CLEF, { type: 'sign', sign: 'O2' }]} />, explanation: <>Dupla: two in the time of one. Duffin: O2 or C2 “call for a doubling of the speed.” (But see O2 as modus cum tempore.)</> }),
  () => mc('A passage is in 3/2. How is the proportion cancelled?', 'By 2/3, or by restating the plain sign', ['By a dot after the next brevis', 'By coloring the next notes', 'It cannot be cancelled'],
    { tag: 'Proportion', explanation: <>The inverse proportion undoes it, and so does a fresh mensuration sign. Proportions count from the integer valor until cancelled.</> }),
  () => mc('What does 4/3 (sesquitertia) do?', 'Four notes in the time of three', ['Three notes in the time of four', 'Values become four thirds longer', 'Four semibreves per brevis'],
    { tag: 'Proportion', explanation: <>Each written value lasts three quarters of its normal length.</> }),
  () => mc('Around 1400–1430, which mensuration was most common?', 'C· (tempus imperfectum, prolatio maior)', ['O', '¢', '⊙'],
    { tag: 'Repertory', explanation: <>At the start of the century C· dominated; in the second quarter it gave way to O (Cambridge History of Fifteenth-Century Music).</> }),
  () => mc('In music of Ockeghem, Busnoys and Josquin, which shift of sign is the most common?', 'From O to ¢', ['From C· to ⊙', 'From C to O3', 'From ⊙ to C'],
    { tag: 'Repertory', explanation: <>Kite-Powell: “The most common such shift in fifteenth-century music is one from O to ¢.”</> }),
]
const WHITE_EXPERT_BANK = [
  () => mc('In Du Fay and Busnoys, O2 often means something other than dupla. What?', 'Modus cum tempore: perfect modus, imperfect tempus, diminished', ['Two minims per semibrevis', 'Two voices in canon', 'Perfect tempus with doubled values'],
    { tag: 'Modus cum tempore', figure: <SignFig sign="O2" />, explanation: <>The circle gives the (minor) modus and the numeral the tempus. Duffin: “o2 causes three imperfect semibreves of o to be replaced by three imperfect breves of o2.” Tinctoris disapproved and preferred C with perfect long rests.</> }),
  () => mc('After about 1480, a cantus firmus in C· sounds against other voices in O. What is the C· doing?', 'Augmentation: values move to the next level up', ['Diminution by half', 'Sesquialtera', 'Nothing: they share the minim'],
    { tag: 'Augmentation', figure: <SignFig sign="C." />, explanation: <>Duffin: ⊙ and especially C· used simultaneously with other signs slow the notes to the next level, typically for cantus firmus statements.</> }),
  () => mc('Tinctoris complained about Ockeghem’s O3 in L’autre d’antan. Why?', 'Some read it as tripla, others as sesquialtera', ['It had no meaning at all', 'It contradicted the coloration', 'It was written in red'],
    { tag: 'Scholars disagree', figure: <SignFig sign="O3" />, explanation: <>In the early 15th century 3 usually means 3/2; later it tends to mean 3/1. Busse Berger argues Ockeghem intended C3.</> }),
  () => mc('How is modus usually shown in 15th-century white notation?', 'By long rests at the start of a voice, or by modus cum tempore signs', ['By the size of the circle', 'By red ink', 'It is never shown'],
    { tag: 'Modus', explanation: <>Long rests spanning three spaces mean perfect modus. Tinctoris and Gaffurius allow the rests before or after the sign.</> }),
  () => mc('Under 3 (as tripla), a semibrevis lasts…', 'One third of its normal length', ['Two thirds of its normal length', 'Three times its normal length', 'Unchanged'],
    { tag: 'Proportion', explanation: <>Tripla is 3:1; sesquialtera (3:2) would give two thirds.</> }),
  () => mc('Can proportions keep the minim the same length, the way O, C, ⊙ and C· do?', 'No: proportions change the length of every value', ['Yes, always', 'Only sesquialtera', 'Only when cancelled'],
    { tag: 'Proportion', explanation: <>The four basic signs share the minim. Proportional changes do not: they scale every value against the integer valor.</> }),
]

const MODES = {
  black: [
    { id: 'signs', level: 'Easy', label: 'The four mensurations', desc: 'Tempus and prolation, minims per brevis, modern meters.' },
    { id: 'guess', level: 'Medium', label: 'Guess the mensuration', desc: 'No sign: work out the mensuration from how the notes group.' },
    { id: 'modus', level: 'Medium', label: 'Modus and Vitry', desc: 'Long rests, Vitry’s squares and strokes, longae and breves.' },
    { id: 'italian', level: 'Expert', label: 'Italian divisiones', desc: 'Marchetto’s letters, via naturae and via artis, the semibrevis caudata.' },
  ],
  white: [
    { id: 'signs', level: 'Easy', label: 'The four signs', desc: 'O, C, ⊙ and C·: what each one means, with modern meters.' },
    { id: 'guess', level: 'Medium', label: 'Guess the mensuration', desc: 'Cover the sign and work it out from the notes.' },
    { id: 'cut', level: 'Medium', label: 'Diminution and proportion', desc: 'Cut signs, 3/2, dupla, cancelling a proportion.' },
    { id: 'wexpert', level: 'Expert', label: 'Modus cum tempore and more', desc: 'O2, augmentation, O3 and the points scholars still argue about.' },
  ],
}

export default function Mensuration() {
  const { era } = useEra()
  const [run, setRun] = useState(null)
  const mode = run && run.era === era ? run.mode : null
  const start = id => {
    let make
    if (id === 'signs') make = () => signQuestion(era)
    else if (id === 'guess') make = () => guessQuestion()
    else if (id === 'modus') make = fromBank(MODUS_BANK)
    else if (id === 'italian') make = fromBank(ITALIAN_BANK)
    else if (id === 'cut') make = fromBank(CUT_BANK)
    else make = fromBank(WHITE_EXPERT_BANK)
    setRun({ mode: id, era, make })
  }
  const setMode = id => (id ? start(id) : setRun(null))
  const modes = MODES[era]
  const active = mode && modes.some(m => m.id === mode)
  return (
    <Shell title="Mensuration" accent={ACCENT} guide="/guide/mensuration" onTitle={() => setMode(null)}>
      {!active ? (
        <>
          <h1 className="game-title">Mensuration</h1>
          <p className="game-lede">{era === 'black'
            ? 'In the fourteenth century the sign is usually missing, so reading mensuration mostly means inferring it.'
            : 'By the fifteenth century the sign is written, and diminution and proportion signs join the basic four.'}</p>
          <ModeCards modes={modes} onPick={setMode} />
        </>
      ) : (
        <Runner key={mode + era} total={10} make={run.make} onExit={() => setMode(null)} endNote={endNote} />
      )}
    </Shell>
  )
}

function endNote(r) {
  if (r >= 0.9) return 'Excellent. Try the next level up.'
  if (r >= 0.6) return 'Solid. The guide covers the ones you missed.'
  return 'Worth a look at the guide before another round.'
}

