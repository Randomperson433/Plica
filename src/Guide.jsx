import { useEffect, useRef } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { Shell, Passage, Callout } from './components/ui'
import { useEra, ERA_LABEL } from './lib/era'
import { renderLigatures } from './lib/ligature'
import { parse, MENS } from './lib/engine'
import { ModernValue } from './lib/modern'
import { Rich, rich } from './components/sign'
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
              <tr><td>3</td><td>sesquialtera early in the century, tripla later</td><td>⅔ or ⅓</td></tr>
              <tr><td>4/3</td><td>sesquitertia</td><td>four in the time of three</td></tr>
              <tr><td>2/3, 1/2</td><td>reversed</td><td>cancel the proportion before</td></tr>
            </tbody>
          </table>
          <p>A proportion counts from the original value (the <i>integer valor</i>) until it is cancelled by its inverse or by a fresh sign. Unlike the four basic signs, proportions do not keep the minim constant.</p>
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
          <h3>Ars subtilior</h3>
          <p>Stoessel's typology (The Captive Scribe) starts from the oldest and most common type, red or void black at 3:2, and adds coloration at the minim level (3:2 and 2:3), void red at 4:3, dupla, compound 9:4, and particolored notes (half one color, half another). Meanings can be specific to a single piece, so the games treat these as background, not scored rules.</p>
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

const GUIDES = {
  ligatures: { title: 'Ligatures', accent: '#8a6d1f', game: '/ligatures', C: LigaturesGuide },
  mensuration: { title: 'Mensuration', accent: '#2d5f6e', game: '/mensuration', C: MensurationGuide },
  perfection: { title: 'Imperfection & Alteration', accent: '#3f4f8a', game: '/perfection', C: PerfectionGuide },
  coloration: { title: 'Coloration', accent: '#9b2c2c', game: '/coloration', C: ColorationGuide },
}

export default function Guide() {
  const { topic } = useParams()
  const { era } = useEra()
  const g = GUIDES[topic]
  if (!g) return <Navigate to="/" replace />
  const Body = g.C
  return (
    <Shell title={`${g.title}: guide`} accent={g.accent}>
      <article className="guide">
        <div className="guide-era">Showing {ERA_LABEL[era].long.toLowerCase()} · switch at the top right</div>
        <h1 className="game-title">{g.title}</h1>
        <Body />
        <div className="guide-foot">
          <Link className="btn" to={g.game}>Practice {g.title.toLowerCase()}</Link>
          <span className="guide-others">
            {Object.entries(GUIDES).filter(([k]) => k !== topic).map(([k, o]) => <Link key={k} to={`/guide/${k}`}>{o.title}</Link>)}
          </span>
        </div>
      </article>
    </Shell>
  )
}
