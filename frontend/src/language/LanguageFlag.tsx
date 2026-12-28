import type { Language } from '@/api/contract'
import { classes } from '@/ui'
import { Flag } from './Flag'
import { nameOf } from './languages'

/** The language of a story at the corner of its card. The name comes out when the card is looked at. Nothing for stories from before they had one. */
export const LanguageFlag = ({ language, className }: { language: Language | null | undefined; className?: string }) =>
  language ? (
    <span className={classes('relative inline-flex shrink-0', className)}>
      <span lang={language} className="absolute right-0 bottom-full z-2 mb-2 translate-y-1 rounded-control bg-ink px-2.5 py-1 text-[15px] leading-tight font-semibold whitespace-nowrap text-ground opacity-0 transition duration-200 group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100 group-hover/card:translate-y-0 group-hover/card:opacity-100">
        {nameOf(language)}
      </span>
      <Flag of={language} className="h-6! w-9! rounded-[4px]! shadow-[0_1px_5px_rgb(0_0_0/.45)]" />
    </span>
  ) : null
