/** Numbers between 0 and 1 that look like chance, and are the same every time for the same words. */
export function chanceOf(words: string) {
  let state = 2166136261
  for (const letter of words) state = Math.imul(state ^ letter.charCodeAt(0), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export type Chance = ReturnType<typeof chanceOf>

export const between = (chance: Chance, least: number, most: number) => least + (most - least) * chance()
