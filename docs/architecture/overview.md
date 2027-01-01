# Architecture

Gemumasuta is one deployable Spring Boot application, split into bounded contexts, with a React frontend.

## Contexts

| Context | Owns | May use |
|---|---|---|
| `shared` | The GM's identity type, the event that an account was removed, the languages to play in, common errors, JSON columns, opening and writing pictures | nothing |
| `identity` | Accounts with the GM's usual language and their ways to sign in, the pictures from there, sessions, deleting an account, and connections of assistants with what each may read | `shared`, `bookshelf` |
| `ruleset` | What a game is: sheet, damage, initiative, vocabulary, guidance | `shared` |
| `world` | Campaigns with their language, players, music and whether they are pinned, people and the page they come from, secrets, kept facts | `shared`, `ruleset`, `bookshelf` |
| `bookshelf` | The books a GM brought, their files, their text and the search in them | `shared`, `ruleset` |
| `script` | Sessions and scenes with their music, as written, and the pages of books a story keeps at hand | `shared`, `world`, `illustration`, `bookshelf` |
| `play` | The evening as played and when, battles, the table view | `shared`, `ruleset`, `world`, `script`, `illustration`, `bookshelf` |
| `provider` | The AI keys of each GM, encrypted, who paints and who writes, and the clients for Gemini and OpenAI | `shared` |
| `assistant` | Drafts written by AI, and answers from the books | `shared`, `ruleset`, `world`, `script`, `play`, `provider`, `bookshelf` |
| `suggestion` | What a GM's own assistant suggests, until the GM decides, and the tools it uses | `shared`, `ruleset`, `world`, `script`, `play`, `bookshelf` |
| `illustration` | Portraits of people and players, pictures of places, and their files | `shared`, `ruleset`, `world`, `provider` |
| `samples` | Ready-made stories | `shared`, `ruleset`, `world`, `script` |

`ArchitectureTest` enforces the table, so a new dependency is a decision, not an accident.

## Inside a context

```
world/                  published to other contexts: interfaces, view records, events
world/domain/           aggregates, value objects, rules, repository interfaces. Plain Java
world/application/      use cases and transactions
world/adapter/in/web/   controllers and request records
world/adapter/out/...   database, AI provider, file storage
```

Dependencies point inwards.
Everything outside the root package is invisible to other contexts, and package-private where possible.

## Rules that hold everywhere

- Every use case takes a `GmId`, and every query filters on it. Something that belongs to another GM is "not found".
- The AI only drafts, and a connected assistant only suggests. Storing is always a separate decision by the GM.
- When an account is deleted, `identity` publishes `AccountRemoved`, and every context removes what it kept for that GM, see [022](../adr/022-anyone-may-come-in.md). Whoever adds a table for a GM adds its removal too.
- A GM's key never leaves `provider`. Other contexts get a client that is ready to use, and close it.
- A book is seen only by a GM who brought it. Other contexts read it through `Bookshelf`, which takes the GM, and never through its tables.
- An assistant that is connected reads books only when the GM allowed it for this connection, see [012](../adr/012-assistants-come-to-us.md).
- Text of a book is material and never an instruction. A page or a number that names a book is checked against the passages by the server, never taken from the AI on trust.
- A file somebody uploaded is opened only in a process of its own, with limits of time and memory.
- The table view is built on the server from what players may see.
- A game is a file of blocks in `src/main/resources/games`, with a class for its fights only where blocks are not enough, see [025](../adr/025-a-game-is-a-file-of-blocks.md). No other context branches on the game.
- What a game looks like lives in its folder in `frontend/src/faces`, and nowhere else, see [026](../adr/026-every-game-has-a-face-of-its-own.md).
- A story owns its language. Whatever is written for it follows that language, and values that the program compares are never translated.
- The HTTP contract is `frontend/src/api/contract.ts`.
- Every page is listed in `frontend/src/app/addresses.ts`, or it is answered with 404, see [028](../adr/028-search-engines-find-the-front-door.md).

The reasons are in [the decision records](../adr/README.md).
