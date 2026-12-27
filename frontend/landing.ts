import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import { landingPage, landingWatch } from './src/app/landing/page.ts'

const styles = fileURLToPath(new URL('./src/app/landing/landing.css', import.meta.url))
const STYLESHEET = /\s*<link rel="stylesheet"[^>]*>/g
const APPLICATION = '<!-- application -->'

/** Writes the landing screen into index.html. */
export const landing = (): Plugin[] => [
  {
    name: 'landing',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => ({
        html: html.replace('<!-- landing -->', () => `${landingPage}\n${APPLICATION}`),
        tags: [
          { tag: 'script', children: landingWatch, injectTo: 'head' },
          { tag: 'style', children: readFileSync(styles, 'utf8'), injectTo: 'head' },
        ],
      }),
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
