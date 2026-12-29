import { isLoadingSpare, wasSpare } from '@/ui/spareFiles'

const RELOADED_AT = 'reloaded-for-new-version'
const ONCE_A_MINUTE = 60_000

/** After a new version is installed, an open tab asks for files that are gone. Loading the page again gets the new ones. */
export const reloadForNewVersions = (reload = () => window.location.reload()) => {
  const reloadOnce = () => {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < ONCE_A_MINUTE) return false
    sessionStorage.setItem(RELOADED_AT, String(Date.now()))
    reload()
    return true
  }
  const onMissing = (event: VitePreloadErrorEvent) => {
    if (isLoadingSpare()) {
      /* The event does not say who asked, but the same error reaches them right after it. */
      setTimeout(() => {
        if (!wasSpare(event.payload)) reloadOnce()
      })
    } else if (reloadOnce()) event.preventDefault()
  }
  window.addEventListener('vite:preloadError', onMissing)
  return () => window.removeEventListener('vite:preloadError', onMissing)
}
