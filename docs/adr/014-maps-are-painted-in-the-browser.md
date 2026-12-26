# 014 - Maps are painted in the browser

**Status**: Accepted, 2026-12-26. Extends [009](009-living-battleground.md).

## Context
Battlegrounds were drawn as flat shapes, which looked like a plan and not like a place.
Pictures made in advance would look better, but every size, state and combination of things would need its own, and light could not fall on them.

## Decision
`frontend/src/battleground/stage` builds a map out of simple solid shapes and paints it with three.js, seen from above with a slight lean.
Many slightly different lights are added up, which gives soft shadows and light that stops at walls.
The result is an ordinary picture.
Nothing is computed while nothing changes, and what moves (flames, water, explosions) lies above it as strips painted once.
Tokens, names and the grid stay SVG, so they remain sharp, reachable by keyboard and readable by screen readers.

Paranoia keeps its drawn maps, because that is its face.
Computers without a graphics chip, or where painting takes too long, show drawn maps for every game.
Browser tests run on such a computer, so they cover the drawings, and painted maps are judged by eye.

## Consequences
- A new thing needs a name in `Thing`, a build in `stage/things.ts` and a drawing.
- Changing a map paints it again: a first impression at once, the finished picture a moment later.
- three.js is loaded only where a map is shown.
- The backdrops of the fantasy games were painted once from the same shapes, and are stored in `public/scenes`.
