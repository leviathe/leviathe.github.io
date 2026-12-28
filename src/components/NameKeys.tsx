import { useEffect, useRef, useState } from 'react'
import type { Content } from '../data/content'

// One key per letter, tuned to A minor pentatonic so any order sounds fine.
const words = [
  { word: 'PAUL', first: 0 },
  { word: 'PAZART', first: 4 },
]
const notes = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99]

function sound(ctx: AudioContext, frequency: number) {
  void ctx.resume()
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const filter = ctx.createBiquadFilter()
  const gain = ctx.createGain()
  osc.type = 'sawtooth'
  osc.frequency.value = frequency
  filter.type = 'lowpass'
  filter.Q.value = 6
  filter.frequency.setValueAtTime(2400, now)
  filter.frequency.exponentialRampToValueAtTime(300, now + 0.35)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5)
  osc.connect(filter).connect(gain).connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 0.55)
}

export default function NameKeys({ c }: { c: Content }) {
  const audio = useRef<AudioContext | null>(null)
  const [lit, setLit] = useState<number | null>(null)

  useEffect(() => {
    if (lit === null) return
    const id = setTimeout(() => setLit(null), 180)
    return () => clearTimeout(id)
  }, [lit])

  useEffect(() => () => {
    void audio.current?.close()
    audio.current = null
  }, [])

  function press(key: number) {
    audio.current ??= new AudioContext()
    sound(audio.current, notes[key])
    setLit(key)
  }

  return (
    <div className="name" role="group" aria-label={c.hero.nameLabel}>
      {words.map(({ word, first }) => (
        <div className="keys" key={word}>
          {[...word].map((char, i) => {
            const key = first + i
            return (
              <button
                key={key}
                type="button"
                className={lit === key ? 'key lit' : 'key'}
                aria-label={`${char}, ${c.hero.note} ${key + 1}`}
                onClick={() => press(key)}
              >
                {char}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
