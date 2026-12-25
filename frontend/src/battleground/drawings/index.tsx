import type { ReactNode } from 'react'
import type { Thing } from '@/api/contract'
import { Bed, Counter, Desk, Sofa, Table } from './furniture'
import { Machine, Servers, Tank } from './machines'
import { Barrier, Bushes, Pillar, Rubble, Trees } from './outside'
import type { Shape } from './parts'
import { Barrels, Container, Crates, Shelf } from './storage'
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
}

export const lookOf = (thing: Thing | null): Look | undefined => (thing ? LOOKS[thing] : undefined)
