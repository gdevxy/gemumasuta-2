import type { CombatProfile, Game, GameKey, Sample, SheetField } from '../../api/contract'

const number = (key: string, label: string): SheetField => ({ key, label, kind: 'NUMBER', options: [] })
const text = (key: string, label: string): SheetField => ({ key, label, kind: 'TEXT', options: [] })
const choice = (key: string, label: string, options: string[]): SheetField => ({ key, label, kind: 'CHOICE', options })

export const games: Game[] = [
  {
    key: 'shadowrun-6e',
    name: 'Shadowrun, Sixth World',
    setting: 'Seattle, 2080. Megacorporations, magic, and people who work at night.',
    checkedAgainstRulebook: false,
    sheet: [
      { label: 'Who they are', fields: [choice('metatype', 'Metatype', ['Human', 'Elf', 'Dwarf', 'Ork', 'Troll'])] },
      {
        label: 'Attributes',
        fields: [
          number('body', 'Body'),
          number('agility', 'Agility'),
          number('reaction', 'Reaction'),
          number('strength', 'Strength'),
          number('willpower', 'Willpower'),
          number('logic', 'Logic'),
          number('intuition', 'Intuition'),
          number('charisma', 'Charisma'),
        ],
      },
      { label: 'In a fight', fields: [number('armor', 'Armour'), number('initiativeDice', 'Initiative dice')] },
    ],
    turnOrder: 'INITIATIVE',
    words: { player: 'runner', players: 'runners', gameMaster: 'game master', mission: 'run' },
  },
  {
    key: 'paranoia-perfect',
    name: 'Paranoia, Perfect Edition',
    setting: 'Alpha Complex. A computer loves you, and would like to see your papers.',
    checkedAgainstRulebook: false,
    sheet: [
      {
        label: 'On file',
        fields: [
          choice('clearance', 'Clearance', ['Infrared', 'Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo', 'Violet', 'Ultraviolet']),
          text('society', 'Secret society'),
          text('power', 'Mutant power'),
        ],
      },
      {
        label: 'Stats',
        fields: [
          number('violence', 'Violence'),
          number('brains', 'Brains'),
          number('chutzpah', 'Chutzpah'),
          number('mechanics', 'Mechanics'),
          number('moxie', 'Moxie'),
        ],
      },
    ],
    turnOrder: 'CALLED',
    words: { player: 'Troubleshooter', players: 'Troubleshooters', gameMaster: 'Game Master', mission: 'mission' },
  },
]

export const samples: Sample[] = [
  { key: 'berth-nine', game: 'shadowrun-6e', title: 'Berth Nine', line: 'A truck of tuna leaves the docks at four. There is no tuna.' },
  { key: 'perfect-day', game: 'paranoia-perfect', title: 'A Perfect Day in QLT', line: '211 days of perfect happiness. Friend Computer would like to know how.' },
]

const steps = (count: number) => Array.from({ length: Math.max(1, count) }, () => '')

export function combatProfile(game: GameKey, sheet: Record<string, string>): CombatProfile {
  const value = (key: string, average: number) => Number(sheet[key] ?? average) || 0
  if (game === 'paranoia-perfect') {
    const levels = ['Fine', 'Hurt', 'Injured', 'Maimed', 'Dead']
    return {
      tracks: [{ key: 'wounds', label: 'Wounds', levels: levels.slice(1), outAt: 4 }],
      initiative: null,
      numbers: [
        { label: 'Violence dice', value: String(value('violence', 1)) },
        { label: 'Moxie', value: String(value('moxie', 5)) },
      ],
    }
  }
  const physical = 8 + Math.ceil(value('body', 3) / 2)
  const stun = 8 + Math.ceil(value('willpower', 3) / 2)
  return {
    tracks: [
      { key: 'physical', label: 'Physical', levels: steps(physical), outAt: physical },
      { key: 'stun', label: 'Stun', levels: steps(stun), outAt: stun },
    ],
    initiative: { base: value('reaction', 3) + value('intuition', 3), dice: value('initiativeDice', 1) },
    numbers: [
      { label: 'Defence rating', value: String(value('body', 3) + value('armor', 0)) },
      { label: 'Soak', value: String(value('body', 3)) },
      { label: 'Composure', value: String(value('willpower', 3) + value('charisma', 3)) },
    ],
  }
}
