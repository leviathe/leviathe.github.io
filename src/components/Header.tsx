import { useEffect, useState } from 'react'
import { paths, type Content, type Lang } from '../data/content'
import { forget, load, save } from '../storage'

const device = matchMedia('(prefers-color-scheme: dark)')

function paint(dark: boolean) {
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  // Colours the browser bar on phones.
  document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')!.content = dark ? '#000000' : '#dcdedc'
}

interface Props { c: Content; lang: Lang; onLang: (lang: Lang) => void }

export default function Header({ c, lang, onLang }: Props) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')

  useEffect(() => {
    function follow() {
      if (load('theme')) return
      paint(device.matches)
      setDark(device.matches)
    }
    device.addEventListener('change', follow)
    return () => device.removeEventListener('change', follow)
  }, [])

  // Only a choice that differs from the device is kept: switching back follows it again.
  function toggle() {
    const next = !dark
    if (next === device.matches) forget('theme')
    else save('theme', next ? 'dark' : 'light')
    paint(next)
    setDark(next)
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
          <a
            className="lang" href={paths[other]} lang={other} hrefLang={other}
            onClick={(e) => {
              // A new tab or window opens the other address as usual.
              if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
              e.preventDefault()
              onLang(other)
            }}
          >
            {other === 'fr' ? 'Français' : 'English'}
          </a>
          <button type="button" className="power" role="switch" aria-checked={dark} aria-label={c.darkLabel} onClick={toggle}>
            <span className="power-track" aria-hidden="true"><span className="power-thumb" /></span>
            <span aria-hidden="true">{c.dark}</span>
          </button>
        </div>
      </div>
    </header>
  )
}
