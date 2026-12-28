import { createElement, type ComponentType } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig, runnerImport, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/** Writes the text of the site into index.html, for visitors without JavaScript. */
const plainPage: Plugin = {
  name: 'plain-page',
  apply: 'build',
  async transformIndexHtml(html) {
    const slot = /(<noscript>)<!--.*?-->(<\/noscript>)/
    if (!slot.test(html)) return html
    const { module } = await runnerImport<{ default: ComponentType }>('./src/Plain.tsx')
    const text = renderToStaticMarkup(createElement(module.default))
    return html.replace(slot, (_, open, close) => open + text + close)
  },
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), plainPage],
  build: { rolldownOptions: { input: ['index.html', '404.html'] } },
})
