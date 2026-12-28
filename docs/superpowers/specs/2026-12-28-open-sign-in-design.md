# Open sign-in, with several providers for one account

**Status**: Approved, 2026-12-28

## Intent

Anyone may use Gemumasuta.
The invitation list existed because one key of the platform paid for everybody's writing help and portraits, and that key is gone, see [016](../../adr/016-game-masters-bring-their-own-ai.md).
Tabletop groups meet on Discord, so signing in with Discord joins Google and GitHub, and one account can have several of them.

Gabriel set `INVITED_EMAILS` to `*` on 2026-12-28, so the site is open already.
What protects an open site is therefore built first: the storage limit and deleting an account.

## Goals

- A GM signs in with Google, GitHub or Discord.
- A GM connects further providers to their account, and signs in with any of them to the same stories.
- A GM deletes their account by themselves, with everything in it.
- A GM's books take at most 2 GB.
- Everybody can read the privacy policy and the terms, signed in or not.
- The invitation list is gone from code, settings, tests, texts and documentation.
- A further provider that speaks OAuth 2.0 or OpenID Connect in the usual way needs one entry in the backend, and a name and mark in the frontend.

## Not goals

- Steam, Facebook, Apple and Twitch.
- Passwords or links by email.
- Merging two accounts that both exist.
- Discord bots, server roles or messages.
- Blocking single people. Nothing replaces the list for that.

## What would make it a failure

- Somebody gets into an account that is not theirs, by an email address or by a link they were sent.
- Somebody loses their last way to sign in while the account still exists.
- Something of a deleted account remains, or something of another GM goes with it.
- The privacy policy promises what the application does not do.

## Approaches

| Approach | Trade-off |
|---|---|
| **Everything, in one project** (chosen by Gabriel) | The largest step, but nobody ends up with two libraries, and the pages can promise deletion truthfully |
| Open first, and build the rest afterwards | Fastest, but deletions would be done by hand in the database and the storage |
| Discord and opening only | Smallest, but whoever uses two providers has two libraries, and merging them later is much harder |

## Signing in

`SignInProviders` gets `discord`, configured with `DISCORD_CLIENT_ID` and `DISCORD_CLIENT_SECRET` like the other two.
It asks for the scopes `identify` and `email`.
The subject is Discord's `id`, never the username, because usernames change.
The name is `global_name`, or `username` when there is none.

An email address is only shown and never decides anything.
An address the provider calls unverified (`email_verified` or Discord's `verified` is false) is not stored.
Nobody is refused for having none.

Accounts are still never matched by email address.

## Several providers for one account

The profile gets a section "Ways to sign in".

```
Ways to sign in
Use any of them to get to the same stories.

[Google]   nova@example.org          Remove
[Discord]  Nova                      Remove
[GitHub]                             Connect
```

- **Connect** starts with a POST that carries the CSRF token. It notes in the session which provider is being connected, for 10 minutes and for one attempt. Only then does the browser go to the provider. A plain link to `/oauth2/authorization/{provider}` never connects anything, so nobody can be tricked into connecting a stranger's sign-in.
- On return the provider is added to the account that started, and the GM lands on the profile with a confirmation.
- When that sign-in already belongs to another account, nothing changes, and the GM is told: "This Discord account already has stories of its own here. Sign in with it and delete that account first, if you want to connect it to this one."
- When it belongs to this account already, that counts as success.
- Whoever comes back too late, or with an attempt that was used already, is not signed in with it and opens no new account. They land on the profile, or on the sign-in page when they are signed out, and are asked to try again. So an attempt to connect stays recognisable after it has expired, for example by the `state` of the request.
- One account has at most one sign-in of each provider.
- **Remove** is not offered for the last one, and the server refuses it too, also when two removals arrive at the same time.
- Removing one signs nobody out.
- The name and email address of the account follow the sign-in connected first. When it is removed, the next oldest takes over. Signing in with another one changes neither, so they do not flip back and forth.

`identity.external_identity` gets the moment it was connected and what to show for it.
Existing rows count as connected when their account was created.

## Deleting an account

At the end of the profile stands "Delete account".
A dialog says what goes: stories, people, pictures, books, AI keys and connected assistants.
The GM types `delete` to confirm.

- `DELETE /api/me` removes the account, its ways to sign in, its assistant connections and every session of it, on all devices, in one transaction. The GM lands on the sign-in page.
- The same transaction publishes `AccountRemoved(GmId)`. It lives in `shared`, because `bookshelf` must not depend on `identity`. `ArchitectureTest` stays as it is.
- Each context removes what is its own, with `@ApplicationModuleListener` as in [007](../../adr/007-events-between-contexts.md):
  - `world` removes every campaign the way a single one is removed, which takes scripts, pins, evenings, battles and pictures along through the events that exist.
  - `bookshelf` takes every book off the shelf and gives up every upload the way it is done for one. A file that another GM also has stays.
  - `provider` removes keys and choices, `assistant` its daily use, `illustration` the painting allowance, `suggestion` what is waiting.
- Something that was still being written or painted at that moment must not remain either. How is left to the builder.
- The event log keeps no trace of the account once every context is done.
- Sessions are deleted in the transaction of the account. Spring Session's own repository uses a transaction of its own, so it does not do for this.
- Signing in again afterwards opens a new, empty account.
- Backups of the database keep the data until they expire. The privacy policy says so.

## Room for books

A GM has 2 GB for books, counted by the size of the files on the shelf and of those on their way.
A file counts in full for each GM who has it, so nobody learns that somebody else has it too.
It is checked where the limit of 40 books is checked, at the beginning and again when the book is put on the shelf.
Both limits hold.
A shelf that is already above it keeps its books, and only gets no new ones.
The books page shows how much is used, and the refusal says how much is free.

## Privacy policy and terms

`/privacy` and `/terms` are public pages in the style of the credits, linked from the sign-in page and the credits.
They are written in plain English.

The privacy policy says who runs the site and how to reach them, what is stored, why, where (Railway, Cloudflare), for how long, which cookies there are, and how to delete it.
It says that stories, and passages of the GM's books that belong to a question, go to Google or OpenAI only with the GM's own key.
It says that a connected assistant reads stories, and books only when the GM allows it.
It names Grafana if telemetry is switched on in production, and says how long backups are kept.
Every statement is checked against the code before it is published.

The terms cover: own copies of books only, nothing unlawful, no guarantee, and that the service may change or end.
Gabriel reads both before they go live. They are not legal advice.

The operator's name, country and contact address come from Gabriel.
Without them the two pages are not published.
Everything else goes live without waiting for them.

## Removing the invitation list

`GuestList`, `WithdrawnInvitations`, the setting `invited`, the check when tokens are renewed, the message "not invited" and their tests go.
What those tests also prove about ending sessions and connections moves to the tests of deleting an account.

Without `INVITED_EMAILS` the version that is running starts, but invites nobody: it signs everybody out and ends every connection of an assistant.
So the variable stays on Railway until the new version is up and nobody wants to go back to the old one, and is removed only then.

## Order

1. Room for books
2. Deleting an account
3. Several providers for one account
4. Discord
5. Removing the invitation list
6. Privacy policy and terms

The frontend arrives some minutes before the backend.
It must cope with a backend that does not know the new addresses and fields yet.

## Proof

- Domain rules have unit tests, and adapters tests against real PostgreSQL.
- One test fills an account in every context, deletes it, and looks for its id in every table, the event log included. A table added later without clean-up makes it fail.
- A test proves that a plain link connects nothing.
- Playwright covers connecting, removing, deleting, a full shelf and both pages, on a phone and a desktop.
- Discord is tried for real in production, and locally when a client secret is there.

## Documentation

A new record, 022, replaces the part of [010](../../adr/010-production.md) about invited people.
`contract.ts` follows.
The README is written for game masters, and what developers need moves to `docs/`.
`going-live.md` goes, because the site is live. What is still needed to run it moves to `docs/operations.md`.
The credits link to the public repository, `https://github.com/gdevxy/gemumasuta-app`.

## Left to the builder

Names of classes and addresses, the wording of messages where none is given, and how the note about connecting is kept in the session.
