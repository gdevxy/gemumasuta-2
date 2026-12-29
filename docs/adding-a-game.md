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
`ownersSign` is optional too: a picture the owner of the game asks for, shown once where a new story begins, never while you play.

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

## 5. Publish it

Do all of this in one go, because a push to `main` is what publishes the game.

1. Compare the finished rules file with the book if you can, and only then set `checkedAgainstRulebook: true`.
   Until then the README is right to say that numbers have not been compared.
2. Read the terms of whoever owns the game once more, and keep their answer if you asked them something.
3. Set `availability: OFFERED`. No test may need a change for that. Hidden and retired games in tests are made-up ones, and lists of games come from the catalogue.
4. Record the game again, see [above](#4-the-tests), and read the difference.
5. Name the game in the credits, `frontend/src/features/credits/index.tsx`, in the words its owner asks for, and credit the letters its face brings.
6. Put the signs of the owner where their terms want them. That includes every place that promotes the game, such as the README, a picture of it, or a post about it.
7. Add the game to the list in the [README](../README.md) and to its heading, which counts the games, and to "Licence" there if the owner asks for a notice.
8. Take the picture of the choice of games again, `docs/images/choosing-a-game.webp`, and change its description.
9. Name the game in [the vision](product/vision.md), where it says that every game has a face of its own.
10. Run everything: `./mvnw clean verify`, and `pnpm check` and `pnpm e2e` in `frontend`.

To take a game back, set `RETIRED` and not `HIDDEN`, so that nobody loses a story.

## Keep it hidden

With `availability: HIDDEN`, the server never mentions the game, unless `gemumasuta.games.show-hidden` is set, as it is in the profile `local`.
`OFFERED` shows it to everybody.
`RETIRED` ends new stories, while those there are go on.

Hidden is not secret: this repository is public, and the page brings all faces along.
A game that waits for its owner's permission waits in a pull request, because merging it is what publishes it.
A game that nobody may hear of yet stays on a branch that is not pushed.
