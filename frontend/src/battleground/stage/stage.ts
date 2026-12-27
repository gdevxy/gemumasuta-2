import {
  Color, CustomBlending, DirectionalLight, HalfFloatType, Mesh, MeshDepthMaterial, OneFactor, OrthographicCamera, PCFShadowMap, PlaneGeometry, type BufferGeometry, PointLight, RGBADepthPacking, Scene,
  ShaderMaterial, SRGBColorSpace, type Texture, TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { BattleMap, Piece } from '@/api/contract'
import { type Air, airOf } from '../air/weather'
import { modelOf } from '../models'
import { headingOf, seedOf } from '../Things'
import { Darkroom } from './develop'
import { chanceOf, Kit, type Part } from './kit'
import { type Lamp, lights } from './lights'
import { Mirror } from './mirror'
import { squaresOf } from './squares'
import { structure } from './structure'
import { type Moving, paintMoving } from './moving'
import { AIR, createMaterial } from './surfaces'
import { surroundingsOf } from './surroundings'
import { CannotPaint } from '../painting'
import { BUILDS, type Era, wreck } from './things'

export type { Era } from './things'
export type { Moving } from './moving'

export interface Order {
  map: BattleMap
  era: Era
  air: Air
  /** The address of a picture that takes the place of the floors. */
  picture: string | null
  /** How many dots a square should be wide, if there is room for them. */
  detail: number
  signal: AbortSignal
  /** Called with a first impression, and again when it is finished. `embers` only holds the light of what burns. */
  onPicture: (picture: { still: ImageBitmap; embers: ImageBitmap | null }) => void
}

const MOST_DOTS = matchMedia('(pointer: coarse)').matches ? 2_500_000 : 5_500_000
const SAMPLES = 44
const FIRST_LOOK = 8
/** Slow computers stop here, with a little more noise in the shadows. */
const LONGEST = 2_600
/** A computer that needs this long for a first impression is better off with drawings. */
const HOPELESS = 6_000
const AT_ONCE = 4
const LEAN = 0.16

const REMAINS: Record<string, Pick<Part, 'color' | 'of'>> = {
  wood: { color: '#7a5330', of: 'wood' }, steel: { color: '#75858a', of: 'metal' }, stone: { color: '#8f8a80', of: 'stone' }, cloth: { color: '#7d6a4a', of: 'cloth' },
}
const REMAINS_OF: Partial<Record<string, keyof typeof REMAINS>> = {
  CONTAINER: 'steel', SERVER: 'steel', MACHINE: 'steel', TANK: 'steel', BARRIER: 'stone', PILLAR: 'stone', STATUE: 'stone', ALTAR: 'stone', COFFIN: 'stone', BOULDER: 'stone', STALAGMITE: 'stone',
  WELL: 'stone', RUBBLE: 'stone', SOFA: 'cloth', TENT: 'cloth', SACKS: 'cloth', CAR: 'steel', VAN: 'steel', TRUCK: 'steel', AIRCRAFT: 'steel', ANVIL: 'steel',
}

const standing = (kit: Kit, piece: Piece, map: BattleMap, era: Era) => {
  if (piece.state === 'ABSENT') return
  const thing = modelOf(piece).thing ?? 'CRATE'
  const space = { long: Math.max(piece.w, piece.h) * 0.96, wide: Math.min(piece.w, piece.h) * 0.96, chance: chanceOf(seedOf(piece)), era }
  const remains = REMAINS[REMAINS_OF[thing] ?? 'wood'] ?? { color: '#7a5330' }
  const room = map.rooms.findLast(({ x, y, w, h }) => piece.x >= x && piece.x < x + w && piece.y >= y && piece.y < y + h)
  kit.within(piece.x + piece.w / 2, piece.y + piece.h / 2, headingOf(piece, map), () => {
    const whole = () => BUILDS[thing]?.(kit, space)
    if (piece.state === 'BROKEN') kit.charred(0.6, () => { if (piece.kind === 'VEHICLE') whole(); wreck(kit, space, remains) })
    else if (piece.state === 'BURNING') kit.charred(0.55, whole)
    else whole()
  }, room?.raised ? 0.3 : 0)
}

const build = (map: BattleMap, era: Era, picture: boolean) => {
  const kit = new Kit()
  const { holes } = structure(kit, map, era, picture)
  for (const { x, y, w, h } of holes) kit.within(x + w / 2, y + h / 2, w >= h ? 0 : 90, () => wreck(kit, { long: Math.max(w, h), wide: Math.min(w, h), chance: chanceOf(x + y) }, { color: '#8f8a80', of: 'stone' }))
  for (const piece of map.pieces) if (piece.kind === 'COVER' || piece.kind === 'VEHICLE') standing(kit, piece, map, era)
  const fittings = new Kit()
  const beams: BufferGeometry[] = []
  const lamps = lights(fittings, map, beams)
  return { shape: kit.build(), fittings: fittings.build(), beams: beams.length > 0 ? mergeGeometries(beams) : null, lamps }
}

const COPY = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }'

const adding = new ShaderMaterial({
  uniforms: { from: { value: null }, share: { value: 1 } }, vertexShader: COPY, depthTest: false, depthWrite: false, transparent: true,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
  fragmentShader: 'varying vec2 at; uniform sampler2D from; uniform float share; void main() { gl_FragColor = vec4(min(texture2D(from, at).rgb, vec3(12.)) * share, share); }',
})

const nextMoment = () => new Promise((resolve) => setTimeout(resolve))

/** Browsers slow down what nobody sees, so the rest of the picture waits. */
const untilSeen = (signal: AbortSignal) => new Promise<void>((resolve) => {
  if (!document.hidden || signal.aborted) return resolve()
  const go = () => {
    if (document.hidden && !signal.aborted) return
    document.removeEventListener('visibilitychange', go)
    signal.removeEventListener('abort', go)
    resolve()
  }
  document.addEventListener('visibilitychange', go)
  signal.addEventListener('abort', go)
})

/** Spreads samples evenly, whatever their number. */
const spread = (index: number, base: number) => {
  let [value, part, left] = [0, 1 / base, index + 1]
  while (left > 0) {
    value += part * (left % base)
    left = Math.floor(left / base)
    part /= base
  }
  return value
}

class Stage {
  private readonly canvas = document.createElement('canvas')
  private readonly renderer: WebGLRenderer
  private readonly quad = new FullScreenQuad()
  private readonly surface = createMaterial()
  private readonly mirror = new Mirror()
  private readonly depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })

  constructor() {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.renderer.setPixelRatio(1)
    this.renderer.autoClear = true
    this.renderer.setClearColor(0x000000, 1)
    // Asking for mistakes would make the page wait until everything is prepared.
    this.renderer.debug.checkShaderErrors = false
  }

  private moving: Promise<Moving> | null = null

  paintMoving() { return (this.moving ??= paintMoving(this.renderer)) }

  /** Orders are only taken down at first. This is when they are done. */
  private async caughtUp() {
    const gl = this.renderer.getContext() as WebGL2RenderingContext
    const mark = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0)
    gl.flush()
    do await nextMoment(); while (mark && !gl.isContextLost() && gl.getSyncParameter(mark, gl.SYNC_STATUS) === gl.UNSIGNALED)
    gl.deleteSync(mark)
  }

  dispose() {
    this.surface.solid.dispose()
    this.surface.air.dispose()
    this.mirror.dispose()
    this.depth.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }

  async paint({ map, era, air, detail, signal, onPicture }: Order, underneath: Texture | null) {
    const dots = Math.min(detail, Math.sqrt(MOST_DOTS / (map.width * map.height)), this.renderer.capabilities.maxTextureSize / Math.max(map.width, map.height))
    const size = new Vector2(Math.round(map.width * dots), Math.round(map.height * dots))
    const show = new Showing({ renderer: this.renderer, quad: this.quad, surface: this.surface, mirror: this.mirror, depth: this.depth }, size, { map, era, air }, underneath)
    try {
      let [spent, prepared] = [0, 0]
      for (let sample = 0; sample < SAMPLES; sample++) {
        const started = performance.now()
        show.expose(sample)
        if (sample % 2) await this.caughtUp()
        spent += performance.now() - started
        // The first ones also wait for the graphics chip to get ready, which says nothing about how fast it is.
        if (sample === 1) prepared = spent
        if (sample < FIRST_LOOK && spent > HOPELESS) throw new CannotPaint('This computer is too slow to paint')
        const last = sample === SAMPLES - 1 || (sample >= FIRST_LOOK && spent - prepared > LONGEST)
        if (sample === FIRST_LOOK || last) onPicture(await show.develop(sample + 1))
        if (last) break
        await untilSeen(signal)
        if (signal.aborted && (sample > FIRST_LOOK || document.hidden)) return
      }
    } finally {
      show.dispose()
    }
  }
}

interface Tools { renderer: WebGLRenderer; quad: FullScreenQuad; surface: ReturnType<typeof createMaterial>; mirror: Mirror; depth: MeshDepthMaterial }

const SUNLIGHT: Record<Air['hour'] | 'rain', { sun: string; sunny: number; sky: string; bright: number; through: number }> = {
  day: { sun: '#fff0d8', sunny: 3.6, sky: '#c4daf8', bright: 1.6, through: 0.12 },
  dusk: { sun: '#f0b48c', sunny: 0.9, sky: '#7f92c4', bright: 1.35, through: 0.08 },
  night: { sun: '#8fb0e0', sunny: 1.5, sky: '#8aa0c6', bright: 1.72, through: 0.03 },
  rain: { sun: '#92a6c4', sunny: 0.8, sky: '#8395aa', bright: 1.3, through: 0.02 },
}
/** Below a roof the moon has little to say. Stone stays cool, wood does not. */
const INDOORS: Record<Air['look'], string> = { city: '#fffaf0', works: '#e8e0d4', hearth: '#f0dcc4', dungeon: '#ece4d8', cave: '#ece4d8', meadow: '#ffecd8', frost: '#f4dcc8', desert: '#d8c4a8' }
/** Snow and sand throw so much light back that a fire needs less of it. */
const DAZZLING: Partial<Record<Air['look'], number>> = { frost: 0.42, desert: 0.7 }
/** How high light still hangs in the air. */
const CEILING = 1.7
const HAZE = 0.026

class Showing {
  private readonly scene = new Scene()
  private readonly camera: OrthographicCamera
  private readonly sun = new DirectionalLight()
  private readonly sky = new DirectionalLight()
  private readonly bulbs = Array.from({ length: AT_ONCE }, () => new PointLight())
  private readonly mesh: Mesh
  private readonly fittings: Mesh | null
  private readonly beams: Mesh | null
  private readonly slice: Mesh
  private readonly squares: Texture
  private readonly frame: WebGLRenderTarget
  private readonly sums: Record<'day' | 'lamps' | 'embers', WebGLRenderTarget>
  private readonly darkroom: Darkroom
  private readonly still: Lamp[]
  private readonly alive: Lamp[]
  private readonly renderer: WebGLRenderer
  private readonly quad: FullScreenQuad
  private readonly surface: Tools['surface']
  private readonly map: BattleMap
  private readonly air: Air

  constructor({ renderer, quad, surface, mirror, depth }: Tools, private readonly size: Vector2, { map, era, air }: Pick<Order, 'map' | 'era' | 'air'>, picture: Texture | null) {
    this.renderer = renderer
    this.quad = quad
    this.surface = surface
    this.map = map
    this.air = air
    if (picture) picture.colorSpace = SRGBColorSpace
    const { shape, fittings, beams, lamps } = build(map, era, picture !== null)
    this.still = lamps.filter(({ alive }) => !alive)
    this.alive = lamps.filter(({ alive }) => alive)
    this.squares = squaresOf(map, air)
    this.mesh = new Mesh(shape ?? undefined, surface.solid)
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.customDepthMaterial = depth
    // A light would throw the shadow of its own stand all around itself.
    this.fittings = fittings && new Mesh(fittings, surface.solid)
    this.beams = beams && Object.assign(new Mesh(beams, surface.air), { renderOrder: 2 })
    this.slice = this.sliceOfAir()
    for (const mesh of [this.mesh, this.fittings, this.beams, this.slice]) {
      if (!mesh) continue
      mesh.frustumCulled = false
      this.scene.add(mesh)
    }
    const target = () => new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, depthBuffer: false })
    this.frame = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType })
    this.sums = { day: target(), lamps: target(), embers: target() }
    this.darkroom = new Darkroom(renderer, quad, size, air)
    this.camera = new OrthographicCamera(-map.width / 2, map.width / 2, map.height / 2, -map.height / 2, 1, 80)
    const reach = Math.hypot(map.width, map.height) / 2 + 2
    for (const light of [this.sun, this.sky]) {
      light.castShadow = true
      Object.assign(light.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 120 })
      light.shadow.mapSize.set(light === this.sun ? 4096 : 2048, light === this.sun ? 4096 : 2048)
      light.shadow.bias = -0.0006
      light.shadow.normalBias = 0.02
      light.target.position.set(map.width / 2, 0, map.height / 2)
      this.scene.add(light, light.target)
    }
    for (const bulb of this.bulbs) {
      bulb.castShadow = true
      bulb.shadow.mapSize.set(512, 512)
      bulb.shadow.bias = -0.004
      bulb.shadow.normalBias = 0.03
      bulb.shadow.camera.near = 0.05
      this.scene.add(bulb)
    }
    for (const sum of Object.values(this.sums)) this.clear(sum)
    const { bright, sky } = SUNLIGHT[air.hour]
    mirror.paint(renderer, [shape, fittings].filter((one) => one !== null), lamps, { squares: new Vector2(map.width, map.height), dots: size, sky: new Color(sky).multiplyScalar(bright * 0.16), isWet: air.falling === 'rain' })
    this.prepare(mirror.texture, picture)
  }

  private sliceOfAir() {
    const { width, height } = this.map
    const kit = new Kit()
    kit.put(new PlaneGeometry(width + 1, height + 1).rotateX(-Math.PI / 2), AIR, { at: [width / 2, 0, height / 2], color: '#ffffff' })
    const slice = new Mesh(kit.build() ?? undefined, this.surface.air)
    slice.receiveShadow = true
    slice.renderOrder = 1
    return slice
  }

  private prepare(mirror: Texture | null, picture: Texture | null) {
    const { air, surface: { uniforms } } = this
    const { above, far, sun, signs, ceiling, corner, panels } = surroundingsOf(air)
    const { through, sun: sunlight } = SUNLIGHT[air.hour]
    const now = {
      uSize: new Vector2(this.map.width, this.map.height), uPicture: picture, uSquares: this.squares, uMirror: mirror,
      uDay: air.hour === 'day' ? 1 : 0, uRain: air.falling === 'rain' ? 1 : 0, uSnow: air.falling === 'snow' ? 1 : 0, uUnder: air.hour === 'day' ? new Color(1, 1, 1) : new Color(INDOORS[air.look]), uThrough: new Color(sunlight).multiplyScalar(through),
      uAbove: above, uFar: far, uGleam: sun, uCeiling: ceiling, uCorner: corner, uSigns: signs, uPanels: panels,
    }
    for (const [name, value] of Object.entries(now)) uniforms[name as keyof typeof now].value = value
  }

  expose(sample: number) {
    this.aim(sample)
    this.surface.uniforms.uTurn.value.set(spread(sample, 2), spread(sample, 3))
    this.slice.position.y = 0.04 + CEILING * spread(sample, 11)
    this.slice.visible = this.air.mist > 0
    this.daylight(sample)
    this.bulbs.forEach((bulb) => { bulb.visible = false })
    this.add('day')
    this.sun.visible = this.sky.visible = false
    this.bulbs.forEach((bulb) => { bulb.visible = true })
    this.lamplight('lamps', this.still, sample)
    this.lamplight('embers', this.alive, sample)
    this.sun.visible = this.sky.visible = true
  }

  private aim(sample: number) {
    const [dx, dz] = [(spread(sample, 2) - 0.5) / (this.size.x / this.map.width), (spread(sample, 3) - 0.5) / (this.size.y / this.map.height)]
    this.camera.position.set(this.map.width / 2 + dx, 40, this.map.height / 2 + dz)
    this.camera.up.set(0, 0, -1)
    this.camera.lookAt(this.map.width / 2 + dx, 0, this.map.height / 2 + dz)
    this.camera.updateMatrixWorld()
    this.camera.updateProjectionMatrix()
    // Things lean a little up the picture, so that their fronts can be seen while every square stays where it is.
    const { elements } = this.camera.projectionMatrix
    const up = elements[5] ?? 1
    elements[9] = up * LEAN
    elements[13] = (elements[13] ?? 0) + up * LEAN * 40
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert()
  }

  private daylight(sample: number) {
    const middle = new Vector3(this.map.width / 2, 0, this.map.height / 2)
    const [turn, out] = [spread(sample, 2) * Math.PI * 2, Math.sqrt(spread(sample, 3)) * 0.12]
    this.sun.position.copy(middle).add(new Vector3(-0.62 + Math.cos(turn) * out, 1, -0.7 + Math.sin(turn) * out).normalize().multiplyScalar(60))
    const { sun, sunny, sky, bright } = SUNLIGHT[this.air.falling === 'rain' ? 'rain' : this.air.hour]
    this.sun.color.set(sun)
    this.sun.intensity = sunny
    const [angle, height] = [spread(sample, 5) * Math.PI * 2, Math.sqrt(1 - spread(sample, 7) * 0.96)]
    const low = Math.sqrt(1 - height * height)
    this.sky.position.copy(middle).add(new Vector3(Math.cos(angle) * low, height, Math.sin(angle) * low).multiplyScalar(60))
    this.sky.color.set(sky)
    this.sky.intensity = bright
  }

  private lamplight(sum: 'lamps' | 'embers', lamps: Lamp[], sample: number) {
    for (let from = 0; from < lamps.length; from += AT_ONCE) {
      this.bulbs.forEach((bulb, index) => {
        const lamp = lamps[from + index]
        bulb.intensity = (lamp?.power ?? 0) * (DAZZLING[this.air.look] ?? 1)
        bulb.castShadow = true
        if (!lamp) return
        const [angle, up] = [spread(sample * 3 + index, 2) * Math.PI * 2, spread(sample * 3 + index, 3) - 0.5]
        const loose = lamp.alive ? 0.15 : lamp.span ? 0.2 : 0.08
        const [across, down] = lamp.span ?? [0, 0]
        const [along, aside] = [spread(sample * 3 + index, 5) * 2 - 1, spread(sample * 3 + index, 7) * 2 - 1]
        // A line is walked along once, an area in both directions.
        const isLine = Math.abs(across * down) < 1e-6 || !lamp.alive
        bulb.position.set(lamp.x + across * along + Math.cos(angle) * loose, lamp.y + up * loose, lamp.z + down * (isLine ? along : aside) + Math.sin(angle) * loose)
        bulb.color.set(lamp.color)
        bulb.distance = lamp.reach
        bulb.decay = 1.7
        bulb.shadow.camera.far = lamp.reach
      })
      this.add(sum)
    }
  }

  private add(sum: 'day' | 'lamps' | 'embers') {
    this.surface.uniforms.uShine.value = sum === 'day' ? 1 : 0
    this.surface.uniforms.uAir.value = sum === 'day' ? 0 : this.air.mist * HAZE
    this.renderer.setRenderTarget(this.frame)
    this.renderer.render(this.scene, this.camera)
    adding.uniforms['from'] = { value: this.frame.texture }
    adding.uniforms['share'] = { value: 1 / SAMPLES }
    this.renderer.autoClear = false
    this.renderer.setRenderTarget(this.sums[sum])
    this.quad.material = adding
    this.quad.render(this.renderer)
    this.renderer.autoClear = true
  }

  private clear(target: WebGLRenderTarget) {
    this.renderer.setRenderTarget(target)
    this.renderer.setClearColor(0x000000, 0)
    this.renderer.clear()
    this.renderer.setClearColor(0x000000, 1)
  }

  async develop(samples: number) {
    const bright = SAMPLES / samples
    const still = await this.print('all', bright)
    return { still, embers: this.alive.length > 0 ? await this.print('embers', bright) : null }
  }

  private print(only: 'all' | 'embers', bright: number) {
    const gl = this.renderer.getContext()
    if (gl.isContextLost()) throw new Error('The drawing surface was taken away')
    const { day, lamps, embers } = this.sums
    this.darkroom.print({ day: day.texture, lamps: lamps.texture, embers: embers.texture }, { only, bright })
    return createImageBitmap(gl.canvas)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.fittings?.geometry.dispose()
    this.beams?.geometry.dispose()
    this.slice.geometry.dispose()
    this.squares.dispose()
    this.darkroom.dispose()
    Object.assign(this.surface.uniforms.uPicture, { value: null })
    for (const light of [this.sun, this.sky, ...this.bulbs]) light.dispose()
    for (const target of [this.frame, ...Object.values(this.sums)]) target.dispose()
  }
}

let stage: Stage | null = null
let queue: Promise<unknown> = Promise.resolve()

const setUp = () => {
  try {
    return new Stage()
  } catch {
    throw new CannotPaint('There is no drawing surface')
  }
}

/** One after the other, because they share one drawing surface. Fails where the computer cannot do it well. */
const inTurn = <T,>(work: (stage: Stage) => Promise<T>): Promise<T> => {
  const done = queue.then(() => work((stage ??= setUp())))
  queue = done.catch(() => {
    stage?.dispose()
    stage = null
  })
  return done
}

export const paint = async (order: Order): Promise<void> => {
  const underneath = order.picture ? await new TextureLoader().loadAsync(order.picture) : null
  try {
    await inTurn(async (stage) => { if (!order.signal.aborted) await stage.paint(order, underneath) })
  } finally {
    underneath?.dispose()
  }
}

/** The smallest place that needs everything: daylight, lamps and fire. */
const SAMPLE_PLACE: BattleMap = { width: 2, height: 1, ground: 'ASPHALT', pictureId: null, rooms: [], pieces: [
  { kind: 'LIGHT', thing: null, x: 0, y: 0, w: 1, h: 1, state: null, variant: null, note: '' },
  { kind: 'LIGHT', thing: 'FIRE', x: 1, y: 0, w: 1, h: 1, state: null, variant: null, note: '' },
] }

let ready: Promise<void> | null = null

/** Gets the graphics chip ready before there is a map to paint, which takes seconds on a first visit. */
export const getReady = () => {
  const enough = new AbortController()
  return (ready ??= paint({
    map: SAMPLE_PLACE, era: 'modern', air: airOf(SAMPLE_PLACE, 'modern'), picture: null, detail: 8, signal: enough.signal,
    onPicture: ({ still, embers }) => { still.close(); embers?.close(); enough.abort() },
  }).catch(() => undefined))
}

export const movingPictures = (): Promise<Moving> => inTurn((stage) => stage.paintMoving())
