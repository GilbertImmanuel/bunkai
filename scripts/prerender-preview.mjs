import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const outDir = path.resolve('dist-preview')
const ssrDir = path.resolve('dist-preview-ssr')
const entryPath = path.join(ssrDir, 'preview-server.js')
const previewPath = path.join(outDir, 'preview.html')

const { body } = await import(pathToFileURL(entryPath).href)
const html = await readFile(previewPath, 'utf8')
const marker = '<div id="app"></div>'
const index = html.indexOf(marker)

if (index === -1 || html.indexOf(marker, index + 1) !== -1) {
  throw new Error('dist-preview/preview.html must contain exactly one app mount point')
}

const rendered = `${html.slice(0, index)}<div id="app">${body}</div>${html.slice(index + marker.length)}`
await writeFile(previewPath, rendered, 'utf8')
console.log('Prerendered preview run-01 into dist-preview/preview.html')
