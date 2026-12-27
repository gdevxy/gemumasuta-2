import { AdditiveBlending, Color, HalfFloatType, LinearFilter, NoBlending, ShaderMaterial, type Texture, Vector2, Vector3, type WebGLRenderer, WebGLRenderTarget } from 'three'
import type { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import type { Air, Look } from '../air/weather'

/** How the light of a place becomes a picture. `shade` tints what is dark, `light` what is bright. */
interface Grade { exposure: number; contrast: number; colour: number; shade: string; light: string; glow: number }

const NEUTRAL: Grade = { exposure: 1.05, contrast: 0.2, colour: 1.22, shade: '#808080', light: '#ffffff', glow: 0.22 }

const BY_LOOK: Record<Look, Partial<Grade>> = {
  city: { exposure: 1.2, contrast: 0.4, colour: 1.24, shade: '#747f92', light: '#fff6f4', glow: 0.4 },
  works: { exposure: 1.38, contrast: 0.3, colour: 1.15, shade: '#788488', light: '#fbfff8', glow: 0.26 },
  meadow: { exposure: 1.12, colour: 1.18, shade: '#7a8486', light: '#fffaec' },
  frost: { exposure: 0.9, colour: 1.18, shade: '#768292' },
  desert: { contrast: 0.3, colour: 1.12, shade: '#857d7a', light: '#fff8ec' },
  dungeon: { exposure: 1.38, colour: 1.14, shade: '#7a8086', light: '#fff6e6', glow: 0.22 },
  cave: { exposure: 1.32, colour: 1.12, shade: '#7a8086', light: '#fbfaff', glow: 0.36 },
  hearth: { exposure: 1.55, colour: 1.12, shade: '#847e7a', light: '#fff6e6', glow: 0.2 },
}

/** Rooms are developed for lamplight, and need less of it by day. */
const DARKENED: Partial<Record<Look, number>> = { works: 0.7, dungeon: 0.74, cave: 0.8, hearth: 0.68, city: 0.92, frost: 0.86 }

export const gradeOf = ({ look, hour }: Pick<Air, 'look' | 'hour'>): Grade => {
  const grade = { ...NEUTRAL, ...BY_LOOK[look] }
  return hour === 'day' ? { ...grade, exposure: grade.exposure * (DARKENED[look] ?? 1), glow: grade.glow * 0.4, contrast: grade.contrast + 0.14 } : grade
}

const COPY = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }'
const LEVELS = 6
/** Only what is brighter than this glows, or every night would turn milky. */
const DAZZLES = 0.9

const pass = (fragmentShader: string, uniforms: string[], blending: typeof NoBlending | typeof AdditiveBlending = NoBlending) => new ShaderMaterial({
  uniforms: Object.fromEntries(uniforms.map((name) => [name, { value: null as unknown }])), vertexShader: COPY, fragmentShader, blending, depthTest: false, depthWrite: false, transparent: blending !== NoBlending,
})

const gathering = pass(`varying vec2 at; uniform sampler2D day, lamps, embers; uniform float only; uniform float bright;
void main() { vec3 all = texture2D(embers, at).rgb; if (only < .5) all += texture2D(day, at).rgb + texture2D(lamps, at).rgb; gl_FragColor = vec4(min(all * bright, vec3(24.)), 1.); }`, ['day', 'lamps', 'embers', 'only', 'bright'])

const shrinking = pass(`varying vec2 at; uniform sampler2D from; uniform vec2 dot_; uniform float over;
void main() {
  vec3 sum = texture2D(from, at).rgb * 4.;
  for (int y = -1; y <= 1; y += 2) for (int x = -1; x <= 1; x += 2) sum += texture2D(from, at + vec2(x, y) * dot_).rgb;
  sum /= 8.; float most = max(sum.r, max(sum.g, sum.b)); gl_FragColor = vec4(sum * max(0., most - over) / max(most, .001), 1.);
}`, ['from', 'dot_', 'over'])

const growing = pass(`varying vec2 at; uniform sampler2D from; uniform vec2 dot_;
void main() {
  vec3 sum = vec3(0.);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) sum += texture2D(from, at + vec2(x, y) * dot_).rgb * float((2 - abs(x)) * (2 - abs(y)));
  gl_FragColor = vec4(sum / 16., 1.);
}`, ['from', 'dot_'], AdditiveBlending)

const printing = pass(`varying vec2 at; uniform sampler2D sharp, glow; uniform float only, exposure, contrast, colour, shining; uniform vec3 shade, light; uniform vec2 size;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
/* Fire goes from red over orange to yellow as it gets brighter, and never to pink. */
vec3 film(vec3 x) {
  x.g += max(0., x.r - max(x.g, x.b)) * .085 * smoothstep(.35, 2.2, x.r);
  x = clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.);
  float grey = dot(x, vec3(.3, .6, .1)); x = clamp(mix(vec3(grey), x, colour), 0., 1.);
  x = pow(x, vec3(1. / 2.2)); return mix(x, x * x * (3. - 2. * x), contrast);
}
void main() {
  vec3 seen = texture2D(sharp, at).rgb, around = texture2D(glow, at).rgb;
  seen = film((only > .5 ? seen * .5 : seen) * exposure + around * exposure * shining);
  if (only < .5) {
    float grey = dot(seen, vec3(.3, .6, .1));
    seen *= mix(shade * 2., light, smoothstep(0., .75, grey));
    vec2 out_ = at * 2. - 1.; seen *= 1. - .13 * smoothstep(.5, 1.9, dot(out_, out_));
    seen += (hash(at * size) - .5) * .016;
  }
  gl_FragColor = vec4(clamp(seen, 0., 1.), 1.);
}`, ['sharp', 'glow', 'only', 'exposure', 'contrast', 'colour', 'shining', 'shade', 'light', 'size'])

const set = (material: ShaderMaterial, values: Record<string, unknown>) => {
  for (const [name, value] of Object.entries(values)) material.uniforms[name] = { value }
  return material
}

const asSeen = (color: string) => { const { r, g, b } = new Color().setStyle(color, 'srgb-linear'); return new Vector3(r, g, b) }

export interface Exposed { day: Texture; lamps: Texture; embers: Texture }

/** Adds a glow around what is bright and turns collected light into colours for a screen. */
export class Darkroom {
  private readonly whole: WebGLRenderTarget
  private readonly levels: WebGLRenderTarget[]

  constructor(private readonly renderer: WebGLRenderer, private readonly quad: FullScreenQuad, private readonly size: Vector2, private readonly air: Air) {
    const target = (by: number) => new WebGLRenderTarget(Math.max(1, Math.ceil(size.x / by)), Math.max(1, Math.ceil(size.y / by)), { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
    this.whole = target(1)
    this.levels = Array.from({ length: LEVELS }, (_, index) => target(2 ** (index + 1)))
  }

  /** Lays the finished picture on the canvas. */
  print(light: Exposed, { only, bright }: { only: 'all' | 'embers'; bright: number }) {
    const { renderer, size } = this
    const embers = only === 'embers' ? 1 : 0
    this.run(set(gathering, { ...light, only: embers, bright }), this.whole)
    let from = this.whole
    for (const level of this.levels) {
      this.run(set(shrinking, { from: from.texture, dot_: new Vector2(1 / from.width, 1 / from.height), over: from === this.whole ? DAZZLES : 0 }), level)
      from = level
    }
    renderer.autoClear = false
    for (const level of this.levels.slice(0, -1).reverse()) {
      this.run(set(growing, { from: from.texture, dot_: new Vector2(1 / from.width, 1 / from.height) }), level)
      from = level
    }
    renderer.autoClear = true
    const { shade, light: tint, glow, ...grade } = gradeOf(this.air)
    renderer.setSize(size.x, size.y, false)
    this.run(set(printing, { ...grade, sharp: this.whole.texture, glow: from.texture, only: embers, shining: glow / LEVELS * 2, shade: asSeen(shade), light: asSeen(tint), size }), null)
  }

  private run(material: ShaderMaterial, target: WebGLRenderTarget | null) {
    this.renderer.setRenderTarget(target)
    this.quad.material = material
    this.quad.render(this.renderer)
  }

  dispose() { for (const target of [this.whole, ...this.levels]) target.dispose() }
}
