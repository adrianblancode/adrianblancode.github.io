import { readFile, writeFile } from 'node:fs/promises'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { build } from 'vite'

// Use the same asset hashing and base URL as the browser build. Only the
// rendered HTML goes into the directory published to GitHub Pages.
await build({
  build: {
    ssr: 'src/App.tsx',
    outDir: 'node_modules/.vite/prerender',
    copyPublicDir: false,
    rollupOptions: { output: { entryFileNames: 'app.mjs' } },
  },
})
const { default: App } = await import('../node_modules/.vite/prerender/app.mjs')
const path = 'build/index.html'
const html = await readFile(path, 'utf8')
const root = '<div id="root"></div>'
if (!html.includes(root)) throw new Error('Missing React root in built HTML')
const markup = renderToString(createElement(App))

// Fail the Pages build if essential content starts depending on JavaScript.
const plainText = html => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
if (!plainText(markup).includes('Adrian Blanco') || !markup.includes('Adrian_Blanco_CV.pdf')) {
  throw new Error('Missing static introduction or CV link')
}
const projects = [...markup.matchAll(/<article\b[^>]* id="([^"]+)"[^>]*>(.*?)<\/article>/gs)]
if (!projects.length) throw new Error('Missing static work section')
for (const [, id, project] of projects) {
  const heading = project.match(/<h3\b.*?<\/h3>/s)
  const description = project.match(/<p>.*?<\/p>/s)
  if (!plainText(heading?.[0] ?? '') || !plainText(description?.[0] ?? '')) {
    throw new Error(`Missing static heading or description for ${id}`)
  }
}

await writeFile(path, html.replace(root, () => `<div id="root">${markup}</div>`))
