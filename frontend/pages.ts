import type { Plugin } from 'vite'
import { NAME, PUBLIC_PAGES, type PublicPage, SITE } from './src/app/addresses.ts'

const PLACE = '<!-- about this page -->'
const FRONT_DOOR = '/'

const escaped = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

const publicHead = (path: string, { title, description }: PublicPage) =>
  `<title>${escaped(title)}</title>
    <meta name="description" content="${escaped(description)}" />
    <link rel="canonical" href="${SITE}${path}" />`

const PRIVATE_HEAD = `<title>${NAME}</title>
    <meta name="robots" content="noindex" />`

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(PUBLIC_PAGES).map((path) => `  <url><loc>${SITE}${path}</loc></url>`).join('\n')}
</urlset>
`

/** Pages that are not to be found have to stay readable: only then is their "noindex" seen. */
const robots = `User-agent: *
Allow: /

Sitemap: ${SITE}/sitemap.xml
`

/** One file for each public page, and app.html, which the Worker in edge/ serves for all others. */
export const pages = (): Plugin => {
  const heads = Object.entries(PUBLIC_PAGES).map(([path, page]) => ({ path, head: publicHead(path, page) }))
  const frontDoor = heads.find(({ path }) => path === FRONT_DOOR)?.head
  if (!frontDoor) throw new Error('The front door has to be a public page')

  return {
    name: 'pages',
    enforce: 'post',
    transformIndexHtml: { order: 'pre', handler: (html) => html.replace(PLACE, () => frontDoor) },
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      const html = index?.type === 'asset' ? String(index.source) : ''
      if (!html.includes(frontDoor)) this.error('index.html does not say what it is about')
      const write = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source })
      for (const { path, head } of heads) {
        if (path !== FRONT_DOOR) write(`${path.slice(1)}.html`, html.replace(frontDoor, () => head))
      }
      write('app.html', html.replace(frontDoor, () => PRIVATE_HEAD))
      write('sitemap.xml', sitemap)
      write('robots.txt', robots)
    },
  }
}
