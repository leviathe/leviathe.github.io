import Projects from './components/Projects'
import { Contact, Education, Experience, Hackathons, Skills } from './components/Sections'
import { content, links, paths, type Lang } from './data/content'

/** The page for readers and robots without JavaScript: all the text, no simulator. */
export default function Plain({ lang }: { lang: Lang }) {
  const c = content[lang]
  const other = lang === 'en' ? 'fr' : 'en'
  return (
    <>
      <main>
        <section className="hero wrap">
          <h1 className="plain-name">Paul <span>Pazart</span></h1>
          <p className="pitch">{c.hero.pitch}</p>
          <p className="detail">{c.hero.detail}</p>
          <p className="actions">
            <a className="button" href={links.linkedin}>{c.hero.linkedin}</a>
            <a className="button second" href={c.cv.file} download rel="nofollow">{c.cv.label}</a>
            <a href={links.github}>GitHub</a>
            <a href={paths[other]} lang={other} hrefLang={other}>{other === 'fr' ? 'Français' : 'English'}</a>
          </p>
          <p className="detail">{c.plain}</p>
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
