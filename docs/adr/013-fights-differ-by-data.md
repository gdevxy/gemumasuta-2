# 013 - What a fight looks like is data of the game

**Status**: Accepted, 2026-12-26. Extends [003](003-games-are-data-plus-rules.md), now [025](025-a-game-is-a-file-of-blocks.md).

## Context
Fifth Edition and Draw Steel count damage down from one number, let sides alternate, measure in feet or squares, and take place in taverns and caves.
The first two games shared all of that by accident, so it was written into the code.

## Decision
`GameSystem` carries a `Battlefield`: the measure of a square, the known conditions, the scenery, and the pool the game master spends from.
A damage track without steps is a pool, and every track says when its owner is visibly in trouble.
`CombatProfile` says which die decides the initiative, whether creatures of a kind roll together, and how many squares somebody takes.
Scenery is named in `ruleset` by plain words, because `script` owns the enums and may not know the games.
A test keeps the two in step.
Conditions are free text with suggestions, so the game master is never stopped by a missing one.
Where sides alternate, the server says whose side is next, and accepts any other choice.

## Consequences
- The map editor, the AI and a game master's own assistant offer only what belongs to the game.
- A stored fight keeps the profile it began with, and fields added later are optional in storage.
- A third fantasy game reuses the scenery as it is.
