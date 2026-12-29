import type { ReactNode, Ref } from 'react'
import type { CampaignCard, GameKey } from '@/api/contract'
import { faceOf } from '@/faces'
import { classes, GameEmblem, Icon, Select, TextField } from '@/ui'
import { gamesIn, type Order, ORDERS, type Search } from './finding'

interface Props {
  stories: CampaignCard[]
  search: Search
  orders: Order[]
  onChange: (patch: Partial<Search>) => void
  field: Ref<HTMLInputElement>
}

export function FindBar({ stories, search, orders, onChange, field }: Props) {
  const games = gamesIn(stories)
  return (
    <search className="mb-6 flex flex-wrap items-center gap-2.5">
      <div className="relative min-w-0 flex-1 basis-40 xl:basis-48">
        <TextField ref={field} type="search" label="Find a story" hideLabel placeholder="Find a story" enterKeyHint="search" autoComplete="off"
          value={search.words} onChange={(words) => onChange({ words })} className="[&_input]:h-12 [&_input]:py-0 [&_input]:pl-12" />
        <span className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-mute"><Icon name="look" size={20} /></span>
      </div>
      {(games.length > 1 || search.game) && (
        <fieldset className="min-w-0 max-xl:order-1 max-xl:w-full">
          <legend className="sr-only">Game</legend>
          <div className="flex gap-1.5">
            <Chip chosen={search.game === null} onChoose={() => onChange({ game: null })} name="All" count={stories.length} />
            {games.map(({ game, count }) => <GameChip key={game} game={game} count={count} chosen={search.game === game} onChoose={() => onChange({ game })} />)}
          </div>
        </fieldset>
      )}
      <div className="w-44 max-sm:w-38">
        <Select aria-label="Order" value={search.order} onChange={({ target }) => onChange({ order: target.value as Order })} className="min-h-12 border border-line bg-field pl-4 font-semibold max-sm:pl-3">
          {orders.map((order) => <option key={order} value={order}>{ORDERS[order]}</option>)}
        </Select>
      </div>
    </search>
  )
}

const GameChip = ({ game, ...rest }: Omit<ChipProps, 'name' | 'mark'> & { game: GameKey }) =>
  <Chip {...rest} name={faceOf(game).name} mark={<GameEmblem game={game} className="size-8" />} />

interface ChipProps { name: string; count: number; mark?: ReactNode; chosen: boolean; onChoose: () => void }

const Chip = ({ name, count, mark, chosen, onChoose }: ChipProps) => (
  <label title={mark ? name : undefined} className={classes(
    'relative flex min-h-12 cursor-pointer items-center justify-center gap-2 px-3 font-semibold whitespace-nowrap transition-colors max-lg:flex-1 max-sm:gap-1.5 max-sm:px-1',
    'has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-(--focus)',
    chosen ? 'bg-ink text-ground' : 'bg-field inset-ring inset-ring-line hover:bg-soft-strong',
  )}>
    <input type="radio" name="game-of-story" className="sr-only" checked={chosen} onChange={onChoose} />
    {mark}
    <span className={classes(mark !== undefined && 'max-lg:sr-only')}>{name}</span>
    <span className={chosen ? 'opacity-75' : 'text-mute'}>{count}</span>
  </label>
)
