import { KIND, type Speck } from './particles'
import { type AirScene, isMisty } from './scene'

const GLOWS = 16
const NUMBERS = 8

const SHARED = /* glsl */ `#version 300 es
precision highp float; precision highp int;
uniform vec2 size; uniform float now, mist, day; uniform sampler2D places; uniform vec4 glowAt[${GLOWS}]; uniform vec3 glowTint[${GLOWS}]; uniform int glows;
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y); }
float drift(vec2 p) { return .55 * noise(p) + .29 * noise(p * 2.1 + 7.) + .16 * noise(p * 4.3 + 19.); }
vec3 lightAt(vec2 at) { vec3 sum = vec3(0.); for (int i = 0; i < ${GLOWS}; i++) { if (i >= glows) break; vec2 to = glowAt[i].xy - at; sum += glowTint[i] * glowAt[i].z / (1. + dot(to, to) * .55); } return sum; }
`

const MIST = {
  vertex: `${SHARED}out vec2 at; void main() { vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1); at = vec2(corner.x, 1. - corner.y) * size; gl_Position = vec4(corner * 2. - 1., 0., 1.); }`,
  fragment: `${SHARED}in vec2 at; out vec4 ink; uniform vec3 pale; uniform float cloudy;
void main() {
  float open = smoothstep(.5, .95, texture(places, at / size).g);
  if (open <= 0.) discard;
  float slow = drift(at * .26 + vec2(now * .05, now * .017)), quick = drift(at * .47 + vec2(-now * .034, now * .03) + slow * 1.4);
  float thick = smoothstep(.3, .85, slow * .6 + quick * .55) * mist * open;
  float a = thick * .05; vec3 lamp = lightAt(at); float most = max(lamp.r, max(lamp.g, lamp.b));
  ink = vec4(pale * a + lamp * most / (most + .7) * thick * .13, a);
  if (cloudy > 0.) { float cloud = smoothstep(.46, .7, drift(at * .13 + vec2(now * .022, now * .009))); ink = vec4(vec3(.01, .02, .05), 1.) * cloud * .3 * open; }
}`,
}

const SPECKS = {
  vertex: `${SHARED}layout(location = 0) in vec2 place; layout(location = 1) in vec3 what; layout(location = 2) in vec3 tint;
out vec2 corner; out vec2 at; out vec3 color; out float strength; flat out int kind; flat out float self;
const float PI = 3.14159;
void main() {
  kind = int(what.x + .5); float big = what.y, seed = what.z; self = seed;
  corner = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec2 p = place, reach = vec2(big * .5), along = vec2(0., 1.); color = tint; strength = 1.;
  if (kind == ${KIND.rain}) {
    float round = now / (.4 + .22 * seed) + seed * 97., t = fract(round), n = floor(round) + seed * 311.; along = normalize(vec2(-.16, 1.));
    p = floor(place) + vec2(hash(n), hash(n + 3.7)) - along * (1. - t) * 1.7; reach = vec2(.014, big * .5); strength = .34 * smoothstep(0., .15, t) * (.6 + .4 * seed);
    color += lightAt(p) * .5;
  } else if (kind == ${KIND.splash}) {
    float round = now / (.55 + .5 * seed) + seed * 61., t = fract(round), n = floor(round) + seed * 173.;
    p = floor(place) + vec2(hash(n), hash(n + 5.1)); reach = vec2(big, big * .72) * (.2 + t); strength = .42 * pow(1. - t, 2.); color += lightAt(p) * .5;
  } else if (kind == ${KIND.snow}) {
    float t = fract(now / (7. + 6. * seed) + seed * 23.);
    p += vec2(sin(now * .6 + seed * 40.) * .22 + (t - .5) * 1.3, (t - .5) * 3.4); reach *= 1.5 - .8 * t; strength = .85 * smoothstep(0., .12, t) * smoothstep(1., .85, t); color = mix(vec3(.72, .8, .95), vec3(.93, .96, 1.), 1. - day) + lightAt(p) * .3;
  } else if (kind == ${KIND.ember}) {
    float t = fract(now / (1.5 + 1.9 * seed) + seed * 31.);
    p += vec2(sin(t * 7. + seed * 50.) * .16 + t * .4, -t * (1.1 + seed * 1.5)); reach *= 1. - .5 * t; strength = min(1., 1.7 * (1. - t)) * smoothstep(0., .06, t) * (.75 + .35 * sin(now * 17. + seed * 90.)); color = mix(tint, vec3(1., .34, .08), t);
  } else if (kind == ${KIND.smoke} || kind == ${KIND.steam}) {
    float t = fract(now / (5. + 3.5 * seed) + seed * 13.), rises = kind == ${KIND.smoke} ? 1. : .3;
    p += vec2(t * 1.2 * rises + sin(now * .4 + seed * 20.) * .12, -t * 3. * rises - .35 * rises); reach *= .5 + 1.3 * t; strength = (kind == ${KIND.smoke} ? 1.15 : .1) * smoothstep(.04, .3, t) * pow(1. - t, 1.2); color += lightAt(p) * (kind == ${KIND.smoke} ? .16 * (1. - t) * (1. - t) : .1);
  } else if (kind == ${KIND.flame}) {
    reach = vec2(big * .4, big * .66) * (.9 + .12 * sin(now * 5.3 + seed * 60.)); p += vec2(sin(now * 2.1 + seed * 30.) * .03, -reach.y * .74);
  } else if (kind == ${KIND.glow}) { strength = .5 + .09 * sin(now * 9.1 + seed * 40.) + .07 * sin(now * 14.7 + seed * 11.); }
  else if (kind == ${KIND.caustic}) { strength = .85 + .15 * sin(now * .7 + seed * 40.); }
  else if (kind == ${KIND.mote}) {
    p += vec2(sin(now * .19 + seed * 60.) + .4 * sin(now * .53 + seed * 9.), cos(now * .15 + seed * 90.)) * .55; vec3 light = lightAt(p);
    strength = (.55 + .45 * sin(now * (.5 + seed) + seed * 70.)) * min(.85, day * .6 + max(light.r, max(light.g, light.b)) * .9);
  } else if (kind == ${KIND.firefly}) {
    p += vec2(sin(now * .31 + seed * 60.) + .5 * sin(now * .83 + seed * 17.), cos(now * .27 + seed * 80.) + .4 * cos(now * .71 + seed * 5.)) * .8; strength = pow(max(0., sin(now * (.7 + .6 * seed) + seed * 44.)), 2.5);
  } else if (kind == ${KIND.spark}) {
    float every = 2.8 + 4. * hash(seed + 2.), round = now / every + hash(seed) , t = fract(round) * every / .45, n = floor(round) + seed * 57.; vec2 go = vec2(hash(n) - .5, -.4 - hash(n + 1.) * .6);
    p += go * t * .7 + vec2(0., t * t * .55); strength = t < 1. ? 1. - t : 0.;
  } else if (kind == ${KIND.sand}) {
    float t = fract(now / (2.6 + 2. * seed) + seed * 29.); along = vec2(1., .08); p += vec2((t - .5) * 5., (t - .5) * .4 + sin(now + seed * 30.) * .1); reach = vec2(.05 + .05 * seed, big); strength = .3 * sin(t * PI);
  }
  vec2 aside = vec2(along.y, -along.x); at = p + aside * corner.x * reach.x + along * corner.y * reach.y;
  gl_Position = strength <= .003 ? vec4(2., 2., 2., 1.) : vec4(at.x / size.x * 2. - 1., 1. - at.y / size.y * 2., 0., 1.);
}`,
  fragment: `${SHARED}in vec2 corner; in vec2 at; in vec3 color; in float strength; flat in int kind; flat in float self; out vec4 ink;
void main() {
  float far = length(corner), a = 0., solid = 1.; vec4 here = texture(places, at / size);
  if (kind <= ${KIND.snow} && here.r < .5) discard;
  if (kind == ${KIND.flame}) {
    vec2 q = vec2(corner.x, .5 - .5 * corner.y); float t = now * (.8 + .5 * self) + self * 41.;
    q.x += (drift(vec2(q.x * 1.3 + self * 50., q.y * 2.1 - t * 1.7)) - .5) * 1.5 * q.y;
    float body = 1. - length(vec2(q.x / (.92 * (1. - q.y * .68)), (q.y - .27) * 1.5)), heat = clamp(body * 1.25 + (drift(vec2(q.x * 2.7 + self * 9., q.y * 2.3 - t * 2.4)) - .48) * 1.7 * (.25 + q.y), 0., 1.5);
    a = smoothstep(.04, .85, heat) * smoothstep(.02, .34, q.y) * smoothstep(1., .75, abs(corner.x)) * smoothstep(1., .82, q.y);
    vec3 hot = mix(vec3(.82, .13, .01), vec3(1., .46, .06), smoothstep(.15, .6, heat)); hot = mix(hot, vec3(1., .8, .33), smoothstep(.55, 1., heat)); hot = mix(hot, vec3(1., .96, .78), smoothstep(.95, 1.35, heat));
    ink = vec4(hot * a * .8, a * .42); return;
  }
  if (kind == ${KIND.glow}) { a = pow(max(0., 1. - far), 1.7) * strength; ink = vec4(color * a, 0.); return; }
  if (kind == ${KIND.caustic}) {
    vec2 q = corner * 5.6 + self * 20.; float near = 9., next = 9.; q += .22 * vec2(sin(q.y * 1.7 + now * .5), sin(q.x * 1.9 - now * .43)); vec2 i = floor(q), f = fract(q);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = .5 + .38 * sin(now * .55 + 6.28 * vec2(hash2(i + g), hash2(i + g + 31.))); float d = length(g + o - f); if (d < near) { next = near; near = d; } else next = min(next, d); }
    a = pow(1. - smoothstep(0., .42, next - near), 1.7) * smoothstep(1., .15, far) * smoothstep(.03, .2, far) * strength * .3 * step(.5, here.b); ink = vec4(mix(color, vec3(1.), .12) * a, 0.); return;
  }
  if (kind == ${KIND.rain}) a = (1. - abs(corner.x)) * smoothstep(-1., .9, corner.y);
  else if (kind == ${KIND.splash}) a = smoothstep(.62, .8, far) * smoothstep(1., .84, far);
  else if (kind == ${KIND.snow}) a = smoothstep(1., .35, far);
  else if (kind == ${KIND.smoke} || kind == ${KIND.steam}) a = smoothstep(1., .1, far + (drift(corner * 1.6 + self * 40. + now * .12) - .5) * .9);
  else if (kind == ${KIND.sand}) a = pow(max(0., 1. - abs(corner.x)), 2.) * pow(max(0., 1. - abs(corner.y)), 1.5) * step(.5, here.g);
  else if (kind == ${KIND.firefly}) a = pow(max(0., 1. - far), 2.6) * .8 + smoothstep(.22, .08, far);
  else if (kind == ${KIND.ember}) a = smoothstep(.5, .15, far) + .4 * pow(max(0., 1. - far), 2.);
  else a = pow(max(0., 1. - far), 1.6);
  a = min(a, 1.) * strength; vec3 shown = kind == ${KIND.firefly} ? mix(color, vec3(1., 1., .85), smoothstep(.2, .05, far)) : color;
  if (kind == ${KIND.ember} || kind == ${KIND.spark} || kind == ${KIND.firefly} || kind == ${KIND.mote}) solid = .3;
  ink = vec4(min(shown, vec3(1.)) * a, a * solid);
}`,
}

const compile = (gl: WebGL2RenderingContext, { vertex, fragment }: typeof MIST) => {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null
}

const packed = (specks: Speck[]) => {
  const numbers = new Float32Array(specks.length * NUMBERS)
  specks.forEach(({ kind, x, y, size, seed, tint }, index) => numbers.set([x, y, KIND[kind], size, seed, ...tint], index * NUMBERS))
  return numbers
}

/** One transparent picture above a map, which can be told of another map at any time. Every movement is worked out by the graphics chip from the time alone. */
export class AirLayer {
  readonly canvas = document.createElement('canvas')
  private readonly gl: WebGL2RenderingContext
  private readonly mistProgram: WebGLProgram
  private readonly specksProgram: WebGLProgram
  private readonly specks: WebGLVertexArrayObject
  private readonly nothing: WebGLVertexArrayObject
  private many = 0
  private misty = false

  constructor() {
    const gl = this.canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power' })
    const [mist, specks] = gl ? [compile(gl, MIST), compile(gl, SPECKS)] : [null, null]
    if (!gl || !mist || !specks) {
      gl?.getExtension('WEBGL_lose_context')?.loseContext()
      throw new Error('There is no air above this map')
    }
    this.gl = gl
    this.mistProgram = mist
    this.specksProgram = specks
    this.nothing = gl.createVertexArray()
    this.specks = gl.createVertexArray()
    gl.bindVertexArray(this.specks)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    for (const [place, long, from] of [[0, 2, 0], [1, 3, 2], [2, 3, 5]] as const) {
      gl.enableVertexAttribArray(place)
      gl.vertexAttribPointer(place, long, gl.FLOAT, false, NUMBERS * 4, from * 4)
      gl.vertexAttribDivisor(place, 1)
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    for (const filter of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, filter, gl.LINEAR)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  }

  show(scene: AirScene) {
    const { gl } = this
    this.many = scene.specks.length
    this.misty = isMisty(scene)
    gl.bufferData(gl.ARRAY_BUFFER, packed(scene.specks), gl.DYNAMIC_DRAW)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, scene.width, scene.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, scene.squares)
    for (const program of [this.mistProgram, this.specksProgram]) this.tell(program, scene)
  }

  /** What stays the same from picture to picture. */
  private tell(program: WebGLProgram, { width, height, air: { mist, hour, falling }, cloudy, glows: all }: AirScene) {
    const { gl } = this
    const at = (name: string) => gl.getUniformLocation(program, name)
    const glows = all.slice(0, GLOWS)
    const [places, tints] = [new Float32Array(GLOWS * 4), new Float32Array(GLOWS * 3)]
    glows.forEach(({ x, y, tint, strength }, index) => {
      places.set([x, y, strength, 0], index * 4)
      tints.set(tint, index * 3)
    })
    gl.useProgram(program)
    gl.uniform2f(at('size'), width, height)
    gl.uniform1f(at('mist'), mist)
    gl.uniform1f(at('cloudy'), cloudy ? 1 : 0)
    gl.uniform1f(at('day'), hour === 'day' ? 1 : 0)
    gl.uniform1i(at('glows'), glows.length)
    gl.uniform4fv(at('glowAt'), places)
    gl.uniform3fv(at('glowTint'), tints)
    const pale = hour === 'day' ? [0.85, 0.89, 0.94] : falling === 'rain' ? [0.2, 0.24, 0.33] : [0.3, 0.36, 0.46]
    gl.uniform3f(at('pale'), pale[0] ?? 0, pale[1] ?? 0, pale[2] ?? 0)
  }

  draw(seconds: number) {
    const { gl, canvas } = this
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const [program, shape, many] of [[this.mistProgram, this.nothing, this.misty ? 1 : 0], [this.specksProgram, this.specks, this.many]] as const) {
      if (many === 0) continue
      gl.useProgram(program)
      gl.uniform1f(gl.getUniformLocation(program, 'now'), seconds)
      gl.bindVertexArray(shape)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, many)
    }
  }

  dispose() {
    this.canvas.remove()
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
  }
}
