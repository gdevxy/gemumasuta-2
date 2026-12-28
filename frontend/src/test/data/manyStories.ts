import type { GameKey, Language } from '@/api/contract'
import type { FakeServer } from '../server'

const TOLD: { game: GameKey; title: string; premise: string; language: Language | null }[] = [
  { game: 'fifth-edition', title: 'Le Moulin à Écorces', premise: 'La nuit, le moulin tourne tout seul, et personne ne lui a apporté de grain.', language: 'fr' },
  { game: 'draw-steel', title: 'The Long and Mostly Truthful Account of the Seven Gates of Oldenmarch and of Those Who Closed Them', premise: 'Seven gates, six keys.', language: 'en' },
  { game: 'shadowrun-6e', title: 'Eine Minute vor Mitternacht', premise: 'Jemand stiehlt aus jeder Uhr der Stadt eine Minute, und morgen sind es genug.', language: 'de' },
  { game: 'paranoia-perfect', title: 'Mandatory Fun', premise: '', language: 'en' },
  { game: 'fifth-edition', title: 'La biblioteca hundida', premise: 'Bajo el lago hay una biblioteca, y alguien ha devuelto un libro.', language: 'es' },
  { game: 'shadowrun-6e', title: 'Glass Harvest', premise: 'A greenhouse on the 80th floor grows something that listens.', language: null },
  { game: 'draw-steel', title: 'Iron Orchard', premise: 'The trees there bear swords, and it is a good year.', language: 'nl' },
]

/** Fills the library up to a number of stories, in every game and several languages. */
export function fillLibrary(server: FakeServer, count: number) {
  const missing = Math.max(0, count - server.worlds.size)
  for (let index = 0; index < missing; index += 1) {
    const told = TOLD[index % TOLD.length]
    if (!told) return
    const round = Math.floor(index / TOLD.length)
    const id = `filled-${index}`
    server.worlds.set(id, {
      campaign: { ...told, id, title: round === 0 ? told.title : `${told.title} ${round + 1}`, tone: '', players: [], version: 1 },
      people: [], secrets: [], facts: [],
    })
  }
}
