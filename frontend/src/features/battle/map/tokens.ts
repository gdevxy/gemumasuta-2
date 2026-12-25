import type { Battle, Condition, Id, TableView } from '@/api/contract'

export interface MapToken {
  id: Id; name: string; x: number; y: number
  player: boolean; portraitId: Id | null; condition: Condition; hidden: boolean
}

const CONDITION_WORDS: Record<Condition, string> = {
  UNHURT: 'unhurt', HURT: 'hurt', BADLY_HURT: 'badly hurt', OUT: 'out',
}

export const conditionWord = (condition: Condition) => CONDITION_WORDS[condition]

export const labelOf = ({ name, condition }: MapToken) =>
  condition === 'UNHURT' ? name : `${name}, ${conditionWord(condition)}`

/** Numbers and articles say nothing about who somebody is. */
export const initialsOf = (name: string) =>
  name.split(/[\s-]+/).filter((word) => /^\p{L}/u.test(word) && !/^(the|dr\.?)$/iu.test(word)).slice(0, 2).map((word) => word.charAt(0)).join('').toUpperCase()

export const tokensOfBattle = (battle: Battle, portraitOf: (personId: Id) => Id | null): MapToken[] =>
  battle.combatants.map(({ id, name, x, y, hidden, personId, condition }) => ({
    id, name, x, y, hidden, condition,
    player: personId === null,
    portraitId: personId === null ? null : portraitOf(personId),
  }))

export const tokensOfTable = (view: TableView): MapToken[] =>
  view.tokens.map((token) => ({ ...token, hidden: false }))
