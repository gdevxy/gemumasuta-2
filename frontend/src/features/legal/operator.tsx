export const LAST_CHANGED = 'Last changed on 28 December 2026'

const ADDRESS = 'gdevxy@gmail.com'

export const Mail = () => <a href={`mailto:${ADDRESS}`} className="underline decoration-line decoration-2 underline-offset-4 hover:decoration-current">{ADDRESS}</a>
