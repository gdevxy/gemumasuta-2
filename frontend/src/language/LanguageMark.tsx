import type { Language } from '@/api/contract'
import { classes } from '@/ui'
import { Flag } from './Flag'
import { nameOf } from './languages'
import { useUsualLanguage } from './useUsualLanguage'

/** Tells a story apart that is not in the GM's usual language. */
export const LanguageMark = ({ language, className }: { language: Language | null | undefined; className?: string }) => {
  const usual = useUsualLanguage()
  if (!language || language === usual) return null
  return <span className={classes('inline-flex items-center gap-2', className)}><Flag of={language} /><span lang={language}>{nameOf(language)}</span></span>
}
