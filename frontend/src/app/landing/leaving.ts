import { useEffect } from 'react'

/** Long enough for the next part of the page to say that it is still loading. */
const LAST_CALL = 40
const LONGEST_WAIT_FOR_LETTERS = 160
const FLIGHT = 380
const FADE = 160

let holding = 0
let leaving = false

const pause = (duration: number) => new Promise((resolve) => setTimeout(resolve, duration))
const landing = () => document.getElementById('landing')
const smooth = 'cubic-bezier(.45, 0, .15, 1)'

/** Where the mark has its place on the page that is ready now. */
const placeOnThePage = () => [...document.querySelectorAll<SVGElement>('[data-landing-place]')].find((mark) => mark.getClientRects().length > 0)

const fade = (element: Element | null | undefined, to: number, timing: KeyframeAnimationOptions) =>
  element?.animate({ opacity: to }, { fill: 'forwards', easing: 'ease', ...timing }).finished

/** What is still being drawn is finished on the way. */
const hurry = (screen: Element) =>
  screen.getAnimations({ subtree: true }).forEach((animation) => {
    if (animation.effect?.getComputedTiming().iterations === 1) animation.updatePlaybackRate(5)
  })

/** Lands in the colours of the page, which can be a light one. */
const wearTheFaceOf = (place: SVGElement, mark: SVGElement | null) => {
  if (!mark) return
  mark.style.color = getComputedStyle(place).color
  const [fire, dragon] = [mark.querySelector('path'), place.querySelector('path')]
  if (fire && dragon) fire.style.fill = getComputedStyle(dragon).fill
}

const flyTo = async (screen: Element, place: SVGElement) => {
  const mark = screen.querySelector('.mark')
  if (!mark) return
  const [from, to] = [mark.getBoundingClientRect(), place.getBoundingClientRect()]
  place.style.visibility = 'hidden'
  fade(mark.querySelector('.embers'), 0, { duration: FADE })
  if (place.dataset.landingPlace === 'small') {
    const small = mark.querySelector<SVGElement>('.small')
    wearTheFaceOf(place, small)
    fade(small, 1, { duration: FLIGHT * 0.4, delay: FLIGHT * 0.35 })
    fade(mark.querySelector('.full'), 0, { duration: FLIGHT * 0.4, delay: FLIGHT * 0.45 })
  }
  await mark.animate(
    { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})` },
    { duration: FLIGHT, easing: smooth, fill: 'forwards' },
  ).finished
}

const dissolve = (screen: Element) =>
  screen.querySelector('.mark')?.animate({ opacity: 0, transform: 'scale(1.04)' }, { duration: FLIGHT * 0.8, easing: 'ease-in', fill: 'forwards' }).finished

const goGracefully = async (screen: HTMLElement, place?: SVGElement) => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await fade(screen, 0, { duration: FADE })
  } else {
    hurry(screen)
    screen.querySelectorAll('.glow, .name, .loading').forEach((part) => void fade(part, 0, { duration: FADE }))
    void fade(screen.querySelector('.ground'), 0, { duration: FLIGHT * 0.9 })
    await (place ? flyTo(screen, place) : dissolve(screen))
  }
}

async function leave() {
  const screen = landing()
  if (!screen || leaving || holding > 0) return
  leaving = true
  await Promise.race([document.fonts?.ready, pause(LONGEST_WAIT_FOR_LETTERS)])
  screen.style.pointerEvents = 'none'
  const place = placeOnThePage()
  try {
    await goGracefully(screen, place)
  } catch {
    // Whatever went wrong on the way, the page underneath is ready.
  } finally {
    if (place) place.style.visibility = ''
    screen.remove()
  }
}

const release = () => void setTimeout(() => void leave(), LAST_CALL)

const hold = () => {
  holding += 1
  return () => {
    holding -= 1
    release()
  }
}

/** Keeps the landing screen while what the page is about has not arrived. Does nothing once it has left. */
export const useLandingHold = (waiting = true) => {
  useEffect(() => (waiting ? hold() : undefined), [waiting])
}

/** Belongs after everything else, so that whatever is loading has spoken up. */
export function Landing() {
  useEffect(release, [])
  return null
}
