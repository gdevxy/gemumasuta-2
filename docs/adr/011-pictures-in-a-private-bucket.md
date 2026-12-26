# 011 - Pictures live in a private bucket

**Status**: Accepted, 2026-12-26. Replaces the decision in [010](010-production.md) to keep pictures on a volume

## Context
The backend runs in a container without a lasting disk, so files in it vanish with every deployment.
Version 1 kept its pictures in a Cloudflare R2 bucket that everybody could read.

## Decision
- In production, pictures live in the R2 bucket `gemumasuta-pictures`, located in Western Europe. It has no public address, and only the backend holds its keys.
- The browser never talks to R2. The backend passes every picture on, at the same addresses as before.
- Whoever has the random link to a picture can open it, because the players' screen has no sign-in.
- Without both keys the application does not start.
- Local development and tests keep pictures in a directory, behind the same port.

## Consequences
- Deployments no longer need a volume, and pictures no longer limit the backend to one instance.
- When R2 cannot be reached, each attempt to reach it ends after 20 seconds with an error. A failed upload takes up to twice as long, because it also cleans up. Everything else keeps working.
- The database's backups do not contain pictures. A lost bucket means lost pictures.
