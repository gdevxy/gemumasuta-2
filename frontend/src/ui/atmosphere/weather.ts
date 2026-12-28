import type { Mood } from '@/api/contract'
import { AIR, PAINT } from './air'
import { ACROSS, coverOf } from './cover'
import { isCovered, patience, pixelsFor } from './pace'
import { lightsIn } from './lights'
import { type Feeling, pictureOf } from './pictures'
import { happeningsOf } from './places'

export interface Weather {
  picture: HTMLImageElement
  mood: Mood
  /** Null for a picture that somebody brought. */
  atmosphere: Feeling | null
  framesPerSecond: number
  /** How many pixels are enough. Haze and rain look the same with fewer than the screen has. */
  pixels: number
  /** A still shows one moment and never moves. */
  still: boolean
}

const CORNERS = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID % 2, gl_VertexID / 2) * 4. - 1., 0, 1); }`
const A_GOOD_MOMENT = 23
const LOOK_AGAIN = 400
const TEXTURE_WIDTH = 1200
const FEWEST_PIXELS = 100_000

function build(gl: WebGL2RenderingContext, happenings: string) {
  const program = gl.createProgram()
  for (const [kind, source] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, AIR + happenings + PAINT]] as const) {
    const shader = gl.createShader(kind)
    if (!shader) throw new Error('No room for a shader')
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  return program
}

function hang(gl: WebGL2RenderingContext, bitmap: ImageBitmap) {
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
}

/** Lets the weather happen on top of a picture, until the returned function is called. */
export function letItHappen(host: HTMLElement, { picture, mood, atmosphere, framesPerSecond, pixels, still }: Weather) {
  const canvas = document.createElement('canvas')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' })
  if (!gl) return () => undefined
  let parallel: KHR_parallel_shader_compile | null = null
  let program: WebGLProgram | null = null
  let bitmap: ImageBitmap | null = null
  let ready = false
  let over = false
  let frame = 0
  let pause: ReturnType<typeof setTimeout> | undefined
  let last = 0
  let time = A_GOOD_MOMENT
  let enough = pixels
  const isTooMuch = patience(framesPerSecond)

  const fit = () => {
    const { clientWidth: width, clientHeight: height } = host
    const density = pixelsFor({ width, height }, window.devicePixelRatio, enough)
    canvas.width = Math.round(width * density)
    canvas.height = Math.round(height * density)
    if (!program || !ready || !width) return
    const { step, left, top } = coverOf({ width, height }, { width: picture.naturalWidth, height: picture.naturalHeight }, getComputedStyle(picture).objectPosition)
    const number = (name: string, ...values: number[]) => {
      const place = gl.getUniformLocation(program as WebGLProgram, name)
      if (values.length === 1) gl.uniform1f(place, values[0] ?? 0)
      else if (values.length === 2) gl.uniform2f(place, values[0] ?? 0, values[1] ?? 0)
      else gl.uniform4f(place, values[0] ?? 0, values[1] ?? 0, values[2] ?? 0, 0)
    }
    gl.viewport(0, 0, canvas.width, canvas.height)
    number('cover', step, left, top)
    number('page', width, height)
    number('density', density)
    number('tall', (ACROSS * picture.naturalHeight) / picture.naturalWidth)
    draw()
  }

  const draw = () => {
    if (!program) return
    gl.uniform1f(gl.getUniformLocation(program, 'time'), time)
    gl.uniform1f(gl.getUniformLocation(program, 'scrolled'), window.scrollY)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const prepare = () => {
    if (!bitmap) return
    parallel = gl.getExtension('KHR_parallel_shader_compile')
    program = build(gl, happeningsOf(mood, atmosphere, atmosphere ? lightsIn(pictureOf(mood, atmosphere)) : []))
    hang(gl, bitmap)
    ready = false
  }

  const finished = () => {
    if (ready || !program) return ready
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) stop()
      return false
    }
    ready = true
    gl.useProgram(program)
    fit()
    canvas.dataset.alive = ''
    return true
  }

  const tick = (now: number) => {
    if (over) return
    if (ready && isCovered(document, canvas)) {
      pause = setTimeout(next, LOOK_AGAIN)
      return
    }
    if (finished() && still) return
    next()
    const passed = now - last
    if (!ready || passed < 1000 / framesPerSecond - 4) return
    last = now
    time += Math.min(passed / 1000, 0.1)
    if (isTooMuch(passed) && enough > FEWEST_PIXELS) {
      enough /= 2
      fit()
    } else draw()
  }
  const next = () => { frame = requestAnimationFrame(tick) }

  const resized = new ResizeObserver(fit)
  const lost = (event: Event) => {
    event.preventDefault()
    cancelAnimationFrame(frame)
    clearTimeout(pause)
    program = null
    ready = false
    delete canvas.dataset.alive
  }
  const found = () => {
    prepare()
    next()
  }
  const stop = () => {
    over = true
    cancelAnimationFrame(frame)
    clearTimeout(pause)
    resized.disconnect()
    canvas.removeEventListener('webglcontextlost', lost)
    canvas.removeEventListener('webglcontextrestored', found)
    gl.getExtension('WEBGL_lose_context')?.loseContext()
    bitmap?.close()
    canvas.remove()
  }

  canvas.className = 'atmosphere'
  canvas.addEventListener('webglcontextlost', lost)
  canvas.addEventListener('webglcontextrestored', found)
  host.append(canvas)
  createImageBitmap(picture, { resizeWidth: Math.min(TEXTURE_WIDTH, picture.naturalWidth), resizeQuality: 'medium' }).then((small) => {
    if (over) return small.close()
    bitmap = small
    prepare()
    resized.observe(host)
    next()
  }, stop)
  return stop
}
