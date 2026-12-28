"""A timbered taproom with a great fireplace, long tables, a bar in the corner and stairs up to the rooms."""
import math

from mathutils import Euler, Matrix, Vector

import sky
from places import indoors
from places.indoors import Pieces, frame

LEFT, RIGHT, NEAR, FAR, HIGH = -4.9, 4.9, -2.7, 8.4, 3.25
HEARTH = -0.35


def build(kit):
    sky.hang(kit, sun={"MORNING": -72, "DAY": -66, "EVENING": -58, "NIGHT": -60}[kit.air.time], clouds=0.35)
    indoors.outside(kit, {"MORNING": 8, "DAY": 8, "EVENING": 8, "NIGHT": 14}[kit.air.time], {"MORNING": 3, "DAY": 4, "EVENING": 1.6, "NIGHT": 3}[kit.air.time])
    wood = _woods(kit)
    _shell(kit, wood)
    _fireplace(kit, wood)
    _stairs(kit, wood)
    _bar(kit, wood)
    _tables(kit, wood)
    _hanging(kit, wood)
    kit.fog(0.0075, size=(LEFT * -2 - 0.2, FAR - NEAR - 0.2, HIGH - 0.1), at=(0, (FAR + NEAR) / 2, 0.02))
    kit.panel((0, 2.6, 2.2), (0, 3.4, 4), 6, 7, "#ffc79c", 16)
    kit.camera((0.55, -2.35, 1.5), (-0.4, 8, 1.72), lens=22)
    return {"key": {"NIGHT": 2.1, "EVENING": 1.05, "MORNING": 0.8, "DAY": 0.92}[kit.air.time], "glow": 0.32, "colour": 0.93}


def _woods(kit):
    return {
        "oak": kit.surface("dark oak", "#5a3d28", "#2e1d12", pattern="wood", rough=0.62, bump=0.7, grime=0.6, sheltered=True),
        "board": kit.surface("floor board", "#74533a", "#594029", pattern="wood", rough=0.46, bump=0.6, grime=0.7, sheltered=True),
        "table": kit.surface("table wood", "#8a5e39", "#573620", pattern="wood", rough=0.42, bump=0.5, grime=0.5, sheltered=True),
        "iron": kit.surface("black iron", "#2a2a2c", "#1a1a1b", rough=0.5, metal=0.85, bump=0.6, wear=0.25, sheltered=True),
        "pewter": kit.surface("pewter", "#9b9a96", "#6d6c69", rough=0.33, metal=0.95, grime=0.5, sheltered=True),
        "copper": kit.surface("pan copper", "#b8663c", "#7a3d24", rough=0.28, metal=1.0, grime=0.5, sheltered=True),
        "clay": kit.surface("clay", "#a5714a", "#7c4e31", rough=0.5, bump=0.2, sheltered=True),
    }


def _shell(kit, wood):
    middle = (NEAR + FAR) / 2
    indoors.boards(kit, (LEFT, NEAR, RIGHT, FAR), wood["board"], wide=0.21, long=2.8, uneven=0.003)
    kit.box((11, 12, 0.2), (0, middle, -0.3), wood["oak"], bevel=0)
    plaster = kit.surface("lime plaster", "#dcc9a6", "#b89e75", rough=0.9, bump=0.9, size=1.5, grime=0.5, sheltered=True)
    stone = kit.surface("field stone", "#8f8576", "#5d564c", pattern="stones", rough=0.85, bump=1.0, grime=0.8, sheltered=True)
    mortar = kit.surface("mortar", "#6f6557", "#514a40", rough=0.95, bump=0.5, grime=0.8, sheltered=True)
    walls = {"left": frame((LEFT, NEAR, 0), (LEFT, FAR, 0)), "far": frame((LEFT, FAR, 0), (RIGHT, FAR, 0)), "right": frame((RIGHT, FAR, 0), (RIGHT, NEAR, 0)), "near": frame((RIGHT, NEAR, 0), (LEFT, NEAR, 0))}
    long = FAR - NEAR
    left = [(3.35, 1.45), (6.2, 1.45), (9.0, 1.3)]
    far = [(7.3, 1.35)]
    beams = Pieces(5)
    for name, wall in walls.items():
        wide = long if name in ("left", "right") else RIGHT - LEFT
        holes = {"left": left, "far": far}.get(name, [])
        indoors.masonry(kit, wall, wide, 0.95, stone, mortar, row=0.24, long=0.42, seed=len(name), relief=0.035, rough=0.012, chamfer=0.022)
        edges = [0.0] + [edge for at, size in holes for edge in (at - size / 2, at + size / 2)] + [wide]
        for start, end in zip(edges[::2], edges[1::2]):
            kit.box((end - start, 0.3, HIGH - 0.05), (0, 0, 0), plaster, bevel=0).matrix_world = wall @ Matrix.Translation(((start + end) / 2, 0.19, 0.95))
        for at, size in holes:
            for low, high in ((0.95, 1.1), (2.45, HIGH + 0.9)):
                kit.box((size, 0.3, high - low), (0, 0, 0), plaster, bevel=0).matrix_world = wall @ Matrix.Translation((at, 0.19, low))
            _window(kit, wall, at, size, 1.1, 2.45, beams, wood)
        beams.add((wide, 0.2, 0.2), (wide / 2, 0.06, 1.02), wall, chamfer=0.018, rough=0.006)
        beams.add((wide, 0.2, 0.24), (wide / 2, 0.06, HIGH - 0.14), wall, chamfer=0.018, rough=0.006)
        posts = [at for at in (0.1, 2.35, 4.75, 7.55, 10.05, wide - 0.1) if at <= wide and all(abs(at - hole) > size / 2 for hole, size in holes)]
        if name == "far":
            posts = [0.1, 2.6, 6.35, 8.25, wide - 0.1]
        for at in posts:
            beams.add((0.21, 0.24, HIGH - 1.0), (at, 0.05, (HIGH + 1.0) / 2), wall, chamfer=0.02, rough=0.006)
            for side in (-1, 1):
                if 0 < at + side * 0.8 < wide and name == "right":
                    beams.beam((at + side * 0.05, 0.07, 1.75), (at + side * 0.75, 0.07, HIGH - 0.25), (0.15, 0.13), wall, chamfer=0.015)
    for x in (LEFT - 0.27, RIGHT + 0.27):
        for y in (NEAR - 0.27, FAR + 0.27):
            kit.box((0.5, 0.5, HIGH + 0.9), (x, y, 0), plaster, bevel=0)
    joists = [-1.35 + index * 1.62 for index in range(6)]
    for y in joists:
        beams.add((RIGHT - LEFT, 0.26, 0.34), (0, y, HIGH - 0.12), chamfer=0.028, rough=0.006)
        for side in (LEFT, RIGHT):
            beams.beam((side, y, HIGH - 0.95), (side - math.copysign(0.75, side), y, HIGH - 0.22), (0.16, 0.18), chamfer=0.02)
    for x in (-1.75, 1.95):
        beams.add((0.3, long, 0.3), (x, middle, HIGH - 0.4), chamfer=0.03, rough=0.008)
    y = 4.2
    for x in (-1.75, 1.95):
        beams.add((0.24, 0.24, HIGH - 0.5), (x, y, (HIGH - 0.5) / 2), chamfer=0.03, rough=0.008)
        beams.add((0.36, 0.36, 0.16), (x, y, 0.08), chamfer=0.025)
        for way in (-1, 1):
            beams.beam((x, y + way * 0.05, 2.05), (x, y + way * 0.8, HIGH - 0.5), (0.14, 0.16), chamfer=0.02)
    beams.built(kit, wood["oak"], "beams")
    indoors.boards(kit, (LEFT, NEAR, RIGHT, FAR), wood["oak"], wide=0.24, long=3.4, seed=12, level=HIGH + 0.05)
    kit.box((11, 12, 0.2), (0, middle, HIGH + 0.06), wood["oak"], bevel=0)
    kit.box((11.6, 12.8, 0.2), (0, middle, HIGH + 0.8), wood["oak"], bevel=0)
    kit.box((300, 300, 0.2), (0, 0, -0.9), kit.surface("meadow", "#55603a", "#3c4528", pattern="earth", rough=0.95, sheltered=True), bevel=0)
    for at, size in left:
        spot = walls["left"] @ Vector((at, 0, 1.8))
        indoors.daylight(kit, spot + Vector((0.12, 0, 0)), spot + Vector((3, 0, -1.4)), size, 1.3, 95, night=0.22)
    spot = walls["far"] @ Vector((far[0][0], 0, 1.8))
    indoors.daylight(kit, spot + Vector((0, -0.12, 0)), spot + Vector((0, -3, -1.0)), far[0][1], 1.3, 70, night=0.22)


def _window(kit, wall, at, size, low, high, beams, wood):
    glass = kit.glass("old glass", (0.82, 0.88, 0.76), 0.12)
    lead = kit.surface("lead", "#4b4c4c", "#333434", rough=0.55, metal=0.7, sheltered=True)
    kit.box((size, 0.008, high - low), (0, 0, 0), glass, bevel=0).matrix_world = wall @ Matrix.Translation((at, 0.24, low))
    for x in (at - size / 2 + 0.05, at, at + size / 2 - 0.05):
        beams.add((0.1, 0.13, high - low), (x, 0.24, (high + low) / 2), wall, chamfer=0.012)
    beams.add((size, 0.13, 0.09), (at, 0.24, high - 0.045), wall, chamfer=0.012)
    beams.add((size + 0.3, 0.42, 0.07), (at, 0.1, low), wall, chamfer=0.015)
    beams.add((size + 0.3, 0.2, 0.18), (at, 0.05, high + 0.08), wall, chamfer=0.018)
    bars = Pieces(3)
    tall, step = high - low, 0.17
    for x0, x1 in ((at - size / 2 + 0.1, at - 0.05), (at + 0.05, at + size / 2 - 0.1)):
        for index in range(-12, 24):
            for way in (1, -1):
                start = x0 + index * step
                t0, t1 = sorted(((x0 - start) / (0.72 * way), (x1 - start) / (0.72 * way)))
                a, b = max(0, t0), min(tall - 0.08, t1)
                if b - a > 0.03:
                    bars.beam((start + 0.72 * way * a, 0.24, low + a), (start + 0.72 * way * b, 0.24, low + b), (0.009, 0.014), wall, chamfer=0.003)
    bars.built(kit, lead, "leading")


def _fireplace(kit, wood):
    stone = kit.surface("hearth stone", "#9a8f7f", "#6a6054", pattern="stones", rough=0.82, bump=0.9, grime=0.7, sheltered=True)
    soot = kit.surface("soot", "#15110f", "#0b0908", pattern="brick", rough=0.95, bump=0.9, sheltered=True)
    mortar = kit.surface("mortar", "#6f6557")
    wide, deep = 3.1, 0.85
    front = frame((HEARTH - wide / 2, FAR - deep, 0), (HEARTH + wide / 2, FAR - deep, 0))
    indoors.masonry(kit, front, wide, 2.05, stone, mortar, openings=[_Flat(wide / 2, 1.0, 1.32)], row=0.25, long=0.44, deep=0.2, back=0.3, relief=0.04, rough=0.012, chamfer=0.022, seed=8)
    for x, way in ((HEARTH - wide / 2, 1), (HEARTH + wide / 2, -1)):
        start, end = ((x, FAR, 0), (x, FAR - deep, 0)) if way < 0 else ((x, FAR - deep, 0), (x, FAR, 0))
        side = frame(end, start) if way > 0 else frame(end, start)
        indoors.masonry(kit, side, deep, 2.05, stone, mortar, row=0.25, long=0.4, back=0.2, relief=0.03, seed=9 + way)
    cheeks = Pieces(2)
    for side in (-1, 1):
        for index in range(5):
            cheeks.add((0.3 if index % 2 else 0.4, 0.34, 0.25), (HEARTH + side * (1.0 + (0.15 if index % 2 else 0.2)), FAR - deep + 0.1, 0.13 + index * 0.26), chamfer=0.025, rough=0.01)
    for index in range(9):
        x = (index - 4) * 0.245
        cheeks.add((0.235, 0.36, 0.36 + (0.06 if index == 4 else 0)), (HEARTH + x, FAR - deep + 0.1, 1.44), None, Euler((0, x * 0.16, 0)), chamfer=0.022, rough=0.008, taper=0.05)
    cheeks.add((2.7, 0.75, 0.12), (HEARTH, FAR - deep - 0.3, 0.03), chamfer=0.03, rough=0.01)
    cheeks.built(kit, stone, "dressed stones")
    kit.box((2.4, 0.06, 1.6), (HEARTH, FAR - 0.14, 0), soot, bevel=0)
    for side in (-1, 1):
        kit.box((0.06, 0.75, 1.6), (HEARTH + side * 1.03, FAR - 0.45, 0), soot, bevel=0)
    kit.box((2.2, 0.8, 0.05), (HEARTH, FAR - 0.45, 0.0), soot, bevel=0)
    hood = Pieces(14)
    rows = 5
    for row in range(rows):
        z = 2.05 + row * 0.25
        share = 1 - row / rows * 0.42
        span, out = wide * share, deep * share
        count = max(3, int(span / 0.42))
        for index in range(count):
            hood.add((span / count - 0.014, out, 0.236), (HEARTH + (index + 0.5) * span / count - span / 2, FAR - out / 2, z + 0.125), chamfer=0.022, rough=0.014)
    hood.built(kit, stone, "hood")
    shelf = Pieces(4)
    shelf.add((wide + 0.35, 0.36, 0.2), (HEARTH, FAR - deep - 0.09, 1.78), chamfer=0.03, rough=0.01)
    for side in (-1, 1):
        shelf.beam((HEARTH + side * 1.4, FAR - deep, 1.3), (HEARTH + side * 1.4, FAR - deep - 0.2, 1.72), (0.14, 0.14))
    shelf.built(kit, wood["oak"], "mantel")
    y, z = FAR - deep - 0.12, 1.885
    for x, tall in ((-1.35, 0.2), (-1.22, 0.13), (1.3, 0.17)):
        indoors.candle(kit, (HEARTH + x, y, z), tall, watts=2)
    for index, x in enumerate((-0.95, -0.72, 0.75, 0.98)):
        kit.again(_mug(kit, wood, index % 2 == 0), (HEARTH + x, y, z), index)
    kit.again(_jug(kit, wood), (HEARTH + 0.45, y + 0.02, z), 0.5)
    _shield(kit, wood, (HEARTH, FAR - deep * 0.95, 2.52))
    bark = kit.surface("log", "#4a3626", "#1d1410", rough=0.95, bump=1.0, grime=0.8, sheltered=True)
    ember = kit.light("ember", "#ff4a12", 7)
    for start, end, thick in (((-0.55, 0.12, 0.14), (0.5, 0.0, 0.16), 0.075), ((-0.45, -0.1, 0.14), (0.55, -0.05, 0.15), 0.07), ((-0.4, 0.05, 0.27), (0.42, -0.12, 0.3), 0.065), ((-0.1, -0.2, 0.15), (0.2, 0.2, 0.42), 0.05)):
        kit.tube([Vector((HEARTH, FAR - 0.45, 0)) + Vector(point) for point in (start, end)], thick, bark, sides=16)
    chance = kit.chance
    for index in range(70):
        kit.box((0.04, 0.035, 0.03), (HEARTH + chance.gauss(0, 0.3), FAR - 0.45 + chance.gauss(0, 0.12), 0.05), ember if index % 3 else bark, turn=(chance.random(), chance.random(), chance.random() * 3))
    for side in (-0.62, 0.62):
        kit.tube([(HEARTH + side, FAR - 0.72, 0.05), (HEARTH + side, FAR - 0.72, 0.42)], 0.018, wood["iron"])
        kit.turned([(0.002, 0), (0.035, 0.03), (0.002, 0.07)], (HEARTH + side, FAR - 0.72, 0.42), wood["iron"], sides=16)
        kit.tube([(HEARTH + side, FAR - 0.74, 0.12), (HEARTH + side, FAR - 0.2, 0.12)], 0.016, wood["iron"])
    indoors.fire(kit, (HEARTH, FAR - 0.46, 0.18), 0.6, 0.98, {"DAY": 120, "MORNING": 150}.get(kit.air.time, 200), count=30, seed=5, deep=0.16, spread=0.16)
    pot = (HEARTH + 0.34, FAR - 0.5, 0.72)
    kit.tube([(pot[0], pot[1], 1.5), (pot[0], pot[1], 1.12)], 0.01, wood["iron"])
    kit.tube([(pot[0] - 0.16, pot[1], 0.96), (pot[0] - 0.1, pot[1], 1.1), (pot[0], pot[1], 1.14), (pot[0] + 0.1, pot[1], 1.1), (pot[0] + 0.16, pot[1], 0.96)], 0.008, wood["iron"])
    kit.turned([(0.05, 0), (0.13, 0.03), (0.18, 0.1), (0.185, 0.16), (0.16, 0.22), (0.175, 0.25), (0.16, 0.25), (0.14, 0.2)], pot, wood["iron"])
    for index in range(17):
        kit.tube([(HEARTH - 2.05 + (index % 5) * 0.14 + (index // 5 % 2) * 0.07, FAR - 0.7, 0.08 + index // 5 * 0.125), (HEARTH - 2.05 + (index % 5) * 0.14 + (index // 5 % 2) * 0.07, FAR - 0.25, 0.08 + index // 5 * 0.125)], 0.066 + 0.006 * (index % 3), bark, sides=14)
    for index, x in enumerate((1.95, 2.12)):
        kit.tube([(HEARTH + x, FAR - 0.35, 0.02), (HEARTH + x + 0.04, FAR - 0.12, 1.15)], 0.011, wood["iron"])


class _Flat:
    """An opening with a straight top."""

    def __init__(self, middle, half, top):
        self.middle, self.half, self.top = middle, half, top

    def width_at(self, height):
        return self.half if height < self.top else 0.0


def _shield(kit, wood, at):
    red = kit.surface("shield red", "#7f1f1a", "#4d1410", rough=0.5, wear=0.2, sheltered=True)
    gold = kit.surface("shield gold", "#b98f3f", "#7f5f28", rough=0.35, metal=0.9, sheltered=True)
    face = (math.pi / 2, 0, 0)
    kit.turned([(0.4, 0), (0.42, 0.01), (0.42, 0.03), (0.37, 0.045), (0.365, 0.035), (0.2, 0.075), (0.002, 0.09)], at, red, turn=face, sides=48)
    indoors.hoop(kit, [(0.385, 0.02), (0.43, 0.02), (0.43, 0.045), (0.385, 0.052)], at, wood["iron"], turn=face, sides=48)
    kit.turned([(0.1, 0.07), (0.1, 0.09), (0.07, 0.13), (0.002, 0.15)], at, gold, turn=face, sides=32)
    for side in (-1, 1):
        move = Matrix.Translation(at) @ Matrix.Translation((0, -0.01, 0)) @ Matrix.Rotation(side * 0.95, 4, "Y")
        blade, grip = Pieces(1), Pieces(1)
        blade.add((0.05, 0.01, 0.95), (0, 0, 0.18), move, chamfer=0.004)
        grip.add((0.24, 0.03, 0.03), (0, 0, -0.31), move, chamfer=0.006)
        grip.add((0.035, 0.03, 0.2), (0, 0, -0.42), move, chamfer=0.008)
        grip.add((0.06, 0.05, 0.06), (0, 0, -0.55), move, chamfer=0.015)
        blade.built(kit, wood["pewter"], "blade")
        grip.built(kit, gold, "grip")


def _stairs(kit, wood):
    treads = Pieces(6)
    steps, rise, run = 11, 0.205, 0.255
    x0, y = HEARTH - 1.95, FAR - 0.6
    for index in range(steps):
        x = x0 - index * run
        treads.add((run + 0.04, 1.0, 0.05), (x - run / 2, y, (index + 1) * rise), chamfer=0.012, rough=0.003)
        treads.add((0.03, 0.96, rise), (x - 0.01, y, (index + 0.5) * rise), chamfer=0.004)
        if index % 2 == 0:
            treads.add((0.05, 0.05, 0.95), (x - run / 2, y - 0.47, (index + 1) * rise + 0.47), chamfer=0.01)
    top = Vector((x0 - steps * run, y - 0.47, steps * rise))
    foot = Vector((x0, y - 0.47, 0))
    treads.beam(foot + Vector((0, 0, 0.0)), top, (0.07, 0.3), chamfer=0.014)
    treads.beam(foot + Vector((0.05, 0, 1.08)), top + Vector((0, 0, 1.05)), (0.08, 0.07), chamfer=0.02)
    treads.add((0.12, 0.12, 1.3), (x0 + 0.04, y - 0.47, 0.65), chamfer=0.02)
    treads.add((0.17, 0.17, 0.06), (x0 + 0.04, y - 0.47, 1.31), chamfer=0.02)
    treads.built(kit, wood["table"], "stairs")
    _lantern(kit, wood, (x0 + 0.04, y - 0.47, 1.34), 7)


def _lantern(kit, wood, at, watts):
    def make():
        iron, made = wood["iron"], []
        made.append(kit.turned([(0.085, 0), (0.09, 0.012), (0.07, 0.03)], (0, 0, 0), iron, sides=24))
        made.append(kit.turned([(0.092, 0.2), (0.095, 0.21), (0.05, 0.265), (0.03, 0.27), (0.03, 0.29)], (0, 0, 0), iron, sides=24))
        made.append(indoors.hoop(kit, [(0.07, 0.03), (0.07, 0.2)], (0, 0, 0), kit.glass("lantern glass", (0.95, 0.88, 0.72), 0.06), sides=24, closed=False))
        for index in range(4):
            a = index * math.pi / 2 + 0.4
            made.append(kit.tube([(math.cos(a) * 0.08, math.sin(a) * 0.08, 0.02), (math.cos(a) * 0.08, math.sin(a) * 0.08, 0.21)], 0.005, iron))
        made.append(kit.tube([(math.cos(a) * 0.05, 0, 0.31 + math.sin(a) * 0.05) for a in (i / 16 * math.tau for i in range(17))], 0.005, iron))
        return made

    kit.again(kit.model("lantern", make), at)
    indoors.candle(kit, Vector(at) + Vector((0, 0, 0.03)), 0.08, light=False)
    kit.lamp(Vector(at) + Vector((0, 0, 0.14)), "#ffa050", watts, size=0.03, always=True)


def _mug(kit, wood, wooden):
    def make():
        if wooden:
            surface = wood["table"]
            body = indoors.upright_grain(kit.turned([(0.05, 0), (0.052, 0.004), (0.045, 0.13), (0.039, 0.13), (0.042, 0.02), (0.001, 0.02)], (0, 0, 0), surface, sides=14, smooth=False))
            hoops = [indoors.hoop(kit, [(0.053 - z * 0.05, z), (0.054 - z * 0.05, z), (0.054 - z * 0.05, z + 0.012), (0.053 - z * 0.05, z + 0.012)], (0, 0, 0), wood["iron"], sides=28) for z in (0.02, 0.1)]
            made = [body, *hoops]
        else:
            surface = wood["pewter"]
            made = [kit.turned([(0.05, 0), (0.052, 0.006), (0.046, 0.02), (0.044, 0.1), (0.047, 0.135), (0.043, 0.135), (0.04, 0.02), (0.001, 0.02)], (0, 0, 0), surface, sides=28)]
        made.append(kit.tube([(0.044, 0, 0.115), (0.075, 0, 0.11), (0.086, 0, 0.075), (0.075, 0, 0.035), (0.046, 0, 0.028)], 0.0065, surface))
        made.append(kit.turned([(0.038, 0.11), (0.034, 0.126), (0.015, 0.133), (0.001, 0.132)], (0, 0, 0), kit.surface("foam", "#eadfc4", "#d9c79c", rough=0.8, soft=0.3, sheltered=True), sides=20))
        return made

    return kit.model(f"mug {wooden}", make)


def _jug(kit, wood):
    def make():
        return [kit.turned([(0.06, 0), (0.065, 0.005), (0.092, 0.08), (0.088, 0.14), (0.05, 0.2), (0.048, 0.23), (0.06, 0.255), (0.054, 0.255), (0.042, 0.225)], (0, 0, 0), wood["clay"], sides=32),
                kit.tube([(0.052, 0, 0.235), (0.1, 0, 0.23), (0.118, 0, 0.17), (0.088, 0, 0.1)], 0.01, wood["clay"])]

    return kit.model("jug", make)


def _food(kit, wood):
    crust = kit.surface("crust", "#b9772f", "#7c4318", rough=0.7, bump=0.9, soft=0.1, sheltered=True)
    roast = kit.surface("roast", "#a5551e", "#5f270e", rough=0.3, bump=0.5, soft=0.2, sheltered=True)
    cheese = kit.surface("cheese", "#e2b44e", "#cf9a35", rough=0.5, soft=0.3, sheltered=True)
    apple = kit.surface("apple", "#a3271b", "#c0a035", rough=0.25, sheltered=True)

    def plate():
        return kit.turned([(0.08, 0), (0.1, 0.004), (0.155, 0.018), (0.157, 0.022), (0.1, 0.01), (0.001, 0.009)], (0, 0, 0), wood["pewter"], sides=40)

    def bird():
        made = [plate(), indoors.pillow(kit, (0.24, 0.17, 0.13), (0, 0, 0.075), roast, power=0.85)]
        for side in (-1, 1):
            made.append(kit.tube([(0.03, side * 0.075, 0.07), (0.11, side * 0.085, 0.1), (0.16, side * 0.06, 0.12)], [0.042, 0.03, 0.012], roast, sides=12))
            made.append(kit.tube([(0.16, side * 0.06, 0.12), (0.2, side * 0.055, 0.135)], [0.008, 0.011], cheese))
            made.append(kit.tube([(-0.06, side * 0.08, 0.08), (-0.02, side * 0.105, 0.06)], [0.02, 0.014], roast))
        return made

    def loaf():
        made = [indoors.pillow(kit, (0.3, 0.14, 0.11), (0, 0, 0.05), crust, power=0.8)]
        made += [kit.tube([(x - 0.02, -0.045, 0.098), (x, 0, 0.107), (x + 0.02, 0.045, 0.098)], 0.006, cheese) for x in (-0.08, -0.01, 0.06)]
        return made

    def wheel():
        steps = 40
        around = [(0.0, 0.0)] + [(0.12 * math.cos(a), 0.12 * math.sin(a)) for a in (0.5 + t / steps * (math.tau - 0.9) for t in range(steps + 1))]
        count = len(around)
        points = [(x, y, z) for z in (0.0, 0.085) for x, y in around]
        faces = [tuple(reversed(range(count))), tuple(range(count, 2 * count))] + [(i, (i + 1) % count, count + (i + 1) % count, count + i) for i in range(count)]
        return kit.shape("cheese", points, faces, cheese, bevel=0.006)

    def bowl():
        made = [kit.turned([(0.05, 0), (0.06, 0.005), (0.12, 0.06), (0.125, 0.07), (0.115, 0.07), (0.05, 0.015), (0.001, 0.012)], (0, 0, 0), wood["clay"], sides=36)]
        for index, (x, y, z) in enumerate(((0.0, 0.05, 0.06), (0.05, -0.03, 0.06), (-0.055, -0.025, 0.06), (0.0, 0.0, 0.115), (0.06, 0.045, 0.075))):
            made.append(kit.turned([(0.002, 0.004), (0.02, 0), (0.036, 0.022), (0.037, 0.038), (0.022, 0.058), (0.004, 0.052)], (x, y, z - 0.02), apple, sides=20))
        return made

    return {name: kit.model(name, make) for name, make in (("plate", plate), ("bird", bird), ("loaf", loaf), ("wheel", wheel), ("bowl", bowl))}


def _tables(kit, wood):
    food = _food(kit, wood)

    def table(long):
        def make():
            parts = Pieces(int(long * 10))
            for index in range(4):
                parts.add((long + parts.rng.uniform(-0.03, 0.03), 0.212, 0.055), (0, (index - 1.5) * 0.216, 0.75), chamfer=0.01, rough=0.002)
            for side in (-1, 1):
                x = side * (long / 2 - 0.32)
                parts.add((0.09, 0.74, 0.08), (x, 0, 0.685), chamfer=0.014)
                parts.add((0.1, 0.7, 0.09), (x, 0, 0.045), chamfer=0.016)
                for way in (-1, 1):
                    parts.beam((x, way * 0.27, 0.06), (x, way * 0.2, 0.68), (0.09, 0.09), chamfer=0.014)
            parts.add((long - 0.5, 0.06, 0.13), (0, 0, 0.32), chamfer=0.012)
            return parts.built(kit, wood["table"], "table")
        return kit.model(f"table {long}", make)

    def bench(long):
        def make():
            parts = Pieces(int(long * 7))
            parts.add((long, 0.29, 0.05), (0, 0, 0.44), chamfer=0.012, rough=0.003)
            for side in (-1, 1):
                for way in (-1, 1):
                    parts.beam((side * (long / 2 - 0.2), way * 0.13, 0), (side * (long / 2 - 0.27), way * 0.08, 0.42), (0.055, 0.055), chamfer=0.01)
            return parts.built(kit, wood["table"], "bench")
        return kit.model(f"bench {long}", make)

    sets = [(-2.6, 1.35, math.pi / 2 + 0.05, 2.3), (2.45, 0.75, math.pi / 2 - 0.07, 2.0), (-3.15, 4.75, math.pi / 2 - 0.03, 2.1), (2.55, 3.55, 0.03, 1.5)]
    dishes = [[("bird", 0.1, 0.0), ("loaf", 0.55, 0.12), ("wheel", -0.45, -0.1), ("plate", -0.8, 0.2), ("bowl", 0.86, -0.15)],
              [("loaf", -0.3, 0.1), ("bowl", 0.25, -0.12), ("plate", 0.65, 0.18), ("wheel", 0.7, -0.2)],
              [("bird", 0.2, 0.05), ("loaf", -0.4, -0.1)], [("bowl", 0.35, 0.05), ("loaf", -0.1, 0.12)]]
    for number, (x, y, turn, long) in enumerate(sets):
        here = Matrix.Translation((x, y, 0)) @ Matrix.Rotation(turn, 4, "Z")
        kit.again(table(long), (x, y, 0), turn)
        for way in (-1, 1):
            spot = here @ Vector((kit.chance.uniform(-0.06, 0.06), way * 0.68, 0))
            kit.again(bench(long - 0.1), spot, turn + kit.chance.uniform(-0.05, 0.05))
        top = 0.778
        for name, u, v in dishes[number]:
            kit.again(food[name], here @ Vector((u, v, top)), kit.chance.uniform(0, 6))
        for index in range(5 if number < 2 else 4):
            u = (index - 2) * long * 0.19 + kit.chance.uniform(-0.05, 0.05)
            kit.again(_mug(kit, wood, (index + number) % 3 != 0), here @ Vector((u, (0.27 if index % 2 else -0.28) + kit.chance.uniform(-0.04, 0.04), top)), kit.chance.uniform(0, 6))
        kit.again(_jug(kit, wood), here @ Vector((-0.08 - 0.1 * number, 0.25, top)), number)
        for u, v, tall in ((-0.12, -0.05, 0.16), (-0.05, 0.03, 0.1)):
            indoors.candle(kit, here @ Vector((u, v, top)), tall, wide=0.024, watts=3.2 if v < 0 else 2.2)


def _bar(kit, wood):
    x, y0, y1 = 2.95, 5.2, FAR
    counter = Pieces(15)
    for index in range(int((y1 - y0) / 0.19)):
        counter.add((0.045, 0.183, 1.0), (x - 0.26, y0 + 0.1 + index * 0.19, 0.5), chamfer=0.008, rough=0.002)
    for index in range(int((RIGHT - x) * 0.55 / 0.19) + 1):
        counter.add((0.183, 0.045, 1.0), (x - 0.2 + index * 0.19, y0, 0.5), chamfer=0.008, rough=0.002)
    counter.add((0.62, y1 - y0 + 0.14, 0.07), (x - 0.02, (y0 + y1) / 2 - 0.07, 1.04), chamfer=0.016, rough=0.003)
    counter.add((1.35, 0.42, 0.07), (x + 0.35, y0 + 0.05, 1.041), chamfer=0.016, rough=0.003)
    counter.built(kit, wood["table"], "bar")
    kit.tube([(x - 0.4, y0, 0.2), (x - 0.4, y1, 0.2)], 0.02, wood["copper"], sides=14)
    keg = indoors.barrel(kit, wood["table"], wood["iron"])
    rack = Pieces(16)
    for index, y in enumerate((5.75, 6.65, 7.55)):
        for level, z in enumerate((0.45, 1.3)):
            for one in kit.again(keg, (0, 0, 0)):
                one.matrix_world = Matrix.Translation((RIGHT - 0.12, y, z)) @ Matrix.Rotation(-math.pi / 2, 4, "Y") @ Matrix.Rotation(index, 4, "Z") @ one.matrix_basis
            kit.tube([(RIGHT - 1.06, y, z - 0.22), (RIGHT - 1.18, y, z - 0.22), (RIGHT - 1.18, y, z - 0.28)], 0.016, wood["copper"])
    for z in (0.05, 0.86):
        for dx in (0.25, 0.9):
            rack.add((0.1, 2.9, 0.1), (RIGHT - dx, 6.65, z), chamfer=0.012)
    for y in (5.2, 8.1):
        rack.add((0.1, 0.1, 1.8), (RIGHT - 0.9, y, 0.9), chamfer=0.012)
    for z in (2.0, 2.42):
        rack.add((0.32, 3.0, 0.04), (RIGHT - 0.18, 6.6, z), chamfer=0.006)
    rack.built(kit, wood["oak"], "rack")
    for z in (2.02, 2.44):
        y = 5.2
        while y < 8.0:
            pick = kit.chance.random()
            model = _mug(kit, wood, pick < 0.2) if pick < 0.45 else _jug(kit, wood) if pick < 0.6 else indoors.bottle(kit, kit.chance.choice(["round", "squat", "tall"]), kit.chance.choice(["#3f6b3a", "#8a5a22", "#6b2a22"]), "#c9b48a")
            kit.again(model, (RIGHT - 0.18, y, z), kit.chance.uniform(0, 6))
            y += kit.chance.uniform(0.13, 0.22)
    for index, y in enumerate((5.35, 5.6, 6.4, 6.9, 7.6)):
        kit.again(_mug(kit, wood, index % 2 == 0), (x + 0.05 * (index % 2), y, 1.076), index)
    kit.again(_jug(kit, wood), (x - 0.05, 6.1, 1.076), 2)
    indoors.candle(kit, (x + 0.12, 5.85, 1.076), 0.17, wide=0.026, watts=4)
    stool = kit.model("tavern stool", lambda: _stool(kit, wood))
    for y in (5.6, 6.45, 7.3):
        kit.again(stool, (x - 0.72, y, 0), y)
    for at, turn, scale in (((4.35, 2.2, 0), 0.5, 1.0), ((4.35, 4.5, 0), 2.0, 0.92), ((-4.4, -0.4, 0), 1.0, 1.0)):
        kit.again(keg, at, turn, scale)
    _lantern(kit, wood, (4.35, 2.2, 0.94), 9)
    for at in ((LEFT + 0.32, 2.05, 1.95), (LEFT + 0.32, 4.85, 1.95), (RIGHT - 0.3, 3.35, 1.95), (1.95, 4.2 - 0.3, 1.85)):
        _lantern(kit, wood, at, 8)
        wall = (math.copysign(4.85, at[0]), at[1]) if abs(at[0]) > 4 else (1.95, 4.12)
        kit.tube([(*wall, at[2] + 0.44), (at[0], at[1], at[2] + 0.48), (at[0], at[1], at[2] + 0.36)], 0.01, wood["iron"])


def _stool(kit, wood):
    seat = indoors.with_grain(kit.turned([(0.15, 0.6), (0.17, 0.61), (0.17, 0.64), (0.155, 0.655), (0.001, 0.65)], (0, 0, 0), wood["table"], sides=32), lambda p: p)
    legs = Pieces(3)
    for index in range(4):
        a = index * math.pi / 2 + 0.6
        legs.beam((math.cos(a) * 0.2, math.sin(a) * 0.2, 0), (math.cos(a) * 0.1, math.sin(a) * 0.1, 0.61), (0.036, 0.036), chamfer=0.008)
        b = a + math.pi / 2
        legs.beam((math.cos(a) * 0.17, math.sin(a) * 0.17, 0.2), (math.cos(b) * 0.17, math.sin(b) * 0.17, 0.2), (0.022, 0.022), chamfer=0.005)
    return [seat, legs.built(kit, wood["table"], "legs")]


def _hanging(kit, wood):
    middle = Vector((-0.1, 2.35, 2.42))
    ring = 0.72
    rim, spokes = Pieces(21), 8
    for index in range(16):
        a = (index + 0.5) / 16 * math.tau
        rim.add((0.292, 0.09, 0.085), middle + Vector((math.cos(a) * ring, math.sin(a) * ring, 0)), None, Matrix.Rotation(a + math.pi / 2, 3, "Z"), chamfer=0.01)
    for index in range(spokes // 2):
        a = index / (spokes // 2) * math.pi
        way = Vector((math.cos(a), math.sin(a), 0)) * ring
        rim.beam(middle - way, middle + way, (0.05, 0.05), chamfer=0.01)
    rim.built(kit, wood["oak"], "wheel")
    kit.turned([(0.1, -0.07), (0.11, -0.05), (0.11, 0.05), (0.1, 0.07)], middle, wood["oak"], sides=24)
    indoors.hoop(kit, [(ring + 0.047, -0.045), (ring + 0.055, -0.045), (ring + 0.055, 0.045), (ring + 0.047, 0.045)], middle, wood["iron"], sides=64)
    for index in range(8):
        a = (index + 0.25) / 8 * math.tau
        spot = middle + Vector((math.cos(a) * ring, math.sin(a) * ring, 0.045))
        kit.turned([(0.02, 0), (0.05, 0.01), (0.055, 0.02), (0.045, 0.014)], spot, wood["iron"], sides=20)
        indoors.candle(kit, spot + Vector((0, 0, 0.012)), 0.13, wide=0.022, light=False)
        kit.lamp(spot + Vector((0, 0, 0.18)), "#ff9d4d", 3.2, size=0.03, kind="fire", always=True)
    for index in range(4):
        a = index / 4 * math.tau + 0.4
        indoors.chain(kit, middle + Vector((math.cos(a) * ring, math.sin(a) * ring, 0.05)), middle + Vector((0, 0, 0.62)), wood["iron"], link=0.05)
    herb = kit.surface("herbs", "#5b6a35", "#7a6a3a", rough=0.8, see_through=0.3, sheltered=True)
    garlic = kit.surface("garlic", "#e2d6bd", "#c9b796", rough=0.6, soft=0.3, sheltered=True)
    ham = kit.surface("ham", "#8a4327", "#5a2616", rough=0.45, bump=0.6, soft=0.1, sheltered=True)
    string = kit.surface("string", "#8a7550", rough=0.9, sheltered=True)

    def bundle():
        import numpy as np
        rng = np.random.default_rng(4)
        made = [kit.tube([(0, 0, 0), tuple(rng.normal(0, 0.03, 2)) + (-0.18,), tuple(rng.normal(0, 0.075, 2)) + (-0.38,)], 0.003, herb, sides=4) for _ in range(26)]
        points = np.concatenate([rng.normal(0, 1, (900, 2)) * (0.03 + 0.04 * t[:, None]) for t in [rng.random(900)]])
        depth = -0.1 - 0.32 * rng.random(900)
        corners = np.stack([np.column_stack([points * (0.4 + -depth[:, None] * 2), depth]) + rng.normal(0, 0.016, (900, 3)) for _ in range(3)], axis=1).reshape(-1, 3)
        made.append(kit.shape("leaves", corners, np.arange(2700).reshape(-1, 3), herb))
        return made

    def rope():
        return [indoors.pillow(kit, (0.055, 0.055, 0.05), (0.03 * math.cos(i * 2.4), 0.03 * math.sin(i * 2.4), -0.1 - i * 0.028), garlic, power=0.9, rings=8, sides=12) for i in range(14)] + [kit.tube([(0, 0, 0), (0, 0, -0.5)], 0.006, string)]

    def leg():
        return [kit.turned([(0.012, -0.12), (0.02, -0.16), (0.03, -0.24), (0.075, -0.36), (0.1, -0.47), (0.085, -0.57), (0.03, -0.62), (0.002, -0.625)][::-1], (0, 0, 0), ham, sides=24), kit.tube([(0, 0, 0), (0, 0, -0.14)], 0.005, string)]

    models = {"bundle": kit.model("herb bundle", bundle), "rope": kit.model("garlic rope", rope), "leg": kit.model("ham leg", leg)}
    for name, x, y, z in (("bundle", 1.3, 3.51, 2.95), ("bundle", 1.62, 3.51, 2.95), ("rope", 2.4, 3.51, 2.95), ("leg", 2.85, 3.51, 2.95), ("leg", 3.2, 3.51, 2.95), ("rope", 3.55, 3.51, 2.95), ("bundle", -2.5, 3.51, 2.95), ("bundle", -2.85, 3.51, 2.95), ("rope", -3.3, 3.51, 2.95), ("leg", 2.5, 5.13, 2.95), ("bundle", 3.1, 5.13, 2.95)):
        kit.again(models[name], (x, y, z), x * 5)
    for index, x in enumerate((HEARTH + 1.75, HEARTH + 2.0)):
        size = 0.13 - index * 0.025
        kit.turned([(size, 0), (size * 1.02, 0.02), (size * 0.9, 0.045), (0.001, 0.05)], (x, FAR - 0.06, 2.0 - index * 0.25), wood["copper"], turn=(math.pi / 2, 0, 0))
        kit.tube([(x, FAR - 0.06, 2.0 - index * 0.25 + size), (x, FAR - 0.06, 2.0 - index * 0.25 + size + 0.22)], 0.007, wood["iron"])
