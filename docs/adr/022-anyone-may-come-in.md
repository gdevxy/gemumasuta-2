# 022 - Anyone may come in

**Status**: Accepted, 2026-12-28. Replaces the invitations in [010](010-production.md).

## Context
People had to be invited because one key of the platform paid for everybody's writing help and portraits.
Since [016](016-game-masters-bring-their-own-ai.md) nobody pays for anybody else.
Tabletop groups meet on Discord, and whoever signs in with Google one day and with Discord the next expects the same stories.
What an open site still costs is storage, and whoever comes in must be able to leave again.

## Decision

**No list.**
Anyone signs in with Google, GitHub or Discord, and nothing replaces the list for keeping single people out.

**An email address decides nothing.**
It is only shown, and one the provider calls unverified is not stored.
People are recognised by the id their provider gives them, never by a username or an address, because both can change hands.
Two accounts are never matched by address, since that would open an account to whoever gets hold of the address.

**One account has several ways to sign in**, at most one of each provider, and the last one cannot be removed.
Name and address follow the way that was connected first, so they do not change with every sign-in.

**Connecting begins with a decision inside Gemumasuta.**
A POST with the CSRF token notes the attempt in the session, for ten minutes and for one use.
The attempt then travels in the stored request to the provider, so an answer is still recognised as an attempt to connect when it comes too late.
A plain link never connects anything, so nobody can be tricked into connecting a stranger's sign-in.
A sign-in that already has an account of its own stays there, and two accounts are not merged.

**Deleting is an event.**
The account, its ways to sign in, its connected assistants and its sessions on every device go in one transaction.
The same transaction publishes `AccountRemoved`, and each context removes what is its own, as in [007](007-events-between-contexts.md).
The event lives in `shared`, because `bookshelf` must not depend on `identity`.

**A shelf holds 2 GB**, beside the limit of 40 books.
Files on their way count too, and a file that somebody else also has counts in full, so nobody learns that it is shared.
A shelf that was already fuller keeps its books and gets no new ones.

**Pictures have 2 GB of their own**, portraits and places together, counted by the bytes that are stored.
Pictures from before the limit have no known size and count as nothing.
A picture that replaces another one needs room for both, because the old one stays for a day.
With less than 12 MB left nothing is painted, so that nobody pays for a portrait that cannot be kept.

**A story has at most 100 sessions, and an account 500.**
It is checked where a session is stored, so it holds for samples, for drafts of the AI and for suggestions too.
Whoever has more keeps them.

**Files go after the records, and never while a database connection is held.**
The storage can be slow, and an account can have many pictures, so waiting for it would leave no connection for anybody else.
A picture and the note that its file has to go change places in one short transaction, and the file is deleted afterwards.
The note stays until the file is gone and nobody can still be writing it, so whatever fails is repeated every hour.
Books have such notes too.

**Signing out leaves nothing in the browser.**
Everything the site keeps there goes, and every other open tab notices it and follows.
The browser also notes whose things it keeps, by the id of the account.
So a tab that was closed or asleep catches up, and whoever signs in after somebody who never signed out finds nothing of theirs.
Only the cache of the browser is out of reach, and the page about privacy says so.

Steam, Facebook, Apple and passwords were left out.

## Consequences
- Whoever opened two accounts before connecting them has to delete one of them first.
- Whoever loses access to all their ways to sign in loses the account, because there is no other proof of who they are.
- A context that stores something new for a game master has to remove it on `AccountRemoved`.
  A test looks for a deleted account in every table and fails when something is left.
- Whatever is new in the storage of the browser goes with the rest, because all of it is cleared and not a list of names.
- Contexts clean up after the transaction and not in it, so the last of it goes a moment later, also after a restart.
- `script` and `play` remove by owner as well as by story, so announcing it once more reaches what the removal of the stories missed.
- What a request that was running at that moment still stores goes when `identity` announces the removal once more, an hour later or at the next start after that.
  Until then only the id of the account is remembered.
- An event that every context dealt with is deleted, so the event log names nobody who left.
- Backups of the database keep a deleted account until they expire.
- A further provider that speaks OAuth 2.0 or OpenID Connect in the usual way needs one entry in the backend, and a name and mark in the frontend.
