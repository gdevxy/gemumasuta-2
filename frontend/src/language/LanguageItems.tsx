import * as Menu from '@radix-ui/react-dropdown-menu'
import { useEffect, useRef } from 'react'
import type { Language } from '@/api/contract'
import { Icon } from '@/ui'
import { MENU_ITEM } from '@/ui/menu'
import { Flag } from './Flag'
import { LANGUAGES } from './languages'

interface Props {
  label: string
  chosen: Language | null
  onChoose: (language: Language) => void
}

/** The seven languages inside a menu. It starts on the one that is chosen. */
export const LanguageItems = ({ label, chosen, onChoose }: Props) => {
  const group = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const items = group.current
    const start = items?.querySelector<HTMLElement>('[aria-checked=true]') ?? items?.querySelector<HTMLElement>('[role=menuitemradio]')
    start?.focus({ preventScroll: true })
  }, [])
  return (
    <Menu.RadioGroup ref={group} aria-label={label} value={chosen ?? ''}>
      {LANGUAGES.map(({ code, name }) => (
        <Menu.RadioItem key={code} value={code} className={MENU_ITEM} onSelect={() => onChoose(code)}>
          <Flag of={code} />
          <span lang={code} className="flex-1">{name}</span>
          <Menu.ItemIndicator className="text-known"><Icon name="check" /></Menu.ItemIndicator>
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  )
}
