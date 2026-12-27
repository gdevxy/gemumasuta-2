import {
  BRAIN, DRAGON, DRAGON_BODY, DRAGON_SCRATCH, FULL_FIELD, NAME, NAME_FIELD, NAME_VOICING, NODES, SMALL_BRAIN, SMALL_DRAGON, SMALL_FIELD, SMALL_NODES, SMALL_TRACES, TRACES,
} from '../../ui/markLines.ts'

const EMBERS = 22

const later = (index: number, step: number) => `style="--i:${(index * step).toFixed(2)}"`
const lines = (all: readonly string[], step: number, more = '') => all.map((line, index) => `<path d="${line}" pathLength="1" ${more} ${later(index, step)}/>`).join('')
const circles = (all: readonly (readonly [number, number])[], radius: number) => all.map(([x, y], index) => `<circle cx="${x}" cy="${y}" r="${radius}" ${later(index, 1)}/>`).join('')

/** Two steps that never fall into line, so that no two rise together. */
const ember = (_: unknown, index: number) => {
  const spread = (index * 0.7549) % 1
  const other = (index * 0.5698) % 1
  const style = [
    `left:${(4 + spread * 42).toFixed(1)}%`, `top:${(24 + other * 62).toFixed(1)}%`, `--drift:${(spread * 60 - 42).toFixed(0)}px`,
    `--rise:${(-90 - other * 130).toFixed(0)}px`, `--size:${(3 + ((index * 7) % 4)).toFixed(0)}px`, `--for:${(1.9 + spread * 1.7).toFixed(2)}s`, `--wait:${(0.5 + other * 1.6).toFixed(2)}s`,
  ]
  return `<i style="${style.join(';')}"></i>`
}

const FULL = `<svg class="full" viewBox="${FULL_FIELD}" fill="none" stroke-linecap="round">
<defs>
<linearGradient id="landing-fire" gradientUnits="userSpaceOnUse" x1="40" y1="0" x2="150" y2="370"><stop stop-color="#ffd58a"/><stop offset=".34" stop-color="#ff8a4c"/><stop offset=".62" stop-color="#ff5a3c"/><stop offset="1" stop-color="#e23a1e"/></linearGradient>
<linearGradient id="landing-coals" gradientUnits="userSpaceOnUse" x1="192" y1="120" x2="20" y2="330"><stop stop-color="#ff7a45" stop-opacity=".75"/><stop offset="1" stop-color="#8f1d0c" stop-opacity=".2"/></linearGradient>
</defs>
<path class="coals" d="${DRAGON_BODY}" fill="url(#landing-coals)"/>
<g class="dragon" stroke="url(#landing-fire)" stroke-width="4.4" stroke-miterlimit="12">${lines(DRAGON, 1)}</g>
<path class="scratch" d="${DRAGON_SCRATCH}" fill="url(#landing-fire)"/>
<g class="brain" stroke-width="7.2" stroke-linejoin="round">${lines(BRAIN, 1)}</g>
<g class="traces" stroke-width="4" stroke-linejoin="round">${lines(TRACES, 1)}</g>
<g class="lights" stroke-width="4" stroke-linejoin="round">${lines(TRACES, 1)}</g>
<g class="nodes" stroke-width="3.8">${circles(NODES, 6.4)}</g>
</svg>`

const SMALL = `<svg class="small" viewBox="${SMALL_FIELD}" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="${SMALL_DRAGON}" fill="#ff5a3c" fill-rule="evenodd"/>
<path d="${SMALL_BRAIN}" stroke-width="22"/><path d="${SMALL_TRACES.join('')}" stroke-width="16"/>
<g fill="currentColor" stroke="none">${circles(SMALL_NODES, 20)}</g>
</svg>`

/** Stands in the page itself, so that it is there before any script. */
export const landingPage = `<div id="landing">
<div class="ground"></div>
<div class="glow fire"></div><div class="glow signal"></div>
<div class="mark" aria-hidden="true">${FULL}${SMALL}<div class="embers">${Array.from({ length: EMBERS }, ember).join('')}</div></div>
<svg class="name" viewBox="${NAME_FIELD}" fill="none" stroke-linejoin="bevel" aria-hidden="true">${NAME.map((sign, index) => `<g ${later(index, 1)}><path d="${sign}" stroke-width="11.4"/>${index === 0 ? `<path d="${NAME_VOICING}" stroke-width="6.5"/>` : ''}</g>`).join('')}</svg>
<p class="loading" role="status">Loading<span aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></p>
<p class="late">Gemumasuta didn't load. <a href="">Load it again</a></p>
<noscript><p class="late now">Gemumasuta needs JavaScript. Turn it on for this page, then <a href="">load it again</a>.</p></noscript>
</div>`

/** Before anything else on the page: when the application can't be fetched or breaks before it shows anything, the screen says so instead of waiting for ever. */
export const landingWatch = `addEventListener('error', function (event) {
  var asked = event.target, root = document.getElementById('root'), landing = document.getElementById('landing')
  var script = asked && (asked.tagName === 'SCRIPT' || asked.tagName === 'LINK')
  if (landing && (script || asked === window) && !(root && root.hasChildNodes())) landing.classList.add('stuck')
}, true)`
