import type { CombatProfile, Game, GameKey, NewSession, Person, SceneDraft, Session, World } from '../../api/contract'
import nightMill from '../../../../src/main/resources/samples/the-night-mill.json' with { type: 'json' }
import nineSaints from '../../../../src/main/resources/samples/nine-saints.json' with { type: 'json' }
import type visitorsBook from '../../../../src/main/resources/samples/visitors-book.json'
import games from './fantasyGames.json' with { type: 'json' }

type Told = typeof nightMill | typeof nineSaints | typeof visitorsBook

/** What the backend answers for these games. */
export const fantasyGames = games as Game[]

const peopleOf = ({ campaign }: Told) => campaign.people.map((person) => ({ ...person, portraitId: null, source: null, version: 1 }) as unknown as Person)

const scenesOf = ({ session }: Told) => session.scenes.map(({ fight, ...scene }) => ({
  ...scene,
  fight: fight && { ...fight, foes: fight.foes.map(({ person, ...foe }) => ({ ...foe, personId: person })) },
}) as SceneDraft)

const worldOf = (told: Told): World => {
  const { title, premise, tone, players, secrets } = told.campaign
  return { campaign: { id: told.key, game: told.game as GameKey, title, premise, tone, language: null, players, version: 1 }, people: peopleOf(told), secrets, facts: [] }
}

const sessionOf = (told: Told): Session => {
  const { title, recap, opening, timeline } = told.session
  return {
    id: `${told.key}-1`, campaignId: told.key, number: 1, title, recap, opening, timeline, version: 1,
    scenes: scenesOf(told).map((scene, index) => ({ ...scene, id: `${told.key}-scene-${index + 1}`, pictureId: null, version: 1 })),
  }
}

export const nextSessionOf = ({ title, recap, opening, timeline, scenes }: Session): NewSession => ({ title, recap, opening, timeline, scenes })

/** A ready-made story of the backend, and what copying it gives. */
export const storyOf = (told: Told) => ({
  sample: { key: told.key, game: told.game as GameKey, title: told.session.title, line: told.line, language: 'en' as const }, world: worldOf(told), session: sessionOf(told),
})

export const fantasyStories = [nightMill, nineSaints].map(storyOf)

const pool = (key: string, label: string, outAt: number, badlyHurtAt = Math.ceil(outAt / 2)) => ({ key, label, levels: [], outAt, badlyHurtAt })
const SPACES: Record<string, number> = { Large: 2, Huge: 3, Gargantuan: 4, 2: 2, 3: 3, 4: 4, 5: 5 }

export const fantasyProfile = (game: GameKey, sheet: Record<string, string>): CombatProfile | null => {
  const space = SPACES[sheet['size'] ?? ''] ?? 1
  if (game === 'fifth-edition') {
    return {
      tracks: [pool('hitPoints', 'Hit points', Number(sheet['hitPoints'] ?? 10))],
      initiative: { base: Math.floor((Number(sheet['dexterity'] ?? 10) - 10) / 2), dice: 1, sides: 20, together: true },
      numbers: [{ label: 'Armor Class', value: sheet['armorClass'] ?? '10' }], space, squad: false,
    }
  }
  if (game === 'draw-steel') {
    const squad = sheet['organization'] === 'Minion'
    const stamina = Number(sheet['stamina'] ?? 20)
    return { tracks: [pool('stamina', 'Stamina', stamina, squad ? stamina : undefined)], initiative: null, numbers: [{ label: 'Free strike', value: sheet['freeStrike'] ?? '1' }], space, squad }
  }
  return null
}
