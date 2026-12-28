import { useState, type PointerEvent } from 'react'
import Screen from './Screen'
import { COLS, ROWS, eyes, mood } from '../ascii'
import { links, proofs, type Content } from '../data/content'

export function Hackathons({ c }: { c: Content }) {
  return (
    <section className="section wrap" id="hackathons">
      <h2>{c.hackathons.heading}</h2>
      {c.hackathons.items.map((item) => (
        <article className="row" key={item.title}>
          <p className="quiet">{item.period}</p>
          <div>
            <h3>{item.title}</h3>
            <p>{item.description}</p>
          </div>
        </article>
      ))}
    </section>
  )
}

export function Experience({ c }: { c: Content }) {
  return (
    <section className="section wrap" id="experience">
      <h2>{c.experience.heading}</h2>
      {c.experience.items.map((job) => (
        <article className="row" id={job.id} key={job.id}>
          <p className="quiet">{job.period}</p>
          <div>
            <h3>{job.role}, {job.company}</h3>
            <p>{job.description}</p>
            <p className="tools">{job.tools}</p>
          </div>
        </article>
      ))}
    </section>
  )
}

export function Skills({ c }: { c: Content }) {
  const names = new Map<string, string>([
    ...c.projects.items.map(({ id, title }) => [id, title] as const),
    ...c.experience.items.map(({ id, company }) => [id, company] as const),
  ])
  return (
    <section className="section wrap" id="skills">
      <h2>{c.skills.heading}</h2>
      <dl className="skills">
        {c.skills.names.map((skill, i) => (
          <div key={skill}>
            <dt>{skill}</dt>
            <dd>{proofs[i].map((id) => <a key={id} href={`#${id}`}>{names.get(id)}</a>)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function Education({ c }: { c: Content }) {
  return (
    <section className="section wrap" id="education">
      <h2>{c.education.heading}</h2>
      {c.education.items.map((item) => (
        <article className="row" key={item.degree}>
          <p className="quiet">{item.period}</p>
          <div>
            <h3>{item.degree}</h3>
            <p>{item.school}</p>
          </div>
        </article>
      ))}
    </section>
  )
}

/** The eyes follow the pointer around the footer, and smile when it is on a link. */
function watch(e: PointerEvent<HTMLElement>) {
  const pre = e.currentTarget.querySelector('pre')
  if (!pre) return
  const text = document.createRange()
  text.selectNodeContents(pre)
  const { left, top, width, height } = text.getBoundingClientRect()
  mood.target = { x: ((e.clientX - left) / width) * COLS - 0.5, y: ((e.clientY - top) / height) * ROWS - 0.5 }
  mood.happy = !!(e.target as Element).closest('a')
}
function relax() {
  mood.target = null
  mood.happy = false
}

export function Contact({ c, paused }: { c: Content; paused: boolean }) {
  // Someone is here: the eyes react, even when animations are paused.
  const [visited, setVisited] = useState(false)
  return (
    <footer
      className="contact" id="contact"
      onPointerMove={(e) => { watch(e); setVisited(true) }}
      onPointerLeave={() => { relax(); setVisited(false) }}
      onFocus={(e) => { if (e.target.matches('a:focus-visible')) { mood.happy = true; setVisited(true) } }}
      onBlur={() => { relax(); setVisited(false) }}
    >
      <div className="wrap contact-inner">
        <div>
          <h2>{c.contact.heading}</h2>
          <p className="contact-links">
            <a href={links.linkedin}>{c.contact.linkedin}</a>
            <a href={links.github}>{c.contact.github}</a>
            <a href={c.cv.file} download rel="nofollow">{c.cv.label}</a>
          </p>
        </div>
        <Screen draw={eyes} paused={paused && !visited} />
      </div>
    </footer>
  )
}
