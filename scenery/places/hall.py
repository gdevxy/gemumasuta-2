"""A great hall of stone: columns and vaults leading to a throne under a tall window, with banners, braziers and long tables."""
import math

import numpy as np
from mathutils import Matrix, Vector

import sky
from nodes import fresh, plug
from places import indoors
from places.indoors import Arch, Pieces, frame

NAVE, AISLE, BAY, BAYS, START = 4.3, 8.6, 5.2, 4, -3.0
END = START + BAY * BAYS
CAPITAL, SHARP = 5.6, 1.45


def build(kit):
    time = kit.air.time
    sky.hang(kit, sun={"MORNING": -64, "DAY": -13, "EVENING": -7, "NIGHT": 16}[time], clouds=0.3)
    indoors.outside(kit, {"MORNING": 8, "DAY": 7, "EVENING": 10, "NIGHT": 18}[time], {"MORNING": 3, "DAY": 4, "EVENING": 2, "NIGHT": 3}[time])
    stone = _stones(kit)
    _floor(kit, stone)
    _walls(kit, stone)
    _columns(kit, stone)
    _vaults(kit, stone)
    _throne(kit, stone)
    _banners(kit)
    _fires(kit)
    _tables(kit)
    kit.fog({"DAY": 0.005, "MORNING": 0.006}.get(time, 0.007), size=(2 * AISLE - 0.2, END - START + 5, 12.5), at=(0, (START + END) / 2 - 2.4, 0.03))
    kit.camera((0.45, -5.6, 1.9), (-0.1, 16, 4.0), lens=26)
    return {"key": {"NIGHT": 1.9, "EVENING": 1.05, "MORNING": 0.85, "DAY": 0.78}[time], "glow": 0.3, "colour": 1.05}


def _stones(kit):
    return {
        "wall": kit.surface("hall stone", "#a79b88", "#776d5e", pattern="stones", rough=0.85, bump=0.7, grime=0.8, sheltered=True),
        "dressed": kit.surface("dressed stone", "#bdb19c", "#94897a", pattern="stones", rough=0.75, bump=0.45, grime=0.7, sheltered=True),
        "mortar": kit.surface("hall mortar", "#7f7667", "#5e574c", rough=0.95, sheltered=True),
        "floor": kit.surface("hall floor", "#8d8475", "#5f584e", pattern="stones", rough=0.46, bump=0.35, grime=0.8, sheltered=True),
        "web": kit.surface("vault web", "#a89d8a", "#857b6b", pattern="blocks", size=0.55, mapped=True, rough=0.9, bump=0.6, grime=0.6, sheltered=True),
        "oak": kit.surface("hall oak", "#5e4029", "#2f1e13", pattern="wood", rough=0.5, bump=0.5, sheltered=True),
        "iron": kit.surface("hall iron", "#2b2b2d", "#19191a", rough=0.5, metal=0.85, bump=0.5, wear=0.2, sheltered=True),
        "gold": kit.surface("hall gold", "#c79a45", "#8c6728", rough=0.3, metal=1.0, bump=0.3, sheltered=True),
    }


def _floor(kit, stone):
    indoors.flags(kit, (-AISLE, START - 5, AISLE, END + 3), stone["floor"], size=0.95, uneven=0.0025, chamfer=0.008)
    kit.box((20, 60, 0.3), (0, 12, -0.42), stone["mortar"], bevel=0)
    red = kit.surface("carpet", "#7a1420", "#4c0b14", rough=0.95, bump=0.6, sheen=0.08, grime=0.4, sheltered=True)
    gold = kit.surface("carpet border", "#a8823c", "#7a5c28", rough=0.8, bump=0.5, sheen=0.05, sheltered=True)
    y0, y1 = START - 5, END - 4.6
    kit.box((2.5, y1 - y0, 0.022), (0, (y0 + y1) / 2, 0.004), gold, bevel=0.006)
    kit.box((2.22, y1 - y0, 0.026), (0, (y0 + y1) / 2, 0.004), red, bevel=0.006)
    for side in (-1, 1):
        kit.box((0.05, y1 - y0, 0.029), (side * 0.98, (y0 + y1) / 2, 0.004), gold, bevel=0.004)


def _bay_middles():
    return [START + BAY * (index + 0.5) for index in range(BAYS)]


def _walls(kit, stone):
    high = 9.2
    long = END - START
    lancet = [Arch(BAY * (index + 0.5), 2.7, 6.2, 0.95, 1.7) for index in range(BAYS)]
    dressed, bars = Pieces(3), Pieces(4)
    left, right = frame((-AISLE, START, 0), (-AISLE, END, 0)), frame((AISLE, END, 0), (AISLE, START, 0))
    for wall, seed in ((left, 2), (right, 5)):
        indoors.masonry(kit, wall, long, high, stone["wall"], stone["mortar"], openings=lancet, row=0.42, long=0.8, back=0.7, seed=seed)
        for hole in lancet:
            hole.stones(dressed, wall, deep=0.8, thick=0.26, long=0.4, out=0.06)
            dressed.add((2.6, 0.75, 0.14), (hole.middle, 0.25, 2.64), wall, chamfer=0.03)
            _tracery(kit, wall, hole, stone, bars)
        for index in range(BAYS + 1):
            for level in range(12):
                dressed.add((0.6, 0.36, 0.5 - 0.01), (index * BAY, -0.02, 0.25 + level * 0.5), wall, chamfer=0.03, rough=0.004)
        dressed.add((long, 0.3, 0.16), (long / 2, 0.0, 0.5), wall, chamfer=0.04)
    far = frame((-AISLE, END + 2.6, 0), (AISLE, END + 2.6, 0))
    great = Arch(AISLE, 4.7, 8.0, 1.75, 1.55)
    small = [Arch(AISLE + side * 2.95, 4.7, 7.0, 0.62, 1.7) for side in (-1, 1)]
    indoors.masonry(kit, far, 2 * AISLE, 13.4, stone["wall"], stone["mortar"], openings=[great, *small], row=0.42, long=0.8, back=0.7, seed=9)
    for hole in (great, *small):
        hole.stones(dressed, far, deep=0.8, thick=0.3, long=0.42, out=0.08)
        _tracery(kit, far, hole, stone, bars)
    dressed.add((7.6, 0.6, 0.2), (AISLE, 0.1, 4.56), far, chamfer=0.05)
    kit.box((2 * AISLE + 1, 0.4, 14), (0, START - 4.6, 0), stone["wall"], bevel=0)
    for side in (-1, 1):
        kit.box((0.5, 5, 14), (side * (AISLE + 0.25), START - 2.4, 0), stone["wall"], bevel=0)
        kit.box((0.5, 3.2, 14), (side * (AISLE + 0.25), END + 1.5, 0), stone["wall"], bevel=0)
    dressed.built(kit, stone["dressed"], "dressings")
    bars.built(kit, stone["iron"], "window bars")
    for index, y in enumerate(_bay_middles()):
        indoors.daylight(kit, (-AISLE + 0.2, y, 5.2), (0, y, 1.5), 1.8, 4.4, 170, night=0.3, mark=index in (1, 2))
        indoors.daylight(kit, (AISLE - 0.2, y, 5.2), (0, y, 1.5), 1.8, 4.4, 90, night=0.2, mark=False)
    indoors.daylight(kit, (0, END + 2.3, 7.6), (0, 5, 1.5), 3.4, 5.2, 420, night=0.3)
    kit.box((400, 400, 0.2), (0, 0, -3), kit.surface("fields", "#5b6640", "#414a2c", rough=0.95, sheltered=True), bevel=0)


def _tracery(kit, wall, hole, stone, bars):
    """Mullions, a grid of iron and glass that follows the arch."""
    outline = [(hole.middle + hole.half, hole.sill), *hole.curve(), (hole.middle - hole.half, hole.sill)]
    pane = _stained(kit)
    kit.shape("glazing", [wall @ Vector((x, 0.42, z)) for x, z in outline], [tuple(range(len(outline)))], pane)
    dressed = stone["dressed"]
    count = 3 if hole.half > 1.2 else 1
    for index in range(count):
        x = hole.middle + (index - (count - 1) / 2) * hole.half * 2 / (count + 1)
        shift = abs(x - hole.middle)
        top = hole.spring + math.sqrt(max(hole.reach ** 2 - (shift + hole.off) ** 2, 0)) - (0 if shift else hole.half * 0.62)
        kit.tube([wall @ Vector((x, 0.38, hole.sill)), wall @ Vector((x, 0.38, top))], 0.055, dressed, sides=16)
    if count == 1:
        for side in (-1, 1):
            sub = Arch(hole.middle + side * hole.half / 2, hole.sill, hole.spring, hole.half / 2 - 0.02, 1.7)
            kit.tube([wall @ Vector((x, 0.38, z)) for x, z in sub.curve(0, 10)], 0.045, dressed, sides=12)
        spot, radius = (hole.middle, hole.spring + hole.half * 1.02), hole.half * 0.28
        kit.tube([wall @ Vector((spot[0] + math.cos(a) * radius, 0.38, spot[1] + math.sin(a) * radius)) for a in (i / 24 * math.tau for i in range(25))], 0.04, dressed, sides=12)
    else:
        for index in range(4):
            sub = Arch(hole.middle + (index - 1.5) * hole.half / 2, hole.sill, hole.spring - 0.1, hole.half / 4, 1.6)
            kit.tube([wall @ Vector((x, 0.38, z)) for x, z in sub.curve(0, 10)], 0.05, dressed, sides=12)
        spot = (hole.middle, hole.spring + hole.half * 0.78)
        for radius in (hole.half * 0.46, hole.half * 0.17):
            kit.tube([wall @ Vector((spot[0] + math.cos(a) * radius, 0.38, spot[1] + math.sin(a) * radius)) for a in (i / 32 * math.tau for i in range(33))], 0.055, dressed, sides=12)
        for index in range(8):
            a = (index + 0.5) / 8 * math.tau
            kit.tube([wall @ Vector((spot[0] + math.cos(a) * r, 0.38, spot[1] + math.sin(a) * r)) for r in (hole.half * 0.17, hole.half * 0.46)], 0.04, dressed, sides=10)
    z = hole.sill + 0.4
    while z < hole.top - 0.2:
        half = hole.width_at(z)
        bars.add((half * 2, 0.02, 0.022), (hole.middle, 0.4, z), wall, chamfer=0.004)
        z += 0.42


def _stained(kit):
    """Coloured panes in lead that let the light through."""
    name = "stained glass"
    if name in kit.surfaces:
        return kit.surfaces[name]
    made = kit.light(name, "#ffffff", 1.0)
    kit.surfaces[name] = made
    n = fresh(made.node_tree)
    x, y, z = n.split(n.new("ShaderNodeNewGeometry", 0))
    flat = n.join(x + y, z, 0.0)
    cells = n.cells(flat, 5.5, randomness=0.75)
    chance = n.split(n.cells(flat, 5.5, "F1", 1, 0.75))[0]
    colour = n.mix(chance.above(0.3), (0.95, 0.85, 0.55), n.mix(chance.above(0.52), (0.18, 0.4, 0.85), n.mix(chance.above(0.7), (0.85, 0.12, 0.1), n.mix(chance.above(0.85), (0.9, 0.88, 0.8), (0.12, 0.6, 0.35)))))
    colour = n.mix(cells.smooth(0.045, 0.025), n.mix(0.25, colour, (0.95, 0.93, 0.85)), (0.002, 0.002, 0.002))
    clear = n.tree.nodes.new("ShaderNodeBsdfTransparent")
    plug(n.tree, colour, clear.inputs[0])
    milk = n.tree.nodes.new("ShaderNodeBsdfTranslucent")
    plug(n.tree, colour, milk.inputs[0])
    both = n.tree.nodes.new("ShaderNodeMixShader")
    both.inputs[0].default_value = 0.35
    n.tree.links.new(clear.outputs[0], both.inputs[1])
    n.tree.links.new(milk.outputs[0], both.inputs[2])
    kit._finish(made, both.outputs[0])
    return made


def _columns(kit, stone):
    def column():
        made = [kit.box((1.55, 1.55, 0.3), (0, 0, 0), stone["dressed"], bevel=0.04), kit.box((1.36, 1.36, 0.22), (0, 0, 0.3), stone["dressed"], bevel=0.04),
                kit.turned([(0.66, 0.52), (0.7, 0.56), (0.7, 0.62), (0.62, 0.67), (0.6, 0.71), (0.64, 0.75), (0.62, 0.8), (0.53, 0.84)], (0, 0, 0), stone["dressed"], sides=64)]
        level, rng = 0.84, np.random.default_rng(3)
        while level < CAPITAL - 0.95:
            tall = min(rng.uniform(0.55, 0.75), CAPITAL - 0.9 - level)
            made.append(kit.turned([(0.485, level + 0.004), (0.5, level + 0.02), (0.5, level + tall - 0.02), (0.485, level + tall - 0.004)], (0, 0, 0), stone["dressed"], sides=48))
            level += tall
        for index in range(4):
            a = index * math.pi / 2
            made.append(kit.turned([(0.13, 0.84), (0.13, CAPITAL - 0.9)], (math.cos(a) * 0.52, math.sin(a) * 0.52, 0), stone["dressed"], sides=24))
        z = CAPITAL - 0.9
        made.append(kit.turned([(0.56, z), (0.67, z + 0.03), (0.67, z + 0.09), (0.56, z + 0.13), (0.55, z + 0.3), (0.6, z + 0.5), (0.75, z + 0.68)], (0, 0, 0), stone["dressed"], sides=64))
        for ring, count, height, out in ((0, 12, 0.17, 0.6), (1, 12, 0.4, 0.68)):
            for index in range(count):
                a = (index + ring * 0.5) / count * math.tau
                leaf = kit.tube([(math.cos(a) * r, math.sin(a) * r, z + h) for r, h in ((0.55, height - 0.03), (out - 0.02, height + 0.16), (out + 0.07, height + 0.25), (out + 0.1, height + 0.2))], [0.07, 0.085, 0.05, 0.03], stone["dressed"], sides=10)
                made.append(leaf)
        made.append(kit.box((1.5, 1.5, 0.12), (0, 0, z + 0.68), stone["dressed"], bevel=0.03))
        made.append(kit.box((1.62, 1.62, 0.12), (0, 0, z + 0.8), stone["dressed"], bevel=0.03))
        return made

    model = kit.model("column", column)
    for index in range(BAYS + 1):
        for side in (-1, 1):
            kit.again(model, (side * NAVE, START + index * BAY, 0), index * math.pi / 2)


def _height(x, half, sharp):
    reach = half * sharp
    return np.sqrt(np.maximum(reach ** 2 - (np.abs(x) + reach - half) ** 2, 0))


def _vaults(kit, stone):
    ribs = Pieces(8)

    def groin(middle, half, base, tall):
        """Two pointed barrels crossing each other. `tall` stretches both to one crown."""
        steps = 33
        xs, ys = np.meshgrid(np.linspace(-half, half, steps), np.linspace(-BAY / 2, BAY / 2, steps))
        crown = _height(0.0, half, SHARP)
        across = _height(xs, half, SHARP) / crown * tall
        along = _height(ys, BAY / 2, SHARP) / _height(0.0, BAY / 2, SHARP) * tall
        up = np.maximum(across, along)
        first = across >= along
        grain = np.stack([np.where(first, ys, xs), np.where(first, np.abs(xs) * 0.4 + across, np.abs(ys) * 0.4 + along), np.zeros_like(xs)], axis=-1)
        for index in range(BAYS):
            y = START + (index + 0.5) * BAY
            points = np.stack([xs + middle, ys + y, up + base], axis=-1)
            indoors.surface_mesh(kit, "vault", points, stone["web"], grain=grain, smooth=False)
            for way in (-1, 1):
                t = np.linspace(-1, 1, 25)
                z = _height(t * half, half, SHARP) / crown * tall
                path = [Vector((middle + a * half * 0.985, y + way * a * BAY / 2 * 0.985, base + b - 0.03)) for a, b in zip(t, z)]
                kit.tube(path, 0.11, stone["dressed"], sides=12)
            kit.turned([(0.02, -0.2), (0.16, -0.17), (0.26, -0.08), (0.28, 0.02)], (middle, y, base + tall), stone["dressed"], sides=32)
            kit.box((2 * half + 1, BAY, 0.2), (middle, y, base + tall + 0.15), stone["mortar"], bevel=0)

    def arc(within, middle, half, spring, tall, thick, deep, count):
        t = np.linspace(-1, 1, count + 1)
        z = _height(t * half, half, SHARP) / _height(0.0, half, SHARP) * tall
        for a, b, c, d in zip(t[:-1], z[:-1], t[1:], z[1:]):
            start, end = Vector((middle + a * half, 0, spring + b)), Vector((middle + c * half, 0, spring + d))
            way = end - start
            ribs.add((way.length * 1.0 - 0.006, deep, thick), (start + end) / 2 + Vector((0, 0, 0.02)), within, Matrix.Rotation(-math.atan2(way.z, way.x), 3, "Y"), chamfer=0.03, rough=0.003)

    crown, side_crown = 6.4, 3.4
    groin(0.0, NAVE, CAPITAL, crown)
    for side in (-1, 1):
        groin(side * (NAVE + AISLE) / 2, (AISLE - NAVE) / 2, CAPITAL, side_crown)
    for index in range(BAYS + 1):
        across = frame((0, START + index * BAY, 0), (1, START + index * BAY, 0))
        arc(across, 0, NAVE - 0.35, CAPITAL, crown - 0.12, 0.34, 0.62, 30)
        for side in (-1, 1):
            arc(across, side * (NAVE + AISLE) / 2, (AISLE - NAVE) / 2 - 0.3, CAPITAL, side_crown - 0.1, 0.28, 0.5, 18)
    for side in (-1, 1):
        for index in range(BAYS):
            wall = frame((side * NAVE, START + index * BAY, 0), (side * NAVE, START + (index + 1) * BAY, 0))
            hole = Arch(BAY / 2, -1, 0, BAY / 2 - 0.42, SHARP)
            arc(wall, BAY / 2, BAY / 2 - 0.42, CAPITAL, side_crown - 0.1, 0.34, 0.7, 22)
            stretch = (side_crown + 0.05) / hole.top
            upper = _Stretched(hole, stretch)
            indoors.masonry(kit, wall @ Matrix.Translation((0, -0.25, CAPITAL)), BAY, crown - 0.2, stone["wall"], stone["mortar"], openings=[upper], row=0.4, long=0.75, back=0.4, seed=index + 20,
                            top=lambda u: _height(u - BAY / 2, BAY / 2, SHARP) / _height(0.0, BAY / 2, SHARP) * crown)
    ribs.built(kit, stone["dressed"], "arches")


class _Stretched:
    def __init__(self, arch, share):
        self.arch, self.share, self.middle = arch, share, arch.middle

    def width_at(self, height):
        return self.arch.width_at(height / self.share)


def _throne(kit, stone):
    dais, y = Pieces(6), END - 1.0
    for index, (wide, deep) in enumerate(((8.0, 5.6), (7.0, 4.8), (6.0, 4.0), (5.0, 3.2))):
        count = round(wide / 1.0)
        for part in range(count):
            dais.add((wide / count - 0.006, deep, 0.19), ((part + 0.5) * wide / count - wide / 2, y + 0.8, 0.095 + index * 0.19), chamfer=0.018, rough=0.002)
    dais.built(kit, stone["dressed"], "dais")
    red = kit.surface("carpet", "#7a1420")
    gold = kit.surface("carpet border", "#a8823c")
    for index, deep in enumerate((5.6, 4.8, 4.0, 3.2)):
        front = y + 0.8 - deep / 2
        kit.box((2.3, 0.44, 0.016), (0, front + 0.2, 0.19 * (index + 1)), red, bevel=0.004)
        kit.box((2.3, 0.016, 0.2), (0, front - 0.008, 0.19 * index), red, bevel=0.004)
    top = 0.76
    kit.box((2.3, 2.6, 0.018), (0, y + 0.7, top), red, bevel=0.004)
    seat, gilt = Pieces(7), Pieces(17)
    ty = y + 0.9
    seat.add((1.7, 1.25, 0.18), (0, ty, top + 0.09), chamfer=0.03)
    seat.add((1.3, 0.95, 0.42), (0, ty + 0.05, top + 0.4), chamfer=0.025)
    for side in (-1, 1):
        gilt.add((0.2, 0.2, 1.12), (side * 0.62, ty - 0.42, top + 0.7), chamfer=0.03)
        gilt.add((0.22, 1.0, 0.14), (side * 0.62, ty, top + 1.12), chamfer=0.035)
        gilt.add((0.2, 0.24, 3.0), (side * 0.64, ty + 0.5, top + 1.6), chamfer=0.035)
        seat.add((0.12, 0.8, 0.5), (side * 0.62, ty + 0.05, top + 0.82), chamfer=0.02)
    seat.add((1.12, 0.14, 2.7), (0, ty + 0.54, top + 1.45), chamfer=0.02)
    for z, wide in ((0.2, 1.74), (0.6, 1.3), (2.68, 1.16)):
        gilt.add((wide, 0.08, 0.07), (0, ty - (0.62 if z < 0.5 else 0.43 if z < 1 else -0.44), top + z), chamfer=0.02)
    seat.built(kit, stone["oak"], "throne")
    gilt.built(kit, stone["gold"], "gilding")
    drape = kit.surface("throne drape", "#17305c", "#0d1c3a", rough=0.85, sheen=0.5, bump=0.3, sheltered=True)
    indoors.cloth(kit, 3.7, 4.5, drape, folds=9, wave=0.09, step=0.03).location = (0, END + 2.3, 4.55)
    kit.tube([(-2.0, END + 2.3, 4.55), (2.0, END + 2.3, 4.55)], 0.05, stone["gold"], sides=16)
    back = Arch(0, 0, 0, 0.64, 1.3)
    points = [(x, z) for x, z in back.curve(0.12)]
    kit.shape("crest", [(x, ty + 0.44, top + 2.75 + z) for x, z in points] + [(x, ty + 0.62, top + 2.75 + z) for x, z in points], [tuple(range(len(points))), tuple(reversed(range(len(points), 2 * len(points))))] + [(i, i + len(points), i + 1 + len(points), i + 1) for i in range(len(points) - 1)], stone["oak"], bevel=0.015)
    kit.tube([(x, ty + 0.42, top + 2.75 + z) for x, z in points], 0.075, stone["gold"], sides=14)
    for side in (-1, 1):
        kit.turned([(0.03, 0), (0.09, 0.05), (0.12, 0.13), (0.09, 0.21), (0.03, 0.25), (0.045, 0.3), (0.002, 0.42)], (side * 0.64, ty + 0.5, top + 3.1), stone["gold"])
        kit.turned([(0.02, 0), (0.08, 0.03), (0.1, 0.1), (0.07, 0.17), (0.002, 0.2)], (side * 0.62, ty - 0.45, top + 1.19), stone["gold"])
    velvet = kit.surface("velvet", "#7c1522", "#4a0a14", rough=0.8, sheen=1.0, sheltered=True)
    indoors.pillow(kit, (1.0, 0.85, 0.2), (0, ty - 0.02, top + 0.68), velvet, power=0.4)
    indoors.pillow(kit, (0.94, 0.14, 1.75), (0, ty + 0.44, top + 1.75), velvet, power=0.4)
    kit.turned([(0.24, 0), (0.25, 0.015), (0.25, 0.03), (0.2, 0.045), (0.06, 0.05), (0.002, 0.07)], (0, ty + 0.44, top + 3.12), stone["gold"], turn=(math.pi / 2, 0, 0), sides=40)
    for index in range(12):
        a = index / 12 * math.tau
        kit.tube([(math.cos(a) * 0.27, ty + 0.42, top + 3.12 + math.sin(a) * 0.27), (math.cos(a) * (0.42 if index % 2 == 0 else 0.35), ty + 0.42, top + 3.12 + math.sin(a) * (0.42 if index % 2 == 0 else 0.35))], [0.022, 0.004], stone["gold"], sides=8)
    kit.lamp((0, y - 2.6, 4.9), "#ffdcb0", 620, size=0.6, aim=(0, ty, 2.2), open=0.9, always=True)
    kit.marks.pop()


def _banners(kit):
    fields = [("blue", "#1f3a68", "#122444"), ("red", "#841a22", "#4e0d13")]
    gold = kit.surface("thread of gold", "#d0a448", "#9c7430", rough=0.55, metal=0.3, sheen=0.4, bump=0.4, sheltered=True)

    def crest(u, v):
        x, z = u * 0.6, (v - 0.4) * 3.6
        away = np.hypot(x, z)
        turn = np.arctan2(z, x)
        sun = (away < 0.17) | ((away > 0.21) & (away < 0.3 + 0.1 * np.abs(np.cos(turn * 4)) ** 3))
        border = (np.abs(np.abs(u) - 0.84) < 0.045) | (np.abs(v - 0.035) < 0.012) | (np.abs(v - 0.9) < 0.009)
        chevron = (np.abs(z - 0.95 - np.abs(x) * 0.7) < 0.05) & (np.abs(u) < 0.7)
        return sun | border | chevron

    iron = kit.surface("hall iron", "#2b2b2d")
    models = [kit.model(f"banner {name}", lambda name=name, first=first, second=second: indoors.cloth(kit, 1.2, 3.6, kit.surface(f"banner {name}", first, second, rough=0.85, sheen=0.7, bump=0.3, grime=0.3, see_through=0.2, sheltered=True), emblem=(gold, crest), tip=0.12, wave=0.045, step=0.007)) for name, first, second in fields]
    for index in range(1, BAYS + 1):
        for side in (-1, 1):
            x, y, z = side * (NAVE - 0.5), START + index * BAY, 4.62
            turn = -side * math.pi / 2
            kit.again(models[index % 2], (side * (NAVE - 0.86), y - 0.75, z), side * 0.62)
            way = Vector((math.cos(side * 0.62), math.sin(side * 0.62), 0)) * 0.7
            middle = Vector((side * (NAVE - 0.86), y - 0.75, z + 0.02))
            kit.tube([middle - way, middle + way], 0.022, iron)
            for end in (-1, 1):
                kit.boulder(0.04, gold, detail=2, rugged=0).location = middle + way * end
            kit.tube([middle, (side * (NAVE - 0.35), y - 0.35, z + 0.02)], 0.022, iron)
    kit.again(models[1], (-2.95, END + 2.35, 4.3), 0, 0.95)
    kit.again(models[1], (2.95, END + 2.35, 4.3), 0, 0.95)


def _fires(kit):
    iron = kit.surface("hall iron", "#2b2b2d")
    coal = kit.surface("coal", "#1c1715", "#0c0a09", rough=0.95, bump=1.0, sheltered=True)
    ember = kit.light("ember", "#ff4a12", 7)

    def brazier():
        made = [kit.turned([(0.1, 1.0), (0.24, 1.04), (0.36, 1.14), (0.41, 1.27), (0.43, 1.28), (0.43, 1.31), (0.39, 1.31), (0.34, 1.17), (0.002, 1.12)], (0, 0, 0), iron, sides=48),
                kit.turned([(0.05, 0.5), (0.08, 0.53), (0.05, 0.56)], (0, 0, 0), iron)]
        for index in range(3):
            a = index / 3 * math.tau + 0.5
            made.append(kit.tube([(math.cos(a) * r, math.sin(a) * r, z) for r, z in ((0.4, 0.0), (0.34, 0.05), (0.2, 0.3), (0.05, 0.53), (0.12, 0.8), (0.28, 1.06), (0.42, 1.24), (0.47, 1.36), (0.44, 1.42))], 0.02, iron, sides=10))
        return made

    model = kit.model("brazier", brazier)
    for number, (x, y) in enumerate(((-2.45, 3.9), (2.45, 3.9), (-2.6, 11.2), (2.6, 11.2))):
        kit.again(model, (x, y, 0), number)
        for index in range(26):
            a, r = kit.chance.uniform(0, math.tau), 0.33 * math.sqrt(kit.chance.random())
            kit.box((0.09, 0.08, 0.07), (x + math.cos(a) * r, y + math.sin(a) * r, 1.17 + kit.chance.uniform(0, 0.05)), ember if index % 4 == 0 else coal, turn=(kit.chance.random(), kit.chance.random(), index))
        indoors.fire(kit, (x, y, 1.23), 0.3, 0.85, 62, count=16, seed=number + 3, spread=0.16)
    for index in range(1, BAYS + 1):
        for side in (-1, 1):
            at = Vector((side * (AISLE - 0.35), START + index * BAY, 2.6))
            kit.tube([(side * (AISLE - 0.1), at.y, 2.2), (at.x, at.y, 2.3), (at.x, at.y, 2.6)], 0.022, iron)
            kit.turned([(0.03, 0), (0.09, 0.05), (0.1, 0.12), (0.085, 0.12)], at, iron, sides=20)
            indoors.fire(kit, at + Vector((0, 0, 0.08)), 0.09, 0.36, 26, count=5, seed=index)


def _tables(kit):
    oak, iron, gold = kit.surface("hall oak", "#5e4029"), kit.surface("hall iron", "#2b2b2d"), kit.surface("hall gold", "#c79a45")

    def table():
        parts = Pieces(5)
        for index in range(4):
            parts.add((0.24, 4.2, 0.06), ((index - 1.5) * 0.245, 0, 0.77), chamfer=0.012, rough=0.002)
        for y in (-1.7, 0, 1.7):
            parts.add((0.8, 0.1, 0.09), (0, y, 0.69), chamfer=0.014)
            parts.add((0.8, 0.12, 0.09), (0, y, 0.045), chamfer=0.016)
            for side in (-1, 1):
                parts.beam((side * 0.3, y, 0.07), (side * 0.22, y, 0.68), (0.11, 0.1), chamfer=0.016)
        for side in (-1, 1):
            parts.add((0.32, 4.0, 0.055), (side * 0.82, 0, 0.45), chamfer=0.012)
            for y in (-1.6, 0, 1.6):
                parts.add((0.24, 0.08, 0.42), (side * 0.82, y, 0.21), chamfer=0.012)
        return parts.built(kit, oak, "long table")

    model = kit.model("long table", table)
    goblet = kit.model("gold goblet", lambda: kit.turned([(0.045, 0), (0.045, 0.006), (0.01, 0.02), (0.01, 0.07), (0.035, 0.09), (0.045, 0.15), (0.041, 0.15), (0.03, 0.095), (0.001, 0.09)], (0, 0, 0), gold, sides=28))

    def stand():
        made = [kit.turned([(0.09, 0), (0.08, 0.02), (0.015, 0.04), (0.012, 0.3), (0.02, 0.32), (0.012, 0.34)], (0, 0, 0), gold, sides=28)]
        for side in (-1, 0, 1):
            made.append(kit.tube([(0, 0, 0.26), (0, side * 0.08, 0.25), (0, side * 0.13, 0.3), (0, side * 0.13, 0.34)], 0.008, gold))
            made.append(kit.turned([(0.012, 0), (0.03, 0.01), (0.026, 0.016)], (0, side * 0.13, 0.34), gold, sides=18))
        return made

    holder = kit.model("candle stand", stand)
    for side in (-1, 1):
        for y in (4.8, 10.0):
            x = side * 6.35
            kit.again(model, (x, y, 0))
            for spot in (-1.2, 0.9):
                kit.again(holder, (x, y + spot, 0.8))
                for one in (-1, 0, 1):
                    indoors.candle(kit, (x, y + spot + one * 0.13, 1.152), 0.13, wide=0.016, light=False)
                kit.lamp((x, y + spot, 1.38), "#ff9d4d", 14, size=0.05, kind="fire", always=True)
            for index in range(7):
                kit.again(goblet, (x + (0.28 if index % 2 else -0.3), y - 1.7 + index * 0.55, 0.8), index)
