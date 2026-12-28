import Projects from './components/Projects'
import { Contact, Education, Experience, Hackathons, Skills } from './components/Sections'
import { content, links } from './data/content'

/** The page for readers and robots without JavaScript: all the text, no simulator. */
export default function Plain() {
  const c = content.en
  return (
    <>
      <main>
        <section className="hero wrap">
          <h1 className="plain-name">Paul <span>Pazart</span></h1>
          <p className="pitch">{c.hero.pitch}</p>
          <p className="detail">{c.hero.detail}</p>
          <p className="actions">
            <a className="button" href={links.linkedin}>{c.hero.linkedin}</a>
            <a href={links.github}>GitHub</a>
          </p>
          <p className="detail">Four robots live here too. They only move with JavaScript.</p>
        </section>
        <Projects c={c} paused />
        <Hackathons c={c} />
        <Experience c={c} />
        <Skills c={c} />
        <Education c={c} />
      </main>
      <Contact c={c} paused />
    </>
  )
}
