import type { ReactNode } from 'react'
import type { BookKind, BookWords, Game, GameKey, Language } from '@/api/contract'
import { LANGUAGES } from '@/language/languages'
import { Select, TextField } from '@/ui'
import { KINDS } from '../words'

export const LONGEST_TITLE = 200
const BOX = 'min-h-12! rounded-[min(var(--round-panel),14px)] border border-line bg-field pl-4 text-[max(16px,1em)]'

const Choice = ({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) => (
  <label className="grid min-w-0 content-start gap-1.5"><span className="font-semibold">{label}</span><Select className={BOX} value={value} onChange={(event) => onChange(event.target.value)}>{children}</Select></label>
)

interface Props { words: BookWords; games: Game[]; onChange: (words: BookWords) => void; hint?: string; error?: string }

/** What a GM can say about a book. */
export const BookFields = ({ words, games, onChange, hint, error }: Props) => (
  <div className="grid gap-x-3 gap-y-4 sm:grid-cols-3">
    <TextField label="Title" maxLength={LONGEST_TITLE} autoComplete="off" value={words.title} onChange={(title) => onChange({ ...words, title })} hint={hint} error={error} className="sm:col-span-3" />
    <Choice label="Game" value={words.game} onChange={(game) => onChange({ ...words, game: game as GameKey })}>
      {games.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
    </Choice>
    <Choice label="What it is" value={words.kind} onChange={(kind) => onChange({ ...words, kind: kind as BookKind })}>
      {Object.entries(KINDS).map(([kind, name]) => <option key={kind} value={kind}>{name}</option>)}
    </Choice>
    <Choice label="Language" value={words.language ?? ''} onChange={(language) => onChange({ ...words, language: (language || null) as Language | null })}>
      {LANGUAGES.map(({ code, name }) => <option key={code} value={code} lang={code}>{name}</option>)}
      <option value="">Another one</option>
    </Choice>
  </div>
)
