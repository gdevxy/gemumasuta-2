import { catchUp, forgetInThisBrowser, forgetInThisTab, makeRoomFor, watchOtherTabs } from './thisBrowser'

vi.mock('@/features/books/sending/onTheirWay', () => ({ forgetWhatWasOnItsWay: () => Promise.resolve() }))

const PLAN = 'gemumasuta-new-story'
const DRAFT = 'told-berth-nine'

const leaveThings = () => {
  localStorage.setItem(PLAN, 'a plan')
  sessionStorage.setItem(DRAFT, 'a draft')
}
const things = () => [localStorage.getItem(PLAN), sessionStorage.getItem(DRAFT)]

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

test('the same person finds everything again', () => {
  makeRoomFor('robin')
  leaveThings()
  makeRoomFor('robin')
  expect(things()).toEqual(['a plan', 'a draft'])
})

test('somebody else finds nothing', () => {
  makeRoomFor('robin')
  leaveThings()
  makeRoomFor('kim')
  expect(things()).toEqual([null, null])
})

test('what was kept before anybody noted whose it is stays', () => {
  leaveThings()
  makeRoomFor('robin')
  expect(things()).toEqual(['a plan', 'a draft'])
})

test('a backend that begins to say who it is changes nothing', () => {
  makeRoomFor('')
  leaveThings()
  makeRoomFor('robin')
  expect(things()).toEqual(['a plan', 'a draft'])
})

test('signing out leaves nothing', async () => {
  makeRoomFor('robin')
  leaveThings()
  await forgetInThisBrowser()
  expect(localStorage.length + sessionStorage.length).toBe(0)
})

test('a tab that slept while its owner signed out catches up', () => {
  makeRoomFor('robin')
  leaveThings()
  localStorage.clear()
  catchUp()
  expect(things()).toEqual([null, null])
})

test('a tab that belongs to the one who is here has nothing to catch up on', () => {
  makeRoomFor('robin')
  leaveThings()
  catchUp()
  expect(things()).toEqual(['a plan', 'a draft'])
})

test('a tab that follows leaves alone what the next person already has', () => {
  makeRoomFor('robin')
  sessionStorage.setItem(DRAFT, 'a draft')
  localStorage.setItem('belongs-to', 'kim')
  localStorage.setItem(PLAN, "Kim's plan")
  forgetInThisTab()
  expect(things()).toEqual(["Kim's plan", null])
})

describe('another tab', () => {
  const left = vi.fn()
  let stop = () => {}
  const tells = (key: string | null) => window.dispatchEvent(new StorageEvent('storage', { key }))

  beforeEach(() => {
    left.mockClear()
    makeRoomFor('robin')
    stop = watchOtherTabs(left)
  })
  afterEach(() => stop())

  test('is followed when everything was forgotten there, even if the same person is back already', () => {
    tells(null)
    expect(left).toHaveBeenCalledOnce()
  })

  test('is followed when somebody else came in there', () => {
    localStorage.setItem('belongs-to', 'kim')
    tells('belongs-to')
    expect(left).toHaveBeenCalledOnce()
  })

  test('is not followed when its backend only begins to say who it is', () => {
    makeRoomFor('')
    localStorage.setItem('belongs-to', 'robin')
    tells('belongs-to')
    expect(left).not.toHaveBeenCalled()
  })

  test('is not followed when only something else was kept', () => {
    tells(PLAN)
    tells('belongs-to')
    expect(left).not.toHaveBeenCalled()
  })
})
