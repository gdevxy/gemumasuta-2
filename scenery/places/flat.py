"""One rented room above a shop, where somebody has lived modestly for fifty years, and two beds of which one is never slept in."""
import math

import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

import sky
from kit import srgb
from places import indoors, parlour
from places.indoors import Pieces, frame
from places.modern import Assembly
from places.oldworld import billows
from places.towers import block, skin

LEFT, RIGHT, NEAR, FAR, HIGH = -2.35, 2.6, -1.8, 4.2, 2.72
WINDOW, SILL, HEAD, WIDE = -0.5, 0.86, 2.3, 1.1
TABLE = Vector((-0.72, 3.3, 0.0))
MADE, SLEPT = 0.8, 2.12
STREET = -4.2


def build(kit):
    time = kit.air.time
    sky.hang(kit, sun={"MORNING": 34, "DAY": 24, "EVENING": -24, "NIGHT": -30}[time], glow=(0.03, 0.024, 0.02), clouds=0.4)
    indoors.outside(kit, {"MORNING": 5, "DAY": 4, "EVENING": 6, "NIGHT": 3.2}[time], {"MORNING": 0.8, "DAY": 0.75, "EVENING": 0.8, "NIGHT": 0.8}[time])
    use = _surfaces(kit)
    _room(kit, use)
    _window(kit, use)
    _street(kit)
    _table(kit, use)
    _beds(kit, use)
    _kitchen(kit, use)
    _coat(kit, use)
    _photographs(kit, use)
    kit.fog(0.004, size=(RIGHT - LEFT - 0.1, FAR - NEAR - 0.1, HIGH - 0.1), at=((LEFT + RIGHT) / 2, (FAR + NEAR) / 2, 0.02))
    kit.camera((0.2, -1.3, 1.5), (-0.15, 4, 1.18), lens=24)
    return {"key": {"NIGHT": 1.1, "EVENING": 0.85, "MORNING": 0.8, "DAY": 0.8}[time], "glow": 0.3, "colour": {"NIGHT": 0.75, "EVENING": 0.72}.get(time, 0.82)}


def _papered(n, where, base, roughness, height):
    """Faded stripes with a sprig between them, and yellow where fifty years of steam have been."""
    x, y, z = n.split(where)
    along = x + y
    stripe = (along * (math.tau / 0.13)).sin()
    base = n.mix(stripe.smooth(0.75, 0.9) * 0.25, base, srgb("#5f6a5c"))
    sprig = (stripe * -1.0).smooth(0.8, 0.95) * (z * (math.tau / 0.11)).sin().smooth(0.55, 0.85)
    base = n.mix(sprig * 0.35, base, srgb("#7a4f42"))
    stain = n.noise(where, 0.9, 7, 0.6).smooth(0.5, 0.75) * z.smooth(1.0, 2.7)
    return n.mix(stain * 0.2, base, srgb("#6e5a36")), roughness, height


def _checked(n, where, base, roughness, height):
    x, y, z = n.split(where)
    one, other = ((value * (math.tau / 0.07)).sin().smooth(-0.08, 0.08) for value in (x + z * 0.7, y + z * 0.7))
    return n.mix((one + other) * 0.36, base, srgb("#3d5568")), roughness, height


def _banded(n, where, base, roughness, height):
    _, y, _ = n.split(where)
    band = ((y - 2.62).abs()).smooth(0.055, 0.05) + ((y - 2.82).abs()).smooth(0.03, 0.025)
    return n.mix(band * 0.7, base, srgb("#a99a7a")), roughness, height


def _slated(n, where, base, roughness, height):
    x, _, z = n.split(where)
    row = z / 0.13
    joint = row.fract().smooth(0.2, 0.05)
    own = n.new("ShaderNodeTexWhiteNoise", 0, {"noise_dimensions": "2D"}, Vector=n.join((x / 0.3 + row.floor() * 0.5).floor(), row.floor()))
    base = n.mix(own * 0.4, base, srgb("#4a4b50"))
    return n.mix(joint * 0.7, base, srgb("#0b0b0c")), roughness, height - joint


def _surfaces(kit):
    return {
        "paper": kit.surface("wallpaper", "#8e8a74", "#7c7762", rough=0.9, bump=0.12, grime=0.2, sheltered=True, detail=_papered),
        "ceiling": kit.surface("flat ceiling", "#918a7a", "#857d6c", pattern="plaster", rough=0.95, bump=0.2, grime=0.12, sheltered=True),
        "paint": kit.surface("old gloss paint", "#a39c88", "#857d69", rough=0.42, bump=0.2, grime=0.7, sheltered=True),
        "floor": kit.surface("worn boards", "#6b4a30", "#3c281a", pattern="wood", rough=0.5, bump=0.35, grime=0.9, sheltered=True),
        "wood": kit.surface("plain wood", "#6a4529", "#3d2616", pattern="wood", rough=0.45, bump=0.25, grime=0.6, sheltered=True),
        "iron": kit.surface("enamelled iron", "#b9b2a0", "#938b78", rough=0.38, bump=0.1, grime=0.5, wear=0.12, sheltered=True),
        "black": kit.surface("stove iron", "#191817", "#100f0e", rough=0.45, metal=0.5, grime=0.4, sheltered=True),
        "steel": kit.surface("kettle steel", "#a7a59e", "#77756f", rough=0.22, metal=1.0, bump=0.05, grime=0.4, sheltered=True),
        "linen": kit.surface("linen", "#c9c1ae", "#b0a690", rough=0.9, bump=0.15, sheen=0.1, grime=0.15, sheltered=True),
        "china": kit.surface("china", "#d2cbb9", "#bdb5a1", rough=0.2, bump=0.02, grime=0.2, sheltered=True),
        "brass": parlour.brass(kit),
    }


def _room(kit, use):
    wide, long, centre, middle = RIGHT - LEFT, FAR - NEAR, (LEFT + RIGHT) / 2, (FAR + NEAR) / 2
    kit.box((wide + 1, long + 1, 0.3), (centre, middle, -0.4), use["wood"], bevel=0)
    for size, at in (((0.3, long + 0.6), (LEFT - 0.15, middle)), ((0.3, long + 0.6), (RIGHT + 0.15, middle)), ((wide + 0.6, 0.3), (centre, NEAR - 0.15)), ((wide + 0.6, 0.3), (centre, FAR + 0.15))):
        kit.box((*size, 0.12), (*at, -0.12), use["wood"], bevel=0)
    parlour.crisp(indoors.boards(kit, (LEFT, NEAR, RIGHT, FAR), use["floor"], wide=0.15, long=3.4, gap=0.006, uneven=0.0016, along="y"))
    kit.box((0.3, long, HIGH), (LEFT - 0.15, middle, 0), use["paper"], bevel=0)
    kit.box((0.3, long, HIGH), (RIGHT + 0.15, middle, 0), use["paper"], bevel=0)
    kit.box((wide + 0.6, 0.3, HIGH), (centre, NEAR - 0.15, 0), use["paper"], bevel=0)
    kit.box((wide + 1, long + 1, 0.3), (centre, middle, HIGH), use["ceiling"], bevel=0)
    west, east = WINDOW - WIDE / 2, WINDOW + WIDE / 2
    for start, end, low, top in ((LEFT - 0.3, west, 0, HIGH), (east, RIGHT + 0.3, 0, HIGH), (west, east, 0, SILL), (west, east, HEAD, HIGH)):
        kit.box((end - start, 0.36, top - low), ((start + end) / 2, FAR + 0.18, low), use["paper"], bevel=0)
    trim = Pieces(3)
    for wall, size in ((frame((LEFT, FAR, 0), (RIGHT, FAR, 0)), wide), (frame((RIGHT, FAR, 0), (RIGHT, NEAR, 0)), long), (frame((LEFT, NEAR, 0), (LEFT, FAR, 0)), long)):
        for deep, high, z in ((0.022, 0.15, 0.075), (0.03, 0.025, 0.16), (0.03, 0.035, 2.42), (0.05, 0.05, HIGH - 0.025)):
            trim.add((size, deep, high), (size / 2, -deep / 2, z), wall, chamfer=0.006)
    parlour.crisp(trim.built(kit, use["paint"], "skirting"))
    parlour.rug(kit, "bedside", (0.05, 2.15, 0.0), 0.85, 1.5, turn=0.05, colours=("#4a3a30", "#2c2a28", "#8d8069", "#5a3a30"), seed=9)


def _window(kit, use):
    """Two sashes, one behind the other, with cotton curtains that have been washed too often."""
    wall = frame((LEFT, FAR, 0), (RIGHT, FAR, 0))
    at, middle = WINDOW - LEFT, (SILL + HEAD) / 2
    bars = Pieces(6)
    for side in (-1, 1):
        bars.add((0.1, 0.03, HEAD - SILL + 0.1), (at + side * (WIDE / 2 + 0.05), -0.015, middle), wall, chamfer=0.008)
        bars.add((0.04, 0.3, HEAD - SILL), (at + side * (WIDE / 2 - 0.02), 0.17, middle), wall, chamfer=0.004)
    bars.add((WIDE + 0.26, 0.045, 0.12), (at, -0.02, HEAD + 0.06), wall, chamfer=0.01)
    bars.add((WIDE + 0.3, 0.3, 0.035), (at, 0.06, SILL), wall, chamfer=0.01)
    for low, top, deep in ((SILL + 0.02, middle + 0.02, 0.14), (middle - 0.02, HEAD, 0.2)):
        for side in (-1, 1):
            bars.add((0.05, 0.045, top - low), (at + side * (WIDE / 2 - 0.06), deep, (low + top) / 2), wall, chamfer=0.006)
        for z, high in ((low + 0.03, 0.06), (top - 0.02, 0.04)):
            bars.add((WIDE - 0.08, 0.045, high), (at, deep, z), wall, chamfer=0.006)
        bars.add((0.022, 0.035, top - low), (at, deep, (low + top) / 2), wall, chamfer=0.004)
        kit.box((WIDE - 0.1, 0.004, top - low), (WINDOW, FAR + deep, low), kit.glass("old panes", (0.85, 0.88, 0.86), 0.02), bevel=0)
    parlour.crisp(bars.built(kit, use["paint"], "sashes"))
    kit.tube([(WINDOW - 0.8, FAR - 0.07, HEAD + 0.16), (WINDOW + 0.8, FAR - 0.07, HEAD + 0.16)], 0.009, use["brass"], sides=12)
    cotton = kit.surface("washed cotton", "#8c7c62", "#75664e", rough=0.95, bump=0.15, grime=0.3, see_through=0.3, sheltered=True)
    for side in (-1, 1):
        one = parlour.drapery(kit, 0.32, HEAD - SILL + 0.32, cotton, folds=5, wave=0.028, gather=0.12, seed=side + 4, puddle=0.0)
        one.matrix_world = Matrix.Translation((WINDOW + side * (WIDE / 2 + 0.17), FAR - 0.07, HEAD + 0.16)) @ Matrix.Diagonal((-side, 1, 1, 1))
    indoors.daylight(kit, (WINDOW, FAR - 0.12, middle), (WINDOW + 0.3, 0.6, 0.6), WIDE - 0.1, HEAD - SILL - 0.1, 42, night=0.05)
    pot = kit.surface("flowerpot", "#8a4a30", "#6a3824", rough=0.9, sheltered=True)
    x, y, z = WINDOW + 0.38, FAR + 0.03, SILL + 0.018
    kit.turned([(0.04, 0), (0.055, 0.085), (0.062, 0.085), (0.062, 0.105), (0.05, 0.105), (0.045, 0.09), (0.001, 0.09)], (x, y, z), pot, sides=28)
    rng = np.random.default_rng(8)
    leaf, stem = kit.surface("geranium", "#3c5530", "#2a3d22", rough=0.7, grime=0.1, see_through=0.3, sheltered=True), kit.surface("geranium stem", "#4d4a2c", sheltered=True)
    for _ in range(26):
        way, up = rng.uniform(0, math.tau), rng.uniform(0.03, 0.17)
        tip = Vector((x + math.cos(way) * rng.uniform(0.02, 0.1), y + math.sin(way) * 0.06, z + 0.09 + up))
        kit.tube([(x, y, z + 0.09), tuple(tip)], 0.0018, stem, sides=6)
        kit.turned([(0.001, 0), (0.016, 0.004), (0.027, 0.009), (0.026, 0.01), (0.001, 0.002)], tuple(tip), leaf, sides=9, turn=(rng.normal(0.3, 0.4), rng.normal(0, 0.4), way))
    _radiator(kit, use)


def _radiator(kit, use):
    y = FAR - 0.12
    for index in range(11):
        x = WINDOW - 0.4 + index * 0.08
        for off in (-0.045, 0.045):
            kit.tube([(x, y + off, 0.13), (x, y + off, 0.66)], 0.021, use["iron"], sides=12)
        for z in (0.13, 0.66):
            indoors.pillow(kit, (0.074, 0.15, 0.075), (x, y, z), use["iron"], power=0.7, rings=10, sides=16)
    for x in (WINDOW - 0.4, WINDOW + 0.4):
        kit.box((0.03, 0.12, 0.1), (x, y, 0), use["iron"], bevel=0.006)
    x = WINDOW + 0.5
    kit.tube([(x - 0.08, y, 0.13), (x, y, 0.13), (x + 0.02, y, 0.11), (x + 0.02, y, 0.0)], 0.011, use["iron"], sides=12)
    kit.turned([(0.012, 0), (0.024, 0.006), (0.024, 0.035), (0.012, 0.042)], (x, y, 0.15), use["black"], sides=18)


def _street(kit):
    """The other side of a narrow street, its roofs, and one lamp."""
    air, parts = kit.air, Assembly(kit)
    slate = kit.surface("street slates", "#2b2c30", "#1a1b1e", rough=0.6, bump=0.5, detail=_slated)
    brick = kit.surface("chimney brick", "#5a3d33", "#38271f", pattern="brick", rough=0.9)
    clay = kit.surface("chimney pots", "#8a5238", "#5f3929", rough=0.9)
    rng = np.random.default_rng(12)
    for row, (y, eaves, count) in enumerate(((14.5, 1.45, 7), (31.0, 2.5, 10))):
        for index in range(count):
            wide = 7.4
            x = (index - (count - 1) / 2) * wide - 6.0 + row * 2.2
            high = eaves + rng.uniform(-0.2, 0.25) - STREET
            face = skin(kit, f"street front {(index + row) % 3}", ("#857a68", "#6e6a62", "#8b6d57")[(index + row) % 3], "#1c2227", bay=1.85, storey=3.0, window=(0.46, 0.6), lit=0.3, power=0.055, tones=("#ffb869", "#ffcd90", "#ffa552"), mirror=0.25)
            with parts.within((x, y + 4, STREET), 0):
                parts.prism(block(wide - 0.05, 8), 0, high, face, cap=slate)
                parts.box((wide, 8.5, 0.16), (0, 0, high), kit.surface("street eaves", "#8a8272", "#6b6455", rough=0.8), bevel=0)
                spots = [(-wide / 2, -4.2, high + 0.16), (wide / 2, -4.2, high + 0.16), (wide / 2, 0, high + 1.9), (-wide / 2, 0, high + 1.9), (wide / 2, 4.2, high + 0.16), (-wide / 2, 4.2, high + 0.16)]
                roof = kit.shape("roof", spots, [(0, 1, 2, 3), (3, 2, 4, 5), (1, 4, 2), (0, 3, 5)], slate)
                roof.location = (x, y + 4, STREET)
                side = wide / 2 - 0.5
                parts.box((0.55, 1.3, 1.55), (side, -0.6, high + 0.9), brick, bevel=0)
                parts.box((0.68, 1.45, 0.12), (side, -0.6, high + 2.4), brick, bevel=0)
                dormer = kit.surface("dormer", "#8a8272", "#6b6455", rough=0.8)
                parts.box((1.15, 2.2, 1.1), (-2.1, -2.2, high + 0.4), dormer, bevel=0)
                parts.box((1.4, 2.4, 0.1), (-2.1, -2.2, high + 1.5), slate, bevel=0)
                pane = kit.light("dormer window", "#ffb869", 0.16 * air.lamps) if air.lamps and index % 2 == 0 else kit.surface("dark pane", "#1c2227", rough=0.15)
                for off in (-0.21, 0.21):
                    parts.box((0.36, 0.04, 0.75), (-2.1 + off, -3.31, high + 0.58), pane, bevel=0)
            for pot in (-0.4, 0.0, 0.4):
                kit.turned([(0.13, 0), (0.1, 0.45), (0.13, 0.5), (0.09, 0.5)], (x + side, y + 3.4 + pot, STREET + high + 2.52), clay, sides=14)
    with parts.within((-7.5, 70, STREET), 0.3):
        parts.box((4, 4, 14.5), (0, 0, 0), slate, bevel=0)
        parts.turned([(2.7, 0), (1.2, 3), (0.05, 8)], (0, 0, 14.5), slate, sides=8)
    parts.done("street")
    kit.box((90, 40, 0.2), (0, 25, STREET - 0.2), kit.surface("cobbles", "#4a4743", "#33312e", pattern="cobble", rough=0.6), bevel=0)
    x, y, head = -1.02, 8.6, 1.42
    iron = kit.surface("lamp iron", "#1b1d1c", "#121312", rough=0.5, metal=0.5)
    kit.turned([(0.14, 0), (0.14, 0.7), (0.07, 0.9), (0.045, 1.2), (0.035, head - STREET - 0.08), (0.07, head - STREET)], (x, y, STREET), iron, sides=20)
    lit = air.lamps
    pane = kit.light("street lantern", "#ffc27a", 5.0 * lit) if lit else kit.surface("lantern glass", "#a9ada6", "#8d918b", rough=0.2)
    kit.turned([(0.09, 0), (0.15, 0.32), (0.001, 0.33)], (x, y, head), pane, sides=6, smooth=False)
    kit.turned([(0.19, 0.32), (0.12, 0.42), (0.05, 0.47), (0.05, 0.52), (0.001, 0.56)], (x, y, head), iron, sides=6, smooth=False)
    for index in range(6):
        a = index / 6 * math.tau
        kit.tube([(x + math.cos(a) * 0.092, y + math.sin(a) * 0.092, head), (x + math.cos(a) * 0.154, y + math.sin(a) * 0.154, head + 0.32)], 0.008, iron, sides=6)
    kit.lamp((x, y - 0.3, head + 0.1), "#ffb566", 160, size=0.12)


# The table


def _table(kit, use):
    """Laid for one."""
    x, y, _ = TABLE
    half, deep, top = 0.42, 0.34, 0.74
    legs = Pieces(8)
    for sx in (-1, 1):
        for sy in (-1, 1):
            legs.add((0.045, 0.045, top), (x + sx * (half - 0.05), y + sy * (deep - 0.05), top / 2), chamfer=0.006)
    legs.add((half * 2 - 0.1, deep * 2 - 0.1, 0.09), (x, y, top - 0.06), chamfer=0.004)
    parlour.crisp(legs.built(kit, use["wood"], "table"))
    a = np.linspace(0, math.tau, 240, endpoint=False)
    square = 1 / np.maximum(np.abs(np.cos(a)) ** 14 + np.abs(np.sin(a)) ** 14, 1e-9) ** (1 / 14)
    corner = np.abs(np.sin(2 * a)) ** 8
    rings = [np.stack([np.cos(a) * square * half * s, np.sin(a) * square * deep * s, np.full_like(a, top + 0.004)], axis=-1) for s in (0.0, 0.5, 0.97)]
    for t in np.linspace(0, 1, 14):
        out = 0.008 + t * (0.012 + 0.03 * corner + 0.006 * np.sin(a * 11))
        rings.append(np.stack([np.cos(a) * square * (half + out), np.sin(a) * square * (deep + out), np.full_like(a, top - 0.004) - t * (0.17 + 0.02 * corner)], axis=-1))
    cloth = kit.surface("oilcloth", "#b9b29c", "#a69e87", rough=0.24, bump=0.04, grime=0.35, sheltered=True, detail=_checked)
    indoors.surface_mesh(kit, "oilcloth", np.array(rings)[::-1], cloth, around=True).location = (x, y, 0)
    _lamp(kit, use, (x - 0.1, y + 0.08, top + 0.005))
    cup = kit.model("cup", lambda: _cup(kit, use["china"]))
    kit.again(cup, (x + 0.2, y - 0.12, top + 0.006), 0.6)
    kit.turned([(0.05, 0), (0.085, 0.012), (0.083, 0.014), (0.045, 0.005), (0.001, 0.005)], (x + 0.2, y - 0.12, top + 0.004), use["china"], sides=36)
    _chair(kit, use, (x + 0.72, y - 0.02, 0), 1.25)


def _cup(kit, china):
    a = np.linspace(-1.4, 1.4, 12)
    return [kit.turned([(0.022, 0), (0.026, 0.004), (0.036, 0.03), (0.041, 0.068), (0.038, 0.068), (0.033, 0.03), (0.001, 0.012)], (0, 0, 0.005), china, sides=32),
            kit.tube([(0.034 + math.cos(t) * 0.022, 0, 0.042 + math.sin(t) * 0.02) for t in a], 0.0035, china, sides=8)]


def _lamp(kit, use, at):
    glazed = kit.surface("lamp glaze", "#4d5b4b", "#38443a", rough=0.18, bump=0.05, grime=0.3, sheltered=True)
    kit.turned([(0.06, 0), (0.062, 0.01), (0.045, 0.02), (0.05, 0.05), (0.075, 0.1), (0.07, 0.15), (0.035, 0.2), (0.018, 0.225), (0.02, 0.235)], at, glazed, sides=40)
    kit.turned([(0.012, 0), (0.012, 0.06)], (at[0], at[1], at[2] + 0.23), use["brass"], sides=16)
    low = at[2] + 0.255
    shade = kit.light("lamp shade", "#ffa552", 0.95)
    indoors.hoop(kit, [(0.155, 0), (0.09, 0.2)], (at[0], at[1], low), shade, sides=64, closed=False).visible_shadow = False
    for r, z in ((0.156, 0), (0.091, 0.2)):
        kit.tube([(at[0] + math.cos(a) * r, at[1] + math.sin(a) * r, low + z) for a in np.linspace(0, math.tau, 49)], 0.0035, kit.surface("shade braid", "#7a5c38", sheltered=True), sides=8)
    kit.lamp((at[0], at[1], low + 0.09), "#ffa860", 17, size=0.05, always=True).visible_glossy = False


def _chair(kit, use, at, turn):
    parts, place = Pieces(9), Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z")
    parts.add((0.4, 0.4, 0.028), (0, 0, 0.45), place, chamfer=0.01)
    for side in (-1, 1):
        parts.beam((side * 0.17, 0.17, 0), (side * 0.165, 0.165, 0.44), 0.034, place, chamfer=0.006)
        parts.beam((side * 0.17, -0.18, 0), (side * 0.165, -0.21, 0.9), 0.034, place, chamfer=0.006)
        parts.beam((side * 0.17, -0.17, 0.2), (side * 0.17, 0.17, 0.2), 0.02, place, chamfer=0.004)
        parts.beam((side * 0.055, -0.19, 0.5), (side * 0.055, -0.207, 0.8), (0.03, 0.012), place, chamfer=0.003)
    for z in (0.52, 0.83):
        parts.add((0.34, 0.018, 0.075), (0, -0.19 - (z - 0.5) * 0.05, z), place, chamfer=0.005)
    parts.beam((-0.17, 0.0, 0.2), (0.17, 0.0, 0.2), 0.02, place, chamfer=0.004)
    parlour.crisp(parts.built(kit, use["wood"], "chair"))


# The beds


def _beds(kit, use):
    wool = kit.surface("grey blanket", "#56605c", "#454e4b", rough=0.95, bump=0.4, sheen=0.12, grime=0.2, size=0.2, sheltered=True, detail=_banded)
    brown = kit.surface("brown blanket", "#6d5644", "#574334", rough=0.95, bump=0.4, sheen=0.12, grime=0.2, size=0.2, sheltered=True)
    for x in (MADE, SLEPT):
        _bedstead(kit, use, x)
        indoors.pillow(kit, (0.84, 1.94, 0.2), (x, 3.12, 0.44), use["linen"], power=0.22, sides=64)
    _cover(kit, wool, MADE, 2.16, 3.42, 0.26)
    kit.box((0.85, 0.03, 0.27), (MADE, 2.155, 0.27), wool, bevel=0.012)
    _cover(kit, use["linen"], MADE, 3.4, 3.6, 0.22, lift=0.012)
    indoors.pillow(kit, (0.66, 0.42, 0.15), (MADE, 3.84, 0.61), use["linen"], power=0.55, turn=(math.radians(10), 0, 0), sides=64)
    _cover(kit, brown, SLEPT, 2.16, 3.2, 0.2, rumpled=1.0)
    _cover(kit, use["linen"], SLEPT, 3.0, 3.42, 0.08, rumpled=1.0, lift=0.02)
    dented = indoors.pillow(kit, (0.64, 0.42, 0.16), (SLEPT - 0.03, 3.84, 0.61), use["linen"], power=0.55, turn=(math.radians(14), 0, 0.12), rings=40, sides=96)
    spots = np.empty(len(dented.data.vertices) * 3, np.float32)
    dented.data.vertices.foreach_get("co", spots)
    spots = spots.reshape(-1, 3)
    spots[:, 2] -= np.where(spots[:, 2] > 0, 0.055 * np.exp(-(((spots[:, 0] - 0.03) / 0.13) ** 2 + (spots[:, 1] / 0.11) ** 2)), 0) + 0.008 * billows(spots[:, 0] * 9, spots[:, 1] * 9, 3, 2)
    dented.data.vertices.foreach_set("co", spots.ravel())
    x = (MADE + SLEPT) / 2
    stand = Pieces(10)
    stand.add((0.36, 0.34, 0.025), (x, FAR - 0.22, 0.6), chamfer=0.006)
    stand.add((0.32, 0.3, 0.16), (x, FAR - 0.22, 0.5), chamfer=0.004)
    stand.add((0.28, 0.014, 0.11), (x, FAR - 0.375, 0.5), chamfer=0.004)
    for sx in (-1, 1):
        for sy in (-1, 1):
            stand.add((0.032, 0.032, 0.44), (x + sx * 0.14, FAR - 0.22 + sy * 0.13, 0.22), chamfer=0.004)
    parlour.crisp(stand.built(kit, use["wood"], "nightstand"))
    kit.turned([(0.008, 0), (0.008, 0.012), (0.012, 0.02), (0.001, 0.024)], (x, FAR - 0.382, 0.5), use["brass"], turn=(math.pi / 2, 0, 0), sides=14)
    books = parlour.Library(kit, 5)
    books.pile((x - 0.06, FAR - 0.2, 0.613), 2, 0.3)
    books.built()
    _alarm(kit, use, (x + 0.09, FAR - 0.27, 0.613))


def _alarm(kit, use, at):
    x, y, z = at
    kit.turned([(0.001, 0), (0.042, 0), (0.046, 0.006), (0.046, 0.04), (0.04, 0.046), (0.001, 0.046)], (x, y + 0.02, z + 0.058), use["steel"], turn=(math.pi / 2, 0, 0), sides=36)
    kit.turned([(0.039, 0), (0.001, 0.001)], (x, y - 0.027, z + 0.058), use["china"], turn=(math.pi / 2, 0, 0), sides=36)
    for a, long in ((2.0, 0.021), (-0.5, 0.03)):
        kit.tube([(x, y - 0.029, z + 0.058), (x + math.sin(a) * long, y - 0.029, z + 0.058 + math.cos(a) * long)], 0.0013, use["black"], sides=6)
    for side in (-1, 1):
        kit.tube([(x + side * 0.024, y, z + 0.02), (x + side * 0.034, y, z)], 0.004, use["steel"], sides=8)
        kit.turned([(0.019, 0), (0.016, 0.01), (0.001, 0.016)], (x + side * 0.022, y, z + 0.102), use["steel"], turn=(0, side * 0.4, 0), sides=18)


def _bedstead(kit, use, x):
    for y, high, bars in ((FAR - 0.07, 1.06, 6), (2.1, 0.78, 6)):
        bend = [(x + math.copysign(0.43, c) * min(1, abs(c) * 1.12), y, high - 0.1 + 0.1 * math.sin(a)) for a in np.linspace(math.pi, 0, 17) for c in (math.cos(a),)]
        kit.tube([(x - 0.43, y, 0.0), *bend, (x + 0.43, y, 0.0)], 0.016, use["iron"], sides=16)
        for z in (0.36, high - 0.17):
            kit.tube([(x - 0.43, y, z), (x + 0.43, y, z)], 0.01, use["iron"], sides=12)
        for index in range(bars):
            at = x + (index - (bars - 1) / 2) * 0.125
            kit.tube([(at, y, 0.36), (at, y, high - 0.17)], 0.007, use["iron"], sides=10)
    for side in (-1, 1):
        kit.box((0.03, 1.98, 0.05), (x + side * 0.42, 3.12, 0.32), use["iron"], bevel=0.005)


def _cover(kit, surface, x, start, end, hang, *, rumpled=0.0, lift=0.0):
    """A blanket over the whole width of a bed. `rumpled` is for one that somebody has thrown back."""
    half, round_, columns, rows = 0.435, 0.06, 170, max(24, int((end - start) * 110))
    s, v = np.meshgrid(np.linspace(-1, 1, columns), np.linspace(0, 1, rows))
    drop = hang * (1 + 0.05 * billows(v * 5 + x, s * 0 + 1, 2, 3) + rumpled * 0.5 * billows(v * 3 + 7, s * 0 + np.sign(s), 2, 9))
    away = np.abs(s) * (half + drop)
    over = np.clip(away - (half - round_), 0, None)
    turn = np.clip(over / (round_ * math.pi / 2), 0, 1) * math.pi / 2
    fall = np.clip(over - round_ * math.pi / 2, 0, None)
    px = np.sign(s) * (np.minimum(away, half - round_) + round_ * np.sin(turn))
    pz = -round_ * (1 - np.cos(turn)) - fall
    y = start + v * (end - start)
    if rumpled:
        y = y - rumpled * v ** 3 * (0.12 + 0.3 * (px - 0.1) + 0.035 * np.sin(px * 9))
        ridge = 1 - np.abs(billows(px * 1.9 + y * 1.3, y * 2.6 - px * 0.9, 2, 21)) * 2.2
        puff = 0.04 * np.clip(ridge, 0, 1) ** 2 * np.clip(v * 2.2, 0.15, 1) + 0.05 * np.exp(-((v - 0.9) / 0.09) ** 2)
        px, pz = px + np.sign(px) * puff * np.sin(turn) * 0.7, pz + puff * np.cos(turn)
    else:
        pz = pz + 0.005 * billows(px * 3, y * 3, 3, 5)
        px = px + np.sign(px) * np.sin(turn) * 0.007 * np.sin(y * 23) * np.clip(fall / 0.1, 0, 1)
    points = np.stack([x + px, y, 0.555 + lift + pz], axis=-1)
    one = indoors.surface_mesh(kit, "cover", points, surface)
    thick = one.modifiers.new("thick", "SOLIDIFY")
    thick.thickness, thick.offset = 0.012, 1
    return one


# The kitchen


def _kitchen(kit, use):
    """A cupboard with a sink and a gas ring, and above it a shelf with what one person needs."""
    wall = frame((LEFT, NEAR, 0), (LEFT, FAR, 0))
    start, end = 1.75 - NEAR, 3.32 - NEAR
    middle, long = (start + end) / 2, end - start
    paint = kit.surface("kitchen paint", "#75806f", "#5f695b", rough=0.4, bump=0.15, grime=0.7, sheltered=True)
    parts = Pieces(11)
    parts.add((long, 0.46, 0.76), (middle, -0.23, 0.46), wall, chamfer=0.004)
    for index in range(3):
        at = start + (index + 0.5) * long / 3
        parts.add((long / 3 - 0.02, 0.018, 0.66), (at, -0.469, 0.45), wall, chamfer=0.004)
    parlour.crisp(parts.built(kit, paint, "cupboard"))
    for index in range(3):
        at = start + (index + 0.5) * long / 3 + 0.17 * (1 if index % 2 == 0 else -1)
        kit.turned([(0.009, 0), (0.007, 0.012), (0.017, 0.02), (0.016, 0.028), (0.001, 0.032)], tuple(wall @ Vector((at, -0.477, 0.68))), use["brass"], turn=(0, math.pi / 2, 0), sides=20)
    top = Pieces(12)
    top.add((long + 0.03, 0.5, 0.032), (middle, -0.25, 0.86), wall, chamfer=0.006)
    parlour.crisp(top.built(kit, use["wood"], "worktop"))
    kit.box((0.012, long, 0.42), (LEFT + 0.006, middle + NEAR, 0.876), kit.surface("kitchen tiles", "#b5af9e", "#9c9684", pattern="tiles", size=0.18, rough=0.2, bump=0.3, grime=0.6, sheltered=True), bevel=0)
    ring = wall @ Vector((end - 0.36, -0.25, 0.876))
    kit.box((0.36, 0.52, 0.06), tuple(ring), use["iron"], bevel=0.012)
    for off in (-0.13, 0.13):
        at = ring + Vector((0, off, 0.06))
        kit.turned([(0.045, 0), (0.045, 0.012), (0.03, 0.02), (0.001, 0.02)], tuple(at), use["black"], sides=28)
        kit.tube([tuple(at + Vector((math.cos(a) * 0.09, math.sin(a) * 0.09, 0.03))) for a in np.linspace(0, math.tau, 37)], 0.005, use["black"], sides=8)
        for index in range(4):
            a = index * math.pi / 2 + 0.78
            kit.tube([tuple(at + Vector((math.cos(a) * r, math.sin(a) * r, z))) for r, z in ((0.035, 0.032), (0.105, 0.032), (0.112, 0.0))], 0.005, use["black"], sides=8)
        kit.turned([(0.016, 0), (0.014, 0.02), (0.001, 0.022)], tuple(ring + Vector((0.18, off, 0.03))), use["black"], turn=(0, math.pi / 2, 0), sides=18)
    _kettle(kit, use, ring + Vector((0, 0.13, 0.097)))
    pan = ring + Vector((0, -0.13, 0.097))
    kit.turned([(0.075, 0), (0.08, 0.006), (0.08, 0.085), (0.084, 0.088), (0.076, 0.085), (0.075, 0.01), (0.001, 0.01)], tuple(pan), use["iron"], sides=40)
    kit.tube([tuple(pan + Vector((0.06, -0.055, 0.07))), tuple(pan + Vector((0.17, -0.14, 0.085)))], 0.008, use["black"], sides=10)
    basin = wall @ Vector((start + 0.42, -0.26, 0.879))
    kit.box((0.36, 0.44, 0.014), tuple(basin), use["china"], bevel=0.006)
    kit.box((0.29, 0.37, 0.002), tuple(basin + Vector((0, 0, 0.0135))), kit.surface("basin", "#6b675d", "#55514a", rough=0.25, sheltered=True), bevel=0)
    kit.tube([(LEFT + 0.01, basin.y, 1.1), (LEFT + 0.07, basin.y, 1.11), (LEFT + 0.13, basin.y, 1.1), (LEFT + 0.15, basin.y, 1.04)], 0.01, use["brass"], sides=12)
    kit.tube([(LEFT + 0.06, basin.y - 0.03, 1.145), (LEFT + 0.06, basin.y + 0.03, 1.145)], 0.006, use["brass"], sides=8)
    kit.tube([(LEFT + 0.06, basin.y, 1.11), (LEFT + 0.06, basin.y, 1.145)], 0.007, use["brass"], sides=8)
    shelf = Pieces(13)
    shelf.add((long - 0.2, 0.2, 0.024), (middle, -0.1, 1.55), wall, chamfer=0.004)
    for x in (start + 0.3, end - 0.3):
        shelf.add((0.018, 0.1, 0.09), (x, -0.05, 1.495), wall, chamfer=0.004)
    parlour.crisp(shelf.built(kit, use["wood"], "kitchen shelf"))
    cup = kit.model("cup", lambda: _cup(kit, use["china"]))
    for index in range(3):
        kit.again(cup, wall @ Vector((end - 0.25 - index * 0.12, -0.11, 1.558)), 0.4 + index * 0.3)
    tins = [kit.surface(f"tin {name}", name, rough=0.4, metal=0.3, wear=0.3, grime=0.5, sheltered=True) for name in ("#6a3a2c", "#46574f", "#8a7748")]
    for index, tin in enumerate(tins):
        high = 0.17 - index * 0.025
        kit.turned([(0.045, 0), (0.045, high), (0.048, high), (0.048, high + 0.022), (0.001, high + 0.024)], tuple(wall @ Vector((start + 0.35 + index * 0.13, -0.1, 1.562))), tin, sides=32)
    for index in range(5):
        kit.turned([(0.05, 0), (0.1, 0.014), (0.098, 0.016), (0.001, 0.006)], tuple(wall @ Vector((middle + 0.16, -0.1, 1.562 + index * 0.008))), use["china"], sides=40)
    towel = parlour.drapery(kit, 0.24, 0.42, use["linen"], folds=2, wave=0.012, seed=6, puddle=0.0)
    towel.matrix_world = wall @ Matrix.Translation((end - 0.5, -0.515, 0.8))
    kit.tube([wall @ Vector((end - 0.54, -0.515, 0.8)), wall @ Vector((end - 0.22, -0.515, 0.8))], 0.006, use["steel"], sides=8)


def _kettle(kit, use, at):
    kit.turned([(0.085, 0), (0.092, 0.01), (0.09, 0.06), (0.072, 0.115), (0.045, 0.135), (0.045, 0.14), (0.02, 0.15), (0.008, 0.153), (0.008, 0.162), (0.015, 0.168), (0.012, 0.18), (0.001, 0.182)], tuple(at), use["steel"], sides=48)
    kit.tube([tuple(at + Vector(one)) for one in ((0.05, -0.05, 0.05), (0.085, -0.085, 0.075), (0.1, -0.1, 0.115), (0.115, -0.115, 0.13))], [0.022, 0.016, 0.011, 0.01], use["steel"], sides=16)
    kit.tube([tuple(at + Vector((math.cos(a) * 0.052, -math.cos(a) * 0.052, 0.12 + math.sin(a) * 0.115))) for a in np.linspace(0.05, math.pi - 0.05, 20)], 0.007, use["black"], sides=12)


# What hangs on the walls


def _coat(kit, use):
    """The coat of a porter, brushed every evening, and the shoes that go with it."""
    x, y = -1.6, FAR
    rail = Pieces(14)
    rail.add((0.62, 0.022, 0.09), (x, y - 0.011, 1.79), chamfer=0.006)
    parlour.crisp(rail.built(kit, use["wood"], "coat rail"))
    for off in (-0.22, 0.0, 0.22):
        kit.tube([(x + off, y - 0.02, 1.8), (x + off, y - 0.06, 1.79), (x + off, y - 0.075, 1.81), (x + off, y - 0.075, 1.835)], 0.006, use["brass"], sides=10)
    cloth = kit.surface("porter's cloth", "#262c3a", "#1b202b", rough=0.9, bump=0.2, sheen=0.15, grime=0.15, size=0.15, sheltered=True)
    v, a = np.meshgrid(np.linspace(0, 1, 130), np.linspace(0, math.tau, 220, endpoint=False), indexing="ij")
    knots = ((0, 0.055, 0.045), (0.05, 0.075, 0.055), (0.09, 0.15, 0.06), (0.14, 0.2, 0.07), (0.3, 0.205, 0.08), (0.52, 0.2, 0.08), (0.8, 0.235, 0.09), (1.0, 0.255, 0.095))
    rx, ry = (np.interp(v, [one[0] for one in knots], [one[part] for one in knots]) for part in (1, 2))
    fold = np.clip((v - 0.2) / 0.8, 0, 1) * (0.1 * np.sin(a * 7 + np.sin(v * 4) * 0.6) + 0.05 * np.sin(a * 13 + 1 + v * 2))
    front = np.sin(a) < 0
    open_ = 0.012 * np.exp(-((np.cos(a) * rx - 0.02) / 0.012) ** 2) * front
    points = np.stack([x + np.cos(a) * rx * (1 + fold * 0.3), y - 0.1 + np.sin(a) * ry * (1 + fold) + open_, 1.8 - v * 1.05], axis=-1)
    indoors.surface_mesh(kit, "coat", points[::-1], cloth, around=True)
    for side in (-1, 1):
        arm = [(x + side * 0.165, y - 0.1, 1.665), (x + side * 0.225, y - 0.105, 1.58), (x + side * 0.25, y - 0.115, 1.4), (x + side * 0.255, y - 0.13, 1.22), (x + side * 0.245, y - 0.15, 1.05)]
        t = np.linspace(0, 4, 26)
        smooth = np.column_stack([np.interp(t, range(5), [one[axis] for one in arm]) for axis in range(3)])
        kit.tube([tuple(one) for one in smooth], [0.055 - 0.011 * step / 25 + 0.0025 * math.sin(step * 1.9) for step in range(26)], cloth, sides=20)
        kit.tube([tuple(smooth[-4]), tuple(smooth[-3])], 0.049, kit.surface("coat braid", "#8a7440", "#6b5930", rough=0.6, metal=0.4, sheltered=True), sides=20)
        lapel = [(x + 0.01 + side * 0.012, y - 0.184, 1.42), (x + side * 0.095, y - 0.176, 1.56), (x + side * 0.075, y - 0.168, 1.66), (x + side * 0.052, y - 0.15, 1.76), (x + side * 0.02, y - 0.155, 1.7)]
        kit.shape("lapel", lapel, [(0, 1, 2, 3, 4) if side > 0 else (4, 3, 2, 1, 0)], cloth).modifiers.new("thick", "SOLIDIFY").thickness = 0.008
        for row in range(4):
            z = 1.4 - row * 0.095
            kit.turned([(0.011, 0), (0.0105, 0.003), (0.006, 0.006), (0.001, 0.007)], (x + 0.02 + side * 0.055, y - 0.181 - row * 0.002, z), use["brass"], turn=(math.pi / 2, 0, 0), sides=18)
    kit.box((0.42, 0.34, 0.008), (x, y - 0.4, 0.0), kit.surface("door mat", "#8f846c", "#786e59", rough=0.95, bump=0.6, sheltered=True), bevel=0.003)
    leather = kit.surface("polished leather", "#0d0c0c", "#080707", rough=0.12, bump=0.05, grime=0.1, sheltered=True)
    shoe = kit.model("shoe", lambda: _shoe(kit, leather, use["black"]))
    for side in (-1, 1):
        kit.again(shoe, (x + side * 0.062, y - 0.27, 0.008), side * 0.04)


def _shoe(kit, leather, sole):
    """The heel stands on the origin and the toe points to -y."""
    t, a = np.meshgrid(np.linspace(0, 1, 60), np.linspace(0, math.tau, 40, endpoint=False), indexing="ij")
    wide = np.interp(t, (0, 0.03, 0.2, 0.45, 0.7, 0.88, 0.97, 1), (0.004, 0.024, 0.032, 0.034, 0.046, 0.041, 0.022, 0.003))
    high = np.interp(t, (0, 0.03, 0.2, 0.4, 0.55, 0.72, 0.9, 0.98, 1), (0.05, 0.085, 0.09, 0.098, 0.08, 0.052, 0.042, 0.024, 0.008))
    sunk = 0.045 * np.clip(np.sin(a), 0, 1) ** 6 * np.interp(t, (0.05, 0.09, 0.3, 0.36), (0, 1, 1, 0))
    body = np.stack([np.cos(a) * wide, -t * 0.285, 0.018 + np.maximum(np.sin(a), 0) ** 0.75 * high - sunk], axis=-1)
    base = [indoors.surface_mesh(kit, "shoe", body, leather, around=True)]
    outline = [(math.copysign(w + 0.004, side), -s * 0.288) for side, order in ((1, 1), (-1, -1)) for s, w in list(zip((0.0, 0.05, 0.3, 0.45, 0.7, 0.88, 0.97, 1.0), (0.014, 0.028, 0.032, 0.033, 0.046, 0.041, 0.024, 0.006)))[::order]]
    count = len(outline)
    for low, top, part in ((0.012, 0.022, outline), (0.0, 0.014, [(px, max(py, -0.075)) for px, py in outline])):
        spots = [(px, py, z) for z in (low, top) for px, py in part]
        base.append(kit.shape("sole", spots, [tuple(range(count)), tuple(reversed(range(count, 2 * count)))] + [((i + 1) % count, i, count + i, count + (i + 1) % count) for i in range(count)], sole))
    for row in range(4):
        y, z = -0.115 - row * 0.014, 0.113 - row * 0.008
        base.append(kit.tube([(-0.014, y, z - 0.004), (0, y, z), (0.014, y, z - 0.004)], 0.0016, sole, sides=6))
    return base


def _snapshot(seed, wide, high):
    """An old photograph: somebody or two in front of something, too faded to say who."""
    rng = np.random.default_rng(seed)
    w, h = 300, int(300 * high / wide)
    page = Image.new("L", (w, h), 168)
    draw = ImageDraw.Draw(page)
    line = h * rng.uniform(0.5, 0.68)
    draw.rectangle((0, line, w, h), fill=112)
    if seed % 3 == 0:
        draw.polygon([(0, line), (w * 0.3, line - h * 0.22), (w * 0.55, line - h * 0.06), (w * 0.8, line - h * 0.25), (w, line)], fill=136)
    elif seed % 3 == 1:
        draw.rectangle((w * 0.1, h * 0.16, w * 0.62, line + 4), fill=134)
        for x in (0.18, 0.34, 0.5):
            draw.rectangle((w * x, h * 0.26, w * (x + 0.07), h * 0.42), fill=92)
    people = 1 + seed % 2
    for index in range(people):
        x, size = w * (0.5 + (index - (people - 1) / 2) * 0.3 + rng.uniform(-0.05, 0.05)), h * rng.uniform(0.095, 0.115)
        head = h * rng.uniform(0.33, 0.4)
        tone = int(rng.uniform(38, 84))
        draw.polygon([(x - size * 0.4, head + size), (x + size * 0.4, head + size), (x + size * 1.7, head + size * 1.9), (x + size * 1.9, h), (x - size * 1.9, h), (x - size * 1.7, head + size * 1.9)], fill=tone)
        draw.ellipse((x - size * 0.84, head - size * 1.12, x + size * 0.84, head + size * 0.7), fill=tone + 12)
        draw.ellipse((x - size * 0.62, head - size * 0.72, x + size * 0.62, head + size), fill=162)
    grey = np.asarray(page.filter(ImageFilter.GaussianBlur(4.5)), float) / 255
    v, u = np.mgrid[0:h, 0:w] / np.array((h, w)).reshape(2, 1, 1)
    grey = grey * (1 - 0.35 * ((u - 0.5) ** 2 + (v - 0.5) ** 2) * 2) + rng.normal(0, 0.018, (h, w))
    tint = np.array((1.0, 0.9, 0.74))
    return Image.fromarray(((0.1 + grey[..., None] * 0.78) * tint * 255).clip(0, 255).astype(np.uint8))


def _photographs(kit, use):
    far, right = frame((LEFT, FAR, 0), (RIGHT, FAR, 0)), frame((RIGHT, FAR, 0), (RIGHT, NEAR, 0))
    mount = kit.surface("photo mount", "#b8b09a", "#a39b85", rough=0.95, sheltered=True)
    dark, light = Pieces(15), Pieces(16)
    hung = ((far, 0.58, 1.62, 0.26, 0.34), (far, 0.95, 1.74, 0.22, 0.17), (far, 0.95, 1.5, 0.22, 0.17), (far, 1.34, 1.64, 0.3, 0.38), (far, 1.74, 1.76, 0.17, 0.22), (far, 1.74, 1.48, 0.17, 0.22), (far, 2.14, 1.62, 0.34, 0.26), (right, 0.9 + LEFT, 1.6, 0.26, 0.34), (right, 1.35 + LEFT, 1.66, 0.22, 0.17))
    for index, (wall, x, z, wide, high) in enumerate(hung):
        at = x - LEFT
        lean = Matrix.Rotation((0.0, 0.012, -0.01, 0.0, 0.015, -0.008, 0.01, 0.0, 0.02)[index], 3, "Y")
        frames = dark if index % 3 else light
        place = wall @ Matrix.Translation((at, 0, z)) @ lean.to_4x4()
        for dx, dz, w, h in ((0, high / 2, wide + 0.02, 0.02), (0, -high / 2, wide + 0.02, 0.02), (-wide / 2, 0, 0.02, high), (wide / 2, 0, 0.02, high)):
            frames.add((w, 0.022, h), (dx, -0.011, dz), place, chamfer=0.004)
        for size, deep, surface in ((1.0, 0.004, mount), (0.76, 0.006, parlour.shown(kit, f"snapshot {index}", _snapshot(index + 3, wide, high), rough=0.35, coat=0.6))):
            one = indoors.sheet(kit, (0, 0, 0), wide * size, high * size, surface)
            one.matrix_world = place @ Matrix.Translation((0, -deep, 0)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    parlour.crisp(dark.built(kit, use["wood"], "photo frames"))
    parlour.crisp(light.built(kit, use["brass"], "photo frames"))
