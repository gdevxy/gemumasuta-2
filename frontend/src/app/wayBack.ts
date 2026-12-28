const KEY = 'way-back'

/** Signing in elsewhere always leads back to the page with all stories, so the page that was asked for waits in the tab. */
export function rememberWayBack(address: string) {
  try {
    sessionStorage.setItem(KEY, address)
  } catch {
    return
  }
}

const taken = () => {
  try {
    const address = sessionStorage.getItem(KEY)
    sessionStorage.removeItem(KEY)
    return address
  } catch {
    return null
  }
}

/** Runs before the router reads the address. */
export function goBackAfterSignIn() {
  if (window.location.pathname !== '/') return
  const address = taken()
  if (!address?.startsWith('/') || !URL.canParse(address, window.location.origin)) return
  const { origin, pathname, href } = new URL(address, window.location.origin)
  if (origin === window.location.origin && !pathname.startsWith('//')) window.history.replaceState(null, '', href)
}
