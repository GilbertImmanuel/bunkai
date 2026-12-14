import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const outDir = path.resolve('dist-preview')
await mkdir(outDir, { recursive: true })

// Cloudflare Pages serves the project root. Keep preview.html as the authored
// entry and expose the same document as index.html for `/`.
await copyFile(path.join(outDir, 'preview.html'), path.join(outDir, 'index.html'))

const headers = `/*
  Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`

await writeFile(path.join(outDir, '_headers'), headers, 'utf8')
console.log('Wrote dist-preview/_headers')
