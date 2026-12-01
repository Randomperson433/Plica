import { useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useEra, EraToggle } from './lib/era'
import { setupCanvas, drawStaff, drawToken, drawSign, SP } from './lib/draw'
import { renderLigatures } from './lib/ligature'
import { rich } from './components/sign'
import './home.css'

const ICON_W = 160, ICON_H = 112

function Icon({ kind }) {
  const ref = useRef(null)
  const { era } = useEra()
  useEffect(() => {
    const c = ref.current
    if (!c) return
    if (kind === 'ligatures') {
      renderLigatures(c, [{ notes: [{ dy: 0 }, { dy: -2 }, { dy: -1 }, { dy: 3 }], upStemFirst: true, obliquePairs: [[2, 3]] }], { hollow: era === 'white', scale: 1.25 })
      return
    }
    const ctx = setupCanvas(c, ICON_W, ICON_H)
    ctx.translate(0, -16)
    drawStaff(ctx, 6, ICON_W - 6)
    if (kind === 'mensuration') {
      ctx.save(); ctx.translate(ICON_W / 2, 70); ctx.scale(1.25, 1.25); ctx.translate(-ICON_W / 2, -70)
      drawSign(ctx, 'O.', ICON_W / 2 - 2 * SP, 4 * SP)
      ctx.restore()
    } else if (kind === 'perfection') {
      drawToken(ctx, { k: 'L', y: 3 }, 12, 3 * SP, era)
      drawToken(ctx, { k: 'B', y: 5, dot: true }, 56, 3.6 * SP, era)
      drawToken(ctx, { k: 'S', y: 4 }, 110, 2.4 * SP, era)
    } else if (kind === 'sources') {
      drawToken(ctx, { k: 'B', y: 4, dot: true }, 6, 3.4 * SP, 'black')
      drawToken(ctx, { k: 'S', y: 3 }, 54, 2 * SP, 'black')
      drawToken(ctx, { k: 'M', y: 4 }, 82, 2 * SP, 'black')
      drawToken(ctx, { k: 'M', y: 5 }, 108, 2 * SP, 'black')
      drawToken(ctx, { k: 'S', y: 6 }, 132, 2 * SP, 'black')
    } else if (kind === 'proportions') {
      drawSign(ctx, era === 'white' ? 'C' : 'C', 4, 2.6 * SP)
      drawToken(ctx, { k: 'S', y: 4 }, 40, 1.6 * SP, era)
      drawSign(ctx, era === 'white' ? '3/2' : 'D', 62, 2 * SP)
      drawToken(ctx, { k: 'S', y: 3 }, 92, 1.6 * SP, era)
      drawToken(ctx, { k: 'S', y: 5 }, 112, 1.6 * SP, era)
      drawToken(ctx, { k: 'S', y: 4 }, 132, 1.6 * SP, era)
    } else if (kind === 'coloration') {
      drawToken(ctx, { k: 'B', y: 4 }, 16, 3 * SP, era)
      drawToken(ctx, { k: 'B', y: 3, col: true }, 58, 3 * SP, era)
      drawToken(ctx, { k: 'B', y: 5, col: true }, 100, 3 * SP, era)
    }
  }, [kind, era])
  return <canvas ref={ref} className="home-icon" aria-hidden="true" />
}

const GAMES = [
  { id: 'ligatures', title: 'Ligatures', accent: '#8a6d1f', path: '/ligatures',
    desc: { black: 'Read the value of each note in a ligature from its shape: propriety, perfection, oblique forms.', white: 'The same rules in void ligatures, from binariae to long c.o.p. forms.' } },
  { id: 'mensuration', title: 'Mensuration', accent: '#2d5f6e', path: '/mensuration',
    desc: { black: 'The four mensurations, modus, Italian divisiones, and guessing the mensuration from the notes.', white: 'The four signs, diminution and modus cum tempore.' } },
  { id: 'perfection', title: 'Imperfection & Alteration', accent: '#3f4f8a', path: '/perfection',
    desc: { black: 'Work out what each note is really worth, then drag in its modern value.', white: 'Work out what each note is really worth under O, C· and ⊙, then drag in its modern value.' } },
  { id: 'coloration', title: 'Coloration', accent: '#9b2c2c', path: '/coloration',
    desc: { black: 'Red notes: imperfection on perfect values, three-for-two on imperfect ones, and Vitry’s other uses.', white: 'Blackened notes: hemiola, triplets, minor color and the look-alikes.' } },
  { id: 'proportions', title: 'Proportions', accent: '#5c3d7a', path: '/proportions',
    desc: { black: 'Void red at 4:3, Ↄ, flagged minims and the minim test, from Senleches to Old Hall.', white: 'Dupla, tripla, sesquialtera, sesquitertia: what they are called, how they add up, and how to transcribe them.' } },
  { id: 'sources', title: 'From the sources', accent: '#5b4a2e', path: '/sources', noGuide: true,
    desc: { black: 'Real staves from real manuscripts, starting with Machaut’s Dous viaire gracieus. Read the facsimile and write out the rhythm.', white: 'Real staves from real manuscripts, starting with Machaut’s Dous viaire gracieus. Read the facsimile and write out the rhythm.' } },
]

export default function Home() {
  const { era } = useEra()
  const navigate = useNavigate()
  // white-notation sources come later (Josquin)
  const shown = GAMES.filter(g => !(era === 'white' && g.id === 'sources'))
  return (
    <div className="home">
      <header className="home-head">
        <h1 className="home-title">Plica</h1>
        <p className="home-tag">Exercises in mensural notation</p>
        <EraToggle />
      </header>
      <div className="home-grid">
        {shown.map((g, i) => (
          <div key={g.id} className={`home-card${shown.length % 2 && i === shown.length - 1 ? ' home-wide' : ''}`} style={{ '--accent': g.accent }} onClick={() => navigate(g.path)}
            role="link" tabIndex={0} onKeyDown={e => { if (e.key === 'Enter') navigate(g.path) }}>
            <div className="home-icon-wrap"><Icon kind={g.id} /></div>
            <div className="home-card-body">
              <h2>{g.title}</h2>
              <p>{rich(g.desc[era])}</p>
              <div className="home-links">
                <span className="home-play">Practice →</span>
                {!g.noGuide && <Link to={`/guide/${g.id}`} onClick={e => e.stopPropagation()}>Read the guide</Link>}
                {!g.noGuide && <Link to={`/guide/${g.id}?view=steps`} onClick={e => e.stopPropagation()}>Step by step</Link>}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
