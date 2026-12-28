# 021 - Scenes have an atmosphere, and their places are modelled

**Status**: Accepted, 2026-12-27. Extends [019](019-places-have-air.md).

## Context
Every mood had one or two pictures, whatever the hour or the season of the scene.
Some did not show what they were called: "Indoors" was a few blurred lamps.
Rain, snow and flames were drawn above them at spots written down by hand for each picture.

Painting a whole place in the browser, as is done for maps, would take a laptop many seconds for each page, and would still look worse than a picture that had minutes.

## Decision
A scene has an optional atmosphere: a time of day, and if known a season and the weather.
A room only asks for the time, and nobody is told a season that nobody chose.
Without one, the page picks a look that suits the place and stays the same for that scene.

The places are modelled in Python in `scenery/` and painted beforehand with Blender's path tracer, once for every atmosphere that can be seen there.
Blender is a tool for whoever changes the pictures.
The application, its build and its tests only know the finished files in `frontend/public/scenes`.

Only what can be seen is painted and offered:

- Outside, everything counts, which makes 52 pictures of a place.
- A room with windows has four, one for each time of day.
- A place without windows has one.

Snow only falls in winter.
The page keeps the two together, and shows and keeps winter when an assistant asks for snow in another season.
The server stores what it is given, because this is a matter of pictures and not of the story.

What moves stays above the picture, as 019 decided.
It now follows the atmosphere, and the spots of lamps and fires come from the model itself, in `frontend/src/ui/atmosphere/lights.json`.

Paranoia keeps its drawn posters, which have no weather.

A game master can bring a picture of their own instead, which the scene then shows everywhere.
It belongs to the scene and not to its text, so whoever only writes, such as an assistant, can neither set nor lose it.
Nobody knows what it shows, so it has no atmosphere to choose, and only dust moves in front of it.
A scene only accepts a picture of a place from its own story, and leaves any other out without refusing the words.

## Consequences
- A new place is one file in `scenery/places`, and all its variations come with it.
- Changing a place means painting it again, which takes a graphics chip about a minute for each picture.
- The repository carries several hundred pictures. Each comes in three sizes: a page loads one large one, cards a medium and tiles a small one.
- A test fails when an atmosphere can be chosen that has no picture.
- How it looks is judged by eye.
