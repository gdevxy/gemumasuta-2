import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { LibraryPage } from '@/features/library'
import { SignInPage } from '@/features/signin'
import { EveryPage, NEEDS_ACCOUNT } from './goodbye'
import { OpenStory, OpenToAll, SignedIn, StoryShell } from './Shell'
import { BrokenPage, Loading } from './states'

const script = () => import('@/features/script')
const scene = () => import('@/features/scene')
const people = () => import('@/features/people')

const storyRoutes: RouteObject[] = [
  { path: '/campaigns/:campaignId', Component: OpenStory },
  { path: '/sessions/:sessionId', lazy: async () => ({ Component: (await script()).ScriptPage }) },
  { path: '/sessions/:sessionId/scenes/:sceneId', lazy: async () => ({ Component: (await scene()).ScenePage }) },
  { path: '/sessions/:sessionId/play', lazy: async () => ({ Component: (await import('@/features/play')).PlayPage }) },
  {
    path: '/sessions/:sessionId/fight/:battleId',
    lazy: async () => ({ Component: (await import('@/features/battle')).FightPage }),
  },
  {
    path: '/sessions/:sessionId/afterwards',
    lazy: async () => ({ Component: (await import('@/features/afterwards')).AfterwardsPage }),
  },
  { path: '/campaigns/:campaignId/people', lazy: async () => ({ Component: (await people()).PeoplePage }) },
  { path: '/campaigns/:campaignId/people/:personId', lazy: async () => ({ Component: (await people()).PersonPage }) },
]

export const routes: RouteObject[] = [
  {
    ErrorBoundary: BrokenPage,
    HydrateFallback: Loading,
    Component: EveryPage,
    children: [
      { path: '/sign-in', Component: SignInPage },
      {
        Component: OpenToAll,
        children: [
          { path: '/privacy', lazy: async () => ({ Component: (await import('@/features/legal/PrivacyPage')).PrivacyPage }) },
          { path: '/terms', lazy: async () => ({ Component: (await import('@/features/legal/TermsPage')).TermsPage }) },
        ],
      },
      { path: '/table/:code', lazy: async () => ({ Component: (await import('@/features/table')).TablePage }) },
      {
        id: NEEDS_ACCOUNT,
        Component: SignedIn,
        children: [
          { path: '/', Component: LibraryPage },
          { path: '/ai', lazy: async () => ({ Component: (await import('@/features/ai')).MyAiPage }) },
          { path: '/connect', lazy: async () => ({ Component: (await import('@/features/connect')).Connect }) },
          { path: '/credits', lazy: async () => ({ Component: (await import('@/features/credits')).CreditsPage }) },
          { path: '/profile', lazy: async () => ({ Component: (await import('@/features/profile')).ProfilePage }) },
          { path: '/books', lazy: async () => ({ Component: (await import('@/features/books/shelf')).MyBooksPage }) },
          { path: '/books/:bookId', lazy: async () => ({ Component: (await import('@/features/books/reader/BookPage')).BookPage }) },
          { path: '/new', lazy: async () => ({ Component: (await import('@/features/newstory')).NewStoryPage }) },
          { path: '/suggestions/:suggestionId', lazy: async () => ({ Component: (await import('@/features/suggestion')).SuggestionPage }) },
          { Component: StoryShell, children: storyRoutes },
        ],
      },
      { path: '*', element: <Navigate to="/" replace /> },
    ],
  },
]

export const createAppRouter = () => createBrowserRouter(routes)
