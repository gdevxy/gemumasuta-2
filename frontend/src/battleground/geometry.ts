import type { BattleMap, Measure, Piece } from '@/api/contract'

/** Length of one square, in drawing units. */
export const SQUARE = 50

export interface Spot { x: number; y: number }

/** Somebody at the top left of the squares they take. */
export interface Standing extends Spot { space?: number }

export type Block = Pick<Piece, 'x' | 'y' | 'w' | 'h'>

export const drawnBox = ({ x, y, w, h }: Block) => ({ x: x * SQUARE, y: y * SQUARE, width: w * SQUARE, height: h * SQUARE })

export const covers = ({ x, y, w, h }: Block, spot: Spot) => spot.x >= x && spot.x < x + w && spot.y >= y && spot.y < y + h

export const centreOf = ({ x, y, space = 1 }: Standing): Spot => ({ x: (x + space / 2) * SQUARE, y: (y + space / 2) * SQUARE })

const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value))

export const insideMap = (map: BattleMap, { x, y, space = 1 }: Standing): Spot => ({
  x: between(0, x, map.width - space),
  y: between(0, y, map.height - space),
})

/** Where somebody of that size lands when their middle is put down here. */
export const squareAt = (map: BattleMap, drawn: Spot, space = 1): Spot =>
  insideMap(map, { x: Math.floor(drawn.x / SQUARE - (space - 1) / 2), y: Math.floor(drawn.y / SQUARE - (space - 1) / 2), space })

/** The two squares of large ones that are closest to each other. */
export const nearest = (one: Standing, other: Standing): [Spot, Spot] => {
  const reach = (from: Standing, to: Spot): Spot => ({ x: between(from.x, to.x, from.x + (from.space ?? 1) - 1), y: between(from.y, to.y, from.y + (from.space ?? 1) - 1) })
  const from = reach(one, other)
  const to = reach(other, from)
  return [reach(one, to), to]
}

export const METRES: Measure = { unit: 'm', perSquare: 1, straightDiagonals: false }

/** How far apart they are, the way the game counts. */
export const distanceBetween = ({ perSquare, straightDiagonals }: Measure, one: Standing, other: Standing) => {
  const [from, to] = nearest(one, other)
  const [across, down] = [Math.abs(to.x - from.x), Math.abs(to.y - from.y)]
  return Math.round(straightDiagonals ? Math.max(across, down) : Math.hypot(across, down)) * perSquare
}

const UNITS: Record<string, { short: string; one: string; many: string }> = {
  m: { short: 'm', one: 'metre', many: 'metres' }, ft: { short: 'ft', one: 'foot', many: 'feet' }, squares: { short: 'sq', one: 'square', many: 'squares' },
}

export const inUnits = ({ unit }: Measure, distance: number) => `${distance} ${UNITS[unit]?.short ?? unit}`

export const inWords = ({ unit }: Measure, distance: number) => `${distance} ${(distance === 1 ? UNITS[unit]?.one : UNITS[unit]?.many) ?? unit}`

const key = (x: number, y: number) => `${x},${y}`

/** The squares covered by several rectangles, seen as one shape. */
export class Region {
  private readonly squares = new Map<string, Spot>()

  static of(pieces: Block[]) {
    const region = new Region()
    for (const piece of pieces) region.add(piece)
    return region
  }

  private add({ x, y, w, h }: Block) {
    for (let column = x; column < x + w; column++) {
      for (let row = y; row < y + h; row++) this.squares.set(key(column, row), { x: column, y: row })
    }
  }

  without(other: Region) {
    const rest = new Region()
    for (const [at, square] of this.squares) if (!other.squares.has(at)) rest.squares.set(at, square)
    return rest
  }

  with(other: Region) {
    const both = new Region()
    for (const [at, square] of [...this.squares, ...other.squares]) both.squares.set(at, square)
    return both
  }

  has = (x: number, y: number) => this.squares.has(key(x, y))

  get all() { return [...this.squares.values()] }

  get isEmpty() { return this.squares.size === 0 }

  /** Squares are merged into rows, so that no hairline shows between neighbours. */
  get fill() {
    const rows = [...this.squares.values()].filter(({ x, y }) => !this.has(x - 1, y))
    return rows.map(({ x, y }) => {
      let end = x + 1
      while (this.has(end, y)) end++
      return `M${x * SQUARE} ${y * SQUARE}H${end * SQUARE}V${(y + 1) * SQUARE}H${x * SQUARE}Z`
    }).join('')
  }

  /** Edges facing the light, which comes from the top left. */
  get litEdges() {
    return this.edges(({ x, y }) => [
      this.has(x, y - 1) ? '' : `M${x * SQUARE} ${y * SQUARE}h${SQUARE}`,
      this.has(x - 1, y) ? '' : `M${x * SQUARE} ${y * SQUARE}v${SQUARE}`,
    ])
  }

  get shadedEdges() {
    return this.edges(({ x, y }) => [
      this.has(x, y + 1) ? '' : `M${x * SQUARE} ${(y + 1) * SQUARE}h${SQUARE}`,
      this.has(x + 1, y) ? '' : `M${(x + 1) * SQUARE} ${y * SQUARE}v${SQUARE}`,
    ])
  }

  private edges(around: (square: Spot) => string[]) {
    return [...this.squares.values()].flatMap(around).join('')
  }
}

/** Always the same number between 0 and 1 for the same place, so that a map never flickers. */
export const chance = (x: number, y: number, salt = 0) => {
  const value = Math.sin(x * 127.1 + y * 311.7 + salt * 74.7) * 43758.5453
  return value - Math.floor(value)
}

const STACK_STEP = 13

/** Where tokens are drawn. Those sharing a square are fanned out, so that nobody disappears under a friend. */
export const drawnSpots = (tokens: (Standing & { id: string })[]): Map<string, Spot> => new Map(tokens.map((token) => {
  const together = tokens.filter(({ x, y }) => x === token.x && y === token.y)
  const shift = (together.findIndex(({ id }) => id === token.id) - (together.length - 1) / 2) * STACK_STEP
  const { x, y } = centreOf(token)
  return [token.id, { x: x + shift, y: y + shift }]
}))
