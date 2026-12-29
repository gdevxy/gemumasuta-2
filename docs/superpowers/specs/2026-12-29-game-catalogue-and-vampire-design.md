# A catalogue of games, proved with Vampire

**Status**: Approved by the game master on 2026-12-29, and built.
Vampire is complete in a pull request, and is published by merging it once Paradox agrees.

## Why

Gemumasuta knows four games, and should be able to know many more, including several editions of one game.
Today each game is a Java class and a look that is spread over more than a dozen frontend files.
That does not scale, and a shared look for everything would cost what makes Gemumasuta special.

So rules become shared building blocks, and looks stay made by hand.
Vampire: The Masquerade, 5th Edition, proves both, because it is far from the four games there are.

## Goals

1. A game that uses places and things we already have is added with one rules file, one frontend folder and one ready-made story, and nothing else names it.
   New places or things cost more, because they are closed lists on both sides and have to be painted.
2. Every official game has a face made for it, with at least one thing that only this game does.
3. Vampire can be prepared and played from the first idea to the end of a fight.
4. The four existing games look and behave exactly as before.

## Not now

- Games that game masters define themselves.
- A second edition of any game, and with it the choice of an edition and the inheritance between files. See [Editions](#editions).
- Search in the choice of games. Five fit on a page.
- Hunger dice, rolls, experience or character sheets of players. The table rolls, and players keep their own sheets.
- Comparing the four existing games with their rulebooks.

## What would make this a failure

- Vampire looks like a dark Shadowrun.
- A game master has to look for something because this game moved it.
- A formula language grows inside the rules files.
- Vampire goes public before its owner's terms are met.

## Approaches

| | How | Trade-off |
|---|---|---|
| A. As now | A class and scattered styles for each game | Free in every detail, but each game touches everything |
| **B. Catalogue** (chosen by the game master on 2026-12-29) | A rules file made of blocks, and one folder for the face | The four games have to move first |
| C. Games by game masters | An editor or a draft from their books | Serves every game, but none of them well. Ruled out for now |

For the look, the game master rejected a small set of shared looks: every official game gets its own.

## Rules: one file for each game

Files live in `src/main/resources/games/<family>/<edition>.yaml`, such as `vampire/fifth-edition.yaml`.
YAML, because the guidance for writing and painting is long prose.
An adapter in `ruleset` reads them all when the application starts, strictly, and refuses to start with a broken one, as `JsonStories` does.
The domain stays plain Java and receives records.

A file holds everything `GameSystem` and `CreatureSigns` hold today, plus how a sheet becomes a `CombatProfile`.
The existing keys, such as `shadowrun-6e`, are stored in stories, fights and books, and never change.
Vampire's key is `vampire-5e`.

### Blocks

| Block | Meaning | Used by |
|---|---|---|
| Amount | A fixed number plus fields of the sheet, each whole or halved and rounded up, with a value for when the field is empty, and optionally a least value | all below |
| Boxes | As many as an amount, and from which share of them somebody is badly hurt | Shadowrun |
| Graded boxes | Boxes with two kinds of damage | Vampire |
| Named steps | A list of words, and from which one somebody is badly hurt | Paranoia |
| Initiative | An amount, a number of dice, their sides, and whether a kind rolls together | Shadowrun |
| Numbers to show | A label with an amount or a text, optionally with a word behind it for one and for many ("1 die", "2 dice"). An empty text is left out or has a usual value | all |

An amount may also be overruled by a field: "Health is what the sheet says, or else Stamina plus 3".
That is the whole vocabulary.
Whoever needs more writes a Java class for that game, and its file names the class by a plain key.
Fifth Edition and Draw Steel keep such a class for their `CombatProfile`, because of ability modifiers and the usual Stamina.
A block is added when a second game needs what a class already does, not before.
So there is no block for hit points yet: both games that count down keep their class.

### Editions

Each file stands alone for now, but the folder is already the family.
When a family gets its second edition, what both share moves to `family.yaml`, an edition replaces whole entries of it, and there is exactly one level.
It is built then, because one edition cannot show what is shared.

### Hidden, offered or retired

A file says which of three states its game is in.

| State | New stories | Existing stories, fights and books |
|---|---|---|
| Hidden | No | There are none. The game is unknown, and asking for it is "not found" |
| Offered | Yes | Yes |
| Retired | No | Go on working |

Hidden games exist only where `gemumasuta.games.show-hidden` is set, which the local profile and a few tests do.
Every place that offers a game, including samples and the guess for a new book, uses only offered ones.
Retired is there because permission for a game can end, and nobody may lose a story they wrote.
A game that has to give up its name is retired under a neutral name and with the default face, by changing its file.

## Damage of two kinds

This is the one change to the engine, and the reason Vampire is a good test.

- `DamageTrack` gets an optional `grades` with the two names, here "Superficial" and "Aggravated", and whether the lighter one is halved. Null means a track as today.
- `DamageTrack` gets `decides`, true unless a file says otherwise. Only such tracks say whether somebody is hurt, badly hurt or out. Vampire's Health decides, Willpower does not.
- `Combatant.damage` stays the number of marked boxes. A second map, `grave`, says how many of them are aggravated. Fights stored before have none, and stay as they are.
- A blow on a graded track carries its kind. The lighter one is halved and rounded up by the app.
- A point somebody spends themselves, such as Willpower for a second roll, is superficial and never halved. Vampire's Willpower has a "Spend 1" for that.
- Every point marks an empty box. When none is empty, each point of either kind turns one superficial box into an aggravated one. What is left after that is lost.
- Somebody is badly hurt when all boxes are marked, which this game calls "impaired", and out when all are aggravated.
- The game master can still say "Out of the fight" earlier, which the rules leave to them for mortals.
- Healing names the kind as well and is never halved. It empties boxes of that kind.
- Taking back a step works as for everything else, because the whole state is stored.

On the screen, the boxes show what is marked, and below them are an amount, which begins at 1, and "Superficial", "Aggravated" and "Heal".
Before it is sent, the game master sees what will happen, such as "5 superficial marks 3 boxes".
Hitting others as well, and areas, work with both kinds.
Graded tracks use `POST /battles/{id}/hurt` with an optional `grave` and an optional `spent`, and not `/damage`.
All new fields in the contract are optional, because frontend and backend are deployed separately.

## Vampire's rules

| | |
|---|---|
| What they are | Kind (Mortal, Ghoul, Thin-blood, Vampire), clan or group as text, blood potency 0 to 10 |
| Attributes | Strength, Dexterity, Stamina, Charisma, Manipulation, Composure, Intelligence, Wits, Resolve, 0 to 10. People stop at 5, and the very old and the monstrous do not |
| In short | Usual dice for physical, social and mental things as numbers, what they are unusually good at as text, and a difficulty for those who need nothing else |
| In a fight | Health, Willpower, armor, Disciplines as text |
| Health | What the sheet says, or Stamina + 3 |
| Willpower | What the sheet says, or Composure + Resolve |
| Turns | Called by the game master. The basic rules go by what people do: those already fighting hand to hand, then shots, then new attacks, then the rest. The screen reminds of that order in one line |
| Words | vampire, vampires, Storyteller, story, impaired |
| Map | Metres, one to a square |
| Things | Those of modern games, with candles, coffins, altars, statues, bookcases and thrones |
| Places | All modern ones, including rooms and clinics, and the four new ones below |
| Conditions | A few suggestions in plain words, such as grappled, prone, staked, frenzied, hidden and burning. Any other word works, as everywhere |
| Areas | Circle, cone and line, named Blast, Spray and Line |

Skills and attacks of people stay where they are for every game.
Clans are free text, so that the app carries no list from the book.

These rules were compared with the game master's core book on 2026-12-29: ratings and the two formulas (pages 155 to 157), who goes first (125), damage (126 and 127), and how antagonists are described (370 to 376).
The book also has an optional order by a fixed score. It is left out, because the book itself says that it slows fights down.
`checkedAgainstRulebook` becomes true when the finished file, and not only this design, was compared with those pages.
The signs of a creature for `CreatureSigns` are the labels its descriptions carry: "Standard Dice Pools", "Secondary Attributes", "Exceptional Dice Pools", and Health and Willpower with a number.
They are English only, until somebody has seen a book in another language.
The copy at hand has pictures of pages and no text, so the app can show it but not search it.
Recognising creatures is therefore tested with a page made up in the same layout, and with a book that has text once there is one.

The guidance for writing is our own words: a modern city at night, old manners, favours and debts, hunger as a private shame, and people who are kind for a reason.
Violence and hunger are told with restraint and never for their own sake.

## Faces: one folder for each game

```
frontend/src/faces/
  face.ts          what a face has to have
  index.ts         finds all folders by itself
  vampire-5e/
    face.ts        name, places, words, ideas, music, signs of a book
    tokens.css     colours, letters, shapes, and everything under data-game
    Emblem.tsx
    Sleeve.tsx
    signature/     loaded only when a story of this game is open
```

- `Face` replaces `World` in `worlds.ts` and the tables in `Sleeve.tsx`, `ideas.ts`, `guess.ts` and `GameEmblem.tsx`.
- The same goes for the letters in `Vignette.tsx` and the Paranoia variants in `ProfileMenu.tsx` and `MusicNow.tsx`.
- Pages without a game use one named default face, which is today's Shadowrun, instead of naming it in four places.
- The tools for assistants stop listing the games in their descriptions, and point to the tool that names them.
- They also offer only the moods that a listed game uses, so a hidden game is not given away by its places.
- Rules for a game in shared style sheets move into its folder. Outside `faces/` no file names a game, except tests, the texts of the credits, and the pictures on the sign-in page. A lint rule or test keeps it so.
- `GameKey` in the contract becomes text. A test reads the rules files and checks that every game has exactly one face, and every face a game.
- The four games move first, one commit each, and pictures of the main screens before and after have to be the same.

### Parts a face may replace

A face may bring its own component for these parts, and only these:

| Part | Usual | Vampire |
|---|---|---|
| Damage track | Boxes as today | Seeping blood, see below |
| Portrait without a picture | One of today's three cards | An old photograph plate |
| Opening of a scene | Title on the picture | A title that comes out of the dark |
| Veil over the picture | Gradient and grain | Candlelight that ends before the edges |

Today's variants for pictures, maps and portraits stay available as ready-made choices.
A replacement gets the same data and has to offer the same names, the same controls and the same order.
One set of tests runs over every face and every part: names for screen readers, keyboard, contrast, less motion, and targets of at least 44 pixels.
If a signature cannot be loaded, the usual part is shown.

## Vampire's face

**The idea: a letter read by candlelight, in a house where nobody has opened the curtains for a century.**

| | Shadowrun | Vampire |
|---|---|---|
| Light | Many cold and warm signs | One warm flame, and the dark around it |
| Colour | Teal, coral and neon | Black, bone and one red, which only ever means blood or danger |
| Letters | Narrow, loud capitals | A sharp, old book face, large and quiet |
| Shapes | Square panels of glass | Paper and thin engraved lines |
| Movement | Flicker, rain | Slow, and never two things at once |

**The signature: damage is blood in paper.**
A superficial wound is a thin scratch across a box, and an aggravated one fills it with a dark stain that seeps into the grain and slightly over the edge.
When a scratch turns into a stain, one sees it happen.
The two kinds differ in shape and in words, never in colour alone.
It takes less than a second, never delays a press, and with less motion the end is shown at once.

**Places of its own**, modelled in `scenery/places` as [ADR 021](../../adr/021-scenes-have-an-atmosphere.md) describes:

| Mood | What it shows | Pictures |
|---|---|---|
| `SALON` | A gallery after closing, where the old ones meet | 4 |
| `CRYPT` | A cellar somebody has made a home of | 1 |
| `CLUB` | A night club under a railway arch | 1 |
| `CEMETERY` | Graves above the lights of a city | 52 |
| `FLAT` | A small old flat above a shop, with two beds | 4 |

Streets, docks, roads and the skyline are shared with Shadowrun, with Vampire's own grading.
A face may name the hours it prefers when a scene names none. Vampire prefers night, then evening.
The new moods are plain places, so other games may use them later.
Maps are painted as modern ones, darker, with warm light.

Fonts are free ones under the SIL Open Font License: Castoro by The Castoro Project Authors for text, and Ibarra Real Nova by The Ibarra Real Nova Project Authors for titles.
The credits name them.
Nothing is taken from the publisher: no logo except the one its terms ask for, no clan signs, no art, no letters that imitate its own.

**A ready-made story** comes with it, in our own words and with our own people, as every game has one.

### How we know it worked

- The library, a scene, a person and a fight of Vampire and Shadowrun are put side by side in shades of grey and without names. Whoever sees them can say at once which is which.
- The game master looks at a first version of three screens (choosing the game, a scene, a fight) before the places are modelled. If it is not striking, the face is changed and not only polished.
- It holds on a phone, a laptop and the screen on the table.

## Permission

Vampire belongs to Paradox Interactive, whose [Dark Pack agreement](https://www.paradoxinteractive.com/games/world-of-darkness/community/dark-pack-agreement) covers fan material.
As read on 2026-12-29, and to be read again in full by the game master:

- It allows non-commercial material such as character generators, character sheets and web pages. A companion for game masters is not on the list, and it invites questions about what is not.
- Donations through Patreon or similar services are allowed. Free apps may have no "monetized transactions", and whether a link for a coffee is one is not said.
- It says nothing about AI.
- It asks for the Dark Pack logo, a notice of copyright, and a sentence that this is not official.
- It can be ended at any time.

So the game master asks Paradox first, naming the app, its public source, the coffee link and the use of AI.
The question is drafted as part of this work, and sent by the game master.
This is a reading of the terms and not legal advice.

A push to `main` deploys, so Vampire waits in a pull request.
It is merged once Paradox agrees, and merging is what publishes it.
The catalogue, the faces and the four moved games name nothing new and go to `main` as usual.

The pull request already offers Vampire, with the notice and the logo in the credits and in the README, so nothing is left to do after a yes but to merge it.
With a no, it is closed.
The catalogue, the graded damage and the parts of a face remain, and another game takes Vampire's place as proof.

## Order

1. Rules files for the four games. Every sheet gives the same `CombatProfile` as before.
2. Faces for the four games. Every screen looks the same as before.
3. Damage of two kinds, and the parts a face may replace.
4. Vampire's rules, and the first version of its face. The game master looks at it.
5. Its places, its story and the finished face.
6. Credits, Vampire is offered, and a new picture of the games for the README, all in the pull request.
7. Once Paradox agrees: the merge.

The question to Paradox goes out at the start, because the answer may take longest.

## Tests

- Before step 1, the profiles of many sheets of all four games are written down from today's classes, including empty and odd ones, and the files have to give the same.
- One test runs over every rules file: known fields, known places and things, no empty guidance, sensible limits.
- Graded damage gets unit tests for halving, spending, a full track, turning, healing and blows that are too large, and a stored fight from before is read back.
- A file named "Vampire The Masquerade 5th Edition.pdf" is recognised as Vampire. Today "5th edition" would make it Fifth Edition.
- Browser tests prepare and play an evening of Vampire, with a fight in which somebody becomes impaired and then goes out.
- A server without `show-hidden` never mentions a hidden game, in any answer. A made-up one proves it.
- A story, a fight and a book of a retired game can still be opened and played, and no new story can be started.

## Records

- A new ADR replaces 003: a game is a file of blocks, with a class only where blocks end.
- A new ADR says what a face is and what it may replace.
- 013 stays, and is extended by the two kinds of damage.
- `docs/architecture/overview.md` changes its sentence on games, and a short guide "Adding a game" is written.

## Left to the builder

The names of classes, the exact letters and shades, how the stain is drawn, how the reader for YAML is chosen, and how screens are compared.
