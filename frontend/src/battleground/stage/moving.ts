import { FRAMES } from './frames'
import { type IUniform, NoBlending, ShaderMaterial, type WebGLRenderer } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

const FLAME = 128
const BLAST = 256
const RIPPLES = 512

const HEAD = /* glsl */ `varying vec2 at; uniform float frames;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., w = .5; for (int i = 0; i < 5; i++) { s += w * noise(p); p = p * 2.03 + 17.1; w *= .5; } return s; }`

const FIRE = `${HEAD}
float burn(vec2 p, float t) {
  float warp = fbm(p * vec2(3.2, 2.1) - vec2(0., t * 3.4)) - .5; p.x += warp * .62 * (.25 + p.y);
  float body = 1. - length(vec2(p.x * (2.3 + p.y * 1.5), (p.y - .3) * 1.55)); return body * .95 + (fbm(p * vec2(4.6, 2.6) - vec2(3., t * 4.6)) - .46) * 1.25 * (.35 + p.y);
}
void main() {
  float x = at.x * frames, i = floor(x); vec2 p = vec2(fract(x) * 2. - 1., at.y * 1.25 - .08); float t = i / frames;
  float heat = mix(burn(p, t * 1.4 + 1.4), burn(p, t * 1.4), t); heat = clamp(heat * 1.7, 0., 1.4);
  float edge = smoothstep(1., .72, abs(p.x)) * smoothstep(1.17, .85, p.y) * smoothstep(-.08, .06, p.y); float a = smoothstep(.12, .75, heat) * edge;
  vec3 c = mix(vec3(.75, .09, .01), vec3(1., .38, .04), smoothstep(.15, .55, heat)); c = mix(c, vec3(1., .8, .3), smoothstep(.5, .95, heat)); c = mix(c, vec3(1., .97, .8), smoothstep(.95, 1.3, heat));
  gl_FragColor = vec4(c * a, a);
}`

const EXPLOSION = `${HEAD}
void main() {
  float x = at.x * frames, i = floor(x), t = (i + .5) / frames; vec2 p = vec2(fract(x), at.y) * 2. - 1.; float d = length(p), turn = atan(p.y, p.x);
  float reach = .92 * (1. - pow(1. - t, 3.2)); vec2 q = p / max(reach, .05);
  float curl = fbm(q * 2.6 + vec2(0., -t * 1.6)), fine = fbm(q * 6. + curl * 2.4 + t);
  float body = smoothstep(1.05, .55, length(q) + (curl - .5) * 1.1), holes = smoothstep(t * 1.25 - .5, t * 1.25 - .1, fine);
  float heat = clamp(body * (1.55 - t * 2.3) + (fine - .45) * .9, 0., 1.5);
  vec3 smoke = mix(vec3(.05, .042, .038), vec3(.24, .21, .19), fine);
  vec3 c = mix(smoke, vec3(.85, .16, .02), smoothstep(.12, .42, heat)); c = mix(c, vec3(1., .55, .1), smoothstep(.4, .75, heat)); c = mix(c, vec3(1., .95, .75), smoothstep(.75, 1.2, heat));
  float a = body * holes * smoothstep(1., .62, t) * smoothstep(1., .9, d);
  float ring = smoothstep(.05, 0., abs(d - min(.97, t * 2.4))) * smoothstep(.42, .1, t) * .55;
  float spark = pow(noise(vec2(turn * 14., i * .01)), 9.) * smoothstep(.09, 0., abs(d - reach * 1.02)) * smoothstep(.7, .2, t) * 2.;
  float glow = clamp(ring + spark, 0., 1.); gl_FragColor = vec4(c * a + vec3(1., .75, .45) * glow, clamp(a + glow, 0., 1.)) * smoothstep(1., .95, max(abs(p.x), abs(p.y)));
}`

const RIPPLE = `${HEAD}
vec2 spot(vec2 i) { i = mod(i, 9.); return vec2(hash(i), hash(i + 31.)); }
void main() {
  vec2 p = at * 9.; p += .22 * vec2(sin(at.y * 12.566 + 1.), sin(at.x * 12.566)); vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); float d = length(g + spot(i + g) - f); if (d < a) { b = a; a = d; } else b = min(b, d); }
  float line = pow(1. - smoothstep(0., .22, b - a), 2.4); gl_FragColor = vec4(vec3(.75, .95, 1.) * line * .5, line * .5) * (.35 + .65 * smoothstep(.3, .7, fbm(vec2(sin(at.x * 6.283), cos(at.x * 6.283)) * .8 + vec2(sin(at.y * 6.283), cos(at.y * 6.283)) * 1.3 + 9.)));
}`

const strip = (renderer: WebGLRenderer, wide: number, high: number, fragmentShader: string, uniforms: Record<string, IUniform>) => {
  const material = new ShaderMaterial({ uniforms, fragmentShader, blending: NoBlending, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }' })
  const quad = new FullScreenQuad(material)
  renderer.setSize(wide, high, false)
  renderer.setRenderTarget(null)
  quad.render(renderer)
  const still = document.createElement('canvas')
  Object.assign(still, { width: wide, height: high })
  still.getContext('2d')?.drawImage(renderer.domElement, 0, 0)
  material.dispose()
  quad.dispose()
  return new Promise<string>((resolve, reject) => still.toBlob((blob) => (blob ? resolve(URL.createObjectURL(blob)) : reject(new Error('Nothing was painted')))))
}

/** Addresses of pictures that are moved by the page itself: a strip of flames, one of an explosion, and light on water. */
export interface Moving { flames: string; blast: string; ripples: string }

export const paintMoving = async (renderer: WebGLRenderer): Promise<Moving> => {
  const flames = await strip(renderer, FLAME * FRAMES, FLAME, FIRE, { frames: { value: FRAMES } })
  const blast = await strip(renderer, BLAST * FRAMES, BLAST, EXPLOSION, { frames: { value: FRAMES } })
  return { flames, blast, ripples: await strip(renderer, RIPPLES, RIPPLES, RIPPLE, { frames: { value: 1 } }) }
}
