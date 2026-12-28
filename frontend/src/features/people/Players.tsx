import * as Menu from '@radix-ui/react-dropdown-menu'
import { useState } from 'react'
import { explain } from '@/api/client'
import type { Campaign, Id } from '@/api/contract'
import { useRemovePlayerPortrait, useUploadPlayerPortrait } from '@/api/illustration'
import { classes, EditableText, Icon, IconButton, Portrait, SectionTitle, UploadPicture, useFocusAdded, useToast } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'
import { type PartyMember, useParty } from './useParty'

const TILE = 'relative grid min-h-[236px] content-center justify-items-center gap-3 rounded-panel px-3 py-5'
const MEDALLION = 'size-[132px] rounded-full'

/** Everybody at the table, round as they stand on the map. */
export function Players({ campaign, word }: { campaign: Campaign; word: string }) {
  const { members, add, save } = useParty(campaign)
  const [list, expectOne] = useFocusAdded<HTMLUListElement>(members.length)
  return (
    <section aria-label="Your players" className="mt-14">
      <SectionTitle icon="people">Your players</SectionTitle>
      <p className="mt-1 mb-4 max-w-[62ch] text-pretty text-mute">
        {save
          ? `Name the ${word} and give them a face. Both show on the map, in the turn order and on the players' screen.`
          : `The names of the ${word}, as they appear on the map and in the turn order.`}
      </p>
      <ul ref={list} className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {members.map((member, index) => (
          <li key={member.id} data-entry className={classes(TILE, 'bg-panel')}>
            <PlayerCard campaignId={campaign.id} player={member} number={index + 1} save={save} />
          </li>
        ))}
        {add && (
          <li className="grid">
            <button type="button" onClick={() => { expectOne(); add() }} className={classes(TILE, 'group/add border-2 border-dashed border-line bg-panel/60 transition-colors hover:border-current hover:bg-panel')}>
              <span className={classes(MEDALLION, 'grid place-items-center border-2 border-dashed border-line text-mute transition-colors group-hover/add:border-current group-hover/add:text-ink')}>
                <Icon name="add" size={40} />
              </span>
              <span className="font-display text-heading">Add a player</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  )
}

function PlayerCard({ campaignId, player, number, save }: { campaignId: Id; player: PartyMember; number: number; save?: () => Promise<void> }) {
  const { id, name, portraitId, rename, remove } = player
  const upload = useUploadPlayerPortrait(campaignId)
  const removePortrait = useRemovePlayerPortrait(campaignId)
  const toast = useToast()
  const [bringing, setBringing] = useState(false)
  const called = name || `player ${number}`

  const bring = async (picture: Blob) => {
    await save?.()
    await upload.mutateAsync({ playerId: id, picture })
  }
  const bare = () => removePortrait.mutate(id, { onError: (error) => toast(explain(error)) })

  return (
    <>
      <span className={classes(MEDALLION, 'relative block shadow-[0_0_0_4px_var(--player),0_10px_24px_-8px_rgb(0_0_0/.5)]')}>
        <Portrait person={{ name, portraitId }} className={classes('size-full rounded-full! transition-opacity', bringing && 'opacity-40')} />
        {save && (
          <UploadPicture over label={`${portraitId ? 'Another picture' : 'Add a picture'} for ${called}`} disabled={removePortrait.isPending} onPicture={bring} onBusy={setBringing} />
        )}
      </span>
      <EditableText singleLine label={`Name of player ${number}`} placeholder="Name" value={name} onChange={rename} className="w-full pt-1 text-center font-display text-heading [&>textarea]:text-center" />
      <Menu.Root modal={false}>
        <Menu.Trigger asChild>
          <IconButton icon="more" label={`More for ${called}`} className="absolute! top-1 right-1" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Content align="end" sideOffset={4} collisionPadding={12} loop className={classes(MENU, 'min-w-60')}>
            {portraitId && (
              <Menu.Item className={MENU_ITEM} disabled={bringing || removePortrait.isPending} onSelect={bare}>
                <span className="text-mute"><Icon name="picture" /></span>Take the picture away
              </Menu.Item>
            )}
            <Menu.Item className={classes(MENU_ITEM, 'text-warn')} disabled={bringing} onSelect={remove}>
              <Icon name="remove" />Remove {called}
            </Menu.Item>
          </Menu.Content>
        </Menu.Portal>
      </Menu.Root>
    </>
  )
}
