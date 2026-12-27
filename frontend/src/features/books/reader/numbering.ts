import type { Chapter } from '@/api/contract'

export interface Numbering {
  /** The number on the paper, or null where nobody knows it. */
  printedOn: (page: number) => string | null
  isNumbered: boolean
  /** What a page is called. One without a number must not be taken for the one that has it. */
  nameOf: (page: number) => string
  /** The page somebody means who types this. The paper is meant before the file. */
  pageOf: (typed: string) => number | null
}

const flat = (chapters: Chapter[]): Chapter[] => chapters.flatMap((chapter) => [chapter, ...flat(chapter.chapters)])

const wholeNumber = (text: string | null) => (text !== null && /^\d+$/.test(text) ? Number(text) : null)

/** Between two headings whose numbers run on evenly, the numbers of the pages are known as well. */
function fromContents(contents: Chapter[]) {
  const known = flat(contents)
    .flatMap(({ page, printed }) => { const number = wholeNumber(printed); return number === null ? [] : [{ page, ahead: page - number }] })
    .sort((one, other) => one.page - other.page)
  return (page: number) => {
    const before = known.findLast((one) => one.page <= page)
    const after = known.find((one) => one.page >= page)
    const ahead = before?.ahead ?? after?.ahead
    if (ahead === undefined || (before && after && before.ahead !== after.ahead)) return null
    return page > ahead ? String(page - ahead) : null
  }
}

export function numberingOf(pages: number, labels: string[] | null, contents: Chapter[]): Numbering {
  const tellsSomething = labels?.some((label, index) => label !== '' && label !== String(index + 1))
  const guessed = fromContents(contents)
  const printedOn = (page: number) => (tellsSomething ? labels?.[page - 1] || null : guessed(page))
  const isNumbered = Array.from({ length: pages }, (_, index) => printedOn(index + 1)).some((printed) => printed !== null)
  return {
    printedOn,
    isNumbered,
    nameOf: (page) => {
      const printed = printedOn(page)
      if (printed !== null || !isNumbered) return `Page ${printed ?? page}`
      return page === 1 ? 'Cover' : `Sheet ${page}`
    },
    pageOf: (typed) => {
      const wanted = typed.trim().toLowerCase()
      if (wanted === '') return null
      for (let page = 1; page <= pages; page++) if (printedOn(page)?.toLowerCase() === wanted) return page
      const number = wholeNumber(wanted)
      return number !== null && number >= 1 && number <= pages ? number : null
    },
  }
}

/** The chapters that a page is in, from the outside in. */
export function chaptersAt(contents: Chapter[], page: number): Chapter[] {
  const here = contents.findLast((chapter) => chapter.page <= page)
  return here ? [here, ...chaptersAt(here.chapters, page)] : []
}
