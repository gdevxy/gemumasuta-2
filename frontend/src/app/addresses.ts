/** No imports here: the Worker in edge/ and the build read this file too. */

export const SITE = 'https://www.gemumasuta.com'
export const NAME = 'Gemumasuta'

export interface PublicPage { title: string; description: string }

/** What anybody may find with a search engine. */
export const PUBLIC_PAGES: Record<string, PublicPage> = {
  '/': {
    title: `${NAME} - tell your story without getting stuck`,
    description: 'For game masters who play in person. Write your story, know it by heart, and have an answer ready when your players do something else entirely.',
  },
  '/privacy': {
    title: `Privacy - ${NAME}`,
    description: 'What Gemumasuta keeps about you and your stories, who can see it, and how to delete it.',
  },
  '/terms': {
    title: `Terms - ${NAME}`,
    description: 'What you can expect from Gemumasuta, and what is expected of you when you use it.',
  },
}

export const PAGES = [
  ...Object.keys(PUBLIC_PAGES),
  '/sign-in',
  '/table/:code',
  '/ai',
  '/connect',
  '/credits',
  '/profile',
  '/books',
  '/books/:bookId',
  '/new',
  '/suggestions/:suggestionId',
  '/campaigns/:campaignId',
  '/campaigns/:campaignId/people',
  '/campaigns/:campaignId/people/:personId',
  '/sessions/:sessionId',
  '/sessions/:sessionId/scenes/:sceneId',
  '/sessions/:sessionId/play',
  '/sessions/:sessionId/fight/:battleId',
  '/sessions/:sessionId/afterwards',
]

const SHAPES = PAGES.map((page) => new RegExp(`^${page.replace(/\/$/, '').replace(/:\w+/g, '[^/]+')}/?$`))

export const isPage = (pathname: string) => SHAPES.some((shape) => shape.test(pathname))

export const titleOf = (pathname: string) => PUBLIC_PAGES[pathname]?.title ?? NAME
