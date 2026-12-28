import type { GameKey, Mood } from '@/api/contract'
import { addressOf, atmosphereOf, pictureOf } from './atmosphere/pictures'
import { classes } from './classes'
import { pick } from './hash'
import { initials } from './initials'

interface Place { mood: Mood; name: string; letters: GameKey }

/** Every painted place somebody can put their name on, with the letters of the game it belongs to. */
export const VIGNETTES: readonly [Place, ...Place[]] = [
  { mood: 'TAVERN', name: 'The tavern', letters: 'fifth-edition' },
  { mood: 'VILLAGE', name: 'The village', letters: 'fifth-edition' },
  { mood: 'FOREST', name: 'The forest', letters: 'fifth-edition' },
  { mood: 'MOUNTAINS', name: 'The mountains', letters: 'draw-steel' },
  { mood: 'DUNGEON', name: 'The dungeon', letters: 'draw-steel' },
  { mood: 'HALL', name: 'The great hall', letters: 'draw-steel' },
  { mood: 'SKYLINE', name: 'The city', letters: 'shadowrun-6e' },
  { mood: 'STREET', name: 'The street', letters: 'shadowrun-6e' },
  { mood: 'INTERIOR', name: 'The bar', letters: 'shadowrun-6e' },
  { mood: 'INDUSTRIAL', name: 'The docks', letters: 'shadowrun-6e' },
  { mood: 'OPEN_ROAD', name: 'The open road', letters: 'shadowrun-6e' },
  { mood: 'CLINICAL', name: 'The clinic', letters: 'shadowrun-6e' },
]

export interface Bearer { name: string; vignette: Mood | null }

/** Whoever has not chosen gets one that stays the same for their name. */
export const vignetteOf = ({ name, vignette }: Bearer) => VIGNETTES.find(({ mood }) => mood === vignette) ?? pick(VIGNETTES, name)

const placeOf = (mood: Mood) => pictureOf(mood, atmosphereOf(mood, null))

export const VignetteArt = ({ of, small = false, className }: { of: Bearer; small?: boolean; className?: string }) => (
  <img src={addressOf(placeOf(vignetteOf(of).mood), small ? 'small' : 'full')} alt="" draggable={false} className={classes('absolute inset-0 size-full object-cover', className)} />
)

/** A game master's own medallion: a painted place in a ring of light, with their initials cut into it. */
export const Vignette = ({ of, className }: { of: Bearer; className?: string }) => (
  <span aria-hidden="true" data-game={vignetteOf(of).letters} className={classes('vignette @container-[size] relative block shrink-0 overflow-hidden rounded-full', className)}>
    <VignetteArt of={of} small className="scale-125" />
    <span className="vignette-light absolute inset-0" />
    <span data-letters={initials(of.name)} className="vignette-letters absolute inset-0 grid place-items-center font-display text-[46cqw]/[1]! tracking-[.01em]" />
  </span>
)
