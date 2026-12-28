import { renderToStaticMarkup } from 'react-dom/server'
import { BurningMark } from '../../ui/BurningMark'
import { later } from '../../ui/fire'
import { NAME, NAME_FIELD, NAME_VOICING, SMALL_BRAIN, SMALL_DRAGON, SMALL_FIELD, SMALL_NODES, SMALL_TRACES } from '../../ui/markLines'

/** What the burning mark turns into on its way to a page where it stands small. */
const Small = () => (
  <svg className="small" viewBox={SMALL_FIELD} fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d={SMALL_DRAGON} fill="#ff5a3c" fillRule="evenodd" />
    <path d={SMALL_BRAIN} strokeWidth="22" />
    <path d={SMALL_TRACES.join('')} strokeWidth="16" />
    <g fill="currentColor" stroke="none">{SMALL_NODES.map(([x, y]) => <circle key={y} cx={x} cy={y} r="20" />)}</g>
  </svg>
)

const Name = () => (
  <svg className="name" viewBox={NAME_FIELD} fill="none" strokeLinejoin="bevel" aria-hidden="true">
    {NAME.map((sign, index) => (
      <g key={sign} style={later(index)}>
        <path d={sign} strokeWidth="11.4" />
        {index === 0 && <path d={NAME_VOICING} strokeWidth="6.5" />}
      </g>
    ))}
  </svg>
)

const drawing = renderToStaticMarkup(<><BurningMark><Small /></BurningMark><Name /></>, { identifierPrefix: 'landing' })

/** Stands in the page itself, so that it is there before any script. */
export const landingPage = `<div id="landing">
<div class="ground"></div>
<div class="glow fire"></div><div class="glow signal"></div>
${drawing}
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
