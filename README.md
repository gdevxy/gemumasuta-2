# Gemumasuta

A game master's companion for games played in person: write a story, know it by heart, tell it without getting stuck.

## Run it

Needs JDK 25 or later, Docker and pnpm.

```
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
cd frontend && pnpm install && pnpm dev
```

Open http://localhost:3000 and sign in locally.
PostgreSQL starts by itself on port 5433, and pictures are kept in `.local/`.
For writing help and painted portraits, add your own key for Gemini or OpenAI under "My AI" in the menu. Everything else works without one.

## Settings

| Variable | For |
|---|---|
| `AI_KEYS_SECRET` | Encrypts the keys that game masters add. Make it with `openssl rand -base64 32`. The application refuses to start without it, and the profile `local` has one of its own |
| `AI_TEXT_MODEL`, `AI_IMAGE_MODEL` | Other Gemini models |
| `AI_DAILY_CALLS`, `PAINTINGS_PER_DAY` | How much writing and painting one game master may ask for in a day |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Google and GitHub sign-in |

## Read more

- [Vision](docs/product/vision.md)
- [Architecture](docs/architecture/overview.md)
- [Decisions](docs/adr/README.md)
- [Going live](docs/going-live.md)
