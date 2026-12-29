"""A vaulted cellar that somebody has made a home of: a chair by candlelight, books, a gramophone, and a coffin to sleep in."""
import math

import numpy as np
from mathutils import Matrix, Vector

import sky
from places import brickwork, indoors, parlour
from places.brickwork import Barrel
from places.indoors import Arch, Pieces, frame

HALF, NEAR, FAR = 2.7, -3.0, 5.2
VAULT = Barrel(HALF, 1.25, 3.2)
ALCOVE = 1.55
TABLE = Vector((-0.52, 2.35, 0))


def build(kit):
    sky.hang(kit, sun=20, clouds=0.2)
    use = _surfaces(kit)
    _cellar(kit, use)
    _bed(kit, use)
    _seat(kit, use)
    _books(kit, use)
    _music(kit, use)
    _candles(kit, use)
    kit.fog(0.012, size=(2 * HALF - 0.05, FAR - NEAR + ALCOVE - 0.1, 3.1), at=(0, (FAR + NEAR + ALCOVE) / 2, 0.02))
    kit.panel((-0.6, NEAR + 0.3, 2.4), (0.2, 3, 0.4), 1.6, 0.8, "#8fa3b8", 7).visible_glossy = False
    kit.camera((0.25, -2.4, 1.62), (0.0, 5, 1.08), lens=25)
    return {"key": 0.95, "glow": 0.4, "colour": 0.84}


def _surfaces(kit):
    return {
        "brick": brickwork.bricks(kit, "cellar brick", "#66544a", "#2b2522", rough=0.85),
        "lime": brickwork.lime(kit),
        "stone": kit.surface("cellar stone", "#7a7266", "#454039", pattern="stones", rough=0.5, bump=0.6, grime=1.0, sheltered=True),
        "wood": parlour.mahogany(kit),
        "oak": kit.surface("cellar oak", "#4a3526", "#22170f", pattern="wood", rough=0.6, bump=0.5, grime=0.7, sheltered=True),
        "ebony": kit.surface("ebony", "#1a1210", "#0b0807", pattern="wood", rough=0.2, bump=0.12, grime=0.3, sheltered=True),
        "satin": kit.surface("bone satin", "#d8cbb2", "#b3a386", rough=0.42, bump=0.12, sheen=0.4, grime=0.2, sheltered=True),
        "brass": parlour.brass(kit),
        "iron": kit.surface("cellar iron", "#2a2523", "#181514", rough=0.6, metal=0.7, wear=0.4, sheltered=True),
    }


def _cellar(kit, use):
    brick, lime = use["brick"], use["lime"]
    long = FAR - NEAR
    for wall, seed in ((frame((-HALF, NEAR, 0), (-HALF, FAR, 0)), 2), (frame((HALF, FAR, 0), (HALF, NEAR, 0)), 3)):
        brickwork.wall(kit, wall, long, VAULT.spring, brick, lime, seed=seed)
    VAULT.lining(kit, NEAR, FAR, brick, lime, seed=4)
    ribs = Pieces(5)
    for y in (-0.55, 3.75):
        VAULT.rib(ribs, y, deep=0.46, thick=0.24)
    far = frame((-HALF, FAR, 0), (HALF, FAR, 0))
    hole = Arch(HALF, 0, 1.2, 1.32)
    brickwork.wall(kit, far, 2 * HALF, 3.3, brick, lime, openings=[Arch(HALF, 0, 1.2, 1.32 + 0.22)], seed=6)
    brickwork.arch(ribs, hole, far, deep=0.36, rings=2, out=0.03)
    for side in (-1, 1):
        for row in range(int(1.2 / 0.079)):
            ribs.add((0.23 - 0.01, 0.36, 0.068), (HALF + side * (1.32 + 0.115), 0.15, (row + 0.5) * 0.079), far, chamfer=0.007, rough=0.003)
    ribs.built(kit, brick, "ribs")
    small = Barrel(1.42, 1.2, 2.62)
    small.lining(kit, FAR + 0.3, FAR + ALCOVE, brick, lime, seed=7)
    for side, wall in ((-1, frame((-1.42, FAR + 0.3, 0), (-1.42, FAR + ALCOVE, 0))), (1, frame((1.42, FAR + ALCOVE, 0), (1.42, FAR + 0.3, 0)))):
        brickwork.wall(kit, wall, ALCOVE - 0.3, 1.2, brick, lime, seed=8 + side)
    brickwork.wall(kit, frame((-1.42, FAR + ALCOVE, 0), (1.42, FAR + ALCOVE, 0)), 2.84, 2.7, brick, lime, seed=11)
    kit.box((2 * HALF + 1, 0.3, 3.6), (0, NEAR - 0.15, 0), lime, bevel=0)
    for side in (-1, 1):
        kit.box((0.3, long + 3, 3.6), (side * (HALF + 0.6), 1.5, 0), lime, bevel=0)
        kit.box((1.4, 0.3, 3.6), (side * (HALF - 0.1), FAR + 0.62, 0), lime, bevel=0)
    indoors.flags(kit, (-HALF, NEAR, HALF, FAR + ALCOVE), use["stone"], size=0.52, uneven=0.004, chamfer=0.012, gap=0.012, seed=12)
    kit.box((8, 14, 0.2), (0, 2, -0.3), lime, bevel=0)


COFFIN = ((-1.02, 0.17), (-0.42, 0.335), (1.02, 0.15))


def _outline(grow=0.0):
    side = [(x + grow * np.sign(x) if abs(x) > 1 else x, half + grow) for x, half in COFFIN]
    return [(x, -half) for x, half in side] + [(x, half) for x, half in reversed(side)]


def _shell(kit, rings, surface, *, closed=(True, True), bevel=0.008, name="shell"):
    """Outlines of the same number of points at their own heights, joined into one body."""
    count = len(rings[0][0])
    spots = [(x, y, z) for outline, z in rings for x, y in outline]
    faces = [(r * count + i, r * count + (i + 1) % count, (r + 1) * count + (i + 1) % count, (r + 1) * count + i) for r in range(len(rings) - 1) for i in range(count)]
    if closed[0]:
        faces.append(tuple(reversed(range(count))))
    if closed[1]:
        faces.append(tuple(range((len(rings) - 1) * count, len(rings) * count)))
    one = kit.shape(name, spots, faces, surface, bevel=bevel)
    return indoors.with_grain(one, lambda p: p)


def _bed(kit, use):
    """The coffin stands open on two blocks before the alcove, its lid leans against the wall."""
    ledge = Pieces(13)
    for index in range(5):
        ledge.add((0.53 - 0.008, 0.62, 0.42), ((index - 2) * 0.53, FAR + ALCOVE - 0.32, 0.21), chamfer=0.02, rough=0.005)
    for index in range(4):
        ledge.add((0.67 - 0.008, 0.74, 0.09), ((index - 1.5) * 0.67, FAR + ALCOVE - 0.36, 0.465), chamfer=0.02, rough=0.004)
    here = Matrix.Translation((0.12, 4.35, 0)) @ Matrix.Rotation(math.radians(-62), 4, "Z")
    for x in (-0.55, 0.55):
        ledge.add((0.26, 0.74, 0.2), (x, 0, 0.1), here, chamfer=0.02, rough=0.005)
    ledge.built(kit, use["stone"], "ledge")
    base = here @ Matrix.Translation((0, 0, 0.2))
    made = [_shell(kit, [(_outline(0.035), 0), (_outline(0.035), 0.035), (_outline(0.0), 0.06), (_outline(0.012), 0.38), (_outline(0.03), 0.39), (_outline(0.03), 0.42), (_outline(-0.02), 0.42), (_outline(-0.03), 0.06)], use["ebony"], closed=(True, True))]
    made += _lining(kit, use)
    for side in (-1, 1):
        for x in (-0.68, 0.0, 0.62):
            half = np.interp(x, [one[0] for one in COFFIN], [one[1] for one in COFFIN]) + 0.02
            made += _handle(kit, use, (x, side * half, 0.24), side)
    for one in made:
        one.matrix_world = base @ one.matrix_basis
    lid = [_shell(kit, [(_outline(0.03), 0), (_outline(0.03), 0.025), (_outline(0.0), 0.04), (_outline(-0.05), 0.085), (_outline(-0.075), 0.09)], use["ebony"]),
           _shell(kit, [(_outline(-0.085), 0.088), (_outline(-0.095), 0.095)], use["brass"], bevel=0.002), _shell(kit, [(_outline(-0.105), 0.09), (_outline(-0.105), 0.0965)], use["ebony"], bevel=0.0)]
    leaning = Matrix.Translation((-1.98, FAR - 0.24, 1.06)) @ Matrix.Rotation(math.radians(-7), 4, "X") @ Matrix.Rotation(math.radians(-4), 4, "Y") @ Matrix((Vector((0, 0, -1)), Vector((1, 0, 0)), Vector((0, -1, 0)))).transposed().to_4x4()
    for one in lid:
        one.matrix_world = leaning @ one.matrix_basis


def _handle(kit, use, at, side):
    x, y, z = at
    arc = [(x + 0.085 * math.cos(a), y + side * (0.018 + 0.025 * math.sin(a)), z - 0.055 * math.sin(a)) for a in np.linspace(0, math.pi, 12)]
    made = [kit.tube(arc, 0.007, use["brass"], sides=10)]
    for way in (-1, 1):
        made.append(kit.turned([(0.022, 0), (0.02, 0.004), (0.008, 0.008), (0.008, 0.02)], (x + way * 0.085, y, z), use["brass"], turn=(-side * math.pi / 2, 0, 0), sides=18))
    return made


def _lining(kit, use):
    """Quilted sides that spill over the edge a little, a mattress and a pillow."""
    outline = np.array(_outline(-0.028) + _outline(-0.028)[:1])
    away = np.concatenate([[0], np.cumsum(np.hypot(*np.diff(outline, axis=0).T))])
    t = np.linspace(0, away[-1], 420)
    x, y = np.interp(t, away, outline[:, 0]), np.interp(t, away, outline[:, 1])
    rows = np.linspace(0, 1, 26)
    puff = 0.022 * np.abs(np.sin(t[None] / 0.075 * math.pi)) ** 0.7 * np.sin(np.clip(rows, 0, 1) * math.pi)[:, None] ** 0.5
    inward = 1 - (puff + 0.004) / np.maximum(np.hypot(x, y * 3), 0.3)[None]
    points = np.stack([x[None] * inward, y[None] * (inward - puff * 1.8), np.broadcast_to((0.1 + rows * 0.33)[:, None], puff.shape)], axis=-1)
    wool = indoors.surface_mesh(kit, "lining", points[:, ::-1], use["satin"])
    roll = kit.tube([(a, b, 0.428) for a, b in zip(x[::6], y[::6])], [0.016 + 0.004 * math.sin(i * 2.1) for i in range(len(x[::6]))], use["satin"], sides=12)
    bed = _shell(kit, [(_outline(-0.04), 0.06), (_outline(-0.045), 0.2)], use["satin"], bevel=0.03)
    pillow = indoors.pillow(kit, (0.34, 0.44, 0.16), (-0.74, 0, 0.3), use["satin"], power=0.6, turn=(0, math.radians(14), 0))
    return [wool, roll, bed, pillow]


def _seat(kit, use):
    parlour.rug(kit, "cellar", (0.12, 2.5, 0.0), 2.3, 3.3, turn=0.09, seed=3)
    kit.again(parlour.wing_chair(kit, "wing chair", parlour.leather(kit, "oxhide", "#4a2018", "#1d0c0a")), (1.22, 2.5, 0.014), -0.8)
    kit.again(parlour.round_table(kit, use["wood"], wide=0.62, high=0.6), TABLE + Vector((0, 0, 0.014)), 0.4)
    top = TABLE + Vector((0, 0, 0.615))
    parlour.candelabrum(kit, top + Vector((-0.05, 0.08, 0)), turn=0.25, watts=15)
    parlour.open_book(kit, top + Vector((0.1, -0.15, 0)), 0.35, 0.8)
    kit.again(indoors.goblet(kit, "stem", "#5a0a10"), top + Vector((-0.2, -0.12, 0)))


def _bookcase(kit, use, library, within, wide, high, levels, deep=0.3):
    parts = Pieces(int(wide * 10))
    for x in (0.0, wide / 2, wide):
        parts.add((0.035, deep, high), (x, -deep / 2, high / 2), within, chamfer=0.004)
    parts.add((wide + 0.12, deep + 0.05, 0.05), (wide / 2, -deep / 2, high + 0.02), within, chamfer=0.014)
    parts.add((wide + 0.08, deep + 0.03, 0.09), (wide / 2, -deep / 2, 0.045), within, chamfer=0.012)
    parts.add((wide, 0.02, high), (wide / 2, -0.01, high / 2), within, chamfer=0)
    room = (high - 0.1) / levels
    for level in range(levels):
        z = 0.1 + level * room
        parts.add((wide, deep - 0.01, 0.026), (wide / 2, -deep / 2, z), within, chamfer=0.004)
        for half in (0, 1):
            start = half * wide / 2 + 0.025
            library.row(within @ Matrix.Translation((0, -deep + 0.045, z + 0.014)), start, start + wide / 2 - 0.05, room - 0.03, deep * 0.72)
    parlour.crisp(parts.built(kit, use["oak"], "bookcase"))


def _books(kit, use):
    library = parlour.Library(kit, 31)
    _bookcase(kit, use, library, frame((-2.5, 0.05, 0), (-2.5, 3.45, 0)), 3.3, 1.86, 5)
    chance = kit.chance
    for x, y, count in ((-1.72, 1.2, 7), (-1.95, 1.62, 4), (-1.36, 4.75, 8), (1.75, 3.2, 5), (-0.95, 3.05, 5), (-1.02, 2.72, 2), (1.5, 0.75, 3)):
        library.pile((x, y, 0.004 if abs(x) > 1.2 else 0.018), count, chance.uniform(0, 3))
    for y, count in ((0.7, 3), (2.2, 4), (2.9, 2)):
        library.pile((-2.34, y, 1.905), count, math.pi / 2 + chance.uniform(-0.2, 0.2))
    library.built()


def _music(kit, use):
    """A gramophone on a chest against the right wall."""
    wood, metal = use["wood"], use["brass"]
    chest = Pieces(41)
    x, y = 2.24, 2.1
    chest.add((0.52, 1.25, 0.74), (x, y, 0.45), chamfer=0.012)
    chest.add((0.6, 1.35, 0.04), (x - 0.01, y, 0.84), chamfer=0.012)
    chest.add((0.56, 1.3, 0.08), (x, y, 0.06), chamfer=0.014)
    for level in range(3):
        for half in (-1, 1):
            chest.add((0.02, 0.58, 0.21), (x - 0.265, y + half * 0.305, 0.215 + level * 0.235), chamfer=0.007)
            for pull in (-0.13, 0.13):
                kit.turned([(0.006, 0), (0.007, 0.012), (0.015, 0.02), (0.012, 0.03), (0.001, 0.032)], (x - 0.275, y + half * 0.305 + pull, 0.225 + level * 0.235), metal, turn=(0, -math.pi / 2, 0), sides=16)
    parlour.crisp(chest.built(kit, wood, "chest"))
    top = Matrix.Translation((x - 0.02, y + 0.12, 0.862)) @ Matrix.Rotation(math.radians(-72), 4, "Z")
    case = Pieces(42)
    for size, z in (((0.42, 0.4, 0.03), 0.015), ((0.38, 0.36, 0.11), 0.085), ((0.41, 0.39, 0.02), 0.15)):
        case.add(size, (0, 0, z), top, chamfer=0.008)
    parlour.crisp(case.built(kit, wood, "gramophone case"))
    black = kit.surface("shellac", "#0c0b0b", "#070606", rough=0.22, bump=0.05, grime=0.1, sheltered=True)
    kit.turned([(0.145, 0), (0.145, 0.004), (0.001, 0.0045)], top @ Vector((0, -0.01, 0.168)), black, sides=64)
    kit.turned([(0.045, 0), (0.045, 0.0012), (0.001, 0.0012)], top @ Vector((0, -0.01, 0.1725)), kit.surface("record label", "#5a1512", "#3a0d0b", rough=0.7, sheltered=True), sides=40)
    kit.turned([(0.15, 0), (0.152, 0.006), (0.15, 0.01)], top @ Vector((0, -0.01, 0.16)), metal, sides=64)
    path = [top @ Vector(one) for one in ((0.0, 0.17, 0.14), (0.0, 0.2, 0.2), (0.0, 0.19, 0.28), (0.0, 0.13, 0.34), (0.0, 0.06, 0.355))]
    kit.tube(path, [0.014, 0.015, 0.018, 0.023, 0.028], metal, sides=20)
    kit.tube([top @ Vector(one) for one in ((0.0, 0.17, 0.22), (0.05, 0.1, 0.215), (0.075, 0.02, 0.195), (0.07, -0.02, 0.18))], [0.008, 0.008, 0.009, 0.014], metal, sides=12)
    kit.tube([top @ Vector(one) for one in ((0.2, 0.0, 0.09), (0.27, 0.0, 0.09), (0.27, 0.0, 0.03), (0.3, 0.0, 0.03))], 0.006, metal, sides=8)
    _horn(kit, metal, top @ Matrix.Translation((0, 0.06, 0.355)))
    kit.again(kit.model("record sleeve", lambda: kit.box((0.27, 0.27, 0.004), (0, 0, 0), kit.surface("sleeves", "#6f5f45", "#4a3d2b", rough=0.9, sheltered=True), bevel=0)), (x + 0.02, y - 0.42, 0.863), 0.3)
    for index in range(1, 7):
        kit.again(kit.models["record sleeve"], (x + kit.chance.uniform(-0.02, 0.03), y - 0.42 + kit.chance.uniform(-0.02, 0.02), 0.863 + index * 0.0045), kit.chance.uniform(-0.2, 0.4))


def _horn(kit, metal, within):
    """Eight petals that open towards the room."""
    t, a = np.meshgrid(np.linspace(0, 1, 40), np.linspace(0, math.tau, 128, endpoint=False), indexing="ij")
    flare = 0.026 + 0.05 * t + 0.21 * t ** 4.2
    petal = 1 + 0.085 * t ** 5 * np.abs(np.cos(a * 4)) - 0.03 * t ** 2 * np.exp(-(np.cos(a * 4) / 0.16) ** 2)
    radius = flare * petal
    along = 0.42 * t - 0.03 * t ** 8
    rise = 0.24 * t ** 1.4
    points = np.stack([np.cos(a) * radius, -along * 0.9 + np.sin(a) * radius * 0.42 * t, rise + np.sin(a) * radius * (1 - 0.12 * t)], axis=-1)
    for skin, shrink in ((points, 1.0), (points[:, ::-1], 1.0)):
        one = indoors.surface_mesh(kit, "horn", skin, metal, around=True)
        one.matrix_world = within


def _candles(kit, use):
    """Stumps that have burnt down where they stand."""
    chance = kit.chance
    groups = ((-0.72, FAR + ALCOVE - 0.4, 0.51, 6, 7), (0.1, FAR + ALCOVE - 0.3, 0.51, 4, 5), (0.78, FAR + ALCOVE - 0.42, 0.51, 5, 7), (2.2, 1.55, 0.862, 2, 2.5))
    for x, y, z, count, watts in groups:
        middle = Vector((x, y, z))
        for index in range(count):
            a = index * 2.39996
            r = 0.05 * math.sqrt(index) * 1.25
            tall = (0.24, 0.15, 0.09, 0.19, 0.06, 0.12)[index % 6]
            at = middle + Vector((math.cos(a) * r, math.sin(a) * r, 0))
            kit.turned([(0.05, 0), (0.044, 0.003), (0.03, 0.006), (0.001, 0.007)], at, indoors.wax(kit), sides=18)
            indoors.candle(kit, at, tall, wide=0.02, light=False, seed=index + chance.random())
        kit.lamp(middle + Vector((0, -0.04, 0.32)), "#ff9d4d", watts, size=0.07, kind="fire", always=True)
