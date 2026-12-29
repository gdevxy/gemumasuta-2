import { isLoadingSpare } from '@/ui/spareFiles'

const RELOADED_AT = 'reloaded-for-new-version'
const ONCE_A_MINUTE = 60_000

/** After a new version is installed, an open tab asks for files that are gone. Loading the page again gets the new ones. */
export const reloadForNewVersions = (reload = () => window.location.reload()) =>
  window.addEventListener('vite:preloadError', (event) => {
    if (isLoadingSpare()) return
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) ?? 0) < ONCE_A_MINUTE) return
    sessionStorage.setItem(RELOADED_AT, String(Date.now()))
    event.preventDefault()
    reload()
  })
