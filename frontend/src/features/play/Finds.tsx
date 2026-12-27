import type { Find, Id } from '@/api/contract'
import { PageButton, Truth } from '@/features/books/Truth'
import { Button, classes, Icon, StoryText } from '@/ui'

interface Props { finds: Find[]; onTake?: (findIds: Id[]) => void }

/** What is there to be taken. Each thing goes into the evening's notes with one tap, and stays in the list to be read again. */
export const Finds = ({ finds, onTake }: Props) => {
  const left = finds.filter(({ kept }) => !kept).map(({ id }) => id)
  const take = (ids: Id[]) => { if (ids.length > 0) onTake?.(ids) }
  const allTaken = left.length === 0
  return (
    <section aria-label="What is there" className="mt-5 border-t border-line pt-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h4 className="font-display text-heading">What is there</h4>
        {finds.length > 1 && (
          <Button icon={allTaken ? 'check' : undefined} aria-disabled={allTaken || !onTake} onClick={() => take(left)} className={classes(allTaken && 'bg-transparent! px-0! text-known!', !allTaken && !onTake && 'opacity-55')}>
            {allTaken ? 'They have it all' : left.length < finds.length ? 'Take the rest' : 'Take everything'}
          </Button>
        )}
      </div>
      <ul>
        {finds.map((find) => (
          <li key={find.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 border-b border-line py-3 last:border-0 last:pb-0">
            <div className="min-w-0 leading-snug">
              <p className="text-lg">{find.amount && <span className="mr-2 inline-block rounded-[min(var(--round-panel),8px)] bg-soft px-2 font-bold tabular-nums"><StoryText>{find.amount}</StoryText></span>}<b><StoryText>{find.name}</StoryText></b></p>
              {find.about && <p className="mt-0.5"><StoryText>{find.about}</StoryText></p>}
              <p className="mt-1.5">{find.page ? <PageButton page={find.page} words={find.name} title={find.name} /> : <Truth kind="MADE_UP" />}</p>
            </div>
            <button type="button" aria-label={find.kept ? `Taken: ${find.name}` : `Take ${find.name}`} aria-disabled={find.kept || !onTake} onClick={() => { if (!find.kept) take([find.id]) }}
              className={classes('inline-flex min-h-[46px] min-w-24 items-center justify-center gap-1.5 rounded-control px-3.5 font-bold transition-colors',
                find.kept ? 'text-known' : 'bg-soft hover:bg-soft-strong', !find.kept && !onTake && 'opacity-55')}>
              {find.kept && <Icon name="check" size={20} />}{find.kept ? 'Taken' : 'Take'}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
