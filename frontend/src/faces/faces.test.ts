import { globSync, readdirSync, readFileSync } from 'node:fs'
import { games } from '../test/data/games'
import { vampire } from '../test/data/vampire'
import { strayRules } from '../test/strayRules'
import { faceOf, FACES, frontOf, GAMES, hasFace } from '.'
import { DEFAULT_GAME } from './default'

const FOLDER = 'src/faces'
const RULES = '../src/main/resources/games'

/** What a face may leave to the default one. */
const MAY_BE_MISSING = /^--(map-.+|shade|billboard|card-height|round-token)$/

const read = (path: string) => readFileSync(path, 'utf8')
const stylesOf = (game: string) => globSync(`${FOLDER}/${game}/**/*.css`).map(read).join('\n')
const tokensOf = (styles: string) => new Set(Array.from(styles.matchAll(/^ {2}(--[\w-]+):/gm), ([, name = '']) => name))
const twice = <T,>(all: readonly T[]) => all.filter((one, index) => all.indexOf(one) !== index)

/** Reading every source file takes a while on a busy machine. */
const LONG = 60_000

describe('a face', () => {
  it('is found in every folder, and nowhere else', () => {
    const folders = readdirSync(FOLDER, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name)
    expect(folders).toEqual(GAMES.toSorted())
  })

  it.each(GAMES)('has everything it needs in the folder of %s', (game) => {
    expect(readdirSync(`${FOLDER}/${game}`)).toEqual(expect.arrayContaining(['Emblem.tsx', 'Sleeve.tsx', 'face.ts', 'tokens.css']))
    const usual = [...tokensOf(stylesOf(DEFAULT_GAME))].filter((token) => !MAY_BE_MISSING.test(token))
    const own = tokensOf(stylesOf(game))
    expect(usual.length).toBeGreaterThan(50)
    expect(usual.filter((token) => !own.has(token))).toEqual([])
    expect(stylesOf(game)).toContain(`.ribbon[data-game='${game}'] .ribbon-band`)
  })

  it.each(GAMES)('changes nothing but %s', (game) => {
    const named = Array.from(stylesOf(game).matchAll(/data-game[~|^$*]?=['"]?([\w-]+)/g), ([, name]) => name)
    expect(new Set(named)).toEqual(new Set([game]))
    expect(strayRules(stylesOf(game), game, game === DEFAULT_GAME ? [':where(:root)', '#landing'] : [])).toEqual([])
  })

  it('names its movements like nobody else', () => {
    const movements = globSync('src/**/*.css').flatMap((path) =>
      Array.from(read(path).matchAll(/@keyframes\s+([\w-]+)/g), ([, name = '']) => ({ name, ofFace: path.startsWith(FOLDER) })))
    const taken = twice(movements.map(({ name }) => name))
    expect(movements.filter(({ name, ofFace }) => ofFace && taken.includes(name))).toEqual([])
  })

  it.each([FOLDER, 'e2e/faces'].flatMap((parent) => globSync(`${parent}/*/face.ts`)))('in %s loads its own parts only with a story', (path) => {
    const hasOwn = globSync(path.replace('face.ts', 'signature/index.tsx')).length > 0
    expect(read(path).includes("signature: () => import('./signature')")).toBe(hasOwn)
    expect(read(path)).not.toMatch(/from '\.\/signature/)
  })

  it('has a place among the others, and letters of its own', () => {
    expect(twice(FACES.map(({ order }) => order))).toEqual([])
    expect(twice(FACES.flatMap(({ vignettes }) => vignettes))).toEqual([])
  })

  it.each([...games, vampire])('of $name has places its scenes can have, and its words', ({ key, battlefield, words }) => {
    expect(hasFace(key)).toBe(true)
    const face = faceOf(key)
    for (const mood of [face.front, face.work, ...face.covers]) expect(battlefield.scenery.moods).toContain(mood)
    expect(face.badlyHurt).toBe(words.badlyHurt)
  })

  it('is borrowed by a game that has none', () => {
    expect(hasFace('a-game-from-tomorrow')).toBe(false)
    expect(faceOf('a-game-from-tomorrow').key).toBe(DEFAULT_GAME)
    expect(faceOf().key).toBe(DEFAULT_GAME)
  })

  it('starts where it is known, unless its game has no such place', () => {
    const { front } = faceOf(DEFAULT_GAME)
    expect(frontOf(DEFAULT_GAME, ['TAVERN', front])).toBe(front)
    expect(frontOf('a-game-from-tomorrow', ['TAVERN', 'FOREST'])).toBe('TAVERN')
  })
})

it('names no game outside its folder', () => {
  const isAllowed = (path: string) => [
    /^src\/faces\//,
    /^src\/test\//,
    /\.test\.tsx?$/,
    /^src\/features\/credits\//,
    /^src\/features\/signin\/(index\.tsx|signin\.css)$/,
  ].some((allowed) => allowed.test(path))
  const names = new RegExp(FACES.flatMap(({ key, name }) => [key, name]).join('|'), 'i')
  const files = [...globSync('src/**/*.{ts,tsx,css,json}'), ...globSync('*.{ts,js,html}')]
  expect(files.length).toBeGreaterThan(300)
  expect(files.filter((path) => !isAllowed(path) && names.test(read(path)))).toEqual([])
}, LONG)

it('gives every game of the backend exactly one face, and every face a game', () => {
  const files = globSync(`${RULES}/**/*.yaml`)
  expect(files.length, `There are no rules files in ${RULES}`).toBeGreaterThan(0)
  const keys = files.map((path) => /^key:\s*['"]?([\w-]+)/m.exec(read(path))?.[1] ?? `${path} has no key`)
  expect(keys.toSorted()).toEqual(GAMES.toSorted())
})
