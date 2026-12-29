"""A gallery after closing: tall windows, large dark paintings, and one group of chairs by the only lamp that is still lit."""
import math

import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageFilter

import sky
from places import indoors, parlour
from places.indoors import Pieces, frame
from places.oldworld import billows

LEFT, RIGHT, NEAR, FAR, HIGH = -4.6, 4.4, -3.4, 11.4, 5.6
WINDOWS = (0.6, 3.9, 7.2, 10.2)
SILL, HEAD, WIDE = 0.35, 4.3, 1.5
CHAIRS = Vector((0.25, 4.6, 0))
SKY = {"MORNING": 2.0, "DAY": 2.2, "EVENING": 2.2, "NIGHT": 2.4}


def build(kit):
    time = kit.air.time
    sky.hang(kit, sun={"MORNING": -72, "DAY": -66, "EVENING": -78, "NIGHT": -58}[time], glow=(0.035, 0.024, 0.02), clouds=0.35)
    indoors.outside(kit, {"MORNING": 7, "DAY": 5, "EVENING": 9, "NIGHT": 8}[time], SKY[time])
    use = _surfaces(kit)
    _room(kit, use)
    _windows(kit, use)
    _garden(kit)
    _paintings(kit, use)
    _circle(kit, use)
    _guests(kit, use)
    kit.fog({"DAY": 0.0022, "MORNING": 0.004, "EVENING": 0.004}.get(time, 0.005), size=(RIGHT - LEFT - 0.1, FAR - NEAR - 0.1, HIGH - 0.1), at=((LEFT + RIGHT) / 2, (FAR + NEAR) / 2, 0.02))
    kit.camera((0.75, -2.6, 1.6), (-0.1, 8, 1.8), lens=25)
    return {"key": {"NIGHT": 1.25, "EVENING": 0.72, "MORNING": 0.6, "DAY": 0.62}[time], "glow": 0.35, "colour": 0.78}


def _surfaces(kit):
    return {
        "wall": kit.surface("gallery wall", "#25221f", "#191715", pattern="plaster", rough=0.8, bump=0.15, grime=0.4, sheltered=True),
        "panel": kit.surface("gallery panelling", "#1d1b19", "#121110", rough=0.42, bump=0.1, grime=0.5, sheltered=True),
        "plaster": kit.surface("gallery ceiling", "#5f584d", "#443f37", pattern="plaster", rough=0.9, bump=0.2, grime=0.6, sheltered=True),
        "floor": kit.surface("parquet", "#4d3322", "#26170f", pattern="wood", rough=0.3, bump=0.025, grime=0.4, sheltered=True),
        "gilt": kit.surface("gilt frame", "#a07a38", "#543c1a", rough=0.38, metal=0.9, bump=0.5, size=0.08, grime=1.0, sheltered=True),
        "marble": kit.surface("marble", "#cfc8ba", "#a79f90", rough=0.32, bump=0.05, grime=0.4, soft=0.15, sheltered=True),
        "wood": parlour.mahogany(kit),
        "brass": parlour.brass(kit),
    }


def _room(kit, use):
    long, middle = FAR - NEAR, (FAR + NEAR) / 2
    wide, centre = RIGHT - LEFT, (LEFT + RIGHT) / 2
    _herringbone(kit, use)
    kit.box((wide + 1, long + 1, 0.3), (centre, middle, -0.37), use["panel"], bevel=0)
    kit.box((0.3, long, HIGH), (RIGHT + 0.15, middle, 0), use["wall"], bevel=0)
    kit.box((wide + 0.6, 0.3, HIGH), (centre, NEAR - 0.15, 0), use["wall"], bevel=0)
    door = (0.2, 1.7, 3.1)
    for start, end in ((LEFT - 0.3, door[0] - door[1] / 2), (door[0] + door[1] / 2, RIGHT + 0.3)):
        kit.box((end - start, 0.3, HIGH), ((start + end) / 2, FAR + 0.15, 0), use["wall"], bevel=0)
    kit.box((door[1], 0.3, HIGH - door[2]), (door[0], FAR + 0.15, door[2]), use["wall"], bevel=0)
    _next_room(kit, use, door)
    kit.box((wide + 1, long + 1, 0.3), (centre, middle, HIGH), use["plaster"], bevel=0)
    trim = Pieces(3)
    walls = ((frame((RIGHT, FAR, 0), (RIGHT, NEAR, 0)), long, None), (frame((LEFT, FAR, 0), (RIGHT, FAR, 0)), wide, (door[0] - LEFT, door[1] / 2 + 0.16)))
    for wall, size, hole in walls:
        spans = [(0, size)] if not hole else [(0, hole[0] - hole[1]), (hole[0] + hole[1], size)]
        for start, end in spans:
            for high, deep, z in ((0.2, 0.05, 0.1), (0.05, 0.075, 0.215), (0.045, 0.07, 1.02), (0.07, 0.04, 0.965)):
                trim.add((end - start, deep, high), ((start + end) / 2, -deep / 2, z), wall, chamfer=0.012)
            count = max(1, round((end - start) / 0.95))
            each = (end - start) / count
            for index in range(count):
                x = start + (index + 0.5) * each
                for dx, dz, w, h in ((0, 0.31, each - 0.2, 0.03), (0, 0.86, each - 0.2, 0.03), (-each / 2 + 0.115, 0.585, 0.03, 0.55), (each / 2 - 0.115, 0.585, 0.03, 0.55)):
                    trim.add((w, 0.025, h), (x + dx, -0.012, dz), wall, chamfer=0.01)
    for side in (-1, 1):
        trim.add((0.16, 0.42, door[2] + 0.1), (door[0] + side * (door[1] / 2 + 0.08), FAR + 0.13, door[2] / 2 + 0.05), chamfer=0.02)
    trim.add((door[1] + 0.5, 0.46, 0.2), (door[0], FAR + 0.13, door[2] + 0.2), chamfer=0.03)
    parlour.crisp(trim.built(kit, use["panel"], "trim"))
    cornice = Pieces(4)
    for wall, size in ((walls[0][0], long), (walls[1][0], wide), (frame((LEFT, NEAR, 0), (LEFT, FAR, 0)), long)):
        for deep, high, z in ((0.08, 0.1, HIGH - 0.52), (0.14, 0.12, HIGH - 0.38), (0.24, 0.1, HIGH - 0.22), (0.36, 0.14, HIGH - 0.07)):
            cornice.add((size, deep, high), (size / 2, -deep / 2, z), wall, chamfer=0.03)
        for index in range(int(size / 0.17)):
            cornice.add((0.09, 0.1, 0.09), (index * 0.17 + 0.08, -0.17, HIGH - 0.29), wall, chamfer=0.006)
    for y in np.arange(NEAR + 1.5, FAR, 2.4):
        cornice.add((wide, 0.24, 0.26), (centre, y, HIGH - 0.1), chamfer=0.03)
        cornice.add((wide, 0.34, 0.07), (centre, y, HIGH - 0.03), chamfer=0.02)
    for x in (LEFT + wide / 3, LEFT + wide * 2 / 3):
        cornice.add((0.24, long, 0.24), (x, middle, HIGH - 0.1), chamfer=0.03)
        cornice.add((0.34, long, 0.07), (x, middle, HIGH - 0.03), chamfer=0.02)
    parlour.crisp(cornice.built(kit, use["plaster"], "cornice"))


def _herringbone(kit, use):
    """Short boards laid across each other in zigzags."""
    parts = Pieces(5)
    rng, long, wide = parts.rng, 0.6, 0.1
    step = wide * math.sqrt(2)
    turns = Matrix.Rotation(math.pi / 4, 3, "Z"), Matrix.Rotation(-math.pi / 4, 3, "Z")
    reach = long / math.sqrt(2)
    for column in range(-1, int((RIGHT - LEFT) / reach) + 2):
        for row in range(-6, int((FAR - NEAR) / step) + 6):
            x, y = LEFT + (column + 0.5) * reach, NEAR + row * step + (0 if column % 2 else step / 2)
            if x < LEFT - 0.4 or x > RIGHT + 0.4:
                continue
            parts.add((long - 0.002, wide - 0.002, 0.03), (x, y, -0.015 + rng.normal(0, 0.0004)), None, turns[column % 2], chamfer=0.0015)
    parlour.crisp(parts.built(kit, use["floor"], "herringbone"))


def _next_room(kit, use, door):
    """What can be seen through the open door: another room with a little light from somewhere."""
    x = door[0]
    for side in (-1, 1):
        kit.box((0.3, 7, HIGH), (x + side * 2.6, FAR + 3.8, 0), use["wall"], bevel=0)
    kit.box((5.6, 0.3, HIGH), (x, FAR + 6.3, 0), use["wall"], bevel=0)
    kit.box((5.6, 7, 0.3), (x, FAR + 3.8, HIGH - 1), use["plaster"], bevel=0)
    kit.box((5.6, 7, 0.1), (x, FAR + 3.5, -0.1), use["floor"], bevel=0)


def _windows(kit, use):
    """Tall sashes in deep reveals, with heavy curtains."""
    thick, wall = 0.5, use["wall"]
    edges = [NEAR]
    for y in WINDOWS:
        edges += [y - WIDE / 2, y + WIDE / 2]
    edges.append(FAR)
    for start, end in zip(edges[::2], edges[1::2]):
        kit.box((thick, end - start, HIGH), (LEFT - thick / 2, (start + end) / 2, 0), wall, bevel=0)
    bars, frames = Pieces(6), Pieces(7)
    glass = kit.glass("old panes", (0.8, 0.84, 0.82), 0.02)
    cloth = parlour.velvet(kit, "curtain velvet", "#2b0c0d", "#120506")
    inside = frame((LEFT, NEAR, 0), (LEFT, FAR, 0))
    for index, y in enumerate(WINDOWS):
        kit.box((thick, WIDE, SILL), (LEFT - thick / 2, y, 0), wall, bevel=0)
        kit.box((thick, WIDE, HIGH - HEAD), (LEFT - thick / 2, y, HEAD), wall, bevel=0)
        kit.box((0.01, WIDE, HEAD - SILL), (LEFT - 0.34, y, SILL), glass, bevel=0)
        at = y - NEAR
        for side in (-1, 1):
            bars.add((0.08, 0.09, HEAD - SILL), (at + side * (WIDE / 2 - 0.04), 0.34, (HEAD + SILL) / 2), inside, chamfer=0.01)
            frames.add((0.16, 0.06, HEAD - SILL + 0.2), (at + side * (WIDE / 2 + 0.08), -0.02, (HEAD + SILL) / 2), inside, chamfer=0.015)
        for x in (-WIDE / 6 + 0.01, WIDE / 6 - 0.01):
            bars.add((0.03, 0.05, HEAD - SILL), (at + x, 0.34, (HEAD + SILL) / 2), inside, chamfer=0.006)
        for level in range(7):
            z = SILL + 0.04 + level * (HEAD - SILL - 0.08) / 6
            bars.add((WIDE, 0.09 if level in (0, 3, 6) else 0.05, 0.08 if level in (0, 3, 6) else 0.03), (at, 0.34, z), inside, chamfer=0.006)
        frames.add((WIDE + 0.5, 0.12, 0.14), (at, -0.04, HEAD + 0.15), inside, chamfer=0.03)
        frames.add((WIDE + 0.36, 0.14, 0.05), (at, -0.05, SILL - 0.01), inside, chamfer=0.015)
        kit.tube([inside @ Vector((at - WIDE / 2 - 0.45, -0.16, HEAD + 0.3)), inside @ Vector((at + WIDE / 2 + 0.45, -0.16, HEAD + 0.3))], 0.02, use["brass"], sides=14)
        for side in (-1, 1):
            one = parlour.drapery(kit, 0.85, HEAD + 0.29, cloth, folds=6, wave=0.06, gather=0.45, seed=index * 2 + side + 1)
            place = inside @ Matrix.Translation((at + side * (WIDE / 2 + 0.42), -0.16, HEAD + 0.29))
            one.matrix_world = place if side < 0 else place @ Matrix.Diagonal((-1, 1, 1, 1))
        indoors.daylight(kit, (LEFT + 0.1, y, 2.5), (LEFT + 4, y + 0.2, 0.7), WIDE - 0.1, HEAD - SILL - 0.2, 110, night=0.045, mark=index in (1, 2))
    parlour.crisp(bars.built(kit, kit.surface("sashes", "#8f887a", "#6d665a", rough=0.55, grime=0.5, sheltered=True), "sashes"))
    parlour.crisp(frames.built(kit, use["panel"], "window frames"))


def _garden(kit):
    """Bare trees and roofs in front of the sky."""
    bark = kit.surface("garden bark", "#2a2520", "#171411", rough=0.9, sheltered=True)
    tree = kit.tree("garden elm", 13, seed=4, spread=0.8, bark=bark, leaves=kit.surface("garden leaves", "#2b2e1c", "#1a1d12", rough=0.7, grime=0.0, see_through=0.2, sheltered=True), leaf=0.12, density=0.22)
    for x, y, turn, size in ((-14, 4, 0, 1.0), (-17, 12, 2, 1.1), (-12.5, 17, 4, 0.9), (-20, 21, 1, 1.2), (-15, 28, 3, 1.0)):
        kit.again(tree, (x, y, -4), turn, size)
    roof = kit.surface("roofs", "#2c2a2b", "#1c1b1c", rough=0.9, sheltered=True)
    for index in range(16):
        kit.box((9, 8.7, kit.chance.uniform(4.5, 8)), (-34 - index % 3 * 3, -8 + index * 8.8, -4), roof, bevel=0)
    kit.box((300, 300, 0.2), (-155, 0, -4.2), kit.surface("lawn", "#2e3323", "#1f2418", rough=0.95, sheltered=True), bevel=0)


# The paintings, all of them made up here


def _grid(w, h):
    return np.meshgrid(np.linspace(-1, 1, w), np.linspace(1, -1, h) * h / w)


def _varnished(light, rng):
    """`light` from 0 to 1 in warm colours, browned and cracked by the years."""
    h, w = light.shape[:2]
    y, x = np.mgrid[0:h, 0:w]
    stroke = billows(x / 9, y / 3.2, 3, int(rng.integers(99)))
    cracks = np.clip(np.abs(billows(x / 17, y / 17, 3, int(rng.integers(99)))) * 14, 0, 1) * 0.12 + 0.88
    edge = 1 - 0.55 * np.clip(np.hypot(x / w - 0.5, y / h - 0.5) * 1.5, 0, 1) ** 2
    done = light * (1 + 0.16 * stroke[..., None]) * cracks[..., None] * edge[..., None] * (1.0, 0.9, 0.72) + (0.022, 0.016, 0.01)
    return Image.fromarray((np.clip(done, 0, 1) ** (1 / 1.7) * 255).astype(np.uint8))


def _landscape(w, h, seed, glow=(0.95, 0.62, 0.28), at=0.25, sea=False):
    rng = np.random.default_rng(seed)
    x, y = _grid(w, h)
    top = h / w
    horizon = -0.28 * top
    cloud = billows(x * 1.6 + y * 0.6, y * 4.2, 6, seed)
    near = np.exp(-(((x - at) / 0.55) ** 2 + ((y - horizon - 0.1) / (0.34 * top + 0.1)) ** 2))
    bright = 0.05 + 0.1 * np.clip((y - horizon) / top, 0, 1) + near * 0.85
    bright = bright * np.clip(0.75 + cloud * 0.85, 0.06, 1.5)
    light = bright[..., None] * (np.array(glow) * near[..., None] + np.array((0.34, 0.36, 0.36)) * (1 - near[..., None]))
    if sea:
        depth = np.clip((horizon - y) / (top + horizon), 0.001, 1)
        wave = billows(x * 3 / (depth + 0.12), np.log(depth + 0.05) * 9, 5, seed + 7)
        glint = np.exp(-((x - at) / (0.12 + depth * 0.3)) ** 2) * np.clip(wave * 2.2 - 0.1, 0, 1)
        water = (0.035 + np.clip(wave, 0, 1) * 0.09)[..., None] * np.array((0.55, 0.62, 0.6)) + glint[..., None] * np.array(glow) * 0.55
        light = np.where((y < horizon)[..., None], water, light)
        for place, size in ((-0.38, 0.34), (0.52, 0.15)):
            foot = horizon - size * 0.12
            hull = (np.abs(x - place) < size * (0.42 + (y - foot) * 0.5)) & (np.abs(y - foot - size * 0.05) < size * 0.09)
            for shift, tall in ((-0.22, 0.75), (0.02, 1.0), (0.24, 0.7)):
                mast = (np.abs(x - place - shift * size) < size * 0.012) & (y > foot) & (y < foot + tall * size)
                for low, wide in ((0.2, 0.15), (0.48, 0.12), (0.72, 0.08)):
                    if low < tall:
                        belly = np.abs(x - place - shift * size - size * 0.03) < size * wide * (1 - 0.25 * (y - foot - low * size) / (0.2 * size))
                        hull |= belly & (np.abs(y - foot - (low + 0.11) * size) < size * 0.1)
                hull |= mast
            light = np.where(hull[..., None], light * 0.12 + 0.008, light)
    else:
        for layer in range(5):
            t = layer / 4
            ridge = horizon + (0.1 - t * 0.42) * top + billows(x * (1.6 + t) + layer * 5, x * 0 + layer, 5, seed + layer) * (0.16 - t * 0.04)
            leafy = np.abs(billows(x * 13, x * 0 + 3 + layer, 4, seed + 20 + layer)) * 0.075 * t
            tone = np.array((0.2, 0.17, 0.12)) * (1 - t) ** 1.6 + (0.012, 0.011, 0.008) + near[..., None] * np.array(glow) * 0.18 * (1 - t) ** 2
            light = np.where((y < ridge + leafy)[..., None], tone * np.clip(0.85 + 0.45 * billows(x * 7, y * 22, 5, seed + layer)[..., None], 0.5, 1.4), light)
    return _varnished(light, rng).filter(ImageFilter.GaussianBlur(1.0))


def _portrait(w, h, seed, *, turn=1, collar="ruff", hair=(0.05, 0.035, 0.025)):
    """Somebody in black, of whom the dark has left a face, a collar and a hand."""
    rng = np.random.default_rng(seed)
    x, y = _grid(w, h)
    x, y = x * turn * 0.76, y * 0.76 + 0.1
    fx, fy = 0.03, 0.38
    soft = lambda d, edge: 1 / (1 + np.exp(np.clip(d / edge, -40, 40)))
    light = (0.05 + 0.05 * np.exp(-((x - 0.5) ** 2 + (y - 0.3) ** 2) * 2.2))[..., None] * np.array((0.7, 0.55, 0.38))
    shoulders = np.abs(x + 0.02) - (0.3 + 0.42 * np.clip((0.06 - y) / 0.42, 0, 1) ** 0.55)
    body = soft(np.maximum(shoulders, y - 0.12), 0.012)[..., None]
    folds = np.clip(billows(x * 5 + y * 2, y * 1.7, 4, seed), 0, 1) * np.exp(-((x + 0.32) ** 2) * 6)
    light = light * (1 - body) + body * (np.array((0.02, 0.017, 0.015)) + folds[..., None] * np.array((0.07, 0.055, 0.045)))
    u, v = (x - fx) / 0.175, (y - fy) / 0.255
    away = np.sqrt(u ** 2 + (v * (1 + 0.06 * v)) ** 2)
    wig = soft(np.sqrt(((x - fx - 0.012) / 0.225) ** 2 + ((y - fy - 0.03) / 0.29) ** 2) - 1, 0.05)[..., None]
    light = light * (1 - wig) + wig * np.array(hair) * (1 + np.clip(billows(x * 22, y * 5, 3, seed + 3), 0, 1))[..., None]
    if collar == "ruff":
        a = np.arctan2(y - 0.12, x - fx)
        r = np.hypot((x - fx) / 0.33, (y - 0.115) / 0.115)
        pleat = 0.62 + 0.38 * np.cos(a * 34)
        ring = soft(r - 1, 0.03) * np.clip(0.35 - x * 1.2, 0.1, 1)
        light = light * (1 - soft(r - 1, 0.03)[..., None]) + (ring * pleat)[..., None] * np.array((0.52, 0.48, 0.4))
    elif collar == "falling":
        fall = soft(np.maximum(np.abs(x - fx) - 0.12 - (0.17 - y) * 0.75, np.maximum(y - 0.17, -0.06 - y + np.abs(x - fx) * 0.2)), 0.008) * np.clip(0.5 - x * 1.4, 0.12, 1) * soft(0.012 - np.abs(x - fx + 0.01), 0.004)
        light = light * (1 - fall[..., None] * 0.95) + fall[..., None] * np.array((0.5, 0.46, 0.38))
    face = soft(away - 1, 0.045) * soft(v - 0.66 - 0.1 * np.cos(u * 2.4) - 0.04 * billows(x * 30, y * 4, 3, seed), 0.05)
    height = np.sqrt(np.clip(1 - away ** 2, 0, 1))
    nose = np.exp(-((u - 0.12 - 0.05 * v) / 0.12) ** 2) * np.clip((0.22 - v) * 2.2, 0, 1) * soft(-0.2 - v, 0.04)
    shade = np.clip(-u * 0.62 + v * 0.22 + height * 0.62 + 0.02, 0, 1) + 0.2 * nose * soft(u - 0.14, 0.03) - 0.24 * np.exp(-((u - 0.27) / 0.09) ** 2) * nose
    for eye in (-0.33, 0.36):
        e = np.hypot((u - eye) / 0.22, (v - 0.1) / 0.13)
        shade -= 0.34 * np.exp(-e ** 2) * (1.0 if eye < 0 else 0.8)
        shade -= 0.25 * np.exp(-(((u - eye) / 0.2) ** 2 + ((v - 0.27 + 0.1 * abs(u - eye)) / 0.035) ** 2))
        shade += 0.05 * np.exp(-(((u - eye + 0.05) / 0.05) ** 2 + ((v - 0.09) / 0.03) ** 2))
    shade -= 0.2 * np.exp(-(((u - 0.1) / 0.24) ** 2 + ((v + 0.45) / 0.04) ** 2)) + 0.12 * np.exp(-(((u - 0.12) / 0.16) ** 2 + ((v + 0.25) / 0.05) ** 2))
    skin = np.clip(shade, 0.02, 1)[..., None] * np.array((0.6, 0.43, 0.3)) + np.exp(-(((u - 0.1) / 0.2) ** 2 + ((v + 0.47) / 0.07) ** 2))[..., None] * np.array((0.1, 0.0, 0.0)) * np.clip(shade, 0, 1)[..., None]
    light = light * (1 - face[..., None]) + face[..., None] * skin
    hand = soft(np.hypot((x + 0.2) / 0.15, (y + 0.62 + x * 0.35) / 0.075) - 1, 0.1) * np.clip(0.75 + 0.3 * np.cos((x + 0.2) * 70 + y * 24), 0.3, 1)
    light = light * (1 - hand[..., None]) + hand[..., None] * np.array((0.5, 0.35, 0.24)) * np.clip(0.75 - (x + 0.2) * 2.5, 0.2, 1)[..., None]
    picture = _varnished(light, rng)
    return picture.filter(ImageFilter.GaussianBlur(1.1))


def _hung(kit, use, wall, x, z, wide, high, name, drawn):
    """A painting in a carved frame that leans a little into the room. `x`, `z` is its middle."""
    here = wall @ Matrix.Translation((x, -0.055, z)) @ Matrix.Rotation(math.radians(2.2), 4, "X")
    one = indoors.sheet(kit, (0, 0, 0), wide, high, parlour.shown(kit, f"painting {name}", drawn, rough=0.5, bump=0.35, fine=90.0, coat=0.08), turn=(0, 0, 0))
    one.matrix_world = here @ Matrix.Rotation(math.pi / 2, 4, "X")
    broad = 0.075 + 0.045 * min(wide, high)
    profile = np.array([(0.0, 0.0), (0.0, 0.012), (0.07, 0.02), (0.1, 0.034), (0.3, 0.026), (0.55, 0.045), (0.72, 0.085), (0.86, 0.09), (0.94, 0.07), (1.0, 0.05), (1.0, -0.03)]) * (broad, 1)
    corners = []
    for out, up in profile:
        w, h = wide / 2 + out, high / 2 + out
        ring = []
        for (x0, z0), (x1, z1) in zip(((-w, -h), (w, -h), (w, h), (-w, h)), ((w, -h), (w, h), (-w, h), (-w, -h))):
            t = np.linspace(0, 1, 640, endpoint=False)
            carved = 0.007 * np.sin(t * (math.hypot(x1 - x0, z1 - z0) / 0.045)) * (0.03 < up < 0.088)
            ring.append(np.column_stack([x0 + (x1 - x0) * t, np.full(640, -up) - carved, z0 + (z1 - z0) * t]))
        corners.append(np.concatenate(ring))
    made = indoors.surface_mesh(kit, "picture frame", np.array(corners)[:, ::-1], use["gilt"], around=True)
    made.data.set_sharp_from_angle(angle=math.radians(40))
    made.matrix_world = here
    for sx in (-1, 1):
        for sz in (-1, 1):
            boss = indoors.pillow(kit, (broad * 1.5, 0.09, broad * 1.5), (sx * (wide / 2 + broad * 0.55), -0.05, sz * (high / 2 + broad * 0.55)), use["gilt"], power=0.8, rings=14, sides=20)
            boss.matrix_world = here @ boss.matrix_basis


def _paintings(kit, use):
    right, far = frame((RIGHT, FAR, 0), (RIGHT, NEAR, 0)), frame((LEFT, FAR, 0), (RIGHT, FAR, 0))
    _hung(kit, use, right, 1.75, 2.75, 1.7, 2.3, "elder", _portrait(700, 947, 3))
    _hung(kit, use, right, 5.35, 2.8, 3.6, 2.35, "storm", _landscape(1200, 783, 11, (0.8, 0.72, 0.5), 0.3, sea=True))
    _hung(kit, use, right, 9.3, 2.8, 2.9, 2.4, "dusk", _landscape(1100, 910, 24, (0.95, 0.56, 0.24), 0.2))
    _hung(kit, use, right, 12.4, 2.75, 1.7, 2.3, "widow", _portrait(700, 947, 8, turn=-1, collar="falling"))
    _hung(kit, use, far, 2.05, 2.85, 1.75, 2.4, "stranger", _portrait(700, 960, 15, collar="falling"))
    _hung(kit, use, far, 7.35, 2.85, 1.75, 2.4, "sister", _portrait(700, 960, 21, turn=-1))


def _circle(kit, use):
    """Four chairs around a low table, and the lamp."""
    x, y, _ = CHAIRS
    parlour.rug(kit, "salon", (x, y, 0.0), 3.3, 3.6, seed=9, colours=("#2c0d0d", "#12100f", "#85765a", "#43140f"))
    cover = parlour.velvet(kit, "dark velvet", "#251211", "#110909")
    hide = parlour.leather(kit)
    for name, surface, dx, dy, turn in (("velvet chair", cover, -1.15, 0.35, 0.95), ("hide chair", hide, 0.15, 1.2, 0.05), ("velvet chair", cover, 1.25, 0.2, -1.1), ("hide chair", hide, 0.95, -1.25, -2.6)):
        kit.again(parlour.wing_chair(kit, name, surface), (x + dx, y + dy, 0.014), turn)
    kit.again(parlour.round_table(kit, use["wood"], wide=0.8, high=0.5), (x, y - 0.05, 0.014), 0.3)
    kit.again(indoors.bottle(kit, "squat", "#6b2a16", "#b9a981"), (x + 0.12, y + 0.1, 0.514))
    for dx, dy in ((-0.2, 0.02), (0.05, -0.24), (0.27, -0.06)):
        kit.again(indoors.goblet(kit, "stem", "#4a070c"), (x + dx, y - 0.05 + dy, 0.514), dx * 9)
    _lamp(kit, use, (x - 0.62, y + 1.35, 0.0))


def _lamp(kit, use, at):
    """A standing lamp with a shade of old silk."""
    silk = kit.light("lamp silk", "#ffa550", 0.75)
    kit.turned([(0.16, 0), (0.165, 0.012), (0.14, 0.03), (0.04, 0.05), (0.018, 0.09), (0.016, 0.5), (0.03, 0.54), (0.015, 0.58), (0.013, 1.2), (0.028, 1.24), (0.012, 1.28), (0.011, 1.62)], at, use["brass"], sides=32)
    indoors.hoop(kit, [(0.27, 1.42), (0.255, 1.46), (0.2, 1.6), (0.14, 1.74), (0.13, 1.76)], at, silk, sides=64, closed=False).visible_shadow = False
    for r, z in ((0.272, 1.42), (0.132, 1.76)):
        kit.tube([(at[0] + math.cos(a) * r, at[1] + math.sin(a) * r, z) for a in np.linspace(0, math.tau, 49)], 0.006, use["brass"], sides=8)
    kit.lamp((at[0], at[1], 1.55), "#ffa860", 62, size=0.1, always=True).visible_glossy = False


def _guests(kit, use):
    """Marble that keeps the paintings company."""
    stone = use["marble"]
    for x, y, turn in ((-3.2, 5.55, 0.9), (3.45, 10.4, -0.4), (-3.3, 8.7, 0.8)):
        plinth = Pieces(int(y * 7))
        for size, z in (((0.46, 0.46, 0.1), 0.05), ((0.36, 0.36, 0.95), 0.575), ((0.44, 0.44, 0.07), 1.085)):
            plinth.add(size, (x, y, z), None, Matrix.Rotation(turn, 3, "Z"), chamfer=0.014)
        parlour.crisp(plinth.built(kit, kit.surface("dark marble", "#1c1b1c", "#35312e", rough=0.18, bump=0.03, grime=0.3, size=0.5, sheltered=True), "plinth"))
        kit.again(kit.model("bust", lambda: _bust(kit, stone)), (x, y, 1.12), turn)


def _bust(kit, stone):
    """A head on its shoulders, worn smooth, facing -y."""
    v, a = np.meshgrid(np.linspace(0, 1, 120), np.linspace(-math.pi, math.pi, 120, endpoint=False), indexing="ij")
    z = v * 0.62
    knots = np.array([(0.0, 0.1, 0.1), (0.03, 0.1, 0.1), (0.05, 0.07, 0.07), (0.09, 0.07, 0.07), (0.115, 0.12, 0.09), (0.17, 0.2, 0.115), (0.23, 0.215, 0.12), (0.27, 0.17, 0.105), (0.3, 0.085, 0.082), (0.34, 0.062, 0.07), (0.375, 0.062, 0.075), (0.41, 0.074, 0.095), (0.46, 0.083, 0.108), (0.51, 0.086, 0.112), (0.56, 0.077, 0.1), (0.6, 0.048, 0.062), (0.62, 0.002, 0.002)])
    rx, ry = np.interp(z, knots[:, 0], knots[:, 1]), np.interp(z, knots[:, 0], knots[:, 2])
    front = np.exp(-(a / 0.5) ** 2)
    x, y = np.sin(a) * rx, -np.cos(a) * ry
    bump = lambda at, size, wide, middle=0.0: np.exp(-((z - at) / size) ** 2 - ((a - middle) / wide) ** 2)
    out = 0.024 * bump(0.452, 0.02, 0.13) + 0.012 * bump(0.475, 0.028, 0.1) + 0.012 * bump(0.392, 0.013, 0.32) + 0.008 * bump(0.422, 0.007, 0.24) + 0.009 * bump(0.505, 0.012, 0.6)
    out -= 0.013 * (bump(0.483, 0.011, 0.16, 0.36) + bump(0.483, 0.011, 0.16, -0.36)) + 0.005 * bump(0.413, 0.004, 0.25)
    hair = np.clip((z - 0.5) / 0.03, 0, 1) * (1 - front * np.clip((0.54 - z) / 0.03, 0, 1)) + np.clip((z - 0.4) / 0.04, 0, 1) * np.clip((np.abs(a) - 1.35) / 0.25, 0, 1)
    out += np.clip(hair, 0, 1) * (0.01 + 0.007 * np.sin(a * 13 + np.sin(z * 70) * 1.4) * np.cos(z * 95))
    drape = np.clip((0.29 - z) / 0.05, 0, 1) * np.clip((z - 0.1) / 0.04, 0, 1)
    out += drape * 0.009 * np.sin(z * 120 + a * 5 + np.sin(a * 2) * 3)
    points = np.stack([x + np.sin(a) * out, y - np.cos(a) * out - 0.012 * np.clip((z - 0.36) / 0.1, 0, 1), z], axis=-1)
    return indoors.surface_mesh(kit, "bust", points, stone, around=True)
