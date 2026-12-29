import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { type Plugin, runnerImport } from 'vite'
import { DEFAULT_GAME } from './src/faces/default.ts'

const page = fileURLToPath(new URL('./src/app/landing/page.tsx', import.meta.url))
const styles = [`./src/faces/${DEFAULT_GAME}/mark.css`, './src/ui/mark.css', './src/app/landing/landing.css'].map((sheet) => fileURLToPath(new URL(sheet, import.meta.url)))
const STYLESHEET = /\s*<link rel="stylesheet"[^>]*>/g
const APPLICATION = '<!-- application -->'

/** Writes the landing screen into index.html. */
export const landing = (): Plugin[] => [
  {
    name: 'landing',
    transformIndexHtml: {
      order: 'pre',
      handler: async (html) => {
        const { landingPage, landingWatch } = (await runnerImport<typeof import('./src/app/landing/page.tsx')>(page, { configFile: false, logLevel: 'error' })).module
        return {
          html: html.replace('<!-- landing -->', () => `${landingPage}\n${APPLICATION}`),
          tags: [
            { tag: 'script', children: landingWatch, injectTo: 'head' },
            { tag: 'style', children: styles.map((sheet) => readFileSync(sheet, 'utf8')).join(''), injectTo: 'head' },
          ],
        }
      },
    },
  },
  {
    name: 'landing-before-stylesheets',
    transformIndexHtml: {
      order: 'post',
      /** A stylesheet in the head would keep the screen blank until it has arrived. */
      handler: (html) => {
        const sheets = html.match(STYLESHEET) ?? []
        return html.replace(STYLESHEET, '').replace(APPLICATION, () => sheets.join('').trim())
      },
    },
  },
]
