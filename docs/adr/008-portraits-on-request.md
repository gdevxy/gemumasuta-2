# 008 - Portraits are painted on request

**Status**: Accepted, 2026-12-25

## Context
The prototypes' rendered silhouettes looked like pieces of wood, and official artwork needs the publishers' permission.

## Decision
`illustration` paints a portrait from what the GM wrote about a person and from the game's visual direction, only when asked, because each picture costs money.
A person without a portrait gets a typographic card, never a stand-in face.
Files sit behind a storage port, on disk for now.

## Consequences
- Portraits of one game share a look without copying anyone's art.
- Whose key pays for a picture, and how to get a portrait without one, is decided in [016](016-game-masters-bring-their-own-ai.md).
- Where files live in production is decided in [011](011-pictures-in-a-private-bucket.md).
