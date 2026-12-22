import { readdir, readFile, stat } from 'node:fs/promises'
import path from 'node:path'

const root = path.resolve('dist-preview')
const forbidden = [
  'api.openai.com',
  'api.anthropic.com',
  'openrouter.ai',
  'opencode.ai',
  'api.tatoeba.org',
  'x-opencode-session',
  'bunkai.ai',
  'serviceWorker.register',
  'virtual:pwa-register',
  'manifest.webmanifest',
]

async function walk(dir) {
  const entries = await readdir(dir)
  const files = []

  for (const entry of entries) {
    const file = path.join(dir, entry)
    const info = await stat(file)
    if (info.isDirectory()) files.push(...(await walk(file)))
    else files.push(file)
  }

  return files
}

try {
  await stat(root)
} catch {
  console.error('dist-preview is missing. Run `bun run build:preview` first.')
  process.exit(1)
}

const files = await walk(root)
const hits = []

for (const file of files) {
  const text = await readFile(file, 'utf8')
  for (const term of forbidden) {
    if (text.includes(term)) hits.push(`${path.relative(root, file)}: ${term}`)
  }
}

if (!files.some((file) => path.relative(root, file) === 'index.html')) {
  hits.push('index.html missing from the preview root')
}

const indexHtml = await readFile(path.join(root, 'index.html'), 'utf8')
const previewHtml = await readFile(path.join(root, 'preview.html'), 'utf8')
if (indexHtml !== previewHtml) hits.push('preview.html and index.html differ')
if (!/<style>[\s\S]*@font-face[\s\S]*<\/style>/.test(indexHtml)) {
  hits.push('index.html missing inlined stylesheet')
}
if (/<link\b[^>]*\brel=["']stylesheet["']/i.test(indexHtml)) {
  hits.push('index.html still links an external stylesheet')
}
if (!/<div id="app">\s*<!--/.test(indexHtml)) {
  hits.push('index.html missing prerendered app markup')
}

if (hits.length > 0) {
  console.error('Preview bundle assertion failed:')
  for (const hit of hits) console.error(`- ${hit}`)
  process.exit(1)
}

console.log(`Preview bundle clean: ${files.length} files, 0 forbidden hits.`)
