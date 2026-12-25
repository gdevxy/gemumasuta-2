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

## Settings

| Variable | For |
|---|---|
| `GEMINI_API_KEY` | Writing help and portraits. Everything else works without it. Get one from Google AI Studio |
| `AI_TEXT_MODEL`, `AI_IMAGE_MODEL` | Other Gemini models |
| `AI_DAILY_CALLS`, `PAINTINGS_PER_DAY` | How much writing and painting one game master may ask for in a day |
| `AI_DAILY_CALLS_TOGETHER`, `PAINTINGS_PER_DAY_TOGETHER` | The same for everybody together |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Google and GitHub sign-in |

## Read more

- [Vision](docs/product/vision.md)
- [Architecture](docs/architecture/overview.md)
- [Decisions](docs/adr/README.md)
- [Going live](docs/going-live.md)
