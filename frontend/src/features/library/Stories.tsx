import { useRef, useState } from 'react'
import type { CampaignCard, LastPlayed } from '@/api/contract'
import { usePinCampaign } from '@/api/world'
import { Button, EmptyState, useNameOfGame, useToast } from '@/ui'
import { FindBar } from './FindBar'
import { find, lastPlayedOf, type Order } from './finding'
import { GoOn } from './GoOn'
import { RemoveStory } from './RemoveStory'
import { Shelf, useFocusOnPin } from './Shelf'
import type { StoryActions } from './StoryCard'
import type { Searching } from './useSearch'

const EASY_TO_OVERLOOK = 4

interface Props {
  stories: CampaignCard[]
  evenings: LastPlayed[]
  /** Whether the evenings arrived before the page was shown. Later than that, no card is put in front of the others. */
  inTime: boolean
  compact: boolean
  searching: Searching
}

export function Stories({ stories, evenings, inTime, compact, searching: { search, change, narrowed } }: Props) {
  const [removing, setRemoving] = useState<CampaignCard | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const nameOf = useNameOfGame()
  const actions: StoryActions = { onPin: usePinning(stories), onRemove: setRemoving }

  const orders: Order[] = evenings.length > 0 ? ['newest', 'played', 'name'] : ['newest', 'name']
  const order = orders.includes(search.order) ? search.order : 'newest'
  const found = find(stories, { ...search, order }, evenings)
  const latest = inTime && !narrowed ? lastPlayedOf(stories, evenings) : null
  const showAll = () => {
    change({ words: '', game: null })
    field.current?.focus()
  }

  return (
    <>
      {(stories.length > EASY_TO_OVERLOOK || narrowed) && (
        <>
          <FindBar field={field} stories={stories} search={{ ...search, order }} orders={orders} onChange={change} />
          <p role="status" className="sr-only">{narrowed && `${found.length} of ${stories.length} stories`}</p>
        </>
      )}
      <div className="grid gap-9">
        {latest && <GoOn {...latest} {...actions} />}
        <Shelf stories={found.filter((story) => story !== latest?.story)} evenings={inTime ? evenings : []} size={compact ? 'compact' : latest ? 'medium' : 'large'} {...actions} />
        {found.length === 0 && (
          <EmptyState title="No story like that" action={<Button look="go" onClick={showAll}>Show all stories</Button>}>
            {nothingFor(search.words, search.game && nameOf(search.game))}
          </EmptyState>
        )}
      </div>
      <RemoveStory campaign={removing} onClose={() => setRemoving(null)} />
    </>
  )
}

const nothingFor = (words: string, game: string | null) => {
  const kind = game ? `${game} stories` : 'stories'
  return words.trim() ? <p className="wrap-anywhere">None of your {kind} mentions “{words.trim()}” in its title or in what it is about.</p> : <p>There are no {kind} here yet.</p>
}

function usePinning(stories: CampaignCard[]) {
  const pin = usePinCampaign()
  const toast = useToast()
  const keepFocusOn = useFocusOnPin(stories)
  return ({ id, title, pinned }: CampaignCard) => {
    keepFocusOn(id)
    pin.mutate({ campaignId: id, pinned: !pinned }, {
      onSuccess: () => toast(pinned ? `${title || 'The story'} is no longer pinned` : `${title || 'The story'} is pinned`),
      onError: () => toast(pinned ? `${title || 'The story'} is still pinned: that didn't work` : `${title || 'The story'} couldn't be pinned. Try again in a moment.`),
    })
  }
}
