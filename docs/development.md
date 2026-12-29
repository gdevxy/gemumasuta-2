# Development

What Gemumasuta is for game masters is in the [README](../README.md).
The code is under the [GNU Affero General Public License, version 3](../LICENSE), and what the licence does not cover is in the [README](../README.md#licence).

## Read first

- [Vision](product/vision.md), before changing the experience
- [Architecture](architecture/overview.md), before changing code
- [Decisions](adr/README.md), for the reasons
- [Adding a game](adding-a-game.md), for new games
- [Operations](operations.md), for production

## Run it

Needs JDK 25 or later, Docker, Node.js 24 and pnpm.

```
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
cd frontend && pnpm install && pnpm dev
```

Open http://localhost:3000 and choose "Go on without an account".
PostgreSQL starts by itself on port 5433, and pictures and books are kept in `.local/`.
For writing help and painted portraits, add your own key for Gemini or OpenAI under "AI" in the menu.
Everything else works without one.

## Commands

| Where | Command | What it does |
|---|---|---|
| Root | `./mvnw clean verify` | Builds and tests the backend. Needs Docker |
| `frontend/` | `pnpm dev` | Starts the frontend on port 3000 |
| `frontend/` | `pnpm check` | Types, lint and unit tests |
| `frontend/` | `pnpm e2e` | Browser tests against a backend that is played from memory |
| `edge/` | `pnpm verify` | Checks the Cloudflare Worker that stands in front of production |

The browser tests run on port 3100, or on the one in `E2E_PORT`, and those of the faces on the port after it.
They need a browser once: `pnpm exec playwright install chromium`.

Some browser tests need the real backend and are skipped without it.
Start it with the profile `local`, and run them with its address, for example `REAL_API=http://localhost:8080 E2E_PORT=3000 pnpm e2e real-connect`.
That one plays an assistant that connects, and its port has to be the one in `gemumasuta.identity.public-address`.

The pictures of places are made with the tools in [scenery](../scenery/README.md).

## Settings

None of them is needed with the profile `local`.
All variables of production are in [Operations](operations.md#variables-of-the-backend).

| Variable | For |
|---|---|
| `AI_KEYS_SECRET` | Encrypts the keys that game masters add. The application refuses to start without it, and the profile `local` has one of its own |
| `AI_TEXT_MODEL`, `AI_IMAGE_MODEL` | Other Gemini models |
| `AI_DAILY_CALLS`, `PAINTINGS_PER_DAY` | How much writing and painting one game master may ask for in a day |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Sign-in with Google |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Sign-in with GitHub |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Sign-in with Discord |

To try one of them locally, register `http://localhost:3000/gemumasuta/login/oauth2/code/<provider>` there, with `google`, `github` or `discord` at the end.
