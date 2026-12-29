import type { Combatant, DamageTrack } from '@/api/contract'
import { strengthOf } from './tokens'

const track = (more: Partial<DamageTrack> = {}): DamageTrack => ({ key: 'skin', label: 'Skin', levels: ['', '', '', ''], outAt: 4, badlyHurtAt: 4, ...more })
const strength = (tracks: DamageTrack[], damage: number, grave = 0) =>
  strengthOf({ profile: { tracks }, damage: { skin: damage, nerve: 4 }, grave: { skin: grave } } as unknown as Combatant)

it('shows how much of somebody is left', () => {
  expect(strength([track()], 1)).toBe(0.75)
  expect(strength([track(), track({ key: 'nerve' })], 1)).toBe(0)
})

it('is not exhausted by a track that puts nobody out', () => {
  expect(strength([track(), track({ key: 'nerve', decides: false })], 1)).toBe(0.75)
})

it('needs every box to be of the graver kind before nothing is left', () => {
  const grades = { lighter: 'Bruises', graver: 'Wounds', lighterHalved: true }
  expect(strength([track({ grades })], 4)).toBe(0.5)
  expect(strength([track({ grades })], 4, 4)).toBe(0)
})
