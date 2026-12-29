import { randomBytes } from 'node:crypto'
import type { BookKind, Chapter, GameKey, Language, Mark, PassageKind } from '../../api/contract'
import { type Box, type Line, pdfOf, type Sheet, widthOf } from './pdf'

/** Every word of these books was invented for the tests. */
interface Section { heading: string; kind?: PassageKind; text: string; rows?: string[][]; picture?: true }
interface Part { title: string; sections: Section[] }
interface Written { title: string; game: GameKey; kind: BookKind; language: Language; colour: string; parts: Part[]; without?: 'words' }

const PIXELS = 480
const letters = Array.from({ length: 256 }, (_, code) => String.fromCharCode(code))
/** A different one each time, which nothing can make smaller. */
const noise = () => Array.from(randomBytes(PIXELS * PIXELS * 3), (byte) => letters[byte]).join('')

export interface TestPassage { page: number; printed: string | null; kind: PassageKind; heading: string; path: string[]; text: string }
export interface TestBook {
  title: string; game: GameKey; kind: BookKind; language: Language; colour: string
  bytes: Uint8Array<ArrayBuffer>; pages: number; passages: TestPassage[]; contents: Chapter[]; pictures: boolean
  marks: (page: number, words: string[]) => Mark[]
}

const WIDTH = 504
const HEIGHT = 720
const EDGE = 54
const BEFORE_ONE = 2

const FILLER = [
  'The lamps along the harbour are lit one by one, always from the sea towards the town, and nobody remembers who asked for it to be done that way.',
  'Whoever keeps the ledger keeps the key. Whoever keeps the key is asked, every evening, whether the ledger is still where it was in the morning.',
  'Ask twice before you open a door that was closed by somebody who is no longer here, and ask three times when there is light under it.',
  'Weather is a person in this place. It has habits and debts, and it comes to the same three houses when it wants to be let in.',
]

const wrap = (text: string, size: number, room: number) => text.split(' ').reduce<string[]>((lines, word) => {
  const last = lines.at(-1)
  if (last !== undefined && widthOf(`${last} ${word}`, size) <= room) return [...lines.slice(0, -1), `${last} ${word}`]
  return [...lines, word]
}, [])

const sheet = (boxes: Box[], lines: Line[]): Sheet => ({ width: WIDTH, height: HEIGHT, boxes, lines })

const coverOf = ({ title, colour }: Written) => sheet(
  [{ x: 0, y: 0, width: WIDTH, height: HEIGHT, colour }, { x: 0, y: 470, width: WIDTH, height: 6, colour: '#f3e3bd' }],
  wrap(title, 52, WIDTH - 2 * EDGE).map((text, index) => ({ x: EDGE, y: 160 + index * 58, size: 52, bold: true, colour: '#fff8ea', text })),
)

const innerTitle = ({ title }: Written) => sheet([], [
  { x: EDGE, y: 300, size: 22, bold: true, text: title },
  { x: EDGE, y: 330, size: 11, text: 'Written for the tests of Gemumasuta. None of it is a rule of any game.' },
])

function pageOf(part: Part, section: Section, printed: number, colour: string): Sheet {
  const boxes: Box[] = [{ x: EDGE, y: 62, width: WIDTH - 2 * EDGE, height: 1.5, colour }]
  const lines: Line[] = [
    { x: EDGE, y: 52, size: 9, text: part.title.toUpperCase(), colour: '#6b5d52' },
    { x: EDGE, y: 104, size: 24, bold: true, text: section.heading, colour },
    { x: WIDTH / 2 - 6, y: HEIGHT - 34, size: 10, text: String(printed) },
  ]
  let y = 134
  const paragraph = (text: string) => {
    for (const line of wrap(text, 11.5, WIDTH - 2 * EDGE)) {
      lines.push({ x: EDGE, y, size: 11.5, text: line })
      y += 16
    }
    y += 9
  }
  if (section.kind === 'CREATURE') boxes.push({ x: EDGE - 12, y: 72, width: WIDTH - 2 * EDGE + 24, height: 250, colour: '#f2e6cf' })
  paragraph(section.text)
  section.rows?.forEach((row, index) => {
    if (index % 2 === 0) boxes.push({ x: EDGE, y: y - 13, width: WIDTH - 2 * EDGE, height: 20, colour: index === 0 ? '#ddceb2' : '#f2e9d8' })
    row.forEach((cell, column) => lines.push({ x: EDGE + 8 + column * 132, y, size: 11.5, bold: index === 0, text: cell }))
    y += 20
  })
  y = Math.max(y + 16, section.kind === 'CREATURE' ? 350 : 0)
  for (let index = 0; y < HEIGHT - 120; index++) paragraph(FILLER[(printed + index) % FILLER.length] ?? '')
  return { ...sheet(boxes, lines), ...(section.picture && { picture: { x: WIDTH - EDGE - 90, y: HEIGHT - 134, width: 90, height: 90, side: PIXELS, pixels: noise() } }) }
}

const wordsIn = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\d]+/gu) ?? []

function bookFrom(written: Written): TestBook {
  const placed = written.parts.flatMap((part) => part.sections.map((section) => ({ part, section }))).map((one, index) => ({ ...one, printed: index + 1, page: index + 1 + BEFORE_ONE }))
  const sheets = [coverOf(written), innerTitle(written), ...placed.map(({ part, section, printed }) => pageOf(part, section, printed, written.colour))]
  const { title, game, kind, language, colour } = written
  const pictures = written.without === 'words'
  return {
    title, game, kind, language, colour, pictures,
    bytes: pdfOf(sheets),
    pages: sheets.length,
    passages: pictures ? [] : placed.map(({ part, section, printed, page }) => ({
      page, printed: String(printed), kind: section.kind ?? 'TEXT', heading: section.heading, path: [part.title],
      text: [section.text, ...(section.rows ?? []).map((row) => row.join(' '))].join(' '),
    })),
    contents: written.parts.map((part) => {
      const chapters = placed.filter((one) => one.part === part).map(({ section, page, printed }): Chapter => ({ title: section.heading, page, printed: String(printed), chapters: [] }))
      const [first] = chapters
      return { title: part.title, page: first?.page ?? 1, printed: first?.printed ?? null, chapters }
    }),
    marks: (page, words) => (sheets[page - 1]?.lines ?? []).flatMap(({ x, y, size, text, bold }) => {
      const found: Mark[] = []
      for (const match of text.matchAll(/[\p{L}\d]+/gu)) {
        const [word = ''] = wordsIn(match[0])
        if (!words.some((one) => word.startsWith(one))) continue
        found.push({
          x: (x + widthOf(text.slice(0, match.index), size, bold)) / WIDTH, y: (y - size * 0.82) / HEIGHT,
          width: widthOf(match[0], size, bold) / WIDTH, height: (size * 1.08) / HEIGHT,
        })
      }
      return found
    }),
  }
}

const filled = (title: string, topics: string[]): Part => ({
  title,
  sections: topics.map((heading, index) => ({ heading, text: `${heading} is explained here in plain words. ${FILLER[index % FILLER.length]}` })),
})

const LANTERN: Written = {
  title: 'The Lantern Road', game: 'shadowrun-6e', kind: 'RULES', language: 'en', colour: '#7a2f22',
  parts: [
    filled('Before you leave', ['Who walks the road', 'What to pack', 'Reading the lamps']),
    {
      title: 'Close quarters',
      sections: [
        { heading: 'Grappling', text: 'Grappling on the lantern road starts with a hand on a sleeve. Both sides count their lamps. Whoever has more lamps holds on, and the other may only talk until somebody lets go.' },
        { heading: 'Breaking free', text: 'To end a grappling hold, give up one lamp and take one step back. A person who is held by two others needs a friend with a lamp of their own.' },
        { heading: 'Lamps lost in a struggle', kind: 'TABLE', text: 'Count what was broken after the struggle and look here for the price.', rows: [['Lamps', 'What it costs', 'Who pays'], ['1', 'A round of soup', 'Whoever began'], ['2', 'Two favours', 'Whoever lost'], ['3 or more', 'The harbour asks', 'Everybody']] },
      ],
    },
    { title: 'Those you meet', sections: [
      { heading: 'Lamp eater', kind: 'CREATURE', text: 'Size of a dog, sound of a kettle. It carries three lamps in its belly and gives them back when it laughs. Hold 4, Step 6, Patience 2.', rows: [['Hold', 'Step', 'Patience'], ['4', '6', '2']] },
      { heading: 'The toll keeper', text: 'She takes a secret instead of a coin. Nobody has found out where she keeps them.' },
    ] },
    filled('The road in winter', ['Snow on the lamps', 'Walking without light', 'A bed for the night', 'The last house', 'Coming home']),
  ],
}

const WRITTEN: Written[] = [
  LANTERN,
  { title: 'Harbour Creatures', game: 'shadowrun-6e', kind: 'CREATURES', language: 'en', colour: '#1f4a52', parts: [
    { title: 'Under the piers', sections: [
      { heading: 'Net mother', kind: 'CREATURE', text: 'She mends what others tear. A grappling net is her way of saying good evening. Hold 7, Step 2, Patience 9.', rows: [['Hold', 'Step', 'Patience'], ['7', '2', '9']] },
      { heading: 'Rope rat', kind: 'CREATURE', text: 'It steals knots. Every rope it has touched is just a line of string. Hold 1, Step 8, Patience 1.', rows: [['Hold', 'Step', 'Patience'], ['1', '8', '1']] },
    ] },
    filled('On the water', ['Fog that follows', 'The empty ferry']),
  ] },
  { title: 'Forms and How to Fear Them', game: 'paranoia-perfect', kind: 'RULES', language: 'en', colour: '#4a35a8', parts: [
    { title: 'Before you sign', sections: [
      { heading: 'Grappling with a form', text: 'Grappling with a form is allowed on Tuesdays. The form always wins, and the form knows it.' },
      { heading: 'Colours of ink', kind: 'TABLE', text: 'Use the ink that belongs to your cheerfulness.', rows: [['Ink', 'Means', 'Allowed'], ['Yellow', 'Delighted', 'Yes'], ['Grey', 'Honest', 'No']] },
      { heading: 'Stamp hound', kind: 'CREATURE', text: 'It approves things by biting them, and is always right. Thump 3, Squeak 4, Doubt 0.', rows: [['Thump', 'Squeak', 'Doubt'], ['3', '4', '0']] },
    ] },
    filled('After you sign', ['Queues', 'Queues for other queues', 'Applause']),
  ] },
  { title: "The Miller's Handbook", game: 'fifth-edition', kind: 'RULES', language: 'en', colour: '#6d4a1e', parts: [
    { title: 'At the mill', sections: [
      { heading: 'Grappling a sack', text: 'Grappling a sack of flour takes both hands and some dignity. Roll nothing. The sack has already decided.' },
      { heading: 'What the stones grind', kind: 'TABLE', text: 'Turn the wheel and see what comes out in the morning.', rows: [['Turns', 'Flour', 'Mood'], ['9', 'White', 'Calm'], ['10', 'Grey', 'Worried']] },
      { heading: 'Flour ghost', kind: 'CREATURE', text: 'It is only visible when somebody sneezes. Lift 3, Drift 5, Regret 8.', rows: [['Lift', 'Drift', 'Regret'], ['3', '5', '8']] },
    ] },
    filled('In the village', ['Bread and debts', 'The baker listens', 'Doors at night']),
  ] },
  { title: 'Vom Halten der Brücken', game: 'draw-steel', kind: 'ADVENTURE', language: 'de', colour: '#5a1f38', parts: [
    { title: 'Der erste Abend', sections: [
      { heading: 'Ringen am Geländer', text: 'Wer am Geländer ringt, hält zuerst die Luft an. Danach entscheidet die Brücke, wer nasse Füße bekommt.' },
      { heading: 'Was der Zoll verlangt', kind: 'TABLE', text: 'Der Zoll richtet sich nach dem Wetter.', rows: [['Wetter', 'Zoll', 'Laune'], ['Regen', 'Ein Lied', 'Gut'], ['Nebel', 'Zwei Lieder', 'Schlecht']] },
    ] },
    filled('Der letzte Karren', ['Warten', 'Der Karren kommt', 'Abschied']),
  ] },
  { title: 'Bridges and How to Hold Them', game: 'draw-steel', kind: 'RULES', language: 'en', colour: '#8a5a12', parts: [
    { title: 'Standing firm', sections: [
      { heading: 'Grappling on a bridge', text: 'Grappling on a bridge is a promise to the river. Whoever lets go first apologises, wet or dry.' },
      { heading: 'Stone toad', kind: 'CREATURE', text: 'It sits where the bridge is weakest, and is proud of it. Weight 9, Hop 1, Pride 7.', rows: [['Weight', 'Hop', 'Pride'], ['9', '1', '7']] },
    ] },
    filled('Letting go', ['When the last cart is over', 'Counting the stones']),
  ] },
  { title: 'The Household Ledger', game: 'vampire-5e', kind: 'RULES', language: 'en', colour: '#4b2a1c', parts: [
    { title: 'Below stairs', sections: [
      { heading: 'Grappling with the silver', text: 'Grappling with the silver takes a soft cloth and a whole night. The spoons are always one fewer in the morning.' },
      { heading: 'What the bells mean', kind: 'TABLE', text: 'Count the strokes before you answer.', rows: [['Strokes', 'Room', 'Haste'], ['1', 'The library', 'None'], ['3', 'The attic', 'Do not go']] },
      { heading: 'Curtain moth', kind: 'CREATURE', text: 'It eats only what is already forgotten. Wings 2, Manners 6, Appetite 8.', rows: [['Wings', 'Manners', 'Appetite'], ['2', '6', '8']] },
    ] },
    filled('Above stairs', ['Who sits where', 'Candles and their price', 'When a guest stays']),
  ] },
]

/** Two pages, for what a GM adds during a test. */
export const additionOf = (title: string, game: GameKey = 'shadowrun-6e') => bookFrom({
  title, game, kind: 'EQUIPMENT', language: 'en', colour: '#24432f', parts: [filled('Things in pockets', ['String', 'A second string', 'Half a biscuit'])],
})

/** One whose pages are only looked at. */
export const picturesOf = (title: string, game: GameKey = 'shadowrun-6e') => bookFrom({
  title, game, kind: 'OTHER', language: 'en', colour: '#3a3a44', without: 'words', parts: [filled('Maps', ['The harbour', 'The hill'])],
})

/** About as long as a small rulebook, and with pictures that make it too large for one piece. */
export const thickBook = (title: string) => bookFrom({
  title, game: 'shadowrun-6e', kind: 'RULES', language: 'en', colour: '#24432f', parts: [
    { title: 'Holding on', sections: [
      { heading: 'Tidewrestling', text: 'Tidewrestling is how two people argue on a wet pier. Both take hold of the same rope, and whoever looks at the water first lets go.' },
      { heading: 'Prices of the ropewalk', kind: 'TABLE', text: 'Everything here is paid in knots.', rows: [['Rope', 'Price', 'Holds'], ['Marshline', '3 knots', 'One quarrel'], ['Bellcord', '9 knots', 'Two quarrels'], ['Nightcable', '27 knots', 'A family']] },
    ] },
    { title: 'Those below the pier', sections: [
      { heading: 'Brinewarden', kind: 'CREATURE', text: 'Initiative 7 + 2D6. Defense Rating: 9. Skills: Listening 5. Condition Monitor 11. It counts the boats at night, and is never wrong by more than one.' },
    ] },
    ...['Morning', 'Noon', 'Evening', 'Night', 'Winter'].map((time): Part => ({
      title: `${time} at the ropewalk`,
      sections: Array.from({ length: 11 }, (_, index): Section => ({ heading: `${time} watch ${index + 1}`, text: `What happens in watch ${index + 1} is written down in the ledger. ${FILLER[index % FILLER.length]}`, ...(index % 4 === 0 && { picture: true }) })),
    })),
  ],
})

let written: TestBook[] | undefined
/** In the order of the shelf. */
export const testBooks = () => (written ??= WRITTEN.map(bookFrom))

export const wordsOfText = wordsIn

export const coverPicture = ({ title, colour }: Pick<TestBook, 'title' | 'colour'>) => {
  const lines = wrap(title, 52, WIDTH - 2 * EDGE)
  const text = lines.map((line, index) => `<text x="54" y="${160 + index * 58}">${line.replace(/&/g, '&amp;')}</text>`).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="504" height="720" viewBox="0 0 504 720"><defs><linearGradient id="g" x2=".4" y2="1"><stop stop-color="${colour}"/><stop offset="1" stop-color="#120c0a"/></linearGradient></defs><rect width="504" height="720" fill="url(#g)"/><circle cx="330" cy="560" r="190" fill="none" stroke="#f3e3bd" stroke-opacity=".35" stroke-width="26"/><circle cx="330" cy="560" r="96" fill="#f3e3bd" fill-opacity=".85"/><rect y="470" width="504" height="6" fill="#f3e3bd"/><g fill="#fff8ea" font-family="Georgia,serif" font-weight="700" font-size="52">${text}</g></svg>`
}
