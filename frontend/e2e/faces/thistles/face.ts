import type { Face } from '../../../src/faces/index'
import { face as hedges } from '../hedges/face'

/** Its own parts never arrive. */
export const face: Face = { ...hedges, name: 'Thistles', order: 99, book: { signs: /\bthistles\b/ }, signature: () => Promise.reject(new Error('Nobody wrote it')) }
