import * as Menu from '@radix-ui/react-dropdown-menu'
import type { AiProvider, AiSources } from '@/api/contract'
import { Button, classes, Icon } from '@/ui'
import { MENU, MENU_ITEM } from '@/ui/menu'

/** Paints at once with one key, and asks who should paint with more. */
export function PaintButton({ sources, label, disabled, onPaint }: {
  sources: AiSources
  label: string
  disabled: boolean
  onPaint: (provider?: AiProvider) => void
}) {
  const connected = sources.providers.filter(({ keyEnding }) => keyEnding)
  if (connected.length < 2) return <Button icon="brush" disabled={disabled} onClick={() => onPaint()}>{label}</Button>
  return (
    <Menu.Root modal={false}>
      <Menu.Trigger asChild disabled={disabled}>
        <Button icon="brush" className="group/paint">
          {label}
          <span className="-mr-1.5 transition-transform group-data-[state=open]/paint:rotate-180"><Icon name="down" size={16} /></span>
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="start" sideOffset={8} collisionPadding={12} loop className={classes(MENU, 'min-w-(--radix-dropdown-menu-trigger-width)')}>
          {connected.map(({ provider, name }) => (
            <Menu.Item key={provider} className={classes(MENU_ITEM, 'pr-5')} onSelect={() => onPaint(provider)}>Paint with {name}</Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
