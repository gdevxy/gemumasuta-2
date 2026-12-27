import type { BookKind, BookWords, GameKey, Language } from '@/api/contract'

const GAMES: [GameKey, RegExp][] = [
  ['shadowrun-6e', /\b(shadowrun|sr ?[1-6]e?|cat ?28\d{3}\w?|sixth world)\b/],
  ['paranoia-perfect', /\b(paranoia|alpha complex|friend computer)\b/],
  ['draw-steel', /\b(draw ?steel|mcdm|orden)\b/],
  ['fifth-edition', /\b(d ?(&|n|and) ?d|dungeons?( and| &)? dragons?|donjons|5e|5\.5e?|5th edition|fifth edition|srd|phb|dmg|dungeon master'?s?|player'?s handbook)\b/],
]

const KINDS: [BookKind, RegExp][] = [
  ['CREATURES', /\b(monsters?|monstres?|monster\w*|monstruos|monstros|mostri|bestiary|bestiaire|bestiari[aou]|bestiarium|creatures?|creatures|kreaturen|critters?|foes|npcs?|beasts?)\b/],
  ['EQUIPMENT', /\b(equipment|equipement|ausrustung|uitrusting|equipaggiamento|equipo|equipamento|gear|arsenal|armou?ry|weapons?|waffen|armes|items?|treasures?|vehicles?|street wyrd|loot)\b/],
  ['ADVENTURE', /\b(adventures?|aventures?|abenteuer|avventur[ae]|aventuras?|avontuur|avonturen|campaign|campagne|kampagne|campana|campanha|scenarios?|szenario|missions?|mission|module|quest|one ?shot|heist)\b/],
  ['RULES', /\b(rules?|rulebook|core|handbook|basic|regles?|regelwerk|grundregelwerk|regeln|regels|regole|reglas|regras|manual|manuel|handbuch|handboek|manuale|guide|srd|heroes|phb|dmg|companion|compendium|quickstart|livre de base)\b/],
]

const LANGUAGES: [Language, RegExp][] = [
  ['fr', /\b(francais|french|vf|fr|regles?|livre|joueurs?|maitre|monstres|bestiaire|aventures?|campagne|equipement|du|des|et|aux?)\b/g],
  ['de', /\b(deutsch|german|de|ger|regelwerk|grundregelwerk|spielerhandbuch|handbuch|abenteuer|kreaturen|und|der|das|dem|ausrustung|fur|schatten)\b/g],
  ['it', /\b(italiano|italian|ita?|manuale|regole|mostri|avventur[ae]|giocatore|della?|degli|dei|equipaggiamento)\b/g],
  ['es', /\b(espanol|spanish|es|esp|manual del|reglas|jugador|monstruos|aventuras?|del|los|las|y|equipo)\b/g],
  ['pt', /\b(portugues|portuguese|pt|ptbr|br|livro|regras|jogador|monstros|aventuras?|do|da|dos|das|equipamento)\b/g],
  ['nl', /\b(nederlands|dutch|nl|regels|spelers?|handboek|monsterboek|avonturen|het|een|van|uitrusting)\b/g],
  ['en', /\b(english|en|eng|the|of|and|rules|rulebook|handbook|adventures?|creatures|gear|player|guide|core|monsters)\b/g],
]

/** What shops and scanners add to a name, and nobody says at a table. */
const NOISE = [
  /[([{][^)\]}]*(\d{4}|\d+ ?mb|pdf|scan|ocr|v\d|optimi[sz]ed|compressed|hi-?res|lo-?res|copy|final|print|web|bookmarked)[^)\]}]*[)\]}]/gi,
  /\(\d+\)/g,
  /\b(ocr|scan(ned)?|optimi[sz]ed|compressed|hi-?res|lo-?res|bookmarked|watermarked|digital|pdf|final|ebook)\b/gi,
  /\bv(ersion)? ?\d+([. ]\d+)*\b/gi,
  /\b\d+ ?mb\b/gi,
  /\b\d{6,}\b/g,
  /^\s*\d{4,}\s*-/,
]

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

const spaced = (name: string) => name
  .replace(/\.pdf$/i, '')
  .replace(/[_+]|%20/g, ' ')
  .replace(/(?<!\d)\.|\.(?!\d)/g, ' ')
  .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
  .replace(/(\p{L})-(?=\p{L})/gu, (whole, letter: string) => (name.includes(' ') || name.includes('_') ? whole : `${letter} `))

const SMALL = /^(a|an|and|at|by|de|der|des|di|du|et|for|in|la|le|of|on|or|the|to|und|van|von|with|y)$/

/** Nobody can say it as a word, such as SRD or PHB. */
const ABBREVIATION = /^[B-DF-HJ-NP-TV-XZ]{2,5}$/

const capital = (word: string) => word.replace(/^\p{L}/u, (letter) => letter.toUpperCase())

const asTitle = (text: string) => {
  const shouting = text === text.toUpperCase()
  if (!shouting && text !== text.toLowerCase()) return text
  return text.split(' ').map((word, index) => {
    if (ABBREVIATION.test(word)) return word
    const small = word.toLowerCase()
    return index > 0 && SMALL.test(small) ? small : capital(small)
  }).join(' ')
}

export function titleFrom(name: string): string {
  const cleaned = NOISE.reduce((text, noise) => text.replace(noise, ' '), spaced(name)).replace(/\s+/g, ' ').replace(/^[\s\-,.]+|[\s\-,.]+$/g, '')
  return asTitle(cleaned || spaced(name).trim())
}

const first = <T>(table: [T, RegExp][], text: string) => table.find(([, sign]) => sign.test(text))?.[0]

function languageOf(text: string): Language | null {
  const counted = LANGUAGES.map(([language, signs]) => ({ language, signs: text.match(signs)?.length ?? 0 })).sort((one, other) => other.signs - one.signs)
  const [best, second] = counted
  return best && best.signs > (second?.signs ?? 0) ? best.language : null
}

/** What the name of a file says about the book. The GM corrects the rest. */
export function guessFrom(name: string, usual: { game: GameKey; language: Language }): BookWords {
  const text = plain(spaced(name))
  return {
    title: titleFrom(name),
    game: first(GAMES, text) ?? usual.game,
    kind: first(KINDS, text) ?? 'OTHER',
    language: languageOf(text) ?? usual.language,
  }
}
