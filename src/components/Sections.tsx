import Screen from './Screen'
import { eyes } from '../ascii'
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

export function Contact({ c, paused }: { c: Content; paused: boolean }) {
  return (
    <footer className="contact" id="contact">
      <div className="wrap contact-inner">
        <div>
          <h2>{c.contact.heading}</h2>
          <p className="contact-links">
            <a href={links.linkedin}>{c.contact.linkedin}</a>
            <a href={links.github}>{c.contact.github}</a>
          </p>
        </div>
        <Screen draw={eyes} paused={paused} />
      </div>
    </footer>
  )
}
