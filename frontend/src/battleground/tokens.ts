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

/** The worst of what they carry counts, as long as it can put them out. With two kinds of damage every box is marked twice before that. */
export const strengthOf = ({ profile, damage, grave }: Combatant) =>
  Math.min(1, ...(profile?.tracks ?? []).filter(({ decides }) => decides !== false).map(({ key, outAt, grades }) => {
    const taken = grades ? ((damage[key] ?? 0) + (grave?.[key] ?? 0)) / 2 : damage[key] ?? 0
    return Math.max(0, 1 - taken / Math.max(1, outAt))
  }))

export const tokensOfBattle = (battle: Battle, portraitOf: (combatant: Combatant) => Id | null): MapToken[] =>
  battle.combatants.map((combatant) => {
    const { id, name, x, y, hidden, personId, side, condition, space, marks } = combatant
    return {
    id, name, x, y, hidden, condition, space, marks, strength: strengthOf(combatant),
    player: personId === null,
    ally: personId !== null && side === 'PLAYERS',
    portraitId: portraitOf(combatant),
    }
  })

export const tokensOfTable = (view: TableView): MapToken[] =>
  view.tokens.map((token) => ({ ...token, hidden: false }))
