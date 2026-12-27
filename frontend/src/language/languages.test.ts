import { LANGUAGES, nameOf, proposedLanguage } from './languages'

test.each([
  [['fr-BE', 'en'], 'fr'],
  [['PT-br'], 'pt'],
  [['ja', 'nl', 'de'], 'nl'],
  [['ja', 'sv-SE'], 'en'],
  [[], 'en'],
])('a browser that asks for %j is offered %s', (asked, language) => {
  expect(proposedLanguage(asked)).toBe(language)
})

test('a longer code that only starts the same is another language', () => {
  expect(proposedLanguage(['enm', 'den'])).toBe('en')
  expect(proposedLanguage(['frr', 'de'])).toBe('de')
})

test('every language is named in itself', () => {
  expect(LANGUAGES.map(({ code }) => nameOf(code))).toEqual(['English', 'Français', 'Deutsch', 'Italiano', 'Español', 'Português', 'Nederlands'])
})
