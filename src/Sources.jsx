import { useEffect, useRef, useState } from 'react'
import { Shell, Runner, TranscribeQuestion } from './components/ui'
import { tokenName, paletteFor } from './lib/questions'
import { baseTicks } from './lib/engine'
import { parsePiece, keyPositions } from './lib/sourcefmt'
import { renderLigatures } from './lib/ligature'

const ACCENT = '#5b4a2e'

// every .txt file in src/data/sources is a piece
const FILES = import.meta.glob('./data/sources/*.txt', { query: '?raw', import: 'default', eager: true })
const PIECES = Object.entries(FILES)
  .map(([path, text]) => {
    try { return parsePiece(text, path) } catch (e) { return { id: path, error: `${path}: ${e.message}`, excerpts: [], errors: [] } }
  })
  .sort((a, b) => (a.composer + a.title).localeCompare(b.composer + b.title))
const ERRORS = PIECES.flatMap(p => (p.error ? [p.error] : p.errors))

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
function LigatureStep({ ligs, onDone }) {
  const [vals, setVals] = useState(() => ligs.map(L => L.values.map(() => null)))
  const [checked, setChecked] = useState(false)
  const set = (i, j, v) => { if (!checked) setVals(a => a.map((row, r) => (r === i ? row.map((x, c) => (c === j ? v : x)) : row))) }
  const complete = vals.every(row => row.every(Boolean))
  const right = ligs.map((L, i) => L.values.map((v, j) => vals[i][j] === v))
  const allRight = right.every(r => r.every(Boolean))
  return (
    <div className="ligstep">
      <div className="qtag">Step 1 · Expand the ligatures</div>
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
            <button className="btn" onClick={() => onDone(allRight)}>Continue to the transcription</button>
          </div>
        )}
    </div>
  )
}

function SourceQuestion({ q, onAnswer, onNext, last }) {
  const ligs = q.ligatures.filter(L => L.spec)
  const [step, setStep] = useState(ligs.length ? 'lig' : 'rhythm')
  const [ligOk, setLigOk] = useState(true)
  if (step === 'lig') {
    return (
      <div className="card">
        <div className="qtag">{q.tag}</div>
        {q.image}
        <LigatureStep ligs={ligs} onDone={ok => { setLigOk(ok); setStep('rhythm') }} />
      </div>
    )
  }
  return (
    <TranscribeQuestion
      q={{ ...q, kind: 'transcribe', tag: ligs.length ? `${q.tag} · step 2` : q.tag }}
      onAnswer={ok => onAnswer(ok && ligOk)} onNext={onNext} last={last} />
  )
}

function question(piece, ex) {
  const answer = ex.answer
  const bars = new Set()
  let acc = 0
  const unit = baseTicks('B', piece.mens)
  answer.forEach((v, k) => { acc += v; if (acc % unit === 0 && k < answer.length - 1) bars.add(k) })
  const prefix = [{ type: 'clef', pos: (5 - ex.clef.line) * 2 }]
  const marks = keyPositions(ex.key, ex.clef)
  if (marks.length) prefix.push({ type: 'key', marks })
  return {
    kind: 'custom', Component: SourceQuestion, era: piece.era,
    tag: `${piece.composer} · ${piece.title} · ${ex.voice}`,
    prompt: <>Read the staff in the manuscript and give each note its modern value at 1:4. <span className="given">Mensuration: {piece.mens.name}. The staff below follows the manuscript note for note, with ligatures written out under brackets.</span></>,
    image: <ManuscriptImage src={ex.image} link={ex.link} credit={piece.source} />,
    tokens: ex.tokens, prefix, answer, locked: ex.unscored,
    ligatures: ex.ligatures,
    why: ex.why, names: ex.tokens.map(t => tokenName(t, piece.era)),
    palette: paletteFor(answer, ex.tokens), bars,
    explanation: <span className="small">{piece.credit}{piece.checked ? '' : ' The rhythm comes from Plica’s rules engine and hasn’t yet been checked against a modern edition.'}</span>,
  }
}

export default function Sources() {
  const [run, setRun] = useState(null)
  return (
    <Shell title="From the sources" accent={ACCENT} onTitle={() => setRun(null)}>
      {!run ? (
        <>
          <h1 className="game-title">From the sources</h1>
          <p className="game-lede">Real staves from real manuscripts. Read the notation in the facsimile, expand any ligatures, and write out the rhythm.</p>
          {PIECES.filter(p => p.excerpts.length).map(piece => (
            <div key={piece.id} className="src-piece">
              <h2>{piece.title} <span>{piece.composer}{piece.genre && ` · ${piece.genre}`}</span></h2>
              <p className="src-meta">{piece.source}</p>
              <div className="modes">
                {piece.excerpts.map((ex, i) => (
                  <button key={ex.id} className="mode" onClick={() => setRun({ piece, start: i })}>
                    <span className="mode-level">{ex.level}{ex.ligatures.length ? ' · ligatures' : ''}</span>
                    <span className="mode-name">{ex.voice}</span>
                    <span className="mode-desc">{ex.tokens.length} notes and rests</span>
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
          make={i => question(run.piece, run.piece.excerpts[run.start + i])}
          onExit={() => setRun(null)} endNote={() => 'Straight from the manuscript.'} />
      )}
    </Shell>
  )
}
