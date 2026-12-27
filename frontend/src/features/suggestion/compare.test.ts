import { compareEntries, compareWords, type Piece, shortened } from './compare'

const written = (pieces: Piece[]) => pieces.map(({ kind, text }) => (kind === 'same' ? text : `${kind === 'gone' ? '-' : '+'}[${text}]`)).join('')
const compared = (now: string, after: string) => written(compareWords(now, after))
const without = (pieces: Piece[], left: Piece['kind']) => pieces.filter(({ kind }) => kind !== left).map(({ text }) => text).join('')

test('only the words that differ go and come', () => {
  expect(compared('The ship is dark tonight.', 'The ship is burning tonight.')).toBe('The ship is -[dark]+[burning] tonight.')
  expect(compared('It rains.', 'It rains on the pier.')).toBe('It rains+[ on the pier].')
  expect(compared('It rains on the pier.', 'It rains.')).toBe('It rains-[ on the pier].')
  expect(compared('Ann waits here.', 'Ann waits, here.')).toBe('Ann waits+[,] here.')
})

test('a word with an apostrophe, a hyphen or an accent is one word', () => {
  expect(compared("She doesn't look up.", "She didn't look up.")).toBe("She -[doesn't]+[didn't] look up.")
  expect(compared("L'été était très long ici.", "L'été était trop long ici.")).toBe("L'été était -[très]+[trop] long ici.")
})

test('nothing, everything and no difference at all', () => {
  expect(compared('', 'A gull.')).toBe('+[A gull.]')
  expect(compared('A gull.', '')).toBe('-[A gull.]')
  expect(compared('A gull.', 'A gull.')).toBe('A gull.')
  expect(compareWords('', '')).toEqual([])
})

test('texts with little in common stand one after the other', () => {
  expect(compared('The van leaves at four.', 'Nobody has seen the captain since.')).toBe('-[The van leaves at four.]+[Nobody has seen the captain since.]')
})

test('neighbouring changes are read as one', () => {
  expect(compared('She puts the old brass key down and waits for you.', 'She puts the new steel knife down and waits for you.'))
    .toBe('She puts the -[old brass key]+[new steel knife] down and waits for you.')
})

test('both texts can be read out of what is shown', () => {
  const now = 'It\'s one in the morning, and the rain has been falling on Tacoma since Tuesday.\nNobody "minds", much.'
  const after = 'It is two in the morning, and it has rained on Tacoma since Monday.\n\nNobody minds, not much.'
  const pieces = compareWords(now, after)
  expect(without(pieces, 'new')).toBe(now)
  expect(without(pieces, 'gone')).toBe(after)
})

const story = Array.from({ length: 140 }, (_, index) => `On day ${index} the harbour master counts ${index * 7} crates, and nobody asks him why.`)

test('a small change at each end of a very long text shows only those words', () => {
  const now = story.join(' ')
  expect(now.length).toBeGreaterThan(9_000)
  const after = now.replace('day 0', 'night 0').replace('973 crates', 'no crates')
  expect(compareWords(now, after).filter(({ kind }) => kind !== 'same')).toEqual([
    { kind: 'gone', text: 'day' }, { kind: 'new', text: 'night' }, { kind: 'gone', text: '973' }, { kind: 'new', text: 'no' },
  ])
})

test('a word that differs in every sentence of a very long text is found in each', () => {
  const now = story.join('\n')
  const after = ['A new beginning, before anybody counts.', ...story.map((sentence) => sentence.replace('nobody', 'somebody'))].join('\n')
  const pieces = compareWords(now, after)
  expect(pieces.filter(({ kind }) => kind === 'gone')).toEqual(story.map(() => ({ kind: 'gone', text: 'nobody' })))
  expect(without(pieces, 'new')).toBe(now)
  expect(without(pieces, 'gone')).toBe(after)
})

test('a very long text without a single full stop is compared too', () => {
  const words = Array.from({ length: 1_800 }, (_, index) => `w${index}`)
  const now = ['Dark', ...words, 'end'].join(' ')
  const after = ['Loud', ...words, 'start'].join(' ')
  expect(compareWords(now, after).filter(({ kind }) => kind !== 'same').map(({ text }) => text)).toEqual(['Dark', 'Loud', 'end', 'start'])
})

test('very long texts are compared without waiting', () => {
  const long = (word: string) => Array.from({ length: 4000 }, (_, index) => `${word}${index % 7 === 0 ? index : 'x'}`).join(' ')
  const pieces = compareWords(`Start ${long('a')} end`, `Start ${long('b')} end`)
  expect(without(pieces, 'new')).toBe(`Start ${long('a')} end`)
})

test('a long text is shortened around its changes, between whole words', () => {
  const sentence = 'The rain runs down the walls of the yard and makes them sound hollow. '
  const now = `${sentence.repeat(6)}The ship is dark. ${sentence.repeat(6)}`
  const shown = shortened(compareWords(now, now.replace('dark', 'burning')))
  expect(shown.map(({ kind }) => kind)).toEqual(['cut', 'same', 'gone', 'new', 'same', 'cut'])
  const [, before] = shown
  if (before?.kind !== 'same') throw new Error('Nothing before it')
  expect(before.text.length).toBeLessThan(120)
  expect(`${sentence.repeat(6)}The ship is `).toMatch(new RegExp(`\\s${before.text}$`))
})

test('a short text stays whole', () => {
  const pieces = compareWords('The ship is dark tonight.', 'The ship is burning tonight.')
  expect(shortened(pieces)).toEqual(pieces)
})

test('entries stay, change, come and go', () => {
  const now = [['Rope', 'Freshly cut'], ['Crate', 'It smells of fish and old rain'], ['Lamp', 'Broken']]
  const after = [['Rope', 'Freshly cut'], ['Crate', 'It smells of fish and new paint'], ['A gull', 'Asleep on one leg']]
  expect(compareEntries(now, after)).toEqual([
    { kind: 'same', row: now[0] },
    { kind: 'changed', now: now[1], after: after[1] },
    { kind: 'gone', row: now[2] },
    { kind: 'new', row: after[2] },
  ])
  expect(compareEntries([], [['Rope', 'Cut']])).toEqual([{ kind: 'new', row: ['Rope', 'Cut'] }])
})

test('a single text is always one that changed', () => {
  expect(compareEntries([['Dark']], [['Loud']])).toEqual([{ kind: 'changed', now: ['Dark'], after: ['Loud'] }])
})
