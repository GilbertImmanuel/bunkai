import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

const outDir = path.resolve('dist-preview')
await mkdir(outDir, { recursive: true })

// Inline the single preview stylesheet so the first paint does not wait on a
// render-blocking request. Both preview and app CSP already allow inline styles.
const previewPath = path.join(outDir, 'preview.html')
let html = await readFile(previewPath, 'utf8')
const stylesheetPattern = /<link\s+rel="stylesheet"[^>]*href="\/([^"]+\.css)"[^>]*>/g
const stylesheets = [...html.matchAll(stylesheetPattern)]

if (stylesheets.length === 0) {
  throw new Error('dist-preview/preview.html has no stylesheet to inline')
}

for (const match of stylesheets) {
  const css = await readFile(path.join(outDir, match[1]), 'utf8')
  const style = `<style>${css.replace(/<\/style/gi, '<\\/style')}</style>`
  html = html.replace(match[0], () => style)
  await unlink(path.join(outDir, match[1]))
}

if (/<link\b[^>]*\brel=["']stylesheet["']/i.test(html)) {
  throw new Error('dist-preview/preview.html still links a stylesheet after inlining')
}

const fontUrls = [
  ...new Set([...html.matchAll(/url\((\/[^)]+\.woff2)\)/g)].map((match) => match[1])),
]
const preloads = fontUrls
  .map((url) => {
    const media = /shippori/i.test(url)
      ? ' media="(min-width: 701px)"'
      : /vollkorn-600/i.test(url)
        ? ' media="(min-width: 601px)"'
        : ''
    return `<link rel="preload" as="font" type="font/woff2" href="${url}" crossorigin${media}>`
  })
  .join('\n    ')
html = html.replace('</head>', () => `${preloads ? `  ${preloads}\n  ` : ''}</head>`)

// Cloudflare serves the project root. Keep preview.html as the authored entry
// and expose the same document as index.html for `/`.
await writeFile(previewPath, html, 'utf8')
await writeFile(path.join(outDir, 'index.html'), html, 'utf8')

const headers = `/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`

await writeFile(path.join(outDir, '_headers'), headers, 'utf8')
console.log(`Inlined ${stylesheets.length} preview stylesheet and wrote dist-preview/_headers`)
