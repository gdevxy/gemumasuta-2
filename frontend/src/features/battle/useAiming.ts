import { useState } from 'react'
import type { AreaKind, Battle, Id } from '@/api/contract'
import type { Spot } from '@/battleground'
import { type Aim, aimAgain, aimAt, nudge, isStillThere, resize, startAim } from './aiming'

export const useAiming = (battle: Battle) => {
  const [held, setAim] = useState<Aim | null>(null)
  const change = (next: (aim: Aim) => Aim) => setAim((current) => current && next(current))
  const aim = held && isStillThere(held, battle) ? held : null
  return {
    aim,
    start: (kind: AreaKind, from: Id | null) => setAim(startAim(kind, battle, from)),
    open: (areaId: Id) => {
      const area = battle.areas.find(({ id }) => id === areaId)
      if (area) setAim(aimAgain(area))
    },
    stop: () => setAim(null),
    /** Puts this one away, but not another that was begun in the meantime. */
    finish: (done: Aim) => setAim((current) => (current?.id === done.id && current.shape === done.shape ? null : current)),
    /** Follows the pointer until it is put down, and afterwards only while it is dragged. */
    follow: (drawn: Spot, pressed: boolean) => change((current) => (current.settled && !pressed ? current : aimAt(current, drawn, battle))),
    putDown: (drawn: Spot) => change((current) => ({ ...aimAt(current, drawn, battle), settled: true })),
    nudge: (step: Spot) => change((current) => ({ ...nudge(current, step, battle), settled: true })),
    resize: (size: number) => change((current) => resize(current, size)),
    widen: (width: number) => change((current) => ({ ...current, width })),
    rename: (name: string) => change((current) => ({ ...current, name })),
    sendFrom: (from: Id | null) => change((current) => ({ ...current, from })),
  }
}

export type Aiming = ReturnType<typeof useAiming>
