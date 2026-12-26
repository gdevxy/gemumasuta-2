import { Color, MeshStandardMaterial, type Texture, Vector2 } from 'three'
import type { Ground } from '@/api/contract'

/** What something is made of. The numbers are read by the shader below. */
export const SURFACE = {
  painted: 0, wood: 1, stone: 2, metal: 3, cloth: 4, leaf: 5, glass: 6, bark: 7, paper: 8, rock: 9, water: 10, lava: 11, straw: 12, crystal: 13, plaster: 14,
} as const

export type Surface = keyof typeof SURFACE

const FLOORS: Record<Ground, number> = {
  CONCRETE: 20, ASPHALT: 21, TILE: 22, WOOD: 23, GRASS: 24, METAL: 25, FLAGSTONE: 26, DIRT: 27, CAVE: 28, SAND: 29, SNOW: 30,
}
const STREET = 31
const PICTURE = 32

export const floorSurface = (ground: Ground, { indoors, picture }: { indoors: boolean; picture: boolean }) =>
  picture ? PICTURE : ground === 'ASPHALT' && !indoors ? STREET : FLOORS[ground]

const NOISE = /* glsl */ `
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { return vec2(hash(p), hash(p + 71.7)); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float sum = 0., weight = .5;
  for (int i = 0; i < 5; i++) { sum += weight * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 9.1; weight *= .5; }
  return sum;
}
/* x: distance to the nearest edge, y and z: which cell. */
vec3 cells(vec2 p, float jitter) {
  vec2 i = floor(p), f = fract(p), near, cell; float best = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y), r = g + .5 + (hash2(i + g) - .5) * jitter - f; float d = dot(r, r);
    if (d < best) { best = d; near = r; cell = i + g; }
  }
  float edge = 9.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = cell - i + vec2(x, y), r = g + .5 + (hash2(i + g) - .5) * jitter - f;
    if (dot(near - r, near - r) > 1e-5) edge = min(edge, dot(.5 * (near + r), normalize(r - near)));
  }
  return vec3(edge, cell);
}
float cracks(vec2 p, float wide) {
  vec2 q = p + (vec2(fbm(p * 1.7), fbm(p * 1.7 + 40.)) - .5) * 1.1;
  return 1. - smoothstep(0., wide, cells(q, 1.).x);
}
`

const SURFACES = /* glsl */ `
struct Made { vec3 color; float rough; float metal; float height; };

Made madeOf(int kind, vec3 base, vec3 at, vec3 world) {
  Made m = Made(base, .8, 0., 0.);
  vec2 g = world.xz;
  vec2 side = abs(at.x) + abs(at.z) > 0. ? at.xz + at.y * vec2(.37, .61) : at.xy;
  if (kind == 0) {
    float wear = smoothstep(.62, .78, fbm(side * 3.1));
    m.color *= .9 + .2 * fbm(side * 9.);
    m.color = mix(m.color, m.color * .45 + .03, wear * .55);
    m.rough = mix(.42, .8, wear); m.metal = .15; m.height = -wear * .004;
  } else if (kind == 1 || kind == 7) {
    float rings = fbm(vec2(side.x * 1.3, side.y * 17.));
    float fibre = noise(vec2(side.x * 9., side.y * 120.));
    m.color *= .62 + .62 * rings + .14 * fibre;
    m.color = mix(m.color, m.color * vec3(.75, .8, .85), fbm(side * 2.) * .5);
    m.rough = .74; m.height = rings * .012 + fibre * .004;
    if (kind == 7) { m.height *= 3.5; m.rough = .95; }
  } else if (kind == 2 || kind == 9) {
    float big = fbm(side * 2.3), fine = fbm(side * 14.), split = cracks(side * 1.1, .03) * step(.5, fbm(side * .7 + 3.));
    m.color *= .68 + .5 * big + .22 * (fine - .5);
    m.color = mix(m.color, vec3(.12, .16, .07), smoothstep(.58, .8, fbm(g * 1.4 + 11.)) * .45);
    m.color *= 1. - split * .6;
    m.rough = .92; m.height = big * .05 + fine * .02 - split * .02;
    if (kind == 9) m.height *= 2.2;
  } else if (kind == 3) {
    float scratch = noise(vec2(side.x * 6., side.y * 160.)), rust = smoothstep(.55, .8, fbm(side * 3.7 + 5.));
    m.color *= .82 + .3 * scratch * .6;
    m.color = mix(m.color, vec3(.24, .11, .05) * (.7 + fbm(side * 20.)), rust * .55);
    m.rough = mix(.36, .85, rust); m.metal = mix(.8, .1, rust); m.height = scratch * .0015 + rust * .004;
  } else if (kind == 4) {
    vec2 weave = side * 70.; float thread = sin(weave.x) * sin(weave.y), fold = fbm(side * 3.4);
    m.color *= .7 + .55 * fold + .06 * thread; m.rough = .96; m.height = fold * .06 + thread * .002;
  } else if (kind == 5) {
    float hue = fbm(g * 2.2);
    m.color *= .7 + .6 * noise(side * 13.) ; m.color = mix(m.color, m.color * vec3(1.35, 1.12, .55), hue * .55);
    m.rough = .72; m.height = noise(side * 24.) * .02;
  } else if (kind == 6) { m.rough = .06; m.metal = .35; m.color *= .9 + .2 * fbm(side * 2.); }
  else if (kind == 8) { m.color *= .88 + .2 * fbm(side * 8.); m.rough = .95; }
  else if (kind == 10) {
    float wave = fbm(g * 1.3 + fbm(g * 2.1)), ripple = fbm(g * 6. + wave * 3.);
    m.color *= .5 + .7 * wave; m.color += vec3(.03, .06, .065) * smoothstep(.55, .75, ripple); m.rough = .24; m.metal = 0.; m.height = wave * .06 + ripple * .012;
  } else if (kind == 11) {
    vec2 q = g + (vec2(fbm(g * 1.2), fbm(g * 1.2 + 9.)) - .5) * 1.4; float crust = smoothstep(.02, .24, cells(q * 1.25, 1.).x) * (.65 + .5 * fbm(g * 5.));
    m.color = mix(vec3(.9, .2, .02), vec3(.035, .022, .02) * (1. + fbm(g * 9.)), clamp(crust, 0., 1.)); m.rough = .9; m.height = crust * .09;
  } else if (kind == 12) {
    float straw = noise(vec2(dot(side, vec2(.8, .6)) * 90., dot(side, vec2(-.6, .8)) * 9.)) + noise(vec2(dot(side, vec2(-.5, .86)) * 80., dot(side, vec2(.86, .5)) * 8.));
    m.color *= .5 + .5 * straw; m.rough = .95; m.height = straw * .025;
  } else if (kind == 13) { m.rough = .1; m.metal = .1; m.color *= .8 + .5 * fbm(side * 5.); }
  else if (kind == 14) {
    float stain = fbm(side * 1.7 + g); m.color *= .78 + .36 * stain; m.color *= 1. - cracks(side * .8, .012) * .35 * step(.52, fbm(g * .8)); m.rough = .93; m.height = fbm(side * 11.) * .012;
  }
  else if (kind == 20 || kind == 21) {
    float stain = fbm(g * .55), fine = fbm(g * 9.), grit = noise(g * 70.);
    m.color = (kind == 20 ? vec3(.215, .225, .22) : vec3(.075, .08, .085)) * (.62 + .62 * stain + .24 * fine + .16 * grit);
    vec2 slab = abs(fract(g / 4.) - .5) * 4.; float joint = kind == 20 ? smoothstep(.028, .008, 2. - max(slab.x, slab.y)) : 0.;
    float split = cracks(g * .45, .018) * smoothstep(.5, .62, fbm(g * .33 + 7.)), oil = smoothstep(.66, .8, fbm(g * .8 + 21.));
    m.color *= (1. - joint * .75) * (1. - split * .6) * (1. - oil * .55);
    m.rough = mix(.88, .3, oil); m.height = fine * .012 + grit * .004 - joint * .03 - split * .02;
  } else if (kind == 31) {
    float grit = noise(g * 60.), fine = fbm(g * 12.), stain = fbm(g * .5), wet = smoothstep(.54, .68, fbm(g * .42 + 3.));
    m.color = vec3(.062, .066, .072) * (.6 + .5 * stain + .5 * grit * fine * 2.);
    float split = cracks(g * .5, .02) * smoothstep(.5, .6, fbm(g * .3)); m.color *= 1. - split * .55;
    vec2 size = uSize; bool across = size.x >= size.y; vec2 r = across ? g : g.yx; float wide = across ? size.y : size.x;
    float worn = smoothstep(.36, .56, fbm(g * 5.));
    float lane = smoothstep(.07, .055, abs(r.y - wide * .5)) * step(fract(r.x / 2.6), .58);
    float line = smoothstep(.045, .033, min(abs(r.y - .85), abs(r.y - wide + .85)));
    m.color = mix(m.color, vec3(.62, .47, .17), lane * worn * .8); m.color = mix(m.color, vec3(.55), line * worn * .7);
    float kerb = min(r.y, wide - r.y);
    if (kerb < .6) { m.color = vec3(.23, .235, .23) * (.6 + .7 * fbm(g * 4.)) * (kerb > .47 ? 1.35 : 1.); m.color *= 1. - smoothstep(.48, .492, abs(fract(r.x) - .5)) * .6; wet = 0.; }
    m.color = mix(m.color, m.color * .42, wet); m.rough = mix(.9, .12, smoothstep(.55, 1., wet)); m.height = (grit * .012 + fine * .01) * (1. - smoothstep(0., .4, wet)) + (kerb < .6 ? .05 : 0.);
  } else if (kind == 22) {
    vec2 q = g * 2., i = floor(q), f = abs(fract(q) - .5); float grout = smoothstep(.465, .49, max(f.x, f.y)), tone = hash(i);
    float dirt = fbm(g * 1.1);
    m.color = mix(vec3(.31, .37, .36), vec3(.36, .41, .39), tone) * (.62 + .6 * dirt); m.color = mix(m.color, vec3(.06), grout * .75);
    m.rough = mix(.2 + .3 * dirt, .95, grout); m.height = -grout * .02 + tone * .002;
  } else if (kind == 23) {
    float row = floor(g.y * 3.4), shift = hash(vec2(row, 3.)) * 5., plank = floor((g.x + shift) / 3.7), tone = hash(vec2(row, plank));
    vec2 inside = vec2(fract((g.x + shift) / 3.7) * 3.7, fract(g.y * 3.4) / 3.4);
    float gap = min(min(inside.x, 3.7 - inside.x), min(inside.y, 1. / 3.4 - inside.y)); float seam = smoothstep(.016, .004, gap);
    float rings = fbm(vec2(g.x * 1.1 + tone * 40., g.y * 19. + tone * 90.)), fibre = noise(vec2(g.x * 11., g.y * 150.));
    float knot = smoothstep(.13, .03, length((fract(vec2(g.x * .42, g.y * 3.4) + tone) - .5) * vec2(2.4, .3)));
    m.color = mix(vec3(.17, .092, .045), vec3(.31, .185, .1), tone) * (.5 + .85 * rings + .12 * fibre) * (.75 + .5 * fbm(g * .7));
    m.color *= 1. - knot * .5; vec2 nail = vec2(min(inside.x, 3.7 - inside.x) - .08, abs(inside.y - .147) - .08);
    m.color = mix(m.color, vec3(.03), smoothstep(.018, .01, length(nail)));
    m.color *= 1. - seam * .85; m.rough = .55 + .3 * rings; m.height = rings * .014 - seam * .045 + tone * .006;
  } else if (kind == 24) {
    float big = fbm(g * .45), fine = fbm(g * 7.), bare = smoothstep(.62, .74, fbm(g * .6 + 17.));
    m.color = mix(vec3(.045, .075, .02), vec3(.1, .125, .035), big) * (.55 + .9 * fine); m.color = mix(m.color, vec3(.13, .09, .05) * (.5 + fine), bare);
    m.rough = .97; m.height = fine * .06;
  } else if (kind == 25) {
    vec2 i = floor(g / 2.), f = fract(g / 2.) * 2.; vec2 e = min(f, 2. - f); float seam = smoothstep(.022, .006, min(e.x, e.y));
    vec2 t = g * 5.; vec2 c = floor(t); vec2 d = fract(t) - .5; if (mod(c.x + c.y, 2.) > .5) d = vec2(-d.y, d.x); d = mat2(.707, .707, -.707, .707) * d;
    float tread = smoothstep(.12, .06, length(d * vec2(.32, 1.4))) * step(.16, min(e.x, e.y)); float rivet = smoothstep(.05, .035, length(e - .1)), rust = smoothstep(.5, .78, fbm(g * .9 + hash(i) * 9.));
    m.color = vec3(.24, .265, .285) * (.75 + .3 * hash(i)) * (.8 + .4 * fbm(g * 3.)); m.color = mix(m.color, vec3(.2, .09, .04) * (.6 + fbm(g * 12.)), rust * .7); m.color *= 1. - seam * .8;
    m.rough = mix(.38, .85, rust); m.metal = mix(.75, .1, rust); m.height = tread * .022 + rivet * .03 - seam * .04;
  } else if (kind == 26) {
    vec3 c = cells(g * vec2(1.4, 1.75) + (vec2(fbm(g * 2.), fbm(g * 2. + 5.)) - .5) * .14, .78);
    float joint = smoothstep(.055, .015, c.x), tone = hash(c.yz), big = fbm(g * 2.1 + tone * 9.), fine = fbm(g * 13.);
    m.color = mix(vec3(.17, .165, .155), vec3(.29, .27, .235), tone) * (.55 + .6 * big + .3 * fine); m.color = mix(m.color, m.color * vec3(.8, .92, 1.05), step(.7, hash(c.zy)) * .6);
    float moss = smoothstep(.5, .7, fbm(g * .8 + 31.)); m.color = mix(m.color, vec3(.035, .03, .025), joint * .85); m.color = mix(m.color, vec3(.055, .08, .025) * (.6 + fine), moss * smoothstep(.16, .03, c.x) * .85);
    m.rough = mix(.72, .97, joint); m.height = smoothstep(0., .13, c.x) * .07 + big * .03 + fine * .015 + tone * .02;
  } else if (kind == 27) {
    float big = fbm(g * .6), fine = fbm(g * 5.), grit = noise(g * 45.); vec3 c = cells(g * 5.5, 1.); float stone = step(.86, hash(c.yz)) * smoothstep(.06, .16, c.x);
    m.color = mix(vec3(.105, .068, .04), vec3(.2, .14, .088), big) * (.6 + .65 * fine + .2 * grit); m.color = mix(m.color, vec3(.24, .22, .19) * (.6 + .6 * hash(c.zy)), stone);
    m.color = mix(m.color, vec3(.06, .08, .025) * (.6 + fine), smoothstep(.6, .72, fbm(g * .7 + 50.)) * .7); m.rough = .96; m.height = fine * .06 + grit * .008 + stone * .05;
  } else if (kind == 28) {
    float big = fbm(g * .7), ridge = 1. - abs(fbm(g * 1.9) * 2. - 1.), fine = fbm(g * 9.), split = cracks(g * .8, .05), wet = smoothstep(.6, .74, fbm(g * .5 + 77.));
    m.color = mix(vec3(.095, .092, .1), vec3(.2, .185, .17), big) * (.4 + .65 * ridge + .35 * fine) * (1. - split * .45); m.color *= mix(1., .55, wet);
    m.rough = mix(.93, .3, smoothstep(.55, 1., wet)); m.height = (ridge * .16 + fine * .04 - split * .04) * (1. - smoothstep(0., .5, wet) * .85);
  } else if (kind == 29) {
    float drift = fbm(g * .4), ripple = sin((g.y + fbm(g * .8) * 2.2) * 17. + g.x * 2.) * .5 + .5, grit = noise(g * 90.);
    m.color = mix(vec3(.42, .3, .17), vec3(.58, .44, .27), drift) * (.76 + .2 * ripple + .14 * grit); m.rough = .97; m.height = ripple * .022 + drift * .2 + grit * .004;
  } else if (kind == 30) {
    float drift = fbm(g * .55), fine = fbm(g * 6.), grit = noise(g * 80.); m.color = mix(vec3(.6, .67, .78), vec3(.86, .89, .93), drift) * (.93 + .1 * grit);
    float thin = smoothstep(.7, .8, fbm(g * .8 + 13.)); m.color = mix(m.color, vec3(.2, .18, .15), thin * .6); m.rough = .82; m.height = drift * .28 + fine * .03 - thin * .03;
  } else if (kind == 32) { m.color = texture2D(uPicture, vec2(g.x / uSize.x, 1. - g.y / uSize.y)).rgb; m.rough = .92; }
  return m;
}
`

/** One material for everything on every map, because each new one takes long to prepare. */
export const createMaterial = () => {
  const size = { value: new Vector2() }
  const picture: { value: Texture | null } = { value: null }
  const shine = { value: 1 }
  const material = new MeshStandardMaterial({ vertexColors: true, color: new Color(1, 1, 1) })
  material.onBeforeCompile = (shader) => {
    shader.uniforms['uSize'] = size
    shader.uniforms['uPicture'] = picture
    shader.uniforms['uShine'] = shine
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 made; attribute vec3 local; varying vec3 vMade; varying vec3 vLocal; varying vec3 vWorld;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMade = made; vLocal = local; vWorld = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vMade; varying vec3 vLocal; varying vec3 vWorld; uniform vec2 uSize; uniform sampler2D uPicture; uniform float uShine;
${NOISE}${SURFACES}`)
      .replace('#include <color_fragment>', `Made made = madeOf(int(vMade.x + .5), vColor.rgb, vLocal, vWorld);
diffuseColor.rgb = made.color * (1. - vMade.z * .88);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(made.rough, 1., vMade.z);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = made.metal * (1. - vMade.z);')
      .replace('#include <normal_fragment_maps>', `{
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
  vec3 slope = sign(det) * (dFdx(made.height) * r1 + dFdy(made.height) * r2); normal = normalize(abs(det) * normal - slope);
}`)
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vColor.rgb * vMade.y * uShine;
if (int(vMade.x + .5) == 11) totalEmissiveRadiance += made.color * made.color * vec3(2.6, 1.5, 1.) * uShine;`)
  }
  return { material, size, picture, shine }
}
