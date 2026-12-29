# 026 - Every game has a face of its own

**Status**: Accepted, 2026-12-29

## Context
What a game looks like was spread over more than a dozen files: colours in one sheet, signs in a component, words in a table, and exceptions wherever one was needed.
Every new game would have touched all of them.
A few shared looks to choose from would be quicker, but then games would look alike, and looking like the game is what makes Gemumasuta special.

## Decision
A game has one folder, `frontend/src/faces/<key of the game>`, and `faces/index.ts` finds it by itself.

| File | Holds |
|---|---|
| `face.ts` | Its name, places, words, examples, music to search for, the signs that give a book away, and which medallions wear its letters. It also brings the fonts. The type `Face` says what is needed |
| `tokens.css` | Colours, letters and shapes, and every rule that is only for this game |
| `Emblem.tsx` | Its sign |
| `Sleeve.tsx` | What its music comes in |
| `signature/` | Optional. The parts of the screen it draws itself |

- Looks are not shared. Two games may have the same value by accident, and each may change it without asking the other.
- Ways to draw pictures, maps and portraits stay with the parts that draw them, and a face chooses one.
- A face may draw four parts of the screen itself, and only these: the boxes for damage, a portrait without a picture, the title of a scene while it is played, and the veil over a picture. `faces/signature.ts` says what each of them is given.
- Such a part gets the same data as the usual one, and offers the same names, controls and order. Whatever counts, sends or remembers stays outside of it, so a face can change how a fight looks and never how it works.
- These parts are loaded when a story of the game is opened. Until they are here, and when they cannot be loaded or break, the usual part is shown in the same room.
- A face may also name the hours it prefers for scenes that name none, and one line of help for whoever calls the turns.
- No other file names a game, except tests, the credits, and the pictures on the sign-in page. A test keeps it so.
- One face is the default, named in `faces/default.ts`. Pages without a game wear it, and so does a story whose game has no face yet, because the backend can know a game before the page does.
- A face may leave out the colours of maps and a few measures. They come from the default then.
- The key of a game is text in the contract, because games are data. The backend says which ones are offered for new stories, and the others go on working.

## Consequences
- A game that uses places and things we already have needs one folder in the frontend, and nothing else.
- Style sheets of faces are loaded in any order, so a rule in them may only win by being more specific, never by coming later. The default face addresses `:root` without any weight for this reason.
- `styles/index.css` is imported first, because it gives the layers their order.
- The loading screen stands in the page before any style sheet, so it takes the colours of its fire from `mark.css` of the default face.
- All faces are loaded together, because the library shows all games at once.
- One set of browser tests runs over every face, with a story that is made up. Two made-up faces in `e2e/faces` show that own parts can pass it, and what happens when they never arrive. They are only in a build of their own, which the tests make.
- A missing file of the usual parts loads the page again, because there is probably a new version. A missing part of a face does not, because nobody should lose a fight over it.
- A test compares the folders with the games of the backend.
