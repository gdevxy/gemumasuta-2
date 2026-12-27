import * as Menu from '@radix-ui/react-dropdown-menu'
import type { Language } from '@/api/contract'
import { classes, Icon } from '@/ui'
import { MENU } from '@/ui/menu'
import { Flag } from './Flag'
import { LanguageItems } from './LanguageItems'
import { nameOf } from './languages'

interface Props {
  /** null for stories that never had one. */
  language: Language | null
  onChange: (language: Language) => void
  disabled?: boolean
  className?: string
}

/** The language of one story, and the others behind it. */
export const LanguagePicker = ({ language, onChange, disabled, className }: Props) => (
  <Menu.Root modal={false}>
    <Menu.Trigger disabled={disabled} aria-label={language ? `Language of the story: ${nameOf(language)}` : 'Choose a language for the story'}
      className={classes('group/picker inline-flex min-h-11 items-center gap-2.5 rounded-control px-3.5 font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55', className ?? 'bg-soft enabled:hover:bg-soft-strong')}>
      {language ? <><Flag of={language} /><span lang={language}>{nameOf(language)}</span></> : 'Choose a language'}
      <span className="-mr-0.5 text-mute transition-transform group-data-[state=open]/picker:rotate-180"><Icon name="down" size={16} /></span>
    </Menu.Trigger>
    <Menu.Portal>
      <Menu.Content align="start" sideOffset={6} collisionPadding={12} loop className={classes(MENU, 'w-56')}>
        <LanguageItems label="Language of the story" chosen={language} onChoose={onChange} />
      </Menu.Content>
    </Menu.Portal>
  </Menu.Root>
)
