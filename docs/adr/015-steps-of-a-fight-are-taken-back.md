# 015 - Steps of a fight are taken back from stored states

**Status**: Accepted, 2026-12-27. Extends [013](013-fights-differ-by-data.md).

## Context
A game master taps the wrong opponent in the middle of a round, and nobody wants to repair five damage tracks by hand.
Hurting many at once with one area makes a mistake more expensive.

## Decision
Every command that changes a battle first stores the state before it, with a few words that say what was done.
Undo puts that state back and removes the step, so asking again goes one further back.
The last 50 steps are kept in `play.battle_step`, and all of them go when the fight ends.
Storing inverse commands was rejected, because each new command would need a correct opposite.
The app sends what it means to take back, so a second device never undoes something it has not seen.
There is no redo, since doing it again is one tap.

Combatants have a side of their own instead of one derived from being a player, so somebody of the story can fight for either side.
Areas are part of the battle only once they are left on the map.
Until then they are aimed on the game master's device, and the server learns just who was hurt.
Damage from an area never passes on to a squad outside it.
The table learns of an area once its middle lies in a place the players see.
Which shapes are offered, and how large they usually are, is data of the game.

## Consequences
- A new command can be undone without any extra code, as long as it goes through `BattleService.change`.
- The history survives a reload and works from another device.
- Undo moves the version of the battle forward, so the table follows like after any other change.
- A step uses the stored form of a battle, so fields added later must stay optional there too.
- The app says who is inside an area and whether a wall stands between, and leaves the ruling to the game master.
