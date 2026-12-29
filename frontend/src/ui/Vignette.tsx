import type { GameKey, Mood } from '@/api/contract'
import { faceOf, FACES } from '@/faces'
import { addressOf, atmosphereOf, pictureOf } from './atmosphere/pictures'
import { classes } from './classes'
import { pick } from './hash'
import { initials } from './initials'

interface Place { mood: Mood; name: string }

/** Painted places that suit everybody. */
const EVERYWHERE: readonly [Place, ...Place[]] = [
  { mood: 'TAVERN', name: 'The tavern' },
  { mood: 'VILLAGE', name: 'The village' },
  { mood: 'FOREST', name: 'The forest' },
  { mood: 'MOUNTAINS', name: 'The mountains' },
  { mood: 'DUNGEON', name: 'The dungeon' },
  { mood: 'HALL', name: 'The great hall' },
  { mood: 'SKYLINE', name: 'The city' },
  { mood: 'STREET', name: 'The street' },
  { mood: 'INTERIOR', name: 'The bar' },
  { mood: 'INDUSTRIAL', name: 'The docks' },
  { mood: 'OPEN_ROAD', name: 'The open road' },
  { mood: 'CLINICAL', name: 'The clinic' },
]

/** Painted places that only show themselves to somebody whose games have them. */
const SOMEWHERE: readonly Place[] = [
  { mood: 'SALON', name: 'The gallery' },
  { mood: 'CRYPT', name: 'The cellar' },
  { mood: 'CLUB', name: 'The night club' },
  { mood: 'CEMETERY', name: 'The cemetery' },
  { mood: 'FLAT', name: 'The flat' },
]

/** What somebody can put their name on, given the places in their games. */
export const vignettesFor = (moods: readonly Mood[]) => [...EVERYWHERE, ...SOMEWHERE.filter(({ mood }) => moods.includes(mood))]

export interface Bearer { name: string; vignette: Mood | null }

/** Whoever has not chosen gets one that stays the same for their name. */
export const vignetteOf = ({ name, vignette }: Bearer) => [...EVERYWHERE, ...SOMEWHERE].find(({ mood }) => mood === vignette) ?? pick(EVERYWHERE, name)

/** The game whose letters stand there. */
const lettersOn = (mood: Mood): GameKey => (FACES.find(({ vignettes }) => vignettes.includes(mood)) ?? faceOf()).key

const placeOf = (mood: Mood) => pictureOf(mood, atmosphereOf(mood, null))

export const VignetteArt = ({ of, small = false, className }: { of: Bearer; small?: boolean; className?: string }) => (
  <img src={addressOf(placeOf(vignetteOf(of).mood), small ? 'small' : 'full')} alt="" draggable={false} className={classes('absolute inset-0 size-full object-cover', className)} />
)

/** A game master's own medallion: a painted place in a ring of light, with their initials cut into it. */
export const Vignette = ({ of, className }: { of: Bearer; className?: string }) => (
  <span aria-hidden="true" data-game={lettersOn(vignetteOf(of).mood)} className={classes('vignette @container-[size] relative block shrink-0 overflow-hidden rounded-full', className)}>
    <VignetteArt of={of} small className="scale-125" />
    <span className="vignette-light absolute inset-0" />
    <span data-letters={initials(of.name)} className="vignette-letters absolute inset-0 grid place-items-center font-display text-[46cqw]/[1]! tracking-[.01em]" />
  </span>
)
