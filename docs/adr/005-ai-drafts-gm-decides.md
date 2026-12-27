# 005 - The AI drafts and the GM decides

**Status**: Accepted, 2026-12-25

## Context
The GM reads generated text aloud, so it must be complete, and it must never change the story behind their back.

## Decision
`assistant` answers drafts and stores only its usage count.
The GM keeps a draft through the ordinary endpoints of `world`, `script` and `play`.
The AI receives the whole world and what has happened, not an extract, with user text passed as data.
The provider sits behind a port. The first adapter is Google Gemini through Spring AI, for which a key already exists.
Since [016](016-game-masters-bring-their-own-ai.md) each game master brings their own key, for Gemini or OpenAI.

## Consequences
- Without a key, everything but drafting still works.
- Automated tests use a fake, so prompt quality needs checking with real calls.
- What a GM's own assistant suggests follows the same rule, see [012](012-assistants-come-to-us.md).
