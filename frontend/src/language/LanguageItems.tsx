import * as Menu from '@radix-ui/react-dropdown-menu'
import { useEffect, useRef } from 'react'
import type { Language } from '@/api/contract'
import { classes, Icon } from '@/ui'
import { MENU_ITEM } from '@/ui/menu'
import { Flag } from './Flag'
import { LANGUAGES } from './languages'

interface Props {
  label: string
  chosen: Language | null
  onChoose: (language: Language) => void
  /** Leaves the menu open after choosing. */
  staysOpen?: boolean
}

/** The seven languages inside a menu. It starts on the one that is chosen. */
export const LanguageItems = ({ label, chosen, onChoose, staysOpen = false }: Props) => {
  const group = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const items = group.current
    const start = items?.querySelector<HTMLElement>('[aria-checked=true]') ?? items?.querySelector<HTMLElement>('[role=menuitemradio]')
    start?.focus({ preventScroll: true })
  }, [])
  return (
    <Menu.RadioGroup ref={group} aria-label={label} value={chosen ?? ''}>
      {LANGUAGES.map(({ code, name }) => (
        <Menu.RadioItem key={code} value={code} className={classes(MENU_ITEM, 'group/language')}
          onSelect={(event) => { if (staysOpen) event.preventDefault(); onChoose(code) }}>
          <Flag of={code} />
          <span lang={code} className="flex-1">{name}</span>
          <Menu.ItemIndicator className="text-known"><Icon name="check" /></Menu.ItemIndicator>
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  )
}
