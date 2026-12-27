import { isQuestion } from './question'

test.each(['how does grappling work', 'Grappling?', 'Wie ringt man auf Brücken', 'Comment tenir un pont', '¿Cómo se agarra a alguien?', 'qu’est-ce que tient le pont'])('"%s" is a question', (typed) => {
  expect(isQuestion(typed)).toBe(true)
})

test.each(['', '?', 'how', 'what is', 'grappling', 'lamps lost in a struggle', 'will save', 'whatever holds the bridge'])('"%s" only names something', (typed) => {
  expect(isQuestion(typed)).toBe(false)
})
