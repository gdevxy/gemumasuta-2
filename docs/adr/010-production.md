# 010 - One server, one front door, invited people only

**Status**: Accepted, 2026-12-25

## Context
Version 2 replaces version 1 in production.
One key pays for all writing help and portraits, and every account may use it.
Version 1 already runs behind a Cloudflare Worker, with its backend on Railway, and that has worked well.

## Decision
- The Worker and its address stay the same, so deploying it is the one moment version 2 takes over. The backend gets an address of its own, so version 1 stays intact until then.
- Only invited email addresses can sign in. When nobody is configured, nobody is invited. Withdrawing an invitation ends the sessions of that person.
- Besides the daily limit per game master there is one for everybody together.
- Sessions are rows in PostgreSQL. A visitor's session ends after 30 minutes without use, a signed-in one after 30 days.
- The public address is a setting. The backend ignores forwarded headers, since anyone can send them to its Railway address.
- Bodies over 10 MB are refused, also when they do not announce their size.
- Pictures stay files on disk, on a Railway volume. Without a volume the application does not start, because the pictures would vanish with the next deployment.

## Consequences
- A volume belongs to one instance, so there is only one, with a short interruption at each deployment. Live table updates and the limit on simultaneous requests assume a single instance as well.
- Sessions are serialised Java objects. After an upgrade that cannot read them, people sign in again instead of seeing errors.
- More than one instance would need shared storage for pictures behind the existing port, and a shared channel for table updates.
