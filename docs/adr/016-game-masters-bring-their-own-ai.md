# 016 - Game masters bring their own AI

**Status**: Accepted, 2026-12-27. Replaces the one key of the platform in [005](005-ai-drafts-gm-decides.md) and [008](008-portraits-on-request.md), and the shared limit in [010](010-production.md).

## Context
One Gemini key on the server paid for everybody's portraits and writing help, so every invitation made the bill longer.
Some game masters have a key for Gemini, others for OpenAI, and some for neither.

## Decision
A new context, `provider`, keeps the keys of each game master and knows which one paints and which one writes.
A key is tried when it is added, and is kept only when its provider knows it.
Without a choice the oldest key does the work, and removing a key hands its work to the other one.
The choice holds for every portrait. Choosing again for a single picture was tried and removed on the same day, because it asked every time what had been decided already.

`provider` hands out clients that are ready to use, and never a key.
`assistant` and `illustration` ask for a client for a game master and a job, use it and close it, so a key cannot end up in their logs, errors or answers.
Of a key, only the last four characters are ever shown.

Keys are encrypted with AES-256-GCM before they are stored.
The secret, `AI_KEYS_SECRET`, lives outside the database, so a copy of the database alone opens nothing.
Each key is bound to its game master and provider, so a row copied to somebody else does not open either.
The application refuses to start without the secret.

A gateway such as OpenRouter was rejected.
It needs only one adapter, but every game master would need an account with one more company, which would see their stories.

The limits for everybody together are gone, because nobody pays for anybody else.
The daily limits for each game master stay, as protection against surprises on their bill.

Without a key, a person's description can be copied and a picture made elsewhere can be uploaded as the portrait.
A story keeps at most 500 pictures of people, those replaced within the last day included, so that nobody fills the storage.

## Consequences
- A story goes only to the provider its game master chose.
- When the secret is lost or changed, no stored key opens any more. They count as missing, everything else works, and every game master adds their key again.
- Deleting an account, once that exists, must delete its rows in `provider.api_key` and `provider.wish` too.
- A third provider needs a value in `AiProvider` with its advice for a key that may not do something yet, a `ClientFactory`, an `AiClient` and its settings, plus its name and link in the frontend. No other context changes.
- Whether a provider still accepts a key shows only when it is used. The message then names the provider and the cause.
- A key is called refused only when the provider says that the key itself is the problem. A key whose account must first be verified, or needs billing, is told so, because a new key would not help.
- The providers tell some of these cases apart only in the text of their answer. When they change it, the message becomes less exact, and nothing else breaks.
