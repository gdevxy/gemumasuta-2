import type { Battle, Combatant, DamageTrack } from '@/api/contract'
import { onPaper } from '@/test/twoKinds'
import { effectOf, type Harm, healed, hurtingGraded, inWords, isPointless, marksOn, struck } from './graded'

const skin: DamageTrack = { key: 'skin', label: 'Skin', levels: ['', '', '', '', ''], outAt: 5, badlyHurtAt: 5, grades: { lighter: 'Bruises', graver: 'Wounds', lighterHalved: true } }
const nerve: DamageTrack = { ...skin, key: 'nerve', label: 'Nerve', decides: false }

const gardener = (marked = 0, grave = 0, id = 'ivy'): Combatant => ({
  id, name: id, personId: id, side: 'FOES', x: 0, y: 0, hidden: false, initiative: null, attacks: [], out: false, condition: 'UNHURT', space: 1, marks: [], hadTheirTurn: false,
  profile: { tracks: [skin, nerve], initiative: null, numbers: [], space: 1, squad: false }, damage: { skin: marked }, grave: { skin: grave },
})
const fight = (...combatants: Combatant[]) => ({ combatants }) as Battle

const after = (harm: Harm, amount: number, marked = 0, grave = 0) => {
  const [one] = hurtingGraded('skin', [{ combatantId: 'ivy', amount }], harm)(fight(gardener(marked, grave))).combatants
  return [one?.damage.skin, one?.grave?.skin]
}

describe('a blow', () => {
  it('of the lighter kind is halved and rounded up', () => {
    expect(after('LIGHTER', 1)).toEqual([1, 0])
    expect(after('LIGHTER', 5)).toEqual([3, 0])
  })

  it('counts in full when it is of the graver kind, or spent', () => {
    expect(after('GRAVER', 3)).toEqual([3, 3])
    expect(after('SPENT', 1)).toEqual([1, 0])
    expect(after('SPENT', 4)).toEqual([4, 0])
  })

  it('marks what is empty first, and then turns lighter boxes into graver ones, whatever its kind is', () => {
    expect(after('LIGHTER', 6, 4)).toEqual([5, 2])
    expect(after('GRAVER', 3, 4, 1)).toEqual([5, 4])
    expect(after('SPENT', 1, 5, 4)).toEqual([5, 5])
  })

  it('loses what finds no box', () => {
    expect(after('LIGHTER', 999, 5, 3)).toEqual([5, 5])
    expect(after('GRAVER', 999)).toEqual([5, 5])
  })

  it('is not halved in a game that does not', () => {
    const [one] = hurtingGraded('skin', [{ combatantId: 'ivy', amount: 4 }], 'LIGHTER')(fight({
      ...gardener(), profile: { tracks: [{ ...skin, grades: { lighter: 'Bruises', graver: 'Wounds', lighterHalved: false } }], initiative: null, numbers: [], space: 1, squad: false },
    })).combatants
    expect(one?.damage.skin).toBe(4)
  })
})

it('heals only its own kind, and never by half', () => {
  expect(after('LIGHTER', -2, 4, 1)).toEqual([2, 1])
  expect(after('LIGHTER', -9, 4, 1)).toEqual([1, 1])
  expect(after('GRAVER', -1, 4, 2)).toEqual([3, 1])
  expect(after('GRAVER', -9, 4, 2)).toEqual([2, 0])
})

it('reads a fight that never heard of the graver kind', () => {
  expect(marksOn(skin, { ...gardener(2), grave: undefined })).toEqual({ boxes: 5, marked: 2, grave: 0 })
})

it('does the same as somebody with a pencil, for every small track, blow and kind', () => {
  for (const marked of [0, 1, 2, 3]) for (let grave = 0; grave <= marked; grave++) for (const points of [0, 1, 2, 3, 4, 7]) for (const graver of [true, false]) {
    const before = { boxes: 3, marked, grave }
    expect(struck(before, points, graver)).toEqual({ boxes: 3, ...onPaper(3, before, points, graver) })
    expect(healed(before, points, graver)).toEqual({ boxes: 3, ...onPaper(3, before, -points, graver) })
  }
})

describe('what is about to happen', () => {
  const says = (harm: Harm, amount: number, ...people: Combatant[]) =>
    inWords(effectOf('skin', people.map(({ id }) => ({ combatantId: id, amount })), harm, fight(...people)))

  it.each<[string, Harm, number, number, number]>([
    ['marks 3 boxes', 'LIGHTER', 5, 0, 0],
    ['marks 1 box', 'LIGHTER', 1, 0, 0],
    ['turns 2 boxes', 'LIGHTER', 3, 5, 1],
    ['marks 1 box and turns 2', 'LIGHTER', 5, 4, 0],
    ['marks 5 boxes, and they are out', 'GRAVER', 9, 0, 0],
    ['nothing left to mark', 'GRAVER', 2, 5, 5],
    ['empties 2 boxes', 'LIGHTER', -2, 3, 0],
    ['nothing to heal', 'GRAVER', -2, 3, 0],
    ['', 'LIGHTER', 0, 0, 0],
  ])('%s', (words, harm, amount, marked, grave) => {
    expect(says(harm, amount, gardener(marked, grave))).toBe(words)
  })

  it('is added up for several people', () => {
    expect(says('GRAVER', 2, gardener(0, 0, 'ivy'), gardener(5, 0, 'moss'))).toBe('marks 2 boxes and turns 2, on 2 people')
  })

  describe('to people with different numbers of boxes', () => {
    const moss = (marked = 0, grave = 0): Combatant => {
      const one = gardener(marked, grave, 'moss')
      return { ...one, profile: { tracks: [{ ...skin, levels: ['', '', '', '', '', '', '', ''], outAt: 8, badlyHurtAt: 8 }], initiative: null, numbers: [], space: 1, squad: false } }
    }

    it('counts the boxes everybody has', () => {
      expect(says('GRAVER', 8, gardener(), moss())).toBe('marks 13 boxes, on 2 people')
      expect(says('GRAVER', 8, moss(), gardener())).toBe('marks 13 boxes, on 2 people')
      expect(says('GRAVER', 3, gardener(5, 5), moss(5, 5))).toBe('marks 3 boxes, on 2 people')
    })

    it('says that somebody is out when their own boxes are full', () => {
      expect(says('GRAVER', 5, moss())).toBe('marks 5 boxes')
      expect(says('GRAVER', 8, moss())).toBe('marks 8 boxes, and they are out')
    })

    it('leaves out who has no such track', () => {
      expect(says('GRAVER', 2, gardener(), { ...gardener(0, 0, 'cat'), profile: null })).toBe('marks 2 boxes')
    })
  })

  it('is never nothing for a member of a squad, because the server may pass it on', () => {
    const member = gardener(5, 5)
    if (member.profile) member.profile.squad = true
    const effect = (amount: number) => effectOf('skin', amount === 0 ? [] : [{ combatantId: 'ivy', amount }], 'GRAVER', fight(member))
    expect(isPointless(effect(2))).toBe(false)
    expect(inWords(effect(2))).toBe('their own boxes are full')
    expect(isPointless(effect(0))).toBe(true)
    expect(isPointless(effectOf('skin', [{ combatantId: 'ivy', amount: 2 }], 'GRAVER', fight(gardener(5, 5))))).toBe(true)
  })

  it('never says that somebody is out because of a track that does not decide', () => {
    expect(inWords(effectOf('nerve', [{ combatantId: 'ivy', amount: 9 }], 'GRAVER', fight(gardener())))).toBe('marks 5 boxes')
  })
})
