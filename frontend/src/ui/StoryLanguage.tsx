import { createContext, type ReactNode, useContext } from 'react'
import type { Language } from '@/api/contract'

const StoryLanguageContext = createContext<Language | undefined>(undefined)

/** For the `lang` of whatever is written in a story. Undefined for stories that never had a language. */
export const useStoryLanguage = () => useContext(StoryLanguageContext)

export const StoryLanguage = ({ language, children }: { language: Language | null | undefined; children: ReactNode }) => (
  <StoryLanguageContext value={language ?? undefined}>{children}</StoryLanguageContext>
)

/** Words of the story among the app's own, so that they are pronounced and divided in their language. */
export const StoryText = ({ children, or = null }: { children: string; or?: string | null }) => {
  const language = useStoryLanguage()
  if (!children) return or
  return language ? <span lang={language}>{children}</span> : children
}
