import Screen from './Screen'
import { figures } from '../ascii'
import { repos, type Content } from '../data/content'

export default function Projects({ c, paused }: { c: Content; paused: boolean }) {
  const { heading, items, code, view, unpublished } = c.projects
  return (
    <section className="section wrap" id="projects">
      <h2>{heading}</h2>
      <div className="projects">
        {items.map(({ id, title, line, description, specs }) => (
          <article className="project" id={id} key={id}>
            <div className="tile"><Screen draw={figures[id]} paused={paused} /></div>
            <h3>{title}</h3>
            <p className="line">{line}</p>
            <p>{description}</p>
            <dl className="specs">
              {specs.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
              <div>
                <dt>{code}</dt>
                <dd>{repos[id] ? <a href={repos[id]} aria-label={`${view}: ${title}`}>{view}</a> : unpublished}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
    </section>
  )
}
