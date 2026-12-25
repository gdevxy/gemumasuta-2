import { insertAt, removeAt, replaceAt } from '@/ui/lists'

export interface Caret { paragraph: number; offset: number }
interface Edit { paragraphs: string[]; caret: Caret }

const WORDS_PER_MINUTE = 125

export function split(paragraphs: string[], { paragraph, offset }: Caret): Edit {
  const text = paragraphs[paragraph] ?? ''
  const before = replaceAt(paragraphs, paragraph, text.slice(0, offset).trimEnd())
  return {
    paragraphs: insertAt(before, paragraph + 1, text.slice(offset).trimStart()),
    caret: { paragraph: paragraph + 1, offset: 0 },
  }
}

export function joinWithPrevious(paragraphs: string[], paragraph: number): Edit {
  const previous = paragraphs[paragraph - 1] ?? ''
  const text = paragraphs[paragraph] ?? ''
  const glue = previous && text ? ' ' : ''
  return {
    paragraphs: removeAt(replaceAt(paragraphs, paragraph - 1, previous + glue + text), paragraph),
    caret: { paragraph: paragraph - 1, offset: previous.length },
  }
}

/** Blank lines in pasted text start new paragraphs. */
export function paste(paragraphs: string[], { paragraph, offset }: Caret, end: number, pasted: string): Edit {
  const text = paragraphs[paragraph] ?? ''
  const parts = (text.slice(0, offset) + pasted.replace(/\r/g, '') + text.slice(end)).split(/\n\s*\n/).map((part) => part.trim())
  const last = parts.at(-1) ?? ''
  return {
    paragraphs: [...paragraphs.slice(0, paragraph), ...parts, ...paragraphs.slice(paragraph + 1)],
    caret: { paragraph: paragraph + parts.length - 1, offset: Math.max(0, last.length - text.slice(end).trim().length) },
  }
}

export function readingTime(paragraphs: string[]): string {
  const words = paragraphs.join(' ').split(/\s+/).filter(Boolean).length
  const minutes = Math.round((words / WORDS_PER_MINUTE) * 2) / 2
  if (minutes < 1) return 'About half a minute'
  return minutes === 1 ? 'About a minute' : `About ${minutes} minutes`
}
