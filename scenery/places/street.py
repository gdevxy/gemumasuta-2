"""A narrow city street below neon signs, with a rail line crossing over it."""
import math
import random

import sky
from places.facades import house, materials
from places.modern import SHINE, Assembly, car, lamp, model, shining, sign, street_lamp
from places.towers import tower

WALL, KERB, LONG = 9.2, 5.2, 150.0
LEFT = [("dark", 12.4, 6), ("tiles", 14.2, 8), ("brick", 11.6, 5), ("steel", 18.0, 11), ("render", 12.0, 6), ("concrete", 21.0, 9), ("teal", 15.6, 12), ("dark", 19.0, 7), ("steel", 24.0, 14)]
RIGHT = [("concrete", 12.6, 9), ("brick", 14.5, 6), ("teal", 10.4, 7), ("render", 12.0, 5), ("steel", 18.0, 13), ("tiles", 18.0, 9), ("brick", 14.5, 6), ("concrete", 21.0, 12), ("teal", 26.0, 10)]


def build(kit):
    air = kit.air
    sky.hang(kit, sun={"MORNING": 24, "DAY": 158, "EVENING": -9, "NIGHT": 40}[air.time], glow=(0.05, 0.018, 0.045))
    _ground(kit)
    parts = Assembly(kit)
    _houses(kit, parts)
    _rail(kit, parts)
    _signs(kit, parts)
    _cables(kit, parts)
    parts.done("street")
    _furniture(kit)
    _plants(kit)
    _far(kit)
    kit.weather(thick={"DAY": 0.7}.get(air.time, 1.3) if not air.overcast else 0.7, size=(700, 1200, 260))
    kit.camera((0.9, -2.2, 1.65), (-0.1, 20, 5.0), lens=25)
    return {"glow": 0.5, "key": {"DAY": 0.72, "EVENING": 1.15, "NIGHT": 1.6}.get(air.time, 1.0)}


def _markings(n, where, base, roughness, height):
    x, y, _ = n.split(where)
    worn = n.noise(where, 3.0, 9, 0.7).smooth(0.36, 0.5)
    middle = (x.abs() - 0.02).abs().smooth(0.075, 0.06) * (y / 6.0).fract().above(0.45)
    side = (x.abs() - 2.9).abs().smooth(0.07, 0.055)
    zebra = (x / 0.95).fract().above(0.48) * (x.abs() - 4.6).smooth(0.02, 0.0)
    crossing = sum(((y - at).abs().smooth(1.62, 1.6) for at in (9.5, 44.0)), n.number(0.0))
    paint = ((middle + side) * (1.0 - crossing.clamp()) + zebra * crossing).clamp() * worn
    patch = (n.noise(n.join(x * 0.5, y * 0.16, 0.0), 1.0, 1) - 0.62).above(0.0)
    base = n.mix(patch * 0.6, base, (0.012, 0.012, 0.013))
    base = n.mix((x.abs() - 1.55).abs().smooth(0.6, 0.0) * 0.45, base, (0.014, 0.014, 0.015))
    return n.mix(paint * 0.85, base, (0.55, 0.54, 0.5)), roughness - paint * 0.15, height + paint * 0.1


def _wheel_tracks(n, where):
    x, y, _ = n.split(where)
    drift = (n.noise(n.join(0.0, y * 0.12, 0.0), 1.0, 2) - 0.5) * 0.7
    ragged = (n.noise(where, 2.2, 8, 0.7) - 0.5) * 0.9
    lanes = sum((((x + drift) - at + ragged * 0.35).abs().smooth(0.38, 0.1) for at in (-2.6, -1.0, 0.9, 2.5)), n.number(0.0))
    return (lanes * n.noise(n.join(x * 0.8, y * 0.25, 7.0), 1.0, 4).smooth(0.3, 0.55) - ragged.max(0.0) * 1.4).clamp()


def _footsteps(n, where):
    x, _, _ = n.split(where)
    return ((x.abs() - 7.3).abs().smooth(1.3, 0.5) * 0.9 - n.noise(where, 3.5, 6) * 0.75).smooth(0.1, 0.4)


def _ground(kit):
    road = kit.surface("road", "#3b3c40", "#26272a", pattern="asphalt", rough=0.82, bump=0.5, ground=True, detail=_markings, trodden=_wheel_tracks)
    pavement = kit.surface("pavement", "#7d7a75", "#5a5855", pattern="tiles", size=0.75, rough=0.85, bump=0.5, ground=True, trodden=_footsteps)
    kerb = kit.surface("kerb", "#98948c", "#716e68", pattern="planks", size=0.6, rough=0.85, bump=0.4)
    kit.land(KERB * 2, LONG + 20, (0, LONG / 2 - 10, 0), road, height=lambda x, y: -0.0035 * x * x, step=0.65)
    parts = Assembly(kit)
    iron = materials(kit)["rusty"]
    for s in (-1, 1):
        parts.box((WALL - KERB + 1.5, LONG + 20, 0.4), (s * (KERB + (WALL - KERB + 1.5) / 2), LONG / 2 - 10, -0.26), pavement, bevel=0)
        for index in range(int((LONG + 20) / 1.5)):
            parts.box((0.22, 1.49, 0.42), (s * (KERB - 0.02), index * 1.5 - 19.2, -0.27), kerb, bevel=0.025)
        for y in (3.5, 26, 52):
            for bar in range(8):
                parts.box((0.36, 0.03, 0.03), (s * (KERB - 0.36), y + bar * 0.07, -0.115), iron, bevel=0)
    for x, y in ((-1.7, 6.0), (1.3, 17.5), (-0.6, 31)):
        parts.turned([(0.36, 0), (0.36, 0.012), (0.31, 0.016), (0.3, 0.012)], (x, y, -0.0035 * x * x - 0.002), iron, sides=32)
    parts.done("ground")


def _houses(kit, parts):
    y = -9.0
    for index, (style, wide, floors) in enumerate(LEFT):
        with parts.within((-WALL - (index % 3) * 0.25, y, 0.14), math.pi / 2):
            house(kit, parts, wide, floors, style, seed=index + 3, escape={2: 4.5, 0: 8.2}.get(index), plain=index > 5,
                  shops=[["shop", "door", "shop"], ["shop", "shop", "shutter"], ["shop", "shop"]][index % 3])
        y += wide + 0.02
    y = -9.0
    for index, (style, wide, floors) in enumerate(RIGHT):
        with parts.within((WALL + (index % 2) * 0.3, y + wide, 0.14), -math.pi / 2):
            house(kit, parts, wide, floors, style, seed=index + 40, escape={1: 7.0, 6: 6}.get(index), plain=index > 5,
                  shops=[["shutter", "shop"], ["shop", "shop", "door"], ["shop", "shop"]][index % 3])
        y += wide + 0.02


def _rail(kit, p):
    use = materials(kit)
    y, z = 58.0, 10.5
    p.box((44, 5.0, 1.1), (0, y, z), use["concrete"], bevel=0.05)
    p.box((44, 5.6, 0.25), (0, y, z + 1.1), use["trim"], bevel=0.03)
    for s in (-1, 1):
        p.box((1.3, 2.2, z), (s * 6.3, y, 0), use["concrete"], bevel=0.12)
        p.box((2.6, 3.6, 0.9), (s * 6.0, y, z - 0.9), use["concrete"], bevel=0.12)
        for index in range(23):
            p.box((0.07, 0.07, 1.05), (index * 2 - 22, y + s * 2.7, z + 1.35), use["iron"], bevel=0)
        for level in (0.55, 1.02):
            p.beam((-22, y + s * 2.7, z + 1.35 + level), (22, y + s * 2.7, z + 1.35 + level), 0.05, use["iron"])
    skin = kit.surface("train", "#c3c8cc", "#a3a9ae", rough=0.3, metal=0.6, grime=0.3)
    inside = kit.light("train windows", "#dff0ff", 3.2 * SHINE[kit.air.time] if kit.air.lamps else 0.12)
    for index in range(3):
        x = index * 13.2 - 17.5
        p.box((13.0, 2.7, 3.0), (x, y, z + 1.65), skin, bevel=0.28)
        for window in range(8):
            p.upright(x - 5.9 + window * 1.5, x - 4.75 + window * 1.5, z + 2.95, z + 4.0, y - 1.362, inside)
        p.box((12.9, 0.03, 0.14), (x, y - 1.36, z + 2.45), shining(kit, "red", 3), bevel=0)
    sign(kit, p, "第七環状線", (0, y - 2.75, z + 0.55), 0.82, "cyan", upright=False, strength=4, watts=80)


def _signs(kit, p):
    for text, side, y, z, size, colour, power in (
            ("居酒屋ヨル", -1, 13.5, 8.2, 1.0, "magenta", 170), ("電脳街", 1, 17.0, 8.6, 1.15, "cyan", 190), ("カラオケ", -1, 25.5, 9.8, 1.0, "amber", 150),
            ("薬局", 1, 25.0, 6.4, 1.0, "green", 90), ("ホテル月光", 1, 34.0, 12.6, 1.25, "red", 260), ("銭湯", -1, 35.0, 6.8, 1.1, "cyan", 90),
            ("夜市横丁", -1, 45.0, 13.0, 1.35, "violet", 220), ("修理", 1, 46.0, 7.0, 1.1, "amber", 90), ("極東重工", 1, 74.0, 20.0, 2.3, "magenta", 500), ("天ノ川", -1, 80.0, 19.0, 2.4, "cyan", 420)):
        out = size * 0.68 + 0.55
        sign(kit, p, text, (side * (WALL - out), y, z), size, colour, wall=side * (out - 0.05), strength=5, watts=power)


def _cables(kit, p):
    chance = random.Random(12)
    rubber = kit.surface("cable", "#101113", rough=0.7, grime=0.0, bump=0.0)
    for _ in range(26):
        y, z = chance.uniform(3, 52), chance.uniform(7.5, 15)
        p.cable((-WALL, y, z), (WALL, y + chance.uniform(-5, 5), z + chance.uniform(-1.5, 1.5)), chance.uniform(0.4, 1.4), chance.uniform(0.012, 0.028), rubber)
    for s in (-1, 1):
        for index in range(4):
            for step in range(4):
                p.cable((s * (WALL - 0.35), step * 14 - 2, 5.2 + index * 0.14), (s * (WALL - 0.35), step * 14 + 12, 5.2 + index * 0.14), 0.25, 0.018, rubber)


def _bin(kit):
    def make(p):
        use = materials(kit)
        plastic = kit.surface("bin", "#2f4a3c", "#22362c", rough=0.55, grime=0.7)
        p.box((1.15, 0.8, 0.95), (0, 0, 0.12), plastic, bevel=0.05)
        p.box((1.22, 0.88, 0.09), (0, 0, 1.07), plastic, bevel=0.03, turn=0.0)
        for x in (-0.48, 0.48):
            for y in (-0.3, 0.3):
                p.turned([(0.07, -0.03), (0.07, 0.03)], (x, y, 0.07), use["iron"], sides=14, axis=(1, 0, 0))
            p.box((0.1, 0.05, 0.6), (x, -0.41, 0.3), plastic, bevel=0.015)
    return model(kit, "bin", make)


def _vending(kit):
    def make(p):
        case = kit.surface("vending", "#a33038", "#8a262e", rough=0.4, metal=0.2, grime=0.4)
        front = kit.light("vending light", "#e2f3ff", 2.4 * SHINE[kit.air.time] if kit.air.lamps else 0.5)
        p.box((1.05, 0.75, 1.9), (0, 0, 0), case, bevel=0.03)
        p.box((0.92, 0.02, 1.0), (0, -0.38, 0.78), front, bevel=0)
        colours = ["#b8322c", "#2f7a4a", "#2d5f9c", "#d0a22e", "#7f3a86"]
        for row in range(3):
            for column in range(7):
                p.pole((-0.38 + column * 0.127, -0.42, 0.86 + row * 0.31), (-0.38 + column * 0.127, -0.42, 1.05 + row * 0.31), 0.036, kit.surface(f"can {colours[(row * 3 + column) % 5]}", colours[(row * 3 + column) % 5], rough=0.3, metal=0.3, grime=0.0), sides=8)
        p.box((0.6, 0.03, 0.18), (0, -0.38, 0.25), materials(kit)["iron"], bevel=0.01)
    return model(kit, "vending", make)


def _furniture(kit):
    post = street_lamp(kit)
    for index, (side, y) in enumerate(((-1, 11.0), (1, 14.0), (-1, 33.0), (1, 45.0), (-1, 72.0), (1, 90.0))):
        kit.again(post, (side * (KERB + 0.45), y, 0.14), 0.0 if side < 0 else math.pi)
        lamp(kit, (side * (KERB + 0.45 - 2.0), y, 8.05), "#ffd3a0", 900, size=0.25, aim=(side * (KERB - 1.8), y, 0), open=2.3)
    chance = random.Random(4)
    for x, y, kind, paint, lights, turn in (
            (-4.1, 14.2, "hatch", "#7e2028", False, 0), (-4.15, 20.4, "van", "#c9c6bb", False, 0), (4.1, 14.4, "sedan", "#22262c", False, math.pi), (4.15, 24.5, "hatch", "#d3a02c", False, math.pi),
            (4.1, 31.0, "sedan", "#54606a", False, math.pi), (-4.1, 28.5, "sedan", "#1d3a4c", False, 0), (1.5, 38.0, "sedan", "#2a2c30", True, 0), (-1.5, 51.0, "van", "#46515a", True, math.pi), (1.6, 66.0, "hatch", "#8c8f92", True, 0)):
        kit.again(car(kit, kind, paint, lights=lights), (x, y, -0.05), turn + chance.uniform(-0.02, 0.02))
        if lights and turn and kit.air.lamps:
            for dx in (-0.6, 0.6):
                lamp(kit, (x + dx, y - 2.4, 0.65), "#eaf3ff", 160, size=0.05, aim=(x + dx, y - 16, 0.1), open=0.7)
    for x, y, turn in ((-8.3, 7.4, math.pi / 2), (-8.3, 8.8, math.pi / 2), (8.4, 28.0, -math.pi / 2), (8.4, 41, -math.pi / 2)):
        kit.again(_bin(kit), (x, y, 0.14), turn)
    for x, y, turn in ((8.55, 12.0, -math.pi / 2), (8.55, 13.1, -math.pi / 2), (-8.6, 23.4, math.pi / 2)):
        kit.again(_vending(kit), (x, y, 0.14), turn)
    parts = Assembly(kit)
    use = materials(kit)
    card = kit.surface("cardboard", "#8f6d47", "#6d5133", rough=0.95, grime=0.4)
    for x, y, size in ((-8.2, 10.4, 0.6), (-8.35, 10.3, 0.45), (8.1, 15.0, 0.55), (8.4, 15.7, 0.7)):
        parts.box((size, size * 0.8, size * 0.7), (x, y, 0.14), card, turn=chance.uniform(0, 1), bevel=0.01)
    for s in (-1, 1):
        for index in range(16):
            y = 13 + index * 2.4
            parts.turned([(0.06, 0), (0.06, 0.82), (0.075, 0.84), (0.06, 0.93), (0.02, 0.96)], (s * (KERB + 0.28), y, 0.14), use["iron"], sides=12)
    parts.done("furniture")


def _plants(kit):
    trees = [kit.tree(f"street tree {seed}", 5.4, seed=seed, spread=0.7, leaf=0.12, density=0.95, blossom=True) for seed in (3, 8)]
    spots = [(-6.1, 4.6), (6.4, 6.6), (-6.1, 17.5), (6.1, 22.0), (-6.1, 30.0), (6.1, 35.0), (-6.1, 47.0), (6.1, 50.0)]
    parts = Assembly(kit)
    iron = materials(kit)["iron"]
    for index, (x, y) in enumerate(spots):
        kit.again(trees[index % 2], (x, y, 0.12), index * 1.9, 0.9 + 0.1 * (index % 3))
        for ring in range(5):
            size = 1.4 - ring * 0.24
            for s in (-1, 1):
                parts.box((size, 0.05, 0.02), (x, y + s * size / 2, 0.14), iron, bevel=0)
                parts.box((0.05, size, 0.02), (x + s * size / 2, y, 0.14), iron, bevel=0)
    parts.done("tree grates")
    if kit.air.season in ("AUTUMN", "SPRING"):
        leaf = kit.leaves_surface() if kit.air.season == "AUTUMN" else kit.leaves_surface("blossom", ("#f0b8c8", "#fbe6ea"))
        chance = random.Random(2)
        near = lambda x, y: chance.random() < sum(math.exp(-((x - tx) ** 2 + (y - ty) ** 2) / 5) for tx, ty in spots) + 0.05 + 0.25 * math.exp(-(abs(x) - KERB + 0.3) ** 2 / 0.1)
        kit.scatter(16000, (-9, 1, 9, 55), leaf, height=lambda x, y: 0.14 if abs(x) > KERB else -0.0035 * x * x, size=0.06, keep=near)


def _far(kit):
    """The towers which the street runs towards."""
    ground = kit.surface("far ground", "#2c2d30", rough=0.9)
    kit.box((600, 700, 0.1), (0, 500, -0.6), ground, bevel=0)
    for index, x, y, turn, scale in ((11, 9, 285, 0.2, 1.0), (4, -34, 330, 0.0, 1.0), (7, 46, 360, 0.0, 1.0), (2, -20, 205, 0.0, 0.85), (5, 31, 190, 0.0, 0.9), (9, -62, 260, 0.0, 1.0), (1, 70, 240, 0.0, 1.1), (3, 4, 420, 0.4, 1.7)):
        kit.again(tower(kit, index), (x, y, 0), turn, scale)
