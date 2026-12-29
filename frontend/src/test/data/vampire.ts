import type { CombatProfile, Game, GameKey } from '../../api/contract'
import visitorsBook from '../../../../src/main/resources/samples/visitors-book.json' with { type: 'json' }
import recorded from '../../../../src/test/resources/recorded-games/vampire-5e.json' with { type: 'json' }
import { storyOf } from './fantasy'

const { key, name, setting, checkedAgainstRulebook, sheet, turnOrder, words, battlefield } = recorded.system

/** What the backend answers, as it was recorded there. */
export const vampire = { key, name, setting, checkedAgainstRulebook, sheet, turnOrder, words, battlefield } as unknown as Game

export const vampireStory = storyOf(visitorsBook)

const NUMBERS = [
  ['Difficulty', 'difficulty'], ['Physical dice', 'physicalDice'], ['Social dice', 'socialDice'], ['Mental dice', 'mentalDice'],
  ['Unusually good at', 'unusualDice'], ['Armor', 'armor'], ['Blood potency', 'bloodPotency'], ['Disciplines', 'disciplines'],
] as const

export const vampireProfile = (_: GameKey, told: Record<string, string>): CombatProfile => {
  const textOf = (field: string) => (told[field] ?? '').replaceAll('\0', ' ').trim()
  const value = (field: string, usual: number) => (/^-?\d{1,3}$/.test(textOf(field)) ? Number(textOf(field)) : usual)
  const boxes = (track: string, label: string, asked: number, decides: boolean) => {
    const count = Math.max(1, asked)
    return {
      key: track, label, levels: Array.from({ length: count }, () => ''), outAt: count, badlyHurtAt: count,
      grades: { lighter: 'Superficial', graver: 'Aggravated', lighterHalved: true }, decides,
    }
  }
  return {
    tracks: [
      boxes('health', 'Health', value('health', 3 + value('stamina', 2)), true),
      boxes('willpower', 'Willpower', value('willpower', value('composure', 2) + value('resolve', 2)), false),
    ],
    initiative: null,
    numbers: [
      { label: 'Kind', value: textOf('kind') || 'Mortal' },
      ...NUMBERS.flatMap(([label, field]) => (textOf(field) ? [{ label, value: textOf(field) }] : [])),
    ],
    space: 1, squad: false,
  }
}
