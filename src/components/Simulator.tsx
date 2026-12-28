import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { Controls, Engine, View } from '../sim/engine'
import type { Metric, SceneId } from '../sim/types'
import type { Content, Lang } from '../data/content'

type Axis = 'turn' | 'drive' | 'lift'
type Move = [axis: Axis, direction: 1 | -1]

const views: View[] = ['model', 'ascii', 'lidar']
const scenes: SceneId[] = ['arm', 'sub', 'rover', 'home']
/** Only these scenes can move up and down. */
const lifts: SceneId[] = ['arm', 'sub']

// Physical key positions, so WASD is ZQSD on a French keyboard.
const keys: Record<string, Move> = {
  ArrowLeft: ['turn', -1], KeyA: ['turn', -1],
  ArrowRight: ['turn', 1], KeyD: ['turn', 1],
  ArrowUp: ['drive', 1], KeyW: ['drive', 1],
  ArrowDown: ['drive', -1], KeyS: ['drive', -1],
  KeyR: ['lift', 1], KeyF: ['lift', -1],
}

interface Props { c: Content; lang: Lang; paused: boolean; onPause: (paused: boolean) => void }

export default function Simulator({ c, lang, paused, onPause }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const ascii = useRef<HTMLCanvasElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const engine = useRef<Engine | null>(null)
  const controls = useRef<Controls>({ auto: true, paused, view: 'model', input: { turn: 0, drive: 0, lift: 0, act: false } })
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [scene, setScene] = useState<SceneId>('arm')
  const [auto, setAuto] = useState(true)
  const [view, setView] = useState<View>('model')
  const [metrics, setMetrics] = useState<Metric[]>([])
  const s = c.sim

  // The 3D engine loads after the page, so the text never waits for it.
  useEffect(() => {
    let gone = false
    import('../sim/engine')
      .then(({ Engine }) => {
        if (gone || !canvas.current || !ascii.current) return
        engine.current = new Engine(canvas.current, ascii.current, controls.current, setMetrics)
        setStatus('ready')
      })
      .catch(() => { if (!gone) setStatus('failed') })
    return () => {
      gone = true
      engine.current?.dispose()
      engine.current = null
    }
  }, [])

  useEffect(() => { if (status === 'ready') engine.current?.load(scene) }, [status, scene])
  useEffect(() => { Object.assign(controls.current, { auto, paused, view }) }, [auto, paused, view])

  function stop() { Object.assign(controls.current.input, { turn: 0, drive: 0, lift: 0 }) }
  function takeControl() {
    setAuto(false)
    if (paused) onPause(false)
  }
  function move([axis, direction]: Move) {
    controls.current.input[axis] = direction
    takeControl()
  }
  function release([axis, direction]: Move) {
    if (controls.current.input[axis] === direction) controls.current.input[axis] = 0
  }
  function act() {
    controls.current.input.act = true
    takeControl()
  }
  function choose(id: SceneId) {
    stop()
    setAuto(true)
    setScene(id)
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Space') { if (!e.repeat) act() }
    else if (keys[e.code]) move(keys[e.code])
    else return
    e.preventDefault()
  }

  /** A button that acts for as long as it is held, by touch, mouse or keyboard. */
  const hold = (className: string, label: string, icon: string, to: Move) => (
    <button
      type="button"
      className={`pad ${className}`}
      aria-label={label}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(to) }}
      onPointerUp={() => release(to)}
      onPointerCancel={() => release(to)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); move(to) } }}
      onKeyUp={() => release(to)}
      onBlur={() => release(to)}
    >
      <span aria-hidden="true">{icon}</span>
    </button>
  )

  const show = ({ value, unit = '', of }: Metric) => {
    if (typeof value === 'string') return s.words[value]
    const digits = unit.trim().startsWith('m') ? 1 : 0
    const number = value.toLocaleString(lang, { minimumFractionDigits: digits, maximumFractionDigits: digits })
    return `${number}${of ? ` / ${of}` : ''}${unit}`
  }

  return (
    <div className="sim">
      <div className="scenes" role="group" aria-label={s.choose}>
        {scenes.map((id) => (
          <button key={id} type="button" className="pad" aria-pressed={scene === id} onClick={() => choose(id)}>
            {s.scenes[id].name}
          </button>
        ))}
      </div>

      <div
        ref={stage}
        className={`stage ${view}`}
        tabIndex={0}
        role="application"
        aria-label={`${s.scenes[scene].name}. ${s.keysLabel}`}
        onKeyDown={onKeyDown}
        onKeyUp={(e) => { if (keys[e.code]) release(keys[e.code]) }}
        onBlur={stop}
      >
        <canvas ref={canvas} aria-hidden="true" />
        <canvas ref={ascii} className="terminal" aria-hidden="true" />
        {status !== 'ready' && <p className="stage-note">{status === 'failed' ? s.failed : s.loading}</p>}
      </div>

      <div className="views" role="group" aria-label={s.vision}>
        <span>{s.vision}</span>
        {views.map((id) => (
          <button key={id} type="button" className="pad" aria-pressed={view === id} onClick={() => setView(id)}>{s.views[id]}</button>
        ))}
      </div>

      <div className="readout">
        <p className="about">{s.scenes[scene].line}</p>
        <dl className="metrics">
          {metrics.map((m) => (
            <div key={m.id}><dt>{s.metrics[m.id]}</dt><dd>{show(m)}</dd></div>
          ))}
        </dl>
      </div>

      <div className="deck">
        <div className="switches">
          <button
            type="button" className="pad" aria-pressed={auto}
            onClick={() => {
              stop()
              setAuto(!auto)
              if (auto) stage.current?.focus({ preventScroll: true })
            }}
          >
            {s.autopilot}
          </button>
          <button type="button" className="pad" aria-pressed={paused} onClick={() => onPause(!paused)}>{s.freeze}</button>
        </div>
        <div className="drive" role="group" aria-label={s.driveLabel}>
          {hold('up', s.moves[scene === 'arm' ? 'extend' : 'forward'], '▲', ['drive', 1])}
          {hold('left', s.moves.left, '◀', ['turn', -1])}
          {hold('down', s.moves[scene === 'arm' ? 'retract' : 'back'], '▼', ['drive', -1])}
          {hold('right', s.moves.right, '▶', ['turn', 1])}
          {lifts.includes(scene) && hold('rise', s.moves.rise, '+', ['lift', 1])}
          {lifts.includes(scene) && hold('lower', s.moves.lower, '−', ['lift', -1])}
          <button type="button" className="pad act" onClick={act}>{s.scenes[scene].action}</button>
        </div>
        <p className="hint">{s.hint}{lifts.includes(scene) && ` ${s.hintLift}`}</p>
      </div>
    </div>
  )
}
