import type { Battle, Combatant, Condition, Id, TableView } from '@/api/contract'

export interface MapToken {
  id: Id; name: string; x: number; y: number
  /** Squares they are wide and high, and what is wrong with them besides damage. */
  space?: number; marks?: string[]
  /** The part of them that is left, from 0 to 1. Never known to the players. */
  strength?: number
  player: boolean
  /** Fights alongside the players without being one. */
  ally?: boolean
  portraitId: Id | null; condition: Condition; hidden: boolean
}

const CONDITION_WORDS: Record<Condition, string> = {
  UNHURT: 'unhurt', HURT: 'hurt', BADLY_HURT: 'badly hurt', OUT: 'out',
}

/** `badlyHurt` is what the game calls it. */
export const conditionWord = (condition: Condition, badlyHurt = CONDITION_WORDS.BADLY_HURT) => (condition === 'BADLY_HURT' ? badlyHurt : CONDITION_WORDS[condition])

export const labelOf = ({ name, condition, marks = [] }: MapToken, badlyHurt?: string) =>
  [name, condition !== 'UNHURT' && conditionWord(condition, badlyHurt), ...(condition === 'OUT' ? [] : marks.map((mark) => mark.toLowerCase()))].filter(Boolean).join(', ')

/** The worst of what they carry counts. */
export const strengthOf = ({ profile, damage }: Combatant) =>
  Math.min(1, ...(profile?.tracks ?? []).map(({ key, outAt }) => Math.max(0, 1 - (damage[key] ?? 0) / Math.max(1, outAt))))

export const tokensOfBattle = (battle: Battle, portraitOf: (personId: Id) => Id | null): MapToken[] =>
  battle.combatants.map((combatant) => {
    const { id, name, x, y, hidden, personId, side, condition, space, marks } = combatant
    return {
    id, name, x, y, hidden, condition, space, marks, strength: strengthOf(combatant),
    player: personId === null,
    ally: personId !== null && side === 'PLAYERS',
    portraitId: personId === null ? null : portraitOf(personId),
    }
  })

export const tokensOfTable = (view: TableView): MapToken[] =>
  view.tokens.map((token) => ({ ...token, hidden: false }))
