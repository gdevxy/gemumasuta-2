/**
 * The HTTP contract between the frontend and the backend, and the reference for both.
 *
 * All paths start with /api, need a session cookie unless marked PUBLIC, and answer JSON.
 * Writes send the X-XSRF-TOKEN header with the value of the XSRF-TOKEN cookie.
 * Errors are RFC 9457 problems: 401 signed out, 404 unknown or not yours, 409 stale version, 422 broken rule,
 * 429 daily AI limit reached, 503 no key for the AI, or it did not answer. `detail` of the last three can be shown to the GM.
 * PUT replaces the whole resource, carries the `version` that was read, and answers the new state.
 * Secrets are one line each and have no version: the last write wins.
 * Unknown people, secrets and scenes in a PUT are dropped, never refused.
 */

export type Id = string

/* Identity
 * GET    /me                                        -> Me
 * PUT    /me                         { name, vignette, language, picture } -> Me  an empty name goes back to the provider's, a missing or null language
 *                                                                       keeps the one there is. `picture` names the way to sign in it is from, empty for the initials,
 *                                                                       missing or null for what is shown now, 422 when there is none. The last write wins
 * GET    /me/pictures/{id}                          -> image/jpeg   a small square, only for the GM it belongs to. A new picture has a new id
 * GET    /sign-in-options            PUBLIC         -> SignInOptions
 * POST   /sign-in/local              PUBLIC         -> Me           only with the local profile
 * POST   /sign-out                                  -> 204
 * GET    /oauth2/authorization/{provider}  PUBLIC   (not under /api) starts signing in, ends on / or /sign-in?failed
 * GET    /me/sign-ins                               -> ConnectedSignIn[]   oldest first, empty with only the local profile
 * POST   /me/sign-ins/{provider}                    -> 204          notes that this GM is about to connect it, for ten minutes and one attempt
 * GET    /oauth2/authorization/{provider}?connect   (not under /api) connects it when it was noted before, and ends on /profile?connected={provider},
 *                                                   /profile?connect=taken&with={provider}, /profile?connect=expired or /profile?connect=failed,
 *                                                   and on /sign-in?failed for whoever is signed out by then
 * DELETE /me/sign-ins/{provider}                    -> 204          422 for the last one. Name and email follow the oldest that is left
 * DELETE /me                                        -> 204          the account with everything in it, on every device. 401 for whoever is signed out, which does not tell whether it is gone
 */
/** The languages a story can be written in. Any other is refused with 422. */
export type Language = 'en' | 'fr' | 'de' | 'it' | 'es' | 'pt' | 'nl'
/** `vignette` is the painted place behind their initials, `language` the one their new stories start in. Both are null until they choose.
 * `picture` is what is shown in place of the initials, null for those who keep them.
 * `id` tells the browser whether what it keeps belongs to whoever is here. */
export interface Me { id?: Id /* missing from an older backend */; name: string; email: string | null; vignette: Mood | null; language: Language | null; picture?: { provider: SignInProvider; id: Id } | null /* missing from an older backend */ }
export type SignInProvider = 'google' | 'github' | 'discord'
export interface SignInOptions { providers: SignInProvider[]; local: boolean }
export interface ConnectedSignIn { provider: SignInProvider; name: string | null; email: string | null; since: string; picture?: Id | null /* null for whoever has none there, missing from an older backend */ }

/* Connections: assistants the GM lets into their stories.
 * GET    /connections                               -> Connection[]     newest first
 * GET    /connections/question?state=               -> ConnectionQuestion   404 when it is not yours or was answered
 * PUT    /connections/{id}           { books }      -> Connection       whether it may read the GM's books
 * DELETE /connections/{id}                          -> 204
 * POST   /oauth2/authorize           (not under /api) the answer as a form: `scope=stories` allows, and `books=true` with it lets it read the books
 * GET    /oauth2/continue            PUBLIC (not under /api) goes on where signing in interrupted a question, or to /
 */
export interface Connection { id: Id; assistant: string; host: string; since: string; lastUsed: string; books?: boolean /* missing from an older backend */ }
export interface ConnectionQuestion { assistant: string; host: string; onThisComputer: boolean; hasBooks?: boolean /* missing from an older backend */ }

/* Your own AI: the keys a GM brings, and which one paints and which one writes. A key itself is never answered.
 * GET    /ai                                        -> AiSources
 * PUT    /ai/keys/{provider}         { key }        -> AiSources        422 when the provider refuses it or doesn't let it be used here, 503 when it cannot check it
 * DELETE /ai/keys/{provider}                        -> AiSources        its work goes to the other one, if there is one
 * PUT    /ai/choice                  { painting, writing } -> AiSources 422 for one without a key
 */
export type AiProvider = 'GEMINI' | 'OPENAI'
export interface AiSources {
  providers: { provider: AiProvider; name: string; keyEnding: string | null }[]
  painting: AiProvider | null /* null without a key */
  writing: AiProvider | null
}

/* Ruleset
 * GET    /games                                     -> Game[]
 * POST   /games/{key}/combat-profile  { sheet }     -> CombatProfile
 */
/** Games are data of the backend, so any text may be one. */
export type GameKey = string
export interface Game {
  key: GameKey
  name: string
  setting: string
  checkedAgainstRulebook: boolean
  offered?: boolean /* false means no new stories, while those there are go on working. Missing from an older backend, which offers every game it names */
  sheet: { label: string; fields: SheetField[] }[]
  turnOrder: 'INITIATIVE' | 'CALLED' | 'SIDES' /* SIDES: called as well, and the two sides take turns */
  words: { player: string; players: string; gameMaster: string; mission: string; badlyHurt: string }
  battlefield: Battlefield
}
/** What a fight looks like in this game. Its conditions are suggestions: any other word will do. */
export interface Battlefield {
  measure: Measure
  conditions: string[]
  scenery: { moods: Mood[]; grounds: Ground[]; things: Thing[] } /* the first of each is the usual one */
  areas: AreaKind[] /* what a blast, a breath or a spell can cover, the usual one first */
  pool: { name: string; rule: string; perPlayer: number; perRound: number } | null /* what the GM spends */
}
/** `size` is what is usual, in squares: a radius, a side, a length, or for AROUND how far it reaches around somebody. */
export interface AreaKind { name: string; shape: Area['shape'] | 'AROUND'; size: number; width: number }
export interface Measure { unit: string; perSquare: number; straightDiagonals: boolean /* a diagonal step counts like any other */ }
export interface SheetField { key: string; label: string; kind: 'NUMBER' | 'TEXT' | 'CHOICE'; options: string[]; least: number | null; most: number | null }
/** A track without levels is a pool of `outAt`, counted down. With grades, `badlyHurtAt` is about all marked boxes, and `outAt` about those of the graver kind. */
export interface CombatProfile {
  tracks: DamageTrack[]
  initiative: { base: number; dice: number; sides: number; together: boolean } | null
  numbers: { label: string; value: string }[]
  space: number /* squares they are wide and high */
  squad: boolean /* everybody of one kind acts in the same turn */
}
export interface DamageTrack {
  key: string; label: string; levels: string[]; outAt: number; badlyHurtAt: number
  grades?: Grades | null /* what the game calls its two kinds of damage. Missing or null when there is only one */
  decides?: boolean /* false when nobody is hurt or out because of it. Missing means true */
}
export interface Grades { lighter: string; graver: string; lighterHalved: boolean /* rounded up */ }

/* World
 * GET    /campaigns                                 -> CampaignCard[]   newest first
 * POST   /campaigns                  NewCampaign    -> World
 * GET    /campaigns/{id}                            -> World
 * PUT    /campaigns/{id}             Campaign       -> Campaign         a missing or null language, `party` or `music` keeps the one there is.
 *                                                                       `party` decides who plays, and `players` only where it is missing
 * DELETE /campaigns/{id}                            -> 204
 * PUT    /campaigns/{id}/pin         { pinned }     -> 204              pinned stories stand first
 * PUT    /campaigns/{id}/players/{id}/portrait   JPEG or PNG -> Campaign   as for people
 * DELETE /campaigns/{id}/players/{id}/portrait      -> Campaign
 * POST   /campaigns/{id}/people      PersonDraft    -> Person
 * PUT    /campaigns/{id}/people/{id} Person         -> Person
 * DELETE /campaigns/{id}/people/{id}                -> 204
 * POST   /campaigns/{id}/secrets     { text }       -> Secret
 * PUT    /campaigns/{id}/secrets/{id} { text }      -> Secret
 * DELETE /campaigns/{id}/secrets/{id}               -> 204
 * POST   /campaigns/{id}/facts       { text, origin } -> Fact
 * DELETE /campaigns/{id}/facts/{id}                 -> 204
 */
/** `language` is null for stories from before they had one. */
export interface CampaignCard { id: Id; game: GameKey; title: string; premise: string; language: Language | null; people: number; pinned?: boolean /* missing from an older backend */ }
export interface NewCampaign {
  game: GameKey; title: string; premise: string; tone: string; language: Language | null; players: string[]
  people: (PersonDraft & { id: Id })[]
  secrets: Secret[]
}
export interface Campaign { id: Id; game: GameKey; title: string; premise: string; tone: string; language: Language | null; players: string[]; version: number
  party?: Player[] /* the same players in the same order. Missing from an older backend */
  music?: Track[] /* for any scene. Missing from an older backend */
}
/** `portraitId` is changed only through its own address, and ignored in a PUT. */
export interface Player { id: Id; name: string; portraitId: Id | null }
/** `link` is an https address the GM pasted, or null: nobody else makes one up. `during` is when it is meant to play. */
export interface Track { id: Id; title: string; by: string; why: string; link: string | null; during: 'SCENE' | 'FIGHT' }
export interface World { campaign: Campaign; people: Person[]; secrets: Secret[]; facts: Fact[] }
export interface Line { topic: string; say: string; how: string }
export interface PersonDraft {
  name: string; role: string; group: boolean
  wants: string; fears: string; look: string; voice: string
  hello: string; ask: Line[]; push: Line[]; never: string
  sheet: Record<string, string>; skills: { name: string; level: string }[]; attacks: { name: string; effect: string }[]; gear: string
  source?: PageRef | null /* the page of a book they come from */
}
/** `source` survives a PUT that leaves it out, and is null when the GM no longer has the book. */
export interface Person extends PersonDraft { id: Id; portraitId: Id | null; source: PageRef | null; version: number }
export interface Secret { id: Id; text: string }
export type Origin = 'WRITTEN' | 'FOLLOWS' | 'INVENTED'
export interface Fact { id: Id; text: string; origin: Origin }

/* Script
 * GET    /campaigns/{id}/sessions                   -> SessionCard[]    by number
 * POST   /campaigns/{id}/sessions    NewSession     -> Session           422 once the story has 100, or all stories of the GM 500 together
 * GET    /sessions/{id}                             -> Session
 * PUT    /sessions/{id}              SessionHead    -> Session          title, recap, opening, timeline, scene order (unknown ids are
 *                                                                       ignored, missing scenes go last)
 * DELETE /sessions/{id}                             -> 204
 * POST   /sessions/{id}/scenes       SceneDraft     -> Scene
 * PUT    /sessions/{id}/scenes/{id}  Scene          -> Scene            missing or null `music` keeps what there is, `pictureId` null takes the picture away
 * GET    /sessions/{id}/scenes/{id}/picture/description -> { text }     what a painter needs to know about the place
 * DELETE /sessions/{id}/scenes/{id}                 -> 204
 */
export interface SessionCard { id: Id; number: number; title: string; scenes: number }
export interface Hour { at: string; what: string }
export interface NewSession { title: string; recap: string; opening: string; timeline: Hour[]; scenes: SceneDraft[] }
export interface SessionHead { title: string; recap: string; opening: string; timeline: Hour[]; sceneOrder: Id[]; version: number }
export interface Session {
  id: Id; campaignId: Id; number: number; title: string; recap: string; opening: string
  timeline: Hour[]; scenes: Scene[]; version: number
}
export type Mood = 'STREET' | 'INTERIOR' | 'INDUSTRIAL' | 'CLINICAL' | 'OPEN_ROAD' | 'SKYLINE'
  | 'TAVERN' | 'VILLAGE' | 'FOREST' | 'MOUNTAINS' | 'DUNGEON' | 'HALL'
export type DayTime = 'MORNING' | 'DAY' | 'EVENING' | 'NIGHT'
export type Season = 'SPRING' | 'SUMMER' | 'AUTUMN' | 'WINTER'
export type Weather = 'CLEAR' | 'RAIN' | 'SNOW' | 'FOG'
/** Season and weather are null when nobody said, for example in a room. */
export interface Atmosphere { time: DayTime; season: Season | null; weather: Weather | null }
export interface Detail { what: string; text: string }
export interface SceneDraft {
  name: string; place: string; mood: Mood
  atmosphere: Atmosphere | null /* null for the usual one of its place */
  readAloud: string[]; lookCloser: Detail[]; notes: Detail[] /* for the GM alone */
  people: Id[]; secrets: Id[]; moments: string[]; fight: Fight | null
  music?: Track[] /* missing from an older backend */
}
export interface Scene extends SceneDraft { id: Id; pictureId: Id | null; version: number }
export interface Fight {
  name: string; begin: string; plan: string; twist: string
  endings: { when: string; text: string }[]
  map: BattleMap; foes: { personId: Id; name: string; x: number; y: number }[]; playerSpots: { x: number; y: number }[]
}
/** At most 40 by 30 squares. The game says how long one is. */
export interface BattleMap {
  width: number; height: number; ground: Ground; pieces: Piece[]; rooms: Room[]
  pictureId: Id | null /* lies under everything, in place of a drawn floor */
}
export type Ground = 'CONCRETE' | 'ASPHALT' | 'TILE' | 'WOOD' | 'GRASS' | 'METAL' | 'FLAGSTONE' | 'DIRT' | 'CAVE' | 'SAND' | 'SNOW'
export type PieceKind = 'WALL' | 'COVER' | 'VEHICLE' | 'DOOR' | 'WATER' | 'LIGHT'
/** What a piece looks like. Each belongs to one kind, which says how it behaves. */
export type Thing =
  | 'WINDOW' | 'FENCE' | 'PALISADE' | 'GATE' | 'PORTCULLIS'
  | 'CRATE' | 'CONTAINER' | 'BARREL' | 'BARRIER' | 'RUBBLE' | 'DESK' | 'TABLE' | 'COUNTER' | 'SHELF' | 'SOFA' | 'BED'
  | 'SERVER' | 'MACHINE' | 'TANK' | 'TREE' | 'BUSH' | 'PILLAR'
  | 'PINE' | 'BOULDER' | 'LOG' | 'STUMP' | 'TENT' | 'WELL' | 'HAY' | 'SACKS' | 'CHEST' | 'BENCH' | 'BOOKCASE' | 'STATUE' | 'ALTAR' | 'COFFIN'
  | 'THRONE' | 'ANVIL' | 'STALAGMITE'
  | 'CAR' | 'VAN' | 'TRUCK' | 'AIRCRAFT' | 'CART' | 'BOAT'
  | 'LAVA' | 'CHASM'
  | 'NEON' | 'FIRE' | 'TORCH' | 'BRAZIER' | 'CANDLES' | 'CRYSTAL'
/** null is how it was built: a door is closed, a light is on. ABSENT things arrive later, and only the GM sees them. */
export type PieceState = 'OPEN' | 'LOCKED' | 'OFF' | 'BROKEN' | 'BURNING' | 'ABSENT'
export interface Piece {
  kind: PieceKind; thing: Thing | null; x: number; y: number; w: number; h: number
  state: PieceState | null; note: string /* for the GM alone */
  variant: number | null /* one of the ways it can be drawn, null leaves it to where it stands */
}
/** A floor without the walls around it. Players see nothing of an unexplored room. */
export interface Room { name: string; x: number; y: number; w: number; h: number; ground: Ground; unexplored: boolean; raised: boolean }

/* Play. Commands answer the whole new state, so the screen never has to guess.
 * GET    /evenings                                  -> LastPlayed[]     the evening of each story that was played last, the latest first
 * GET    /sessions/{id}/evening                     -> Evening          404 when never started
 * POST   /sessions/{id}/evening                     -> Evening          starts it, or returns the running one
 * DELETE /sessions/{id}/evening                     -> 204              play again from the top
 * POST   /evenings/{id}/scene        { sceneId }    -> Evening          enter a scene
 * POST   /evenings/{id}/reading      { sceneId, upTo } -> Evening       paragraphs already read
 * POST   /evenings/{id}/hour         { hour }       -> Evening          index in the timeline
 * POST   /evenings/{id}/learned      { secretId, learned } -> Evening
 * POST   /evenings/{id}/cues         { sceneId, cue: CueDraft } -> Evening
 * POST   /evenings/{id}/cues/{id}/keep              -> Evening          it happened: logged, and note becomes a fact
 * DELETE /evenings/{id}/cues/{id}                   -> Evening
 * POST   /evenings/{id}/cues/{id}/finds/{id}/keep   -> Evening          they took it: logged. Once is enough, a second time changes nothing
 * POST   /evenings/{id}/log          { text }       -> Evening
 * POST   /evenings/{id}/battle       { sceneId }    -> Battle           starts the scene's fight, or returns it
 * GET    /battles/{id}                              -> Battle
 * POST   /battles/{id}/move          { combatantId, x, y } -> Battle
 * POST   /battles/{id}/initiative    { combatantId, score } -> Battle
 * POST   /battles/{id}/damage        { combatantId, track, level } -> Battle   0 heals fully. Refused on a track with grades
 * POST   /battles/{id}/hurt          { track, blows: { combatantId, amount }[], area? } -> Battle   all or nobody. Negative heals. In an area nothing passes on to the squad
 *                                                                       On a track with grades also `grave` for the graver kind and `spent` for what somebody
 *                                                                       spends themselves. The server halves, so `amount` is what was rolled. Refused elsewhere
 * POST   /battles/{id}/condition     { combatantId, condition, on } -> Battle   players carry them too
 * POST   /battles/{id}/pool          { left }       -> Battle
 * POST   /battles/{id}/join          { personId, name, side } -> Battle somebody comes later: a foe hidden, an ally beside the players
 * POST   /battles/{id}/side          { combatantId, side } -> Battle    never a player
 * POST   /battles/{id}/area          Area, or without id -> Battle      leaves an area on the map, or changes it. The table sees it
 * POST   /battles/{id}/lift          { areaId }     -> Battle
 * POST   /battles/{id}/undo          { what }       -> Battle           takes back the latest of the last 50 steps, 409 when that is another one, 422 without one
 * POST   /battles/{id}/leave         { combatantId } -> Battle          never a player
 * POST   /battles/{id}/out           { combatantId, out } -> Battle
 * POST   /battles/{id}/hide          { combatantId, hidden } -> Battle
 * POST   /battles/{id}/thing         { index, state } -> Battle       what happened to a piece of the map
 * POST   /battles/{id}/room          { index, unexplored } -> Battle  players see it, or don't. A player walking in explores it too
 * POST   /battles/{id}/turn          { combatantId? } -> Battle         next, or a chosen one for CALLED games.
 *                                                                       Choosing starts a new round when everyone has acted
 * POST   /battles/{id}/end           { ending }     -> Evening          logged; the battle stops being shown
 * GET    /table/{code}               PUBLIC         -> TableView        404 once the battle ended
 * GET    /table/{code}/picture       PUBLIC         -> image/jpeg       the map's picture, with unexplored rooms painted over
 * GET    /table/{code}/stream        PUBLIC  SSE    event "table": TableView, sent at once and on every change;
 *                                                   event "closed" when the battle ends
 */
export interface Evening {
  id: Id; sessionId: Id; currentSceneId: Id | null; visited: Id[]; hour: number
  readUpTo: Record<Id, number>; learned: Id[] /* in any session so far */; cues: Cue[]; log: string[]; battleId: Id | null
}
/** `at` is null when it was played before anybody took note. */
export interface LastPlayed { campaignId: Id; sessionId: Id; at: string | null }
/** `finds` is what is there to be taken, at most eight. Missing from an older backend means none. */
export interface CueDraft { prompt: string; read: string; lines: { who: string; say: string; how: string }[]; note: string; finds?: Find[] }
export interface Find { id: Id; name: string; amount: string; about: string; page: PageRef | null /* null is made up */; kept: boolean }
/** `sceneId` is null once the scene was removed: what was improvised there still happened. */
export interface Cue extends CueDraft { id: Id; sceneId: Id | null; kept: boolean }
export interface Battle {
  id: Id; eveningId: Id; sceneId: Id; tableCode: string; round: number; turnOf: Id | null
  map: BattleMap; combatants: Combatant[]
  nextSide: Side | null /* a hint, only where sides take turns */; pool: number
  areas: Area[]
  undo: string | null /* what would be taken back */
}
export type Side = 'PLAYERS' | 'FOES'
/**
 * Something fills a part of the map, measured in squares. `x` and `y` are the top left corner of a square, the middle of a circle,
 * or where a cone or a line starts. `size` is a side, a radius or a length, `angle` counts degrees clockwise from the right.
 */
export interface Area { id: Id; name: string; shape: 'CIRCLE' | 'SQUARE' | 'CONE' | 'LINE'; x: number; y: number; size: number; width: number /* of a line */; angle: number }
/** In turn order. Players have a null personId and profile, and only the `out` flag. */
export interface Combatant {
  id: Id; name: string; personId: Id | null; side: Side; x: number; y: number; hidden: boolean
  initiative: number | null; profile: CombatProfile | null; attacks: { name: string; effect: string }[]
  damage: Record<string, number> /* every marked box */; grave?: Record<string, number> /* how many of them are of the graver kind */
  out: boolean; condition: Condition
  space: number; marks: string[] /* conditions */; hadTheirTurn: boolean
  portraitId?: Id | null /* of a player. Everybody else has theirs in the story */
}
export type Blow = { combatantId: Id; amount: number }
export type Condition = 'UNHURT' | 'HURT' | 'BADLY_HURT' | 'OUT'
/** What players may see: no hidden combatant, no number, no clue that something is missing. */
export interface TableView {
  game: GameKey; round: number; turnOf: Id | null; map: BattleMap
  picture: string | null /* differs whenever the picture does */
  tokens: { id: Id; name: string; x: number; y: number; player: boolean; ally: boolean; portraitId: Id | null; condition: Condition; space: number; marks: string[] }[]
  areas: Area[]
}

/* Assistant. Everything it answers is a draft: nothing is stored until the GM keeps it through the endpoints above.
 * GET    /assistant                                 -> { available: boolean; leftToday: number }   not available without a key
 * It writes in the language of the story. The first two are told, and null or missing means the language of the idea.
 * POST   /assistant/questions        { game, idea, language } -> { questions: { question, suggestions: string[] }[] }  five of them
 * POST   /assistant/outline          { game, idea, answers: { question, answer }[], language } -> Outline   a whole story, sketched
 * POST   /assistant/person           { campaignId, brief } -> PersonDraft
 * POST   /assistant/scene            { sessionId, brief } -> SceneDraft
 * POST   /assistant/cue              { sessionId, sceneId, prompt } -> CueDraft       during play, must be quick
 * POST   /assistant/reply            { sessionId, sceneId, personId, said } -> Line   in character
 * POST   /assistant/music            { sessionId, sceneId, wish } -> { tracks: Omit<Track, 'id' | 'link'>[] }   music that exists, without addresses.
 *                                                                       sceneId may be null for the whole story, and `wish` empty
 * POST   /assistant/gaps             { sessionId }  -> { gaps: { question, why, suggestion }[] }   an empty suggestion leaves the answer to the GM
 * POST   /assistant/aftermath        { sessionId, told } -> { moves: { personId: Id | null; text: string }[] }
 * POST   /assistant/next-session     { sessionId, moves: string[] } -> NewSession     recap, opening and scenes
 * POST   /assistant/look-up          { game, question, campaignId } -> BookAnswer   what the GM's books say. campaignId may be null, and gives the
 *                                                                       language of the story. 422 when the question is empty
 * POST   /assistant/from-book        { campaignId, bookId, page, name } -> PersonDraft   somebody on that page, or running on to the next one.
 *                                                                       `name` may be empty when the page has only one. 422 when nobody is found there
 */
export interface Outline {
  title: string; premise: string; tone: string
  secrets: Secret[]
  people: (PersonDraft & { id: Id })[]
  session: NewSession
}
/**
 * In the app's own words. `answer` is empty when the books say nothing about it, and `pages` are then the nearest ones, or none.
 * `steps` is how it is done, in order. `rolls` is what is rolled against what. `table` is the small part of a table that matters.
 */
export interface BookAnswer {
  answer: string
  steps: { text: string; pages: number[] }[]
  rolls: { who: string; roll: string; against: string; pages: number[] }[]
  table: { head: string[]; rows: string[][]; pages: number[] } | null
  exceptions: { text: string; pages: number[] }[]
  pages: PageRef[] /* `pages` above are places in this list */
}

/* Suggestions: what an assistant wrote, waiting for the GM to decide.
 * GET    /suggestions                               -> SuggestionCard[]  newest first
 * GET    /suggestions/{id}                          -> Suggestion
 * POST   /suggestions/{id}/keep      SuggestedParts & { version } -> Kept   409 when something was added since it was read,
 *                                                   422 when there is no room for its session, as for writing one
 * POST   /suggestions/{id}/keep-changes  { changes: Id[], seen } -> Kept   only of CHANGES: the chosen ones or none of them. 409 when the
 *                                                                       GM changed something they are about since it was read
 * DELETE /suggestions/{id}                          -> 204
 */
export type SuggestionKind = 'STORY' | 'SESSION' | 'SCENE' | 'PERSON' | 'CHANGES'
export interface SuggestionCard {
  id: Id; kind: SuggestionKind; from: string; at: string; game: GameKey; title: string
  campaignId: Id | null; story: string | null; language: Language | null; people: number; secrets: number; scenes: number
  changes: number; about: string[] /* what the changes are about, in the order of the story */
}
export interface SuggestedParts {
  story: { title: string; premise: string; tone: string } | null
  people: (PersonDraft & { id: Id })[]; secrets: Secret[]
  session: { title: string; recap: string; opening: string; timeline: Hour[] } | null
  scenes: SceneDraft[]
}
export interface Suggestion extends SuggestedParts {
  id: Id; kind: SuggestionKind; from: string; at: string; game: GameKey; version: number
  campaignId: Id | null; sessionId: Id | null; language: Language | null
  /** Somebody or something it refers to was removed meanwhile, and will be left out. */
  incomplete: boolean
  /** Of CHANGES, in the order of the story. Empty for everything new. */
  changed: ChangedThing[]
  /** Goes back with the changes that are kept. */
  seen: number
}
/** `name` is what it is called now, which for a secret is how it begins. `sessionId` is where a scene is. */
export interface ChangedThing { subject: ChangeSubject; id: Id; name: string; sessionId: Id | null; changes: Change[] }
export type ChangeSubject = 'STORY' | 'PERSON' | 'SECRET' | 'SESSION' | 'SCENE'
/**
 * Words are rows of cells, whatever they are: a text is one row with one cell, and a list has a row for each entry.
 * A value of a sheet is a row of its key and the value, or no row, and people and secrets of a scene are ids.
 * An atmosphere is a row of its time, season and weather, with an empty text for what is unknown, or no row.
 */
export interface Change {
  id: Id; field: ChangeField
  row: { at: number; of: number } | null /* the only entry of a list it is about, where it is now. null when it is gone */
  state: ChangeState; now: string[][]; after: string[][]; reason: string
}
export type ChangeField = 'STORY_TITLE' | 'PREMISE' | 'TONE'
  | 'NAME' | 'ROLE' | 'GROUP' | 'HELLO' | 'LOOK' | 'VOICE' | 'WANTS' | 'FEARS' | 'NEVER' | 'ASK' | 'PUSH' | 'SHEET' | 'SKILLS' | 'ATTACKS' | 'GEAR'
  | 'SECRET' | 'SESSION_TITLE' | 'RECAP' | 'OPENING' | 'TIMELINE'
  | 'SCENE_NAME' | 'PLACE' | 'MOOD' | 'ATMOSPHERE' | 'READ_ALOUD' | 'SCENE_PEOPLE' | 'LOOK_CLOSER' | 'NOTES' | 'MOMENTS' | 'SCENE_SECRETS'
  | 'FIGHT_NAME' | 'FIGHT_BEGIN' | 'FIGHT_PLAN' | 'FIGHT_TWIST' | 'FIGHT_ENDINGS'
/** CHANGED_SINCE: the GM wrote something else there after the assistant read it, also while it was still thinking. ALREADY_SO and GONE cannot be kept. */
export type ChangeState = 'FITS' | 'CHANGED_SINCE' | 'ALREADY_SO' | 'GONE'
export interface Kept { campaignId: Id; sessionId: Id | null; personId: Id | null; sceneId: Id | null }

/* Illustration
 * GET    /pictures/{id}              PUBLIC         -> image/webp, image/png or image/jpeg, cacheable for ever
 * POST   /campaigns/{id}/people/{id}/portrait       -> Person           paints one with the GM's choice and gives it to the person.
 *                                                                       503 with what the GM can do about it, 429 once the day is used up,
 *                                                                       422 without room for it. Nothing is painted once the room is used up
 * PUT    /campaigns/{id}/people/{id}/portrait   JPEG or PNG -> Person   a portrait made elsewhere, at most 8 MB. 422 once the story has 500 of people,
 *                                                                       or without room for it
 * GET    /campaigns/{id}/people/{id}/portrait/description -> { text }   what the painter is told about the person
 * DELETE /campaigns/{id}/people/{id}/portrait       -> Person
 * POST   /campaigns/{id}/pictures    JPEG or PNG    -> { id }           a picture of a place, at most 8 MB. 422 once the story has 200 of places,
 *                                                                       or without room for it
 * All pictures of a GM have 2 GB together, as they are stored. A replaced portrait counts for another day.
 */

/* Samples
 * GET    /samples                                   -> Sample[]
 * POST   /samples/{key}                             -> { campaignId, sessionId }      a copy the GM owns. 422 when there is no room for its session, as for writing one
 */
export interface Sample { key: string; game: GameKey; title: string; line: string; language?: Language /* missing from an older backend */ }

/* Books: what a GM brings to their own shelf. Nobody else ever sees that they have it.
 * GET    /books                                     -> Shelf            by game and title
 * POST   /books/uploads              NewBook        -> Upload           422 over 300 MB, over 40 books, over 2 GB together, or without `mine`. The same file again
 *                                                                       goes on with the upload that is open. 409 when it is on the shelf already
 * GET    /books/uploads                             -> Upload[]         those that were not finished, kept for a week
 * PUT    /books/uploads/{id}/pieces/{number}   application/octet-stream -> Upload   exactly the bytes of that piece. Sending one twice is fine
 * POST   /books/uploads/{id}/finish                 -> Book             Safe to repeat: whoever asks again gets the same Book, for as long as it is on
 *                                                                       the shelf. While it is still being done the answer waits for it, up to 80
 *                                                                       seconds, then 409 with reason BEING_FINISHED: ask again.
 *                                                                       409 with reason PIECES_MISSING: read the upload again and send what is `wanted`.
 *                                                                       409 with reason ALREADY_THERE: this book is on the shelf already (also from
 *                                                                       POST /books/uploads).
 *                                                                       422 when it is no PDF, is locked, has over 2,000 pages or is not the announced
 *                                                                       file; the upload is gone then.
 *                                                                       404 when the upload was given up or refused before, or its book was removed.
 * DELETE /books/uploads/{id}                        -> 204
 * PUT    /books/{id}                 BookWords      -> Book             the last write wins
 * DELETE /books/{id}                                -> 204
 * GET    /books/{id}/file                           -> application/pdf  answers ranges, never cached by others
 * GET    /books/{id}/cover                          -> image/jpeg       404 until it is there
 * GET    /books/{id}/contents                       -> Chapter[]        the book's own bookmarks, or its headings
 * GET    /books/search?game=&q=&book=&limit=        -> Found            `book` is optional. Without AI, answers while the GM types
 * GET    /books/{id}/pages/{page}/marks?q=          -> Mark[]           where the words stand on the page
 * PUT    /books/{id}/place           { page }       -> 204              where the GM stopped reading
 * GET    /campaigns/{id}/pins                       -> Pin[]            pages a story keeps at hand, in the order they were pinned
 * POST   /campaigns/{id}/pins        { bookId, page, title } -> Pin[]   the same page again changes its title
 * DELETE /campaigns/{id}/pins/{id}                  -> Pin[]
 */
export type BookKind = 'RULES' | 'CREATURES' | 'EQUIPMENT' | 'ADVENTURE' | 'OTHER'
export interface BookWords { game: GameKey; title: string; kind: BookKind; language: Language | null }
/** `sha256` is the fingerprint of the whole file in small hexadecimal letters. `mine` confirms that it is the GM's own copy. */
export interface NewBook extends BookWords { size: number; sha256: string; mine: boolean }
/** Pieces are `pieceSize` bytes, the last one shorter, counted from 0. `wanted` are those to send: a few are enough for a file that is known. */
/** `reason` in the problem of a 409 of /books. */
export type ConflictReason = 'ALREADY_THERE' | 'PIECES_MISSING' | 'BEING_FINISHED'
export interface Upload extends BookWords { id: Id; size: number; sha256: string; pieceSize: number; wanted: number[]; since: string }
/**
 * READING: can be opened, and searched up to `read`. READY: every page that could be read is. PICTURES: there is hardly any text to search.
 * FAILED: it can be opened, but not searched.
 */
export type BookState = 'READING' | 'READY' | 'PICTURES' | 'FAILED'
export interface Book extends BookWords { id: Id; size: number; pages: number; read: number; state: BookState; place: number; cover: boolean; added: string }
/** `used` and `room` are bytes. `used` counts the books on the shelf and those on their way. */
export interface Shelf { books: Book[]; most: number /* a GM can have */; used?: number; room?: number }
/** Pages count from 1 in the file. `printed` is the number on the paper, null when there is none. */
export interface PageRef { bookId: Id; book: string; page: number; printed: string | null }
export interface Chapter { title: string; page: number; printed: string | null; chapters: Chapter[] }
export type PassageKind = 'TEXT' | 'TABLE' | 'CREATURE'
/** `path` are the headings above it, outermost first. `words` is an excerpt, cut into what matches and what does not. */
export interface Passage extends PageRef { id: Id; kind: PassageKind; heading: string; path: string[]; words: { text: string; hit: boolean }[] }
/** `meant` is what was looked for instead, when nothing had the words as typed. `reading` are books that are not searched to the end yet. */
export interface Found { passages: Passage[]; more: boolean; meant: string | null; reading: number }
/** In parts of the page, from 0 to 1, from its top left corner. */
export interface Mark { x: number; y: number; width: number; height: number }
export interface Pin extends PageRef { id: Id; title: string }
