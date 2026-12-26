# Pictures in a private bucket

**Status**: Approved, 2026-12-26

## Intent

Production runs in a container on Railway without a lasting disk, so pictures kept in a folder vanish with each deployment.
They move to Cloudflare R2, where only the backend can reach them.

## Goals

- In production, pictures live in the private R2 bucket `gemumasuta-pictures`, located in Western Europe.
- The backend signs in with `R2_ACCESS_KEY` and `R2_SECRET_KEY`, which already exist in production.
- The application refuses to start when the storage settings are incomplete, and says which one is missing.
- Local development and most tests keep using a folder.
- `PICTURES_DIRECTORY` and the Railway volume disappear from production and from its documentation.

## Not goals

- Pictures already stored in production are not moved.
- The addresses of pictures and who may open them do not change. Whoever has the random link can open a picture, because the players' screen has no sign-in.
- The browser never talks to R2.

## Constraints

- `PictureFiles` stays the only port, and the domain stays plain Java.
- A missing picture is "not found". A refused or unreachable store is an error, never "not found".
- Deleting a picture that is already gone does nothing.
- The R2 adapter is tested against a real S3-compatible store in Docker.
- Keys never enter the repository or the logs.

## Approaches

| Approach | Trade-off |
|---|---|
| **Private bucket, served by the backend** (chosen) | Every picture passes through the backend, as it does already. Same as Axonia |
| The public bucket of version 1 | Less to set up, but everything in it is public through `cf.gemumasuta.com` |
| Signed links straight to R2 | Less traffic for the backend, but links expire and are hard to cache |

## Outside the code

- Create `gemumasuta-pictures` on Cloudflare in Western Europe, without a jurisdiction, without a public domain and with `r2.dev` access off.
- Make sure the existing keys may read and write objects in it.

## Documentation

- A new decision record replaces the decision in 010 to keep pictures on a volume.
- `docs/going-live.md` describes the bucket and its two variables instead of the volume.

## Left to the builder

- How the settings are shaped, and the timeouts of the R2 client.
