import { GAMES } from '@/faces'
import { guessFrom, titleFrom } from './guess'

const usual = { game: 'shadowrun-6e', games: GAMES, language: 'en' } as const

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
  ['Draw Steel for 5e Players.pdf', 'draw-steel', 'OTHER'],
])('%s belongs to %s and is about %s', (name, game, kind) => {
  expect(guessFrom(name, usual)).toMatchObject({ game, kind })
})

test.each([
  ['Vampire The Masquerade 5th Edition.pdf', 'vampire-5e'],
  ['vampire_the_masquerade_5e_core_rulebook.pdf', 'vampire-5e'],
  ['Vampire - The Masquerade (Fifth Edition).pdf', 'vampire-5e'],
  ['VampireTheMasquerade.pdf', 'vampire-5e'],
  ['Vampire la Mascarade 5e.pdf', 'vampire-5e'],
  ['Vampire V5 Corebook.pdf', 'vampire-5e'],
  ['VtM5e.pdf', 'vampire-5e'],
  ['V5 Players Guide.pdf', 'vampire-5e'],
  ['The Vampire of Lantern Hill 5e.pdf', 'fifth-edition'],
  ['Lantern Rulebook 5th Edition v5.pdf', 'fifth-edition'],
  ['Vampire Fifth Edition Core.pdf', 'vampire-5e'],
  ['Vampire - 5e Core.pdf', 'vampire-5e'],
  ['Vampire Chicago by Night 5th Edition.pdf', 'vampire-5e'],
  ['Camarilla 5th Edition.pdf', 'vampire-5e'],
  ['Vampiro 5e Libro Basico.pdf', 'vampire-5e'],
  ['V5 Camarilla.pdf', 'vampire-5e'],
  ['V5-Core.pdf', 'vampire-5e'],
  ['V5 Quickstart.pdf', 'vampire-5e'],
  ['Vampire Companion.pdf', 'vampire-5e'],
  ['Vampire 5 Edition.pdf', 'vampire-5e'],
  ['Vampiro V5.pdf', 'vampire-5e'],
  ['VtMV5Core.pdf', 'vampire-5e'],
  ['VtM Sabbat.pdf', 'vampire-5e'],
  ['20240112 - V5 Core.pdf', 'vampire-5e'],
  ['SRD v5 Core.pdf', 'fifth-edition'],
  ['D&D V5 Core Rules.pdf', 'fifth-edition'],
  ['Dungeon Masters Guide v5 Core.pdf', 'fifth-edition'],
  ['DnD Vampire Player Race.pdf', 'fifth-edition'],
  ['Vampire 5e Monster Supplement.pdf', 'fifth-edition'],
  ['Curse of the Vampire 5e.pdf', 'fifth-edition'],
  ['The Masquerade of Lantern Hill 5e.pdf', 'fifth-edition'],
])('%s belongs to %s, whatever edition it is', (name, game) => {
  expect(guessFrom(name, usual).game).toBe(game)
})

test.each(['Homebrew v5 Players.pdf', 'Vampires 5e.pdf'])('%s could be several games, so it belongs to the usual one', (name) => {
  expect(GAMES.map((game) => guessFrom(name, { ...usual, game }).game)).toEqual(GAMES)
})

test('a book never belongs to a game that is not offered', () => {
  const offered = GAMES.filter((game) => game !== 'vampire-5e')
  expect(guessFrom('Vampire The Masquerade.pdf', { ...usual, games: offered }).game).toBe('shadowrun-6e')
})

test('a book is never taken for one of a game that has no new stories', () => {
  const games = GAMES.filter((game) => game !== 'paranoia-perfect')
  expect(guessFrom('Paranoia Missions.pdf', { ...usual, games }).game).toBe('shadowrun-6e')
})

test('a name that says nothing leaves the choice to what is usual', () => {
  expect(guessFrom('lantern.pdf', { game: 'draw-steel', games: GAMES, language: 'nl' })).toEqual({ title: 'Lantern', game: 'draw-steel', kind: 'OTHER', language: 'nl' })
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
