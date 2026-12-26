import type { ReactNode } from 'react'
import type { Thing } from '@/api/contract'
import { Bed, Counter, Desk, Sofa, Table } from './furniture'
import { Machine, Servers, Tank } from './machines'
import { Barrier, Bushes, Pillar, Rubble, Trees } from './outside'
import type { Shape } from './parts'
import { Barrels, Container, Crates, Shelf } from './storage'
import { Altar, Anvil, Bench, Boat, Bookcase, Boulders, Cart, Chest, Coffin, Hay, Log, Pines, Sacks, Stalagmites, Statue, Stump, Tent, Throne, Well } from './oldworld'
import { Aircraft, Car, Truck, Van } from './vehicles'

export { Splinters } from './outside'
export type { Shape } from './parts'

/** `leaves` is what remains of it when it is destroyed. A `round` thing gets no box of light and shadow. */
interface Look { draw: (shape: Shape) => ReactNode; leaves: string; round?: boolean }

const LOOKS: Partial<Record<Thing, Look>> = {
  CRATE: { draw: Crates, leaves: 'wood' }, CONTAINER: { draw: Container, leaves: 'steel' }, BARREL: { draw: Barrels, leaves: 'steel', round: true },
  SHELF: { draw: Shelf, leaves: 'wood' }, DESK: { draw: Desk, leaves: 'wood', round: true }, TABLE: { draw: Table, leaves: 'wood', round: true },
  COUNTER: { draw: Counter, leaves: 'wood' }, SOFA: { draw: Sofa, leaves: 'cloth' }, BED: { draw: Bed, leaves: 'steel' },
  SERVER: { draw: Servers, leaves: 'dark' }, MACHINE: { draw: Machine, leaves: 'steel' }, TANK: { draw: Tank, leaves: 'steel', round: true },
  TREE: { draw: Trees, leaves: 'wood', round: true }, BUSH: { draw: Bushes, leaves: 'leaf-dark', round: true }, PILLAR: { draw: Pillar, leaves: 'stone' },
  BARRIER: { draw: Barrier, leaves: 'stone', round: true }, RUBBLE: { draw: Rubble, leaves: 'stone', round: true },
  CAR: { draw: Car, leaves: 'dark', round: true }, VAN: { draw: Van, leaves: 'dark', round: true }, TRUCK: { draw: Truck, leaves: 'dark', round: true },
  AIRCRAFT: { draw: Aircraft, leaves: 'dark', round: true },
  PINE: { draw: Pines, leaves: 'wood', round: true }, BOULDER: { draw: Boulders, leaves: 'stone', round: true }, STALAGMITE: { draw: Stalagmites, leaves: 'stone', round: true },
  STUMP: { draw: Stump, leaves: 'wood', round: true }, LOG: { draw: Log, leaves: 'wood', round: true }, TENT: { draw: Tent, leaves: 'cloth' }, WELL: { draw: Well, leaves: 'stone', round: true },
  HAY: { draw: Hay, leaves: 'hay' }, SACKS: { draw: Sacks, leaves: 'hay', round: true }, CHEST: { draw: Chest, leaves: 'wood', round: true }, BENCH: { draw: Bench, leaves: 'wood', round: true },
  BOOKCASE: { draw: Bookcase, leaves: 'wood', round: true }, STATUE: { draw: Statue, leaves: 'stone' }, ALTAR: { draw: Altar, leaves: 'stone' }, COFFIN: { draw: Coffin, leaves: 'stone', round: true },
  THRONE: { draw: Throne, leaves: 'wood' }, ANVIL: { draw: Anvil, leaves: 'dark', round: true }, CART: { draw: Cart, leaves: 'wood', round: true }, BOAT: { draw: Boat, leaves: 'wood', round: true },
}

export const lookOf = (thing: Thing | null): Look | undefined => (thing ? LOOKS[thing] : undefined)
