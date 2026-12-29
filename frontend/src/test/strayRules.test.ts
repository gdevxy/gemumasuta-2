import { strayRules } from './strayRules'

const straysIn = (css: string, allowed?: string[]) => strayRules(css, 'lanterns', allowed)

it('lets a game style itself, also inside layers and for some screens only', () => {
  expect(straysIn(`
    /* .hero { } */
    [data-game='lanterns'] { --panel: #fff; }
    html[data-game="lanterns"] :is(.hero, .title):not(.card *), .ribbon[data-game='lanterns'] { color: red; }
    @layer base, components;
    @layer components { @media (width < 768px) { [data-game='lanterns'] .hero { display: none } } }
    @font-face { font-family: Lantern; src: url(lantern.woff2); }
    @keyframes lanterns-flicker { from { opacity: 0 } 50% { opacity: 1 } }
  `)).toEqual([])
})

it.each([
  ['a rule for everybody', '.hero { display: none }', '.hero'],
  ['a rule for everybody in a layer', '@layer components { .hero { display: none } }', '.hero'],
  ['a rule for everybody in a layer and a query', '@layer components { @media print { .hero { display: none } } }', '.hero'],
  ['one selector of many', "[data-game='lanterns'] .hero, .card { color: red }", "[data-game='lanterns'] .hero, .card"],
  ['all games but this one', ":not([data-game='lanterns']) .hero { color: red }", ":not([data-game='lanterns']) .hero"],
  ['another game', "[data-game='anvils'] .hero { color: red }", "[data-game='anvils'] .hero"],
  ['the whole page', ':where(:root) { color: red }', ':where(:root)'],
  ['a sheet from elsewhere', "@import 'more.css';", "@import 'more.css'"],
])('finds %s', (_, css, stray) => {
  expect(straysIn(css)).toEqual([stray])
})

it('allows what it is told to, and nothing that only starts like it', () => {
  expect(straysIn(":where(:root), [data-game='lanterns'], #landing { color: red }", [':where(:root)', '#landing'])).toEqual([])
  expect(straysIn('#landing .hero { color: red }', ['#landing'])).toEqual(['#landing .hero'])
  expect(straysIn('#landing { color: red; .hero { color: red } }', ['#landing'])).toEqual(['#landing'])
})
