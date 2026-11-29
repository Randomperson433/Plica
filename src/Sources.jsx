import { useState } from 'react'
import { Shell, Runner } from './components/ui'
import { tokenName, paletteFor } from './lib/questions'
import { TPM, baseTicks } from './lib/engine'
import SOURCES from './data/sources.json'

const ACCENT = '#5b4a2e'

function ManuscriptImage({ src, link, credit }) {
  const [failed, setFailed] = useState(false)
  const [big, setBig] = useState(false)
  return (
    <figure className="ms">
      {failed ? (
        <div className="ms-fail">The manuscript image didn’t load. <a href={link} target="_blank" rel="noreferrer">Open the page on Gallica</a>.</div>
      ) : (
        <button className={`ms-img${big ? ' big' : ''}`} onClick={() => setBig(b => !b)} title={big ? 'Shrink' : 'Enlarge'}>
          <img src={src} alt="Manuscript staff" onError={() => setFailed(true)} loading="lazy" />
        </button>
      )}
      <figcaption>{credit} · <a href={link} target="_blank" rel="noreferrer">Full page on Gallica</a></figcaption>
    </figure>
  )
}

function question(piece, ex) {
  const answer = ex.answer.map(m => m * TPM)
  const bars = new Set()
  let acc = 0
  const unit = baseTicks('B', piece.mens)
  answer.forEach((v, k) => { acc += v; if (acc % unit === 0 && k < answer.length - 1) bars.add(k) })
  return {
    kind: 'transcribe', era: piece.era,
    tag: `${piece.composer} · ${piece.title} · ${ex.voice}`,
    prompt: <>Read the staff from the manuscript and give each note its modern value at 1:4. <span className="given">Mensuration: {piece.mens.name}. The re-drawn staff below follows the manuscript note for note; brackets mark ligatures.</span></>,
    image: <ManuscriptImage src={ex.image} link={piece.link} credit={piece.source} />,
    tokens: ex.tokens, prefix: [{ type: 'clef' }], answer,
    why: ex.why, names: ex.tokens.map(t => tokenName(t, piece.era)),
    palette: paletteFor(answer, ex.tokens), bars,
    explanation: <span className="small">{piece.credits}</span>,
  }
}

export default function Sources() {
  const [run, setRun] = useState(null)
  return (
    <Shell title="From the sources" accent={ACCENT} onTitle={() => setRun(null)}>
      {!run ? (
        <>
          <h1 className="game-title">From the sources</h1>
          <p className="game-lede">Real staves from real manuscripts. Read the notation in the facsimile and write out its rhythm. Each passage is checked against an encoding of the original notation.</p>
          {SOURCES.map(piece => (
            <div key={piece.id} className="src-piece">
              <h2>{piece.title} <span>{piece.composer} · {piece.genre}</span></h2>
              <p className="src-meta">{piece.source}</p>
              <div className="modes">
                {piece.excerpts.map((ex, i) => (
                  <button key={ex.id} className="mode" onClick={() => setRun({ piece, start: i })}>
                    <span className="mode-level">{ex.level}</span>
                    <span className="mode-name">{ex.voice}</span>
                    <span className="mode-desc">{ex.tokens.length} notes and rests</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <p className="src-note">More pieces are on the way. Every excerpt needs an encoding of the original notation and a check against a modern edition, so they’re added a few at a time.</p>
        </>
      ) : (
        <Runner key={run.piece.id + run.start} total={run.piece.excerpts.length - run.start}
          make={i => question(run.piece, run.piece.excerpts[run.start + i])}
          onExit={() => setRun(null)} endNote={() => 'Straight from the manuscript.'} />
      )}
    </Shell>
  )
}
