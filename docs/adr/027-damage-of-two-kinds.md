# 027 - Damage of two kinds

**Status**: Accepted, 2026-12-29. Extends [013](013-fights-differ-by-data.md) and the blocks of [025](025-a-game-is-a-file-of-blocks.md).

## Context
Until now a track only knew how much somebody has suffered.
Some games mark the same boxes with a lighter and a graver kind, and somebody is out only when all of them are grave.
Some also have a track that is worn down without anybody falling over.

## Decision
- A `DamageTrack` may have `grades`: what the game calls the two kinds, and whether the lighter one is halved. Without them it works as before.
- A track says whether it `decides`. Only those that do make somebody hurt, badly hurt or out, and the players learn nothing about the others.
- `damage` stays the number of marked boxes, and `grave` says how many of these are of the graver kind. So whoever only reads `damage` is never wrong about how full a track is.
- Every point marks an empty box. When none is empty, a point of either kind turns a lighter box into a graver one, and what is left after that is lost.
- Somebody is badly hurt when all boxes are marked, and out when all are grave.
- What somebody spends themselves is of the lighter kind and never halved. Healing names its kind, is never halved, and empties only boxes of that kind.
- The server halves, not the app, so that every device counts alike.
- In a squad, what is left of a blow goes on to the nearest as before. It keeps its kind and is not halved a second time. Nothing goes on from a track that does not decide, or when somebody spends.
- A track with two kinds refuses a bare level, and a track with one kind refuses the graver kind and spending. Guessing would change a fight without anybody noticing.
- The rules files get a block for it, `gradedBoxes`, with an amount for the number of boxes.

## Consequences
- A stored fight from before has neither `grades` nor `grave`, and goes on as it was.
- The app repeats the rule to say what a blow will do before it is sent, and to show it at once. The answer of the server replaces that.
- What the app says beforehand counts only the people who are hit, and not what goes on to the rest of a squad. No game with such boxes has squads today, and a full member of a squad can still be hit, so that the server decides.
- All new fields of the contract are optional, because the two sides are deployed separately.
- Taking back a step needs no code of its own, and its description names the kind.
- A game with three kinds, or with another order of marking, needs a new decision.
