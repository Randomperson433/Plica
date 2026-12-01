import { useEffect, useRef } from 'react'
import { useParams, Link, Navigate, useSearchParams } from 'react-router-dom'
import { Shell, Passage, Callout } from './components/ui'
import { useEra, ERA_LABEL } from './lib/era'
import { renderLigatures } from './lib/ligature'
import { parse, MENS, TPM } from './lib/engine'
import { ModernValue } from './lib/modern'
import { Rich, rich } from './components/sign'
import Walkthrough from './Walkthrough'
import './guide.css'

const CLEF = { type: 'clef' }

function LigFig({ specs, caption }) {
  const ref = useRef(null)
  const { era } = useEra()
  useEffect(() => { if (ref.current) renderLigatures(ref.current, specs, { hollow: era === 'white', scale: 1.2 }) }, [specs, era])
  return <figure className="gfig"><canvas ref={ref} />{caption && <figcaption>{rich(caption)}</figcaption>}</figure>
}

// A passage with its parsed modern values printed underneath
function Worked({ tokens, mens, sign, caption }) {
  const { era } = useEra()
  const res = parse(tokens, mens)
  const prefix = sign && era === 'white' ? [CLEF, { type: 'sign', sign }] : [CLEF]
  const labels = res.ok ? res.vals.map((v, k) => <ModernValue key={k} ticks={v} rest={tokens[k].rest} />) : null
  return (
    <figure className="gfig">
      <Passage tokens={tokens} prefix={prefix} labels={labels} />
      {caption && <figcaption>{rich(caption)}</figcaption>}
    </figure>
  )
}

const T = (k, y, extra = {}) => ({ k, y, ...extra })
const R = (k, extra = {}) => ({ k, rest: true, ...extra })

// ─── Ligatures ───────────────────────────────────────────────────────────────
function LigaturesGuide() {
  const { era } = useEra()
  return (
    <Rich>
      <p className="glede">A ligature binds two or more notes into one written shape. Its rhythm is read from the shape alone, using two questions: what is the first note (its <i>proprietas</i>), and what is the last note (its <i>perfectio</i>)? Every note in the middle is a brevis.</p>
      <h2>The first note</h2>
      <p>Look at how the ligature begins and which way it moves.</p>
      <ul>
        <li>A plain box that <b>descends</b> to the second note begins with a <b>longa</b>. One that <b>ascends</b> begins with a <b>brevis</b>.</li>
        <li>A <b>downward tail on the left</b> reverses that: a descending start becomes a brevis, an ascending start becomes a longa.</li>
        <li>An <b>upward tail on the left</b> makes the first <i>two</i> notes semibreves (<i>cum opposita proprietate</i>).</li>
        <li>An <b>oblique</b> opening (a slanted stroke covering two notes) begins with a longa, or a brevis if it has a downward left tail.</li>
      </ul>
      <div className="gfigs">
        <LigFig specs={[{ notes: [{ dy: 0 }, { dy: 2 }] }]} caption="Descending: L L" />
        <LigFig specs={[{ notes: [{ dy: 0 }, { dy: -2 }] }]} caption="Ascending: B B" />
        <LigFig specs={[{ notes: [{ dy: 0 }, { dy: 2 }], downStemFirstLeft: true }]} caption="Descending, left tail: B L" />
        <LigFig specs={[{ notes: [{ dy: 0 }, { dy: -2 }], upStemFirst: true }]} caption="Upward tail: S S" />
      </div>
      <h2>The last note</h2>
      <ul>
        <li>A final box approached <b>from above</b> (the line descends to it) is a <b>longa</b>; approached <b>from below</b>, a <b>brevis</b>.</li>
        <li>A <b>downward tail on the right</b> of an ascending final note makes it a longa.</li>
        <li>The second half of an <b>oblique</b> is a brevis. The oblique shape stands only for the two notes at its ends.</li>
      </ul>
      <div className="gfigs">
        <LigFig specs={[{ notes: [{ dy: 0 }, { dy: 2 }], obliquePairs: [[0, 1]] }]} caption="Oblique: L B" />
        <LigFig specs={[{ notes: [{ dy: 0 }, { dy: -2 }], downStemLastRight: true }]} caption="Right tail on the last: B L" />
        <LigFig specs={[{ notes: [{ dy: 0 }, { dy: 2 }, { dy: -2 }] }]} caption="L B B" />
      </div>
      <h2>Putting it together</h2>
      <p>Read the first note, read the last note, and fill every middle note with B (the two semibreves of an upward tail are the exception). This quaternaria starts with an upward tail and ends in a descending oblique:</p>
      <LigFig specs={[{ notes: [{ dy: 0 }, { dy: -2 }, { dy: -1 }, { dy: 3 }], upStemFirst: true, obliquePairs: [[2, 3]] }]} caption="S S B B" />
      <h2>The plica</h2>
      <p>A <b>plica</b> (Latin for “fold”) is a longa or brevis with two extra strokes, up or down. It adds a short passing note a step (sometimes a third) above or below, sung at the end of the main note, often on a liquid consonant such as l, m, n or r. Franco of Cologne describes it around 1280; this site is named after it.</p>
      <ul>
        <li><b>Direction</b>: strokes up mean the passing note is above (<i>ascendens</i>); strokes down, below (<i>descendens</i>).</li>
        <li><b>Longa or brevis</b>: on a plica longa the <b>right</b> stroke is longer; on a plica brevis the <b>left</b> one is.</li>
        <li><b>Value</b>: the plica doesn’t add time. The passing note takes its share out of the main note, and the whole counts exactly like a plain longa or brevis for perfection and alteration.</li>
      </ul>
      <div className="gfigs">
        <figure className="gfig"><Passage tokens={[{ k: 'L', y: 3, plica: 'down' }, { k: 'L', y: 5, plica: 'up' }, { k: 'B', y: 3, plica: 'down' }, { k: 'B', y: 5, plica: 'up' }]} prefix={[CLEF]} /><figcaption>Plica longa descendens and ascendens; plica brevis descendens and ascendens</figcaption></figure>
      </div>
      <p>Machaut's Mass is one of the last French works to use it. Editors disagree on how long the passing note is: Leech-Wilkinson writes a plicated brevis filling a third as a dotted quarter and an eighth, Cross as two quarters. The Agnus Dei tenor in <Link to="/sources">From the sources</Link> has one.</p>
      <h2>In both eras</h2>
      <p>The rules carry over from black to white notation unchanged; white ligatures are simply void. {era === 'white' ? 'By the late fifteenth century the most common ligature by far was the c.o.p. pair (S S), but all forms stayed in use.' : 'In black notation the shapes are full.'} Once you know the values, imperfection and alteration apply to the notes inside a ligature exactly as they do to separate notes.</p>
      <Callout>The game uses these values: L, B or S for each note, in order.</Callout>
    </Rich>
  )
}

// ─── Mensuration ─────────────────────────────────────────────────────────────
function MensurationGuide() {
  const { era } = useEra()
  return (
    <Rich>
      <p className="glede">Mensuration says how many of each value make up the next one up. It operates on three levels: <b>modus</b> (longa to brevis), <b>tempus</b> (brevis to semibrevis) and <b>prolatio</b> (semibrevis to minima). Each level is either perfect, in threes, or imperfect, in twos.</p>
      <h2>The four combinations</h2>
      <table className="gtable">
        <thead><tr><th>Sign</th><th>Name</th><th>B =</th><th>S =</th><th>Minims per B</th><th>At 1:4</th></tr></thead>
        <tbody>
          {[MENS.Od, MENS.O, MENS.Cd, MENS.C].map(m => (
            <tr key={m.id}>
              <td><Passage tokens={[]} prefix={[{ type: 'sign', sign: m.sign }]} /></td>
              <td>{m.name}</td><td>{m.t} S</td><td>{m.p} M</td><td>{m.per}</td><td>{m.modern}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>The minim is the same length in all four, so changing from one of these signs to another keeps the minim constant. A circle means perfect tempus and a semicircle imperfect; a dot inside means major prolation.</p>
      {era === 'black' ? (
        <>
          <h2>Fourteenth century: inferring the mensuration</h2>
          <p>The signs above existed in theory early in the fourteenth century, but they are rare in the sources until the 1390s. Usually you work out the mensuration from the notes themselves, which is what <i>Guess the mensuration</i> practices. Useful clues:</p>
          <ul>
            <li><b>Groups between breves.</b> Three semibreves between two breves fill a perfect tempus. Under imperfect tempus they would push the next brevis off the beat.</li>
            <li><b>Minims in threes</b> suggest major prolation; in twos, minor.</li>
            <li><b>Rests.</b> Rests never change length, so they are reliable. A longa rest spanning three spaces is perfect (3 B); two spaces, imperfect (2 B).</li>
            <li><b>The whole passage must come out even.</b> If one reading leaves a note starting halfway through a tempus, try another.</li>
          </ul>
          <Worked tokens={[T('B', 4), T('S', 5), T('S', 4), T('S', 3), T('B', 4), R('S'), T('S', 5), T('S', 6), T('B', 6)]} mens={MENS.O} caption="Read as O, everything lands on a tempus. Read as C, the second brevis would start mid-tempus." />
          <h2>Modus</h2>
          <p>Modus matters a great deal in motet tenors. It is shown by long rests at the start of a voice, by red notes (see Coloration), or in Vitry by a square with three strokes (perfect) or two (imperfect). Vitry also describes three oblique strokes as an alternative to the circle for perfect tempus. In perfect modus, a longa before a longa is worth three tempora, and the second of two breves between longae is altered.</p>
          <Passage tokens={[R('L', { perfect: true }), R('L', { perfect: true }), { type: 'gap' }, R('L'), R('L')]} prefix={[CLEF]} />
          <p className="gcap">Perfect long rests (three spaces), then imperfect ones (two).</p>
          <h2>Italian notation: the divisiones</h2>
          <p>Marchetto of Padua's system divides the brevis directly and marks the division with a letter:</p>
          <table className="gtable">
            <thead><tr><th>Letter</th><th>Divisio</th><th>Minims per B</th><th>French equivalent</th></tr></thead>
            <tbody>
              <tr><td>.q.</td><td>quaternaria</td><td>4</td><td>C</td></tr>
              <tr><td>.i. / .g.</td><td>senaria imperfecta (gallica)</td><td>6</td><td>C·</td></tr>
              <tr><td>.p. / .y.</td><td>senaria perfecta (ytalica)</td><td>6</td><td>O</td></tr>
              <tr><td>.n.</td><td>novenaria</td><td>9</td><td>⊙</td></tr>
              <tr><td>.o.</td><td>octonaria</td><td>8</td><td>a level further down</td></tr>
              <tr><td>.d.</td><td>duodenaria</td><td>12</td><td>a level further down</td></tr>
            </tbody>
          </table>
          <p>Every brevis is a closed unit, separated by dots of division; Italian notation has no alteration. When there are fewer semibreves than the division needs, <i>via naturae</i> lengthens the <b>last</b> one: in .p., two semibreves are 2 + 4 minims. <i>Via artis</i> uses a downward tail on the first note (<i>semibrevis caudata</i>) to lengthen it instead: 4 + 2.</p>
          <Callout kind="warn">Whether the brevis or the minim stays constant between divisiones is still debated. The games don't ask about tempo relationships between them.</Callout>
          <h2>Ars subtilior</h2>
          <p>Late-century sources add numerals, special note shapes and more kinds of coloration. Stoessel's tables give the French semibrevis caudata a value that depends on the mensuration: 4½ minims in ⊙, 3 in O, 2 in C·, 1⅓ in C. It is rare, and meanings can change from source to source.</p>
        </>
      ) : (
        <>
          <h2>Below the minima: semiminima and fusa</h2>
          <p>White notation has two values smaller than the minima, and both are always imperfect: a minima is two <b>semiminimae</b>, and a semiminima is two <b>fusae</b>. A semiminima is a minima with its head filled in; a fusa is a filled minima with a flag. A dot after either adds half, as after any other note: a dotted minima and a semiminima make up a semibrevis under C. At 1:4 a semiminima is a sixteenth note and a fusa a thirty-second.</p>
          <Passage tokens={[T('M', 4), T('SM', 4), T('SM', 3), T('FU', 4), T('FU', 3), T('FU', 2), T('FU', 3), { type: 'gap' }, R('M'), R('SM'), R('FU')]} prefix={[CLEF]} />
          <p className="gcap">A minima, two semiminimae, four fusae; then their rests.</p>
          <Callout kind="warn">Blackened minims are not always semiminimae. In a group of three they are usually colored minims (three in the time of two); see the <Link to="/guide/coloration">Coloration guide</Link>.</Callout>
          <h2>Fifteenth century: signs, strokes and numbers</h2>
          <p>By now the sign is normally written. Early in the century C· is the most common; from the second quarter, O takes over. Two families of signs join the basic four.</p>
          <h3>Cut signs (diminution)</h3>
          <p>A vertical stroke through the sign (¢, ⦶) keeps the note relationships but makes the notes go faster: the tactus moves from the semibrevis to the brevis. When a cut sign sounds against an uncut one, the ratio is an exact 2:1.</p>
          <Callout kind="warn">For successive passages the ratio is disputed. Tinctoris describes the stroke as making the measure “somewhat faster”; Heyden (1540) teaches a strict 2:1. Busse Berger and Wegman read the evidence differently.</Callout>
          <h3>Proportions</h3>
          <table className="gtable">
            <thead><tr><th>Sign</th><th>Meaning</th><th>Effect</th></tr></thead>
            <tbody>
              <tr><td>2</td><td>dupla</td><td>each value lasts ½</td></tr>
              <tr><td>3/2</td><td>sesquialtera</td><td>three in the time of two (each value ⅔)</td></tr>
              <tr><td>3</td><td>a lone numeral: sesquialtera or tripla, depending on the piece</td><td>⅔ or ⅓</td></tr>
              <tr><td>4/3</td><td>sesquitertia</td><td>four in the time of three</td></tr>
              <tr><td>2/3, 1/2</td><td>reversed</td><td>cancel the proportion before</td></tr>
            </tbody>
          </table>
          <p>A proportion is cancelled by its inverse or by a fresh sign. Unlike the four basic signs, proportions do not keep the minim constant. For Tinctoris, two proportions in a row multiply; earlier, each counted from the original value (the <i>integer valor</i>). The <Link to="/guide/proportions">Proportions guide</Link> has the details.</p>
          <h3>Modus and augmentation</h3>
          <p>Modus is usually shown by long rests at the start of a voice. Some composers (Du Fay in his propers, often Busnoys) write O2 or C2 as <i>modus cum tempore</i>: the circle or semicircle gives the modus, the numeral the tempus, with diminution. After about 1480, ⊙ or C· sounding against other signs usually means augmentation, typically for a cantus firmus.</p>
          <Callout kind="warn">O3 and C3 are genuinely ambiguous: Tinctoris complained that some sang Ockeghem's O3 as tripla and others as sesquialtera. The games leave them out of scored questions.</Callout>
        </>
      )}
    </Rich>
  )
}

// ─── Imperfection & alteration ───────────────────────────────────────────────
function PerfectionGuide() {
  const { era } = useEra()
  const O = MENS.O
  return (
    <Rich>
      <p className="glede">In a perfect mensuration a note is worth three of the next smaller value, but context can change that. A small note next to a large one can take a third away from it (<b>imperfection</b>), or a small note can double (<b>alteration</b>). The rules below are the standard ones; Tinctoris, Muris and the modern textbooks (Apel, Duffin) agree on them.</p>
      <h2>Counting between large notes</h2>
      <p>Take two large notes (say breves under O) and count the smaller notes (semibreves) between them:</p>
      <ol>
        <li><b>None</b>: the first stays perfect. <i>Similis ante similem perfecta</i>: a note before a note or rest of the same kind is perfect.</li>
        <li><b>One</b>: it imperfects the large note <b>before</b> it (<i>a parte post</i>). Only if that note can't be imperfected (it's a rest, or a dot gets in the way) does it imperfect the note after (<i>a parte ante</i>).</li>
        <li><b>Two</b>: the second is <b>altered</b>, doubled to fill the perfection. If the second is a rest, it can't be altered; then the large notes on both sides are imperfected.</li>
        <li><b>Three</b>: a perfection on their own; both large notes stay perfect.</li>
        <li><b>Four or five</b>: three make a perfection; the one or two left over imperfect as above. (Four: the first large note is imperfected. Five: both are.)</li>
      </ol>
      <div className="gfigs-col">
        <Worked tokens={[T('B', 4), T('S', 5), T('S', 6), T('S', 5), T('B', 4)]} mens={O} sign="O" caption="Three semibreves: both breves perfect." />
        <Worked tokens={[T('B', 4), T('S', 5), T('B', 3)]} mens={O} sign="O" caption="One semibrevis: imperfects the brevis before it (a parte post)." />
        <Worked tokens={[T('B', 4), T('S', 5), T('S', 6), T('B', 4)]} mens={O} sign="O" caption="Two semibreves: the second is altered." />
        <Worked tokens={[T('B', 4), T('S', 5), T('S', 6), T('S', 5), T('S', 4), T('B', 3)]} mens={O} sign="O" caption="Four: three make a perfection, the extra one imperfects the first brevis." />
      </div>
      <h2>Rests</h2>
      <p>Rests never change length. They can cause imperfection, they can stand as the first of a pair before an altered note, and a rest of the same kind keeps the note before it perfect, but a rest is never imperfected or altered.</p>
      <Worked tokens={[T('B', 4), T('S', 5), R('S'), T('B', 4)]} mens={O} sign="O" caption="The second unit is a rest, so no alteration: imperfection on both sides." />
      <h2>Dots</h2>
      <p>In a perfect mensuration, a dot usually marks a boundary between perfections:</p>
      <ul>
        <li>After a large note, a <b>dot of perfection</b> keeps it perfect. A single small note after it then imperfects the next large note instead (a parte ante).</li>
        <li>Between small notes, a <b>dot of division</b> splits them between perfections. It can stop an alteration, or send an imperfection the other way.</li>
        <li>After a value whose own level is imperfect, a dot is an ordinary <b>dot of addition</b> (half again), as long as a note of half its value follows to complete the group.</li>
      </ul>
      <Worked tokens={[T('B', 4), T('S', 5, { dot: true }), T('S', 6), T('B', 4)]} mens={O} sign="O" caption="B S · S B: the dot blocks the alteration, so both breves are imperfected." />
      <Worked tokens={[T('B', 4, { dot: true }), T('S', 5), T('B', 4)]} mens={O} sign="O" caption="B · S B: the dot keeps the first brevis perfect; the semibrevis imperfects the second, a parte ante." />
      <h2>The same rules on other levels</h2>
      <p>Under C·, read the same patterns one level down: semibreves are the large notes, minims the small ones. Under ⊙, both levels are perfect: work out the minims first, then the semibreves. {era === 'black' ? 'In perfect modus the same patterns apply to longae and breves, which is common in fourteenth-century motet tenors.' : 'Perfect modus survives mainly in cantus firmus tenors.'}</p>
      <Worked tokens={[T('S', 4), T('M', 3), T('M', 4), T('S', 5), T('M', 6), T('S', 5)]} mens={MENS.Cd} sign="C." caption="Under C·: an altered minima, then a minima imperfecting the semibrevis before it." />
      <h2>What the games leave out</h2>
      <Callout kind="warn">
        <p>Some patterns have no single agreed reading, so the games never generate them:</p>
        <ul className="tight">
          <li>Six small notes between two large ones: the rules give 2 1 | 1 1 1 | 1 2, but Apel sometimes reads two complete perfections.</li>
          <li>A dotted semibrevis in O followed by a minim, which could be a dot of division or of addition.</li>
          <li>Imperfection by a note two levels smaller (partial imperfection, e.g. a brevis under C· losing one minim).</li>
          {era === 'white' && <li>Late fifteenth-century “B S S B” without a dot, which was drifting from alteration towards imperfection.</li>}
          {era === 'black' && <li>Machaut's habit, reported by Muris, of imperfecting a perfect brevis in minor prolation by a single minim.</li>}
        </ul>
      </Callout>
      <h2>Transcribing</h2>
      <p>The games use a 1:4 reduction: minima = eighth note, semibrevis = quarter, brevis = half. Under O a perfect brevis is a dotted half; imperfect, a half. After you check an answer, barlines appear at each tempus so you can see how the perfections fell.</p>
    </Rich>
  )
}

// ─── Coloration ──────────────────────────────────────────────────────────────
function ColorationGuide() {
  const { era } = useEra()
  const c = era === 'black' ? 'red' : 'blackened'
  return (
    <Rich>
      <p className="glede">{era === 'black'
        ? 'In black notation, coloration means writing notes in red (or, in some later sources, void).'
        : 'In white notation, coloration means filling in the normally void noteheads.'} The core meaning is simple and depends on whether the colored value is perfect or imperfect.</p>
      <h2>The two cases</h2>
      <ul>
        <li><b>On a perfect value</b>, coloration marks imperfection: the note loses a third. Under O, a {c} brevis is worth two semibreves instead of three. Three in a row take the time of two perfect ones, a hemiola.</li>
        <li><b>On an imperfect value</b>, coloration means three in the time of two (a triplet). Under C, three {c} semibreves fill the time of two.</li>
      </ul>
      <p>Either way each colored note is worth two thirds of its plain value. What differs is how they group. Colored notes are never altered and are not imperfected further.</p>
      <p>Coloration nearly always comes in groups. A scribe colored a single note only when there was no other way to write it, where the rules on their own would read the note as perfect (a brevis before another brevis, say). If ordinary imperfection gives the same result, the note is left uncolored.</p>
      <div className="gfigs-col">
        <Worked tokens={[T('B', 4), { k: 'B', y: 5, col: true }, { k: 'B', y: 4, col: true }, { k: 'B', y: 3, col: true }, T('B', 4)]} mens={MENS.O} sign="O" caption={`Under O: three ${c} breves = two perfect breves.`} />
        <Worked tokens={[T('B', 4), { k: 'S', y: 5, col: true }, { k: 'S', y: 4, col: true }, { k: 'S', y: 3, col: true }, T('B', 4)]} mens={MENS.C} sign="C" caption={`Under C: three ${c} semibreves = two semibreves, a triplet.`} />
      </div>
      <h2>Values at a glance (in minims)</h2>
      <table className="gtable">
        <thead><tr><th>Mensuration</th><th>Colored note</th><th>Value</th><th>Why</th></tr></thead>
        <tbody>
          <tr><td>O</td><td>brevis</td><td>4</td><td>perfect 6 loses a third</td></tr>
          <tr><td>C</td><td>brevis</td><td>8/3</td><td>three in the time of two (8 minims)</td></tr>
          <tr><td>C</td><td>semibrevis</td><td>4/3</td><td>triplet quarter at 1:4</td></tr>
          <tr><td>C·</td><td>semibrevis</td><td>2</td><td>perfect 3 loses a third</td></tr>
          <tr><td>any</td><td>minima</td><td>2/3</td><td>triplet eighth at 1:4</td></tr>
        </tbody>
      </table>
      <p>Always read coloration as a group: two plain values turn into three colored ones. In white notation, rests inside a colored passage are affected like notes. If only part of a ligature is colored, only the colored note changes.</p>
      {era === 'black' ? (
        <>
          <h2>Red in the fourteenth century</h2>
          <p>Vitry's Ars nova lists more uses for red than the two above:</p>
          <ul>
            <li>a different mensuration from the black notes (the red notes of a tenor in perfect tempus and imperfect modus, the black ones the reverse)</li>
            <li>reduced value: three red tempora in the time of two black</li>
            <li>octave transposition: “all the red notes are sung at the octave”</li>
            <li>marking the plainsong apart from the rest</li>
            <li>overriding the usual rules, for example stopping an alteration</li>
          </ul>
          <p>Machaut uses red to change modus in Motets 5 and 23. Some later copies replace red with void black notes, which mean the same thing.</p>
          <h2>Ars subtilior</h2>
          <p>In the late fourteenth century red stops having one meaning. It still says “read these notes differently from the black ones,” but how differently is decided piece by piece: by a canon written beside the music, by numerals, or simply by what makes the voices fit together. Theorists and modern scholars (Apel, Stoessel, Catalunya, Ovenden) agree on the kinds of meaning below; for any one piece you have to work out which applies.</p>
          <h3>What red can mean</h3>
          <table className="gtable">
            <thead><tr><th>Meaning</th><th>Effect</th><th>Example</th></tr></thead>
            <tbody>
              <tr><td>Imperfection (the old default)</td><td>a perfect value loses a third; three red in the time of two black</td><td>Solage, Tres gentil cuer; Grimace, A l’arme</td></tr>
              <tr><td>Sesquialtera proportion</td><td>3:2, but now the minim changes length while red and black semibreves stay equal</td><td>Chantilly, Sans joye avoir</td></tr>
              <tr><td><i>Syncopa colorata</i></td><td>red notes do the job of a dot of division: they shift the grouping against the beat</td><td>Senleches, Fuions de ci</td></tr>
              <tr><td>Fixed values</td><td>perfection and alteration switched off: black always binary, red always ternary</td><td>Senleches, Je me merveil (contratenor)</td></tr>
              <tr><td>Void red</td><td>usually half of full red; often 4:3 at the minim</td><td>Senleches, En attendant esperance</td></tr>
              <tr><td>Role reversal</td><td>red means major prolation, black minor</td><td>Matheus de Sancto Johanne, Inclite flos</td></tr>
              <tr><td>Set by a canon</td><td>the rubric gives each figure a ratio</td><td>Medee fu: 3 = sesquialtera, 2 = sesquitertia, 4 = dupla</td></tr>
            </tbody>
          </table>
          <h3>Senleches’s red in Fuions de ci</h3>
          <p>Stoessel (<i>The Captive Scribe</i>, §4.1) calls syncopation with red notes a hallmark of Jacob de Senleches. In the tenor of Fuions de ci, coloration marks <b>imperfect longae and breves</b> that push the line across the tempus. Under O with imperfect modus a red brevis is 2 semibreves, and a red longa is an imperfect longa made of imperfect breves: 2 × 2 = 4. The black notes around them bring the voice back onto the beat.</p>
          <PropFig sign="O" tokens={[T('S', 1), R('M'), T('S', 6), T('S', 4), T('M', 5), { k: 'L', y: 6, col: true }, T('B', -1)]}
            vals={[2, 1, 2, 2, 1, 8, 4]} caption="Fuions de ci, tenor (simplified): the red longa lasts 4 semibreves, so it straddles the barlines of the O tempus." />
          <h3>Reading an unexplained red note</h3>
          <ol>
            <li><b>Look for an instruction.</b> A canon, a numeral (2, 3, 4) or a sign overrides every default, and its meaning can differ between manuscripts.</li>
            <li><b>Find the black mensuration</b> of the voice from the sign, rests, dots and the distance between cadences.</li>
            <li><b>Read ligatures first.</b> The shape decides whether a red square is a longa or a brevis; the color only changes its value.</li>
            <li><b>Try imperfection</b>: each red note is ⅔ of its black value.</li>
            <li><b>Test it against the other voices.</b> If cadences no longer line up, try red as a change of mensuration (minim unchanged), then as a proportion (3:2, 4:3, 2:1), then as fixed values.</li>
            <li><b>Compare the sources.</b> Chantilly, Modena and the Reina codex sometimes color different notes in the same song.</li>
          </ol>
          <Callout kind="warn">These meanings are specific to their pieces, so the practice games still score only the basic two cases. The From the sources excerpts use each piece’s own meaning and say which one in the notes.</Callout>
          <p className="gcap">Sources: Vitry, Ars nova ch. XIX; Johannes de Muris, Libellus; Apel, French Secular Music of the Late Fourteenth Century (1950); Stoessel, The Captive Scribe (2002) §4.1; Catalunya, Anuario Musical 66 (2011); Ovenden, Music Theory Online 29.4 (2023); Bent, “Principles of Mensuration and Coloration” (Old Hall).</p>
        </>
      ) : (
        <>
          <h2>Further cases</h2>
          <ul>
            <li><b>Minor color</b>: a blackened semibrevis followed by a blackened minima. The pair is always 2 minims, but scholars read it either as a triplet (Apel) or as a dotted figure (later practice).</li>
            <li><b>Colored minims and semiminims look the same.</b> Three in a row are usually colored minims; two, semiminims.</li>
            <li><b>Under ⊙</b>, coloration could apply at either the tempus or the prolation level. Only the surrounding group tells you which, so the games avoid it.</li>
            <li><b>Symbolic black</b>: Josquin's Nymphes des bois is written in black notes as mourning, with no change of value.</li>
          </ul>
        </>
      )}
    </Rich>
  )
}


// ─── Proportions ─────────────────────────────────────────────────────────────
// A passage with fixed values (in minims) and optional signs in the middle
function PropFig({ tokens, sign, inserts, vals, caption }) {
  const labels = vals.map((v, k) => <ModernValue key={k} ticks={v * TPM} rest={tokens[k].rest} />)
  return (
    <figure className="gfig">
      <Passage tokens={tokens} prefix={sign ? [CLEF, { type: 'sign', sign }] : [CLEF]} inserts={inserts} labels={labels} />
      {caption && <figcaption>{rich(caption)}</figcaption>}
    </figure>
  )
}
const S3 = { 3: [{ type: 'sign', sign: '3/2' }] }

function ProportionsGuide() {
  const { era } = useEra()
  if (era === 'black') return <ProportionsBlack />
  return (
    <Rich>
      <p className="glede">A proportion puts one number of notes in the time of another number of notes of the same kind. Under 3/2, three semibreves take the time of two; under 2/1, two take the time of one. Every value in the passage is scaled the same way, against its normal length under the governing sign, the <i>integer valor</i>.</p>
      <p>The rules below follow Johannes Tinctoris’s <i>Proportionale musices</i> (c. 1472–73), the fullest fifteenth-century account. Music before him, and much later practice, did not follow all of them; the differences are marked as they come up.</p>

      <h2>Reading the numbers</h2>
      <p>The top number counts the notes now, the bottom number the notes they replace. Each note therefore lasts bottom ÷ top of its integer value: ⅔ under 3/2, ½ under 2/1, ¾ under 4/3. With the smaller number on top the music slows down (a <i>sub-</i> proportion), and that is mostly used to cancel the one before.</p>
      <PropFig sign="C" tokens={[T('S', 4), T('S', 5), T('B', 4), T('S', 5), T('S', 6), T('S', 5), T('S', 4), T('S', 3), T('S', 4)]} inserts={S3}
        vals={[2, 2, 4, 4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3, 4 / 3]} caption="C, then 3/2: six semibreves in the time of four, triplet quarters at 1:4." />
      <p>Tinctoris wants both numbers written. A lone 3 could relate to 1, 2, 4 or 5, and he complains that “almost all” composers wrote one anyway; Gaffurius (1496) repeats the complaint. So in sources a plain 3 may mean tripla or sesquialtera, and a plain 2 usually means dupla.</p>

      <h2>Names</h2>
      <p>Proportions of inequality come in five families. Each has a <i>sub-</i> form with the numbers reversed (subdupla 1/2, subsesquialtera 2/3).</p>
      <table className="gtable">
        <thead><tr><th>Genus</th><th>Shape</th><th>Examples</th></tr></thead>
        <tbody>
          <tr><td>multiplex</td><td>n to 1</td><td>dupla 2/1, tripla 3/1, quadrupla 4/1</td></tr>
          <tr><td>superparticular</td><td>one part more</td><td>sesquialtera 3/2, sesquitertia 4/3, sesquioctava 9/8</td></tr>
          <tr><td>superpartient</td><td>several parts more</td><td>superbipartiens tertias 5/3, supertripartiens quartas 7/4</td></tr>
          <tr><td>multiplex superparticular</td><td>multiple plus one part</td><td>dupla sesquialtera 5/2, dupla sesquiquarta 9/4</td></tr>
          <tr><td>multiplex superpartient</td><td>multiple plus several parts</td><td>dupla superbipartiens tertias 8/3</td></tr>
        </tbody>
      </table>
      <p>In practice you meet dupla, tripla, sesquialtera and sesquitertia, with their inverses as cancellations. Tinctoris also ties the ratios to consonances: dupla is the octave, sesquialtera the fifth, sesquitertia the fourth, sesquioctava the whole tone.</p>

      <h2>A proportion does not change the mensuration</h2>
      <p>Tinctoris is firm that notes under a proportion are still counted “according to their perfection or imperfection by the … sign under which they stand.” Under C followed by 3/2 the breves stay imperfect, even though sesquialtera is a ternary ratio. If a composer wants perfect breves he should write O 3/2.</p>
      <PropFig sign="O" tokens={[T('B', 4), T('B', 5), T('S', 4), T('S', 3), T('S', 4)]} inserts={{ 2: [{ type: 'sign', sign: '3/2' }] }}
        vals={[6, 4, 4 / 3, 4 / 3, 4 / 3]} caption="O, then 3/2: the brevis is still perfect (three semibreves), but each semibrevis now lasts ⅔." />
      <Callout kind="warn">Practice drifted away from this. Later composers wrote C3 or a plain 3 and expected ternary groups; some sixteenth-century writers say 3/2 “does not confer perfection on any note.” Editors usually transcribe such sections in perfect breves.</Callout>

      <h2>Like with like</h2>
      <p>A proportion compares notes of the same kind and the same value. Three breves of C against two breves of O is no proportion at all: six semibreves against six. Three breves of O against two of C is 9 against 4, <i>dupla sesquiquarta</i>. Tinctoris uses this to correct Du Fay, whose O3 in the Qui cum patre of the Missa S. Antonii should, he says, have been 9/4.</p>

      <h2>Two proportions in a row</h2>
      <p>For Tinctoris a new proportion relates to the one before it in the same voice, so the ratios multiply. 3/2 then 2/1 gives 3/1: each semibrevis now lasts a third of its integer value. To return, write the inverse of the running total (here 1/3), or restate the original sign.</p>
      <table className="gtable">
        <thead><tr><th>Signs</th><th>Tinctoris (cumulative)</th><th>Before Tinctoris (each from integer valor)</th></tr></thead>
        <tbody>
          <tr><td>3/2, then 2/3</td><td>3/2 × 2/3 = 1: back to integer valor</td><td>2/3 against integer valor: slower than the start</td></tr>
          <tr><td>3/2, then 2/1</td><td>3/1, tripla</td><td>2/1, dupla</td></tr>
          <tr><td>4/3, then 2/1</td><td>8/3, dupla superbipartiens tertias</td><td>2/1</td></tr>
        </tbody>
      </table>
      <p>Busse Berger argues, and Wegman accepts, that cumulative proportions were Tinctoris’s own innovation: before him, proportions behaved like mensuration signs, each counted from the integer valor. Apel still finds later pieces where a sign refers back to the integer valor. So for music before about 1470, read each sign against the start.</p>
      <p>Hard ratios were often reached in steps. The English theorist Dygon describes these <i>inductiones</i>, and Ovenden shows Old Hall composers doing the same: 9/8 as 3/4 then 3/2, 9/4 as 3/2 then 3/2.</p>

      <h2>Blackening as a proportion</h2>
      <p>Tinctoris counts coloration as a proportion. He mocks singers who distinguish <i>emiolia</i> (by blackening) from sesquialtera: “one and the same proportion, though of different name.” For blackened minims he gives a working rule: two black minims in the time of one are dupla, three in the time of two are sesquialtera, unless the context shows they are just syncopated.</p>
      <PropFig sign="C" tokens={[T('S', 4), T('M', 5), { k: 'M', y: 4, col: true }, { k: 'M', y: 3, col: true }, T('S', 4), { k: 'M', y: 5, col: true }, { k: 'M', y: 4, col: true }, { k: 'M', y: 3, col: true }]}
        vals={[2, 1, 1 / 2, 1 / 2, 2, 2 / 3, 2 / 3, 2 / 3]} caption="Under C: a pair of black minims is dupla (½ each); three are sesquialtera (⅔ each)." />
      <p>He insists the pair are not semiminims, even though they sound the same. The <Link to="/guide/coloration">Coloration guide</Link> covers the rest.</p>

      <h2>Cut signs and O3</h2>
      <p>Two families of signs sit on the border between mensuration and proportion, and here the authorities disagree. For Tinctoris the stroke in ¢ makes the measure faster (<i>acceleratio mensurae</i>) and is not strictly a proportion; he tolerates ¢ for dupla because singing “ad medium” comes out the same. Gaffurius treats it as dupla in effect. Scheerer (2026) argues that <i>acceleratio mensurae</i> as a concept is a modern reading with little support in the sources.</p>
      <p>O3 and C3 are worse. Busse Berger reads many of them (and O2, C2) as modus cum tempore with implied diminution; Wegman reads Tinctoris as taking Ockeghem’s O3 in L’autre d’antan as a tempus-proportion that only quickens the music. Nobody has settled it, so the games keep these signs out of scored questions.</p>

      <h2>Proportions between voices</h2>
      <p>Tinctoris prefers proportion signs to relate to the main voice, usually the tenor. In a mensuration canon the same written line is sung under different signs at once: Josquin’s Agnus Dei II of the Missa L’homme armé super voces musicales draws three voices from one, at speeds of 3:1:2, and Ockeghem’s Missa prolationum is built entirely this way. A cantus firmus in C· against O in the other voices is augmentation, which Tinctoris says should be labelled as a canon, as Du Fay does with “Crescit in duplo” in Se la face ay pale.</p>

      <h2>Transcribing</h2>
      <p>The games keep one reduction throughout, 1:4 (minima = eighth note), so you can see the ratio in the modern values. Editions often change the reduction or the time signature instead; Stoessel criticises Apel and Greene for silently halving values again in diminished passages.</p>
      <table className="gtable">
        <thead><tr><th>Proportion</th><th>Semibrevis at 1:4</th><th>Minima at 1:4</th></tr></thead>
        <tbody>
          <tr><td>integer valor (C)</td><td>quarter</td><td>eighth</td></tr>
          <tr><td>2/1 dupla</td><td>eighth</td><td>sixteenth</td></tr>
          <tr><td>3/1 tripla</td><td>triplet eighth</td><td>triplet sixteenth</td></tr>
          <tr><td>3/2 sesquialtera</td><td>triplet quarter</td><td>triplet eighth</td></tr>
          <tr><td>4/3 sesquitertia</td><td>dotted eighth (four in the time of three)</td><td>dotted sixteenth</td></tr>
        </tbody>
      </table>
      <p className="gcap">Sources: Tinctoris, Proportionale musices; Gaffurius, Practica musicae IV; Busse Berger, Mensuration and Proportion Signs (1993); Wegman, “What is acceleratio mensurae?” (1992); DeFord, Tactus, Mensuration and Rhythm (2015); Apel, The Notation of Polyphonic Music; Ovenden, Music Theory Online 29.4 (2023).</p>
    </Rich>
  )
}

function ProportionsBlack() {
  const V = (y, extra = {}) => ({ k: 'M', y, col: true, void: true, ...extra })
  return (
    <Rich>
      <p className="glede">Late-fourteenth-century composers wrote proportions mostly with colors and note shapes, and only gradually with signs. Their meanings were not a fixed system: the same color or sign can mean different ratios in different pieces, even in one manuscript.</p>

      <h2>The minim test</h2>
      <p>The first question is whether the minim changes length. If it doesn’t, a red or void note is a change of mensuration: Machaut’s red breves under O are simply imperfect, and Grimace’s red does the same. If the minim does change, it is a proportion. Bent and Ovenden (on Old Hall) and Hufnagel (on the ars subtilior) all draw the line there.</p>

      <h2>Void red at 4:3</h2>
      <p>In Senleches and others, void red often means sesquitertia at the minim: four void red minims in the time of three black ones, so each lasts ¾ of a minim. In C· four of them fill a perfect semibreve.</p>
      <PropFig sign="C." tokens={[T('S', 4), V(5), V(4), V(3), V(4), T('B', 5)]} vals={[3, 3 / 4, 3 / 4, 3 / 4, 3 / 4, 6]} caption="Under C·: four void red minims fill one perfect semibrevis. At 1:4 each is a dotted sixteenth." />
      <p>Shapes combine by multiplication. A flag or virgula on a void red minim adds a further 3:2, so 4/3 × 3/2 = 2/1: a semiminim’s worth. In the Modena copy of Senleches’s En attendant esperance, two void red minims and three flagged ones fill a perfect semibrevis: 2 × ¾ + 3 × ½ = 3. The Chantilly copy has a later erasure that breaks the sum, and Stoessel calls that source “extremely corrupted.”</p>
      <PropFig sign="C." tokens={[V(4), V(5), V(4, { flag: true }), V(3, { flag: true }), V(4, { flag: true }), T('S', 5)]} vals={[3 / 4, 3 / 4, 1 / 2, 1 / 2, 1 / 2, 3]} caption="Two void red minims and three flagged ones: one perfect semibrevis." />
      <Callout kind="warn">Void red does not always mean 4:3. In Old Hall it is dupla in a piece by Pycard and dupla sesquiquarta (9:4) in a Credo by Power. Always look for what the piece itself establishes.</Callout>

      <h2>Signs</h2>
      <p>Hufnagel’s survey of the ars subtilior manuscripts finds Ↄ (a reversed C) the most common proportion sign, usually for 4:3; Prosdocimus and Ugolino report the same use. Stacked numerals 3/2 always mean sesquialtera. A lone 2 can be dupla or subsesquialtera, and a lone 3 tripla or sesquialtera. Even that is not safe: in one Ciconia song (Stone) a 3 produces 4:3 at the minim.</p>
      <PropFig sign="C" tokens={[T('S', 4), T('S', 5), T('S', 4), T('S', 3), T('S', 4), T('S', 5)]} inserts={{ 2: [{ type: 'sign', sign: 'D' }] }} vals={[2, 2, 3 / 2, 3 / 2, 3 / 2, 3 / 2]} caption="C, then Ↄ as 4:3: four semibreves in the time of three." />
      <p>By the 1470s Tinctoris dismisses Ↄ for sesquitertia as “frivolous,” a sign that the old practice was still around.</p>

      <h2>Special shapes</h2>
      <p>The dragma (a note with stems both up and down) has no fixed value: Apel finds 1½ minims in Anthonello, ⁴⁄₉ in Philipoctus’s Par les bons Gedeons, ⅔ in his Il n’est nulz homs. The <i>Tractatus figurarum</i> proposed a system of shapes for setting one mensuration against another, but only one surviving piece uses exactly its shapes.</p>

      <h2>Counting</h2>
      <p>There is no Tinctorian cumulative rule here. Work out every value against the plain black notes of the governing mensuration. Compound shapes multiply inside one note, and colors are reckoned against black: Power’s blue notes in Old Hall are 9:4 against black, prepared by red at 3:2. Old Hall composers reached any ratio harder than 4:3 in steps (Ovenden): Byttering gets to 9:8 through 3:4 and then 3:2.</p>
      <p className="gcap">Sources: Stoessel, The Captive Scribe (2002) and Acta Musicologica 71 (1999); Hufnagel, Proportion Signs in the Manuscripts of the So-called Ars subtilior (Hamburg, 2023); Ovenden, Music Theory Online 29.4 (2023); Bent on Old Hall; Apel, French Secular Music of the Late Fourteenth Century (1950); Stone (2001).</p>
    </Rich>
  )
}

const GUIDES = {
  ligatures: { title: 'Ligatures', accent: '#8a6d1f', game: '/ligatures', C: LigaturesGuide },
  mensuration: { title: 'Mensuration', accent: '#2d5f6e', game: '/mensuration', C: MensurationGuide },
  perfection: { title: 'Imperfection & Alteration', accent: '#3f4f8a', game: '/perfection', C: PerfectionGuide },
  coloration: { title: 'Coloration', accent: '#9b2c2c', game: '/coloration', C: ColorationGuide },
  proportions: { title: 'Proportions', accent: '#5c3d7a', game: '/proportions', C: ProportionsGuide },
}

export default function Guide() {
  const { topic } = useParams()
  const { era } = useEra()
  const [params, setParams] = useSearchParams()
  const steps = params.get('view') === 'steps'
  const setView = v => setParams(v === 'steps' ? { view: 'steps' } : {}, { replace: true })
  const g = GUIDES[topic]
  if (!g) return <Navigate to="/" replace />
  const Body = g.C
  return (
    <Shell title={`${g.title}: guide`} accent={g.accent}>
      <article className="guide">
        <div className="guide-era">Showing {ERA_LABEL[era].long.toLowerCase()} · switch at the top right</div>
        <h1 className="game-title">{g.title}</h1>
        <div className="guide-view" role="tablist">
          <button role="tab" aria-selected={!steps} className={!steps ? 'on' : ''} onClick={() => setView('read')}>Read the guide</button>
          <button role="tab" aria-selected={steps} className={steps ? 'on' : ''} onClick={() => setView('steps')}>Step by step</button>
        </div>
        {steps ? <Walkthrough topic={topic} /> : <Body />}
        <div className="guide-foot">
          <Link className="btn" to={g.game}>Practice {g.title.toLowerCase()}</Link>
          <span className="guide-others">
            {Object.entries(GUIDES).filter(([k]) => k !== topic).map(([k, o]) => <Link key={k} to={`/guide/${k}${steps ? '?view=steps' : ''}`}>{o.title}</Link>)}
          </span>
        </div>
      </article>
    </Shell>
  )
}
