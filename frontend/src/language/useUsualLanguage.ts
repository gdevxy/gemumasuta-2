import type { Language } from '@/api/contract'
import { useMe } from '@/api/identity'
import { proposedLanguage } from './languages'

/** The language new stories start in. Until the GM chooses one, it is the one their browser asks for. */
export const useUsualLanguage = (): Language => useMe().data?.language ?? proposedLanguage(navigator.languages)
