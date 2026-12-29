import type { BookAnswer, Find, GameKey, PersonDraft } from '../../api/contract'

/** What an assistant says about the books of the tests. All of it is as invented as they are. */
interface Place { book: string; heading: string }
type FindInBook = Omit<Find, 'id' | 'page' | 'kept'> & { from: Place | null }
interface Told { answer: Omit<BookAnswer, 'pages'>; places: Place[]; finds: FindInBook[]; creatures: Record<string, Partial<PersonDraft>> }

const at = (book: string) => (heading: string): Place => ({ book, heading })
const lantern = at('The Lantern Road')
const harbour = at('Harbour Creatures')
const forms = at('Forms and How to Fear Them')
const mill = at("The Miller's Handbook")
const bridges = at('Bridges and How to Hold Them')
const ledger = at('The Household Ledger')

const TOLD: Record<GameKey, Told> = {
  'shadowrun-6e': {
    places: [lantern('Grappling'), lantern('Breaking free'), lantern('Lamps lost in a struggle')],
    answer: {
      answer: 'Take hold of a sleeve, then both sides count their lamps. Whoever has more holds on.',
      steps: [
        { text: 'Put a hand on their sleeve.', pages: [0] },
        { text: 'Both sides count the lamps they still have.', pages: [0] },
        { text: 'The one with fewer may only talk until somebody lets go.', pages: [0] },
      ],
      rolls: [{ who: 'Whoever grabs', roll: 'Lamps', against: 'Lamps of the other', pages: [0] }],
      table: { head: ['Lamps lost', 'Price', 'Who pays'], rows: [['1', 'A round of soup', 'Whoever began'], ['2', 'Two favours', 'Whoever lost'], ['3 or more', 'The harbour asks', 'Everybody']], pages: [2] },
      exceptions: [{ text: 'Held by two at once, you need a friend with a lamp of their own to get away.', pages: [1] }],
    },
    finds: [
      { name: 'Broken lamp', amount: '1', about: 'Still warm. Worth a round of soup to the right person.', from: lantern('Lamps lost in a struggle') },
      { name: 'Net knots', amount: '3', about: 'Tied by something with more than two hands.', from: harbour('Net mother') },
      { name: 'Cold credstick', amount: '1', about: 'Eleven nuyen, and a sticker of a smiling fish.', from: null },
      { name: 'Ferry ticket', amount: '2', about: 'One way, for tonight. The second one has a name on it.', from: null },
    ],
    creatures: {
      'Lamp eater': { role: 'A hungry thing that lives on light', look: 'Size of a dog, sound of a kettle, three lamps glowing in its belly.', voice: 'It hisses like steam, and stops when somebody laughs.', hello: 'Fffffff.', wants: 'One more lamp', fears: 'Laughter', sheet: { body: '4', agility: '6', reaction: '6', strength: '3', willpower: '2', armor: '2', initiativeDice: '1' }, attacks: [{ name: 'Hot belly', effect: '3, and one lamp goes out' }], gear: 'Three lamps' },
      'Net mother': { role: 'She mends what others tear', look: 'Many arms, and a needle in every one of them.', voice: 'Slow, and never quite finished.', hello: 'Hold still, dear, you have a hole.', wants: 'Something to mend', fears: 'Scissors', sheet: { body: '7', agility: '2', strength: '7', willpower: '9', armor: '4', initiativeDice: '1' }, attacks: [{ name: 'Net', effect: 'Holds until somebody cuts it' }], gear: 'A needle, a net' },
      'Rope rat': { role: 'It steals knots', group: true, look: 'Thin as string, with a bow for a tail.', voice: 'Quick little clicks.', hello: 'Tk tk tk.', wants: 'Your shoelaces', fears: 'Buttons', sheet: { body: '1', agility: '8', reaction: '8', armor: '0', initiativeDice: '2' }, attacks: [{ name: 'Untie', effect: 'Whatever was tied is not' }], gear: 'Eleven knots' },
    },
  },
  'paranoia-perfect': {
    places: [forms('Grappling with a form'), forms('Colours of ink')],
    answer: {
      answer: 'On a Tuesday you may grapple with a form. It wins, and you thank it.',
      steps: [
        { text: 'Make sure that it is Tuesday.', pages: [0] },
        { text: 'Choose the ink that belongs to your cheerfulness.', pages: [1] },
        { text: 'Lose, visibly delighted.', pages: [0] },
      ],
      rolls: [{ who: 'The citizen', roll: 'Moxie', against: 'The form', pages: [0] }],
      table: { head: ['Ink', 'Means', 'Allowed'], rows: [['Yellow', 'Delighted', 'Yes'], ['Grey', 'Honest', 'No']], pages: [1] },
      exceptions: [{ text: 'Any other day counts as reading.', pages: [0] }],
    },
    finds: [
      { name: 'Grey ink', amount: '1 bottle', about: 'Half empty. Somebody was honest, more than once.', from: forms('Colours of ink') },
      { name: 'Applause voucher', amount: '2', about: 'Good for ten seconds each. Not on Tuesdays.', from: null },
      { name: 'Spare smile', amount: '1', about: 'Made of rubber. Fits nobody.', from: null },
    ],
    creatures: {
      'Stamp hound': { role: 'It approves things by biting them', look: 'A dog-shaped cabinet on four squeaky wheels.', voice: 'A thump, then a satisfied ding.', hello: 'APPROVED.', wants: 'A signature', fears: 'Carbon paper', sheet: { clearance: 'Orange', violence: '3', brains: '1', chutzpah: '4', mechanics: '2', moxie: '5' }, attacks: [{ name: 'Stamp', effect: 'Hurt, and officially so' }], gear: 'One very wet stamp' },
    },
  },
  'fifth-edition': {
    places: [mill('Grappling a sack'), mill('What the stones grind')],
    answer: {
      answer: 'Use both hands and give up some dignity. The sack has already decided how it ends.',
      steps: [
        { text: 'Put down whatever you are holding.', pages: [0] },
        { text: 'Take the sack with both hands.', pages: [0] },
        { text: 'Look at the stones to learn its mood.', pages: [1] },
      ],
      rolls: [{ who: 'Whoever lifts', roll: 'Dignity', against: 'Weight of the sack', pages: [0] }],
      table: { head: ['Turns', 'Flour', 'Mood'], rows: [['9', 'White', 'Calm'], ['10', 'Grey', 'Worried']], pages: [1] },
      exceptions: [{ text: 'After the tenth turn nobody should be holding a sack.', pages: [1] }],
    },
    finds: [
      { name: 'Grey flour', amount: '1 pouch', about: 'From the tenth turn. It moves a little when nobody looks.', from: mill('What the stones grind') },
      { name: 'Copper coins', amount: '14', about: 'Rubbed smooth on one side.', from: null },
      { name: 'Unsent letter', amount: '1', about: 'To a sister in the next valley. It ends in the middle of a word.', from: null },
    ],
    creatures: {
      'Flour ghost': { role: 'It can be seen when somebody sneezes', look: 'A white outline that is always just leaving.', voice: 'Dry, and very polite.', hello: 'Bless you.', wants: 'To be swept up at last', fears: 'Rain', sheet: { size: 'Medium', strength: '3', dexterity: '15', armorClass: '12', hitPoints: '22', speed: '30 ft.' }, attacks: [{ name: 'Cold dust', effect: '+4, 5 cold' }], gear: '' },
    },
  },
  'draw-steel': {
    places: [bridges('Grappling on a bridge'), bridges('Stone toad')],
    answer: {
      answer: 'Grab and hold on. Whoever lets go first loses, and has to apologise to the river.',
      steps: [
        { text: 'Say your promise to the river out loud.', pages: [0] },
        { text: 'Grab them, and do not let go.', pages: [0] },
        { text: 'Whoever lets go says sorry, wet or dry.', pages: [0] },
      ],
      rolls: [{ who: 'Whoever holds', roll: 'Might', against: 'Agility of the other', pages: [0] }],
      table: null,
      exceptions: [{ text: 'A stone toad under the bridge counts as nobody letting go.', pages: [1] }],
    },
    finds: [
      { name: 'Toad stone', amount: '1', about: 'Heavier than it looks, and proud of it.', from: bridges('Stone toad') },
      { name: 'Toll coins', amount: '9', about: 'One for each saint. The ninth is wood.', from: null },
      { name: 'Wet marching orders', amount: '1', about: 'Only the word "before" can still be read.', from: null },
    ],
    creatures: {
      'Stone toad': { role: 'It sits where the bridge is weakest', look: 'A boulder with an opinion.', voice: 'One deep word at a time.', hello: 'No.', wants: 'To be admired', fears: 'Being moved', sheet: { size: '2', organization: 'Platoon', role: 'Brute', level: '1', might: '3', agility: '-1', stamina: '40', speed: '1', stability: '9', freeStrike: '4' }, attacks: [{ name: 'Sit down', effect: '7 damage, and they stay there' }], gear: '' },
    },
  },
  'vampire-5e': {
    places: [ledger('Grappling with the silver'), ledger('What the bells mean')],
    answer: {
      answer: 'Take a soft cloth and the whole night. In the morning one spoon is missing.',
      steps: [
        { text: 'Count the spoons.', pages: [0] },
        { text: 'Polish them one by one, without looking up.', pages: [0] },
        { text: 'If a bell rings, count its strokes first.', pages: [1] },
      ],
      rolls: [{ who: 'Whoever polishes', roll: 'Patience', against: 'The silver', pages: [0] }],
      table: { head: ['Strokes', 'Room', 'Haste'], rows: [['1', 'The library', 'None'], ['3', 'The attic', 'Do not go']], pages: [1] },
      exceptions: [{ text: 'At three strokes nobody has to answer.', pages: [1] }],
    },
    finds: [
      { name: 'Small brass bell', amount: '1', about: 'It has no clapper, and has been answered anyway.', from: ledger('What the bells mean') },
      { name: 'Visiting card', amount: '1', about: 'The name has been scratched out with great care.', from: null },
      { name: 'Teaspoon', amount: '1', about: 'Silver, wrapped in a handkerchief.', from: null },
    ],
    creatures: {
      'Curtain moth': { role: 'It eats only what is forgotten', look: 'The colour of old velvet, and just as quiet.', voice: 'A rustle that sounds like a question.', hello: 'Is anybody using this?', wants: 'A coat nobody misses', fears: 'Spring cleaning', sheet: { kind: 'Mortal', strength: '1', dexterity: '2', stamina: '1', health: '4', willpower: '6' }, attacks: [{ name: 'Dust', effect: '1, and a sneeze' }], gear: '' },
    },
  },
}

export const nobodyYet: PersonDraft = {
  name: '', role: '', group: false, wants: '', fears: '', look: '', voice: '', hello: '', ask: [], push: [], never: '', sheet: {}, skills: [], attacks: [], gear: '',
}

export const isAboutThings = (prompt: string) => /\b(find|finds|bod(y|ies)|pockets|carr(y|ies|ying)|on (him|her|them|it))\b/i.test(prompt)

export const isExplained = (question: string) => /gra?p+l|hold/i.test(question)

export function fromBooksOf(game: GameKey): Told {
  const told = TOLD[game]
  if (!told) throw new Error(`No books of ${game}`)
  return told
}
