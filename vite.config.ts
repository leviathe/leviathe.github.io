import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig, runnerImport, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

const SITE = 'https://leviathe.github.io'

type Lang = 'en' | 'fr'
interface Texts {
  paths: Record<Lang, string>
  content: Record<Lang, { title: string; meta: { description: string; share: string; image: string; imageAlt: string } }>
}

async function head(lang: Lang) {
  const { module: { content, paths } } = await runnerImport<Texts>('./src/data/content.ts')
  const { title, meta } = content[lang]
  const og = (property: string, value: string) => createElement('meta', { key: property, property: `og:${property}`, content: value })
  const alternate = (hrefLang: string, path: string) =>
    createElement('link', { key: hrefLang, rel: 'alternate', hrefLang, href: SITE + path })
  return renderToStaticMarkup([
    createElement('title', { key: 'title' }, title),
    createElement('meta', { key: 'description', name: 'description', content: meta.description }),
    createElement('link', { key: 'canonical', rel: 'canonical', href: SITE + paths[lang] }),
    alternate('en', paths.en), alternate('fr', paths.fr), alternate('x-default', paths.en),
    og('title', title), og('description', meta.share), og('type', 'website'), og('url', SITE + paths[lang]),
    og('locale', lang === 'fr' ? 'fr_FR' : 'en_GB'),
    og('image', SITE + meta.image), og('image:width', '1200'), og('image:height', '630'), og('image:alt', meta.imageAlt),
    createElement('meta', { key: 'card', name: 'twitter:card', content: 'summary_large_image' }),
  ])
}

async function plain(lang: Lang) {
  const { module } = await runnerImport<{ default: ComponentType<{ lang: Lang }> }>('./src/Plain.tsx')
  return renderToStaticMarkup(createElement(module.default, { lang }))
}

/** Writes the head and the text for visitors without JavaScript, as /index.html and /fr/index.html. */
function languages(): Plugin {
  async function write(html: string, lang: Lang) {
    const [top, body] = await Promise.all([head(lang), plain(lang)])
    return html
      .replace('<html lang="en">', `<html lang="${lang}">`)
      .replace('<!--head-->', () => top)
      .replace('<!--plain-->', () => body)
  }
  return {
    name: 'languages',
    enforce: 'post',
    transformIndexHtml: {
      order: 'post',
      handler: (html, { server, originalUrl }) => server ? write(html, originalUrl?.startsWith('/fr') ? 'fr' : 'en') : html,
    },
    async generateBundle(_, bundle) {
      const page = bundle['index.html']
      if (page?.type !== 'asset') throw new Error('index.html is missing from the build')
      const html = page.source.toString()
      if (!html.includes('<!--head-->') || !html.includes('<!--plain-->')) throw new Error('index.html lost its <!--head--> or <!--plain--> mark')
      page.source = await write(html, 'en')
      this.emitFile({ type: 'asset', fileName: 'fr/index.html', source: await write(html, 'fr') })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), languages()],
  build: { rolldownOptions: { input: ['index.html', '404.html'] } },
})
