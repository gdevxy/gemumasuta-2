import type {
  AiProvider,
  AiSources,
  Area,
  PieceState,
  Battle,
  BookAnswer,
  BattleMap,
  Blow,
  Campaign,
  CampaignCard,
  Change,
  ChangeField,
  Combatant,
  Condition,
  ConnectedSignIn,
  Connection,
  ConnectionQuestion,
  CueDraft,
  Mood,
  Evening,
  Fact,
  Find,
  Game,
  GameKey,
  Id,
  Kept,
  Language,
  LastPlayed,
  Me,
  NewCampaign,
  NewSession,
  Outline,
  Person,
  PersonDraft,
  Player,
  Scene,
  SceneDraft,
  Secret,
  Session,
  SessionCard,
  SessionHead,
  Side,
  SignInOptions,
  SuggestedParts,
  Suggestion,
  SuggestionCard,
  TableView,
  World,
} from '../api/contract'
import { type Method, type Params, Raw, Refusal, type Route } from './answers'
import { fantasyStories } from './data/fantasy'
import { combatProfile as usualProfile, games as usualGames, samples } from './data/games'
import { afterLunch, lostProperty, perfectDay, reportThemselves, smileQuota, theFrownInquiry } from './data/paranoia'
import { berthNine, buyTheCompany, harmonFiles, morningAfter, theNinthFloor, tolliversFlat } from './data/shadowrun'
import { fromBooksOf, isAboutThings, isExplained, nobodyYet } from './data/fromBooks'
import { musicIdeas } from './data/music'
import { fakeLibrary } from './library'
import { struckOnPaper } from './twoKinds'

export interface FakeServerOptions {
  signedIn?: boolean
  signInOptions?: SignInOptions
  /** The ways to sign in that are connected, oldest first, or a server from before there could be several. */
  signIns?: ConnectedSignIn[] | 'unknown'
  /** The ending of each key that is kept. */
  keys?: Partial<Record<AiProvider, string>>
  /** Starts with the Shadowrun and the Paranoia story, or with nothing. */
  stories?: boolean
  /** What the server knows instead of the usual games. */
  games?: Game[]
  /** What a sheet means in those games. */
  combatProfile?: typeof usualProfile
  /** Starts with six books, with an empty shelf, or as a server that knows nothing about books. */
  books?: 'some' | 'none' | 'unknown'
  /** False for a server from before books were asked questions. */
  answers?: boolean
  /** False for a server from before stories had music. */
  music?: boolean
  /** False for a server from before scenes had pictures of their own. */
  scenePictures?: boolean
  /** False for a server from before players had a portrait. */
  portraitsOfPlayers?: boolean
  /** False for a server from before stories were pinned, played ones were noted, and ready-made ones named their language. */
  keepsLibrary?: boolean
  /** Bytes in a piece of a book that is sent. */
  pieceSize?: number
}

export interface FakeResponse {
  status: number
  contentType: string
  body: string
  /** Instead of `body`, for what is not text. */
  bytes?: Uint8Array<ArrayBuffer>
  headers?: Record<string, string>
}

/** What the assistant writes for games without drafts of their own is borrowed, their story is not. */
const draftsOf = (game: GameKey) => {
  const own = fantasyStories.find(({ world }) => world.campaign.game === game)
  return own ? { ...DRAFTS['shadowrun-6e'], world: own.world, session: own.session } : DRAFTS[game === 'paranoia-perfect' ? game : 'shadowrun-6e']
}

const onTheBody = {
  read: 'Everything they carried fits on one coat, spread out on the floor. It is less than you hoped, and one thing more than you expected.',
  lines: [], note: 'Whoever sent them will ask where these things are.',
}

const PUBLIC = ['/sign-in-options', '/sign-in/local', '/table/', '/pictures/']

const DRAFTS = {
  'shadowrun-6e': {
    scene: tolliversFlat,
    cue: buyTheCompany,
    moves: morningAfter,
    next: theNinthFloor,
    world: harmonFiles,
    session: berthNine,
    questions: [
      { question: 'What is really in the truck?', suggestions: ['A living man, asleep in ice', 'Evidence nobody wants to exist', 'Exactly what the manifest says'] },
      { question: 'Who is guarding it?', suggestions: ['A tired foreman, eleven shifts from his pension', 'A doctor who stopped asking', 'Three bored guards and a heater'] },
      { question: 'Why does it have to be tonight?', suggestions: ['At four it goes somewhere nobody can follow', 'The power is being cut', 'The client has run out of money'] },
      { question: 'And who makes all of this worse?', suggestions: ['The driver, who already sold the route', 'A shaman who wants it set free', 'A corporate cleaner, six hours early'] },
      { question: 'How should it feel when the sun comes up?', suggestions: ['Quiet, and a little ashamed', 'Like getting away with it', 'Like the start of a war'] },
    ],
    gaps: [
      { question: 'What if they never meet the doctor?', why: 'Only Dr. Venn knows how to wake Koh safely, and she is in one scene.', suggestion: 'The pod has a phone number on it, handwritten. Dr. Venn answers on the first ring.' },
      { question: 'What if they open the truck in the bar?', why: 'Nothing says what is in it before four in the morning.', suggestion: 'It is empty, scrubbed clean, with four bolts in the floor. Whatever goes in there stands upright.' },
      { question: 'Who pays them if Ines is dead?', why: 'She is the only one who promised money.', suggestion: 'The credstick is already in their hands, and the second half is in a locker under her father\'s name.' },
    ],
  },
  'paranoia-perfect': {
    scene: lostProperty,
    cue: reportThemselves,
    moves: afterLunch,
    next: theFrownInquiry,
    world: smileQuota,
    session: perfectDay,
    questions: [
      { question: 'What is perfectly fine, officially?', suggestions: ['Everyone is happy, and has been for 211 days', 'The food has always been that colour', 'There was never a fourth reactor'] },
      { question: 'Who signed the form?', suggestions: ['A Happiness Officer who wanted one day off', 'Someone two clearances above their fear', 'All of them, apparently'] },
      { question: 'What equipment will they have to return in one piece?', suggestions: ['A balloon', 'A very sensitive flamethrower', 'Each other'] },
      { question: 'Who is secretly being kind?', suggestions: ['The man who runs the pumps', 'A robot that used to be a coffee machine', 'Nobody has admitted it'] },
      { question: 'How should it end?', suggestions: ['With a promotion nobody wants', 'With a small fire and a large bin', 'With applause, briefly'] },
    ],
    gaps: [
      { question: 'What if nobody takes the balloon?', why: 'Three scenes assume that somebody is holding it.', suggestion: 'It follows them. It has been told to.' },
      { question: 'What if they report the sad citizens at once?', why: 'The story has no answer when they do exactly as they are told.', suggestion: 'The booth asks them to fill in thirty forms, by hand, in front of the thirty.' },
    ],
  },
}

/** Where a change is written, and what each cell of a row is there. A single text has no cells. */
const PLACES: Partial<Record<ChangeField, { key: string; cells?: string[] }>> = {
  TONE: { key: 'tone' },
  WANTS: { key: 'wants' },
  SECRET: { key: 'text' },
  TIMELINE: { key: 'timeline', cells: ['at', 'what'] },
  PLACE: { key: 'place' },
  MOOD: { key: 'mood' },
  READ_ALOUD: { key: 'readAloud', cells: [] },
  SCENE_PEOPLE: { key: 'people', cells: [] },
  LOOK_CLOSER: { key: 'lookCloser', cells: ['what', 'text'] },
}

function rewrite(target: object, { field, row, after }: Change) {
  const stored = target as Record<string, unknown>
  if (field === 'SHEET') {
    for (const [key = '', value] of after) stored.sheet = { ...(stored.sheet as object), [key]: value }
    return
  }
  if (field === 'ATMOSPHERE') {
    const [[time, season, weather] = []] = after
    stored.atmosphere = { time, season: season || null, weather: weather || null }
    return
  }
  const place = PLACES[field]
  if (!place) throw new Error(`The fake server cannot change ${field} yet`)
  const { key, cells } = place
  if (!cells) {
    stored[key] = after[0]?.[0]
    return
  }
  const entries = after.map((texts) => (cells.length === 0 ? texts[0] : Object.fromEntries(cells.map((cell, index) => [cell, texts[index]]))))
  stored[key] = row ? (stored[key] as unknown[]).map((entry, index) => (index === row.at ? entries[0] : entry)) : entries
}

const asSentence = (text: string) => (/[.!?"]$/.test(text) ? text : `${text}.`)

const copy = <T>(value: T): T => structuredClone(value)

const NAMES: Record<AiProvider, string> = { GEMINI: 'Gemini', OPENAI: 'OpenAI' }

/** Any key is accepted, apart from one that says it is wrong. */
function aiSources(keys: Partial<Record<AiProvider, string>>) {
  const providers = (['GEMINI', 'OPENAI'] as const).map((provider) => ({ provider, name: NAMES[provider], keyEnding: keys[provider] ?? null }))
  const connected = () => providers.filter(({ keyEnding }) => keyEnding !== null).map(({ provider }) => provider)
  const [first = null] = connected()
  const sources: AiSources = { providers, painting: first, writing: first }

  const setEnding = (provider: AiProvider, keyEnding: string | null) => {
    for (const one of providers) if (one.provider === provider) one.keyEnding = keyEnding
    const open = connected()
    const stillOpen = (chosen: AiProvider | null) => (chosen && open.includes(chosen) ? chosen : (open[0] ?? null))
    return Object.assign(sources, { painting: stillOpen(sources.painting), writing: stillOpen(sources.writing) })
  }
  return {
    sources,
    keep(provider: AiProvider, key: string) {
      if (key.includes('wrong')) throw new Refusal(422, `${NAMES[provider]} doesn't accept this key. Check that you copied all of it and that it may be used.`)
      return setEnding(provider, key.slice(-4))
    },
    remove: (provider: AiProvider) => setEnding(provider, null),
    choose(choice: Pick<AiSources, 'painting' | 'writing'>) {
      const open = connected()
      if ([choice.painting, choice.writing].some((chosen) => !chosen || !open.includes(chosen))) throw new Refusal(422, 'Add a key for it first.')
      return Object.assign(sources, choice)
    },
  }
}

const partyOf = (players: string[]): Player[] => players.map((name, index) => ({ id: `player-${index + 1}`, name, portraitId: null }))

/** A small in-memory stand-in for the backend that follows contract.ts. */
export function createFakeServer({
  signedIn = true,
  signInOptions = { providers: ['google', 'github', 'discord'], local: true },
  signIns = [{ provider: 'google', name: 'Robin', email: 'robin@example.org', since: '2026-03-02T18:00:00Z' }],
  keys = { GEMINI: '4f2a' },
  stories = true,
  games = usualGames,
  combatProfile = usualProfile,
  books,
  answers = true,
  music = true,
  scenePictures = true,
  portraitsOfPlayers = true,
  keepsLibrary = true,
  pieceSize,
}: FakeServerOptions = {}) {
  let me: Me | null = signedIn ? { id: 'gm-robin', name: 'Robin', email: 'robin@example.org', vignette: null, language: null } : null
  let ways = signIns === 'unknown' ? [] : copy(signIns)
  let nextId = 1
  let leftToday = 40
  const worlds = new Map<Id, World>(stories ? [harmonFiles, smileQuota, ...fantasyStories.map(({ world }) => world)].map((world) => [world.campaign.id, copy(world)]) : [])
  const sessions = new Map<Id, Session>(stories ? [berthNine, perfectDay, ...fantasyStories.map(({ session }) => session)].map((session) => [session.id, copy(session)]) : [])
  if (portraitsOfPlayers) for (const { campaign } of worlds.values()) campaign.party = partyOf(campaign.players)
  const evenings = new Map<Id, Evening>()
  const pinned = new Set<Id>()
  /** When each session was played last, or null for one from before anybody took note. */
  const played = new Map<Id, string | null>()
  const battles = new Map<Id, Battle>()
  const suggestions = new Map<Id, Suggestion>()
  const acted = new Map<Id, Set<Id>>()
  const turnsShown = new Map<Id, Id>()
  const firstSides = new Map<Id, Side>()
  /** Who of the story a combatant is. */
  const playedBy = new Map<Id, Id>()
  const steps = new Map<Id, { battle: Battle; done: Set<Id> }[]>()
  const failures: { method: Method; path: RegExp; status: number; detail?: string; times: number }[] = []
  const delays: { path: RegExp; milliseconds: number }[] = []
  const requests: { method: Method; path: string; body: unknown }[] = []

  /** Pictures that were sent, by their id. */
  const pictures = new Map<Id, Uint8Array<ArrayBuffer>>()

  const ai = aiSources(keys)
  const library = fakeLibrary({ books, pieceSize })

  const newId = (kind: string) => `${kind}-new-${nextId++}`

  /** `question` is what is waiting for an answer, or null once it has one. */
  const connecting: { connections: Connection[]; question: ConnectionQuestion | null } = {
    connections: [],
    question: { assistant: 'Claude', host: 'claude.ai', onThisComputer: false },
  }

  function known<T>(items: Map<Id, T>, id: Id | undefined): T {
    const item = items.get(id ?? '')
    if (item === undefined) throw new Refusal(404, 'Unknown')
    return item
  }
  function among<T extends { id: Id }>(items: T[], id: Id | undefined): T {
    const item = items.find((candidate) => candidate.id === id)
    if (!item) throw new Refusal(404, 'Unknown')
    return item
  }
  function current(stored: { version: number }, sent: { version: number }) {
    if (stored.version !== sent.version) throw new Refusal(409, 'Stale version')
  }
  const notePlayed = (evening: Evening) => {
    played.set(evening.sessionId, new Date().toISOString())
    return evening
  }
  function lastPlayed(): LastPlayed[] {
    if (!keepsLibrary) throw new Refusal(404, 'No such endpoint')
    const latestFirst = [...played].filter(([session]) => sessions.has(session)).sort(([, one], [, other]) => (other ?? '').localeCompare(one ?? ''))
    const stories = new Map<Id, LastPlayed>()
    for (const [sessionId, at] of latestFirst) {
      const { campaignId } = known(sessions, sessionId)
      if (!stories.has(campaignId)) stories.set(campaignId, { campaignId, sessionId, at })
    }
    return [...stories.values()]
  }
  const eveningById = (id: Id | undefined) => {
    const evening = [...evenings.values()].find((candidate) => candidate.id === id)
    if (!evening) throw new Refusal(404, 'Unknown')
    return evening
  }
  const playing = (id: Id | undefined) => notePlayed(eveningById(id))
  const gameOf = (sessionId: Id) => known(worlds, known(sessions, sessionId).campaignId).campaign.game
  const written = (scene: SceneDraft): Scene => ({ ...copy(silent), ...copy(scene), id: newId('scene'), pictureId: null, version: 1 })

  /** What a story and a scene have before anybody chose music. */
  const silent = music ? { music: [] } : {}
  for (const { campaign } of worlds.values()) Object.assign(campaign, { ...copy(silent), ...campaign })
  for (const { scenes } of sessions.values()) for (const scene of scenes) Object.assign(scene, { ...copy(silent), ...scene })

  function addWorld({ people, secrets, ...head }: NewCampaign): World {
    const world: World = {
      campaign: { ...copy(silent), ...head, ...(portraitsOfPlayers && { party: partyOf(head.players) }), id: newId('campaign'), version: 1 },
      people: people.map((person) => ({ ...copy(person), portraitId: null, source: person.source ?? null, version: 1 })),
      secrets: copy(secrets),
      facts: [],
    }
    worlds.set(world.campaign.id, world)
    return world
  }
  function addSession(campaignId: Id, { scenes, ...head }: NewSession): Session {
    const number = [...sessions.values()].filter((session) => session.campaignId === campaignId).length + 1
    const session: Session = { ...copy(head), id: newId('session'), campaignId, number, scenes: scenes.map(written), version: 1 }
    sessions.set(session.id, session)
    return session
  }

  const changesOf = ({ changed }: Suggestion) => changed.flatMap(({ changes }) => changes)
  const titleOf = (count: number) => (count === 1 ? '1 change' : `${count} changes`)
  const cardOf = (suggestion: Suggestion): SuggestionCard => cardWith(suggestion, changesOf(suggestion).length)
  const cardWith = ({ id, kind, from, at, game, campaignId, language, story, session, people, secrets, scenes, changed }: Suggestion, changes: number): SuggestionCard => ({
    id, kind, from, at, game, campaignId, language,
    title: { STORY: story?.title, SESSION: session?.title, SCENE: scenes[0]?.name, PERSON: people[0]?.name, CHANGES: titleOf(changes) }[kind] ?? '',
    story: worlds.get(campaignId ?? '')?.campaign.title ?? null,
    people: people.length, secrets: secrets.length, scenes: scenes.length,
    changes, about: [...new Set(changed.map(({ subject, name }) => ({ STORY: 'the story itself', SECRET: 'a secret', PERSON: name, SESSION: name, SCENE: name })[subject]))],
  })

  function keepChanges(id: Id | undefined, sent: { changes: Id[]; seen: number }): Kept {
    const suggestion = known(suggestions, id)
    const world = known(worlds, suggestion.campaignId ?? undefined)
    if (sent.seen !== suggestion.seen) throw new Refusal(409, 'Stale version')
    if (sent.changes.length === 0) throw new Refusal(422, 'Choose at least one change to keep')
    const touched = suggestion.changed.filter(({ changes }) => changes.some((change) => sent.changes.includes(change.id)))
    for (const thing of touched) {
      const target = {
        STORY: () => world.campaign,
        PERSON: () => among(world.people, thing.id),
        SECRET: () => among(world.secrets, thing.id),
        SESSION: () => known(sessions, thing.id),
        SCENE: () => among(known(sessions, thing.sessionId ?? undefined).scenes, thing.id),
      }[thing.subject]()
      for (const change of thing.changes) if (sent.changes.includes(change.id)) rewrite(target, change)
    }
    suggestions.delete(suggestion.id)
    const [only] = touched
    const alone = touched.length === 1 ? only : undefined
    return {
      campaignId: world.campaign.id,
      sessionId: alone?.subject === 'SESSION' ? alone.id : (alone?.sessionId ?? null),
      personId: alone?.subject === 'PERSON' ? alone.id : null,
      sceneId: alone?.subject === 'SCENE' ? alone.id : null,
    }
  }

  function keep(id: Id | undefined, sent: SuggestedParts & { version: number }): Kept {
    const { kind, game, sessionId, version, language, ...suggestion } = known(suggestions, id)
    current({ version }, sent)
    const world = suggestion.campaignId === null
      ? addWorld({ game, title: '', premise: '', tone: '', ...sent.story, language, players: [], people: [], secrets: [] })
      : known(worlds, suggestion.campaignId)
    world.people.push(...sent.people.map((person) => ({ ...copy(person), portraitId: null, source: person.source ?? null, version: 1 })))
    world.secrets.push(...sent.secrets)
    const campaignId = world.campaign.id
    const kept: Kept = { campaignId, sessionId, personId: kind === 'PERSON' ? sent.people[0]?.id ?? null : null, sceneId: null }
    if (kind === 'SCENE') {
      const scenes = sent.scenes.map(written)
      known(sessions, sessionId ?? undefined).scenes.push(...scenes)
      kept.sceneId = scenes[0]?.id ?? null
    } else if (sent.session) {
      kept.sessionId = addSession(campaignId, { ...sent.session, scenes: sent.scenes }).id
    }
    suggestions.delete(suggestion.id)
    return kept
  }

  function draft(game: GameKey) {
    if (!ai.sources.writing) throw new Refusal(503, 'Add an AI key to have things written for you. Everything else works without it.')
    if (leftToday === 0) throw new Refusal(429, 'This takes more help than the assistant has left for you today. It starts fresh tomorrow.')
    leftToday -= 1
    return copy(draftsOf(game))
  }

  /** `from` is where a find stands, as long as the GM has that book. */
  const findsIn = (game: GameKey): Find[] => fromBooksOf(game).finds.map(({ from, ...find }) => ({ ...find, id: newId('find'), page: from && library.pageOf(from.book, from.heading), kept: false }))

  function lookUp({ game, question }: { game: GameKey; question: string }): BookAnswer {
    if (!question.trim()) throw new Refusal(422, 'Ask something first.')
    draft(game)
    const { answer, places } = fromBooksOf(game)
    const pages = places.map(({ book, heading }) => library.pageOf(book, heading))
    if (isExplained(question) && pages.every((page) => page !== null)) return { ...copy(answer), pages }
    const near = question.split(/\s+/).filter((word) => word.length > 3).flatMap((word) => library.search({ game, q: word, limit: '2' }).passages)
    const nearest = new Map(near.map(({ bookId, book, page, printed }) => [`${bookId} ${page}`, { bookId, book, page, printed }]))
    return { answer: '', steps: [], rolls: [], table: null, exceptions: [], pages: [...nearest.values()].slice(0, 3) }
  }

  function somebodyFrom({ campaignId, bookId, page, name }: { campaignId: Id; bookId: Id; page: number; name: string }): PersonDraft {
    const { campaign } = known(worlds, campaignId)
    const found = library.onPage(bookId, page).find(({ kind, heading }) => kind === 'CREATURE' && (name.trim() === '' || heading.toLowerCase() === name.trim().toLowerCase()))
    draft(campaign.game)
    if (!found) throw new Refusal(422, name.trim() ? `${name.trim()} isn't on this page.` : 'Nobody is described on this page.')
    return { ...nobodyYet, ...copy(fromBooksOf(campaign.game).creatures[found.heading] ?? {}), name: found.heading, source: found.ref }
  }

  const decidingOf = ({ profile }: Combatant) => (profile?.tracks ?? []).filter(({ decides }) => decides !== false)
  const isOut = (combatant: Combatant) =>
    decidingOf(combatant).some(({ key, outAt, grades }) => ((grades ? combatant.grave : combatant.damage)?.[key] ?? 0) >= outAt)

  function condition(combatant: Combatant): Condition {
    if (combatant.out) return 'OUT'
    const tracks = decidingOf(combatant).map((track) => ({ ...track, level: combatant.damage[track.key] ?? 0 }))
    if (tracks.some(({ level, badlyHurtAt }) => level > 0 && level >= badlyHurtAt)) return 'BADLY_HURT'
    return tracks.some(({ level }) => level > 0) ? 'HURT' : 'UNHURT'
  }

  function foe({ campaign, people }: World, personId: Id, name: string, index: number): Combatant {
    const person = people.find(({ id }) => id === personId)
    const profile = combatProfile(campaign.game, person?.sheet ?? {})
    const initiative = profile.initiative && profile.initiative.base + 1 + (index % profile.initiative.sides)
    return {
      id: newId('foe'), name: name || (person?.name ?? ''), personId, side: 'FOES', x: 0, y: 0, hidden: false, initiative, profile, attacks: person?.attacks ?? [],
      damage: {}, grave: {}, out: false, condition: 'UNHURT', space: profile.space, marks: [], hadTheirTurn: false,
    }
  }

  /** Whoever began the fight begins every round. */
  function nextSide(battle: Battle): Battle['nextSide'] {
    const { campaign } = known(worlds, known(sessions, eveningById(battle.eveningId).sessionId).campaignId)
    const now = battle.combatants.find(({ id }) => id === battle.turnOf)
    const began = firstSides.get(battle.id)
    if (games.find(({ key }) => key === campaign.game)?.turnOrder !== 'SIDES' || !now || !began) return null
    const open = new Set(battle.combatants.filter((one) => !one.out && !one.hadTheirTurn).map(({ side }) => side))
    const other = now.side === 'FOES' ? 'PLAYERS' : 'FOES'
    return open.size === 0 ? began : open.has(other) ? other : now.side
  }

  function startBattle(evening: Evening, sceneId: Id): Battle {
    const running = evening.battleId && battles.get(evening.battleId)
    if (running) return running
    const { campaignId, scenes } = known(sessions, evening.sessionId)
    const battleWorld = known(worlds, campaignId)
    const { campaign } = battleWorld
    const { fight } = among(scenes, sceneId)
    if (!fight) throw new Refusal(422, 'This scene has no fight.')
    const byInitiative = games.find(({ key }) => key === campaign.game)?.turnOrder === 'INITIATIVE'
    const blank = { hidden: false, damage: {}, out: false, condition: 'UNHURT' as const, space: 1, marks: [], hadTheirTurn: false }
    const foes = fight.foes.map(({ personId, name, x, y }, index) => ({ ...foe(battleWorld, personId, name, index), x, y }))
    const party = (campaign.party ?? partyOf(campaign.players)).filter(({ name, portraitId }) => name || portraitId)
    const players = party.map(({ id: playerId, name, portraitId }, index): Combatant => {
      const { x, y } = fight.playerSpots[index] ?? { x: index, y: 0 }
      const id = newId('player')
      playedBy.set(id, playerId)
      return {
        ...blank, id, name: name || `Player ${index + 1}`, personId: null, side: 'PLAYERS', x, y, initiative: byInitiative ? 12 - index : null, profile: null, attacks: [],
        ...(portraitsOfPlayers && { portraitId }),
      }
    })
    const combatants = [...foes, ...players].sort((one, other) => (other.initiative ?? 0) - (one.initiative ?? 0))
    const battle: Battle = {
      id: newId('battle'),
      eveningId: evening.id,
      sceneId,
      tableCode: newId('table'),
      round: 1,
      turnOf: null,
      map: copy(fight.map),
      combatants,
      nextSide: null,
      pool: 0,
      areas: [],
      undo: null,
    }
    battles.set(battle.id, battle)
    evening.battleId = battle.id
    return battle
  }

  const holds = (box: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= box.x && x < box.x + box.w && y >= box.y && y < box.y + box.h
  const isDark = ({ rooms }: BattleMap, x: number, y: number) => rooms.some((room) => room.unexplored && holds(room, x, y))

  const asPlayersSeeIt = (map: BattleMap): BattleMap => ({
    ...map,
    pictureId: null,
    pieces: map.pieces
      .filter((piece) => {
        const dark = Array.from({ length: piece.w * piece.h }, (_, at) => isDark(map, piece.x + (at % piece.w), piece.y + Math.floor(at / piece.w)))
        const isSeen = piece.kind === 'WALL' || piece.kind === 'DOOR' ? dark.includes(false) : !dark.includes(true)
        return piece.state !== 'ABSENT' && isSeen
      })
      .map((piece) => ({ ...piece, note: '', state: piece.state === 'LOCKED' ? null : piece.state })),
    rooms: map.rooms.map((room) => ({ ...room, name: '' })),
  })

  function lookAround({ map, combatants }: Battle) {
    for (const { personId, x, y } of combatants) {
      if (personId === null) for (const room of map.rooms) if (holds(room, x, y)) room.unexplored = false
    }
  }

  function command(battleId: Id | undefined, run: (battle: Battle) => void, deed = 'The last step'): Battle {
    const battle = known(battles, battleId)
    const before = { battle: copy(battle), done: new Set(acted.get(battle.id)) }
    run(battle)
    if (JSON.stringify(before.battle) !== JSON.stringify(battle)) {
      steps.set(battle.id, [...(steps.get(battle.id) ?? []), before])
      battle.undo = deed
    }
    lookAround(battle)
    for (const combatant of battle.combatants) combatant.condition = condition(combatant)
    const now = battle.combatants.find(({ id }) => id === battle.turnOf)
    if (now && !now.hidden) turnsShown.set(battle.id, now.id)
    for (const combatant of battle.combatants) combatant.hadTheirTurn = acted.get(battle.id)?.has(combatant.id) ?? false
    battle.nextSide = nextSide(battle)
    return battle
  }

  function nextTurn(battle: Battle, chosen: Id | undefined) {
    const done = acted.get(battle.id) ?? new Set<Id>()
    acted.set(battle.id, done)
    const standing = battle.combatants.filter(({ out }) => !out)
    const roundIsOver = standing.every(({ id }) => done.has(id))
    if (chosen !== undefined) {
      if (battle.combatants.some(({ initiative }) => initiative !== null)) throw new Refusal(422, 'In this game the initiative score decides who goes next.')
      if (among(battle.combatants, chosen).out) throw new Refusal(422, 'They are out of the fight.')
      if (chosen === battle.turnOf && !roundIsOver) return
    }
    if (roundIsOver) {
      battle.round += 1
      done.clear()
    }
    battle.turnOf = chosen ?? standing.find(({ id }) => !done.has(id))?.id ?? null
    const now = battle.combatants.find(({ id }) => id === battle.turnOf)
    for (const { id, personId } of battle.combatants) if (id === now?.id || (now?.profile?.squad && personId === now.personId)) done.add(id)
    if (now && !firstSides.has(battle.id)) firstSides.set(battle.id, now.side)
  }

  function undo(battleId: Id | undefined, what: string): Battle {
    const battle = known(battles, battleId)
    if (battle.undo !== null && battle.undo !== what) throw new Refusal(409, 'Changed somewhere else')
    const step = steps.get(battle.id)?.pop()
    if (!step) throw new Refusal(422, 'There is nothing to undo.')
    acted.set(battle.id, step.done)
    return change(battle, step.battle)
  }

  function table(code: string | undefined): TableView {
    const battle = [...battles.values()].find(({ tableCode }) => tableCode === code)
    if (!battle) throw new Refusal(404, 'Unknown')
    const evening = eveningById(battle.eveningId)
    const { campaign, people } = known(worlds, known(sessions, evening.sessionId).campaignId)
    const visible = battle.combatants.filter(({ hidden, x, y }) => !hidden && !isDark(battle.map, x, y))
    return {
      game: campaign.game,
      round: battle.round,
      turnOf: visible.find(({ id }) => id === turnsShown.get(battle.id))?.id ?? null,
      map: asPlayersSeeIt(battle.map),
      picture: battle.map.pictureId,
      areas: battle.areas,
      tokens: visible.map(({ id, name, x, y, personId, side, condition: shown, space, marks, portraitId }) => ({
        id,
        name,
        x,
        y,
        player: personId === null,
        ally: personId !== null && side === 'PLAYERS',
        portraitId: (personId === null ? portraitId : people.find((person) => person.id === personId)?.portraitId) ?? null,
        condition: shown,
        space,
        marks,
      })),
    }
  }

  const hang = (picture: Uint8Array<ArrayBuffer> | undefined) => {
    const id = newId('picture')
    if (picture) pictures.set(id, picture)
    return id
  }
  /** Whoever sends no party sends names, and the same place is the same player. */
  function whoPlays({ party: before }: Campaign, { party, players }: Campaign): Pick<Campaign, 'party' | 'players'> {
    if (!before) return { players: players.filter(Boolean) }
    const listed = party
      ? party.map(({ id, name }) => ({ id, name: name.trim(), portraitId: before.find((known) => known.id === id)?.portraitId ?? null }))
      : players.filter(Boolean).map((name, place) => ({ ...(before.find((known) => known.name === name) ?? before[place] ?? { id: newId('player'), portraitId: null }), name }))
    return { party: listed, players: listed.map(({ name }) => name).filter(Boolean) }
  }

  /** The story and every fight that is going on show it, without anything to take back. */
  function portray({ campaign }: World, playerId: Id | undefined, portraitId: Id | null): Campaign {
    change(among(campaign.party ?? [], playerId), { portraitId })
    const fights = [...battles.values(), ...[...steps.values()].flat().map(({ battle }) => battle)]
    for (const combatant of fights.flatMap(({ combatants }) => combatants)) if (playedBy.get(combatant.id) === playerId) combatant.portraitId = portraitId
    return campaign
  }
  const change = <T extends object>(target: T, patch: Partial<T>) => Object.assign(target, patch)
  const dropFrom = <T extends { id: Id }>(items: T[], id: Id | undefined) => items.splice(items.indexOf(among(items, id)), 1)

  function removeWay(provider: string | undefined) {
    if (ways.length === 1) throw new Refusal(422, 'This is your last way to sign in. Connect another one first.')
    const [oldest] = ways
    ways = ways.filter((way) => way.provider !== provider)
    if (me && me.picture?.provider === provider) me = { ...me, picture: null }
    const [next] = ways
    if (me && oldest && next && oldest !== next) me = { ...me, name: me.name === oldest.name ? next.name ?? me.name : me.name, email: next.email }
  }

  function pictureFrom(provider: string): Me['picture'] {
    if (!provider) return null
    const way = ways.find((one) => one.provider === provider)
    if (!way?.picture) throw new Refusal(422, 'This picture is not there any more. Choose another one.')
    return { provider: way.provider, id: way.picture }
  }

  const routes: Route[] = [
    ...library.routes,

    ['GET', '/me', () => me],
    ['PUT', '/me', (_, { name, vignette, language, picture }: { name: string; vignette: Mood | null; language?: Language | null; picture?: string | null }) => {
      if (!me) throw new Refusal(401, 'Signed out')
      return (me = { ...me, name: name.trim() || 'Robin', vignette, language: language ?? me.language, ...(picture != null && { picture: pictureFrom(picture) }) })
    }],
    ['GET', '/sign-in-options', () => signInOptions],
    ['POST', '/sign-in/local', () => {
      ways = []
      return (me = { id: 'gm-local', name: 'Local GM', email: null, vignette: null, language: null })
    }],
    ['POST', '/sign-out', () => { me = null }],
    ...(signIns === 'unknown' ? [] : [
      ['GET', '/me/sign-ins', () => ways],
      ['POST', '/me/sign-ins/:provider', () => undefined],
      ['DELETE', '/me/sign-ins/:provider', ({ provider }) => removeWay(provider)],
      ['DELETE', '/me', () => {
        me = null
        ways = []
        for (const kept of [worlds, sessions, evenings, battles, suggestions]) kept.clear()
      }],
    ] satisfies Route[]),

    ['GET', '/games', () => games],
    ['POST', '/games/:game/combat-profile', ({ game }, { sheet }: { sheet: Record<string, string> }) => combatProfile(game as GameKey, sheet)],

    ['GET', '/campaigns', () => [...worlds.values()].reverse().map(({ campaign: { id, game, title, premise, language }, people }): CampaignCard => ({ id, game, title, premise, language, people: people.length, ...(keepsLibrary && { pinned: pinned.has(id) }) }))],
    ['PUT', '/campaigns/:id/pin', ({ id }, sent: { pinned: boolean }) => {
      const { campaign } = known(worlds, id)
      if (sent.pinned) pinned.add(campaign.id)
      else pinned.delete(campaign.id)
    }],
    ['POST', '/campaigns', (_, campaign: NewCampaign) => addWorld(campaign)],
    ['GET', '/campaigns/:id', ({ id }) => {
      const world = known(worlds, id)
      for (const person of world.people) if (person.source && !library.shelf.has(person.source.bookId)) person.source = null
      return world
    }],
    ['PUT', '/campaigns/:id', ({ id }, sent: Campaign) => {
      const world = known(worlds, id)
      current(world.campaign, sent)
      const party = whoPlays(world.campaign, sent)
      return (world.campaign = { ...sent, ...party, ...(music && { music: sent.music ?? world.campaign.music }), language: sent.language ?? world.campaign.language, version: sent.version + 1 })
    }],
    ['DELETE', '/campaigns/:id', ({ id }) => {
      worlds.delete(known(worlds, id).campaign.id)
      for (const { id: waiting, campaignId } of [...suggestions.values()]) if (campaignId === id) suggestions.delete(waiting)
      for (const session of [...sessions.values()]) if (session.campaignId === id) sessions.delete(session.id)
    }],
    ...(portraitsOfPlayers ? [
      ['PUT', '/campaigns/:id/players/:player/portrait', ({ id, player }, picture: Uint8Array<ArrayBuffer>) => portray(known(worlds, id), player, hang(picture))],
      ['DELETE', '/campaigns/:id/players/:player/portrait', ({ id, player }) => portray(known(worlds, id), player, null)],
    ] satisfies Route[] : []),
    ['POST', '/campaigns/:id/people', ({ id }, sent: PersonDraft) => {
      const person: Person = { ...sent, id: newId('person'), portraitId: null, source: sent.source ?? null, version: 1 }
      known(worlds, id).people.push(person)
      return person
    }],
    ['PUT', '/campaigns/:id/people/:person', ({ id, person }, sent: Person) => {
      const stored = among(known(worlds, id).people, person)
      current(stored, sent)
      return change(stored, { ...sent, version: sent.version + 1 })
    }],
    ['DELETE', '/campaigns/:id/people/:person', ({ id, person }) => void dropFrom(known(worlds, id).people, person)],
    ['POST', '/campaigns/:id/people/:person/portrait', ({ id, person }) => {
      if (!ai.sources.painting) throw new Refusal(503, 'Add an AI key to have portraits painted, or upload a picture you already have.')
      const stored = among(known(worlds, id).people, person)
      return change(stored, { portraitId: newId('picture'), version: stored.version + 1 })
    }],
    ['PUT', '/campaigns/:id/people/:person/portrait', ({ id, person }, picture: Uint8Array<ArrayBuffer>) => {
      const stored = among(known(worlds, id).people, person)
      return change(stored, { portraitId: hang(picture), version: stored.version + 1 })
    }],
    ['GET', '/campaigns/:id/people/:person/portrait/description', ({ id, person }) => {
      const { look, role } = among(known(worlds, id).people, person)
      return { text: `Paint one character portrait for a tabletop roleplaying game.\n\nLook: ${look}\nRole: ${role}` }
    }],
    ['DELETE', '/campaigns/:id/people/:person/portrait', ({ id, person }) => {
      const stored = among(known(worlds, id).people, person)
      return change(stored, { portraitId: null, version: stored.version + 1 })
    }],
    ['POST', '/campaigns/:id/secrets', ({ id }, { text }: { text: string }) => {
      const secret: Secret = { id: newId('secret'), text }
      known(worlds, id).secrets.push(secret)
      return secret
    }],
    ['PUT', '/campaigns/:id/secrets/:secret', ({ id, secret }, { text }: { text: string }) => change(among(known(worlds, id).secrets, secret), { text })],
    ['DELETE', '/campaigns/:id/secrets/:secret', ({ id, secret }) => void dropFrom(known(worlds, id).secrets, secret)],
    ['POST', '/campaigns/:id/facts', ({ id }, sent: Omit<Fact, 'id'>) => {
      const fact: Fact = { ...sent, id: newId('fact') }
      known(worlds, id).facts.push(fact)
      return fact
    }],
    ['DELETE', '/campaigns/:id/facts/:fact', ({ id, fact }) => void dropFrom(known(worlds, id).facts, fact)],

    ['GET', '/campaigns/:id/sessions', ({ id }) => {
      known(worlds, id)
      return [...sessions.values()].filter(({ campaignId }) => campaignId === id).map((session): SessionCard => ({ id: session.id, number: session.number, title: session.title, scenes: session.scenes.length }))
    }],
    ['POST', '/campaigns/:id/sessions', ({ id }, sent: NewSession) => addSession(known(worlds, id).campaign.id, sent)],
    ['GET', '/sessions/:id', ({ id }) => known(sessions, id)],
    ['PUT', '/sessions/:id', ({ id }, { sceneOrder, ...head }: SessionHead) => {
      const session = known(sessions, id)
      current(session, head)
      const ordered = sceneOrder.flatMap((scene) => session.scenes.find((candidate) => candidate.id === scene) ?? [])
      const missing = session.scenes.filter((scene) => !ordered.includes(scene))
      return change(session, { ...head, scenes: [...ordered, ...missing], version: head.version + 1 })
    }],
    ['DELETE', '/sessions/:id', ({ id }) => {
      sessions.delete(known(sessions, id).id)
      for (const { id: waiting, sessionId } of [...suggestions.values()]) if (sessionId === id) suggestions.delete(waiting)
    }],
    ['POST', '/sessions/:id/scenes', ({ id }, sent: SceneDraft) => {
      const scene = written(sent)
      known(sessions, id).scenes.push(scene)
      return scene
    }],
    ['PUT', '/sessions/:id/scenes/:scene', ({ id, scene }, sent: Scene) => {
      const stored = among(known(sessions, id).scenes, scene)
      current(stored, sent)
      return change(stored, { ...sent, pictureId: scenePictures ? sent.pictureId : null, version: sent.version + 1 })
    }],
    ['GET', '/sessions/:id/scenes/:scene/picture/description', ({ id, scene }) => {
      const { name, place, readAloud } = among(known(sessions, id).scenes, scene)
      if (!scenePictures) throw new Refusal(404, 'No such endpoint')
      return { text: `Paint one wide picture of a place for a tabletop roleplaying game, in landscape format, 16:9.\n\nName: ${name}\nWhere it is: ${place}\nWhat visitors are told: ${readAloud.join(' ')}` }
    }],
    ['DELETE', '/sessions/:id/scenes/:scene', ({ id, scene }) => {
      dropFrom(known(sessions, id).scenes, scene)
      const evening = evenings.get(id ?? '')
      if (!evening) return
      change(evening, {
        currentSceneId: evening.currentSceneId === scene ? null : evening.currentSceneId,
        visited: evening.visited.filter((visited) => visited !== scene),
        cues: evening.cues.map((cue) => (cue.sceneId === scene ? { ...cue, sceneId: null } : cue)),
      })
    }],

    ['GET', '/evenings', lastPlayed],
    ['GET', '/sessions/:id/evening', ({ id }) => known(evenings, id)],
    ['POST', '/sessions/:id/evening', ({ id }) => {
      const session = known(sessions, id)
      const started: Evening = { id: newId('evening'), sessionId: session.id, currentSceneId: null, visited: [], hour: 0, readUpTo: {}, learned: [], cues: [], log: [], battleId: null }
      const evening = evenings.get(session.id) ?? started
      evenings.set(session.id, evening)
      return notePlayed(evening)
    }],
    ['DELETE', '/sessions/:id/evening', ({ id }) => {
      evenings.delete(id ?? '')
      played.delete(id ?? '')
    }],
    ['POST', '/evenings/:id/scene', ({ id }, { sceneId }: { sceneId: Id }) => {
      const evening = playing(id)
      return change(evening, { currentSceneId: sceneId, visited: [...new Set([...evening.visited, sceneId])] })
    }],
    ['POST', '/evenings/:id/reading', ({ id }, { sceneId, upTo }: { sceneId: Id; upTo: number }) => {
      const evening = playing(id)
      return change(evening, { readUpTo: { ...evening.readUpTo, [sceneId]: upTo } })
    }],
    ['POST', '/evenings/:id/hour', ({ id }, { hour }: { hour: number }) => change(playing(id), { hour })],
    ['POST', '/evenings/:id/learned', ({ id }, { secretId, learned }: { secretId: Id; learned: boolean }) => {
      const evening = playing(id)
      const others = evening.learned.filter((secret) => secret !== secretId)
      return change(evening, { learned: learned ? [...others, secretId] : others })
    }],
    ['POST', '/evenings/:id/cues', ({ id }, { sceneId, cue }: { sceneId: Id; cue: CueDraft }) => {
      const evening = playing(id)
      return change(evening, { cues: [...evening.cues, { ...cue, id: newId('cue'), sceneId, kept: false }] })
    }],
    ['POST', '/evenings/:id/cues/:cue/keep', ({ id, cue }) => {
      const evening = playing(id)
      const kept = among(evening.cues, cue)
      kept.kept = true
      evening.log.push([kept.prompt, kept.note || kept.read].filter(Boolean).map(asSentence).join(' '))
      if (kept.note) {
        known(worlds, known(sessions, evening.sessionId).campaignId).facts.push({ id: newId('fact'), text: kept.note, origin: 'INVENTED' })
      }
      return evening
    }],
    ...(answers ? [['POST', '/evenings/:id/cues/:cue/finds/:find/keep', ({ id, cue, find }) => {
      const evening = playing(id)
      const taken = among(among(evening.cues, cue).finds ?? [], find)
      if (!taken.kept) evening.log.push(`They took ${taken.name} (${taken.amount}). ${taken.about}`)
      taken.kept = true
      return evening
    }] satisfies Route] : []),
    ['DELETE', '/evenings/:id/cues/:cue', ({ id, cue }) => {
      const evening = playing(id)
      dropFrom(evening.cues, cue)
      return evening
    }],
    ['POST', '/evenings/:id/log', ({ id }, { text }: { text: string }) => {
      const evening = playing(id)
      return change(evening, { log: [...evening.log, text] })
    }],
    ['POST', '/evenings/:id/battle', ({ id }, { sceneId }: { sceneId: Id }) => startBattle(playing(id), sceneId)],

    ['GET', '/battles/:id', ({ id }) => known(battles, id)],
    ['POST', '/battles/:id/move', ({ id }, { combatantId, x, y }: { combatantId: Id; x: number; y: number }) => command(id, ({ combatants }) => change(among(combatants, combatantId), { x, y }), `${among(known(battles, id).combatants, combatantId).name} moved`)],
    ['POST', '/battles/:id/initiative', ({ id }, { combatantId, score }: { combatantId: Id; score: number }) =>
      command(id, ({ combatants }) => {
        change(among(combatants, combatantId), { initiative: score })
        combatants.sort((one, other) => (other.initiative ?? 0) - (one.initiative ?? 0))
      })],
    ['POST', '/battles/:id/damage', ({ id }, { combatantId, track, level }: { combatantId: Id; track: string; level: number }) =>
      command(id, ({ combatants }) => {
        const combatant = among(combatants, combatantId)
        if (combatant.profile?.tracks.some(({ key, grades }) => key === track && grades)) throw new Refusal(422, 'That has two kinds of damage.')
        combatant.damage = { ...combatant.damage, [track]: level }
        combatant.out = isOut(combatant)
      })],
    ['POST', '/battles/:id/hurt', ({ id }, { track, blows, grave = false, spent = false }: { track: string; blows: Blow[]; grave?: boolean; spent?: boolean }) => command(id, ({ combatants }) => {
      if (grave && spent) throw new Refusal(422, 'What somebody spends is always the lighter kind of damage.')
      for (const { combatantId, amount } of blows) {
        const combatant = among(combatants, combatantId)
        const hit = among((combatant.profile?.tracks ?? []).map((one) => ({ ...one, id: one.key })), track)
        if (hit.grades) {
          change(combatant, struckOnPaper(combatant, hit, amount, { grave, spent }))
          change(combatant, { out: isOut(combatant) })
          continue
        }
        if (grave || spent) throw new Refusal(422, `${hit.label} has only one kind of damage.`)
        const { outAt } = hit
        const level = Math.max(0, Math.min(outAt, (combatant.damage[track] ?? 0) + amount))
        change(combatant, { damage: { ...combatant.damage, [track]: level }, out: hit.decides !== false && level >= outAt })
      }
    })],
    ['POST', '/battles/:id/condition', ({ id }, { combatantId, condition: mark, on }: { combatantId: Id; condition: string; on: boolean }) => command(id, ({ combatants }) => {
      const combatant = among(combatants, combatantId)
      combatant.marks = [...combatant.marks.filter((other) => other !== mark), ...(on ? [mark] : [])]
    })],
    ['POST', '/battles/:id/pool', ({ id }, { left }: { left: number }) => command(id, (battle) => change(battle, { pool: left }))],
    ['POST', '/battles/:id/join', ({ id }, { personId, name, side }: { personId: Id; name: string; side: Side }) => command(id, ({ eveningId, combatants, map }) => {
      const world = known(worlds, known(sessions, eveningById(eveningId).sessionId).campaignId)
      combatants.push({ ...foe(world, personId, name, combatants.length), side, x: Math.floor(map.width / 2), y: Math.floor(map.height / 2), hidden: side === 'FOES' })
    })],
    ['POST', '/battles/:id/side', ({ id }, { combatantId, side }: { combatantId: Id; side: Side }) => command(id, ({ combatants }) => change(among(combatants, combatantId), { side }))],
    ['POST', '/battles/:id/area', ({ id }, { id: areaId, ...sent }: Omit<Area, 'id'> & { id: Id | null }) => command(id, ({ areas }) => {
      if (areaId === null) areas.push({ ...sent, id: newId('area') })
      else change(among(areas, areaId), sent)
    })],
    ['POST', '/battles/:id/lift', ({ id }, { areaId }: { areaId: Id }) => command(id, ({ areas }) => void dropFrom(areas, areaId))],
    ['POST', '/battles/:id/undo', ({ id }, { what }: { what: string }) => undo(id, what)],
    ['POST', '/battles/:id/leave', ({ id }, { combatantId }: { combatantId: Id }) => command(id, ({ combatants }) => void dropFrom(combatants, combatantId))],
    ['POST', '/battles/:id/out', ({ id }, { combatantId, out }: { combatantId: Id; out: boolean }) => command(id, ({ combatants }) => change(among(combatants, combatantId), { out }))],
    ['POST', '/battles/:id/hide', ({ id }, { combatantId, hidden }: { combatantId: Id; hidden: boolean }) => command(id, ({ combatants }) => change(among(combatants, combatantId), { hidden }))],
    ['POST', '/battles/:id/thing', ({ id }, { index, state }: { index: number; state: PieceState | null }) => command(id, ({ map }) => {
      const piece = map.pieces[index]
      if (!piece) throw new Refusal(404, 'Unknown')
      piece.state = state
    })],
    ['POST', '/battles/:id/room', ({ id }, { index, unexplored }: { index: number; unexplored: boolean }) => command(id, ({ map }) => {
      const room = map.rooms[index]
      if (!room) throw new Refusal(404, 'Unknown')
      room.unexplored = unexplored
    })],
    ['POST', '/battles/:id/turn', ({ id }, body: { combatantId?: Id } | undefined) => command(id, (battle) => nextTurn(battle, body?.combatantId))],
    ['POST', '/battles/:id/end', ({ id }, { ending }: { ending: string }) => {
      const battle = known(battles, id)
      battles.delete(battle.id)
      const evening = playing(battle.eveningId)
      return change(evening, { battleId: null, log: [...evening.log, ending] })
    }],
    ['GET', '/table/:code', ({ code }) => table(code)],
    ['GET', '/table/:code/stream', ({ code }) => new Raw('text/event-stream', `retry: 300\nevent: table\ndata: ${JSON.stringify(table(code))}\n\n`)],

    ['GET', '/connections', () => connecting.connections],
    ['GET', '/connections/question', () => {
      if (!connecting.question) throw new Refusal(404, 'Unknown')
      return connecting.question
    }],
    ['PUT', '/connections/:id', ({ id }, { books }: { books: boolean }) => {
      const connection = among(connecting.connections, id)
      return Object.assign(connection, { books })
    }],
    ['DELETE', '/connections/:id', ({ id }) => {
      connecting.connections = connecting.connections.filter((connection) => connection.id !== id)
    }],

    ['GET', '/ai', () => ai.sources],
    ['PUT', '/ai/keys/:provider', ({ provider }, { key }: { key: string }) => ai.keep(provider as AiProvider, key.trim())],
    ['DELETE', '/ai/keys/:provider', ({ provider }) => ai.remove(provider as AiProvider)],
    ['PUT', '/ai/choice', (_, choice: Pick<AiSources, 'painting' | 'writing'>) => ai.choose(choice)],

    ['GET', '/assistant', () => ({ available: ai.sources.writing !== null, leftToday })],
    ['POST', '/assistant/questions', (_, { game }: { game: GameKey }) => ({ questions: draft(game).questions })],
    ['POST', '/assistant/outline', (_, { game }: { game: GameKey }): Outline => {
      const { world, session } = draft(game)
      const { title, recap, opening, timeline, scenes } = session
      return {
        title: world.campaign.title,
        premise: world.campaign.premise,
        tone: world.campaign.tone,
        secrets: world.secrets,
        people: world.people.map(({ portraitId, version, ...person }) => person),
        session: { title, recap, opening, timeline, scenes: scenes.map(({ id, pictureId, version, ...scene }) => scene) },
      }
    }],
    ['POST', '/assistant/person', (_, { campaignId, brief }: { campaignId: Id; brief: string }): PersonDraft => {
      const { world } = draft(known(worlds, campaignId).campaign.game)
      const { id, portraitId, version, ...person } = among(world.people, world.people[1]?.id)
      return { ...person, name: person.name.includes('-') ? 'Lou-R-NEW-1' : 'Marguerite Oyelaran', role: brief }
    }],
    ['POST', '/assistant/scene', (_, { sessionId }: { sessionId: Id }) => draft(gameOf(sessionId)).scene],
    ['POST', '/assistant/cue', (_, { sessionId, prompt }: { sessionId: Id; prompt: string }) => {
      const { cue } = draft(gameOf(sessionId))
      if (!answers) return { ...cue, prompt }
      return isAboutThings(prompt) ? { ...cue, prompt, ...onTheBody, finds: findsIn(gameOf(sessionId)) } : { ...cue, prompt, finds: [] }
    }],
    ...(music ? [['POST', '/assistant/music', (_, { sessionId }: { sessionId: Id }) => {
      draft(gameOf(sessionId))
      return { tracks: musicIdeas[gameOf(sessionId)] }
    }] satisfies Route] : []),
    ...(answers ? [
      ['POST', '/assistant/look-up', (_, asked: { game: GameKey; question: string }) => lookUp(asked)],
      ['POST', '/assistant/from-book', (_, asked: { campaignId: Id; bookId: Id; page: number; name: string }) => somebodyFrom(asked)],
    ] satisfies Route[] : []),
    ['POST', '/assistant/reply', (_, { sessionId, personId, said }: { sessionId: Id; personId: Id; said: string }) => {
      const { world } = draft(gameOf(sessionId))
      const speaker = world.people.find(({ id }) => id === personId) ?? world.people[0]
      return { topic: said, say: speaker?.push[0]?.say ?? 'I would rather not say.', how: 'After a pause.' }
    }],
    ['POST', '/assistant/gaps', (_, { sessionId }: { sessionId: Id }) => ({ gaps: draft(gameOf(sessionId)).gaps })],
    ['POST', '/assistant/aftermath', (_, { sessionId }: { sessionId: Id }) => ({ moves: draft(gameOf(sessionId)).moves })],
    ['POST', '/assistant/next-session', (_, { sessionId }: { sessionId: Id }) => draft(gameOf(sessionId)).next],

    ['GET', '/suggestions', () => [...suggestions.values()].map(cardOf).sort((one, other) => other.at.localeCompare(one.at))],
    ['GET', '/suggestions/:id', ({ id }) => known(suggestions, id)],
    ['POST', '/suggestions/:id/keep', ({ id }, sent: SuggestedParts & { version: number }) => keep(id, sent)],
    ['POST', '/suggestions/:id/keep-changes', ({ id }, sent: { changes: Id[]; seen: number }) => keepChanges(id, sent)],
    ['DELETE', '/suggestions/:id', ({ id }) => void suggestions.delete(known(suggestions, id).id)],

    ['POST', '/campaigns/:id/pictures', (_, picture: Uint8Array<ArrayBuffer>) => ({ id: hang(picture) })],
    ['GET', '/table/:code/picture', () => new Raw('image/svg+xml', PAINTED)],
    ['GET', '/pictures/:id', () => new Raw('image/svg+xml', PAINTED)],

    ['GET', '/samples', () => (keepsLibrary ? samples : samples.map(({ language: _, ...sample }) => sample))],
    ['POST', '/samples/:key', ({ key }) => {
      const sample = samples.find((candidate) => candidate.key === key)
      if (!sample) throw new Refusal(404, 'Unknown')
      const { world, session } = draftsOf(sample.game)
      const { campaign } = addWorld({ ...copy(world.campaign), people: copy(world.people), secrets: copy(world.secrets) })
      return { campaignId: campaign.id, sessionId: addSession(campaign.id, copy(session)).id }
    }],
  ]

  const matchers = routes.map(([method, path, handler]) => ({
    method,
    handler,
    pattern: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`),
  }))

  function answer(method: Method, path: string, query: Params, body: unknown, headers: Record<string, string>): unknown {
    const failure = failures.find((candidate) => candidate.times > 0 && candidate.method === method && candidate.path.test(path))
    if (failure) {
      failure.times -= 1
      throw new Refusal(failure.status, failure.detail)
    }
    if (!me && !PUBLIC.some((start) => path.startsWith(start))) throw new Refusal(401, 'Signed out')
    for (const { method: expected, pattern, handler } of matchers) {
      const match = expected === method && pattern.exec(path)
      if (match) return handler({ ...query, ...match.groups }, body as never, headers)
    }
    throw new Refusal(404, 'No such endpoint')
  }

  /** `address` starts after /api and may end with a query. */
  async function handle(method: string, address: string, body?: unknown, headers: Record<string, string> = {}): Promise<FakeResponse> {
    const verb = method as Method
    const [path = '', query] = address.split('?')
    requests.push({ method: verb, path: address, body })
    const wait = delays.find((delay) => delay.path.test(path))
    if (wait) await new Promise((resolve) => setTimeout(resolve, wait.milliseconds))
    try {
      const result = answer(verb, path, Object.fromEntries(new URLSearchParams(query)), body === undefined ? undefined : copy(body), headers)
      if (result instanceof Raw) return result
      if (result === undefined) return { status: 204, contentType: 'application/json', body: '' }
      return { status: 200, contentType: 'application/json', body: JSON.stringify(result) }
    } catch (error) {
      if (!(error instanceof Refusal)) throw error
      const problem = { type: 'about:blank', status: error.status, ...(error.message && { detail: error.message }), ...(error.reason && { reason: error.reason }) }
      return { status: error.status, contentType: 'application/problem+json', body: JSON.stringify(problem) }
    }
  }

  return {
    handle,
    /** Everything asked so far, oldest first. */
    requests,
    /** The stored state, to look at or to change behind the back of the page. */
    worlds,
    sessions,
    evenings,
    pinned,
    played,
    battles,
    connecting,
    suggestions,
    ai,
    library,
    pictures,
    /** What happens at the other end while the GM is away to connect it. */
    connectWay: (way: ConnectedSignIn) => { ways = [...ways, way] },
    /** The next matching requests are refused. */
    fail(method: Method, path: RegExp, status: number, { times = 1, detail }: { times?: number; detail?: string } = {}) {
      failures.push({ method, path, status, detail, times })
    },
    slowDown(path: RegExp, milliseconds: number) {
      delays.unshift({ path, milliseconds })
    },
    /** A stand-in for window.fetch in unit tests. */
    async fetch(input: RequestInfo | URL, init: RequestInit = {}): Promise<Response> {
      const path = String(input).replace(/^.*\/api/, '')
      const sent = Object.fromEntries(new Headers(init.headers))
      const pending = handle(init.method ?? 'GET', path, typeof init.body === 'string' ? JSON.parse(init.body) : undefined, sent)
      const aborted = new Promise<never>((_, reject) => {
        const abort = () => reject(new DOMException('Aborted', 'AbortError'))
        if (init.signal?.aborted) abort()
        init.signal?.addEventListener('abort', abort)
      })
      const { status, contentType, body, bytes, headers } = await Promise.race([pending, aborted])
      return new Response(status === 204 ? null : (bytes ?? body), { status, headers: { ...headers, 'Content-Type': contentType } })
    },
  }
}

export type FakeServer = ReturnType<typeof createFakeServer>

const PAINTED = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#d9775a"/><stop offset="1" stop-color="#143c3c"/></linearGradient></defs><rect width="300" height="400" fill="url(#g)"/><path d="M20 400q10-120 130-120t130 120" fill="#0b1716"/><ellipse cx="150" cy="190" rx="68" ry="88" fill="#e8b79c"/><path d="M78 190q-10-120 72-120t72 120q-20-60-72-60t-72 60" fill="#231815"/></svg>`
