interface Block { head: string; body: string }

const GROUPS = /^@(layer|media|supports|container)\b/
const HARMLESS = /^@(font-face|(-webkit-)?keyframes)\b/

/** Everything between the braces of one level. A statement without braces has an empty body. */
function blocksOf(css: string): Block[] {
  const blocks: Block[] = []
  let depth = 0
  let from = 0
  let head = ''
  for (let at = 0; at < css.length; at += 1) {
    const sign = css[at]
    if (sign === '{') {
      if (depth === 0) {
        head = css.slice(from, at).trim()
        from = at + 1
      }
      depth += 1
    } else if (sign === '}') {
      depth -= 1
      if (depth === 0) {
        blocks.push({ head, body: css.slice(from, at) })
        from = at + 1
      }
    } else if (sign === ';' && depth === 0) {
      blocks.push({ head: css.slice(from, at).trim(), body: '' })
      from = at + 1
    }
  }
  return blocks
}

/** What stands in brackets does not count: `:not([data-game='x'])` means all the others. */
function withoutBrackets(selector: string) {
  let plain = selector
  while (/\([^()]*\)/.test(plain)) plain = plain.replace(/\([^()]*\)/g, '')
  return plain
}

/** `:is(a, b)` is one selector. */
const selectorsIn = (head: string) => {
  const selectors: string[] = []
  for (const part of head.split(',')) {
    const last = selectors.at(-1)
    if (last !== undefined && withoutBrackets(last).includes('(')) selectors[selectors.length - 1] = `${last},${part}`
    else selectors.push(part)
  }
  return selectors.map((selector) => selector.trim())
}

/** The rules in a style sheet that reach further than the game, apart from the selectors that are allowed to. */
export function strayRules(css: string, game: string, allowed: readonly string[] = []): string[] {
  const own = [`[data-game='${game}']`, `[data-game="${game}"]`]
  const isOwn = (selector: string) => own.some((name) => withoutBrackets(selector).includes(name))
  const strayIn = (sheet: string): string[] => blocksOf(sheet).flatMap(({ head, body }) => {
    if (HARMLESS.test(head)) return []
    if (GROUPS.test(head)) return strayIn(body)
    if (head.startsWith('@')) return [head]
    const isNested = body.includes('{')
    return selectorsIn(head).every((selector) => isOwn(selector) || (allowed.includes(selector) && !isNested)) ? [] : [head]
  })
  return strayIn(css.replace(/\/\*[\s\S]*?\*\//g, ''))
}
