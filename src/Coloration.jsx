import { useState, useMemo } from 'react'
import { Shell, ModeCards, Runner, Passage } from './components/ui'
import { useEra } from './lib/era'
import { genColoration, isPerfectLevel, NAME, PLURAL, baseTicks, pick, shuffle } from './lib/engine'
import { transcribeQuestion, mc, fromBank } from './lib/questions'
import { minimsLabel } from './lib/modern'

const ACCENT = '#9b2c2c'
const CLEF = { type: 'clef' }
const SIGN_TEXT = { O: 'O', C: 'C', Od: '⊙', Cd: 'C·' }

const colorWord = era => (era === 'black' ? 'red' : 'blackened')

function prefixFor(mens, era) {
  return era === 'white' ? [CLEF, { type: 'sign', sign: mens.sign }] : [CLEF]
}
function givenText(mens, era) {
  return era === 'black' ? <span className="given">Mensuration: {mens.name}.</span> : null
}

function ruleText(kind, mens, era) {
  const c = colorWord(era)
  if (isPerfectLevel(kind, mens)) {
    return <>Under {SIGN_TEXT[mens.id]} the {NAME[kind]} is perfect, so a {c} {NAME[kind]} is simply imperfect: it loses a third. Three of them in a row take the time of two perfect ones (a hemiola).</>
  }
  return <>Under {SIGN_TEXT[mens.id]} the {NAME[kind]} is already imperfect, so coloration means three in the time of two: three {c} {PLURAL[kind]} fill the time of two ordinary ones.</>
}

function countQuestion(era, diff) {
  const g = genColoration(diff)
  const k = g.tokens.findIndex(t => t.col)
  const t = g.tokens[k]
  const base = baseTicks(t.k, g.mens)
  const right = g.res.vals[k]
  const cands = [base, base / 2, base * 4 / 3, base * 2, base * 3 / 2].filter(v => v !== right)
  const marked = g.tokens.map((x, i) => (i === k ? { ...x, mark: true } : x))
  const labels = g.tokens.map((x, i) => (i === k ? '↑' : ''))
  return mc(<>How long is the marked {colorWord(era)} {NAME[t.k]}? {givenText(g.mens, era)}</>, minimsLabel(right),
    shuffle([...new Set(cands)]).slice(0, 3).map(minimsLabel),
    {
      tag: 'Count', figure: <Passage tokens={marked} prefix={prefixFor(g.mens, era)} labels={labels} />,
      explanation: <>{ruleText(t.k, g.mens, era)} A plain {NAME[t.k]} here is {minimsLabel(base)}; colored, it is {minimsLabel(right)}.</>,
    })
}

function effectQuestion(era, diff) {
  const g = genColoration(diff)
  const t = g.tokens.find(x => x.col)
  const perfect = isPerfectLevel(t.k, g.mens)
  const A = 'It marks the note as imperfect: it loses a third'
  const B = 'Three in the time of two: a triplet'
  return mc(<>What does the {colorWord(era)} coloration do in this passage? {givenText(g.mens, era)}</>, perfect ? A : B,
    [perfect ? B : A, 'It doubles the value of the note', 'It sends the notes up an octave'],
    { tag: 'Meaning', figure: <Passage tokens={g.tokens} prefix={prefixFor(g.mens, era)} />, explanation: ruleText(t.k, g.mens, era) })
}

function transcribe(era, diff) {
  const g = genColoration(diff)
  const t = g.tokens.find(x => x.col)
  return transcribeQuestion({
    gen: g, era, tag: diff === 'expert' ? 'Expert · transcribe' : 'Transcribe',
    prompt: <>Give each note its modern value at 1:4 (minima = eighth note). {givenText(g.mens, era)}</>,
    prefix: prefixFor(g.mens, era), unitKind: 'B',
    explanation: ruleText(t.k, g.mens, era),
  })
}

const BLACK_EXPERT = [
  () => mc('Vitry lists several uses of red notes. Which of these is NOT one of them?', 'Marking the notes to be ornamented', ['Singing the notes an octave higher', 'Showing a different mensuration from the black notes', 'Telling the chant notes apart from the rest'],
    { tag: 'Vitry on red', explanation: <>Vitry's Ars nova gives red for a change of mensuration, reduced value, octave transposition, marking the plainsong, and overriding the usual rules (for example, stopping an alteration).</> }),
  () => mc('Some later 14th-century copies use void (hollow) black notes where others have red. How should you read them?', 'As coloration, like red', ['As white notation, with no change of value', 'As rests', 'As ornamental notes'],
    { tag: 'Void coloration', explanation: <>Stoessel's type 1a coloration, red or void black at 3:2, is the oldest and most common form.</> }),
  () => mc('In Stoessel’s survey of ars subtilior coloration, what does void red most often mean?', '4:3 (sesquitertia) at the minim level', ['3:2 at the brevis level', 'Augmentation by half', 'Octave transposition'],
    { tag: 'Ars subtilior', explanation: <>Stoessel's type 3, mostly void red, gives 4:3 at minima level: each minim lasts three quarters of its value.</> }),
  () => mc('What is particoloration?', 'A note that is half one color and half another, with its own value', ['Coloring every other note', 'Red ink in the text', 'A ligature with one red note'],
    { tag: 'Ars subtilior', explanation: <>For example, a half-black, half-white semibrevis in [2,3] is worth 2½ minims (Stoessel). It appears in only a handful of pieces.</> }),
  () => mc('In the tenor of Garison, Vitry says the black longs are worth three perfect tempora. What are the red ones worth?', 'Two imperfect tempora', ['Three imperfect tempora', 'Two perfect tempora', 'Six minims'],
    { tag: 'Vitry on red', explanation: <>Red changes both modus and tempus here: black longs are worth 3 perfect tempora, red ones 2 imperfect tempora.</> }),
  () => mc('In Old Hall, black longs inside a red section are worth six semibreves. What does that show about red and black?', 'They share the same minim (equality of the minim)', ['Red is always twice as fast', 'Red is always sesquialtera', 'Black notes are augmented'],
    { tag: 'Old Hall', explanation: <>Bent: the relationship of black to red full notes there is equality of the minim.</> }),
]
const WHITE_EXPERT = [
  () => mc('A blackened semibrevis followed by a blackened minima (“minor color”): how long are they together?', '2 minims, read as a triplet or as a dotted figure', ['3 minims', '4 minims', '1⅓ minims'],
    { tag: 'Scholars disagree', explanation: <>The pair always totals 2 minims. Apel reads a triplet (4/3 + 2/3); Duffin notes the later reading as dotted minim plus semiminim (3/2 + 1/2). The term itself seems to be Apel's.</> }),
  () => mc('Three blackened minim shapes in a row in C, white notation. What are they most likely?', 'Colored minims: a triplet', ['Semiminims', 'Fusae', 'A mistake'],
    { tag: 'Look-alikes', explanation: <>A colored minim looks just like one form of the semiminim. Three in a row usually means colored minims; two usually means semiminims.</> }),
  () => mc('Can a blackened note be altered?', 'No: colored notes are never altered', ['Yes, before a perfect brevis', 'Only in ligature', 'Only under C·'],
    { tag: 'Rules', explanation: <>Apel: blackened notes are always imperfect; none of the principles of imperfection or alteration apply to them.</> }),
  () => mc('Why is Josquin’s Nymphes des bois written in black notes?', 'Mourning: the color is symbolic, with no change of value', ['It is entirely in sesquialtera', 'It uses only colored minims', 'It was copied from a 14th-century source'],
    { tag: 'Symbolic color', explanation: <>The lament for Ockeghem is written in black notes without any mensural consequence.</> }),
  () => mc('A rest falls inside a passage of coloration. What happens to it?', 'It is affected like a note of the same value', ['Nothing: rests are never colored', 'It doubles', 'It ends the coloration'],
    { tag: 'Rules', explanation: <>Duffin: rests within a passage in coloration are affected like notes of the same value.</> }),
  () => mc('Only the second note of an oblique ligature is blackened. Which notes change?', 'Only the blackened one', ['Both notes of the ligature', 'Every note to the end of the line', 'None: ligatures cannot be colored'],
    { tag: 'Ligatures', explanation: <>Half coloration: “only the note that belongs to the colored part of the ligature is affected” (Duffin).</> }),
]

const MODES = [
  { id: 'count', level: 'Easy', label: 'What is it worth?', desc: 'Count the value of a colored note, or say what the coloration does.' },
  { id: 'transcribe', level: 'Medium', label: 'Transcribe', desc: 'Drag modern values onto passages with colored groups.' },
  { id: 'expert', level: 'Expert', label: 'Expert', desc: 'Harder passages, plus the rarer uses and the disputed ones.' },
]

export default function Coloration() {
  const { era } = useEra()
  const [mode, setMode] = useState(null)
  const make = useMemo(() => {
    if (mode === 'count') return () => (Math.random() < 0.6 ? countQuestion(era, pick(['easy', 'medium'])) : effectQuestion(era, pick(['easy', 'medium'])))
    if (mode === 'transcribe') return i => transcribe(era, i < 3 ? 'easy' : 'medium')
    if (mode === 'expert') {
      const bank = fromBank(era === 'black' ? BLACK_EXPERT : WHITE_EXPERT)
      return i => (i % 2 === 0 ? transcribe(era, 'expert') : bank())
    }
    return null
  }, [mode, era])
  return (
    <Shell title="Coloration" accent={ACCENT} guide="/guide/coloration" onTitle={() => setMode(null)}>
      {!mode ? (
        <>
          <h1 className="game-title">Coloration</h1>
          <p className="game-lede">{era === 'black'
            ? 'Red notes in black notation. On a perfect value, coloration marks imperfection; on an imperfect value, it means three in the time of two.'
            : 'Blackened notes in white notation. On a perfect value, coloration marks imperfection; on an imperfect value, it means three in the time of two.'}</p>
          <ModeCards modes={MODES} onPick={setMode} />
        </>
      ) : (
        <Runner key={mode + era} total={8} make={make} onExit={() => setMode(null)}
          endNote={r => (r >= 0.9 ? 'Colored with distinction.' : r >= 0.6 ? 'Good. The guide has the tables.' : 'Worth reading the guide first.')} />
      )}
    </Shell>
  )
}
