import { useEffect, useState } from 'react'
import Header from './components/Header'
import NameKeys from './components/NameKeys'
import Simulator from './components/Simulator'
import Projects from './components/Projects'
import { Contact, Education, Experience, Hackathons, Skills } from './components/Sections'
import { content, links, paths, type Lang } from './data/content'
import { load, save } from './storage'

/** /fr/ is always French. The root follows the last choice, then the browser. */
function firstLang(): Lang {
  if (location.pathname.startsWith('/fr')) return 'fr'
  const saved = load('lang')
  if (saved === 'en' || saved === 'fr') return saved
  return navigator.language.startsWith('fr') ? 'fr' : 'en'
}

export default function App() {
  const [lang, setLang] = useState(firstLang)
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  const c = content[lang]

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = c.title
    history.replaceState(null, '', paths[lang] + location.search + location.hash)
    document.querySelector<HTMLLinkElement>('link[rel=canonical]')!.href = paths[lang]
  }, [lang, c])

  // The browser looks for the section in the address before React has drawn it, so ask again.
  // The font changes the height of the page: wait for it, but not for long, and not if the visitor moved.
  // On a reload or a step back, the browser restores the scroll position by itself.
  useEffect(() => {
    const [visit] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[]
    if (!location.hash || visit?.type !== 'navigate') return
    const font = document.fonts.load("1em 'Space Grotesk Variable'").catch(() => [])
    const limit = new Promise((done) => setTimeout(done, 1500))
    let left = false
    Promise.race([font, limit]).then(() => requestAnimationFrame(() => {
      if (!left && scrollY === 0) location.replace(location.hash)
    }))
    return () => { left = true }
  }, [])

  function changeLang(next: Lang) {
    save('lang', next)
    setLang(next)
  }

  return (
    <>
      <a className="skip" href="#projects">{c.skip}</a>
      <Header c={c} lang={lang} onLang={changeLang} />
      <main>
        <section className="hero wrap" id="top">
          <h1 className="sr-only">Paul Pazart</h1>
          <NameKeys c={c} />
          <div className="intro">
            <div>
              <p className="pitch">{c.hero.pitch}</p>
              <p className="detail">{c.hero.detail}</p>
            </div>
            <p className="actions">
              <a className="button" href={links.linkedin}>{c.hero.linkedin}</a>
              <a className="button second" href={c.cv.file} download rel="nofollow">{c.cv.label}</a>
              <a href="#projects">{c.hero.projects}</a>
              <a href={links.github}>GitHub</a>
            </p>
          </div>
          <Simulator c={c} lang={lang} paused={paused} onPause={setPaused} />
        </section>
        <Projects c={c} paused={paused} />
        <Hackathons c={c} />
        <Experience c={c} />
        <Skills c={c} />
        <Education c={c} />
      </main>
      <Contact c={c} paused={paused} />
    </>
  )
}
