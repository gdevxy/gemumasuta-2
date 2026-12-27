import { inkOf, isUnnamed, partsOfTelling, passagesOf, saidBy, voicesOf } from './passages'

const person = (name: string) => ({ id: name, name })
const alicia = person('Alicia Serrano')
const kade = person('Dr. Lenora Kade')
const tobias = person('Tobias Hensley')
const bud = person('Bud-G-ETS')
const elias = person('Elías « Sombra » Vaca')
const everyone = [alicia, kade, tobias, bud, elias]
const read = (...paragraphs: string[]) => passagesOf(paragraphs, [alicia], everyone)
const readOne = (paragraph: string) => {
  const [passage] = read(paragraph)
  if (!passage) throw new Error('No passage')
  return passage
}

it.each([
  ['Alicia : « Il y a un convoi. »', alicia, ''],
  ['Alicia (sans lever la tête) : « Bienvenue. »', alicia, 'sans lever la tête'],
  ['Dr. Kade : (Fatiguée) « Nat... ? »', kade, 'Fatiguée'],
  ['Dr. Kade: "Bien. On a 2 minutes."', kade, ''],
  ['Ping du decker — Tobias : « Maintenant. »', tobias, ''],
  ['Bud-G-ETS: You are early.', bud, ''],
  ['Elias Vaca : « Enfin. »', elias, ''],
])('knows who says %s', (text, speaker, manner) => {
  expect(read(text)[0]).toMatchObject({ kind: 'speech', speaker: { person: speaker }, manner })
})

it('keeps the name of a speaker nobody knows', () => {
  expect(read('Le garde : « Halte ! »')[0]).toMatchObject({ kind: 'speech', speaker: { name: 'Le garde', person: null } })
})

it('does not choose between two people of the same name', () => {
  const [passage] = passagesOf(['Serrano: "Yes."'], [], [alicia, person('Luis Serrano')])
  expect(passage?.speaker).toEqual({ name: 'Serrano', person: null })
})

it('lets the same person go on after a stage direction, but not after the story moves on', () => {
  const passages = read('Alicia : « Approchez. »', '(Elle fait un geste.)', '« Que s\'est-il passé ? »', 'La pluie tombe.', '« Qui est là ? »')
  expect(passages.map(({ kind, speaker }) => [kind, speaker?.name])).toEqual([
    ['speech', 'Alicia Serrano'], ['direction', undefined], ['speech', 'Alicia Serrano'], ['telling', undefined], ['speech', undefined],
  ])
})

it('sets apart what a speaker does from what they say', () => {
  expect(read('Dr. Kade : "Bien." (Elle branche son bras.)')[0]?.parts).toEqual([
    { text: '"Bien."', kind: 'spoken' }, { text: ' ', kind: 'told' }, { text: '(Elle branche son bras.)', kind: 'direction' },
  ])
})

it.each([
  "It's 14:31. The hall is at the very top.",
  'The sign on the door says: Evidence Room Zero. Go away.',
  "1. BOUM (Darren) : Une explosion arrache le mur.",
  'Arrivée au secteur MGP: vous attendez sur une petite place.',
])('does not take a colon for speech in: %s', (text) => {
  expect(read(text)[0]).toMatchObject({ kind: 'telling', speaker: null })
})

it('finds speech inside the telling, and leaves nicknames alone', () => {
  const spoken = (text: string) => partsOfTelling(text).filter(({ kind }) => kind === 'spoken').map((part) => part.text)
  expect(spoken('"Seven letters," he says. "Something you can\'t take back."')).toEqual(['"Seven letters,"', '"Something you can\'t take back."'])
  expect(spoken('Elías « Sombra » Vaca vous regarde.')).toEqual([])
})

it('never loses a character of what was written', () => {
  const texts = ['Une voix : « Protocole (rouge) en cours. » Puis "rien', '(Pause.) Il dit “oui.” (Fin)']
  for (const text of texts) expect(partsOfTelling(text).map((part) => part.text).join('')).toBe(text)
})

it('gives everyone who speaks a colour of their own', () => {
  const voices = voicesOf(read('Alicia : « Un. »', 'Tobias : « Deux. »', 'Alicia : « Trois. »'))
  expect([...voices]).toEqual([[alicia.id, 'var(--voice-1)'], [tobias.id, 'var(--voice-2)']])
})

it('colours what is typed without changing a character of it', () => {
  const texts = ['  Alicia (tout bas) : « Oui. » (Elle sort.) ', '(Pause.)', '', 'Alicia :', '« Non. »\n', 'La pluie : elle tombe. ']
  read(...texts).forEach((passage, index) => {
    expect(inkOf(texts[index] ?? '', passage).map(({ text }) => text).join('')).toBe(texts[index])
  })
  expect(inkOf('Alicia (bas) : « Oui. »', readOne('Alicia (bas) : « Oui. »')).filter(({ text }) => text.trim())).toEqual([
    { text: 'Alicia ', kind: 'name' }, { text: '(bas)', kind: 'direction' }, { text: ' : ', kind: 'name' }, { text: '« Oui. »', kind: 'spoken' },
  ])
})

it('names whoever says an unnamed line, the way the line is quoted', () => {
  const [unnamed, named] = [readOne('« Oui. »'), readOne('Alicia : « Oui. »')]
  expect([isUnnamed('« Oui. »', unnamed), isUnnamed('Alicia : « Oui. »', named)]).toEqual([true, false])
  expect(saidBy(alicia.name, '« Oui. »')).toBe('Alicia Serrano : « Oui. »')
  expect(saidBy(alicia.name, '"Yes."')).toBe('Alicia Serrano: "Yes."')
  expect(saidBy(elias.name, '« Oui. »')).toBe('Elías Vaca : « Oui. »')
  expect(read(saidBy(elias.name, '« Oui. »'))[0]?.speaker?.person).toBe(elias)
})

test.each([
  ['German', '„Komm herein.“'],
  ['Dutch', '„Kom binnen.”'],
  ['French', '« Entrez. »'],
  ['English', '“Come in.”'],
])('the quotes of %s end where the words do', (_, words) => {
  expect(partsOfTelling(`Mara: ${words} Es regnet weiter.`).map(({ text, kind }) => [text.trim(), kind])).toEqual([['Mara:', 'told'], [words, 'spoken'], ['Es regnet weiter.', 'told']])
  expect(passagesOf([`Mara: ${words}`], [], [])[0]?.speaker?.name).toBe('Mara')
})
