# 009 - A battleground is made of things in rooms

**Status**: Accepted, 2026-12-25

## Context
A map was a floor with six kinds of rectangles, drawn once for preparing and once more for playing.
Nothing on it could change during a fight.

## Decision
A piece keeps its kind, which says how it behaves, and may name a `Thing`, which says what it looks like.
A piece has at most one state, such as open, burning or destroyed, and each kind allows only some of them.
A room is a floor with a name that players may not have seen yet.
A battle changes its own copy of the map, never the prepared one.
A picture of a place can replace the drawn floor.

A room nobody has seen stays dark, also inside a hall that everyone has seen.
Walls and doors between dark rooms do show, because players may know the outline of a building.
The server removes from the table view whatever stands in an unseen room, whatever is yet to arrive, and every note.
A locked door looks closed.
A picture shows every room, so the table never learns its id and gets a copy with the unseen rooms painted over.

The app says what lies between two people.
It never says what that is worth in the rules, because the rules and the dice belong to the table.

## Consequences
- `script` and `play` now depend on `illustration`, and tell it through `PictureUsers` which pictures of places are still in use.
  The others are removed after a day.
- While a map has a picture its size is fixed, because the picture was cut to it.
- New things need a name in `Thing` and a drawing, and nothing else.
- Preparing, playing and the table share one drawing in `frontend/src/battleground`.
- Maps stored before have neither things nor rooms, and stay as they were.
