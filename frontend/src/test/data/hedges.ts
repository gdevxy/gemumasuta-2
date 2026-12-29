import type { CombatProfile, Game, GameKey, Person, Scene, Session, World } from '../../api/contract'

/** A game nobody plays, for everything the four games do not have: two kinds of damage, and a track that puts nobody out. */
export const hedges: Game = {
  key: 'hedges', name: 'Hedge Duels', setting: 'Gardeners who settle everything with shears.', checkedAgainstRulebook: false,
  sheet: [{ label: 'Who they are', fields: [{ key: 'skin', label: 'Skin', kind: 'NUMBER', options: [], least: 1, most: 20 }] }],
  turnOrder: 'CALLED',
  words: { player: 'gardener', players: 'gardeners', gameMaster: 'host', mission: 'call', badlyHurt: 'wilting' },
  battlefield: {
    measure: { unit: 'm', perSquare: 1, straightDiagonals: false }, conditions: ['Tangled', 'Muddy'],
    scenery: { moods: ['STREET', 'INTERIOR'], grounds: ['TILE'], things: ['TABLE', 'BUSH'] },
    areas: [{ name: 'Spray', shape: 'CIRCLE', size: 4, width: 1 }], pool: null,
  },
}

const grades = { lighter: 'Bruises', graver: 'Wounds', lighterHalved: true }
const empty = (count: number) => Array.from({ length: count }, () => '')

export const hedgeProfile = (_: GameKey, sheet: Record<string, string>): CombatProfile => {
  const skin = Number(sheet.skin ?? 5)
  return {
    tracks: [
      { key: 'skin', label: 'Skin', levels: empty(skin), outAt: skin, badlyHurtAt: skin, grades, decides: true },
      { key: 'nerve', label: 'Nerve', levels: empty(3), outAt: 3, badlyHurtAt: 3, grades, decides: false },
      { key: 'hat', label: 'Hat', levels: ['Dusty', 'Dented', 'Gone'], outAt: 3, badlyHurtAt: 3, decides: false },
    ],
    initiative: null, numbers: [{ label: 'Tune', value: 'Low' }], space: 1, squad: false,
  }
}

const person = (id: string, name: string, skin: number): Person => ({
  id, name, role: 'Keeps the north beds', group: false, wants: 'A straight edge', fears: 'Moss', look: 'Green gloves.', voice: 'Dry.',
  hello: 'Mind the roses.', ask: [], push: [], never: '', sheet: { skin: String(skin) }, skills: [], attacks: [{ name: 'Shears', effect: '3 Wounds' }], gear: '',
  source: null, portraitId: null, version: 1,
})

const scene = (id: string, name: string, more: Partial<Scene>): Scene => ({
  id, name, place: 'Behind the old greenhouse', mood: 'STREET', atmosphere: null,
  readAloud: ['The hedge is taller than yesterday.', 'Somebody has already been cutting.'], lookCloser: [], notes: [], people: ['ivy', 'moss'], secrets: [], moments: [],
  fight: null, pictureId: null, version: 1, ...more,
})

export const hedgeWorld: World = {
  campaign: { id: 'hedge-row', game: hedges.key, title: 'The North Beds', premise: '', tone: '', language: 'en', players: ['Ana', 'Ben'], version: 1 },
  people: [person('ivy', 'Ivy Thorne', 5), person('moss', 'Old Moss', 8)], secrets: [], facts: [],
}

export const hedgeSession: Session = {
  id: 'hedge-row-1', campaignId: 'hedge-row', number: 1, title: 'First cut', recap: '', opening: 'It rained all night.', timeline: [], version: 1,
  scenes: [
    scene('hedge-gate', 'The gate', {}),
    scene('hedge-maze', 'The middle of the maze', {
      fight: {
        name: 'Shears at dawn', begin: '', plan: '', twist: '', endings: [],
        map: { width: 12, height: 8, ground: 'TILE', pieces: [], rooms: [], pictureId: null },
        foes: [{ personId: 'ivy', name: 'Ivy Thorne', x: 5, y: 3 }, { personId: 'moss', name: 'Old Moss', x: 6, y: 3 }], playerSpots: [{ x: 1, y: 3 }, { x: 1, y: 5 }],
      },
    }),
  ],
}

/** The story as a game with this key would have it, so that any face can wear it. */
export const hedgeStoryIn = (key: GameKey) => {
  const world = structuredClone(hedgeWorld)
  world.campaign.game = key
  return { game: { ...hedges, key }, world, session: structuredClone(hedgeSession) }
}
