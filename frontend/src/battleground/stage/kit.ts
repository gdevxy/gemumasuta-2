import {
  BoxGeometry, type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Quaternion, TorusGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { SURFACE, type Surface } from './surfaces'

export type Point = readonly [x: number, y: number, z: number]

export interface Part {
  at?: Point
  turn?: Point
  color: string
  of?: Surface
  /** How strongly it shines by itself. */
  glow?: number
}

export type Chance = (low?: number, high?: number) => number

/** Always the same numbers for the same seed, so that a map looks the same on every screen. */
export const chanceOf = (seed: number): Chance => {
  let state = Math.floor(seed * 7919 + 17) >>> 0
  return (low = 0, high = 1) => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return low + (((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296) * (high - low)
  }
}

type Attribute = ReturnType<BufferGeometry['getAttribute']>

const ONE = new Vector3(1, 1, 1)

const constant = (count: number, ...values: number[]) => {
  const all = new Float32Array(count * values.length)
  for (let index = 0; index < all.length; index++) all[index] = values[index % values.length] ?? 0
  return new Float32BufferAttribute(all, values.length)
}

/** Collects the parts of a map. Coordinates are squares: x to the right, y up, z down the map. */
export class Kit {
  private readonly parts: BufferGeometry[] = []
  private readonly places: Matrix4[] = [new Matrix4()]
  private burnt = 0
  private grain = 0

  /** Everything built inside stands there, turned by so many degrees. */
  within(x: number, z: number, degrees: number, build: () => void, height = 0) {
    const here = new Matrix4().compose(new Vector3(x, height, z), new Quaternion().setFromEuler(new Euler(0, (-degrees * Math.PI) / 180, 0)), ONE)
    this.places.push(new Matrix4().multiplyMatrices(this.place, here))
    build()
    this.places.pop()
  }

  charred(amount: number, build: () => void) {
    this.burnt = amount
    build()
    this.burnt = 0
  }

  private get place() { return this.places[this.places.length - 1] ?? new Matrix4() }

  box(wide: number, high: number, deep: number, part: Part, round = 0.02) {
    const corner = Math.min(round, wide / 2.01, high / 2.01, deep / 2.01)
    this.add(corner > 0.004 ? new RoundedBoxGeometry(wide, high, deep, 1, corner) : new BoxGeometry(wide, high, deep), part)
  }

  rod(radius: number, long: number, part: Part, { top = radius, sides = 14 }: { top?: number; sides?: number } = {}) {
    const shape = new CylinderGeometry(top, radius, long, sides).toNonIndexed()
    const at = shape.getAttribute('position')
    // Grain runs along the rod and around it.
    const grain = at.clone()
    for (let index = 0; index < at.count; index++) {
      const [x, y, z] = [at.getX(index), at.getY(index), at.getZ(index)]
      const cap = Math.hypot(x, z) < radius * 0.02 || Math.abs(shape.getAttribute('normal').getY(index)) > 0.9
      grain.setXYZ(index, cap ? x : y, 0, cap ? z : Math.atan2(z, x) * radius)
    }
    this.add(shape, part, grain)
  }

  cone(radius: number, high: number, part: Part, sides = 10) { this.add(new ConeGeometry(radius, high, sides), part) }

  ring(radius: number, thick: number, part: Part) { this.add(new TorusGeometry(radius, thick, 8, 28), part) }

  /** An uneven lump, such as a stone or the crown of a tree. */
  lump(size: Point, part: Part, { rough = 0.18, detail = 1, chance }: { rough?: number; detail?: number; chance: Chance }) {
    const shape = new IcosahedronGeometry(1, detail)
    const points = shape.getAttribute('position')
    const moved = new Map<string, number>()
    for (let index = 0; index < points.count; index++) {
      const key = [points.getX(index), points.getY(index), points.getZ(index)].map((value) => value.toFixed(3)).join()
      const stretch = moved.get(key) ?? 1 + chance(-rough, rough)
      moved.set(key, stretch)
      points.setXYZ(index, points.getX(index) * stretch * size[0], points.getY(index) * stretch * size[1], points.getZ(index) * stretch * size[2])
    }
    shape.computeVertexNormals()
    this.add(shape, part)
  }

  /** Something flat made elsewhere, already in place. */
  add(shape: BufferGeometry, { of = 'painted', ...part }: Part, grain?: Attribute) { this.put(shape, SURFACE[of], part, grain) }

  put(shape: BufferGeometry, surface: number, { at = [0, 0, 0], turn = [0, 0, 0], color, glow = 0 }: Omit<Part, 'of'>, grain?: Attribute) {
    const flat = shape.index ? shape.toNonIndexed() : shape
    const count = flat.getAttribute('position').count
    this.grain += 1.37
    const local = (grain ?? flat.getAttribute('position')).clone()
    for (let index = 0; index < count; index++) local.setXYZ(index, local.getX(index) + this.grain, local.getY(index), local.getZ(index) + this.grain * 0.7)
    flat.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), ONE)).applyMatrix4(this.place)
    const { r, g, b } = new Color(color)
    for (const name of Object.keys(flat.attributes)) if (name !== 'position' && name !== 'normal') flat.deleteAttribute(name)
    flat.setAttribute('color', constant(count, r, g, b))
    flat.setAttribute('made', constant(count, surface, glow, this.burnt))
    flat.setAttribute('local', local)
    this.parts.push(flat)
  }

  build() {
    if (this.parts.length === 0) return null
    const whole = mergeGeometries(this.parts)
    for (const part of this.parts) part.dispose()
    return whole
  }
}
