import { catalogueOf, FACES as real } from '../../src/faces/index'
import { face as hedges } from './hedges/face'
import { face as thistles } from './thistles/face'

/** Stands in for `@/faces` in a build that only the tests of faces use: the real ones, and two nobody will ever play. */
export * from '../../src/faces/index'
export const { FACES, GAMES, hasFace, faceOf } = catalogueOf([...real, { ...hedges, key: 'hedges' }, { ...thistles, key: 'thistles' }])
