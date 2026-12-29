import type { ReactNode } from 'react'
import type { Battle, Blow } from '@/api/contract'
import { Button, type ButtonLook, classes } from '@/ui'
import { changesNothing, effectOf, type GradedTrack, type Harm, inWords } from './graded'

interface Props {
  track: GradedTrack
  battle: Battle
  blows: Blow[]
  harm: Harm
  look?: ButtonLook
  /** Also sent with Enter from the field for the amount. */
  usual?: boolean
  className?: string
  onStrike: (blows: Blow[], harm: Harm) => void
  children: ReactNode
}

/** Says what it will do to the boxes before it is pressed. It stays reachable when that is nothing, so that the keyboard does not lose its place. */
export const BlowButton = ({ track, battle, blows, harm, look = 'plain', usual = false, className, onStrike, children }: Props) => {
  const effect = effectOf(track, blows, harm, battle)
  const idle = changesNothing(effect)
  const strike = () => {
    if (!idle) onStrike(blows, harm)
  }
  return (
    <Button type={usual ? 'submit' : 'button'} look={idle ? 'plain' : look} aria-disabled={idle || undefined} className={classes('min-h-15 flex-col gap-0.5! px-2! py-1.5!', className)}
      onClick={(event) => {
        event.preventDefault()
        strike()
      }}>
      <span>{children}</span>{' '}
      <span className={classes('min-h-[1.25em] text-[14px] text-balance font-semibold', idle && 'text-mute')}>{inWords(effect)}</span>
    </Button>
  )
}
