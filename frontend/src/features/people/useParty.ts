import type { Campaign, Id } from '@/api/contract'
import { useCampaignEditor, useRemoval } from '@/editing'
import { useToast } from '@/ui'
import { removeAt, replaceAt } from '@/ui/lists'

const MOST_PLAYERS = 20

export interface PartyMember {
  id: Id
  name: string
  portraitId: Id | null
  rename: (name: string) => void
  remove: () => void
}

interface Party {
  members: PartyMember[]
  /** Missing when the story has as many players as it can. */
  add?: () => void
  /** Saves the words, so that the server knows whoever gets a picture next. Missing where players cannot have one. */
  save?: () => Promise<void>
}

/** The players of a story. A backend from before they had portraits knows them by their place in a list of names. */
export function useParty(campaign: Campaign): Party {
  const { value, change, flush } = useCampaignEditor(campaign)
  const { remove, isRemoved } = useRemoval()
  const toast = useToast()
  const { party, players } = value

  if (!party) {
    const drop = (index: number) => {
      change({ players: removeAt(players, index) })
      toast('Player removed', { undo: () => change({ players }) })
    }
    return {
      members: players.map((name, index) => ({
        id: `place-${index}`, name, portraitId: null,
        rename: (text) => change({ players: replaceAt(players, index, text) }),
        remove: () => drop(index),
      })),
      add: players.length < MOST_PLAYERS ? () => change({ players: [...players, ''] }) : undefined,
    }
  }

  const portraits = new Map(campaign.party?.map(({ id, portraitId }) => [id, portraitId]))
  const leave = async (gone: Id) => {
    change((now) => ({ party: now.party?.filter(({ id }) => id !== gone) }))
    await flush()
  }
  return {
    members: party.filter(({ id }) => !isRemoved(id)).map(({ id, name }) => ({
      id, name, portraitId: portraits.get(id) ?? null,
      rename: (text) => change((now) => ({ party: now.party?.map((player) => (player.id === id ? { ...player, name: text } : player)) })),
      remove: () => remove({ id, message: `${name || 'Player'} removed`, commit: () => leave(id) }),
    })),
    add: party.length < MOST_PLAYERS ? () => change((now) => ({ party: [...(now.party ?? []), { id: crypto.randomUUID(), name: '' }] })) : undefined,
    save: flush,
  }
}
