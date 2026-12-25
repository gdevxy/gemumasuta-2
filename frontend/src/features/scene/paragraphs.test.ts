import { joinWithPrevious, paste, readingTime, split } from './paragraphs'

test('Enter splits a paragraph where the caret is', () => {
  expect(split(['The door opens.'], { paragraph: 0, offset: 8 })).toEqual({
    paragraphs: ['The door', 'opens.'],
    caret: { paragraph: 1, offset: 0 },
  })
})

test('Backspace at the start joins two paragraphs', () => {
  expect(joinWithPrevious(['One.', 'Two.'], 1)).toEqual({ paragraphs: ['One. Two.'], caret: { paragraph: 0, offset: 4 } })
  expect(joinWithPrevious(['One.', ''], 1).paragraphs).toEqual(['One.'])
})

test('pasted text keeps its paragraphs and lands where the caret was', () => {
  const { paragraphs, caret } = paste(['Before after', 'Last'], { paragraph: 0, offset: 7 }, 7, 'one\r\n\r\ntwo ')
  expect(paragraphs).toEqual(['Before one', 'two after', 'Last'])
  expect(caret).toEqual({ paragraph: 1, offset: 4 })
})

test('says how long reading takes', () => {
  expect(readingTime(['short'])).toBe('About half a minute')
  expect(readingTime([Array(250).fill('word').join(' ')])).toBe('About 2 minutes')
})
