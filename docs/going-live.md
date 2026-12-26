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
| `R2_ACCESS_KEY`, `R2_SECRET_KEY` | The keys to the private bucket for pictures. The application refuses to start without them |
| `INVITED_EMAILS` | Who may sign in, separated by commas. Nobody when it is missing, everybody with `*`. Whoever is removed is signed out, and their assistants lose access |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | The same as version 1. A provider without an id is not offered |
| `GEMINI_API_KEY` | Writing help and portraits. Everything else works without it |
| `AI_DAILY_CALLS_TOGETHER`, `PAINTINGS_PER_DAY_TOGETHER` | Optional. What everybody together may use in a day, 1000 and 100 by default |
| `PUBLIC_ADDRESS` | Optional. `https://www.gemumasuta.com` by default |
| `OTEL_JAVAAGENT_ENABLED` | Optional. `true`, together with the `OTEL_EXPORTER_OTLP_*` variables, sends telemetry to Grafana |

Somebody who signs in with GitHub is recognised only when their email address is public on their profile.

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
2. In Gemumasuta, open "Connect your assistant" and follow its steps in Claude. Do the same in ChatGPT and in Claude Code.
3. Ask Claude for a scene for one of your stories. Open the link it answers with, and keep the scene.
4. Remove the connection in Gemumasuta. Claude must then ask to connect again.

The backend has to reach `claude.ai` and `chatgpt.com`, where the assistants publish who they are. When it cannot, connecting ends with "This connection couldn't start", and the log says why.

To try the same locally, start the backend with the profile `local` and run `REAL_API=http://localhost:8080 E2E_PORT=3000 pnpm e2e real-connect` in `frontend/`.
The port has to be the one in `gemumasuta.identity.public-address`.

## Still open

| What | Why it can wait |
|---|---|
| Deleting an account | Only invited people have one. It must exist before `INVITED_EMAILS` becomes `*` |
