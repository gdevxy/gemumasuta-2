# Scenery

The pictures behind the pages are modelled here and painted once with Blender's path tracer.
The application only ever loads the finished files from `frontend/public/scenes`, so nothing in this folder is shipped.

## Running it

Blender comes as a Python package and needs Python 3.13.

```
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python bpy==5.3.1 pillow
.venv/bin/python render.py tavern --quick --air evening-summer-clear
.venv/bin/python render.py all --publish
```

`--quick` paints a small, rough picture in a few seconds, for looking at while building, and keeps it apart in `out/quick/`.
Without `--air` whatever is missing in `out/` is painted, so a long run can be stopped and continued.
To paint a place again after changing it, delete its files in `out/` first.
It starts again by itself when the graphics driver gives up.
`--publish` converts everything in `out/` for the browser, and writes down where the lamps and fires are for the moving air above the picture.
`--lights` works those positions out again without painting.

## How it is made

| File | What it does |
|---|---|
| `air.py` | Time of day, season and weather, and which combinations exist |
| `kit.py` | Surfaces that age and take on rain and snow, shapes, plants, lamps, camera and fog |
| `sky.py` | Sun, moon, stars and clouds as a formula, and the light they throw |
| `develop.py` | Glow, exposure and colours |
| `contact_sheet.py` | Puts pictures side by side, for comparing them |
| `places/` | One file for each place, with a `build(kit)` |

Outdoor places exist in 52 airs, rooms in four times of day, and places without windows in one.
