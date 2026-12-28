import { describe, expect, it } from 'vitest'
import type { Track } from '@/api/contract'
import { offerFor, suiting } from './offers'

const track = (id: string, during: Track['during'] = 'SCENE', link: string | null = 'https://youtu.be/dQw4w9WgXcQ'): Track => ({ id, title: id, by: '', why: '', link, during })
const rain = track('rain')
const drums = track('drums', 'FIGHT')
const any = track('any')
const anyFight = track('any fight', 'FIGHT')
const everything = { scene: [rain, drums], story: [any, anyFight] }

describe('coming somewhere', () => {
  it('offers the music of the place, whether something plays or not', () => {
    expect(offerFor({ during: 'SCENE', ...everything }, null)).toEqual({ track: rain, reason: 'This place has its own music' })
    expect(offerFor({ during: 'SCENE', ...everything }, any)?.track).toBe(rain)
  })

  it('offers nothing when it plays already, or when the place has none', () => {
    expect(offerFor({ during: 'SCENE', ...everything }, rain)).toBeNull()
    expect(offerFor({ during: 'SCENE', scene: [], story: [any] }, null)).toBeNull()
    expect(offerFor({ during: 'SCENE', scene: [], story: [any] }, rain)).toBeNull()
    expect(offerFor({ during: 'SCENE', scene: [drums], story: [] }, null)).toBeNull()
  })

  it('offers only what can be played here', () => {
    expect(offerFor({ during: 'SCENE', scene: [track('named', 'SCENE', null), track('elsewhere', 'SCENE', 'https://example.org/rain')], story: [] }, null)).toBeNull()
  })
})

describe('a fight', () => {
  it('offers its own music, or that of the story', () => {
    expect(offerFor({ during: 'FIGHT', ...everything }, rain)).toEqual({ track: drums, reason: 'This fight has its own music' })
    expect(offerFor({ during: 'FIGHT', scene: [rain], story: [any, anyFight] }, rain)).toEqual({ track: anyFight, reason: 'There is music for a fight' })
    expect(offerFor({ during: 'FIGHT', scene: [], story: [anyFight] }, drums)).toBeNull()
  })

  it('gives way to something calmer when it is over', () => {
    expect(offerFor({ during: 'SCENE', scene: [], story: [any] }, drums)).toEqual({ track: any, reason: 'The fight is over' })
  })
})

it('puts what suits the moment first', () => {
  expect(suiting({ during: 'FIGHT', ...everything })).toEqual([drums, anyFight, rain, any])
  expect(suiting({ during: 'SCENE', ...everything })).toEqual([rain, any, drums, anyFight])
})
