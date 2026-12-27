const QUESTION_WORDS = new Set([
  'how', 'what', 'when', 'where', 'who', 'whose', 'which', 'why', 'can', 'does', 'do', 'is', 'are',
  'comment', 'quand', 'quel', 'quelle', 'quels', 'quelles', 'combien', 'pourquoi', 'qui', 'où', 'est-ce', "qu'est-ce",
  'wie', 'was', 'wann', 'wo', 'wer', 'wem', 'wen', 'welche', 'welcher', 'welches', 'warum', 'wieviel', 'darf', 'kann',
  'come', 'cosa', 'quando', 'dove', 'chi', 'quale', 'quali', 'quanto', 'quanti', 'perché',
  'cómo', 'qué', 'cuándo', 'dónde', 'quién', 'cuál', 'cuánto', 'cuántos', 'puedo',
  'como', 'onde', 'quem', 'qual', 'posso',
  'hoe', 'wat', 'wanneer', 'waar', 'welke', 'waarom', 'hoeveel', 'mag', 'kan',
])
const FEWEST_WORDS = 3

/** In any language of a story. A few words that name a rule are none, and Enter opens the best page for them. */
export function isQuestion(typed: string): boolean {
  const text = typed.trim()
  if (/\p{L}.*[?？]$/u.test(text)) return true
  const words = text.toLocaleLowerCase().replace(/^[¿¡]/, '').replaceAll('’', "'").split(/\s+/)
  return words.length >= FEWEST_WORDS && QUESTION_WORDS.has(words[0] ?? '')
}
