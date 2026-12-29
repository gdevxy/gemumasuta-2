import type { Combatant, DamageTrack } from '../api/contract'

type Box = 'empty' | 'lighter' | 'graver'
interface Marks { marked: number; grave: number }

/** One point after the other, as people do it on paper. It shares nothing with the app on purpose, so that both can be compared. */
export const onPaper = (count: number, { marked, grave }: Marks, points: number, graver: boolean): Marks => {
  const boxes = Array.from({ length: count }, (_, at): Box => (at < grave ? 'graver' : at < marked ? 'lighter' : 'empty'))
  const change = (from: Box, to: Box) => {
    const at = boxes.indexOf(from)
    if (at >= 0) boxes[at] = to
    return at >= 0
  }
  for (let point = 0; point < Math.abs(points); point++) {
    if (points < 0) change(graver ? 'graver' : 'lighter', 'empty')
    else if (!change('empty', graver ? 'graver' : 'lighter')) change('lighter', 'graver')
  }
  return { marked: boxes.filter((box) => box !== 'empty').length, grave: boxes.filter((box) => box === 'graver').length }
}

export const struckOnPaper = (combatant: Combatant, { key, levels, grades }: DamageTrack, amount: number, { grave, spent }: { grave: boolean; spent: boolean }): Pick<Combatant, 'damage' | 'grave'> => {
  const points = amount > 0 && !grave && !spent && grades?.lighterHalved ? Math.ceil(amount / 2) : amount
  const after = onPaper(levels.length, { marked: combatant.damage[key] ?? 0, grave: combatant.grave?.[key] ?? 0 }, points, grave)
  return { damage: { ...combatant.damage, [key]: after.marked }, grave: { ...combatant.grave, [key]: after.grave } }
}
