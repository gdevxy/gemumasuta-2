/** The same text always picks the same thing. */
export function pick<T>(options: readonly [T, ...T[]], text: string): T {
  let sum = 0
  for (const letter of text) sum = (sum * 31 + letter.charCodeAt(0)) >>> 0
  return options[sum % options.length] ?? options[0]
}
