import type { Person } from '@/api/contract'

type Named = Pick<Person, 'id' | 'name'>

export interface Part {
  text: string
  kind: 'told' | 'spoken' | 'direction'
}

export interface Speaker<P extends Named = Named> {
  name: string
  person: P | null
}

export interface Passage<P extends Named = Named> {
  kind: 'telling' | 'speech' | 'direction'
  speaker: Speaker<P> | null
  /** How it is said, as written in brackets beside the name. */
  manner: string
  parts: Part[]
}

const LABEL = /^([^:«"“„(\n]{1,60}?)\s*(?:\(([^)\n]*)\))?\s*:\s+(?:\(([^)\n]*)\)\s*)?(?=\S)/
const IN_BRACKETS = /^\([^()]*\)$/
const OPENS_WITH_QUOTE = /^[«"“„]/
const QUOTED_OR_BRACKETS = /(«[^»]*(?:»|$)|„[^“”]*(?:[“”]|$)|“[^”]*(?:”|$)|"[^"]*(?:"|$)|\([^()]*\))/
const SENTENCE_IN_QUOTES = /[.,!?…][\s»“”"]*$/

const wordsOf = (name: string): string[] => name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []

const personCalled = <P extends Named>(label: string, people: readonly P[]) => {
  const words = wordsOf(label)
  if (!words.some((word) => word.length > 2)) return null
  const matches = people.filter(({ name }) => {
    const known = wordsOf(name)
    return words.every((word) => known.includes(word))
  })
  const exact = matches.filter(({ name }) => wordsOf(name).length === words.length)
  return (exact.length === 1 ? exact[0] : matches.length === 1 ? matches[0] : null) ?? null
}

const speakerCalled = <P extends Named>(label: string, here: readonly P[], everyone: readonly P[]): Speaker<P> => {
  const lastPart = label.split(/\s[—–-]\s/).at(-1) ?? label
  const person = personCalled(label, here) ?? personCalled(label, everyone) ?? personCalled(lastPart, here) ?? personCalled(lastPart, everyone)
  return { name: person?.name ?? label, person }
}

const cut = (text: string) => text.split(QUOTED_OR_BRACKETS).filter((piece) => piece !== '')

/** Titles and nicknames are quoted too, so only quotes that hold a sentence count as speech. */
export const partsOfTelling = (text: string): Part[] => cut(text).map((piece) => ({
  text: piece, kind: OPENS_WITH_QUOTE.test(piece) && SENTENCE_IN_QUOTES.test(piece) ? 'spoken' : 'told',
}))

const partsOfSpeech = (text: string): Part[] => {
  const pieces = cut(text)
  const quoted = pieces.some((piece) => OPENS_WITH_QUOTE.test(piece))
  return pieces.map((piece) => ({
    text: piece, kind: IN_BRACKETS.test(piece) ? 'direction' : OPENS_WITH_QUOTE.test(piece) || !quoted ? 'spoken' : 'told',
  }))
}

const isNothingButSpeech = (parts: Part[]) => parts.every(({ kind, text }) => kind !== 'told' || text.trim() === '')

/** Tells who says what from the way scripts are usually written: Name (how): "words", and what they do in brackets. */
export const passagesOf = <P extends Named>(paragraphs: readonly string[], here: readonly P[], everyone: readonly P[]): Passage<P>[] => {
  let talking: Speaker<P> | null = null
  return paragraphs.map((paragraph): Passage<P> => {
    const text = paragraph.trim()
    if (IN_BRACKETS.test(text)) return { kind: 'direction', speaker: null, manner: '', parts: [{ text, kind: 'direction' }] }

    const label = LABEL.exec(text)
    if (label) {
      const words = text.slice(label[0].length)
      const speaker = speakerCalled(label[1] ?? '', here, everyone)
      if (OPENS_WITH_QUOTE.test(words) || personCalled(label[1] ?? '', everyone)) {
        talking = speaker
        return { kind: 'speech', speaker, manner: [label[2], label[3]].filter(Boolean).join(', '), parts: partsOfSpeech(words) }
      }
    }

    if (OPENS_WITH_QUOTE.test(text)) {
      const parts = partsOfSpeech(text)
      if (isNothingButSpeech(parts)) return { kind: 'speech', speaker: talking, manner: '', parts }
    }
    talking = null
    return { kind: 'telling', speaker: null, manner: '', parts: partsOfTelling(text) }
  })
}

const VOICES = 6

/** Everyone who speaks in a scene gets a colour of their own, in the order in which they speak. */
export const voicesOf = (passages: readonly Passage[]): ReadonlyMap<string, string> => {
  const names = new Set(passages.flatMap(({ speaker }) => (speaker ? [speaker.person?.id ?? speaker.name] : [])))
  return new Map([...names].map((name, index) => [name, `var(--voice-${(index % VOICES) + 1})`]))
}

export const voiceOf = (voices: ReadonlyMap<string, string>, passage: Passage | undefined) =>
  passage?.speaker ? voices.get(passage.speaker.person?.id ?? passage.speaker.name) : undefined

export interface Ink {
  text: string
  kind: Part['kind'] | 'name'
}

/** The paragraph exactly as it was typed, cut where its colour changes. */
export const inkOf = (paragraph: string, { speaker, parts }: Passage): Ink[] => {
  const body = parts.map(({ text }) => text).join('')
  const end = paragraph.trimEnd().length
  const label = paragraph.slice(0, end - body.length)
  const labelInk = cut(label).map((text): Ink => ({ text, kind: IN_BRACKETS.test(text) ? 'direction' : speaker ? 'name' : 'told' }))
  return [...labelInk, ...parts, { text: paragraph.slice(end), kind: 'told' }]
}

/** A quote that carries no name of its own, so the reader has to work out whose it is. */
export const isUnnamed = (paragraph: string, { kind }: Passage) => kind === 'speech' && OPENS_WITH_QUOTE.test(paragraph.trimStart())

const withoutNickname = (name: string) => name.replace(/\s*(?:«[^»]*»|“[^”]*”|"[^"]*"|\([^)]*\))\s*/g, ' ').trim() || name

export const saidBy = (name: string, paragraph: string) => {
  const words = paragraph.trimStart()
  return `${withoutNickname(name)}${words.startsWith('«') ? ' : ' : ': '}${words}`
}
