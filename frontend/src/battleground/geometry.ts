import type { BattleMap, Piece } from '@/api/contract'

/** Length of one square, in drawing units. */
export const SQUARE = 50

export interface Spot { x: number; y: number }

export type Block = Pick<Piece, 'x' | 'y' | 'w' | 'h'>

export const drawnBox = ({ x, y, w, h }: Block) => ({ x: x * SQUARE, y: y * SQUARE, width: w * SQUARE, height: h * SQUARE })

export const covers = ({ x, y, w, h }: Block, spot: Spot) => spot.x >= x && spot.x < x + w && spot.y >= y && spot.y < y + h

export const centreOf = ({ x, y }: Spot): Spot => ({ x: (x + 0.5) * SQUARE, y: (y + 0.5) * SQUARE })

export const metresBetween = (from: Spot, to: Spot) => Math.round(Math.hypot(to.x - from.x, to.y - from.y))

const between = (low: number, value: number, high: number) => Math.max(low, Math.min(high, value))

export const insideMap = (map: BattleMap, { x, y }: Spot): Spot => ({
  x: between(0, x, map.width - 1),
  y: between(0, y, map.height - 1),
})

export const squareAt = (map: BattleMap, drawn: Spot): Spot =>
  insideMap(map, { x: Math.floor(drawn.x / SQUARE), y: Math.floor(drawn.y / SQUARE) })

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
export const drawnSpots = (tokens: (Spot & { id: string })[]): Map<string, Spot> => new Map(tokens.map((token) => {
  const together = tokens.filter(({ x, y }) => x === token.x && y === token.y)
  const shift = (together.findIndex(({ id }) => id === token.id) - (together.length - 1) / 2) * STACK_STEP
  const { x, y } = centreOf(token)
  return [token.id, { x: x + shift, y: y + shift }]
}))
