import { type Face, faceOf } from '../../../src/faces/index'

/** Replaces everything a face may replace. */
export const face: Face = {
  ...faceOf(),
  name: 'Hedge Duels', order: 98, badlyHurt: 'wilting', vignettes: [], book: { signs: /\bhedge duels\b/ },
  hours: ['EVENING'],
  turnHelp: 'Whoever holds the shears goes first.',
  signature: () => import('./signature'),
}
