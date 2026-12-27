# Going live

The browser talks to `www.gemumasuta.com`, a Cloudflare Worker that serves the frontend and passes `/api`, `/oauth2`, `/gemumasuta`, `/mcp` and the two `/.well-known/oauth-*` addresses on to the backend on Railway.
The reasons are in [decision 010](adr/010-production.md), and for assistants in [decision 012](adr/012-assistants-come-to-us.md).

## The first time

Version 1 stays online until step 7, and can be brought back until step 9.

1. **Keep a copy of version 1's database.** Version 2 carries nothing over from it.
2. **Stop version 1 from deploying.** Its deployment workflow must be gone from its `main` branch, because it would overwrite this version. Remove its Cloudflare secrets on GitHub as well.
3. **Database**: create a new, empty PostgreSQL on Railway, and turn on its scheduled backups. Version 1's database cannot be reused, because its migration history is a different one.
4. **Pictures**: on Cloudflare, create the R2 bucket `gemumasuta-pictures` with the location Western Europe and without a jurisdiction, because a jurisdiction changes its address. Leave it without a custom domain and with `r2.dev` access off. Version 1's bucket cannot be reused, because everybody can read it. Give the keys below permission to read and write objects in the new one. To try them, set both in a terminal and run `./mvnw test -Dtest=LiveBucketTest -Dpictures.live=true`.
5. **Backend**: create a new service from this repository, on `main`. `railway.json` and the `Dockerfile` describe the rest.
   - Set the variables below.
   - Generate a domain for it, a new one. Leave version 1's domain alone, because the public site still uses it.
   - Turn on "Wait for CI", so that a failing build is never deployed.
6. **Check** that `https://<the new domain>/actuator/health` answers `UP`.
7. **Frontend**: on GitHub, in this repository's settings for Actions, add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and the variable `BACKEND_ORIGIN` with `https://<the new domain>`, without a slash at the end. Then run the workflow "Frontend CI" on `main` by hand. This is the moment version 2 replaces version 1. Without the variable nothing is ever deployed.
8. **Sign in** at `https://www.gemumasuta.com`, write something, and paint or upload a picture.
9. **Remove version 1's** service and database from Railway.

To go back before step 9, roll the Worker `gemumasuta-edge` back to its previous version in the Cloudflare dashboard.

Google and GitHub need no change: the addresses they send people back to are the ones version 1 used.

## Variables of the backend

| Variable | Value |
|---|---|
| `DATABASE_URL` | `jdbc:postgresql://<host>:<port>/<database>`. Railway's own `DATABASE_URL` lacks `jdbc:` and contains the password, so build it from the parts |
| `DATABASE_USERNAME`, `DATABASE_PASSWORD` | |
| `R2_ACCESS_KEY`, `R2_SECRET_KEY` | The keys to the private bucket for pictures and books. The application refuses to start without them |
| `INVITED_EMAILS` | Who may sign in, separated by commas. Nobody when it is missing, everybody with `*`. Whoever is removed is signed out, and their assistants lose access |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | The same as version 1. A provider without an id is not offered |
| `AI_KEYS_SECRET` | Encrypts the AI keys that game masters add. Make it with `openssl rand -base64 32`, and keep a copy in a safe place outside Railway. The application refuses to start without it |
| `AI_DAILY_CALLS`, `PAINTINGS_PER_DAY` | Optional. What one game master may use in a day, 240 and 40 by default |
| `PUBLIC_ADDRESS` | Optional. `https://www.gemumasuta.com` by default |
| `OTEL_JAVAAGENT_ENABLED` | Optional. `true`, together with the `OTEL_EXPORTER_OTLP_*` variables, sends telemetry to Grafana |

Nobody's writing help or portraits are paid for by the platform: each game master adds their own key for Gemini or OpenAI under "My AI" in the menu.
When `AI_KEYS_SECRET` is lost or changed, no stored key can be opened any more, and everybody has to add theirs again.
Nothing else is lost, and the application still starts.

Somebody who signs in with GitHub is recognised only when their email address is public on their profile.

## Changing to keys that game masters bring

For an installation that still has `GEMINI_API_KEY`, in this order:

1. **Set `AI_KEYS_SECRET` on Railway, before anything is pushed.** The version that is running ignores it, and the new one refuses to start without it.
2. **Deploy**: push `main`, and wait until both the frontend and the backend have arrived.
3. **Check** that `https://<the backend's domain>/actuator/health` answers `UP`. Then sign in, add a key under "My AI", paint a portrait and have something written.
4. **Only then remove** `GEMINI_API_KEY`, `AI_DAILY_CALLS_TOGETHER` and `PAINTINGS_PER_DAY_TOGETHER` from Railway. The new version ignores them, but the one before needs `GEMINI_API_KEY` if you have to go back to it.

Tell the invited game masters: until they add a key of their own, they have no writing help and nothing is painted for them.
Google may ask for billing before a Gemini key paints, and OpenAI may ask for a verified organisation.
Their stories and portraits stay.

## Bringing books to the table

Books need no new variable, but they need room.
Look at these on Railway before the version with books is deployed:

- **Bucket keys**: books lie in `gemumasuta-pictures` below `books/`, with the keys that exist already. The keys must allow multipart uploads, which "Object Read & Write" does.
- **Bucket rule, needed**: the bucket must have a lifecycle rule that aborts incomplete multipart uploads. Cloudflare gives buckets one that does it after 7 days, so look whether it is still there, and set it to 8 days. The application ends its own uploads after 7 days, and the rule is for what it lost. Without the rule such pieces stay forever and take up storage. Commands that set the rules replace all of them, so name the ones you want to keep.
- **Memory**: a book is opened in a second process with at most 384 MB for its objects, about 500 MB altogether. There is never more than one: a book that arrives goes first, and reading goes on after it. Measured in the Docker image with 2 GB, while one book of 290 MB was read, another was added and somebody searched a full shelf without a pause: 550 MB at rest and 911 MB at most. Give the service 2 GB. `gemumasuta.bookshelf.reader.memory` changes the limit of the second process.
- **Temporary disk**: there are never more than four copies of a book in the temporary directory, 1.3 GB with the largest books, however many are waiting. The reader may use 256 MB beside them, and the pieces that are arriving 32 MB for each game master who is sending. 2 GB are plenty. What a killed process left behind is cleared at the next start.
- **Database**: a book of 500 pages takes about 17 MB of the database. A full shelf of 40 such books is about 700 MB. The migration switches on the extensions `unaccent` and `pg_trgm`, which come with PostgreSQL. The user of the application needs no superuser for that, but has to own the database or have the right `CREATE` on it.

After the deployment, add a book, open it in the middle and look something up in it.
A restart during the reading only makes it pause.

## Sleeping

The service sleeps on Railway when it has sent nothing for 5 to 10 minutes, and everything it sends to the database counts.
This is switched on at Railway itself (`sleepApplication`, called "Serverless" there) and not in `railway.json`, so nobody sees it in the repository.
So nothing in it may ask the database at short intervals: no timers of less than an hour, and no connections that are kept alive.
While a book is read every page is stored, which keeps the service awake until the book is done.
Waking is a start: reading goes on after the last page that was stored, after at most 2 minutes when the turn of the reader that is gone has not run out, and what is cleaned up every hour is done at once.
Somebody has to open Gemumasuta for that, because the service does not wake by itself.

## Every time after that

A push to `main` is tested by GitHub.
Railway then deploys the backend when it changed, and the last job of "Frontend CI" the frontend.
Railway waits for all of them, so a failed deployment of the frontend, for example with an expired Cloudflare token, holds back the backend too.
Each deployment of the backend interrupts it for some seconds, so avoid the evening of a game. The players' screen reconnects by itself.
The frontend arrives first, and the backend some minutes later.
A change that needs both sides must keep working in between. The new frontend must cope with an old backend that answers 404 to what it does not know yet.

## Trying the connector

Cloudflare's bot protection must not challenge `/mcp`, `/oauth2/*` and `/.well-known/*`, because an assistant cannot solve a challenge.
Exempt these paths from it before trying.

1. Run `curl -i -X POST https://www.gemumasuta.com/mcp`. It must answer `401`, with `resource_metadata="https://www.gemumasuta.com/.well-known/oauth-protected-resource/mcp"` in `WWW-Authenticate`. If another address stands there, `PUBLIC_ADDRESS` is wrong. If a page of HTML comes back, Cloudflare answered instead of the backend.
2. In Gemumasuta, open "My AI" and follow the steps under "In your own assistant" in Claude. Do the same in ChatGPT and in Claude Code.
3. Ask Claude for a scene for one of your stories. Open the link it answers with, and keep the scene.
4. Remove the connection in Gemumasuta. Claude must then ask to connect again.

The backend has to reach `claude.ai` and `chatgpt.com`, where the assistants publish who they are. When it cannot, connecting ends with "This connection couldn't start", and the log says why.

To try the same locally, start the backend with the profile `local` and run `REAL_API=http://localhost:8080 E2E_PORT=3000 pnpm e2e real-connect` in `frontend/`.
The port has to be the one in `gemumasuta.identity.public-address`.

## Still open

| What | Why it can wait |
|---|---|
| Deleting an account | Only invited people have one. It must exist before `INVITED_EMAILS` becomes `*`. It has to take the books off the shelf one by one, as removing a book does, so that files without an owner are deleted |
| Reading books again | Only needed when a later version recognises more on a page than this one |
