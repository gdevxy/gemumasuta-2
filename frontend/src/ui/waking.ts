import { useEffect, useRef, useState } from 'react'

/** How long one round takes, in milliseconds: the first one ignites, the others only let light run. */
export interface RoundLengths { first: number; again: number }
export type Sleeper = ReturnType<typeof sleeperFor>

const SHORTEST_SLEEP = 18_000
const LONGEST_SLEEP = 42_000

const mayMove = () => !document.getElementById('landing') && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** Plays whole rounds only, so that nothing is ever cut off. `show` is told the number of the round, and 0 for rest. */
export const sleeperFor = (show: (round: number) => void, { first, again }: RoundLengths) => {
  let round = 0
  let keptAwake = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const next = () => {
    round = round === 0 || keptAwake ? round + 1 : 0
    show(round)
    if (round > 0) timer = setTimeout(next, round === 1 ? first : again)
  }
  const wake = () => {
    if (round === 0 && mayMove()) next()
  }
  return {
    wake,
    keepAwake: (keep: boolean) => {
      keptAwake = keep
      if (keep) wake()
    },
    stop: () => clearTimeout(timer),
  }
}

interface OnThePage { wake: () => void; inView: () => boolean }

const marks = new Set<OnThePage>()
let alarm: ReturnType<typeof setTimeout> | undefined

const setAlarm = () => {
  clearTimeout(alarm)
  if (marks.size === 0 || document.hidden) return
  alarm = setTimeout(() => {
    [...marks].find((mark) => mark.inView())?.wake()
    setAlarm()
  }, SHORTEST_SLEEP + Math.random() * (LONGEST_SLEEP - SHORTEST_SLEEP))
}

/** One alarm for all marks of the page, which only runs while somebody can see it. Answers how to take the mark out again. */
export const wakeNowAndThen = (mark: OnThePage) => {
  marks.add(mark)
  if (marks.size === 1) {
    document.addEventListener('visibilitychange', setAlarm)
    setAlarm()
  }
  return () => {
    marks.delete(mark)
    if (marks.size > 0) return
    document.removeEventListener('visibilitychange', setAlarm)
    setAlarm()
  }
}

const isInView = (element: Element) => {
  const { width, top, bottom } = element.getBoundingClientRect()
  return width > 0 && bottom > 0 && top < window.innerHeight
}

/** Wakes a mark when the link or area around it is pointed at or reached by keyboard and, unless it is `calm`, now and then by itself. */
export const useWaking = (lengths: RoundLengths, calm: boolean) => {
  const ref = useRef<SVGSVGElement>(null)
  const [round, setRound] = useState(0)

  useEffect(() => {
    const mark = ref.current
    if (!mark) return
    const sleeper = sleeperFor(setRound, lengths)
    const area = mark.closest('a, [data-wakes-mark]') ?? mark
    const listening = new AbortController()
    const { signal } = listening
    area.addEventListener('pointerenter', () => sleeper.keepAwake(isInView(mark)), { signal })
    area.addEventListener('pointerleave', () => sleeper.keepAwake(false), { signal })
    area.addEventListener('focusin', () => { if (isInView(mark) && area.matches(':focus-visible')) sleeper.wake() }, { signal })
    const forget = calm ? undefined : wakeNowAndThen({ wake: sleeper.wake, inView: () => isInView(mark) })
    return () => {
      listening.abort()
      forget?.()
      sleeper.stop()
      setRound(0)
    }
  }, [lengths, calm])

  return { ref, round }
}
