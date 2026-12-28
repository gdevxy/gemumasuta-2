# 010 - One server, one front door, invited people only

**Status**: Accepted, 2026-12-25. The invitations are replaced by [022](022-anyone-may-come-in.md)

## Context
Version 2 replaces version 1 in production.
One key pays for all writing help and portraits, and every account may use it.
Version 1 already runs behind a Cloudflare Worker, with its backend on Railway, and that has worked well.

## Decision
- The Worker and its address stay the same, so deploying it is the one moment version 2 takes over. The backend gets an address of its own, so version 1 stays intact until then.
- Only invited email addresses can sign in. When nobody is configured, nobody is invited. Withdrawing an invitation ends the sessions of that person. Replaced by [022](022-anyone-may-come-in.md): anyone may sign in.
- Besides the daily limit per game master there is one for everybody together. Replaced by [016](016-game-masters-bring-their-own-ai.md): game masters bring their own keys, and only the limit for each of them stays.
- Sessions are rows in PostgreSQL. A visitor's session ends after 30 minutes without use, a signed-in one after 30 days.
- The public address is a setting. The backend ignores forwarded headers, since anyone can send them to its Railway address.
- Bodies over 10 MB are refused, also when they do not announce their size.
- Pictures stay files on disk, on a Railway volume. Replaced by [011](011-pictures-in-a-private-bucket.md): they live in a private bucket.

## Consequences
- Live table updates and the limit on simultaneous requests assume a single instance, so there is only one, with a short interruption at each deployment.
- Sessions are serialised Java objects. After an upgrade that cannot read them, people sign in again instead of seeing errors.
- More than one instance would need a shared channel for table updates.
- Assistants of game masters come in through the same front door, see [012](012-assistants-come-to-us.md).
