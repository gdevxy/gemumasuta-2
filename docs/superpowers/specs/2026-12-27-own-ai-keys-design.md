# Your own AI for pictures and writing

**Status**: Approved, 2026-12-27

## Intent

Gemumasuta should not have to provide AI itself.
Today one Gemini key on the server pays for everybody's portraits and writing help.
Each GM brings their own instead, and chooses how: with a key that the provider bills, or with the subscription they already pay for.
After trying it, one page called "My AI" and one choice for all portraits replaced the choice per picture on 2026-12-27.
This is the second project announced in [Connecting your own assistant](2026-12-26-claude-connector-design.md).

## Goals

- A GM adds a key for Gemini, for OpenAI, or for both, and removes or replaces it at any time.
- With both, the GM chooses which one paints and which one writes.
- A GM without a key copies the description of a person, has the picture made in the Gemini app or ChatGPT, and uploads it as the portrait.
- The key of the platform and the limits shared by everybody are gone.
- A third provider means one more adapter, and no change to the domain.

## Not goals

- Using a Gemini or ChatGPT subscription from inside Gemumasuta. Google has no general way to do it, and OpenAI admits selected partners only.
- Portraits that ChatGPT delivers through its connection. OpenAI does not say whether pictures it made itself can be passed on, so that needs a trial of its own.
- Painting pictures of places. They are uploaded, as before.
- Choosing a model. Each provider has one for writing and one for painting, set in the configuration.

## What would make it a failure

- A key can be read again, by the GM, in a log, in an error or in a copy of the database.
- One GM's key pays for another GM.
- A GM without a key meets a button that can only fail.

## Approaches

| Approach | Trade-off |
|---|---|
| **One common interface with an adapter per provider** (chosen by Gabriel) | Stories go only to the provider the GM chose. Each provider needs an adapter and tests |
| A gateway such as OpenRouter | One adapter for everything, but every GM needs an account with one more company, which sees their stories |

## How it works for the GM

```
My AI                                         (in the menu, with a recap of what is set up)

In Gemumasuta: your own key paints and writes here, and each use is billed

Gemini    key ending in 4f2a    [ Replace ] [ Remove ]
OpenAI    not connected         [ Add a key ]

Paint with   (*) Gemini  ( ) OpenAI
Write with   (*) Gemini  ( ) OpenAI

In your own assistant: Claude or ChatGPT suggests stories, paid by your subscription

Claude    connected today         [ Remove ]
Connect another assistant

On a person:  [ Paint a portrait ]  [ Upload a picture ]
```

- A key is tried when it is added. One that the provider refuses is not kept, and the GM is told why.
- The page says that the provider bills each use, apart from any subscription, and links to where keys are made.
- "Paint a portrait" uses the choice made under "My AI" and asks nothing.
- A portrait is shown in its own proportions. Only extreme pictures get blurred sides.
- The first key added is used for both painting and writing. The choice appears once there are two.
- Removing a key that is in use hands its work to the other one, if there is one.
- "Copy the description" gives the same text that the painter gets.
- An uploaded portrait may be a JPEG or a PNG of up to 8 MB. It is redrawn like pictures of places, which removes what is hidden in the file.
- Without a key, painting and writing help lead to "My AI" instead of failing.
- When a provider refuses a key later, or its credit is used up, the message says so and names the provider.

## Rules

- Keys are encrypted with a secret that lives outside the database, and are bound to their GM and provider, so that a copied row is useless elsewhere.
- Only the last four characters are ever shown.
- Production refuses to start without the secret.
- Deleting an account, once that exists, deletes its keys.
- The daily limits for each GM stay, as protection against surprises on their bill. The limits together go.

## Consequences

- Invited GMs lose painting and writing help until they add a key. Everything else works as before.
- `GEMINI_API_KEY`, `AI_DAILY_CALLS_TOGETHER` and `PAINTINGS_PER_DAY_TOGETHER` disappear from production, and the secret for the keys is added before the deployment.

## Left to the builder

Where keys live among the contexts, the exact words on the screen, and the order of the work.
A decision record covers the first.
The limits that stay and the hand-over after removing a key are the builder's proposals.
