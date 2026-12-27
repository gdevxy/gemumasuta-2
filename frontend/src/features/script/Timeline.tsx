import type { Hour } from '@/api/contract'
import { Button, EditableText, IconButton, SectionTitle, useFocusAdded, useToast } from '@/ui'
import { removeAt, replaceAt } from '@/ui/lists'

/** What happens at which time if the players do nothing. */
export function Timeline({ hours, onChange }: { hours: Hour[]; onChange: (hours: Hour[]) => void }) {
  const toast = useToast()
  const [list, expectOne] = useFocusAdded<HTMLOListElement>(hours.length)
  const add = () => {
    expectOne()
    onChange([...hours, { at: '', what: '' }])
  }
  const remove = (index: number) => {
    onChange(removeAt(hours, index))
    toast('Moment removed', { undo: () => onChange(hours) })
  }
  return (
    <div>
      <SectionTitle icon="clock">If they do nothing</SectionTitle>
      {hours.length === 0 && <p className="mt-2 text-mute">What happens, and when, if nobody steps in?</p>}
      <ol ref={list} className="mt-3 rounded-panel bg-panel empty:hidden">
        {hours.map((hour, index) => (
          <li key={index} data-entry className="grid grid-cols-[minmax(0,1fr)_44px] items-start gap-x-3 border-b border-line py-1.5 pr-1.5 pl-4.5 last:border-0 sm:grid-cols-[124px_minmax(0,1fr)_44px]">
            <EditableText
              singleLine
              label="When"
              placeholder="00:00"
              value={hour.at}
              onChange={(at) => onChange(replaceAt(hours, index, { ...hour, at }))}
              className="mt-1.5 font-display text-[24px]"
            />
            <EditableText
              label="What happens then"
              value={hour.what}
              onChange={(what) => onChange(replaceAt(hours, index, { ...hour, what }))}
              className="mt-2 max-sm:col-start-1 max-sm:mb-2"
            />
            <IconButton icon="remove" className="max-sm:col-start-2 max-sm:row-start-1" label={`Remove ${hour.at} ${hour.what}`} onClick={() => remove(index)} />
          </li>
        ))}
      </ol>
      <Button icon="add" className="mt-3" onClick={add}>
        Add a moment
      </Button>
    </div>
  )
}
