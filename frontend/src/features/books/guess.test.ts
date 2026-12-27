import { guessFrom, titleFrom } from './guess'

const usual = { game: 'shadowrun-6e', language: 'en' } as const

test.each([
  ['the_lantern_road.pdf', 'The Lantern Road'],
  ['TheLanternRoad.pdf', 'The Lantern Road'],
  ['the-lantern-road-v1.2-final.pdf', 'The Lantern Road'],
  ['THE LANTERN ROAD (2024) (1).pdf', 'The Lantern Road'],
  ['Lamps & Oil [scan OCR] 48MB.PDF', 'Lamps & Oil'],
  ['20240112 - Harbour Rules.pdf', 'Harbour Rules'],
  ['Ärger im Hafen.pdf', 'Ärger im Hafen'],
  ['final.pdf', 'Final'],
  ['LMP_5.2.1.pdf', 'LMP 5.2.1'],
  ['THE LMP OF LANTERNS.pdf', 'The LMP of Lanterns'],
])('the file %s is offered as %s', (name, title) => {
  expect(titleFrom(name)).toBe(title)
})

test.each([
  ['Shadowrun - Harbour Gear.pdf', 'shadowrun-6e', 'EQUIPMENT'],
  ['paranoia_missions.pdf', 'paranoia-perfect', 'ADVENTURE'],
  ['Draw Steel Monsters.pdf', 'draw-steel', 'CREATURES'],
  ['5e Lantern Rulebook.pdf', 'fifth-edition', 'RULES'],
  ['D&D Lantern Bestiary.pdf', 'fifth-edition', 'CREATURES'],
])('%s belongs to %s and is about %s', (name, game, kind) => {
  expect(guessFrom(name, usual)).toMatchObject({ game, kind })
})

test('a name that says nothing leaves the choice to what is usual', () => {
  expect(guessFrom('lantern.pdf', { game: 'draw-steel', language: 'nl' })).toEqual({ title: 'Lantern', game: 'draw-steel', kind: 'OTHER', language: 'nl' })
})

test.each([
  ['Das Regelwerk der Laternen.pdf', 'de'],
  ['Le livre des lanternes.pdf', 'fr'],
  ['Manuale delle lanterne.pdf', 'it'],
  ['Reglas de los faroles.pdf', 'es'],
  ['Livro das lanternas.pdf', 'pt'],
  ['Het boek van de lantaarns.pdf', 'nl'],
  ['The Book of Lanterns.pdf', 'en'],
])('%s is written in %s', (name, language) => {
  expect(guessFrom(name, { ...usual, language: 'en' }).language).toBe(language)
})
