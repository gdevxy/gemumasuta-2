# 019 - Places have air

**Status**: Accepted, 2026-12-27. Extends [014](014-maps-are-painted-in-the-browser.md).

## Context
Painted maps showed solid things in clean light, but nothing between them.
A wet street did not mirror its neon, metal looked like plastic, every place had the same colours, and only flames and water moved.
Ready-made skies, textures and particle libraries would have to be downloaded, and a moving 3D scene would keep a laptop busy all evening.

## Decision
What a place feels like is worked out once from what the map already says, in `frontend/src/battleground/air/weather.ts`: the hour, the look, what falls, what floats, how misty it is and which squares have a roof.
It needs no new field in the contract, and the same map always has the same weather.
When in doubt a square counts as roofed, because a dry street looks better than rain in a bedroom.

The still picture stays a sum of many samples, as 014 decided, so it can afford more:

- A sky or a ceiling is a formula that every shiny surface looks up.
- What stands on a floor is painted once as its mirror image, which wet and polished floors look up with a jitter that grows with their roughness.
  In rain every light in it is drawn out towards the viewer, and small waves break it up.
- Each sample lights one thin slice of air at another height, which adds up to haze with shadows in it.
  It counts only close to a lamp, because haze everywhere takes the blacks out of a night.
- Leaves, cloth, wax and snow let some light through.
- The finished sum gets a glow around what is truly bright and the colours of its look.
  Bright fire turns yellow and never pink.

What moves is one small transparent canvas above the still, in `air/layer.ts`: weather, flames, smoke, embers, light around crystals and the shadows of clouds.
Its graphics chip works out every place from the time alone, so the processor only says what time it is.
It draws at most 30 times a second, stops in hidden tabs and out of sight, and holds still for people who prefer less motion.
It appears after the ground does, and a map without it is simply calm.
A map has one such canvas from its first weather until it leaves the page, and `air/hang.ts` looks after it.
When something on the map changes, for example during a drag in the editor, the same canvas is told of the new map and nothing is prepared anew.
When the browser drops its drawing surface it is made again a second later, unless the map has left in the meantime.

Rooms the players have not seen send nothing to the table: no rain, no embers, no mist and no light on the mist.
This is decided where the particles are placed, not by covering them.

Paranoia and computers without a graphics chip keep their drawn maps, without weather.
A picture brought by the game master gets embers and smoke from what burns, but no weather, because nobody knows what it shows.

## Consequences
- A new ground or light may need a line in `weather.ts`, and a new moving thing a kind in `particles.ts` and in the shader.
- The rules for weather, roofs and unseen rooms are pure and tested; how it looks is still judged by eye on a real graphics chip.
- A finished picture takes up to about half as long again as before.
- The time the graphics chip needs to get ready does not count towards the limit for painting, so a first visit also ends with the full picture.
- Pages that will probably show a map call `useMapAhead`, which gets the chip ready early.
- The solid world and the air in it share one way of blending, because graphics chips prepare each combination anew and a first visit would wait for it.
- Two drawing surfaces exist while a map is shown, one for painting and one for the air.
  The one for painting is shared by all maps and stays for the next one, that for the air is given back with its map.
- Pages without a map have air too, in `frontend/src/ui/atmosphere`: one small shader over the still picture and under the veil, without three.js. It rests while a painted map or a dialog is in sight.
