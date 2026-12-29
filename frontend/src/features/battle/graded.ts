import type { Battle, Blow, Combatant, DamageTrack, Grades } from '@/api/contract'

/** Which kind of damage a blow does, or a healing takes away. What somebody spends is of the lighter kind, and counts in full. */
export type Harm = 'LIGHTER' | 'GRAVER' | 'SPENT'

export interface GradedTrack extends DamageTrack { grades: Grades }
export const isGraded = (track: DamageTrack): track is GradedTrack => Boolean(track.grades)

/** `marked` counts both kinds, `grave` only the graver one. */
export interface Marks { boxes: number; marked: number; grave: number }

export const marksOn = ({ key, levels, outAt }: DamageTrack, { damage, grave }: Pick<Combatant, 'damage' | 'grave'>): Marks =>
  ({ boxes: levels.length || outAt, marked: damage[key] ?? 0, grave: grave?.[key] ?? 0 })

/** Every point marks an empty box. Without one it turns a lighter box into a graver one, whatever its own kind is. */
export const struck = ({ boxes, marked, grave }: Marks, points: number, graver: boolean): Marks => {
  const fresh = Math.min(points, boxes - marked)
  return { boxes, marked: marked + fresh, grave: Math.min(boxes, grave + (graver ? fresh : 0) + points - fresh) }
}

export const healed = ({ boxes, marked, grave }: Marks, points: number, graver: boolean): Marks => {
  const emptied = Math.min(points, graver ? grave : marked - grave)
  return { boxes, marked: marked - emptied, grave: graver ? grave - emptied : grave }
}

/** The server has the last word. This is the same rule, so that nobody has to wait for it. */
const afterBlow = ({ grades }: DamageTrack, before: Marks, amount: number, harm: Harm): Marks => {
  const graver = harm === 'GRAVER'
  if (amount < 0) return healed(before, -amount, graver)
  return struck(before, harm === 'LIGHTER' && grades?.lighterHalved ? Math.ceil(amount / 2) : amount, graver)
}

const trackOf = ({ profile }: Combatant, key: string) => profile?.tracks.find((track) => track.key === key)

export const hurtingGraded = (key: string, blows: Blow[], harm: Harm) => (battle: Battle): Battle => ({
  ...battle,
  combatants: battle.combatants.map((one) => blows.filter(({ combatantId }) => combatantId === one.id).reduce((combatant, { amount }) => {
    const track = trackOf(combatant, key)
    if (!track) return combatant
    const { marked, grave } = afterBlow(track, marksOn(track, combatant), amount, harm)
    return { ...combatant, damage: { ...combatant.damage, [key]: marked }, grave: { ...combatant.grave, [key]: grave } }
  }, one)),
})

export interface Effect { heals: boolean; marks: number; turns: number; empties: number; people: number; out: boolean; nobody: boolean; squad: boolean }

/** Everybody is counted by their own track, because one has more boxes than another. */
export const effectOf = (key: string, blows: Blow[], harm: Harm, { combatants }: Battle): Effect => {
  const felt = blows.filter(({ amount }) => amount !== 0)
  const changes = felt.flatMap(({ combatantId, amount }) => {
    const one = combatants.find(({ id }) => id === combatantId)
    const track = one && trackOf(one, key)
    if (!track) return []
    const before = marksOn(track, one)
    return [{ one, track, before, after: afterBlow(track, before, amount, harm) }]
  })
  const sum = (count: (change: (typeof changes)[number]) => number) => changes.reduce((total, change) => total + Math.max(0, count(change)), 0)
  const marks = sum(({ before, after }) => after.marked - before.marked)
  const [only] = changes
  return {
    heals: felt.some(({ amount }) => amount < 0),
    marks,
    turns: sum(({ before, after }) => after.grave - before.grave - (harm === 'GRAVER' ? Math.max(0, after.marked - before.marked) : 0)),
    empties: sum(({ before, after }) => before.marked - after.marked),
    people: changes.length,
    out: changes.length === 1 && only !== undefined && only.track.decides !== false && !only.one.out && only.after.grave >= only.track.outAt,
    nobody: felt.length === 0,
    squad: changes.some(({ one }) => one.profile?.squad),
  }
}

const changesNothing = ({ marks, turns, empties }: Effect) => marks + turns + empties === 0

/** Only the server knows who in a squad takes what is left of a blow, so a full member can still be hit. */
export const isPointless = (effect: Effect) => effect.nobody || (changesNothing(effect) && !effect.squad)

const boxes = (count: number) => `${count} ${count === 1 ? 'box' : 'boxes'}`

export const inWords = (effect: Effect) => {
  const { heals, marks, turns, empties, people, out, nobody, squad } = effect
  if (nobody) return ''
  if (changesNothing(effect)) return heals ? 'nothing to heal' : squad ? 'their own boxes are full' : 'nothing left to mark'
  const deed = empties > 0 ? `empties ${boxes(empties)}`
    : marks > 0 && turns > 0 ? `marks ${boxes(marks)} and turns ${turns}`
      : marks > 0 ? `marks ${boxes(marks)}` : `turns ${boxes(turns)}`
  return `${deed}${people > 1 ? `, on ${people} people` : ''}${out ? ', and they are out' : ''}`
}
