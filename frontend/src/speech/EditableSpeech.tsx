import type { ComponentProps } from 'react'
import type { Person } from '@/api/contract'
import { EditableText } from '@/ui'
import { inkOf, isUnnamed, type Passage, saidBy } from './passages'

interface Props extends Omit<ComponentProps<typeof EditableText>, 'ink'> {
  passage: Passage | undefined
  voice: string | undefined
  /** Who can be named as the speaker with one tap. */
  here: Person[]
}

/** A paragraph that shows, while it is written, who says it and what is only to be done. */
export const EditableSpeech = ({ passage, voice, here, value, onChange, ...rest }: Props) => {
  const colours = { name: voice, spoken: voice, direction: 'var(--known)', told: undefined }
  const unnamed = passage !== undefined && isUnnamed(value, passage)
  return (
    <div>
      {unnamed && passage.speaker && (
        <p className="text-[16px] leading-snug text-mute"><b style={{ color: voice }}>{passage.speaker.name}</b> goes on</p>
      )}
      {unnamed && !passage.speaker && here.length > 0 && (
        <div role="group" aria-label="Who says this?" className="mb-1 flex flex-wrap items-center gap-1.5 text-[16px] leading-snug">
          <span className="mr-1 text-mute">Who says this?</span>
          {here.map(({ id, name }) => (
            <button key={id} type="button" onClick={() => onChange(saidBy(name, value))} className="min-h-11 rounded-control bg-soft px-3.5 font-bold hover:bg-soft-strong">{name}</button>
          ))}
        </div>
      )}
      <EditableText {...rest} value={value} onChange={onChange} ink={passage && inkOf(value, passage).map(({ text, kind }) => ({ text, colour: colours[kind] }))} />
    </div>
  )
}
