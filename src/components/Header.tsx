import { useState } from 'react'
import type { Content, Lang } from '../data/content'
import { save } from '../storage'

interface Props { c: Content; lang: Lang; onLang: (lang: Lang) => void }

export default function Header({ c, lang, onLang }: Props) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  function toggle() {
    const theme = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = theme
    save('theme', theme)
    setDark(!dark)
  }

  const other = lang === 'en' ? 'fr' : 'en'
  return (
    <header className="header">
      <div className="wrap header-inner">
        <a className="home" href="#top">Paul Pazart</a>
        <nav aria-label={c.sections}>
          {Object.entries(c.nav).map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}
        </nav>
        <div className="settings">
          <button type="button" className="lang" lang={other} onClick={() => onLang(other)}>
            {other === 'fr' ? 'Français' : 'English'}
          </button>
          <button type="button" className="power" role="switch" aria-checked={dark} aria-label={c.darkLabel} onClick={toggle}>
            <span className="power-track" aria-hidden="true"><span className="power-thumb" /></span>
            <span aria-hidden="true">{c.dark}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
