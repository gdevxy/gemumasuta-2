import { Color, DoubleSide, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, Scene, ShaderMaterial, type BufferGeometry, type Texture, Vector2, Vector3, type WebGLRenderer, WebGLRenderTarget } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { chanceOf, Kit } from './kit'
import type { Lamp } from './lights'

/** How far a mirrored thing reaches down the map for each square it is high. More than the eye would see, as in any painting of a wet street. */
export const SLANT = 0.6
const LAMPS = 24
const SHARP = 0.6

const material = () => new ShaderMaterial({
  side: DoubleSide, vertexColors: true,
  uniforms: {
    size: { value: new Vector2() }, sky: { value: new Color() }, count: { value: 0 },
    at: { value: Array.from({ length: LAMPS }, () => new Vector3()) }, light: { value: Array.from({ length: LAMPS }, () => new Color()) },
  },
  vertexShader: `attribute vec3 made; varying vec3 vShone; varying float vUp, vGlows; uniform vec2 size; uniform vec3 sky; uniform vec3 at[${LAMPS}]; uniform vec3 light[${LAMPS}]; uniform int count;
void main() {
  vec3 shone = sky * (.75 + .25 * normal.z);
  for (int i = 0; i < ${LAMPS}; i++) { if (i >= count) break; vec3 to = at[i] - position; float far = dot(to, to); shone += light[i] * (.35 + .65 * max(dot(normal, to) / sqrt(far + .01), 0.)) / (1. + far); }
  vShone = color * (shone * (1. - made.z * .8) + min(made.y * 1.7, 9.)); vUp = normal.y; vGlows = made.y;
  gl_Position = vec4(position.x / size.x * 2. - 1., 1. - (position.z + ${SLANT} * position.y) / size.y * 2., position.y / 4. - 1. - .25 * step(1., made.y) * step(.3, position.y), 1.);
}`,
  fragmentShader: 'varying vec3 vShone; varying float vUp, vGlows; void main() { if (vUp > .4 && vGlows < 1.) discard; gl_FragColor = vec4(vShone, 1.); }',
})

/** Rain draws every light out towards whoever looks, and leaves the rest dim. */
const smearing = new ShaderMaterial({
  uniforms: { from: { value: null as Texture | null }, high: { value: 1 }, wide: { value: 1 } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `varying vec2 at; uniform sampler2D from; uniform float high, wide;
void main() {
  vec4 seen = texture2D(from, at); vec3 drawn = vec3(0.);
  for (int i = 0; i < 72; i++) { float far = (float(i) + .5) / 72. * 5.; float aside = (fract(float(i) * .618) - .5) * (.12 + far * .16); vec3 light = texture2D(from, at + vec2(aside / wide, far / high)).rgb; drawn += light * smoothstep(1., 2.6, max(light.r, max(light.g, light.b))) * smoothstep(-.1, .5, far) * exp(-far * .62); }
  drawn *= .062; gl_FragColor = vec4(seen.rgb * .5 + drawn, max(seen.a, clamp(max(drawn.r, max(drawn.g, drawn.b)) * 3., 0., 1.)));
}`,
})

/** What a level floor sees of the things that stand on it: their fronts and undersides, and every flame. */
export class Mirror {
  private readonly surface = material()
  private readonly scene = new Scene()
  private readonly camera = new OrthographicCamera()
  private readonly quad = new FullScreenQuad(smearing)
  private target: WebGLRenderTarget | null = null

  get texture() { return this.target?.texture ?? null }

  paint(renderer: WebGLRenderer, shapes: BufferGeometry[], lamps: Lamp[], { squares, dots, sky, isWet }: { squares: Vector2; dots: Vector2; sky: Color; isWet: boolean }) {
    this.clear()
    const target = () => new WebGLRenderTarget(Math.ceil(dots.x * SHARP), Math.ceil(dots.y * SHARP), { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter })
    const plain = target()
    this.target = plain
    const { size, sky: above, count, at, light } = this.surface.uniforms as Record<string, { value: unknown }>
    Object.assign(size ?? {}, { value: squares })
    Object.assign(above ?? {}, { value: sky })
    Object.assign(count ?? {}, { value: Math.min(LAMPS, lamps.length) })
    lamps.slice(0, LAMPS).forEach((lamp, index) => {
      (at?.value as Vector3[])[index]?.set(lamp.x, lamp.y, lamp.z);
      (light?.value as Color[])[index]?.set(lamp.color).multiplyScalar(lamp.power * 0.1)
    })
    const flames = this.flames(lamps)
    for (const shape of flames ? [...shapes, flames] : shapes) this.scene.add(Object.assign(new Mesh(shape, this.surface), { frustumCulled: false }))
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    renderer.render(this.scene, this.camera)
    renderer.setClearColor(0x000000, 1)
    this.scene.clear()
    flames?.dispose()
    if (!isWet) return
    this.target = target()
    smearing.uniforms['from'] = { value: plain.texture }
    smearing.uniforms['high'] = { value: squares.y }
    smearing.uniforms['wide'] = { value: squares.x }
    renderer.setRenderTarget(this.target)
    this.quad.render(renderer)
    plain.dispose()
  }

  /** Flames are painted later and move, so the floor gets some of its own. */
  private flames(lamps: Lamp[]) {
    const kit = new Kit()
    for (const { x, y, z, color, alive, span: [across, down] = [0, 0] } of lamps) {
      if (!alive) continue
      const chance = chanceOf(x + z)
      for (let flame = 0; flame < (across + down > 0 ? 7 : 1); flame++) {
        kit.lump([0.14, 0.34, 0.14], { at: [x + chance(-1.8, 1.8) * across, y * 0.7, z + chance(-1.8, 1.8) * down], color, glow: 5 }, { chance, detail: 1 })
      }
    }
    return kit.build()
  }

  private clear() {
    this.target?.dispose()
    this.target = null
  }

  dispose() {
    this.clear()
    this.surface.dispose()
  }
}
