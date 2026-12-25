# Going live

The browser talks to `www.gemumasuta.com`, a Cloudflare Worker that serves the frontend and passes `/api`, `/oauth2` and `/gemumasuta` on to the backend on Railway.
The reasons are in [decision 010](adr/010-production.md).

## The first time

Do the steps in this order: the frontend must not go live before the backend it needs.

1. **Keep a copy of the old database.** This version carries nothing over from version 1.
2. **Database**: create a new, empty PostgreSQL on Railway. Version 1's database cannot be reused, because its migration history is a different one.
3. **Backend**: create a service from this repository, on `main`. `railway.json` and the `Dockerfile` describe the rest.
   - Attach a volume, mounted at `/data`. The application refuses to start without one.
   - Set the variables below.
   - Give it the domain `gemumasuta-backend.up.railway.app`. With another domain, change `BACKEND_ORIGIN` in `edge/wrangler.toml`.
   - Turn on "Wait for CI", so that a failing build is never deployed.
4. **Check** that `https://gemumasuta-backend.up.railway.app/actuator/health` answers `UP`.
5. **Frontend**: add the secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to this repository on GitHub, then run the workflow "Deploy Frontend" by hand. Until the secrets exist that workflow fails, and the public site stays as it is.
6. **Sign in** at `https://www.gemumasuta.com`.

Google and GitHub need no change: the addresses they send people back to are the ones version 1 used.

## Variables of the backend

| Variable | Value |
|---|---|
| `DATABASE_URL` | `jdbc:postgresql://<host>:<port>/<database>`. Railway's own `DATABASE_URL` lacks `jdbc:` and contains the password, so build it from the parts |
| `DATABASE_USERNAME`, `DATABASE_PASSWORD` | |
| `INVITED_EMAILS` | Who may sign in, separated by commas. Nobody when it is missing, everybody with `*` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | The same as version 1. A provider without an id is not offered |
| `GEMINI_API_KEY` | Writing help and portraits. Everything else works without it |
| `AI_DAILY_CALLS_TOGETHER`, `PAINTINGS_PER_DAY_TOGETHER` | Optional. What everybody together may use in a day, 1000 and 100 by default |
| `PUBLIC_ADDRESS` | Optional. `https://www.gemumasuta.com` by default |
| `OTEL_JAVAAGENT_ENABLED` | Optional. `true`, together with the `OTEL_EXPORTER_OTLP_*` variables, sends telemetry to Grafana |

Somebody who signs in with GitHub is recognised only when their email address is public on their profile.

## Every time after that

A push to `main` is tested by GitHub.
Railway then deploys the backend when it changed, and "Deploy Frontend" the frontend.
A change that needs both sides must keep working while only one of them is live, because they do not arrive at the same moment.

## Still open

| What | Why it can wait |
|---|---|
| Deleting an account | Only invited people have one. It must exist before `INVITED_EMAILS` becomes `*` |
| Copies of the pictures | They exist only on the volume. Turn on Railway's volume backups |
