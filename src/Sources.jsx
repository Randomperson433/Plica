import { useEra } from './lib/era'
import { useEffect, useRef, useState } from 'react'
import { Shell, Runner, TranscribeQuestion, Glyph, Passage } from './components/ui'
import { tokenName, paletteFor } from './lib/questions'
import { baseTicks, MENS_LIST } from './lib/engine'
import { rich } from './components/sign'
import { parsePiece, keyPositions, LEVELS } from './lib/sourcefmt'
import { renderLigatures } from './lib/ligature'

const ACCENT = '#5b4a2e'

// every .txt file in src/data/sources is a piece
const FILES = import.meta.glob('./data/sources/*.txt', { query: '?raw', import: 'default', eager: true })
const PIECES = Object.entries(FILES)
  .map(([path, text]) => {
    try { return parsePiece(text, path) } catch (e) { return { id: path, error: `${path}: ${e.message}`, excerpts: [], errors: [] } }
  })
  .map(p => ({ ...p, rank: p.excerpts.length ? Math.max(...p.excerpts.map(e => e.difficulty.rank)) : 0, easiest: p.excerpts.length ? Math.min(...p.excerpts.map(e => e.difficulty.score)) : 0 }))
  // easiest pieces first
  .sort((a, b) => a.rank - b.rank || a.easiest - b.easiest)
const ERRORS = PIECES.flatMap(p => (p.error ? [p.error] : p.errors))
// drafts (no manuscript image yet) show only while running `npm run dev`
const SHOWN = PIECES.filter(p => !p.draft || import.meta.env.DEV)

function ManuscriptImage({ src, link, credit }) {
  const [failed, setFailed] = useState(false)
  const [big, setBig] = useState(false)
  return (
    <figure className="ms">
      {failed ? (
        <div className="ms-fail">The manuscript image didn’t load.{link && <> <a href={link} target="_blank" rel="noreferrer">Open the page</a>.</>}</div>
      ) : (
        <button className={`ms-img${big ? ' big' : ''}`} onClick={() => setBig(b => !b)} title={big ? 'Shrink' : 'Enlarge'}>
          <img src={src} alt="Manuscript staff" onError={() => setFailed(true)} />
        </button>
      )}
      <figcaption>{credit}{link && <> · <a href={link} target="_blank" rel="noreferrer">Full page</a></>}</figcaption>
    </figure>
  )
}

function LigCanvas({ spec }) {
  const ref = useRef(null)
  useEffect(() => { if (ref.current) renderLigatures(ref.current, spec, { scale: 1.3, uniformHeight: false }) }, [spec])
  return <canvas ref={ref} />
}

// Step 1: read each ligature as separate notes
function LigatureStep({ ligs, onDone, stepNo }) {
  const [vals, setVals] = useState(() => ligs.map(L => L.values.map(() => null)))
  const [checked, setChecked] = useState(false)
  const set = (i, j, v) => { if (!checked) setVals(a => a.map((row, r) => (r === i ? row.map((x, c) => (c === j ? v : x)) : row))) }
  const complete = vals.every(row => row.every(Boolean))
  const right = ligs.map((L, i) => L.values.map((v, j) => vals[i][j] === v))
  const allRight = right.every(r => r.every(Boolean))
  return (
    <div className="ligstep">
      <div className="qtag">Step {stepNo} · Expand the ligatures</div>
      <p className="ligstep-p">Before transcribing, read each ligature on this staff as separate notes. What is each note worth?</p>
      <div className="ligstep-list">
        {ligs.map((L, i) => (
          <div key={i} className="ligstep-item">
            <LigCanvas spec={L.spec} />
            <div className="ligstep-notes">
              {L.values.map((v, j) => (
                <div key={j} className={`seg${checked ? (right[i][j] ? ' seg-ok' : ' seg-no') : ''}`}>
                  {['L', 'B', 'S'].map(opt => (
                    <button key={opt} className={[vals[i][j] === opt ? 'on' : '', checked && opt === v && !right[i][j] ? 'ans' : ''].join(' ')} onClick={() => set(i, j, opt)}>{opt}</button>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!checked
        ? <button className="btn" disabled={!complete} onClick={() => setChecked(true)}>Check</button>
        : (
          <div className="after">
            <div className={`verdict ${allRight ? 'v-ok' : 'v-no'}`}>{allRight ? 'Correct. Now the rhythm.' : 'The correct values are shown. Now the rhythm.'}</div>
            <button className="btn" onClick={() => onDone(right.flat().filter(Boolean).length, right.flat().length)}>Continue to the transcription</button>
          </div>
        )}
    </div>
  )
}

// Step 0: name the mensuration from the notes (optional)
function MensurationStep({ mens, onDone }) {
  const [chosen, setChosen] = useState(null)
  const right = MENS_LIST.find(m => m.t === mens.t && m.p === mens.p)
  const options = MENS_LIST
  return (
    <div className="ligstep">
      <div className="qtag">Step 1 · Mensuration</div>
      <p className="ligstep-p">No sign is written. Which mensuration does the music use? Look at how the notes group.</p>
      <div className="options">
        {options.map(m => {
          let cls = 'opt'
          if (chosen) cls += m === right ? ' opt-right' : m === chosen ? ' opt-wrong' : ' opt-dim'
          return (
            <button key={m.id} className={cls} disabled={!!chosen} onClick={() => setChosen(m)}>
              <span className="opt-with-sign"><span className="opt-sign"><Glyph t={{ type: 'sign', sign: m.sign }} /></span><span>{m.name}</span></span>
            </button>
          )
        })}
      </div>
      {chosen && (
        <div className="after">
          <div className={`verdict ${chosen === right ? 'v-ok' : 'v-no'}`}>{chosen === right ? 'Correct.' : 'Not quite.'} {rich(mens.label)}.</div>
          <button className="btn" onClick={() => onDone(chosen === right ? 1 : 0, 1)}>Continue</button>
        </div>
      )}
    </div>
  )
}

function SourceQuestion({ q, onAnswer, onNext, last }) {
  const ligs = q.ligatures.filter(L => L.spec)
  // challenge: ligatures stay as written, read straight into the rhythm
  const steps = [...(q.findMens ? ['mens'] : []), ...(ligs.length && !q.rawLigs ? ['lig'] : []), 'rhythm']
  const [si, setSi] = useState(0)
  // earlier steps' points: [right, out of]
  const [pts, setPts] = useState([0, 0])
  const step = steps[si]
  const advance = (got, of) => { setPts(([a, b]) => [a + got, b + of]); setSi(i => i + 1) }
  const stepNo = steps.indexOf(step) + 1
  if (step === 'mens') {
    return (
      <div className="card">
        <div className="piece-tag">{q.tag}</div>
        {q.image}
        <div className="figure"><q.Staff /></div>
        <MensurationStep mens={q.mens} onDone={advance} />
      </div>
    )
  }
  if (step === 'lig') {
    return (
      <div className="card">
        <div className="piece-tag">{q.tag}</div>
        {q.image}
        <LigatureStep ligs={ligs} stepNo={stepNo} onDone={advance} />
      </div>
    )
  }
  return (
    <TranscribeQuestion
      q={{ ...q, kind: 'transcribe', tag: <><div className="piece-tag">{q.tag}</div>{steps.length > 1 && `Step ${stepNo} · Rhythm`}</>, prompt: q.prompt }}
      onAnswer={frac => {
        // weight each step by how many answers it had
        const n = q.tokens.filter((t, k) => !t.rest && !q.locked?.has(k)).length
        onAnswer((pts[0] + frac * n) / (pts[1] + n || 1))
      }} onNext={onNext} last={last} />
  )
}

function question(piece, ex, findMens, rawLigs) {
  const answer = ex.answer
  const bars = new Set()
  let acc = 0
  const unit = baseTicks('B', piece.mens)
  answer.forEach((v, k) => { acc += v; if (acc % unit === 0 && k < answer.length - 1) bars.add(k) })
  const lines = ex.clef.lines
  const prefix = [{ type: 'clef', pos: (lines - ex.clef.line) * 2, shape: ex.clef.shape }]
  const marks = keyPositions(ex.key, ex.clef)
  if (marks.length) prefix.push({ type: 'key', marks })
  // white notation: the sign stands at the start of the voice, as in the source
  if (piece.era === 'white' && ex.first) prefix.push({ type: 'sign', sign: piece.mens.sign })
  const Staff = () => <Passage tokens={ex.tokens} prefix={prefix} lines={lines} era={piece.era} />
  const base = 'Read the staff in the manuscript and give each note its modern value at 1:4.'
  const tail = rawLigs
    ? ' The staff below follows the manuscript note for note, ligatures included: read each ligature yourself, one slot per note.'
    : ' The staff below follows the manuscript note for note, with ligatures written out under brackets.'
  return {
    kind: 'custom', Component: SourceQuestion, era: piece.era, findMens, mens: piece.mens, Staff, lines,
    tag: `${piece.composer} – ${piece.title} (${ex.voice})`,
    prompt: <>{base} <span className="given">Mensuration: {rich(piece.mens.label)}.{tail}</span></>,
    image: <ManuscriptImage src={ex.image} link={ex.link} credit={piece.source} />,
    tokens: ex.tokens, prefix, answer, locked: ex.unscored,
    ligatures: ex.ligatures,
    rawLigs: rawLigs ? ex.ligatures.filter(L => L.spec) : null,
    why: ex.why, names: ex.tokens.map(t => tokenName(t, piece.era)),
    palette: paletteFor(answer, ex.tokens), bars,
    explanation: <span className="small">{piece.credit}{piece.checked ? '' : ' The rhythm comes from Plica’s rules engine and hasn’t yet been checked against a modern edition.'}</span>,
  }
}

function readPref(key = 'plica-find-mens') { try { return localStorage.getItem(key) === '1' } catch { return false } }
function writePref(key, v) { try { localStorage.setItem(key, v ? '1' : '0') } catch { /* storage unavailable */ } }

export default function Sources() {
  const { era } = useEra()
  const [run, setRun] = useState(null)
  const [findMens, setFindMens] = useState(readPref)
  const toggle = v => { setFindMens(v); writePref('plica-find-mens', v) }
  const [rawLigs, setRawLigs] = useState(() => readPref('plica-raw-ligs'))
  const toggleRaw = v => { setRawLigs(v); writePref('plica-raw-ligs', v) }
  return (
    <Shell title="From the sources" accent={ACCENT} onTitle={() => setRun(null)}>
      {!run ? (
        <>
          <h1 className="game-title">From the sources</h1>
          <p className="game-lede">{era === 'white'
            ? 'Real staves from Josquin’s manuscripts and prints. Read the notation in the facsimile, expand any ligatures, and write out the rhythm.'
            : 'Real staves from real manuscripts. Read the notation in the facsimile, expand any ligatures, and write out the rhythm.'}</p>
          {era === 'black' && (
            <label className="check">
              <input type="checkbox" checked={findMens} onChange={e => toggle(e.target.checked)} />
              <span>Work out the mensuration myself <span className="check-sub">Otherwise it’s given with each staff.</span></span>
            </label>
          )}
          <label className="check">
            <input type="checkbox" checked={rawLigs} onChange={e => toggleRaw(e.target.checked)} />
            <span>Keep the ligatures as written <span className="check-sub">Challenge: no ligature step and no brackets. Read each ligature yourself straight into the rhythm.</span></span>
          </label>
          {SHOWN.filter(p => p.era === era && p.excerpts.length).map(piece => (
            <div key={piece.id} className="src-piece">
              <h2><span className={`diff diff-${piece.rank}`}>{LEVELS[piece.rank]}</span>{piece.title} <span>{piece.composer}{piece.genre && ` · ${piece.genre}`}</span>{piece.draft && <span className="draft-tag">draft</span>}</h2>
              <p className="src-meta">{piece.source}</p>
              <div className="modes">
                {piece.excerpts.map((ex, i) => (
                  <button key={ex.id} className="mode" onClick={() => setRun({ piece, start: i })}>
                    <span className={`mode-level diff-text-${ex.difficulty.rank}`}>{ex.difficulty.label}</span>
                    <span className="mode-name">{ex.voice}</span>
                    <span className="mode-desc">{ex.tokens.length} notes{ex.difficulty.reasons.length ? ` · ${ex.difficulty.reasons.join(', ')}` : ''}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {import.meta.env.DEV && ERRORS.length > 0 && (
            <div className="callout callout-warn"><b>Problems in src/data/sources:</b><ul className="tight">{ERRORS.map(e => <li key={e}>{e}</li>)}</ul></div>
          )}
        </>
      ) : (
        <Runner key={run.piece.id + run.start} total={run.piece.excerpts.length - run.start}
          make={i => question(run.piece, run.piece.excerpts[run.start + i], findMens && run.piece.era === 'black', rawLigs)}
          onExit={() => setRun(null)} endNote={() => 'Straight from the manuscript.'} />
      )}
    </Shell>
  )
}
