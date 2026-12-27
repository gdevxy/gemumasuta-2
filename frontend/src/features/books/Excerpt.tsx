import type { Passage } from '@/api/contract'

export const Excerpt = ({ words }: { words: Passage['words'] }) => words.map(({ text, hit }, index) => (
  hit ? <mark key={index} className="rounded-[3px] bg-accent/22 px-0.5 font-bold text-ink">{text}</mark> : <span key={index}>{text}</span>
))
