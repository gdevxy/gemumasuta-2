"""Paints the places of the game. See README.md.

    python render.py tavern --air evening-summer-clear --quick
    python render.py all
"""
import argparse
import concurrent.futures
import importlib
import json
import pathlib
import subprocess
import sys
import time

import bpy
from bpy_extras.object_utils import world_to_camera_view
from PIL import Image

sys.path.insert(0, str(pathlib.Path(__file__).parent))

import air as airs  # noqa: E402
from develop import develop  # noqa: E402
from kit import Kit  # noqa: E402

HERE = pathlib.Path(__file__).parent
PICTURES = HERE.parent / "frontend" / "public" / "scenes"
PLACES = {
    "street": airs.outdoors, "industrial": airs.outdoors, "open_road": airs.outdoors, "skyline": airs.outdoors,
    "village": airs.outdoors, "forest": airs.outdoors, "mountains": airs.outdoors,
    "interior": airs.indoors, "tavern": airs.indoors, "hall": airs.indoors, "clinical": lambda: [airs.Air("NIGHT")], "dungeon": lambda: [airs.Air("NIGHT")],
    "cemetery": airs.outdoors, "salon": airs.indoors, "flat": airs.indoors, "crypt": lambda: [airs.Air("NIGHT")], "club": lambda: [airs.Air("NIGHT")],
}
WIDE, HIGH = 1920, 1080
SIZES = {"": (WIDE, 58), "-medium": (960, 56), "-small": (480, 55)}
PATIENCE = 3


def prepare(quick):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    chip = bpy.context.preferences.addons["cycles"].preferences
    chip.compute_device_type = "METAL"
    chip.get_devices()
    for device in chip.devices:
        device.use = device.type == "METAL"
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    cycles = scene.cycles
    cycles.device = "GPU"
    cycles.samples = 32 if quick else 40
    cycles.adaptive_threshold = 0.08
    cycles.use_denoising, cycles.denoiser, cycles.denoising_use_gpu = True, "OPENIMAGEDENOISE", True
    cycles.max_bounces, cycles.diffuse_bounces, cycles.glossy_bounces, cycles.transparent_max_bounces, cycles.volume_bounces = 8, 4, 4, 16, 1
    cycles.sample_clamp_indirect, cycles.blur_glossy = 6.0, 0.6
    cycles.caustics_reflective = cycles.caustics_refractive = False
    scene.render.resolution_x, scene.render.resolution_y = (WIDE // 2, HIGH // 2) if quick else (WIDE, HIGH)
    return scene


def lights_of(kit, scene):
    """Where on the picture something burns or shines, in thousandths of its width, for whatever moves above it."""
    bpy.context.view_layer.update()
    found = []
    for kind, at, size in kit.marks:
        if kind == "window":
            continue
        spot = world_to_camera_view(scene, scene.camera, at)
        if not (0 < spot.x < 1 and 0 < spot.y < 1 and spot.z > 0):
            continue
        way = at - scene.camera.location
        hit, where, *_ = scene.ray_cast(bpy.context.evaluated_depsgraph_get(), scene.camera.location, way.normalized(), distance=max(way.length - size - 0.4, 0.01))
        if hit:
            continue
        reach = size / spot.z * scene.camera.data.lens / scene.camera.data.sensor_width * 1000
        found.append([kind, round(spot.x * 1000, 1), round((1 - spot.y) * 1000 * HIGH / WIDE, 1), round(reach, 1)])
    return sorted(found, key=lambda one: -one[3])[:10]


def model(place, air, quick):
    scene = prepare(quick)
    kit = Kit(air)
    return scene, kit, importlib.import_module(f"places.{place}").build(kit) or {}


def write_lights(place, air, out, kit, scene):
    (out / f"{place}-{air.name}.json").write_text(json.dumps(lights_of(kit, scene)))


def paint(place, air, out, quick):
    began = time.time()
    scene, kit, wishes = model(place, air, quick)
    out.mkdir(parents=True, exist_ok=True)
    name = f"{place}-{air.name}"
    raw = out / f"{name}.exr"
    scene.render.image_settings.file_format, scene.render.image_settings.color_depth = "OPEN_EXR", "16"
    scene.render.filepath = str(raw)
    built = time.time()
    bpy.ops.render.render(write_still=True)
    develop(raw, out / f"{name}.png", air, **wishes)
    raw.unlink()
    write_lights(place, air, out, kit, scene)
    print(f"{name}: built in {built - began:.0f}s, painted in {time.time() - built:.0f}s", flush=True)


def shrink(source):
    place, _, air = source.stem.partition("-")
    folder = PICTURES / place
    folder.mkdir(parents=True, exist_ok=True)
    picture = Image.open(source).convert("RGB")
    for ending, (wide, quality) in SIZES.items():
        picture.resize((wide, wide * HIGH // WIDE), Image.LANCZOS).save(folder / f"{air}{ending}.avif", quality=quality, speed=3)
    return f"{place}/{air}", json.loads(source.with_suffix(".json").read_text())


def publish(out):
    """Makes the files the page loads, and tells it where the lights are."""
    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        lights = dict(pool.map(shrink, sorted(out.glob("*.png"))))
    known = HERE.parent / "frontend" / "src" / "ui" / "atmosphere" / "lights.json"
    before = json.loads(known.read_text()) if known.exists() else {}
    rows = [f"  {json.dumps(key)}: {json.dumps(value)}" for key, value in sorted({**before, **lights}.items())]
    known.write_text("{\n" + ",\n".join(rows) + "\n}\n")


def missing(places, out):
    return [(place, air) for place in places for air in PLACES[place]() if not (out / f"{place}-{air.name}.json").exists()]


def persist(places, out, quick):
    """Paints whatever is missing in processes of their own, because the graphics driver sometimes takes one down."""
    failures = {}
    while todo := [(place, air) for place, air in missing(places, out) if failures.get((place, air), 0) < PATIENCE]:
        place, air = todo[0]
        airs_of_place = [name for other, one in todo if other == place for name in ("--air", one.name)]
        command = [sys.executable, __file__, place, *airs_of_place, "--out", str(out), *(["--quick"] if quick else [])]
        if subprocess.run(command).returncode:
            stuck = next((one for one in todo if one in missing(places, out)), None)
            failures[stuck] = failures.get(stuck, 0) + 1
            print(f"stopped, going on with what is missing: {len(missing(places, out))}", flush=True)
            time.sleep(10)
    if left := missing(places, out):
        sys.exit("could not paint " + ", ".join(f"{place}-{air.name}" for place, air in left))


def main():
    asked = argparse.ArgumentParser()
    asked.add_argument("places", nargs="+", help="names of places, or all")
    asked.add_argument("--air", action="append", help="only this one, such as night-winter-snow. Can be given more than once")
    asked.add_argument("--quick", action="store_true", help="small and rough, for looking at while building")
    asked.add_argument("--out", type=pathlib.Path, help="where to paint, out/ or out/quick/ when nothing is said")
    asked.add_argument("--lights", action="store_true", help="only work out again where the lights of finished pictures are")
    asked.add_argument("--publish", action="store_true", help="put what was painted into the frontend")
    chosen = asked.parse_args()
    places = list(PLACES) if chosen.places == ["all"] else chosen.places
    if chosen.quick and chosen.publish:
        asked.error("rough pictures are not for the page")
    out = chosen.out or HERE / "out" / ("quick" if chosen.quick else "")
    if chosen.lights:
        for place in places:
            for air in PLACES[place]():
                if (out / f"{place}-{air.name}.png").exists():
                    scene, kit, _ = model(place, air, chosen.quick)
                    write_lights(place, air, out, kit, scene)
    elif chosen.air:
        for place in places:
            for air in PLACES[place]():
                if air.name in chosen.air:
                    paint(place, air, out, chosen.quick)
    else:
        persist(places, out, chosen.quick)
    if chosen.publish:
        publish(out)


if __name__ == "__main__":
    main()
