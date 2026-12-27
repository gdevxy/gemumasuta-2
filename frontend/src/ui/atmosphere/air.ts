/**
 * What moves in a place, as words for the graphics chip.
 * `at` is the spot on the picture and `px` the spot on the page.
 * `now` is the colour so far, and `kept` how much of the still picture below shines through.
 */
export const AIR = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec4 cover;
uniform vec2 page;
uniform float tall, time, density, scrolled;
out vec4 colour;

vec2 at, px;
vec3 here, around, now;
float kept;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float cloud(vec2 p) {
  float sum = 0., weight = .5;
  for (int i = 0; i < 3; i++) { sum += weight * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; weight *= .5; }
  return sum / .875;
}
vec2 wander(vec2 pace, float seed) { return sin(time * pace + seed * vec2(2.4, 5.1)) * .6 + sin(time * pace * 2.3 + seed * vec2(7.7, 3.3)) * .4; }
float band(float from, float full, float to, float v) { return v < full ? smoothstep(from, full, v) : 1. - smoothstep(full, to, v); }
float bright(vec3 c) { return dot(c, vec3(.3, .59, .11)); }
float fall(vec2 from, float reach) { vec2 d = (at - from) / reach; return exp(-dot(d, d)); }
vec3 seen(vec2 spot) { return texture(picture, spot / vec2(1000., tall)).rgb; }
vec3 blurred(float level) { return textureLod(picture, at / vec2(1000., tall), level).rgb; }

void light(float by) { now *= by; kept *= min(by, 1.); }
void shine(vec3 c) { now += c * (1. - now); }
void cloak(vec3 c, float a) { a = clamp(a, 0., 1.); now = mix(now, c, a); kept *= 1. - a; }

float flicker(float seed) { return noise(vec2(time * 2.3, seed)) * .62 + noise(vec2(time * 7., seed + 9.)) * .38 - .5; }
void fire(vec2 from, float reach, float by, float seed) { light(1. + by * flicker(seed) * fall(from, reach)); }
void hum(vec2 from, float reach, float by, float seed) {
  float slow = noise(vec2(time * .35, seed)) - .5;
  float tired = smoothstep(.8, .9, noise(vec2(time * .5, seed + 40.))) * noise(vec2(time * 4., seed));
  light(1. + by * (slow - .45 * tired) * fall(from, reach) * smoothstep(.12, .4, bright(around)));
}
void breathe(vec2 from, float reach, float by, float seconds, float seed) { light(1. + by * sin(time * 6.2832 / seconds + seed) * fall(from, reach)); }

void flame(vec2 foot, vec2 size, float wild, float seed) {
  vec2 d = (at - foot) / size;
  if (abs(d.x) > 1.4 || d.y > .15 || d.y < -1.7) return;
  float high = clamp(-d.y, 0., 1.5);
  vec2 lick = vec2(noise(vec2(d.x * 1.3 + seed, d.y * 1.7 + time * 2.1)) - .5, noise(vec2(d.x * 2.1 - seed, d.y * 1.2 + time * 2.7)) - .5);
  float where = smoothstep(1.4, .9, abs(d.x)) * smoothstep(.15, -.1, d.y) * smoothstep(-1.7, -1.2, d.y);
  vec3 moved = seen(at + lick * size * vec2(1.1, .85) * high * wild);
  cloak(moved, where * smoothstep(.35, .6, max(bright(moved), bright(here))));
}
void embers(vec2 from, vec2 room, float size, float seed) {
  if (abs(at.x - from.x) > room.x * 1.6 || at.y > from.y || at.y < from.y - room.y * 1.05) return;
  for (float i = 0.; i < 10.; i++) {
    float life = time * mix(.1, .2, hash(i + seed)) + hash(i * 3.7 + seed);
    float turn = floor(life);
    life -= turn;
    float own = i * 13.1 + turn * 7.7 + seed;
    vec2 spot = from + vec2((hash(own) - .5) * room.x * (.3 + life) + (noise(vec2(life * 4., own)) - .5) * room.x * .7, -life * room.y * mix(.5, 1., hash(own + 2.)));
    vec2 d = (at - spot) / size;
    shine(vec3(1., .5, .14) * exp(-dot(d, d)) * smoothstep(0., .08, life) * pow(1. - life, 1.5) * (.6 + .4 * noise(vec2(time * 6., own))));
  }
}
void smoke(vec2 from, float height, float width, float a, vec3 tint) {
  float up = (from.y - at.y) / height;
  if (up < 0. || up > 1.) return;
  float middle = from.x + (cloud(vec2(up * 2.2 - time * .11, from.x)) - .5) * width * 3.2 * up + up * up * width * 2.4;
  float wide = width * (.16 + .84 * up);
  float body = exp(-pow((at.x - middle) / wide, 2.));
  float curl = cloud(vec2((at.x - middle) / width * 1.7, up * 5. - time * .42) + from.x);
  cloak(tint, a * body * smoothstep(.15, .7, curl) * smoothstep(0., .1, up) * pow(1. - up, 1.3));
}
void mist(float where, float a, float scale, vec2 wind) {
  if (where <= 0.) return;
  vec2 p = at * vec2(1., 2.1) / scale;
  float body = cloud(p + wind * time + (noise(p * 1.1 - wind * time * .6) - .5) * 1.1);
  cloak(around * 1.12 + .025, a * where * smoothstep(.3, .78, body));
}
void rays(vec2 from, float way, float open, float reach, float by, vec3 tint) {
  vec2 d = at - from;
  float turned = atan(d.y, d.x) - way;
  float far = length(d) / reach;
  float slits = noise(vec2(turned * 17. + time * .05, time * .07)) * .6 + noise(vec2(turned * 41. - time * .04, 4.)) * .4;
  shine(tint * by * smoothstep(.36, .8, slits) * smoothstep(open, open * .3, abs(turned)) * smoothstep(.08, .45, far) * exp(-far * far * 2.));
}
void wet(float where, float horizon, float by) {
  if (where <= 0.) return;
  float near = max(at.y - horizon, 1.);
  vec2 p = vec2((at.x - 500.) * 14. / (near + 40.), log(near + 14.) * 11.);
  float wave = noise(p + vec2(time * .25, -time * .8)) + noise(p * 1.9 + vec2(-time * .35, -time * 1.3)) - 1.;
  float glint = noise(p * vec2(1.6, 2.2) + vec2(-time * .3, time * .7)) - .5;
  cloak(seen(at + vec2(wave * by * (near + 60.) / 140., wave * by * .35)) * (1. + glint * .12 * smoothstep(.02, .3, bright(around))), where);
}
void drift(float sky, vec2 wind, float seconds) {
  if (sky <= 0.) return;
  float a = fract(time / seconds), b = fract(time / seconds + .5);
  vec3 one = seen(at - wind * (a - .5)), two = seen(at - wind * (b - .5));
  cloak(mix(one, two, abs(a - .5) * 2.), sky);
}
void window(vec4 pane, float seed) {
  vec2 d = abs(at - pane.xy) - pane.zw * .5 - .8;
  if (max(d.x, d.y) > 0.) return;
  float t = time / mix(9., 26., hash(seed)) + hash(seed + 3.);
  float was = step(.42, hash(floor(t) - 1. + seed * 17.)), is = step(.42, hash(floor(t) + seed * 17.));
  float on = mix(was, is, smoothstep(0., .03, fract(t)));
  light(mix(1., .3, (1. - on) * smoothstep(.22, .5, bright(here))));
}
void beacon(vec2 spot, float size, float seconds, float seed) {
  float pulse = pow(.5 + .5 * sin(time * 6.2832 / seconds + seed), 6.);
  shine(vec3(1., .2, .13) * pulse * (fall(spot, size) + .28 * fall(spot, size * 5.)));
}

void rain(float a) {
  for (float i = 0.; i < 4.; i++) {
    float near = i / 3.;
    vec2 cell = mix(vec2(10., 120.), vec2(120., 460.), near * near);
    vec2 p = px + vec2(0., scrolled * near * .12);
    p.x += p.y * mix(.1, .15, near);
    float column = floor(p.x / cell.x);
    float own = hash(vec2(column, i * 31.));
    p.y -= time * mix(520., 1500., near) * mix(.85, 1.15, own) + own * 3000.;
    float drop = hash(vec2(column + i * 57., floor(p.y / cell.y)));
    vec2 q = vec2(fract(p.x / cell.x) - mix(.25, .75, drop), fract(p.y / cell.y));
    float wide = mix(.5, 1.25, near) / cell.x;
    float line = exp(-q.x * q.x / (wide * wide)) * smoothstep(mix(.5, .68, near), .95, q.y) * smoothstep(1., .97, q.y);
    float gust = .55 + .9 * noise(vec2(px.x * .003 - time * .3, i * 5.));
    now += (min(around, .5) * .8 + .1) * line * step(.4, drop) * gust * a * mix(.5, .62, near);
  }
}
void snow(float a, vec3 tint) {
  for (float i = 0.; i < 6.; i++) {
    float near = i / 5.;
    float cell = mix(34., 230., near * near);
    vec2 p = px + vec2(i * 71., scrolled * near * .15);
    p -= time * vec2(mix(7., 26., near), mix(17., 74., near));
    p.x += sin(p.y / cell * .8 + i * 2. + time * .3) * cell * .25;
    vec2 room = floor(p / cell);
    float own = hash(room + i * 19.);
    vec2 d = (fract(p / cell) - .22 - .56 * vec2(hash(room + 3.), hash(room + 8.))) * cell;
    float size = mix(1., 8.5, near * near) * mix(.6, 1.3, hash(room + 5.));
    cloak(tint, a * step(.45, own) * smoothstep(size, size * mix(.2, -.3, near), length(d)) * mix(.55, .42, near) * mix(.5, 1., own));
  }
}
void dust(float a, vec3 tint) {
  float lit = smoothstep(.05, .62, bright(around));
  for (float i = 0.; i < 4.; i++) {
    float near = i / 3.;
    float cell = mix(58., 230., near);
    vec2 p = px + vec2(i * 91., scrolled * near * .12) - time * vec2(mix(2., 7., near), -mix(1., 3.5, near));
    vec2 room = floor(p / cell);
    float own = hash(room + i * 23.);
    vec2 sway = vec2(noise(vec2(time * .16, own * 90.)), noise(vec2(time * .13, own * 70. + 5.))) - .5;
    vec2 d = (fract(p / cell) - .5 - sway * .42 - (vec2(hash(room + 3.), hash(room + 8.)) - .5) * .36) * cell;
    float size = mix(.9, 4.2, near * near);
    float glint = .35 + .65 * noise(vec2(time * .5, own * 50.));
    shine(tint * a * lit * glint * step(.4, own) * exp(-dot(d, d) / (size * size)) * mix(1.1, .45, near));
  }
}
void fireflies(vec4 room, float a, float size) {
  for (float i = 0.; i < 22.; i++) {
    vec2 spot = room.xy + room.zw * (.5 + .5 * wander(vec2(.05, .07), i + 1.));
    spot += wander(vec2(.9, 1.1), i * 3. + 2.) * 11.;
    vec2 d = (at - spot) / (size * mix(.6, 1.3, hash(i)));
    float far = dot(d, d);
    if (far > 60.) continue;
    float blink = smoothstep(.4, .7, noise(vec2(time * .55, i * 5. + 60.)));
    cloak(vec3(1., .93, .52), a * blink * exp(-far));
    shine(vec3(.8, .62, .12) * a * blink * .4 * exp(-far * .07));
  }
}
void discs(float a) {
  for (float i = 0.; i < 7.; i++) {
    float r = mix(16., 58., hash(i + 5.));
    vec2 spot = vec2(mod(hash(i) * 1200. + time * mix(-5., 5., hash(i + 9.)), 1200.) - 100., tall * (.5 + .55 * sin(time * mix(.02, .045, hash(i + 2.)) + i * 2.4)));
    float d = length(at - spot);
    float body = smoothstep(r, r - 3., d) * (.6 + .4 * smoothstep(r * .7, r, d));
    vec3 tint = i < 3. ? vec3(1., .5, .36) : i < 5. ? vec3(.96, .86, .62) : vec3(.45, .9, .82);
    shine(tint * body * a * (.55 + .45 * sin(time * mix(.2, .5, hash(i + 7.)) + i)));
  }
}
void traffic(float x, float from, float to, float narrow, float broad) {
  float s = (at.y - from) / (to - from);
  if (s < 0. || s > 1.1) return;
  float lane = mix(narrow, broad, s), side = (at.x - x) / lane;
  if (abs(side) > 1.) return;
  float depth = 3.2 / (s + .1), way = sign(side);
  float line = depth + way * time * .9;
  float own = hash(vec2(floor(line), way + 5.));
  float along = (fract(line) - .5) * (s + .1) * (s + .1) / 3.2 * (to - from);
  float across = (abs(side) - .3 - own * .35) * lane;
  float size = mix(.7, 3.2, s);
  shine((way < 0. ? vec3(1., .9, .72) : vec3(1., .22, .14)) * step(.35, own) * exp(-(along * along + across * across) / (size * size)) * smoothstep(0., .1, s));
}
`

export const PAINT = `
void main() {
  px = vec2(gl_FragCoord.x, page.y * density - gl_FragCoord.y) / density;
  at = px * cover.x + cover.yz;
  here = now = seen(at);
  around = blurred(5.);
  kept = 1.;
  happen();
  vec3 added = max(now - here * kept, 0.) + (hash(gl_FragCoord.xy + fract(time)) - .5) / 255.;
  colour = vec4(added, 1. - kept);
}
`
