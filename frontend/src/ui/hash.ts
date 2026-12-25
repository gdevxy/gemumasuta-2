/** The same text always picks the same thing. */
export function pick<T>(options: readonly [T, ...T[]], text: string): T {
  let sum = 2166136261
  for (const letter of text) sum = Math.imul(sum ^ letter.charCodeAt(0), 16777619) >>> 0
  return options[((sum ^ (sum >>> 15)) >>> 0) % options.length] ?? options[0]
}
