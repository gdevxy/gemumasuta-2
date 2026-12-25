/** Two signs for a name: "Unit 9" is U9, "Dr. Venn" is VE, "Ada-R-LLO-1" is AR. */
export function initials(name: string) {
  const words = name.split(/[\s-]+/).filter((word) => /^\p{L}/u.test(word) && !/^(the|dr\.?)$/iu.test(word))
  const [first = '?', second] = words
  const number = /\s(\d{1,2})$/.exec(name.trim())?.[1]
  if (number) return (first.slice(0, 1) + number).toUpperCase()
  return (second ? first.slice(0, 1) + second.slice(0, 1) : first.slice(0, 2)).toUpperCase()
}
