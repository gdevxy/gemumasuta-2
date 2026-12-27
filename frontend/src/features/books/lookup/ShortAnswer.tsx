import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { BookAnswer, PageRef } from '@/api/contract'
import { type BookQuestion, useBookAnswer } from '@/api/fromBooks'
import { hasStatus } from '@/api/client'
import { Button, classes, ErrorNote, Icon, StoryText } from '@/ui'
import type { Asked } from '../atHand'
import { PageButton } from '../Truth'
import { cleanCut } from './cut'

/** The room is taken when somebody asks. The answer then takes what it needs, up to the most that leaves the results in sight. */
const WHILE_THINKING = { share: 0.38, most: 300 }
const AT_MOST = { share: 0.52, most: 440 }
const BUTTON = 72
const roomOf = ({ share, most }: typeof AT_MOST) => Math.round(Math.min(window.innerHeight * share, most))

interface Props {
  asked: BookQuestion
  /** Nothing stands below it, so it may take all the room it needs. */
  alone: boolean
  /** Somebody is in the results below, which must not move under their hand. */
  held: boolean
  onOpen: (asked: Asked) => void
  onStop: () => void
}

const UNKNOWN = { needed: 0, shown: 0, isClean: false }

function sizesOf(body: HTMLElement): typeof UNKNOWN {
  const needed = body.offsetHeight
  const most = roomOf(AT_MOST)
  if (needed <= most) return { needed, shown: needed, isClean: true }
  const { top: start } = body.getBoundingClientRect()
  const parts = [...body.querySelectorAll('[data-part], li, tr')].map((part) => part.getBoundingClientRect()).map(({ top, bottom }) => ({ top: top - start, bottom: bottom - start }))
  const line = cleanCut(parts, most - BUTTON)
  return { needed, shown: line === null ? most : Math.ceil(line) + BUTTON, isClean: line !== null }
}

/** What the books say to a question, in a few words. */
export function ShortAnswer({ asked, alone, held, onOpen, onStop }: Props) {
  const { data, error, isFetching, refetch } = useBookAnswer(asked)
  const body = useRef<HTMLDivElement>(null)
  const [{ needed, shown, isClean }, setSizes] = useState(UNKNOWN)
  const [opened, setOpened] = useState(false)
  const [height, setHeight] = useState(() => roomOf(WHILE_THINKING))
  const isThere = needed > 0
  const whole = opened || alone
  const wanted = isThere ? (whole ? needed : shown) : roomOf(WHILE_THINKING)
  if (height !== wanted && (!held || opened)) setHeight(wanted)
  useLayoutEffect(() => {
    const element = body.current
    if (!element) return
    const observer = new ResizeObserver(() => flushSync(() => setSizes(sizesOf(element))))
    observer.observe(element)
    return () => {
      observer.disconnect()
      setSizes(UNKNOWN)
    }
  }, [isFetching])

  const open = ({ bookId, page }: PageRef) => onOpen({ bookId, page, words: asked.question, title: null })
  if (hasStatus(error, 404)) return null
  const cut = isThere && needed > height + 1 && !whole
  return (
    <section aria-label="Short answer" aria-busy={isFetching} style={{ height }} className="relative overflow-hidden bg-panel shadow-[inset_0_-1px_var(--line)] transition-[height] duration-400 ease-out">
      <p role="status" aria-live="polite" className="sr-only">{isFetching ? 'Reading your books' : data?.answer ? `Short answer: ${data.answer}` : ''}</p>
      {isFetching && <Thinking onStop={onStop} />}
      {!isFetching && (
        <div className={classes('overflow-hidden', cut ? 'h-[calc(100%-72px)]' : 'h-full', cut && !(height === shown && isClean) && 'mask-[linear-gradient(#000_calc(100%-44px),transparent)]')}>
          <div ref={body} tabIndex={-1} className="flow-root animate-[fade_.25s] outline-none" onFocus={({ target }) => { if (cut && target !== body.current && target.matches(':focus-visible')) setOpened(true) }}>
            {error && <ErrorNote error={error} title="No short answer this time" onRetry={hasStatus(error, 429) ? undefined : () => void refetch()} className="bg-transparent! px-5!" />}
            {!error && data && (data.answer ? <Told answer={data} onOpen={open} /> : <NotInYourBooks near={data.pages} onOpen={open} />)}
          </div>
        </div>
      )}
      {cut && (
        <div className="absolute inset-x-0 bottom-0 grid h-18 place-items-center">
          <Button icon="down" className="bg-ink! text-ground!" onClick={() => { setOpened(true); body.current?.focus({ preventScroll: true }) }}>All of the answer</Button>
        </div>
      )}
    </section>
  )
}

const Thinking = ({ onStop }: { onStop: () => void }) => (
  <div className="animate-[fade_.3s] px-5 pt-4">
    <div className="flex items-center gap-3">
      <span className="text-mute"><Icon name="companion" /></span>
      <p aria-hidden="true" className="flex-1 font-display text-heading">Reading your books</p>
      <Button look="quiet" className="px-1!" onClick={onStop}>Stop</Button>
    </div>
    <div aria-hidden="true" className="mt-4 grid animate-[mark-breathe_1.6s_ease-in-out_infinite_alternate] gap-3">
      {['w-11/12', 'w-3/5', 'mt-4 w-4/5', 'w-2/3', 'w-3/4'].map((width) => <span key={width} className={classes('h-4 rounded-[min(var(--round-panel),6px)] bg-soft-strong', width)} />)}
    </div>
  </div>
)

const NotInYourBooks = ({ near, onOpen }: { near: PageRef[]; onOpen: (page: PageRef) => void }) => (
  <div className="px-5 py-5">
    <p className="font-display text-heading">Your books don't say</p>
    <p className="mt-1.5 max-w-[52ch] text-pretty text-mute">{near.length > 0 ? 'Nothing in them answers this. These pages come closest.' : 'Nothing in them answers this, and no page comes close. Decide it yourself, and play on.'}</p>
    {near.length > 0 && <ul className="mt-4 grid justify-items-start gap-3.5">{near.map((page) => (
      <li key={`${page.bookId} ${page.page}`} className="flex flex-wrap items-center gap-x-3"><PageButton page={page} onOpen={() => onOpen(page)} /><span className="text-mute">{page.book}</span></li>
    ))}</ul>}
  </div>
)

function Told({ answer: { answer, steps, rolls, table, exceptions, pages }, onOpen }: { answer: BookAnswer; onOpen: (page: PageRef) => void }) {
  const pagesAt = (at: number[]) => at.flatMap((place) => pages[place] ?? []).map((page) => (
    <PageButton key={`${page.bookId} ${page.page}`} page={page} onOpen={() => onOpen(page)} />
  ))
  const mentioned = new Set([...steps, ...rolls, ...(table ? [table] : []), ...exceptions].flatMap((part) => part.pages))
  const [firstStep] = steps
  /** Steps that all stand on the same pages name them once, below the last one. */
  const stepsShare = firstStep !== undefined && steps.length > 1 && steps.every((step) => step.pages.join() === firstStep.pages.join()) ? firstStep.pages : null
  const books = [...new Set(pages.map(({ book }) => book))]

  return (
    <div className="@container px-5 pt-4 pb-3.5 wrap-anywhere">
      <p data-part className="text-[clamp(19px,1.55vw,22px)] leading-snug font-bold text-pretty"><StoryText>{answer}</StoryText></p>
      <Row className="mt-2 empty:hidden">{pagesAt(pages.map((_, place) => place).filter((place) => !mentioned.has(place)))}</Row>
      <div className="mt-4 grid gap-x-8 gap-y-5 @min-[620px]:grid-cols-2">
        {steps.length > 0 && <div>
          <ol aria-label="How it is done" className="grid content-start gap-2.5">
            {steps.map(({ text, pages: at }, index) => (
              <li key={index} className="grid grid-cols-[30px_minmax(0,1fr)] gap-x-3 leading-snug">
                <span aria-hidden="true" className="grid size-7.5 place-items-center rounded-[min(var(--round-panel),10px)] bg-accent font-display text-[20px] leading-none text-on-accent">{index + 1}</span>
                <span className="pt-0.5"><StoryText>{text}</StoryText> <span className="inline-flex gap-1.5 align-middle empty:hidden">{stepsShare ? null : pagesAt(at)}</span></span>
              </li>
            ))}
          </ol>
          {stepsShare && <Row className="mt-3 ml-10.5">{pagesAt(stepsShare)}</Row>}
        </div>}
        <div className="grid content-start gap-4 empty:hidden">
          {rolls.length > 0 && <ul aria-label="What is rolled" className="grid gap-2">{rolls.map((roll, index) => <Roll key={index} roll={roll}>{pagesAt(roll.pages)}</Roll>)}</ul>}
          {table && <SmallTable table={table}>{pagesAt(table.pages)}</SmallTable>}
        </div>
      </div>
      {exceptions.length > 0 && (
        <ul aria-label="Exceptions" className="mt-4 grid gap-2.5">
          {exceptions.map(({ text, pages: at }, index) => (
            <li key={index} className="grid grid-cols-[30px_minmax(0,1fr)] gap-x-3 leading-snug">
              <span className="grid justify-items-center pt-0.5 text-warn"><Icon name="alert" size={21} /></span>
              <span><b className="text-warn">But:</b> <StoryText>{text}</StoryText> <span className="inline-flex gap-1.5 align-middle empty:hidden">{pagesAt(at)}</span></span>
            </li>
          ))}
        </ul>
      )}
      <p className="flex items-start gap-2 pt-4 text-[15px] leading-snug text-mute">
        <Icon name="companion" size={17} /><span>A summary{books.length > 0 && ` of ${books.join(', ')}`}. When in doubt, the page decides.</span>
      </p>
    </div>
  )
}

const Row = ({ children, className }: { children: ReactNode; className?: string }) => <div data-part className={classes('flex flex-wrap items-center gap-x-1.5 gap-y-2', className)}>{children}</div>

const Roll = ({ roll: { who, roll, against }, children }: { roll: BookAnswer['rolls'][number]; children: ReactNode }) => (
  <li className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-[min(var(--round-panel),14px)] bg-soft px-3 py-2.5 leading-tight">
    <span className="mt-0.5 text-mute"><Icon name="dice" /></span>
    <span>
      <span className="block text-[15px] text-mute"><StoryText>{who}</StoryText> rolls</span>
      <span className="mt-0.5 flex flex-wrap items-baseline gap-x-2">
        <b className="font-display text-[23px]"><StoryText>{roll}</StoryText></b>
        {against && <><span className="text-[15px] text-mute">against</span><b className="font-display text-[23px]"><StoryText>{against}</StoryText></b></>}
      </span>
    </span>
    <Row className="empty:hidden">{children}</Row>
  </li>
)

const SmallTable = ({ table: { head, rows }, children }: { table: NonNullable<BookAnswer['table']>; children: ReactNode }) => (
  <div>
    <table className="w-full border-collapse text-left text-[16px] leading-tight">
      <thead><tr>{head.map((cell, index) => <th key={index} scope="col" className="border-b-2 border-line py-1.5 pr-3 align-bottom text-[15px] font-semibold text-mute last:pr-0"><StoryText>{cell}</StoryText></th>)}</tr></thead>
      <tbody>{rows.map((row, index) => (
        <tr key={index} className="border-b border-line last:border-0">{row.map((cell, place) => <td key={place} className="py-1.5 pr-3 align-top first:font-bold last:pr-0"><StoryText>{cell}</StoryText></td>)}</tr>
      ))}</tbody>
    </table>
    <Row className="mt-2 empty:hidden">{children}</Row>
  </div>
)
