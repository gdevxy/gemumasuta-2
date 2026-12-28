"""A container terminal: stacks on the left, a warehouse on the right, cranes and the bay between them."""
import math
import random

from mathutils import Vector, noise as perlin

import sky
from places.facades import materials
from places.freight import HIGH, LINES, LONG, barrel, barrier, chain, container, corrugated, fence, flood_mast, forklift, lorry, pallet, quay_crane, weathered
from places.modern import SHINE, Assembly, car, lamp, shining, sign

PAINTS = list(LINES)
RED, NAVY, GREEN, BONE, OCHRE, WINE, SLATE, TEAL = PAINTS
FRONT = ((NAVY, BONE, TEAL), (OCHRE, WINE, SLATE, RED), (GREEN, RED), (BONE, SLATE, OCHRE, NAVY))
QUAY = 64.0


def build(kit):
    air = kit.air
    sky.hang(kit, sun={"MORNING": 13, "DAY": 142, "EVENING": 1, "NIGHT": 32}[air.time], glow=(0.05, 0.03, 0.018))
    _yard(kit)
    _stacks(kit)
    _warehouse(kit)
    _cranes(kit)
    _ship(kit)
    _things(kit)
    _green(kit)
    _shore(kit)
    kit.weather(thick={"CLEAR": 0.8, "FOG": 0.55}.get(air.weather, 0.7), size=(900, 1500, 160))
    kit.camera((0.6, -3.4, 1.75), (-0.2, 30, 5.6), lens=25).data.clip_end = 20000
    return {"glow": 0.5, "key": {"DAY": 0.8, "NIGHT": 1.5}.get(air.time, 1.0)}


def _painted(n, where, base, roughness, height):
    x, y, _ = n.split(where)
    worn = n.noise(where, 2.6, 9, 0.7).smooth(0.4, 0.52)
    edge = ((x + 4.4).abs().smooth(0.09, 0.07) + (x - 6.6).abs().smooth(0.09, 0.07)).clamp() * (y - 9.0).above(0.0)
    hatch = ((x + y) / 1.1).fract().above(0.5) * (x - 7.7).abs().smooth(1.02, 1.0) * (y - 17.5).abs().smooth(4.02, 4.0)
    stop = (y - 9.4).abs().smooth(0.17, 0.15) * (x - 1.1).abs().smooth(5.42, 5.4)
    base = n.mix((edge + hatch + stop).clamp() * worn * 0.85, base, (0.6, 0.36, 0.04))
    oil = n.noise(where, 0.55, 5, 0.6).smooth(0.6, 0.72)
    base = n.mix(oil * 0.7, base, (0.015, 0.014, 0.014))
    skid = sum(((x + (n.noise(n.join(0.0, y * 0.05, at), 1.0, 1) - 0.5) * 3.0 - at).abs().smooth(0.17, 0.08) for at in (-2.2, -0.5, 2.4, 4.0)), n.number(0.0))
    return n.mix(skid.clamp() * n.noise(where, 0.9, 5).smooth(0.4, 0.65) * 0.5, base, (0.02, 0.02, 0.021)), roughness - oil * 0.25, height


def _driven(n, where):
    x, y, _ = n.split(where)
    drift = (n.noise(n.join(0.0, y * 0.07, 3.0), 1.0, 2) - 0.5) * 2.0
    ragged = (n.noise(where, 2.0, 8, 0.7) - 0.5) * 0.9
    tracks = sum(((x + drift + ragged * 0.4 - at).abs().smooth(0.4, 0.1) for at in (-2.4, -0.4, 1.9, 3.9)), n.number(0.0))
    return (tracks * n.noise(n.join(x * 0.7, y * 0.2, 7.0), 1.0, 4).smooth(0.3, 0.55) - ragged.max(0.0) * 1.4).clamp()


def _yard(kit):
    ground = kit.surface("yard", "#6f6c66", "#4c4a46", pattern="panels", size=1.9, rough=0.86, bump=0.5, grime=0.9, ground=True, detail=_painted, trodden=_driven)
    kit.land(160, QUAY + 40, (0, (QUAY - 40) / 2, 0), ground, height=lambda x, y: perlin.noise((x * 0.11, y * 0.11, 0)) * 0.05, step=1.0)
    p = Assembly(kit)
    use = materials(kit)
    p.box((260, 1.2, 4.4), (0, QUAY + 0.4, -4.15), use["concrete"], bevel=0.06)
    for index in range(16):
        x = index * 9 - 66
        p.turned([(0.3, 0), (0.24, 0.12), (0.2, 0.42), (0.36, 0.5), (0.36, 0.6), (0.1, 0.66)], (x, QUAY - 0.8, 0.02), use["iron"], sides=20)
        p.turned([(0.5, -0.3), (0.62, -0.2), (0.62, 0.2), (0.5, 0.3)], (x + 4, QUAY + 1.3, -1.2), use["iron"], sides=20, axis=(0, 1, 0))
    for y in (QUAY - 10.4, QUAY - 1.4):
        p.box((200, 0.14, 0.03), (0, y, 0.045), use["rusty"], bevel=0)
    p.done("quay")


def _stacks(kit):
    chance = random.Random(14)
    def stack(x, y, count, front=None):
        for level in range(count):
            paint = front[level] if front else chance.choice(PAINTS)
            kit.again(container(kit, paint), (x + chance.uniform(-0.05, 0.05), y + chance.uniform(-0.08, 0.08), level * HIGH + 0.03), math.pi if chance.random() < 0.3 else 0)
    for column in range(8):
        for row in range(4):
            front = FRONT[row] if column == 0 else None
            stack(-8.3 - column * 2.75 - (column // 2) * 0.4, 17.5 + row * (LONG + 0.5), len(front) if front else chance.randint(2, 5), front)
    for column in range(5):
        stack(22 + column * 2.8, 55, chance.randint(2, 4))
    kit.again(container(kit, PAINTS[4]), (3.4, 44, 0.03), 0.06)


def _warehouse(kit):
    use = materials(kit)
    p = Assembly(kit)
    cladding = kit.surface("cladding", "#5f7078", "#495860", rough=0.5, metal=0.35, wear=0.3, grime=0.7, bump=0.2, detail=weathered(0.7))
    inside = kit.surface("warehouse floor", "#8a8378", rough=0.6)
    long, high = 34.0, 8.6
    with p.within((9.4, 6.2 + long, 0.0), -math.pi / 2):
        doors = ((20.2, 5.2, 4.9, 0.62), (11.6, 4.2, 4.4, 0.0), (3.6, 4.2, 4.4, 0.0))
        start = 0.0
        spans = []
        for x, wide, _, _ in sorted(doors):
            spans.append((start, x - wide / 2))
            start = x + wide / 2
        spans.append((start, long))
        for a, b in spans:
            corrugated(p, (a, 0), (b, 0), 1.0, high, cladding, period=0.32, deep=0.05)
            p.box((b - a, 0.3, 1.05), ((a + b) / 2, 0.1, 0), use["concrete"], bevel=0.03)
        for x, wide, tall, open_ in doors:
            corrugated(p, (x - wide / 2, 0), (x + wide / 2, 0), tall, high, cladding, period=0.32, deep=0.05)
            for s in (-1, 1):
                p.box((0.28, 0.4, tall + 0.2), (x + s * (wide / 2 + 0.1), 0.0, 0), use["iron"], bevel=0.02)
                p.turned([(0.11, 0), (0.11, 1.0), (0.09, 1.08)], (x + s * (wide / 2 + 0.15), -0.8, 0), kit.surface("yellow post", "#c98f14", rough=0.5, wear=0.6, grime=0.6), sides=16)
            p.box((wide + 0.7, 0.55, 0.5), (x, 0.05, tall), use["iron"], bevel=0.03)
            for row in range(int(tall * (1 - open_) / 0.12)):
                p.box((wide, 0.05, 0.11), (x, 0.12, tall - 0.12 * (row + 1)), use["shutter"], bevel=0.02)
            p.box((1.1, 0.5, 0.12), (x, -0.35, tall + 0.75), use["iron"], bevel=0.03)
            p.box((0.9, 0.34, 0.02), (x, -0.36, tall + 0.735), kit.light("door lamp", "#ffcf94", 45 * SHINE[kit.air.time] if kit.air.lamps else 0.4), bevel=0)
            if kit.air.lamps:
                lamp(kit, p.world((x, -0.5, tall + 0.6)), "#ffc98a", 420, size=0.2, aim=p.world((x, -2.2, 0)), open=2.0)
        x, wide, tall, _ = doors[0]
        with p.within((x, 0.3, 0.03)):
            p.box((12, 12, 0.02), (0, 6, 0), inside, bevel=0)
            wall = kit.surface("warehouse wall", "#8f8c84", "#6f6c66", pattern="blocks", rough=0.9, sheltered=True)
            p.box((12, 0.2, 7), (0, 11, 0), wall, bevel=0)
            for s in (-1, 1):
                p.box((0.2, 11, 7), (s * 5.5, 5.6, 0), wall, bevel=0)
                for level in range(3):
                    p.box((1.1, 8, 0.08), (s * 4.4, 6, 0.3 + level * 1.7), use["rusty"], bevel=0)
                    for index in range(6):
                        p.box((0.85, 0.9, 0.9 + 0.3 * ((index * 7 + level) % 3)), (s * 4.4, 2.8 + index * 1.25, 0.38 + level * 1.7), kit.surface(f"crate {(index + level) % 3}", ["#94724a", "#5c7480", "#a89a80"][(index + level) % 3], rough=0.9, sheltered=True), bevel=0.02)
            for y in (2.5, 6.5):
                p.box((3.4, 0.3, 0.06), (0, y, 5.6), kit.light("warehouse tube", "#ffe6bf", 22 if kit.air.lamps else 8), bevel=0)
                kit.panel(p.world((0, y, 5.5)), p.world((0, y, 0)), 3.4, 0.6, "#ffe0b0", 1500 if kit.air.lamps else 260).visible_glossy = False
        for index in range(4):
            p.upright(1.4 + index * 8.2, 3.9 + index * 8.2, 6.6, 7.7, -0.06, kit.light("warehouse window", "#ffd59a", 2.4 * SHINE[kit.air.time] if kit.air.lamps else 0.05))
            for bar in range(5):
                p.box((0.05, 0.05, 1.1), (1.4 + index * 8.2 + bar * 0.62, -0.09, 6.6), use["iron"], bevel=0)
        for x in (0.3, 15.8, 25.2, long - 0.3):
            p.pipe([(x, -0.12, high), (x, -0.12, 0.3), (x, -0.35, 0.12)], 0.07, use["rusty"])
        for x in (7.6, 15.9, 24.6, 31.4):
            p.pipe([(x, 0, 5.6), (x, -0.5, 5.9), (x, -0.85, 5.75)], 0.03, use["iron"])
            p.turned([(0.26, 0), (0.2, 0.1), (0.08, 0.22), (0.03, 0.26)], (x, -0.9, 5.5), use["iron"], sides=20)
            p.turned([(0.02, -0.05), (0.09, 0.0), (0.09, 0.06)], (x, -0.9, 5.5), kit.light("wall lamp", "#ffb45e", 40 * SHINE[kit.air.time] if kit.air.lamps else 0.4), sides=12)
            lamp(kit, p.world((x, -0.95, 5.4)), "#ffab55", 900, size=0.12, aim=p.world((x, -1.6, 0)), open=2.6)
        p.box((long + 0.6, 0.5, 0.3), (long / 2, -0.15, high), use["iron"], bevel=0.03)
        p.mesh([(-0.3, -0.4, high + 0.25), (long + 0.3, -0.4, high + 0.25), (long + 0.3, 9, high + 2.6), (-0.3, 9, high + 2.6)], [[0, 1, 2, 3]], cladding)
        p.mesh([(long, 0, 0), (long, 18, 0), (long, 18, high), (long, 9, high + 2.4), (long, 0, high)], [[0, 1, 2, 3, 4]], cladding)
        p.mesh([(0, 0, 0), (0, 18, 0), (0, 18, high), (0, 9, high + 2.4), (0, 0, high)], [[4, 3, 2, 1, 0]], cladding)
        for x in (7, 16, 26):
            p.turned([(0.5, 0), (0.5, 0.5), (0.8, 0.6), (0.8, 0.9), (0.1, 1.15)], (x, 5, high + 1.4), use["duct"], sides=20)
        p.box((0.9, 0.35, 1.5), (26.6, -0.15, 1.3), use["duct"], bevel=0.02)
        p.pipe([(26.6, -0.15, 2.8), (26.6, -0.12, 5.6), (24.0, -0.12, 5.6)], 0.04, use["iron"])
    sign(kit, p, "第九埠頭", (8.1, 21.8, 6.7), 1.05, "cyan", wall=1.15, strength=6, watts=260)
    p.done("warehouse")


def _cranes(kit):
    kit.again(quay_crane(kit, "#a8452e", raised=True), (3.2, QUAY - 10.4, 0), 0, 0.6)
    kit.again(quay_crane(kit, "#a8452e"), (-31, QUAY - 10.4, 0), 0, 0.62)
    kit.again(quay_crane(kit, "#3f6f8f", raised=True), (40, QUAY - 10.4, 0), 0, 0.62)
    mast = flood_mast(kit)
    for x, y, turn in ((-5.6, 41.5, 0.35), (8.2, 43.5, -0.4), (-32, 30, 0.6)):
        kit.again(mast, (x, y, 0), turn)
        spot = Vector((x, y - 0.6, 20.2))
        for spread in (-9, 9):
            lamp(kit, spot, "#e3f0ff", 9000, size=0.5, aim=(x * 0.4 + spread, y - 24, 0), open=1.1)
    for x in (-2.2, 8.6):
        lamp(kit, (x, QUAY - 11, 16.6), "#ffedd0", 3000, size=0.4, aim=(x, QUAY - 14, 0), open=1.6)


def _ship(kit):
    p = Assembly(kit)
    hull = kit.surface("hull", "#1d2b3a", "#16202c", rough=0.5, wear=0.4, grime=0.6)
    red = kit.surface("hull red", "#7a2a20", rough=0.7, wear=0.5)
    white = kit.surface("bridge deck", "#c9c7be", "#a5a39a", rough=0.6, wear=0.25, grime=0.5)
    y = QUAY + 3.2
    side = [(13, 0), (23, -1.0), (160, -1.0), (160, 24), (23, 24), (13, 16)]
    outline = [(x, y + dy) for x, dy in side]
    p.prism(outline, -3, 0.2, red)
    p.prism(outline, 0.2, 8.5, hull)
    p.box((140, 0.12, 0.35), (93, y - 1.05, 7.4), white, bevel=0)
    p.box((10, 20, 19), (30, y + 11.5, 8.5), white, bevel=0.2)
    p.box((12, 27, 3.2), (29, y + 11.5, 27.5), white, bevel=0.2)
    lit = kit.light("ship windows", "#ffe2ae", 2 * SHINE[kit.air.time] if kit.air.lamps else 0.05)
    for level in range(6):
        for index in range(7):
            if (level * 5 + index * 3) % 4:
                p.upright(25.8 + index * 1.25, 26.4 + index * 1.25, 10.4 + level * 3, 11.3 + level * 3, y + 1.44, lit)
    p.upright(23.5, 34.5, 28.8, 30.1, y - 2.06, lit)
    p.box((3, 6, 7), (33, y + 11, 30.7), hull, bevel=0.3)
    p.pole((28, y + 6, 30), (28, y + 6, 40), 0.25, white)
    p.box((0.7, 0.7, 0.7), (28, y + 6, 40), shining(kit, "red", 40), bevel=0.1)
    p.done("ship")
    chance = random.Random(3)
    for bay in range(6):
        for row in range(7):
            for level in range(chance.randint(2, 5)):
                kit.again(container(kit, chance.choice(PAINTS)), (47 + bay * 13.4, y + 2 + row * 2.6, 8.6 + level * HIGH), math.pi / 2)


def _things(kit):
    use = materials(kit)
    chance = random.Random(8)
    kit.again(lorry(kit, "#a8321f", True), (-1.7, 24.5, 0), 0.03)
    kit.again(container(kit, "#b9b3a4"), (-1.97, 33.4, 1.28), 0.03)
    if kit.air.lamps:
        for dx in (-0.9, 0.9):
            lamp(kit, (-1.7 + dx, 24.2, 0.98), "#eaf3ff", 260, size=0.06, aim=(-1.7 + dx * 1.6, 8, 0), open=0.75)
    kit.again(forklift(kit), (5.4, 15.8, 0.02), -0.55)
    for x, y, count, turn in ((5.2, 6.6, 9, 0.1), (6.5, 6.9, 5, -0.12), (7.6, 24.2, 11, 0.05), (5.02, 14.25, 1, -0.55)):
        for level in range(count):
            kit.again(pallet(kit), (x + chance.uniform(-0.03, 0.03), y + chance.uniform(-0.03, 0.03), 0.03 + level * 0.146 + (0.17 if count == 1 else 0)), turn + chance.uniform(-0.05, 0.05))
    for x, y, paint in ((7.6, 8.2, "#2d5f7a"), (8.25, 8.0, "#8a3a22"), (7.95, 8.75, "#2d5f7a"), (-4.9, 10.2, "#8a3a22"), (-5.45, 9.8, "#b08a20")):
        kit.again(barrel(kit, paint), (x, y, 0.02), chance.uniform(0, 6))
    for x, y, turn in ((-5.2, 11.6, 0.02), (8.0, 32.0, 1.5), (8.0, 35, 1.6), (-5.6, 45, 1.52)):
        kit.again(barrier(kit), (x, y, 0.0), turn)
    kit.again(car(kit, "van", "#c9c6bb"), (6.7, 37.5, 0), math.pi)
    p = Assembly(kit)
    steel = kit.surface("chain", "#6b6864", "#4a4744", rough=0.45, metal=0.8, wear=0.6)
    post = kit.surface("yellow post", "#c98f14", rough=0.5, wear=0.6, grime=0.6)
    spots = [(3.2, 3.4), (5.2, 3.2), (7.2, 3.0)]
    for x, y in spots:
        p.turned([(0.17, 0), (0.17, 0.03), (0.075, 0.04), (0.075, 0.95), (0.085, 0.97), (0.05, 1.03)], (x, y, 0.02), post, sides=18)
        for z in (0.35, 0.7):
            p.turned([(0.077, 0), (0.077, 0.12)], (x, y, z), use["iron"], sides=18)
    for a, b in zip(spots, spots[1:]):
        chain(p, (*a, 0.88), (*b, 0.88), 0.32, steel)
    p.turned([(0.62, 0), (0.62, 0.06), (0.3, 0.07), (0.3, 0.62), (0.62, 0.63), (0.62, 0.69)], (-3.9, 12.9, 0.02), kit.surface("spool", "#8d6f4c", "#6b5236", pattern="planks", size=0.6, rough=0.9), sides=32)
    card = kit.surface("carton", "#94744e", "#7a5d3c", rough=0.92, grime=0.5)
    tape = kit.surface("tape", "#b39a6a", rough=0.4)
    for dx, dy, z, size in ((-0.27, -0.2, 0, 0.52), (0.29, -0.18, 0, 0.5), (-0.25, 0.26, 0, 0.5), (0.3, 0.25, 0, 0.46), (-0.05, -0.05, 0.42, 0.56)):
        at = (5.2 + dx, 6.6 + dy, 0.03 + 9 * 0.146 + z)
        p.box((size, size * 0.8, 0.42), at, card, bevel=0.01, turn=0.1 + dx * 0.2)
        p.box((0.05, size * 0.805, 0.424), at, tape, bevel=0, turn=0.1 + dx * 0.2)
    p.done("things")


def _green(kit):
    """What grows behind the fence and in the joints."""
    lamp(kit, (-6.4, 9.6, 6.2), "#ffc890", 900, size=0.2, aim=(-3.5, 11, 0), open=2.4)
    p = Assembly(kit)
    p.pole((-6.8, 9.6, 0), (-6.8, 9.6, 6.3), 0.07, materials(kit)["rusty"])
    p.box((0.7, 0.24, 0.1), (-6.5, 9.6, 6.28), materials(kit)["iron"], bevel=0.02)
    p.box((0.5, 0.16, 0.02), (-6.45, 9.6, 6.265), kit.light("wall lamp", "#ffb45e", 40 * SHINE[kit.air.time] if kit.air.lamps else 0.4), bevel=0)
    fence(kit, p, (-4.7, -2.5, 0), (-4.7, 8.6, 0))
    fence(kit, p, (-4.7, 8.6, 0), (-20.0, 8.6, 0))
    fence(kit, p, (9.4, 41.0, 0), (22.0, 41.0, 0))
    p.done("fences")
    earth = kit.surface("waste ground", "#5b4d3a", "#3f3528", pattern="earth", rough=0.95, ground=True)
    kit.land(15.6, 13, (-12.6, 2.1, 0.0), earth, height=lambda x, y: 0.1 + 0.16 * perlin.noise((x * 0.5, y * 0.5, 2)) - 0.12 * math.exp(-((x + 4.8) ** 2) * 5), step=0.25)
    trees = [kit.tree(f"yard tree {seed}", 8.2, seed=seed, spread=0.7, leaf=0.1, density=0.7, blossom=seed == 4) for seed in (4, 13)]
    for index, (x, y, scale) in enumerate(((-7.0, 5.4, 0.85), (-10.5, 7.4, 1.0), (13.0, 44, 0.95), (17.5, 45.5, 1.1), (-15, 5, 1.0))):
        kit.again(trees[index % 2], (x, y, 0.02), index * 2.1, scale)
    kit.grass(26000, (-14, -1, -4.75, 8.5), height=lambda x, y: 0.1, tall=0.34)
    chance = random.Random(6)
    kit.grass(60000, (-4.7, -1, 9.3, 16), tall=0.13, keep=lambda x, y: chance.random() < math.exp(-min(abs(x + 4.6), abs(x - 9.2)) * 9) or (abs(x) > 2.4 and x % 4.56 < 0.05 and perlin.noise((x * 0.8, y * 0.6, 5)) > 0.1))
    if kit.air.season in ("AUTUMN", "SPRING"):
        leaf = kit.leaves_surface() if kit.air.season == "AUTUMN" else kit.leaves_surface("blossom", ("#f0b8c8", "#fbe6ea"))
        kit.scatter(9000 if kit.air.season == "AUTUMN" else 5000, (-14, 0, 6, 16), leaf, height=lambda x, y: 0.12 if x < -4.8 else 0.03, size=0.055, keep=lambda x, y: chance.random() < math.exp(-max(0, x + 5) * 0.55))


def _shore(kit):
    water = kit.surface("harbour water", "#12262c", "#0c1a20", rough=0.06, bump=0.6, grime=0.0, sheltered=True, detail=_waves)
    kit.shape("water", [(-900, QUAY + 0.5, -2.4), (900, QUAY + 0.5, -2.4), (900, 1300, -2.4), (-900, 1300, -2.4)], [(0, 1, 2, 3)], water)
    wood = kit.surface("far shore", *{"SPRING": ("#5d7a3e", "#40592c"), "SUMMER": ("#35502a", "#23391e"), "AUTUMN": ("#8a5426", "#5c4a22"), "WINTER": ("#6a6258", "#4a4640")}[kit.air.season], pattern="earth", size=40, rough=0.95)
    kit.land(3200, 700, (0, 1150, -3), wood, height=lambda x, y: max(0.0, (y - 830) / 640) ** 0.7 * (70 + 90 * perlin.fractal((x * 0.0028, y * 0.004, 4), 1.0, 2.0, 6)) , step=16)
    p = Assembly(kit)
    chance = random.Random(4)
    bulb = kit.light("shore lamps", "#ffc98a", 30 * SHINE[kit.air.time] if kit.air.lamps else 0.2)
    wall = kit.surface("shore houses", "#7d7a74", rough=0.8)
    for _ in range(90):
        x, y = chance.uniform(-420, 420), chance.uniform(815, 860)
        high = chance.uniform(8, 42)
        p.box((chance.uniform(12, 36), 14, high), (x, y, -2), wall, bevel=0)
        for _ in range(3):
            p.box((1.5, 0.5, 1.5), (x + chance.uniform(-8, 8), y - 7.4, chance.uniform(2, high)), bulb, bevel=0)
    p.done("far shore")


def _waves(n, where, base, roughness, height):
    x, y, _ = n.split(where)
    return base, roughness, n.noise(n.join(x * 0.3, y * 0.7, 0.0), 1.0, 7, 0.6) * 5.0
