# Adding a game

A game that uses places and things we already have needs a rules file, a face and a ready-made story.
Nothing else names it.
The reasons are in [025](adr/025-a-game-is-a-file-of-blocks.md) and [026](adr/026-every-game-has-a-face-of-its-own.md).

## 1. The rules

Write `src/main/resources/games/<family>/<edition>.yaml`, and take the file of a similar game as an example.

- `key` is stored in stories, fights and books. Choose it well, because it never changes.
- `availability: HIDDEN` while you work on it, see [below](#keep-it-hidden).
- `checkedAgainstRulebook` stays false until somebody compared the finished file with the book.
- The guidance is written in your own words. Text from a rulebook never goes into this repository.
- Damage is `boxes`, `gradedBoxes` for a lighter and a graver kind, or `steps`. When the blocks are not enough, a class works out the fight, and `ownRules` names it.

The application refuses to start with a broken file, and says what is wrong with it.

## 2. The face

Make a folder `frontend/src/faces/<key>` with `face.ts`, `tokens.css`, `Emblem.tsx` and `Sleeve.tsx`.
The type `Face` says what is needed, and the folder is found by itself.
`hours` and `turnHelp` are optional: the time of day the game prefers, and one line about who usually goes first.

A face may also draw four parts of the screen itself: the boxes for damage, a portrait without a picture, the title of a scene, and the veil over a picture.
They go into `signature/index.tsx`, which exports `signature`, and `face.ts` gets the line `signature: () => import('./signature')`.
Their props are in `faces/signature.ts`.

- They are loaded when a story of the game is opened. Until then, and when that fails, the usual part is shown, so both have to take the same room.
- They keep the names, the controls and the order of the usual part.
- The two kinds of damage differ in shape, not only in colour.
- With less motion, the end of every movement is shown at once.

## 3. The ready-made story

Write `src/main/resources/samples/<key of the story>.json`, with your own people and places.

## 4. The tests

These find the new game by themselves:

| Test | Looks at |
|---|---|
| `EveryGameTest` | Known places and things, guidance, labels, and that an empty sheet can fight |
| `RecordedGamesTest` | That nothing about the game changes by accident |
| `faces.test.ts` | That the face is complete, touches no other game, and belongs to a rules file |
| `e2e/faces.spec.ts` | Names, keyboard, contrast, less motion, the size of targets and the shape of the marks, in a made-up story that wears each face |

`RecordedGamesTest` needs to know the game first.
Record it, and read the new file in `src/test/resources/recorded-games` before you commit it:

```
./mvnw test -Dtest=RecordedGamesTest -Dgames.record=true
```

After a change that is meant, do the same again and read the difference.

## Keep it hidden

With `availability: HIDDEN`, the server never mentions the game, unless `gemumasuta.games.show-hidden` is set, as it is in the profile `local`.
`OFFERED` shows it to everybody.
`RETIRED` ends new stories, while those there are go on.

Hidden is not secret: this repository is public, and the page brings all faces along.
A game that nobody may hear of yet stays on a branch that is not pushed.
