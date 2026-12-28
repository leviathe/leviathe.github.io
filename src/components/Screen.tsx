import { useEffect, useRef, useState } from 'react'
import { COLS, type Draw } from '../ascii'

interface Props {
  draw: Draw
  paused: boolean
  /** 1 is normal speed. */
  speed?: number
}

const FPS = 18
/** A frame that shows each animation well when nothing may move. */
const STILL = 5.9

/** Plays an ASCII animation. It only runs while it is on screen. */
export default function Screen({ draw, paused, speed = 1 }: Props) {
  const pre = useRef<HTMLPreElement>(null)
  const time = useRef(STILL)
  // Part of the page itself, for readers without JavaScript.
  const [still] = useState(() => draw(STILL))

  useEffect(() => {
    const el = pre.current
    if (!el) return
    el.textContent = draw(time.current)
    if (paused) return

    let frame = 0
    let last = 0
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (now - last < 1000 / FPS) return
      // Capped, so coming back to the tab does not jump ahead.
      time.current += (Math.min(now - last, 100) / 1000) * speed
      last = now
      el.textContent = draw(time.current)
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting) frame = requestAnimationFrame(tick)
    })
    observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [draw, paused, speed])

  return (
    <div className="screen" style={{ '--cols': COLS } as React.CSSProperties}>
      <pre ref={pre} aria-hidden="true">{still}</pre>
    </div>
  )
}
