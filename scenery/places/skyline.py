"""A city of towers beside a bay, seen from a roof with a small garden."""
import math
import random

import numpy as np
from mathutils import Vector, noise as perlin

import sky
from places.facades import materials
from places.modern import SHINE, Assembly, car, lamp, model, shining, sign, spill
from places.towers import block, skin, tower

ROOF, TERRACE, AVENUE, PITCH = 86.0, 10.4, 19.0, 64.0


LANDMARKS = ((2, -96, 215, 1.0), (5, 98, 250, 1.25), (8, -168, 330, 1.9), (7, 172, 400, 1.15), (4, -98, 470, 1.05), (11, 118, 560, 1.05), (9, -205, 640, 1.6))


def build(kit):
    air = kit.air
    sky.hang(kit, sun={"MORNING": 34, "DAY": 128, "EVENING": -24, "NIGHT": 60}[air.time], glow=(0.055, 0.026, 0.05))
    _land(kit)
    _city(kit)
    _avenue(kit)
    _arcology(kit)
    _bridge(kit)
    _roof(kit)
    _garden(kit)
    kit.weather(thick={"CLEAR": 0.1, "FOG": 0.065}.get(air.weather, 0.1), size=(9000, 14000, {"CLEAR": 1300, "FOG": 320}.get(air.weather, 700)))
    view = kit.camera((0, 0, ROOF + 8.6), (0, 100, ROOF - 1.4), lens=25)
    view.data.clip_end = 60000
    return {"glow": 0.55, "key": {"DAY": 0.95, "NIGHT": 1.1, "MORNING": 1.2}.get(air.time, 1.0)}


def _land(kit):
    asphalt = kit.surface("city asphalt", "#313236", "#242528", rough=0.8, bump=0.1, detail=_lanes, trodden=_driven)
    kit.shape("city ground", [(-2600, -100, 0), (2600, -100, 0), (2600, 1500, 0), (-2600, 1500, 0)], [(0, 1, 2, 3)], asphalt)
    water = kit.surface("bay", "#10242c", "#0b1a22", rough=0.07, bump=0.5, grime=0.0, sheltered=True, detail=_waves)
    kit.shape("bay", [(-12000, 1400, -2), (12000, 1400, -2), (12000, 9000, -2), (-12000, 9000, -2)], [(0, 1, 2, 3)], water)
    rock = kit.surface("mountains", "#4b5a52", "#66706d", rough=0.95, bump=0.0, grime=0.0, sheltered=True, detail=_heights(kit.air))
    _range(rock, kit, 7600, 700, 24000, 90, 3.0, 5)
    _range(rock, kit, 15000, 1900, 46000, 200, 7.0, 11, peak=(-5600, 4100, 9000))


def _lanes(n, where, base, roughness, height):
    x, y, _ = n.split(where)
    line = ((x.abs() / 3.4).fract() - 0.5).abs().above(0.475) * (y / 9.0).fract().above(0.5) * _on_avenue(n, x)
    middle = (x.abs() - 0.3).abs().smooth(0.16, 0.1)
    crossing = (((y - 40.0) / PITCH).fract() * PITCH - 3.0).abs().smooth(2.0, 1.9) * (x / 1.4).fract().above(0.5) * _on_avenue(n, x)
    return n.mix((line + middle + crossing).clamp() * 0.75, base, (0.5, 0.5, 0.47)), roughness, height


def _driven(n, where):
    x, _, _ = n.split(where)
    return (((x.abs() / 3.4).fract() - 0.5).abs().smooth(0.44, 0.3) - n.noise(where, 0.6, 6) * 0.5) * _on_avenue(n, x)


def _on_avenue(n, x):
    return x.abs().smooth(12.6, 12.5)


def _waves(n, where, base, roughness, height):
    x, y, _ = n.split(where)
    swell = n.noise(n.join(x * 0.012, y * 0.03, 0.0), 1.0, 8, 0.6)
    return base, roughness + swell * 0.12, swell * 60.0


def _heights(air):
    line = {"WINTER": 60.0, "SPRING": 1050.0, "SUMMER": 1900.0, "AUTUMN": 1500.0}[air.season]
    wood = {"WINTER": (0.05, 0.07, 0.07), "SPRING": (0.05, 0.1, 0.045), "SUMMER": (0.025, 0.065, 0.03), "AUTUMN": (0.12, 0.07, 0.03)}[air.season]

    def detail(n, where, base, roughness, height):
        _, _, z = n.split(where)
        rough = n.noise(where, 0.0016, 12, 0.7)
        base = n.mix((z + (rough - 0.5) * 900.0).smooth(1300.0, 500.0), base, wood)
        return n.mix((z + (rough - 0.5) * 900.0).smooth(line, line + 260.0), base, (0.8, 0.84, 0.92)), roughness, height
    return detail


def _range(rock, kit, at, tall, wide, step, scale, seed, peak=None):
    """A chain of mountains far away."""
    columns, rows = int(wide / step), 34
    spots = []
    for row in range(rows):
        t = row / (rows - 1)
        for column in range(columns + 1):
            x = (column / columns - 0.5) * wide
            y = at + t * tall * 3.2
            ridge = 1 - abs(perlin.fractal(Vector((x / (tall * scale / 2.2), y / (tall * scale / 2.2), seed)), 0.9, 2.1, 7)) * 1.6
            high = tall * max(0.0, ridge) * math.sin(math.pi * min(1, t * 1.02)) ** 0.8
            if peak:
                away = math.hypot(x - peak[0], (y - at - tall * 1.5) * 1.2)
                high = max(high, peak[1] * max(0.0, 1 - away / peak[2]) ** 1.55 * (0.9 + 0.14 * ridge))
            spots.append((x, y, high - 30))
    faces = [(r * (columns + 1) + c, r * (columns + 1) + c + 1, (r + 1) * (columns + 1) + c + 1, (r + 1) * (columns + 1) + c) for r in range(rows - 1) for c in range(columns)]
    kit.shape("mountains", spots, faces, rock, smooth=True)


def _low_house(kit, index):
    """Older houses between the towers, of which mostly the roof is seen."""
    def make(p):
        chance = random.Random(index)
        use = materials(kit)
        face = skin(kit, f"low house {index % 3}", ["#7d5a4b", "#8f8a80", "#5d6266"][index % 3], "#2a343a", bay=2.2, storey=3.3, window=(0.5, 0.55), lit=0.42, tones=("#ffc078", "#ffd9a6", "#ffaa5c", "#cfe3ff"), mirror=0.3)
        wide, deep, high = chance.uniform(20, 27), chance.uniform(20, 27), chance.uniform(16, 40)
        p.prism(block(wide, deep), 0, high, face, cap=use["roof"])
        p.prism(block(wide + 0.5, deep + 0.5), high - 0.4, high + 0.25, use["trim"], cap=use["roof"])
        for x, y, w, d in ((0, deep / 2, wide, 0.4), (0, -deep / 2, wide, 0.4), (wide / 2, 0, 0.4, deep), (-wide / 2, 0, 0.4, deep)):
            p.box((w + 0.2, d + 0.2, 1.1), (x, y, high), use["trim"], bevel=0.05)
        p.box((5, 4, 3), (chance.uniform(-6, 6), chance.uniform(-6, 6), high), use["trim"], bevel=0.05)
        for _ in range(9):
            size = chance.uniform(1.2, 2.6)
            p.box((size, size * chance.uniform(0.8, 1.6), chance.uniform(0.9, 1.9)), (chance.uniform(-9, 9), chance.uniform(-9, 9), high), use["duct"], bevel=0.05)
        for _ in range(3):
            x, y = chance.uniform(-8, 8), chance.uniform(-8, 8)
            p.box((chance.uniform(4, 9), 0.7, 0.6), (x, y, high + 0.4), use["duct"], bevel=0.05)
        x, y = chance.uniform(-7, 7), chance.uniform(-7, 7)
        for dx in (-1.2, 1.2):
            for dy in (-1.2, 1.2):
                p.beam((x + dx, y + dy, high), (x + dx, y + dy, high + 3), 0.2, use["rusty"])
        p.turned([(1.7, 0), (1.7, 3), (0.1, 4)], (x, y, high + 3), use["rusty"], sides=20)
    return model(kit, f"low house {index}", make)


def _city(kit):
    chance = random.Random(21)
    pavement = kit.surface("city pavement", "#66645f", "#4d4b48", rough=0.9)
    parts = Assembly(kit)
    for row in range(-1, 21):
        for column in range(-19, 20):
            if column == 0:
                continue
            side = math.copysign(1, column)
            x, y = side * (AVENUE + PITCH / 2 - 8 + (abs(column) - 1) * PITCH), 40 + (row + 0.5) * PITCH
            far = math.hypot(x, y)
            taken = any(math.hypot(x - spot[1], y - spot[2]) < 46 for spot in LANDMARKS)
            parts.box((PITCH - 14, PITCH - 14, 0.3), (x, y, 0), pavement, bevel=0)
            if abs(x) > 260 + y or y < 20 or taken:
                continue
            edge = abs(column) == 1
            tall = chance.random() < (0.3 if edge else 0.62) * (0.7 if y > 950 else 1.0) and far > 95
            if tall:
                choice = chance.choice([0, 1, 3, 4, 6, 8, 10] if edge or far < 220 else list(range(12)))
                limit = (62 + y * 0.24) if edge else (95 + y * 0.3)
                high = (70, 118, 165, 92, 210, 135, 84, 188, 104, 150, 60, 245)[choice]
                scale = chance.uniform(0.85, 1.15)
                kit.again(tower(kit, choice), (x, y, 0), chance.choice((0, 1, 2, 3)) * math.pi / 2, (scale, scale, min(limit / high, chance.uniform(0.85, 1.25))))
            else:
                for dx in (-12, 12):
                    for dy in (-12, 12):
                        if chance.random() < 0.9:
                            kit.again(_low_house(kit, chance.randint(0, 7)), (x + dx, y + dy, 0), chance.choice((0, 1, 2, 3)) * math.pi / 2, (0.88, 0.88, chance.uniform(0.7, 1.15)))
            if tall and y < 520:
                for dx, dy in ((-22, -22), (22, -22), (-22, 0), (22, 0), (-22, 22), (22, 22), (0, -22)):
                    kit.again(_avenue_tree(kit, chance.randint(0, 1)), (x + dx, y + dy, 0.3), chance.uniform(0, 6), chance.uniform(0.8, 1.2))
    for text, x, y, z, size, colour, wall, watts in (("極東銀行", -70, 214, 84, 7.5, "red", -8, 26000), ("ネオ湾岸", 74, 236, 74, 7.0, "cyan", 8, 26000), ("夜光", -40, 330, 47, 7.0, "amber", None, 12000), ("月ノ宮", 48, 268, 46, 6.0, "magenta", None, 12000)):
        sign(kit, parts, text, (x, y, z), size, colour, wall=wall, strength=4, watts=watts)
    parts.done("pavements")
    for index, x, y, high in LANDMARKS:
        kit.again(tower(kit, index), (x, y, 0), 0, (1.05, 1.05, high))


def _avenue_tree(kit, index):
    return kit.tree(f"avenue tree {index}", 9, seed=2 + index * 4, spread=0.6, leaf=0.3, density=0.25, blossom=True)


def _avenue(kit):
    chance = random.Random(5)
    night = kit.air.lamps > 0.9
    cars = [car(kit, kind, paint, lights=True) for kind, paint in (("sedan", "#22262c"), ("hatch", "#c9c6bb"), ("van", "#8c8f92"), ("sedan", "#7e2028"), ("hatch", "#d3a02c"))]
    for lane in range(6):
        x = (1.7 + (lane % 3) * 3.4) * (1 if lane < 3 else -1)
        y = 30 + chance.uniform(0, 12)
        while y < 760:
            kit.again(chance.choice(cars), (x, y, 0), 0 if x > 0 else math.pi)
            y += chance.uniform(8, 34)
    if night:
        parts = Assembly(kit)
        for index in range(110):
            away = chance.random() < 0.5
            x = (chance.randint(0, 2) * 3.4 + 1.7 + chance.uniform(-0.9, 0.9)) * (1 if away else -1)
            start, long = chance.uniform(60, 700), chance.uniform(20, 110)
            parts.box((0.16, long, 0.1), (x, start + long / 2, 0.75), kit.light("tail streak" if away else "head streak", "#ff2414" if away else "#fff0d6", 5 if away else 6), bevel=0)
        parts.done("streaks")
    def post(p):
        iron = kit.surface("avenue post", "#2b2f33", rough=0.5, metal=0.6)
        p.pole((0, 0, 0), (0, 0, 9), 0.12, iron, sides=8)
        p.beam((0, 0, 9), (3, 0, 9.2), 0.12, iron)
        p.box((1.4, 0.5, 0.2), (3, 0, 9.05), kit.light("avenue lamp", "#ffc890", 26 * SHINE[kit.air.time] if kit.air.lamps else 0.3), bevel=0)
    posts = model(kit, "avenue post", post)
    for index in range(46):
        for s in (-1, 1):
            y = 34 + index * 16
            if index % 2:
                kit.again(posts, (s * 14.2, y, 0), 0 if s < 0 else math.pi)
            kit.again(_avenue_tree(kit, index % 2), (s * 15.6, y + 7, 0), index * 1.3, chance.uniform(0.8, 1.15))
    for index in range(12):
        spill(kit, (0, 60 + index * 58, 11), (0, 60 + index * 58, 0), 24, 40, "#ffb878", 9000, None)
        for s in (-1, 1):
            spill(kit, (s * 13, 60 + index * 58, 9), (s * 40, 60 + index * 58, 22), 40, 5, ["#ff8a4a", "#ff3fa0", "#33cfff", "#ffc070"][(index + (s > 0) * 2) % 4], 5200, None)


def _arcology(kit):
    """The great stepped pyramid at the end of the avenue."""
    parts = Assembly(kit)
    face = skin(kit, "arcology", "#3a4650", "#466470", bay=2.6, storey=4.4, window=(0.82, 0.55), lit=0.42, power=1.4, mirror=0.6)
    ledge = kit.surface("arcology ledge", "#8a8f90", "#63686a", rough=0.7)
    green = kit.surface("terraces", *kit.LEAVES[kit.air.season], rough=0.8, pattern="grass", size=8.0)
    glow, red = shining(kit, "cyan", 6), shining(kit, "red", 20)
    with parts.within((0, 905, 0)):
        low, wide = 0.0, 236.0
        for index, high in enumerate((66, 58, 50, 44, 40)):
            top = wide * 0.84
            parts.prism(block(wide, wide), low, low + high, face, cap=ledge, shrink=0.84)
            parts.prism(block(top + 5, top + 5), low + high - 2.2, low + high + 0.8, ledge)
            parts.box((top + 5.3, top + 5.3, 0.5), (0, 0, low + high - 1.2), glow, bevel=0)
            parts.box((top, top, 1.6), (0, 0, low + high + 0.8), green, bevel=0)
            low, wide = low + high, top * 0.86
        for s in (-1, 1):
            parts.box((7, 30, low + 26), (s * wide * 0.36, 0, 0), ledge, bevel=0.5)
            parts.turned([(0.4, 0), (1.6, 0.8), (1.6, 2.2), (0.4, 3)], (s * wide * 0.36, 0, low + 26), red, sides=10)
        parts.pole((0, 0, low), (0, 0, low + 74), 2.0, ledge, thin=0.35)
        for z in (30, 72):
            parts.turned([(0.4, 0), (1.5, 0.8), (1.5, 2.2), (0.4, 3)], (0, 0, low + z), red, sides=10)
        parts.box((3.4, 1, 150), (0, -112, 14), glow, bevel=0, turn=0)
        kit.mark("neon", parts.world((0, -100, low)), 14)
    parts.done("arcology")


def _bridge(kit):
    parts = Assembly(kit)
    steel = kit.surface("bridge", "#6d4038", "#4d2e29", rough=0.7)
    red, warm = shining(kit, "red", 24), kit.light("bridge lamps", "#ffcf90", 16 * SHINE[kit.air.time] if kit.air.lamps else 0.3)
    with parts.within((-1150, 2150, 0), 0.35):
        parts.box((2600, 22, 7), (0, 0, 62), steel, bevel=0)
        for x in (-480, 480):
            for y in (-10, 10):
                parts.beam((x, y, -5), (x, y * 0.7, 215), 11, steel, bevel=0)
            for z in (100, 150, 205):
                parts.box((9, 20, 9), (x, 0, z), steel, bevel=0)
            parts.box((6, 6, 6), (x, 0, 218), red, bevel=0)
        for y in (-10, 10):
            for a, b in ((-480, 480), (-1300, -480), (480, 1300)):
                points = [Vector((a + (b - a) * t, y, (80 + 132 * (2 * t - 1) ** 2) if abs(a) == abs(b) else 70 + 142 * ((t if a < 0 else 1 - t) ** 1.7))) for t in np.linspace(0, 1, 24)]
                parts.pipe(points, 1.5, steel, sides=5)
                for point in points[1:-1]:
                    parts.beam((point.x, y, 66), point, 0.6, steel, bevel=0)
        for index in range(64):
            parts.box((2.4, 2.4, 2.4), (index * 40 - 1270, -11, 76), warm, bevel=0)
    parts.done("bridge")


def _roof(kit):
    use = materials(kit)
    p = Assembly(kit)
    gravel = kit.surface("roof felt", "#5a5a5a", "#434345", pattern="asphalt", rough=0.95, ground=True)
    deck = kit.surface("deck", "#7a6048", "#55422f", pattern="planks", size=0.8, rough=0.75, bump=0.7, ground=True)
    with p.within((0, TERRACE, ROOF)):
        p.box((40, 26, 0.6), (0, -4.5, -0.6), gravel, bevel=0)
        p.box((8.6, 13, 0.14), (6.6, 1.2, 0), deck, bevel=0.02)
        p.box((40, 0.36, 0.72), (0, 8.2, 0), use["concrete"], bevel=0.03)
        p.box((40.2, 0.52, 0.09), (0, 8.2, 0.72), use["trim"], bevel=0.03)
        for index in range(25):
            p.pole((index * 1.6 - 19.2, 8.2, 0.8), (index * 1.6 - 19.2, 8.2, 1.32), 0.022, use["iron"])
        for z in (1.06, 1.32):
            p.pole((-20, 8.2, z), (20, 8.2, z), 0.022, use["iron"])
        _machines(kit, p, use)
    p.done("roof")
    holder = Assembly(kit)
    for x in (-10, -5, 0, 5, 10):
        holder.beam((x - 45, 92, 58), (x - 45, 92, 84), 0.5, use["rusty"])
        holder.beam((x - 45, 98, 58), (x - 45, 92, 82), 0.35, use["rusty"])
    sign(kit, holder, "アマギリ重工", (-45, 91.5, 76), 4.6, "magenta", upright=False, strength=6, watts=6000)
    holder.done("billboard")
    kit.again(tower(kit, 10, high=58), (-45, 105, 0))


def _machines(kit, p, use):
    iron = use["iron"]
    p.box((2.6, 1.7, 1.35), (-6.6, 5.4, 0.25), use["duct"], bevel=0.04)
    for x in (-7.2, -6.0):
        p.turned([(0.5, 0), (0.5, 0.14), (0.44, 0.15), (0.43, 0.05)], (x, 5.4, 1.6), use["frame"], sides=28)
        for blade in range(6):
            a = blade * math.tau / 6
            p.beam((x, 5.4, 1.68), (x + math.cos(a) * 0.42, 5.4 + math.sin(a) * 0.42, 1.68), (0.1, 0.015), iron, bevel=0)
    for index in range(11):
        p.box((2.3, 0.02, 0.045), (-6.6, 4.54, 0.42 + index * 0.095), use["frame"], bevel=0)
    p.box((0.62, 6.2, 0.5), (-4.2, 4.0, 0.3), use["duct"], bevel=0.025)
    for y in (1.4, 3.0, 4.6, 6.2):
        p.box((0.7, 0.07, 0.58), (-4.2, y, 0.26), use["duct"], bevel=0.012)
        p.box((0.8, 0.1, 0.3), (-4.2, y + 0.2, 0), iron, bevel=0.01)
    p.pipe([(-3.4, -2, 0.22), (-3.4, 6.6, 0.22), (-3.2, 7.0, 0.22), (2.2, 7.5, 0.22)], 0.06, use["rusty"])
    p.pipe([(-3.2, -2, 0.18), (-3.2, 6.3, 0.18), (-3.0, 6.75, 0.18), (2.2, 7.25, 0.18)], 0.04, use["duct"])
    for x, y in ((-2.2, 5.6), (-1.0, 6.6)):
        p.turned([(0.16, 0), (0.16, 0.8), (0.3, 0.86), (0.3, 1.0), (0.06, 1.12)], (x, y, 0), use["duct"], sides=20)
    mast = (-9.4, 6.4)
    for dx, dy in ((-0.28, -0.16), (0.28, -0.16), (0, 0.32)):
        p.pole((mast[0] + dx, mast[1] + dy, 0), (mast[0] + dx * 0.4, mast[1] + dy * 0.4, 9.0), 0.028, use["rusty"], thin=0.02)
    for index in range(18):
        z = 0.4 + index * 0.48
        fade = 1 - 0.6 * z / 9
        ring = [Vector((mast[0] + dx * fade, mast[1] + dy * fade, z)) for dx, dy in ((-0.28, -0.16), (0.28, -0.16), (0, 0.32))]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            p.beam(a, b + Vector((0, 0, 0.24)), 0.014, use["rusty"], bevel=0)
    p.pole((mast[0], mast[1], 9), (mast[0], mast[1], 11.5), 0.02, iron)
    for z, long in ((7.4, 1.0), (6.5, 1.3), (5.8, 0.8)):
        p.pole((mast[0] - long, mast[1] - 0.2, z), (mast[0] + long, mast[1] - 0.2, z), 0.016, iron)
        for index in range(6):
            x = mast[0] - long + index * long * 0.4
            p.pole((x, mast[1] - 0.5, z), (x, mast[1] + 0.1, z), 0.008, iron, sides=5)
    p.turned([(0.02, 0), (0.3, 0.05), (0.5, 0.16), (0.62, 0.3), (0.6, 0.31), (0.46, 0.18), (0.02, 0.05)], (-8.3, 6.2, 2.1), use["pale"], sides=32, axis=(0.5, -1, 0.7))
    p.pole((-8.3, 6.3, 0), (-8.3, 6.3, 2.1), 0.04, iron)
    p.turned([(0.02, 0), (0.09, 0.03), (0.09, 0.15), (0.02, 0.18)], (*mast, 11.5), shining(kit, "red", 26), sides=12)
    kit.mark("neon", p.world((*mast, 11.6)), 0.3)


def _garden(kit):
    use = materials(kit)
    p = Assembly(kit)
    timber = kit.surface("planter", "#6b5238", "#4a3826", pattern="planks", size=0.6, rough=0.8, bump=0.6)
    soil = kit.surface("soil", "#3a2c20", "#241b13", pattern="earth", rough=0.95, ground=True)
    beds = ((8.2, 6.9, 4.6, 1.3), (10.3, 2.6, 1.3, 5.4), (4.7, 7.05, 1.4, 1.1))
    with p.within((0, TERRACE, ROOF + 0.14)):
        for x, y, w, d in beds:
            for dx, dy, a, b in ((0, -d / 2, w, 0.07), (0, d / 2, w, 0.07), (-w / 2, 0, 0.07, d), (w / 2, 0, 0.07, d)):
                p.box((a + 0.07, b + 0.07, 0.62), (x + dx, y + dy, 0), timber, bevel=0.012)
            p.box((w, d, 0.5), (x, y, 0), soil, bevel=0)
        for x in (6.0, 8.2):
            p.box((0.09, 0.5, 0.42), (x, 4.3, 0), use["iron"], bevel=0.01)
        for index in range(4):
            p.box((2.6, 0.11, 0.045), (7.1, 4.12 + index * 0.13, 0.42), timber, bevel=0.012)
        for index in range(3):
            p.box((2.6, 0.035, 0.11), (7.1, 4.62, 0.56 + index * 0.15), timber, bevel=0.01)
        for x, y in ((3.0, 7.4), (11.2, 6.0), (3.0, 0.4)):
            p.pole((x, y, 0), (x, y, 3.3), 0.035, use["iron"])
        bulb = kit.light("garden bulb", "#ffbf73", 40 * SHINE[kit.air.time] if kit.air.lamps else 0.5)
        for a, b in (((3.0, 7.4, 3.25), (11.2, 6.0, 3.25)), ((3.0, 7.4, 3.25), (3.0, 0.4, 3.25))):
            p.cable(a, b, 0.5, 0.008, use["iron"])
            for index in range(1, 12):
                t = index / 12
                spot = Vector(a).lerp(Vector(b), t) - Vector((0, 0, 2.0 * t * (1 - t) + 0.05))
                p.turned([(0.012, 0), (0.035, 0.02), (0.035, 0.06), (0.012, 0.08)], spot - Vector((0, 0, 0.07)), bulb, sides=10)
                if index in (3, 6, 9):
                    lamp(kit, p.world(spot), "#ffbf73", 90, size=0.06)
        p.box((0.3, 0.3, 0.42), (5.4, 4.1, 0), use["iron"], bevel=0.02)
        p.box((0.24, 0.31, 0.3), (5.4, 4.1, 0.06), kit.light("lantern", "#ffb466", 9 * SHINE[kit.air.time] if kit.air.lamps else 0.2), bevel=0)
    p.done("garden")
    lamp(kit, (6.6, TERRACE + 2.0, ROOF + 3.2), "#ffb870", 300, size=0.3)
    spill(kit, (-6, TERRACE - 4, ROOF + 5), (-6, TERRACE + 7, ROOF), 5, 1, "magenta", 260, None)
    tree = kit.tree("garden tree", 4.8, seed=5, spread=0.8, leaf=0.06, density=0.7, blossom=True)
    kit.again(tree, (8.9, TERRACE + 6.9, ROOF + 0.6), 0.6)
    kit.again(tree, (-11.6, TERRACE + 6.6, ROOF), 2.6, 1.1)
    other = kit.tree("garden bush", 1.7, seed=9, spread=0.9, leaf=0.05, density=0.8)
    for x, y, turn, scale in ((6.9, 6.9, 0, 0.9), (4.7, 7.05, 2, 0.7), (10.3, 4.6, 1, 1.0), (10.3, 3.2, 3, 0.8)):
        kit.again(other, (x, TERRACE + y, ROOF + 0.55), turn, scale)
    for x, y, w, d in beds:
        kit.grass(900, (x - w / 2 + 0.08, TERRACE + y - d / 2 + 0.08, x + w / 2 - 0.08, TERRACE + y + d / 2 - 0.08), height=lambda a, b: ROOF + 0.63, tall=0.28)
    if kit.air.season == "AUTUMN":
        kit.scatter(4200, (-12, TERRACE - 6, 12, TERRACE + 7.6), kit.leaves_surface(), height=lambda x, y: ROOF + 0.15, size=0.06)
    if kit.air.season == "SPRING":
        kit.scatter(4000, (-12, TERRACE - 6, 12, TERRACE + 7.6), kit.leaves_surface("blossom", ("#f0b8c8", "#fbe6ea")), height=lambda x, y: ROOF + 0.15, size=0.035)
