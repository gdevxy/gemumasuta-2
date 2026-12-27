import type { Id } from '@/api/contract'
import { classes, Icon, SectionTitle, StoryText } from '@/ui'
import type { Learnable } from './evening'

export const Learned = ({ items, onSet }: { items: Learnable[]; onSet: (secretId: Id, learned: boolean) => void }) => items.length === 0 ? null : (
  <section aria-label="What they've learned">
    <SectionTitle icon="lock" className="near-title">What they've learned</SectionTitle>
    <ul className="rounded-panel bg-panel px-3 py-1">
      {items.map(({ secret, here, learned, lastChance }) => (
        <li key={secret.id} className="border-b border-line last:border-0">
          <button type="button" aria-pressed={learned} onClick={() => onSet(secret.id, !learned)}
            className={classes('grid min-h-11 w-full grid-cols-[24px_minmax(0,1fr)] gap-3 px-1 py-2.5 text-left leading-snug', learned ? 'text-known' : !here && 'text-mute')}>
            <span aria-hidden="true" className={classes('mt-px grid size-[22px] place-items-center rounded-[min(var(--round-panel),6px)] border-2',
              learned ? 'border-known bg-known text-ground' : 'border-mute')}>
              {learned && <Icon name="check" size={16} />}
            </span>
            <span>
              <StoryText>{secret.text}</StoryText>
              {here && !learned && <b className={classes('mt-0.5 flex items-center gap-1.5 text-[15px]', lastChance ? 'text-warn' : 'text-known')}>
                {lastChance && <Icon name="alert" size={17} />}{lastChance ? 'Only comes out here' : 'Can come out here'}
              </b>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  </section>
)
