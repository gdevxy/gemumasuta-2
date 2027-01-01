# Operations

What it takes to keep www.gemumasuta.com running.
A push to `main` deploys to production.

## How the parts hang together

The browser talks to `www.gemumasuta.com`, a Cloudflare Worker named `gemumasuta-edge`.
It serves the frontend and passes `/api`, `/oauth2`, `/gemumasuta`, `/mcp` and the two `/.well-known/oauth-*` addresses on to the backend.

| Part | Where | Described by |
|---|---|---|
| Frontend and Worker | Cloudflare | `edge/wrangler.toml`, deployed by the workflow "Frontend CI" |
| Backend, always one instance | Railway | `railway.json` and `Dockerfile` |
| Database, PostgreSQL | Railway | The migrations in `src/main/resources/db/migration` |
| Pictures and books | The private bucket `gemumasuta-pictures` on Cloudflare R2 | `application-production.yml` |

The reasons are in [decision 010](adr/010-production.md), for the bucket in [decision 011](adr/011-pictures-in-a-private-bucket.md), and for assistants in [decision 012](adr/012-assistants-come-to-us.md).

These are set outside the repository:

- **Railway**: the variables below, "Wait for CI", so that a failing build is never deployed, and sleeping, see [below](#sleeping).
  Telemetry, backups of the database and how long backups are kept are settings of Railway too, so look there for what holds now.
- **GitHub**, for Actions: the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, and the variable `BACKEND_ORIGIN` with the address of the backend on Railway, without a slash at the end.
  Without the variable the frontend is never deployed.
- **Cloudflare**: the bucket has no custom domain and no `r2.dev` access, because nobody may read it from outside.
  Its keys may read and write objects.
- **Google, GitHub and Discord**: each sends people back to `https://www.gemumasuta.com/gemumasuta/login/oauth2/code/<provider>`, with `google`, `github` or `discord` at the end.
  The address has to be registered there exactly like this.

## Variables of the backend

| Variable | Value |
|---|---|
| `DATABASE_URL` | `jdbc:postgresql://<host>:<port>/<database>`. Railway's own `DATABASE_URL` lacks `jdbc:` and contains the password, so build it from the parts |
| `DATABASE_USERNAME`, `DATABASE_PASSWORD` | |
| `R2_ACCESS_KEY`, `R2_SECRET_KEY` | The keys to the private bucket for pictures and books. The application refuses to start without them |
| `AI_KEYS_SECRET` | Encrypts the AI keys that game masters add. Make it with `openssl rand -base64 32`, and keep a copy in a safe place outside Railway. The application refuses to start without it |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Sign-in with Google. A way to sign in without an id is not offered, here and below |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Sign-in with GitHub |
| `DISCORD_CLIENT_ID`, `DISCORD_CLIENT_SECRET` | Sign-in with Discord |
| `AI_DAILY_CALLS`, `PAINTINGS_PER_DAY` | Optional. What one game master may use in a day, 240 and 40 by default |
| `AI_TEXT_MODEL`, `AI_IMAGE_MODEL` | Optional. Other Gemini models |
| `PUBLIC_ADDRESS` | Optional. `https://www.gemumasuta.com` by default |
| `OTEL_JAVAAGENT_ENABLED` | Optional. `true`, together with the `OTEL_EXPORTER_OTLP_*` variables, sends telemetry to Grafana. Before it is switched on, the privacy page (`frontend/src/features/legal/PrivacyPage.tsx`) has to say so |

`INVITED_EMAILS` is not used any more and can be removed once this version runs, but the version before invites nobody without it, so set it to `*` before going back to that version.

Nobody's writing help or portraits are paid for by the platform: each game master adds their own key for Gemini or OpenAI under "AI" in the menu.
When `AI_KEYS_SECRET` is lost or changed, no stored key can be opened any more, and everybody has to add theirs again.
Nothing else is lost, and the application still starts.

To try the keys to the bucket, set both in a terminal and run `./mvnw test -Dtest=LiveBucketTest -Dpictures.live=true`.

## What books need

Books need no variable of their own, but they need room on Railway and Cloudflare:

- **Bucket keys**: books lie in `gemumasuta-pictures` below `books/`, with the same keys.
  They must allow multipart uploads, which "Object Read & Write" does.
- **Bucket rule, needed**: the bucket must have a lifecycle rule that aborts incomplete multipart uploads.
  Cloudflare gives buckets one that does it after 7 days, so look whether it is still there, and set it to 8 days.
  The application ends its own uploads after 7 days, and the rule is for what it lost.
  Without the rule such pieces stay forever and take up storage.
  Commands that set the rules replace all of them, so name the ones you want to keep.
- **Memory**: a book is opened in a second process with at most 384 MB for its objects, about 500 MB altogether.
  There is never more than one: a book that arrives goes first, and reading goes on after it.
  Measured in the Docker image with 2 GB, while one book of 290 MB was read, another was added and somebody searched a full shelf without a pause: 550 MB at rest and 911 MB at most.
  Give the service 2 GB.
  `gemumasuta.bookshelf.reader.memory` changes the limit of the second process.
- **Temporary disk**: there are never more than four copies of a book in the temporary directory, 1.3 GB with the largest books, however many are waiting.
  The reader may use 256 MB beside them, and the pieces that are arriving 32 MB for each game master who is sending.
  2 GB are plenty.
  What a killed process left behind is cleared at the next start.
- **Database**: a book of 500 pages takes about 17 MB of the database.
  A shelf of 40 such books is about 700 MB.
  The migration switches on the extensions `unaccent` and `pg_trgm`, which come with PostgreSQL.
  The user of the application needs no superuser for that, but has to own the database or have the right `CREATE` on it.

One game master has room for 40 books and 2 GB, counted by the size of the files.
A restart while a book is read only makes the reading pause.

## What else an account may take up

- **Pictures**: 2 GB for portraits and places together, beside the 2 GB for books, counted as they are stored.
  Pictures from before this limit count as nothing.
  To see who has how much: `SELECT owner_id, count(*), sum(size) FROM illustration.picture GROUP BY owner_id ORDER BY 3 DESC NULLS LAST`.
- **Sessions**: 100 for each story and 500 for each account.

When a picture goes, its file is noted in `illustration.discarded` and deleted afterwards.
What could not be deleted is tried again every hour, and a note stays for up to about two hours after its picture was added.
Older notes mean that the bucket does not answer, and the log says why.
Books do the same in `bookshelf.discarded`, where `deleted` says that the files were deleted once already.

A portrait that nobody has, because the service stopped while it was given to somebody, counts as replaced after a day and is deleted a day later.

## Sleeping

The service sleeps on Railway when it has sent nothing for 5 to 10 minutes, and everything it sends to the database counts.
This is switched on at Railway itself (`sleepApplication`, called "Serverless" there) and not in `railway.json`, so nobody sees it in the repository.
So nothing in it may ask the database at short intervals: no timers of less than an hour, and no connections that are kept alive.
While a book is read every page is stored, which keeps the service awake until the book is done.
Waking is a start: reading goes on after the last page that was stored, after at most 2 minutes when the turn of the reader that is gone has not run out, and what is cleaned up every hour is done at once.
Somebody has to open Gemumasuta for that, because the service does not wake by itself.

## Every deployment

A push to `main` is tested by GitHub.
Railway then deploys the backend when it changed, and the last job of "Frontend CI" the frontend.
Railway waits for all of them, so a failed deployment of the frontend, for example with an expired Cloudflare token, holds back the backend too.
Each deployment of the backend interrupts it for some seconds, so avoid the evening of a game.
The players' screen reconnects by itself.

The frontend arrives first, and the backend some minutes later.
A change that needs both sides must keep working in between.
The new frontend must cope with an old backend that answers 404 to what it does not know yet.

Afterwards, `https://<the backend's address on Railway>/actuator/health` must answer `UP`.

## Going back

- **Frontend**: roll the Worker `gemumasuta-edge` back to its previous version in the Cloudflare dashboard.
- **Backend**: deploy the previous version again on Railway.
  First look at the migrations that came since, because they stay, and the older version has to live with the tables as they are now.
  With the version before several ways to sign in, signing in with a second way changes the name and address of the account, until the oldest way is used again.
  With the version before accounts could be deleted, a removal that is not finished is skipped with a warning, and goes on once the newer version runs again.
  With the version before pictures had a limit, files noted in `illustration.discarded` stay until the newer version runs again, and pictures added meanwhile count as nothing.
  With the version before scenes had pictures of a GM's own, the hourly clean-up deletes every one of them that is older than a day, and nothing brings them back.
  Run `UPDATE illustration.picture SET created_at = now() + interval '30 days' WHERE id IN (SELECT picture_id FROM script.scene)` before that version starts, and be back within 30 days.
  That version also drops the music of every story and scene it saves, and the portraits of the players of every story it saves.

## Search engines

The build writes `sitemap.xml`, `robots.txt` and a file for each public page from `frontend/src/app/addresses.ts`, see [decision 028](adr/028-search-engines-find-the-front-door.md).
Cloudflare can put its own rules for AI crawlers in front of `robots.txt`, and keeps ours below them.

In Google Search Console, `gemumasuta.com` is a property of the type "Domain", proven by a TXT record in the DNS at Cloudflare.
The sitemap to submit is `https://www.gemumasuta.com/sitemap.xml`.
After a change to these pages, "URL inspection" with "Test live URL" shows what Google sees.

## Trying the connector

Cloudflare's bot protection must not challenge `/mcp`, `/oauth2/*` and `/.well-known/*`, because an assistant cannot solve a challenge.
Exempt these paths from it before trying.

1. Run `curl -i -X POST https://www.gemumasuta.com/mcp`.
   It must answer `401`, with `resource_metadata="https://www.gemumasuta.com/.well-known/oauth-protected-resource/mcp"` in `WWW-Authenticate`.
   If another address stands there, `PUBLIC_ADDRESS` is wrong.
   If a page of HTML comes back, Cloudflare answered instead of the backend.
2. In Gemumasuta, open "AI" and follow the steps under "In your own assistant" in Claude.
   Do the same in ChatGPT and in Claude Code.
3. Ask Claude for a scene for one of your stories.
   Open the link it answers with, and keep the scene.
4. Remove the connection in Gemumasuta.
   Claude must then ask to connect again.

The backend has to reach `claude.ai` and `chatgpt.com`, where the assistants publish who they are.
When it cannot, connecting ends with "This connection couldn't start", and the log says why.

How to try the same locally is in [Development](development.md#commands).
