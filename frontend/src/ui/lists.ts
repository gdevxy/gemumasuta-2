export const replaceAt = <T>(items: readonly T[], index: number, item: T): T[] => items.map((old, at) => (at === index ? item : old))
export const removeAt = <T>(items: readonly T[], index: number): T[] => items.filter((_, at) => at !== index)
export const insertAt = <T>(items: readonly T[], index: number, item: T): T[] => [...items.slice(0, index), item, ...items.slice(index)]

export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const item = items[from]
  if (item === undefined || to < 0 || to >= items.length) return [...items]
  return insertAt(removeAt(items, from), to, item)
}
