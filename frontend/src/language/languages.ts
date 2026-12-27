import type { Language } from '@/api/contract'

/** Each is named in itself, which is how somebody who speaks it looks for it. */
export const LANGUAGES: readonly { code: Language; name: string }[] = [
  { code: 'en', name: 'English' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'nl', name: 'Nederlands' },
]

const NAMES = Object.fromEntries(LANGUAGES.map(({ code, name }) => [code, name])) as Record<Language, string>

export const nameOf = (language: Language) => NAMES[language]

/** The first of the seven that a browser asks for, such as `pt-BR`, or English. */
export const proposedLanguage = (asked: readonly string[]): Language => {
  const codes = asked.map((tag) => tag.toLowerCase().split('-')[0])
  return codes.flatMap((asks) => LANGUAGES.filter(({ code }) => code === asks))[0]?.code ?? 'en'
}
