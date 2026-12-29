# Gemumasuta

A game master's companion for games played in person.
Read `docs/architecture/overview.md` before changing code, and `docs/product/vision.md` before changing the experience.

## Commands

- `./mvnw clean verify` builds and tests the backend, from the repository root. Needs JDK 25 or later and Docker.
- `./mvnw spring-boot:run -Dspring-boot.run.profiles=local` starts it on 8080, with its own PostgreSQL on 5433.
- In `edge/`: `pnpm verify` checks the Cloudflare Worker that stands in front of production. See `docs/operations.md`.
- In `frontend/`: `pnpm dev` (3000), `pnpm check` (types, lint, unit tests), `pnpm e2e`.

## Rules

- Never use the em dash. Use "-".
- Java uses tabs, records for values, constructor injection, package-private by default. Comment only what the code cannot say.
- Domain code is plain Java. When `ArchitectureTest` fails, fix the design, not the test.
- Tests are named after behaviour in snake_case. Domain rules get unit tests, adapters get tests against real PostgreSQL. No sleeping, no order dependence.
- Applied migrations are never edited or deleted. One file per change: `V<number>__<context>_<what>.sql`.
- The screen speaks the GM's language, never internal words such as "cue", "draft" or "prompt".
- `frontend/src/api/contract.ts` is the HTTP contract. Change it together with both sides.
- A new game is added as `docs/adding-a-game.md` describes, and nothing outside its own files names it.
- A decision that shapes the code gets a record in `docs/adr/`.
- Dependencies come from Maven Central only. `.mvn/settings.xml` enforces it whatever your own Maven settings say.
- Never commit rulebooks, text from them, or keys.
