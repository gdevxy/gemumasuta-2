/** The same text always picks the same thing. */
export function pick<T>(options: readonly [T, ...T[]], text: string): T {
  let hash = 7
  for (const letter of text) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0
  return options[(hash >>> 3) % options.length] ?? options[0]
}
