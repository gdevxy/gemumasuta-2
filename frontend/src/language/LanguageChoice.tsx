import type { Language } from '@/api/contract'
import { classes, Icon } from '@/ui'
import { Flag } from './Flag'
import { LANGUAGES } from './languages'

/** All seven side by side, for the language new stories start in. */
export const LanguageChoice = ({ chosen, onChoose }: { chosen: Language; onChoose: (language: Language) => void }) => (
  <fieldset>
    <legend className="sr-only">I play in</legend>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(172px,1fr))]">
      {LANGUAGES.map(({ code, name }) => (
        <label key={code} className={classes(
          'relative flex min-h-15 cursor-pointer items-center gap-3 rounded-panel bg-panel px-3.5 inset-ring transition-[background-color,box-shadow] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-(--focus)',
          code === chosen ? 'font-bold inset-ring-3 inset-ring-ink' : 'font-semibold inset-ring-line hover:bg-soft-strong',
        )}>
          <input type="radio" name="language" className="sr-only" checked={code === chosen} onChange={() => onChoose(code)} />
          <Flag of={code} className="h-6! w-9!" />
          <span lang={code} className="min-w-0 flex-1">{name}</span>
          {code === chosen && <span className="text-known max-[380px]:hidden"><Icon name="check" size={20} /></span>}
        </label>
      ))}
    </div>
  </fieldset>
)
