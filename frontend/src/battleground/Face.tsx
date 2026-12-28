import type { Id } from '@/api/contract'
import { classes, Portrait } from '@/ui'

interface Props {
  name: string
  portraitId: Id | null
  player: boolean
  /** Fights for the players, whether or not they are one. */
  friend: boolean
  out?: boolean
  className?: string
}

/** Somebody in a fight, in the shape and with the rim of their token: players are round, everybody else has corners. */
export const Face = ({ name, portraitId, player, friend, out = false, className = 'size-10' }: Props) => (
  <span aria-hidden="true" data-side={friend ? 'player' : 'foe'} data-out={out} className={classes('map-face', player ? 'rounded-full' : 'map-face-corners', className)}>
    <Portrait person={{ name, portraitId }} className={classes('size-full', player ? 'rounded-full!' : 'map-face-corners rounded-none!')} />
  </span>
)
