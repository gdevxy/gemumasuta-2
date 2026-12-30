import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useEffectEvent } from 'react'
import { Outlet, useLocation, useMatches, useNavigate } from 'react-router'
import { forgetWhoWasHere } from '@/api/identity'
import { keys } from '@/api/keys'
import { useSavers } from '@/editing'
import { useToast } from '@/ui'
import { titleOf } from './addresses'
import { forgetInThisBrowser, forgetInThisTab, watchOtherTabs } from './thisBrowser'

/** The route around every page that is about somebody's own things. */
export const NEEDS_ACCOUNT = 'needs-account'

/** Answers whether there was a page to leave, because some can be read by anybody. */
export function useLeavePage() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const needsAccount = useMatches().some(({ id }) => id === NEEDS_ACCOUNT)
  return async (state?: { signedOutBeforeDeleting: true }) => {
    forgetWhoWasHere(client)
    if (needsAccount) {
      await navigate('/sign-in', { replace: true, flushSync: true, state })
      window.scrollTo(0, 0)
    }
    return needsAccount
  }
}

/** The page goes first, so that nothing on it writes again, or remembers itself as the way back. */
export function useGoodbye() {
  const savers = useSavers()
  const leavePage = useLeavePage()
  return async () => {
    await leavePage()
    savers.forget()
    void forgetInThisBrowser()
  }
}

/** Follows when somebody signs out in another tab. Whoever may have signed in there since is asked for again. */
export function EveryPage() {
  const client = useQueryClient()
  const savers = useSavers()
  const leavePage = useLeavePage()
  const toast = useToast()
  const title = titleOf(useLocation().pathname)
  const follow = useEffectEvent(async () => {
    if (!client.getQueryData(keys.me)) return forgetInThisTab()
    const left = await leavePage()
    savers.forget()
    forgetInThisTab()
    await client.refetchQueries({ queryKey: keys.me })
    if (left && client.getQueryData(keys.me) === null) toast('You are signed out')
  })
  useEffect(() => watchOtherTabs(() => void follow()), [])
  useEffect(() => { document.title = title }, [title])
  return <Outlet />
}
