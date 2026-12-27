import { useState } from 'react'
import type { Book, BookWords, Game } from '@/api/contract'
import { Button, CheckRow, classes, Dialog, Icon, IconButton } from '@/ui'
import { sizeText } from '../words'
import { BookFields } from './BookFields'
import { type Candidate, looksFamiliar } from './candidates'
import { ChooseFiles } from './ChooseFiles'

interface Props {
  candidates: Candidate[]
  games: Game[]
  books: Book[]
  /** How many more fit on the shelf. */
  room: number
  onChange: (key: string, words: BookWords) => void
  onLeaveOut: (key: string) => void
  onFiles: (files: File[]) => void
  onAdd: (candidates: Candidate[]) => void
  onClose: () => void
}

const Row = ({ candidate: { key, file, words, problem }, games, familiar, tried, onChange, onLeaveOut }: Pick<Props, 'games' | 'onChange' | 'onLeaveOut'> & { candidate: Candidate; familiar: boolean; tried: boolean }) => (
  <li className={classes('rounded-panel border border-line p-4 sm:p-5', problem && 'bg-soft')}>
    <div className="-mt-1.5 -mr-1.5 mb-1.5 flex items-center gap-2 text-[15px] text-mute">
      <Icon name={problem ? 'alert' : 'book'} size={18} />
      <span className="min-w-0 flex-1 truncate" title={file.name}>{file.name}</span>
      <span className="shrink-0 tabular-nums">{sizeText(file.size)}</span>
      <IconButton icon="close" label={`Leave out ${file.name}`} onClick={() => onLeaveOut(key)} />
    </div>
    {problem
      ? <p className="font-semibold text-warn">{problem}</p>
      : <BookFields words={words} games={games} onChange={(next) => onChange(key, next)}
        hint={familiar ? 'A book with this name is on your shelf already.' : undefined} error={tried && !words.title.trim() ? 'Give it a name.' : undefined} />}
  </li>
)

/** What the names of the files told, to be corrected before anything leaves this device. */
export function AddBooks({ candidates, games, books, room, onChange, onLeaveOut, onFiles, onAdd, onClose }: Props) {
  const [mine, setMine] = useState(false)
  const [tried, setTried] = useState(false)
  const good = candidates.filter(({ problem }) => problem === null)
  const tooMany = good.length - room
  const add = () => {
    setTried(true)
    if (mine && tooMany <= 0 && good.every(({ words }) => words.title.trim())) onAdd(good)
  }
  return (
    <Dialog wide open onClose={onClose} title={good.length > 1 ? `Add ${good.length} books` : 'Add a book'}
      actions={
        <>
          <Button look="go" onClick={add} disabled={good.length === 0 || tooMany > 0}>{good.length > 1 ? 'Put them on the shelf' : 'Put it on the shelf'}</Button>
          <Button onClick={onClose}>Not now</Button>
          <ChooseFiles onFiles={onFiles} className="sm:ml-auto">Another file</ChooseFiles>
        </>
      }>
      {good.length > 0 && <p className="mb-4 text-pretty text-mute">This is what the {good.length > 1 ? 'files are' : 'file is'} called. Correct what is wrong. You can do that later as well.</p>}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-2.5">
        {candidates.map((candidate) => <Row key={candidate.key} candidate={candidate} games={games} familiar={looksFamiliar(candidate.words, books)} tried={tried} onChange={onChange} onLeaveOut={onLeaveOut} />)}
      </ul>
      {tooMany > 0 && <p role="alert" className="mt-4 font-semibold text-warn">{room === 0 ? 'Your shelf is full. Remove a book to make room.' : `There is room for ${room} more on your shelf, so leave out ${tooMany}.`}</p>}
      {good.length > 0 && (
        <div className="mt-4">
          <CheckRow checked={mine} onChange={setMine}><b>{good.length > 1 ? 'These are my own copies.' : 'This is my own copy.'}</b> <span className="text-mute">Only you can see what is on your shelf.</span></CheckRow>
          <p role="alert" className="px-1.5 font-semibold text-warn empty:hidden">{tried && !mine && 'Say first that you own what you add.'}</p>
        </div>
      )}
    </Dialog>
  )
}
