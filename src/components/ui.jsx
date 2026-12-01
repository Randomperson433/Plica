import { pctColor, pctText } from '../lib/score'
import { useEffect, useRef, useState, useCallback, Fragment } from 'react'
import { Link } from 'react-router-dom'
import { drawColumn, SP, STAFF_TOP, STAFF, yOf } from '../lib/draw'
import { useEra, EraToggle } from '../lib/era'
import { ModernValue, modernName } from '../lib/modern'
import { richNode, rich } from './sign'

// ─── One column of notation ──────────────────────────────────────────────────
export function Glyph({ t, era, staff }) {
  const ref = useRef(null)
  const key = JSON.stringify(t) + era
  useEffect(() => { if (ref.current) drawColumn(ref.current, t, era, { staff }) }, [key, t, era, staff])
  return <canvas ref={ref} className="glyph" aria-hidden="true" />
}

// ─── A staff of tokens, optionally with answer slots underneath ──────────────
// inserts: { [index]: [columns] } drawn just before token `index` (e.g. a
// proportion sign in the middle of a passage)
export function Passage({ tokens, prefix = [], era: eraProp, slots, onDropValue, onSlotClick, slotState, bars, labels, locked, gaps, inserts, lines = 5, hi, rawLigs }) {
  const { era: ctxEra } = useEra()
  const era = eraProp || ctxEra
  const cols = []
  prefix.forEach((t, i) => cols.push({ t, key: 'p' + i, idx: -1 }))
  cols.push({ t: { type: 'gap' }, key: 'g0', idx: -1 })
  // bracket height for each ligature: just above its highest note
  const ligTop = []
  let cur = null
  tokens.forEach((t, i) => {
    if (t.lig === 'start') cur = { min: t.y ?? 4, idx: [] }
    if (t.lig && cur) { cur.min = Math.min(cur.min, t.y ?? 4); cur.idx.push(i) }
    if (t.lig === 'end' && cur) { const top = Math.min(yOf(-1.4), yOf(cur.min) - SP * 1.25); cur.idx.forEach(k => { ligTop[k] = top }); cur = null }
  })
  // rawLigs: [{ start, end, spec }] drawn as written, one column with a slot per note
  const rawAt = {}
  ;(rawLigs || []).forEach(L => { if (L.spec) rawAt[L.start] = L })
  let skipTo = -1
  tokens.forEach((t, i) => {
    if (i <= skipTo) return
    if (inserts && inserts[i]) inserts[i].forEach((c, j) => cols.push({ t: c, key: `i${i}_${j}`, idx: -1 }))
    const L = rawAt[i]
    if (L) {
      const idxs = []
      for (let k = L.start; k <= L.end; k++) idxs.push(k)
      cols.push({ t: { type: 'rawlig', notes: tokens.slice(L.start, L.end + 1), spec: L.spec, slotW: 36 }, key: 'r' + i, idx: -2, idxs })
      skipTo = L.end
      if (bars && bars.has(L.end)) cols.push({ t: { type: 'bar' }, key: 'b' + L.end, idx: -1 })
      return
    }
    cols.push({ t, key: 't' + i, idx: i, lig: t.lig, top: ligTop[i] })
    const inLig = t.lig === 'start' || t.lig === 'mid'
    if (bars && bars.has(i)) cols.push({ t: { type: 'bar' }, key: 'b' + i, idx: -1, lig: inLig ? 'mid' : null, top: ligTop[i] })
    if (gaps && gaps[i]) cols.push({ t: { type: 'gap', w: gaps[i] }, key: 'q' + i, idx: -1, lig: inLig ? 'mid' : null, top: ligTop[i] })
  })
  cols.push({ t: { type: 'gap' }, key: 'g1', idx: -1 })
  return (
    <div className="passage-wrap">
      <div className="passage">
        <div className="staff" style={{ top: STAFF_TOP - 0.5, height: (lines - 1) * SP + 1, backgroundImage: `repeating-linear-gradient(to bottom, ${STAFF} 0 1px, transparent 1px ${SP}px)` }} />
        {cols.map(({ t, key, idx, lig, top, idxs }) => idxs ? (
          <div className="pcol" key={key}>
            <Glyph t={t} era={era} />
            {slots && (
              <div className="slot-row">
                {idxs.map(k => (
                  <Slot key={k} value={slots[k]} rest={tokens[k].rest} state={slotState?.[k]}
                    locked={locked ? locked[k] : tokens[k].rest}
                    onDrop={v => onDropValue?.(k, v)} onClick={() => onSlotClick?.(k)} />
                ))}
              </div>
            )}
            {labels && <div className="slot-row">{idxs.map(k => <div key={k} className="plabel">{labels[k]}</div>)}</div>}
          </div>
        ) : (
          <div className={hi && idx >= 0 && hi.includes(idx) ? 'pcol pcol-hi' : 'pcol'} key={key}>
            {lig && <div className={`ligbar ligbar-${lig}`} style={{ top }} />}
            <Glyph t={t} era={era} />
            {slots && (
              idx >= 0 ? (
                <Slot
                  value={slots[idx]}
                  rest={t.rest}
                  state={slotState?.[idx]}
                  locked={locked ? locked[idx] : t.rest}
                  onDrop={v => onDropValue?.(idx, v)}
                  onClick={() => onSlotClick?.(idx)}
                />
              ) : <div className="slot slot-spacer" />
            )}
            {labels && idx >= 0 && <div className="plabel">{labels[idx]}</div>}
          </div>
        ))}
      </div>
    </div>
  )
}

function Slot({ value, rest, state, locked, onDrop, onClick }) {
  const [over, setOver] = useState(false)
  const cls = ['slot']
  if (value != null) cls.push('filled')
  if (locked) cls.push('locked')
  if (state) cls.push('slot-' + state)
  if (over) cls.push('over')
  return (
    <button
      className={cls.join(' ')}
      onClick={locked ? undefined : onClick}
      onDragOver={e => { if (!locked) { e.preventDefault(); setOver(true) } }}
      onDragLeave={() => setOver(false)}
      onDrop={e => {
        e.preventDefault(); setOver(false)
        if (locked) return
        const v = Number(e.dataTransfer.getData('text/plain'))
        if (!Number.isNaN(v)) onDrop(v)
      }}
      aria-label={value != null ? modernName(value) : 'empty slot'}
    >
      {value != null ? <ModernValue ticks={value} rest={rest} /> : <span className="slot-empty">+</span>}
    </button>
  )
}

export function Palette({ values, selected, onSelect, disabled }) {
  return (
    <div className="palette">
      {values.map(v => (
        <button
          key={v}
          className={`chip${selected === v ? ' on' : ''}`}
          draggable={!disabled}
          disabled={disabled}
          onDragStart={e => { e.dataTransfer.setData('text/plain', String(v)); e.dataTransfer.effectAllowed = 'copy' }}
          onClick={() => onSelect(selected === v ? null : v)}
          title={modernName(v)}
        >
          <ModernValue ticks={v} />
        </button>
      ))}
    </div>
  )
}

// ─── Page shell for each game ────────────────────────────────────────────────
export function Shell({ title, accent, guide, children, onTitle }) {
  return (
    <div className="page" style={{ '--accent': accent }}>
      <header className="topbar">
        <Link to="/" className="crumb">Plica</Link>
        <span className="crumb-sep">/</span>
        <button className="crumb crumb-title" onClick={onTitle}>{rich(title)}</button>
        <div className="topbar-right">
          {guide && <Link to={guide} className="guide-link">Guide</Link>}
          <EraToggle compact />
        </div>
      </header>
      <main className="page-main">{children}</main>
    </div>
  )
}

export function ModeCards({ modes, onPick }) {
  return (
    <div className="modes">
      {modes.map(m => (
        <button key={m.id} className="mode" onClick={() => onPick(m.id)}>
          <span className="mode-level">{m.level}</span>
          <span className="mode-name">{rich(m.label)}</span>
          <span className="mode-desc">{rich(m.desc)}</span>
        </button>
      ))}
    </div>
  )
}

// ─── Question runner: multiple choice and transcription ──────────────────────
// A question is either
//   { kind: 'mc', tag, prompt, figure, options: [{ label, correct }], explanation }
//   { kind: 'transcribe', tag, prompt, tokens, prefix, answer: [ticks], palette, why, bars, explanation }
export function Pct({ p, big }) {
  return <span className={big ? 'pct pct-big' : 'pct'} style={{ '--pc': pctColor(p) }}>{pctText(p)}</span>
}

export function Runner({ total = 10, make, onExit, endNote }) {
  const [qs, setQs] = useState(() => [make(0)])
  const [i, setI] = useState(0)
  const [results, setResults] = useState([])
  const [done, setDone] = useState(false)
  const q = qs[i]

  // a result is a score from 0 to 1 (multiple choice: 0 or 1)
  const record = useCallback(ok => setResults(r => { const n = [...r]; n[i] = typeof ok === 'number' ? ok : ok ? 1 : 0; return n }), [i])
  const next = useCallback(() => {
    if (i + 1 >= total) { setDone(true); return }
    setQs(a => (a[i + 1] ? a : [...a, make(i + 1)]))
    setI(i + 1)
  }, [i, total, make])
  const restart = () => { setQs([make(0)]); setI(0); setResults([]); setDone(false) }

  const answered = results.filter(r => r != null)
  const avg = answered.length ? answered.reduce((a, b) => a + b, 0) / answered.length : 0
  const full = results.filter(r => r === 1).length
  if (done) {
    const final = results.reduce((a, b) => a + (b || 0), 0) / total
    return (
      <div className="card summary">
        <div className="summary-score"><Pct p={final} big /></div>
        <p className="summary-count">{full} of {total} fully correct</p>
        <p className="summary-sub">{endNote ? endNote(final) : ''}</p>
        <div className="row">
          <button className="btn" onClick={restart}>Again</button>
          <button className="btn btn-ghost" onClick={onExit}>Other modes</button>
        </div>
      </div>
    )
  }
  return (
    <>
      <div className="pips">
        {Array.from({ length: total }, (_, k) => (
          <span key={k} className={`pip${results[k] != null ? ' scored' : k === i ? ' cur' : ''}`} style={results[k] != null ? { background: pctColor(results[k]) } : undefined} title={results[k] != null ? pctText(results[k]) : undefined} />
        ))}
        <span className="pips-score">{answered.length ? <>{full} correct · <Pct p={avg} /></> : '0 correct'}</span>
      </div>
      {q.kind === 'mc'
        ? <MCQuestion key={i} q={q} onAnswer={record} onNext={next} last={i + 1 >= total} />
        : q.kind === 'custom'
          ? <q.Component key={i} q={q} onAnswer={record} onNext={next} last={i + 1 >= total} />
          : <TranscribeQuestion key={i} q={q} onAnswer={record} onNext={next} last={i + 1 >= total} />}
    </>
  )
}

function useEnterToContinue(active, onNext) {
  useEffect(() => {
    if (!active) return
    let armed = false
    const up = e => { if (e.key === 'Enter') armed = true }
    const down = e => { if (e.key === 'Enter' && armed) onNext() }
    window.addEventListener('keyup', up); window.addEventListener('keydown', down)
    return () => { window.removeEventListener('keyup', up); window.removeEventListener('keydown', down) }
  }, [active, onNext])
}

function MCQuestion({ q, onAnswer, onNext, last }) {
  const [chosen, setChosen] = useState(null)
  const answered = chosen != null
  useEnterToContinue(answered, onNext)
  const choose = k => {
    if (answered) return
    setChosen(k)
    onAnswer(!!q.options[k].correct)
  }
  useEffect(() => {
    if (answered) return
    const key = e => {
      const n = Number(e.key)
      if (n >= 1 && n <= q.options.length) choose(n - 1)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <div className="card">
      {q.tag && <div className="qtag">{q.tag}</div>}
      <div className="prompt">{richNode(q.prompt)}</div>
      {q.figure && <div className="figure">{q.figure}</div>}
      <div className={`options${q.options.length > 4 ? ' options-many' : ''}`}>
        {q.options.map((o, k) => {
          let cls = 'opt'
          if (answered) {
            if (o.correct) cls += ' opt-right'
            else if (k === chosen) cls += ' opt-wrong'
            else cls += ' opt-dim'
          }
          return (
            <button key={k} className={cls} onClick={() => choose(k)} disabled={answered}>
              <span className="opt-key">{k + 1}</span>
              <span className="opt-label">{richNode(o.label)}</span>
            </button>
          )
        })}
      </div>
      {answered && (
        <div className="after">
          <div className={`verdict ${q.options[chosen].correct ? 'v-ok' : 'v-no'}`}>
            {q.options[chosen].correct ? 'Correct.' : 'Not quite.'}
          </div>
          {q.explanation && <div className="explain">{richNode(q.explanation)}</div>}
          <button className="btn" onClick={onNext}>{last ? 'Finish' : 'Next'}</button>
        </div>
      )}
    </div>
  )
}

export function TranscribeQuestion({ q, onAnswer, onNext, last }) {
  const isLocked = k => !!(q.tokens[k].rest || q.locked?.has(k))
  const [vals, setVals] = useState(() => q.tokens.map((t, k) => (isLocked(k) ? q.answer[k] : null)))
  const [sel, setSel] = useState(null)
  const [checked, setChecked] = useState(false)
  useEnterToContinue(checked, onNext)

  const firstEmpty = vals.findIndex((v, k) => v == null && !isLocked(k))
  const place = (k, v) => { if (checked) return; setVals(a => { const b = [...a]; b[k] = v; return b }) }
  const onSlotClick = k => {
    if (checked) return
    if (sel != null) place(k, sel)
    else if (vals[k] != null) place(k, null)
  }
  const onChip = v => { if (!checked) setSel(v) }
  const complete = vals.every(v => v != null)
  const right = vals.map((v, k) => v === q.answer[k])
  const scored = q.tokens.map((_, k) => !isLocked(k))
  const nScored = scored.filter(Boolean).length
  const nRight = right.filter((r, k) => r && scored[k]).length
  const frac = nScored ? nRight / nScored : 1
  const check = () => {
    setChecked(true)
    onAnswer(frac)
  }
  useEffect(() => {
    if (checked) return
    const key = e => {
      if (e.key === 'Backspace') {
        const last = [...vals.keys()].reverse().find(k => vals[k] != null && !isLocked(k))
        if (last != null) place(last, null)
      } else if (e.key === 'Enter' && complete) check()
      else {
        const d = Number(e.key)
        if (d >= 1 && d <= q.palette.length && firstEmpty >= 0) place(firstEmpty, q.palette[d - 1])
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  return (
    <div className="card">
      {q.tag && <div className="qtag">{q.tag}</div>}
      <div className="prompt">{richNode(q.prompt)}</div>
      {q.image}
      <div className="figure">
        <Passage
          tokens={q.tokens}
          prefix={q.prefix}
          slots={vals}
          slotState={checked ? right.map(r => (r ? 'right' : 'wrong')) : null}
          onDropValue={place}
          onSlotClick={onSlotClick}
          bars={checked ? q.bars : null}
          inserts={q.inserts}
          era={q.era}
          lines={q.lines}
          rawLigs={q.rawLigs}
          locked={q.tokens.map((_, k) => isLocked(k))}
        />
      </div>
      {!checked && (
        <>
          <Palette values={q.palette} selected={sel} onSelect={onChip} />
          <div className="hint-line">
            Drag a value onto each note, or pick a value and then click the slots. Keys 1–{q.palette.length} fill the next slot; Backspace undoes.
          </div>
          <div className="row">
            <button className="btn" disabled={!complete} onClick={check}>Check</button>
            <button className="btn btn-ghost" onClick={() => setVals(q.tokens.map((t, k) => (isLocked(k) ? q.answer[k] : null)))}>Clear</button>
          </div>
        </>
      )}
      {checked && (
        <div className="after">
          <div className={`verdict ${frac === 1 ? 'v-ok' : 'v-no'}`}>
            <Pct p={frac} /> {frac === 1 ? 'All correct.' : `${nRight} of ${nScored} notes right; ${nScored - nRight} need another look.`}
          </div>
          <ol className="why">
            {q.tokens.map((t, k) => (right[k] && /^(regular value|rest: fixed value)$/.test(q.why[k])) ? null : (
              <li key={k} className={right[k] ? '' : 'why-wrong'}>
                <span className="why-note">{q.names[k]}</span>
                <span className="why-val"><ModernValue ticks={q.answer[k]} rest={t.rest} /></span>
                <span className="why-text">{rich(q.why[k])}</span>
              </li>
            ))}
          </ol>
          {q.explanation && <div className="explain">{richNode(q.explanation)}</div>}
          <button className="btn" onClick={onNext}>{last ? 'Finish' : 'Next'}</button>
        </div>
      )}
    </div>
  )
}

export function Callout({ children, kind = 'note' }) {
  return <div className={`callout callout-${kind}`}>{richNode(children)}</div>
}

export { Fragment }
