import { ApiError } from '@/api/client'
import { Saver } from './Saver'

interface Note { title: string; text: string; version: number }

function setup() {
  let stored: Note = { title: 'Door', text: 'It opens.', version: 1 }
  const sent: Note[] = []
  const answers: (() => Promise<void> | undefined)[] = []
  const save = async (note: Note) => {
    sent.push(note)
    await answers.shift()?.()
    if (note.version !== stored.version) throw new ApiError(409, 'stale')
    stored = { ...note, version: note.version + 1 }
    return stored
  }
  const saver = new Saver(stored, { name: 'Note', save, load: () => Promise.resolve(stored) })
  return {
    saver,
    sent,
    answers,
    stored: () => stored,
    editElsewhere: (patch: Partial<Note>) => {
      stored = { ...stored, ...patch, version: stored.version + 1 }
    },
  }
}

const gate = () => {
  let open: () => void = () => undefined
  const wait = new Promise<void>((resolve) => { open = resolve })
  return { wait: () => wait, open }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('waits for a pause in typing and then saves once', async () => {
  const { saver, sent } = setup()
  saver.change({ text: 'It o' })
  saver.change({ text: 'It opens slowly.' })
  expect(saver.getState().status).toBe('waiting')
  await vi.advanceTimersByTimeAsync(1000)
  expect(sent).toHaveLength(1)
  expect(saver.getState()).toMatchObject({ status: 'saved', value: { text: 'It opens slowly.', version: 2 } })
})

test('saves one at a time, in order, and keeps what was typed meanwhile', async () => {
  const { saver, sent, answers, stored } = setup()
  const first = gate()
  answers.push(first.wait)
  saver.change({ text: 'one' })
  await vi.advanceTimersByTimeAsync(1000)
  saver.change({ text: 'two' })
  await vi.advanceTimersByTimeAsync(5000)
  expect(sent).toHaveLength(1)
  first.open()
  await vi.advanceTimersByTimeAsync(1000)
  expect(sent.map(({ text, version }) => [text, version])).toEqual([['one', 1], ['two', 2]])
  expect(stored().text).toBe('two')
  expect(saver.getState().status).toBe('saved')
})

test('flush saves at once and drains what was typed during the request', async () => {
  const { saver, answers, stored } = setup()
  const first = gate()
  answers.push(first.wait)
  saver.change({ text: 'one' })
  const flushed = saver.flush()
  await vi.advanceTimersByTimeAsync(0)
  saver.change({ text: 'two' })
  first.open()
  await flushed
  expect(stored().text).toBe('two')
})

test('merges quietly when somebody else changed another part', async () => {
  const { saver, editElsewhere, stored } = setup()
  editElsewhere({ title: 'Gate' })
  saver.change({ text: 'It creaks.' })
  await vi.advanceTimersByTimeAsync(2000)
  expect(stored()).toMatchObject({ title: 'Gate', text: 'It creaks.' })
  expect(saver.getState()).toMatchObject({ status: 'saved', value: { title: 'Gate', text: 'It creaks.' } })
})

describe('when the same part was changed elsewhere', () => {
  async function conflict() {
    const setting = setup()
    setting.editElsewhere({ text: 'It is locked.' })
    setting.saver.change({ text: 'It creaks.' })
    await vi.advanceTimersByTimeAsync(1000)
    expect(setting.saver.getState()).toMatchObject({ status: 'conflict', value: { text: 'It creaks.' } })
    return setting
  }

  test('typing on does not lose words or overwrite the other version', async () => {
    const { saver, stored } = await conflict()
    saver.change({ text: 'It creaks loudly.' })
    await vi.advanceTimersByTimeAsync(5000)
    expect(stored().text).toBe('It is locked.')
    expect(saver.getState()).toMatchObject({ status: 'conflict', value: { text: 'It creaks loudly.' } })
  })

  test('keeping my words puts them into the newest version', async () => {
    const { saver, stored } = await conflict()
    saver.keepMine()
    await vi.advanceTimersByTimeAsync(0)
    expect(stored().text).toBe('It creaks.')
    expect(saver.getState().status).toBe('saved')
  })

  test('taking the newest can be undone', async () => {
    const { saver, stored } = await conflict()
    const undo = saver.takeNewest()
    expect(saver.getState()).toMatchObject({ status: 'saved', value: { text: 'It is locked.' } })
    undo()
    await vi.advanceTimersByTimeAsync(1000)
    expect(stored().text).toBe('It creaks.')
  })
})

test('tries again by itself when the server could not be reached', async () => {
  const { saver, answers, stored } = setup()
  answers.push(() => Promise.reject(new ApiError(0, 'offline')))
  saver.change({ text: 'later' })
  await vi.advanceTimersByTimeAsync(1000)
  expect(saver.getState().status).toBe('failed')
  await vi.advanceTimersByTimeAsync(4000)
  expect(saver.getState().status).toBe('saved')
  expect(stored().text).toBe('later')
})

test('a broken rule waits for the next change', async () => {
  const { saver, sent, answers } = setup()
  answers.push(() => Promise.reject(new ApiError(422, 'Too long')))
  saver.change({ text: 'much too long' })
  await vi.advanceTimersByTimeAsync(60_000)
  expect(sent).toHaveLength(1)
  expect(saver.getState().status).toBe('failed')
  saver.change({ text: 'short' })
  await vi.advanceTimersByTimeAsync(1000)
  expect(saver.getState().status).toBe('saved')
})

test('takes over news from the server only while nothing is unsaved', () => {
  const { saver } = setup()
  saver.adopt({ title: 'Gate', text: 'It opens.', version: 2 })
  expect(saver.getState().value.title).toBe('Gate')
  saver.adopt({ title: 'Old', text: 'It opens.', version: 1 })
  expect(saver.getState().value.title).toBe('Gate')
  saver.change({ text: 'mine' })
  saver.adopt({ title: 'New', text: 'theirs', version: 3 })
  expect(saver.getState().value).toMatchObject({ title: 'Gate', text: 'mine' })
})
