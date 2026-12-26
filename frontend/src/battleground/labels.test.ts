import { labelSizeForTable, placeLabels } from './labels'

const map = { width: 20, height: 12 }
const token = (id: string, x: number, y: number, text = id) => ({ id, x, y, text })

it('writes a name below its token', () => {
  const at = placeLabels([token('Maren', 5, 5)], 20, map).get('Maren')?.at
  expect(at?.x).toBe(275)
  expect(at?.y).toBeGreaterThan(300)
})

it('moves a name above when the neighbour took the room below', () => {
  const labels = placeLabels([token('Church shoes', 5, 5), token('Thermos flask', 6, 5)], 20, map)
  expect(labels.get('Church shoes')?.at.y).toBeGreaterThan(275)
  expect(labels.get('Thermos flask')?.at.y).toBeLessThan(275)
})

it('keeps names on the map at its edges', () => {
  const at = placeLabels([token('A very long name', 0, 11)], 20, map).get('A very long name')?.at
  expect(at?.x).toBe(80)
  expect(at?.y).toBeLessThan(550)
})

it('writes larger on the table when the map is larger', () => {
  expect(labelSizeForTable({ width: 40, height: 30 })).toBeGreaterThan(labelSizeForTable(map))
})

it('leaves out a number that its token shows already, once there is no room', () => {
  const crowd = [4, 5, 6].flatMap((x) => [4, 5, 6].map((y) => token(`Reaver ${(x - 4) * 3 + y - 3}`, x, y)))
  const labels = placeLabels([...crowd, token('Kettrick Vane', 7, 5)], 20, map)
  expect(labels.has('Kettrick Vane')).toBe(true)
  expect(labels.has('Reaver 5')).toBe(false)
  expect(placeLabels([...crowd.filter(({ id }) => id !== 'Reaver 5'), token('Reaver 5, out', 5, 5)], 20, map).has('Reaver 5, out')).toBe(false)
  expect(placeLabels([token('Reaver 1', 5, 5)], 20, map).has('Reaver 1')).toBe(true)
})
