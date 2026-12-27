import { createReadStream, readdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, extname, join } from 'node:path'
import type { Plugin } from 'vite'

const home = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'))
const { version } = JSON.parse(readFileSync(join(home, 'package.json'), 'utf8')) as { version: string }

/** The version is part of the address, because everything under /assets is kept for a year. */
const ADDRESS = `/assets/pdf-${version}/`
const FOLDERS = ['cmaps', 'standard_fonts', 'iccs', 'wasm']
const FORMS_ONLY = /quickjs/i

const files = () => FOLDERS.flatMap((folder) => readdirSync(join(home, folder)).filter((name) => !FORMS_ONLY.test(name)).map((name) => `${folder}/${name}`))

const TYPES: Record<string, string> = { '.wasm': 'application/wasm', '.js': 'text/javascript' }

/** What the pages of a book may need besides the program itself: letters that are not in the file, and decoders for old pictures. */
export const pdfFiles = (): Plugin => ({
  name: 'pdf-files',
  configureServer({ middlewares }) {
    middlewares.use((request, response, next) => {
      const name = request.url?.startsWith(ADDRESS) && request.url.slice(ADDRESS.length)
      if (!name || !files().includes(name)) return next()
      response.setHeader('Content-Type', TYPES[extname(name)] ?? 'application/octet-stream')
      createReadStream(join(home, name)).pipe(response)
    })
  },
  generateBundle() {
    for (const name of files()) this.emitFile({ type: 'asset', fileName: `${ADDRESS.slice(1)}${name}`, source: readFileSync(join(home, name)) })
  },
})
