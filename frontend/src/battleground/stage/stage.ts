import {
  Color, CustomBlending, DirectionalLight, HalfFloatType, Mesh, MeshDepthMaterial, OneFactor, OrthographicCamera, PCFShadowMap, PointLight, RGBADepthPacking, Scene,
  ShaderMaterial, SRGBColorSpace, type Texture, TextureLoader, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { BattleMap, Piece } from '@/api/contract'
import { modelOf } from '../models'
import { headingOf, seedOf } from '../Things'
import { chanceOf, Kit, type Part } from './kit'
import { isLit, type Lamp, lights } from './lights'
import { structure } from './structure'
import { type Moving, paintMoving } from './moving'
import { createMaterial } from './surfaces'
import { CannotPaint } from '../painting'
import { BUILDS, type Era, wreck } from './things'

export type { Era } from './things'
export type { Moving } from './moving'

export interface Order {
  map: BattleMap
  era: Era
  /** The address of a picture that takes the place of the floors. */
  picture: string | null
  /** How many dots a square should be wide, if there is room for them. */
  detail: number
  signal: AbortSignal
  /** Called with a first impression, and again when it is finished. `embers` only holds the light of what burns. */
  onPicture: (picture: { still: ImageBitmap; embers: ImageBitmap | null }) => void
}

const MOST_DOTS = matchMedia('(pointer: coarse)').matches ? 2_500_000 : 5_500_000
const SAMPLES = 56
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
  const lamps = lights(fittings, map)
  return { shape: kit.build(), fittings: fittings.build(), lamps }
}

const COPY = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }'

const adding = new ShaderMaterial({
  uniforms: { from: { value: null }, share: { value: 1 } }, vertexShader: COPY, depthTest: false, depthWrite: false, transparent: true,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
  fragmentShader: 'varying vec2 at; uniform sampler2D from; uniform float share; void main() { gl_FragColor = vec4(min(texture2D(from, at).rgb, vec3(12.)) * share, share); }',
})

const developing = new ShaderMaterial({
  uniforms: { day: { value: null }, lamps: { value: null }, embers: { value: null }, only: { value: 0 }, tint: { value: new Color(1, 1, 1) } }, vertexShader: COPY, depthTest: false, depthWrite: false,
  fragmentShader: `varying vec2 at; uniform sampler2D day, lamps, embers; uniform float only; uniform vec3 tint;
vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main() {
  vec3 fire = texture2D(embers, at).rgb, light = only > .5 ? fire * .5 : texture2D(day, at).rgb + texture2D(lamps, at).rgb + fire;
  vec3 seen = film(light * tint); float grey = dot(seen, vec3(.3, .6, .1)); seen = mix(vec3(grey), seen, 1.12);
  gl_FragColor = vec4(pow(clamp(seen, 0., 1.), vec3(1. / 2.2)), 1.);
}`,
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
  private readonly depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking })

  constructor() {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: false, alpha: true, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true, powerPreference: 'high-performance' })
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.renderer.setPixelRatio(1)
    this.renderer.autoClear = true
    this.renderer.setClearColor(0x000000, 1)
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
    this.surface.material.dispose()
    this.depth.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }

  async paint({ map, era, detail, signal, onPicture }: Order, underneath: Texture | null) {
    const dots = Math.min(detail, Math.sqrt(MOST_DOTS / (map.width * map.height)), this.renderer.capabilities.maxTextureSize / Math.max(map.width, map.height))
    const size = new Vector2(Math.round(map.width * dots), Math.round(map.height * dots))
    const show = new Showing(this.renderer, this.quad, this.surface, this.depth, size, map, era, underneath)
    try {
      let spent = 0
      for (let sample = 0; sample < SAMPLES; sample++) {
        const started = performance.now()
        show.expose(sample)
        if (sample % 2) await this.caughtUp()
        spent += performance.now() - started
        if (sample < FIRST_LOOK && spent > HOPELESS) throw new CannotPaint('This computer is too slow to paint')
        const last = sample === SAMPLES - 1 || (sample >= FIRST_LOOK && spent > LONGEST)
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

class Showing {
  private readonly scene = new Scene()
  private readonly camera: OrthographicCamera
  private readonly sun = new DirectionalLight()
  private readonly sky = new DirectionalLight()
  private readonly bulbs = Array.from({ length: AT_ONCE }, () => new PointLight())
  private readonly mesh: Mesh
  private readonly fittings: Mesh | null
  private readonly frame: WebGLRenderTarget
  private readonly sums: Record<'day' | 'lamps' | 'embers', WebGLRenderTarget>
  private readonly still: Lamp[]
  private readonly alive: Lamp[]
  private readonly night: boolean

  constructor(private readonly renderer: WebGLRenderer, private readonly quad: FullScreenQuad, private readonly surface: ReturnType<typeof createMaterial>, depth: MeshDepthMaterial, private readonly size: Vector2, private readonly map: BattleMap, era: Era, picture: Texture | null) {
    if (picture) picture.colorSpace = SRGBColorSpace
    const { shape, fittings, lamps } = build(map, era, picture !== null)
    this.night = map.pieces.some((piece) => piece.kind === 'LIGHT' || isLit(piece))
    this.still = lamps.filter(({ alive }) => !alive)
    this.alive = lamps.filter(({ alive }) => alive)
    const { material } = surface
    surface.size.value.set(map.width, map.height)
    surface.picture.value = picture
    this.mesh = new Mesh(shape ?? undefined, material)
    this.mesh.castShadow = true
    this.mesh.receiveShadow = true
    this.mesh.frustumCulled = false
    this.mesh.customDepthMaterial = depth
    this.scene.add(this.mesh)
    // A light would throw the shadow of its own stand all around itself.
    this.fittings = fittings && new Mesh(fittings, material)
    if (this.fittings) this.scene.add(this.fittings)
    const target = () => new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType, depthBuffer: false })
    this.frame = new WebGLRenderTarget(size.x, size.y, { type: HalfFloatType })
    this.sums = { day: target(), lamps: target(), embers: target() }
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
  }

  expose(sample: number) {
    this.aim(sample)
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
    this.sun.color.set(this.night ? '#8fb0e0' : '#fff0d8')
    this.sun.intensity = this.night ? 1.5 : 3
    const [angle, height] = [spread(sample, 5) * Math.PI * 2, Math.sqrt(1 - spread(sample, 7) * 0.96)]
    const low = Math.sqrt(1 - height * height)
    this.sky.position.copy(middle).add(new Vector3(Math.cos(angle) * low, height, Math.sin(angle) * low).multiplyScalar(60))
    this.sky.color.set(this.night ? '#8fa6c8' : '#c9dcf5')
    this.sky.intensity = this.night ? 1.85 : 1.8
  }

  private lamplight(sum: 'lamps' | 'embers', lamps: Lamp[], sample: number) {
    for (let from = 0; from < lamps.length; from += AT_ONCE) {
      this.bulbs.forEach((bulb, index) => {
        const lamp = lamps[from + index]
        bulb.intensity = lamp?.power ?? 0
        bulb.castShadow = true
        if (!lamp) return
        const [angle, up] = [spread(sample * 3 + index, 2) * Math.PI * 2, spread(sample * 3 + index, 3) - 0.5]
        const loose = lamp.alive ? 0.15 : 0.08
        bulb.position.set(lamp.x + Math.cos(angle) * loose, lamp.y + up * loose, lamp.z + Math.sin(angle) * loose)
        bulb.color.set(lamp.color)
        bulb.distance = lamp.reach
        bulb.decay = 1.7
        bulb.shadow.camera.far = lamp.reach
      })
      this.add(sum)
    }
  }

  private add(sum: 'day' | 'lamps' | 'embers') {
    this.surface.shine.value = sum === 'day' ? 1 : 0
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
    const still = await this.print(0, bright)
    return { still, embers: this.alive.length > 0 ? await this.print(1, bright) : null }
  }

  private print(only: number, bright: number) {
    const { canvas } = this.renderer.getContext()
    if (this.renderer.getContext().isContextLost()) throw new Error('The drawing surface was taken away')
    this.renderer.setSize(this.size.x, this.size.y, false)
    this.renderer.setRenderTarget(null)
    for (const name of ['day', 'lamps', 'embers'] as const) developing.uniforms[name] = { value: this.sums[name].texture }
    developing.uniforms['only'] = { value: only }
    developing.uniforms['tint'] = { value: new Color(bright, bright, bright) }
    this.quad.material = developing
    this.quad.render(this.renderer)
    return createImageBitmap(canvas)
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.fittings?.geometry.dispose()
    this.surface.picture.value = null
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

export const movingPictures = (): Promise<Moving> => inTurn((stage) => stage.paintMoving())
