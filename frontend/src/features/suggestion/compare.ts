export interface Piece { kind: 'same' | 'gone' | 'new'; text: string }
export type Shown = Piece | { kind: 'cut' }
export type Entry = { kind: 'same' | 'gone' | 'new'; row: string[] } | { kind: 'changed'; now: string[]; after: string[] }

/** Words with their apostrophes and hyphens, spaces, and every other sign on its own. */
const TOKENS = /[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+)*|\s+|[^\s\p{L}\p{M}\p{N}]/gu
const HAS_WORDS = /[\p{L}\p{N}]/u

/** With its closing quotation marks and the space behind it. */
const SENTENCES = /[^.!?…\n]*[.!?…\n]+["'”’»)]*\s*|[^.!?…\n]+$/gu

/** Above this, texts are compared sentence by sentence before anybody looks at their words. */
const QUICK_COMPARISONS = 1_000_000
/** Above this, looking for what stayed takes longer than anybody waits. Only a text without sentences gets here. */
const MOST_COMPARISONS = 30_000_000
/** With less in common, it is easier to read one text after the other. */
const ALIKE = 0.3
/** Entries or sentences that share this much are one that changed. */
const SAME_ENTRY = 0.5
const LONG_CHANGE = 3

const tokensOf = (text: string) => text.match(TOKENS) ?? []
/** Each as its tokens. */
const sentencesOf = (text: string): string[][] => (text.match(SENTENCES) ?? []).map(tokensOf)
const wordsOf = (text: string) => tokensOf(text).filter((token) => HAS_WORDS.test(token))

/** Places in one and in the other. */
type Pairs = [number, number][]

/** The longest sequence that both have in the same order, as pairs of places. */
function inCommon<Item>(one: readonly Item[], other: readonly Item[], same: (one: Item, other: Item) => boolean): Pairs {
  const size = Math.min(one.length, other.length)
  const at = <T>(items: readonly T[], index: number) => items[index] as T
  let start = 0
  while (start < size && same(at(one, start), at(other, start))) start += 1
  let end = 0
  while (end < size - start && same(at(one, one.length - 1 - end), at(other, other.length - 1 - end))) end += 1

  const rows = one.length - start - end
  const columns = other.length - start - end
  const pairs = Array.from({ length: start }, (_, index): [number, number] => [index, index])
  if (rows * columns <= MOST_COMPARISONS) {
    const width = columns + 1
    const longest = new Uint16Array((rows + 1) * width)
    const lengthAt = (row: number, column: number) => longest[row * width + column] ?? 0
    for (let row = rows - 1; row >= 0; row -= 1) {
      for (let column = columns - 1; column >= 0; column -= 1) {
        longest[row * width + column] = same(at(one, start + row), at(other, start + column))
          ? lengthAt(row + 1, column + 1) + 1
          : Math.max(lengthAt(row + 1, column), lengthAt(row, column + 1))
      }
    }
    for (let row = 0, column = 0; row < rows && column < columns;) {
      if (same(at(one, start + row), at(other, start + column))) {
        pairs.push([start + row, start + column])
        row += 1
        column += 1
      } else if (lengthAt(row + 1, column) >= lengthAt(row, column + 1)) row += 1
      else column += 1
    }
  }
  for (let index = end; index > 0; index -= 1) pairs.push([one.length - index, other.length - index])
  return pairs
}

/** How many words both have, wherever they stand. Never fewer than they have in the same order. */
function shared(words: string[], others: string[]) {
  const left = new Map<string, number>()
  for (const word of words) left.set(word, (left.get(word) ?? 0) + 1)
  return others.filter((word) => {
    const count = left.get(word) ?? 0
    left.set(word, count - 1)
    return count > 0
  }).length
}

/** Whether at least this part of the longer text, from 0 to 1, is in the other one too. */
function isAlike(words: string[], others: string[], part: number) {
  const enough = Math.max(1, Math.max(words.length, others.length) * part)
  if (shared(words, others) < enough) return false
  return words.length * others.length > QUICK_COMPARISONS || inCommon(words, others, Object.is).length >= enough
}

/** Walks over what lies between the pairs, and over each pair. */
function between(pairs: Pairs, [rows, columns]: [number, number], gap: (from: [number, number], to: [number, number]) => void, pair?: (row: number, column: number) => void) {
  let from: [number, number] = [0, 0]
  for (const [row, column] of pairs) {
    gap(from, [row, column])
    pair?.(row, column)
    from = [row + 1, column + 1]
  }
  gap(from, [rows, columns])
}

/** The words of both that stay, as pairs of places. */
function staying(now: string[][], after: string[][]): Pairs {
  const startsOf = (sentences: string[][]) => sentences.reduce<number[]>((starts, tokens) => [...starts, (starts.at(-1) ?? 0) + tokens.length], [0])
  const starts = startsOf(now)
  const others = startsOf(after)
  const pairs: Pairs = []
  const compare = ([row, column]: [number, number], [toRow, toColumn]: [number, number]) => {
    const [start = 0, other = 0] = [starts[row], others[column]]
    for (const [one, two] of inCommon(now.slice(row, toRow).flat(), after.slice(column, toColumn).flat(), Object.is)) pairs.push([start + one, other + two])
  }
  const sizeOf = (all: number[], from: number, to: number) => (all[to] ?? 0) - (all[from] ?? 0)
  const compareQuickly = (from: [number, number], to: [number, number], otherwise: () => void) => {
    if (sizeOf(starts, from[0], to[0]) * sizeOf(others, from[1], to[1]) <= QUICK_COMPARISONS) compare(from, to)
    else otherwise()
  }
  const end: [number, number] = [now.length, after.length]
  compareQuickly([0, 0], end, () => {
    const same = inCommon(now.map((tokens) => tokens.join('')), after.map((tokens) => tokens.join('')), Object.is)
    between(same, end, (from, to) => compareQuickly(from, to, () => {
      const words = (sentences: string[][]) => sentences.map((tokens) => tokens.filter((token) => HAS_WORDS.test(token)))
      const size: [number, number] = [to[0] - from[0], to[1] - from[1]]
      const alike = inCommon(words(now.slice(from[0], to[0])), words(after.slice(from[1], to[1])), (one, other) => isAlike(one, other, SAME_ENTRY))
      between(alike, size, () => undefined, (row, column) => compare([from[0] + row, from[1] + column], [from[0] + row + 1, from[1] + column + 1]))
    }), (row, column) => compare([row, column], [row + 1, column + 1]))
  })
  return pairs
}

interface Stretch { same: string; gone: string; new: string }

/** What stays between two changes is taken along when it is only a sign or a single word, so that nobody reads crumbs. */
function withoutCrumbs(stretches: Stretch[]): Stretch[] {
  const joined: Stretch[] = []
  for (const stretch of stretches) {
    const before = joined.at(-1)
    const changed = (one: Stretch) => Math.max(wordsOf(one.gone).length, wordsOf(one.new).length)
    const words = wordsOf(stretch.same).length
    const isCrumb = before && (before.gone || before.new) && (stretch.gone || stretch.new)
      && (words === 0 || (words === 1 && changed(before) >= LONG_CHANGE && changed(stretch) >= LONG_CHANGE))
    if (isCrumb) {
      before.gone += stretch.same + stretch.gone
      before.new += stretch.same + stretch.new
    } else joined.push({ ...stretch })
  }
  return joined
}

const piecesOf = ({ same, gone, new: added }: Stretch): Piece[] => {
  const [space = ''] = gone && added && gone.match(/\s*$/)?.[0] === added.match(/\s*$/)?.[0] ? (gone.match(/\s*$/) ?? []) : []
  const bare = (text: string) => text.slice(0, text.length - space.length)
  return [{ kind: 'same', text: same }, { kind: 'gone', text: bare(gone) }, { kind: 'new', text: bare(added) }, { kind: 'same', text: space }]
}

const joined = (pieces: Piece[]): Piece[] => pieces.reduce<Piece[]>((all, piece) => {
  if (!piece.text) return all
  const last = all.at(-1)
  return last?.kind === piece.kind ? [...all.slice(0, -1), { ...last, text: last.text + piece.text }] : [...all, piece]
}, [])

/** What goes and what comes, word by word. What goes stands before what takes its place. */
export function compareWords(now: string, after: string): Piece[] {
  if (now === after) return joined([{ kind: 'same', text: now }])
  if (!isAlike(wordsOf(now), wordsOf(after), ALIKE)) return joined([{ kind: 'gone', text: now }, { kind: 'new', text: after }])
  const sentences = sentencesOf(now)
  const otherSentences = sentencesOf(after)
  const tokens = sentences.flat()
  const others = otherSentences.flat()
  const stretches: Stretch[] = [{ same: '', gone: '', new: '' }]
  let read = 0
  let written = 0
  const change = (upTo: number, writtenUpTo: number) => {
    const last = stretches.at(-1)
    if (!last) return
    last.gone += tokens.slice(read, upTo).join('')
    last.new += others.slice(written, writtenUpTo).join('')
  }
  for (const [row, column] of staying(sentences, otherSentences)) {
    change(row, column)
    const last = stretches.at(-1)
    const token = tokens[row] ?? ''
    if (last && !last.gone && !last.new) last.same += token
    else stretches.push({ same: token, gone: '', new: '' })
    read = row + 1
    written = column + 1
  }
  change(tokens.length, others.length)
  return joined(withoutCrumbs(stretches).flatMap(piecesOf))
}

const AROUND = 110
/** Leaving out less than this makes a text harder to read, not shorter. */
const WORTH_CUTTING = 60

const startOf = (text: string) => text.slice(0, AROUND).replace(/\s+\S*$/, '')
const endOf = (text: string) => text.slice(-AROUND).replace(/^\S*\s+/, '')

/** Only the words around each change. Answers the same pieces when there is nothing to leave out. */
export function shortened(pieces: Piece[]): Shown[] {
  if (pieces.every(({ kind }) => kind === 'same')) return pieces
  return pieces.flatMap((piece, index): Shown[] => {
    if (piece.kind !== 'same') return [piece]
    const start = index > 0 ? startOf(piece.text) : ''
    const end = index < pieces.length - 1 ? endOf(piece.text) : ''
    if (piece.text.length - start.length - end.length < WORTH_CUTTING) return [piece]
    const ends: Shown[] = [{ kind: 'same', text: start }, { kind: 'cut' }, { kind: 'same', text: end }]
    return ends.filter((one) => one.kind === 'cut' || one.text)
  })
}

const isSame = (one: string[], other: string[]) => one.length === other.length && one.every((cell, index) => cell === other[index])

/** Entries that are much alike are one that changed. All others came or went as a whole. */
function matched(gone: string[][], added: string[][]): Entry[] {
  const words = (rows: string[][]) => rows.map((row) => wordsOf(row.join(' ')))
  const pairs = inCommon(words(gone), words(added), (one, other) => isAlike(one, other, SAME_ENTRY))
  const entries: Entry[] = []
  let read = 0
  let written = 0
  for (const [row, column] of [...pairs, [gone.length, added.length] as const]) {
    entries.push(...gone.slice(read, row).map((one): Entry => ({ kind: 'gone', row: one })), ...added.slice(written, column).map((one): Entry => ({ kind: 'new', row: one })))
    const now = gone[row]
    const after = added[column]
    if (now && after) entries.push({ kind: 'changed', now, after })
    read = row + 1
    written = column + 1
  }
  return entries
}

/** What happens to each entry of a list. */
export function compareEntries(now: string[][], after: string[][]): Entry[] {
  const [one] = now
  const [other] = after
  if (one && other && now.length === 1 && after.length === 1 && !isSame(one, other)) return [{ kind: 'changed', now: one, after: other }]
  const entries: Entry[] = []
  let read = 0
  let written = 0
  for (const [row, column] of [...inCommon(now, after, isSame), [now.length, after.length] as const]) {
    entries.push(...matched(now.slice(read, row), after.slice(written, column)))
    const same = now[row]
    if (same) entries.push({ kind: 'same', row: same })
    read = row + 1
    written = column + 1
  }
  return entries
}
