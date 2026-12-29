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

- Looks are not shared. Two games may have the same value by accident, and each may change it without asking the other.
- Ways to draw pictures, maps and portraits stay with the parts that draw them, and a face chooses one.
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
- A test compares the folders with the games of the backend.
