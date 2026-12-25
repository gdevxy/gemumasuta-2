import type { Hour } from '@/api/contract'
import { Button, EditableText, IconButton, useToast } from '@/ui'
import { removeAt, replaceAt } from '@/ui/lists'

/** What happens at which time if the players do nothing. */
export function Timeline({ hours, onChange }: { hours: Hour[]; onChange: (hours: Hour[]) => void }) {
  const toast = useToast()
  const remove = (index: number) => {
    onChange(removeAt(hours, index))
    toast('Moment removed', { undo: () => onChange(hours) })
  }
  return (
    <div>
      <h2 className="font-display text-title">If they do nothing</h2>
      {hours.length === 0 && <p className="mt-2 text-mute">What happens, and when, if nobody steps in?</p>}
      <ol className="mt-3 rounded-panel bg-panel empty:hidden">
        {hours.map((hour, index) => (
          <li key={index} className="grid grid-cols-[84px_minmax(0,1fr)_44px] items-start gap-x-3 border-b border-line py-1.5 pr-1.5 pl-4.5 last:border-0">
            <EditableText
              singleLine
              label="When"
              placeholder="00:00"
              value={hour.at}
              onChange={(at) => onChange(replaceAt(hours, index, { ...hour, at }))}
              className="mt-1.5 font-display text-heading"
            />
            <EditableText
              label="What happens then"
              value={hour.what}
              onChange={(what) => onChange(replaceAt(hours, index, { ...hour, what }))}
              className="mt-2"
            />
            <IconButton icon="remove" label={`Remove ${hour.at} ${hour.what}`} onClick={() => remove(index)} />
          </li>
        ))}
      </ol>
      <Button icon="add" className="mt-3" onClick={() => onChange([...hours, { at: '', what: '' }])}>
        Add a moment
      </Button>
    </div>
  )
}
