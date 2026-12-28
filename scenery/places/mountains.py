"""A pass with a ruined watchtower, above a lake between high peaks."""
import math

import bpy
import numpy as np

import sky
from kit import SNOW, srgb
from nodes import fresh, plug
from places import oldworld as old

TOWER = (6.5, 58.0)
LAKE = -170.0


# The peaks, a few kilometres wide

REACH, CELLS = 9000.0, 620


def _ridges(x, y, octaves, seed):
    """Sharp crests where hills of noise cross zero, rougher the higher they are."""
    total, weight, share = 0.0, 1.0, 1.0
    for octave in range(octaves):
        crest = (1.0 - np.abs(old.noise(x * 2.03 ** octave, y * 2.03 ** octave, seed + octave)) * 1.25).clip(0) ** 2
        total = total + crest * share * weight
        weight = np.clip(crest * 1.7, 0, 1)
        share *= 0.5
    return total


PEAKS = ((-1250, 4500, 1650, 1900), (500, 6200, 1550, 2100), (2500, 4300, 1500, 1800), (-3300, 3600, 1350, 1700), (-1150, 1900, 420, 800), (1700, 2100, 640, 950), (3700, 2500, 1100, 1300), (-2500, 2000, 700, 1000), (1500, 7600, 2100, 2000), (-2700, 7000, 1900, 2200))


def _raised():
    axis = np.linspace(-REACH / 2, REACH / 2, CELLS)
    x, y = np.meshgrid(axis, axis + REACH / 2)
    wx = x + 260 * old.billows(x / 1100, y / 1100, 3, 40)
    wy = y + 260 * old.billows(x / 1100, y / 1100, 3, 50)
    crests = _ridges(wx / 1500, wy / 1500, 7, 60)
    mass = np.zeros_like(x)
    for px, py, high, wide in PEAKS:
        away = np.hypot(wx - px, wy - py) / wide
        mass = np.maximum(mass, high * np.exp(-away ** 1.35))
    valley = np.clip((np.abs(x - 120 - 160 * np.sin(y / 700)) - 330) / 900, 0, 1) ** 1.2 * 420 * np.clip(y / 900, 0, 1)
    return LAKE - 40 + valley + mass * (0.42 + 0.4 * crests) + crests * 90 * np.clip(y / 1500, 0, 1)


def _worn(height, cell, rng, drops=70000, rounds=4, steps=44):
    """Rain that carries stone downhill, which cuts gullies into the slopes."""
    size = height.shape[0]
    ground = height.ravel() / cell
    for _ in range(rounds):
        x, y = rng.uniform(1, size - 2.01, (2, drops))
        dx, dy, load, speed, water = np.zeros(drops), np.zeros(drops), np.zeros(drops), np.ones(drops), 1.0
        for _ in range(steps):
            cx, cy = x.astype(int), y.astype(int)
            fx, fy = x - cx, y - cy
            at = cy * size + cx
            a, b, c, d = ground[at], ground[at + 1], ground[at + size], ground[at + size + 1]
            gx, gy = (b - a) * (1 - fy) + (d - c) * fy, (c - a) * (1 - fx) + (d - b) * fx
            before = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
            dx, dy = dx * 0.12 - gx * 0.88, dy * 0.12 - gy * 0.88
            long = np.maximum(np.hypot(dx, dy), 1e-6)
            nx, ny = np.clip(x + dx / long, 1, size - 2.01), np.clip(y + dy / long, 1, size - 2.01)
            ex, ey = nx.astype(int), ny.astype(int)
            hx, hy = nx - ex, ny - ey
            to = ey * size + ex
            after = (ground[to] * (1 - hx) + ground[to + 1] * hx) * (1 - hy) + (ground[to + size] * (1 - hx) + ground[to + size + 1] * hx) * hy
            fall = after - before
            able = np.maximum(-fall, 0.01) * speed * water * 5.0
            settle = np.where(fall > 0, np.minimum(fall, load), np.where(load > able, (load - able) * 0.3, -np.minimum((able - load) * 0.28, np.maximum(-fall, 0))))
            settle = np.clip(settle, -0.35, 0.35)
            load = load - settle
            spots = np.concatenate([at, at + 1, at + size, at + size + 1])
            shares = np.concatenate([(1 - fx) * (1 - fy), fx * (1 - fy), (1 - fx) * fy, fx * fy]) * np.tile(settle, 4)
            ground = ground + np.bincount(spots, shares, ground.size)
            speed = np.sqrt(np.maximum(speed ** 2 - fall * 1.2, 0.05)).clip(0, 3)
            water *= 0.972
            x, y = nx, ny
    return ground.reshape(size, size) * cell


def peaks(kit, rng):
    """Seen from the pass: rows that lie further apart the further away they are, so that detail goes where it shows."""
    raised = _raised()
    land = raised * 0.35 + _worn(raised, REACH / (CELLS - 1), rng) * 0.65
    turn, far = np.linspace(-0.98, 0.98, 1150), np.geomspace(330, 8300, 640)
    away, angle = np.meshgrid(far, turn, indexing="ij")
    x, y = away * np.sin(angle), away * np.cos(angle)
    column, row = (x + REACH / 2) / REACH * (CELLS - 1), y / REACH * (CELLS - 1)
    column, row = column.clip(0, CELLS - 2.001), row.clip(0, CELLS - 2.001)
    c, r = column.astype(int), row.astype(int)
    fc, fr = column - c, row - r
    fc, fr = fc * fc * (3 - 2 * fc), fr * fr * (3 - 2 * fr)
    height = (land[r, c] * (1 - fc) + land[r, c + 1] * fc) * (1 - fr) + (land[r + 1, c] * (1 - fc) + land[r + 1, c + 1] * fc) * fr
    steep = np.clip((height - LAKE - 30) / 420, 0, 1)
    detail = _ridges(x / 210 + 9, y / 210, 5, 90) - 0.8
    height = height + steep * detail * 74 + 5 * old.billows(x / 60, y / 60, 3, 95) * np.clip((height - LAKE) / 60, 0, 1)
    rows, columns = x.shape
    i, j = np.mgrid[0:rows - 1, 0:columns - 1]
    quads = np.stack([i * columns + j, (i + 1) * columns + j, (i + 1) * columns + j + 1, i * columns + j + 1], axis=-1).reshape(-1, 4)
    kit.shape("peaks", np.stack([x, y, height], axis=-1).reshape(-1, 3), quads, massif(kit), smooth=True)
    return x, y, height


def massif(kit):
    """Rock in layers, meadows and woods below, snow above the line of the season."""
    air = kit.air
    made = bpy.data.materials.new("massif")
    n = fresh(made.node_tree)
    where = n.new("ShaderNodeNewGeometry", 0)
    x, y, z = n.split(where)
    up = n.split(n.new("ShaderNodeNewGeometry", 1))[2]
    broad, middle, fine = n.noise(where, 1 / 420, 8, 0.6), n.noise(where, 1 / 70, 10, 0.68), n.noise(where, 1 / 9, 6, 0.7)
    layers = n.noise(n.join(x * 0.0012, y * 0.0012, z * 0.021 + broad * 3.0), 1.0, 9, 0.7)
    rock = n.mix(layers.smooth(0.3, 0.7), srgb("#37342f"), srgb("#736a5e"))
    rock = n.mix(middle.smooth(0.45, 0.7) * 0.6, rock, srgb("#4a3f36"))
    rock = n.mix(fine.smooth(0.5, 0.3) * 0.5, rock, srgb("#171613"))
    meadow = n.mix(middle.smooth(0.35, 0.65), *(srgb(one) for one in {"SPRING": ("#4d6330", "#6d7840"), "SUMMER": ("#3f522b", "#666638"), "AUTUMN": ("#8a6a34", "#9a5a2a"), "WINTER": ("#6e6648", "#575038")}[air.season]))
    wood = n.mix(fine.smooth(0.35, 0.65), srgb("#111c12"), srgb({"AUTUMN": "#6b4a20"}.get(air.season, "#2c4024")))
    low = z + (broad - 0.5) * 420 + (middle - 0.5) * 160
    base = n.mix(up.smooth(0.62, 0.8) * low.smooth(520, 260), rock, meadow)
    base = n.mix((middle + broad * 0.7 + fine * 0.35).smooth(0.92, 1.06) * up.smooth(0.55, 0.7) * low.smooth(300, 90), base, wood)
    line = {"SPRING": 420, "SUMMER": 880, "AUTUMN": 700, "WINTER": -900 if air.snowy else 160}[air.season]
    high = (z + (broad - 0.5) * 500 + (middle - 0.5) * 260).smooth(line - 60, line + 260)
    holds = (up + (middle - 0.5) * 0.55 + (fine - 0.5) * 0.3 + (z / 9000.0)).smooth(0.5, 0.66)
    snow = high * holds
    base = n.mix(snow, base, tuple(channel * 0.94 for channel in SNOW))
    shader = made.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    height = (middle * 26.0 + fine * 5.0 + layers * 9.0) * (1.0 - snow * 0.75)
    plug(made.node_tree, base, shader.inputs["Base Color"])
    plug(made.node_tree, n.between(snow, 0.92 if not air.wet else 0.5, 0.65), shader.inputs["Roughness"])
    plug(made.node_tree, n.bump(height, 0.75, 1.0), shader.inputs["Normal"])
    kit._finish(made, shader.outputs[0])
    return made


# The pass itself

def trail(y):
    y = np.asarray(y)
    return 0.4 + 2.6 * np.sin(y * 0.06 + 0.35) + 0.035 * y


def ground(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float)
    beside = np.abs(x - trail(y))
    wild = np.clip(beside / 2.5, 0.12, 1)
    open_side = 1 / (1 + np.exp((x - 2.5) / 2.2)) / (1 + np.exp((-26 - x) / 4.0))
    lip = 78 - 30 * open_side + 6 * old.noise(x * 0.03, 1.5, 5) + 0.12 * np.abs(x)
    drop = np.clip(y - lip, 0, 400)
    sides = 0.012 * np.clip(np.abs(x + 6) - 22, 0, 200) ** 1.62
    knoll = 6.4 * np.exp(-(((x - TOWER[0] - 1) / 11) ** 2 + ((y - TOWER[1] - 1) / 10) ** 2) ** 2.0)
    crags = np.clip(sides / 6 + knoll / 9, 0, 1) * wild * 1.9 * (_ridges(x / 15, y / 15, 5, 120) - 0.8)
    return 0.02 * y * (1 - open_side) - 0.1 * np.clip(y - 4, 0, 60) * open_side + sides + knoll + crags + wild * (0.55 * old.billows(x * 0.09, y * 0.09, 3, 110) + 0.12 * old.billows(x * 0.6, y * 0.6, 3, 113)) - 0.1 * np.exp(-(beside / 0.8) ** 2) - 0.62 * drop - 0.004 * drop ** 1.6


def pass_land(kit):
    season = kit.air.season

    def grown(n, where, base, roughness, height):
        x, y, _ = n.split(where)
        up = n.split(n.new("ShaderNodeNewGeometry", 1))[2]
        off = (x - (y * 0.06 + 0.35).sin() * 2.6 - y * 0.035 - 0.4).abs() + (n.noise(where, 1.1, 6, 0.6) - 0.5) * 1.5
        worn = off.smooth(1.25, 0.6)
        turf = (up + (n.noise(where, 0.55, 9, 0.68) - 0.5) * 0.65).smooth(0.72, 0.86)
        one, two = {"SPRING": ("#445a26", "#6c7c39"), "SUMMER": ("#3f5025", "#6b6a37"), "AUTUMN": ("#7d5f2a", "#8d4a22"), "WINTER": ("#6a6042", "#4f4832")}[season]
        base = n.mix(turf, base, n.mix(n.noise(where, 1.7, 9, 0.72).smooth(0.35, 0.65), srgb(one), srgb(two)))
        base = n.mix(worn * 0.85, base, n.mix(n.noise(where, 5.0, 8, 0.7), srgb("#473b30"), srgb("#85765f")))
        if kit.air.wet:
            roughness = n.between(worn, 2.1, 1.1)
            pool = n.noise(where, 0.5, 6, 0.55).smooth(0.5, 0.56) * worn * up.smooth(0.94, 0.985)
            return n.mix(pool * 0.75, base, srgb("#14120f")), n.between(pool, roughness, 0.04), n.between(pool, height, 0.9)
        return base, roughness, height

    surface = kit.surface("pass", "#6b655b", "#3d3934", pattern="rock", size=2.2, rough=0.93, bump=1.0, ground=kit.air.snowy, detail=grown)
    xs = np.unique(np.concatenate([np.arange(-14, 18.1, 0.13), -np.geomspace(14, 230, 170), np.geomspace(18, 230, 170)]))
    ys = np.unique(np.concatenate([np.arange(-3, 24, 0.13), np.geomspace(24, 90, 260), np.geomspace(90, 400, 60)]))
    old.terrain(kit, xs, ys, ground, surface)


def watchtower(kit, m):
    """Round, with one side fallen in, and a fire that somebody keeps in it."""
    def make():
        pile = old.Pile(kit, 51)
        rng = pile.rng
        tall = 13.0
        a0 = 5.35
        broken = lambda a: tall - 7.8 * np.exp(-(((a - a0 + math.pi) % math.tau - math.pi) / 0.85) ** 2) - 1.1 * np.abs(old.noise(a * 1.7, 2.5, 3)) - 0.5 * old.noise(a * 6.0, 1.5, 4)
        openings = ((4.45, 1.0, 2.6, 0.34), (4.25, 5.4, 1.5, 0.15), (4.95, 5.2, 1.4, 0.15), (3.85, 9.3, 1.5, 0.17), (4.6, 9.5, 1.5, 0.17))

        def hole(a, z):
            inside = np.zeros(len(a), bool)
            for middle, foot, high, half in openings:
                off = np.abs((a - middle + math.pi) % math.tau - math.pi)
                inside |= (z > foot) & (z < foot + high) & (off < half)
            return inside

        old.round_masonry(pile, 3.5, tall, m.stone, None, stone=(0.5, 0.31), thick=0.62, top=broken, hole=hole, taper=0.035, rough=0.02)
        old.round_masonry(pile, 2.95, tall, m.stone, None, stone=(0.55, 0.36), thick=0.4, top=lambda a: broken(a) - 0.35, hole=hole, taper=0.035, rough=0.02)
        with pile.frame((0, 0, -2.6)):
            old.round_masonry(pile, 4.6, 3.6, m.stone, None, stone=(0.7, 0.4), thick=0.8, taper=0.24, rough=0.03, hole=lambda a, z: (z > 3.0) & (np.abs((a - 4.45 + math.pi) % math.tau - math.pi) < 0.3))
        for z in (4.4, 8.7):
            count = 40
            a = np.arange(count) * math.tau / count
            keep = broken(a) > z + 0.5
            r = 3.62 - 0.035 * z
            c, s = np.cos(a), np.sin(a)
            axes = np.stack([np.column_stack([-s, c, 0 * a]), np.column_stack([-c, -s, 0 * a]), np.tile(old.UP, (count, 1))], axis=1)
            pile.many(np.column_stack([c * r, s * r, 0 * a + z])[keep], (0.27, 0.2, 0.12), m.stone, axes=axes[keep], bevel=0.04, rough=0.015)
        for middle, foot, high, half in openings:
            r = 3.3 - 0.035 * foot
            with pile.frame((math.cos(middle) * r, math.sin(middle) * r, foot), middle + math.pi / 2):
                wide = half * 2 * r
                pile.box((0, 0.0, high - 0.05), (wide + 0.7, 0.75, 0.32), m.stone, bevel=0.04, rough=0.02)
                for side in (-1, 1):
                    for row in range(int(high / 0.4)):
                        pile.box((side * (wide / 2 + 0.06), 0.0, row * 0.4 - 0.05), (0.3 + 0.12 * (row % 2), 0.72, 0.38), m.stone, bevel=0.035, rough=0.02)
        for angle, z in ((5.0, 4.4), (5.35, 4.3), (5.75, 4.45), (5.2, 8.0)):
            c, s = math.cos(angle), math.sin(angle)
            pile.beam((-c * 2.6, -s * 2.6, z), (c * rng.uniform(1.2, 3.6), s * rng.uniform(1.2, 3.6), z - rng.uniform(0, 0.4)), 0.26, m.timber, rough=0.03)
        for angle in np.linspace(3.5, 5.0, 6):
            c, s = math.cos(angle), math.sin(angle)
            if broken(np.array(angle)) > 11.3:
                pile.box((c * 3.05, s * 3.05, float(broken(np.array(angle))) - 0.2), (0.85, 0.6, 0.95), m.stone, turn=angle + math.pi / 2, bevel=0.05, rough=0.03)
        return pile.build()
    return kit.model("watchtower", make)


def ruins(kit, m, rng):
    x, y = TOWER
    z = float(ground(x, y))
    kit.again(watchtower(kit, m), (x, y, z - 0.6), -0.1)
    pile = old.Pile(kit, 52)
    base = np.array((x, y, 0.0))
    for start, end, high in (((-3.6, -1.0), (-10.5, -3.6), 2.6), ((3.6, -1.6), (9.4, -4.6), 1.9)):
        start, end = base + (*start, 0), base + (*end, 0)
        way = old.unit(end - start)
        long = np.linalg.norm(end - start)
        for piece in range(int(long / 1.3)):
            middle = start + way * (piece + 0.5) * 1.3
            foot = float(ground(middle[0], middle[1])) - 0.9
            here = max(0.7, high * (1 - 0.7 * piece / (long / 1.3)) + rng.uniform(-0.3, 0.3)) + 0.9
            with pile.frame((middle[0], middle[1], foot), math.atan2(way[1], way[0]) + (math.pi if way[0] < 0 else 0)):
                for turn, off in ((0, -0.38), (math.pi, 0.38)):
                    with pile.frame((0, off, 0), turn):
                        old.wall_of_stone(pile, 1.3, here, m.stone, stone=(0.5, 0.3), deep=0.42, top=lambda x, tall=here: tall - 0.4 * np.abs(old.noise(x * 1.9 + piece, 3.0)), rough=0.025)
    rubble = 150
    a, r = rng.uniform(4.2, 6.6, rubble), 3.6 + np.abs(rng.normal(0, 3.2, rubble))
    spots = base + np.column_stack([np.cos(a) * r, np.sin(a) * r, 0 * a])
    spots[:, 2] = ground(spots[:, 0], spots[:, 1]) + 0.08
    turns = rng.uniform(0, math.tau, (rubble, 3)) * (0.12, 0.12, 1)
    c, s = np.cos(turns[:, 2]), np.sin(turns[:, 2])
    tilt = rng.normal(0, 0.3, (rubble, 2))
    one = old.unit(np.column_stack([c, s, tilt[:, 0]]))
    three = old.unit(np.cross(one, np.column_stack([-s, c, tilt[:, 1]])))
    pile.many(spots, rng.uniform(0.6, 1.2, (rubble, 1)) * (0.25, 0.2, 0.15), m.stone, axes=np.stack([one, np.cross(three, one), three], axis=1), bevel=0.04, rough=0.03)
    pile.build()
    kit.flame((x - 1.0, y - 5.4, float(ground(x - 1.0, y - 5.4)) + 0.05), 0.95, 260)
    camp = old.Pile(kit, 53)
    fx, fy = x - 1.0, y - 5.4
    fz = float(ground(fx, fy))
    for index in range(7):
        a = index * 0.9
        camp.beam((fx + 0.5 * math.cos(a), fy + 0.5 * math.sin(a), fz + 0.02), (fx, fy, fz + 0.42), 0.1, m.timber, rough=0.01)
    camp.build()
    if kit.air.lamps:
        kit.lamp((x - 0.6, y - 0.4, z + 6.4), "#ffa050", 260, size=0.4, kind="window")
        kit.lamp((x - 0.3, y - 0.2, z + 1.8), "#ffa050", 170, size=0.4, kind="window")


def signpost(kit, m):
    x, y = float(trail(8.6)) - 2.6, 8.6
    z = float(ground(x, y))
    pile = old.Pile(kit, 54)
    pile.beam((x, y, z - 0.3), (x + 0.07, y, z + 2.25), 0.13, m.timber, rough=0.016)
    for high, turn, long in ((1.95, 0.25, 1.0), (1.62, math.pi - 0.35, 0.8)):
        way = np.array((math.cos(turn), math.sin(turn) * 0.6, 0.03))
        start = np.array((x + 0.05, y - 0.09, z + high))
        pile.beam(start - way * 0.22, start + way * long, (0.03, 0.2), m.plank, rough=0.008)
        pile.beam(start + way * long, start + way * (long + 0.15), (0.03, 0.1), m.plank, rough=0.006)
    for index in range(9):
        a = index * math.tau / 9
        pile.box((x + 0.3 * math.cos(a), y + 0.3 * math.sin(a), z - 0.08), (0.28, 0.22, 0.24), m.stone, turn=a, bevel=0.06, rough=0.03)
    old.hang_lantern(kit, m, old.bracket(pile, m, (x + 0.07, y - 0.02, z + 2.15), (1, -0.35, 0), 0.5), 13)
    pile.build()


def growth(kit, rng):
    beside = lambda x, y: np.clip((np.abs(x - trail(y)) - 0.8) / 1.2, 0, 1)
    slope = lambda x, y: np.abs(ground(x + 0.4, y) - ground(x - 0.4, y)) / 0.8 + np.abs(ground(x, y + 0.4) - ground(x, y - 0.4)) / 0.8
    turf = lambda x, y: beside(x, y) * (slope(x, y) < 1.2) * np.clip(old.billows(x * 0.2, y * 0.2, 3, 131) * 1.2 + 1.15, 0, 1)
    old.meadow(kit, rng, 46000, (-22, 1.6, 22, 50), ground, turf, tall=0.15)
    pine = kit.tree("mountain pine", 12, seed=21, evergreen=True, spread=0.62, bare=0.16, roots=0.4)
    slim = kit.tree("slim pine", 14.5, seed=27, evergreen=True, spread=0.45, bare=0.1)
    larch = kit.tree("birch", 6.5, seed=30, spread=0.8, leaf=0.075, density=0.55, bare=0.2, bark=kit.surface("birch bark", "#cfc9bd", "#57524a", rough=0.8, bump=0.5, size=0.3))
    put = lambda model, x, y, turn, size: kit.again(model, (x, y, float(ground(x, y)) - 0.15), turn, size)
    for model, x, y, turn, size in ((pine, -9.4, 17.5, 0.2, 1.0), (slim, -13.5, 24.0, 1.2, 1.0), (pine, -7.6, 27.0, 2.4, 0.72), (slim, 12.6, 20.0, 3.0, 0.95), (pine, 16.6, 25.0, 0.8, 1.05), (slim, -17.5, 32.0, 4.0, 1.05), (larch, 10.6, 17.5, 1.0, 0.9), (larch, -9.4, 23.5, 3.4, 0.75), (pine, 20.0, 34.0, 5.0, 1.0)):
        put(model, x, y, turn, size)
    spots = old.spots_in(rng, 420, (-110, 26, 110, 150), ground, lambda x, y: (np.abs(x - TOWER[0]) > 13) * (np.abs(x + 1) > 9) * np.clip(np.abs(x) / 70, 0.15, 0.85) * (slope(x, y) < 1.3))
    for index, model in enumerate((pine, slim)):
        mine = spots[index::2] - (0, 0, 0.2)
        kit.sow(model, mine, rng.uniform(0, math.tau, len(mine)), rng.uniform(0.5, 1.1, len(mine)))
    return pine, slim


def valley_woods(kit, rng, seen, models):
    x, y, height = seen
    steep = np.hypot(*np.gradient(height, axis=(0, 1))) / np.maximum(np.gradient(y, axis=0), 1.0)
    pick = np.flatnonzero((y > 380) & (y < 2600) & (height > LAKE + 4) & (height < 230 + 120 * old.noise(x / 300, y / 300, 7)) & (steep < 1.4) & (old.billows(x / 260, y / 260, 4, 141) > -0.12))
    chosen = rng.choice(pick, min(14000, len(pick)), replace=False, p=(lambda w: w / w.sum())(y.ravel()[pick] ** 0.6))
    spots = np.column_stack([x.ravel()[chosen], y.ravel()[chosen], height.ravel()[chosen] - 0.5]) + rng.uniform(-4, 4, (len(chosen), 3)) * (1, 1, 0)
    for index, model in enumerate(models):
        mine = spots[index::len(models)]
        kit.sow(model, mine, rng.uniform(0, math.tau, len(mine)), rng.uniform(1.0, 1.9, len(mine)))


def boulders(kit, rng):
    stone = kit.surface("crag", "#87817a", "#45423d", pattern="rock", size=0.7, rough=0.92, bump=1.0, detail=old.mossy(0.4))
    rocks = old.crag(kit, "crag", stone, 6)
    free = lambda x, y: (np.abs(x - trail(y)) > 1.5) * np.clip(0.25 + old.billows(x * 0.12, y * 0.12, 3, 150), 0, 1)
    for count, area, low, high in ((900, (-14, 2, 16, 40), 0.04, 0.26), (90, (-20, 7, 24, 66), 0.3, 1.1), (60, (-60, 25, 60, 90), 0.8, 2.4)):
        spots = old.spots_in(rng, count, area, ground, free)
        old.strewn(kit, rng, rocks, spots, low + (high - low) * rng.random(len(spots)) ** 2.4, sink=0.3)
    for index, x, y, size in ((0, -4.6, 7.4, 0.95), (1, -5.9, 8.8, 0.7), (2, 6.2, 9.2, 1.15), (3, 7.8, 10.6, 0.8), (4, 5.4, 11.4, 0.45)):
        kit.again(rocks[index], (x, y, float(ground(x, y)) + size * 0.15), index * 1.3, size)
    grit = old.spots_in(rng, 5200, (-3, 1, 8, 30), ground, lambda x, y: np.exp(-((x - trail(y)) / 1.0) ** 2))
    old.strewn(kit, rng, rocks, grit, 0.012 + 0.05 * rng.random(len(grit)) ** 3, sink=0.2)


def _haze(kit, density, *, size, forward):
    """Air in the shape of a dome, because the edge of a box would show against the sky."""
    box = kit.fog(density, size=(1, 1, 1), at=(0, 0, -5000), forward=forward)
    dome = kit.boulder((size, size, size * 0.3), box.data.materials[0], detail=4, rugged=0.0)
    dome.data.materials.clear()
    dome.data.materials.append(box.data.materials[0])
    bpy.data.objects.remove(box)


def lake(kit):
    water = (kit.surface("frozen lake", "#b9cbd6", "#dfe8ee", rough=0.25, bump=0.1, grime=0.0, size=60, sheltered=True) if kit.air.snowy
             else kit.surface("lake", "#0c1a1f", "#0a1518", rough=0.06, bump=0.05, grime=0.0, size=3.0, sheltered=True))
    kit.shape("lake", [(-3000, 200, LAKE), (3000, 200, LAKE), (3000, 6500, LAKE), (-3000, 6500, LAKE)], [(0, 1, 2, 3)], water)


def build(kit):
    air = kit.air
    rng = np.random.default_rng(3)
    sky.hang(kit, sun={"MORNING": 62, "DAY": 74, "EVENING": -34, "NIGHT": -70}[air.time], clouds=0.55)
    old.moonlight(kit, -70, 0.12)
    m = old.surfaces(kit)
    pass_land(kit)
    seen = peaks(kit, rng)
    lake(kit)
    valley_woods(kit, rng, seen, growth(kit, rng))
    boulders(kit, rng)
    ruins(kit, m, rng)
    signpost(kit, m)
    _haze(kit, {"CLEAR": 0.00007, "RAIN": 0.0004, "SNOW": 0.0004, "FOG": 0.0005}[air.weather] * (1.3 if air.time == "MORNING" else 1.0), size=9000, forward=0.4)
    if air.weather in ("FOG", "RAIN") or air.time == "MORNING":
        kit.fog({"FOG": 0.012, "RAIN": 0.004}.get(air.weather, 0.0035), size=(9000, 8000, 130 if air.weather == "FOG" else 70), at=(0, 4170, LAKE - 5), forward=0.4)
    camera = kit.camera((0.5, -0.5, 2.35), (1.7, 20, 3.45), lens=27)
    camera.data.clip_end = 30000
    return {"glow": 0.4, "contrast": "AgX - High Contrast", "colour": 1.16, "key": {"DAY": 0.7, "MORNING": 0.8}.get(air.time, 0.9)}
