import '@fontsource-variable/space-grotesk'
import { load } from './storage'

// The page is written in English and works without this script.
if ((load('lang') ?? navigator.language).startsWith('fr')) {
  document.documentElement.lang = 'fr'
  document.title = 'Page introuvable, Paul Pazart'
  document.querySelector('#line')!.textContent = 'Cette page n’existe pas. Les robots ont cherché.'
  const home = document.querySelector<HTMLAnchorElement>('#home')!
  home.textContent = 'Retour aux robots'
  home.href = '/fr/'
}
