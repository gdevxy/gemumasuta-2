# Architecture

Gemumasuta is one deployable Spring Boot application, split into bounded contexts, with a React frontend.

## Contexts

| Context | Owns | May use |
|---|---|---|
| `shared` | The GM's identity type, the languages to play in, common errors, JSON columns | nothing |
| `identity` | Accounts with the GM's usual language, sign-in and connections of assistants | `shared` |
| `ruleset` | What a game is: sheet, damage, initiative, vocabulary, guidance | `shared` |
| `world` | Campaigns with their language, people, secrets, kept facts | `shared`, `ruleset` |
| `script` | Sessions and scenes, as written | `shared`, `world`, `illustration` |
| `play` | The evening as played, battles, the table view | `shared`, `ruleset`, `world`, `script`, `illustration` |
| `provider` | The AI keys of each GM, encrypted, who paints and who writes, and the clients for Gemini and OpenAI | `shared` |
| `assistant` | Drafts written by AI | `shared`, `ruleset`, `world`, `script`, `play`, `provider` |
| `suggestion` | What a GM's own assistant suggests, until the GM decides, and the tools it uses | `shared`, `ruleset`, `world`, `script`, `play` |
| `illustration` | Portraits, pictures of places, and their files | `shared`, `ruleset`, `world`, `provider` |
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
- A GM's key never leaves `provider`. Other contexts get a client that is ready to use, and close it.
- The table view is built on the server from what players may see.
- A game is described by data and one rules class. No other context branches on the game.
- A story owns its language. Whatever is written for it follows that language, and values that the program compares are never translated.
- The HTTP contract is `frontend/src/api/contract.ts`.

The reasons are in [the decision records](../adr/README.md).
