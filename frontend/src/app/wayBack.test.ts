import { goBackAfterSignIn, rememberWayBack } from './wayBack'

const addressAfter = (from: string, landing = '/') => {
  rememberWayBack(from)
  window.history.replaceState(null, '', landing)
  goBackAfterSignIn()
  return window.location.pathname + window.location.search
}

afterEach(() => {
  sessionStorage.clear()
  window.history.replaceState(null, '', '/')
})

test('signing in elsewhere leads back to the page that was asked for, once', () => {
  expect(addressAfter('/connect?client_id=a&state=b')).toBe('/connect?client_id=a&state=b')
  window.history.replaceState(null, '', '/')
  goBackAfterSignIn()
  expect(window.location.pathname).toBe('/')
})

test('the way back waits until signing in worked', () => {
  expect(addressAfter('/suggestions/mira', '/sign-in?failed')).toBe('/sign-in?failed')
  window.history.replaceState(null, '', '/')
  goBackAfterSignIn()
  expect(window.location.pathname).toBe('/suggestions/mira')
})

test.each(['https://evil.example/', '//evil.example/', '/\\evil.example', 'javascript:alert(1)', 'suggestions/mira', '/.//evil.example', 'http://['])('%s is no way back', (address) => {
  expect(addressAfter(address)).toBe('/')
})
