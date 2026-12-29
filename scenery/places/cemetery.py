"""Old graves on a hill, a mausoleum in which a light burns, and a city far below."""
import math

import bpy
import numpy as np

import sky
from kit import srgb
from places import oldworld as old
from places.modern import SHINE, Assembly, model
from places.towers import block, skin, tower

CREST, PLAIN = 27.0, -95.0
TOMB, TOMB_TURN = (4.1, 15.6), -0.36
EYE = (0.35, -1.3, 1.72)
FIGURE = (-1.0, 11.6)
CATHEDRAL = (-330.0, 1500.0)
WARM = ("#ffb869", "#ffcd90", "#ffa552", "#ffdcae")


def path(y):
    return 0.45 + 1.0 * np.sin(0.13 * np.asarray(y) - 0.2)


def ground(x, y):
    """The hill leans towards the city, and behind the fence it falls away."""
    x, y = np.asarray(x, float), np.asarray(y, float)
    slope = -0.085 * np.clip(y - 3, 0, CREST - 3) - 0.0025 * np.clip(y - 3, 0, CREST - 3) ** 2
    fall = -0.52 * np.clip(y - CREST - 1, 0, 400) ** 1.02
    sides = 0.035 * np.clip(np.abs(x - 1) - 4, 0, 60) ** 1.1
    off = np.clip(np.abs(x - path(y)) / 1.4, 0.1, 1)
    tomb = np.exp(-(((x - TOMB[0]) / 2.6) ** 2 + ((y - TOMB[1]) / 2.8) ** 2) ** 2)
    rough = off * (1 - tomb) * (0.2 * old.billows(x * 0.2, y * 0.2, 3, 3) + 0.05 * old.billows(x, y, 3, 6)) + 0.012 * old.billows(x * 3.5, y * 3.5, 2, 9)
    return slope + fall + sides * (1 - tomb) + rough - 0.05 * np.exp(-((x - path(y)) / 0.6) ** 2)


def at_ground(x, y, sink=0.0):
    return float(ground(x, y)) - sink


def build(kit):
    air = kit.air
    sky.hang(kit, sun={"MORNING": 27, "DAY": 62, "EVENING": -13, "NIGHT": -48}[air.time], glow=(0.02, 0.012, 0.0065), clouds=0.45)
    old.moonlight(kit, -62, 0.42)
    if air.time == "NIGHT":
        # Miles of moonlit haze would hide the stars.
        for name in ("sun", "moonlight"):
            bpy.data.objects[name].visible_volume_scatter = False
    m = old.surfaces(kit)
    m.pale = kit.surface("grave stone", "#8f8a7c", "#55524a", pattern="stones", size=0.5, rough=0.9, bump=0.6, grime=0.8, detail=_aged)
    m.grey = kit.surface("grave slate", "#5c5c5a", "#33332f", pattern="stones", size=0.5, rough=0.8, bump=0.5, grime=0.8, detail=_aged)
    m.letters = kit.surface("worn letters", "#4b483f", "#35322b", rough=0.95, sheltered=True)
    # Each has its own chance, so that nothing moves when the season changes how much grass there is.
    hill, graves, trees, city = (np.random.default_rng(seed) for seed in (13, 14, 15, 16))
    _hill(kit, m, hill)
    _graves(kit, m, graves)
    _mausoleum(kit, m)
    _figure(kit, m)
    _fence(kit, m)
    _trees(kit, trees)
    _city(kit, city)
    valley = {"CLEAR": 0.00005 if air.time in ("DAY", "EVENING") else 0.0001, "RAIN": 0.0004, "SNOW": 0.0005, "FOG": 0.0022}[air.weather]
    kit.fog(valley, size=(18000, 26000, 520), at=(0, 0, PLAIN - 5))
    mist = {"CLEAR": 0.0012, "RAIN": 0.004, "SNOW": 0.004, "FOG": 0.024}[air.weather] * (2.2 if air.weather == "CLEAR" and air.time in ("MORNING", "NIGHT") else 1.0)
    kit.fog(mist, size=(160, 70, 60), at=(0, 24, -14), forward=0.5)
    view = kit.camera(EYE, (1.35, 20, 2.3), lens=25)
    view.data.clip_end = 60000
    return {"glow": 0.5, "colour": {"EVENING": 1.0, "NIGHT": 0.74}.get(air.time, 0.82), "key": {"DAY": 0.62, "MORNING": 0.56, "EVENING": 0.62 if air.weather == "CLEAR" else 0.8, "NIGHT": 0.7}[air.time]}


def _aged(n, where, base, roughness, height):
    """Lichen in rings, moss at the foot, and dark streaks where rain runs down."""
    x, y, z = n.split(where)
    streak = n.noise(n.join(x * 9.0, y * 9.0, z * 0.7), 1.0, 7, 0.65).smooth(0.48, 0.72)
    base = n.mix(streak * 0.65, base, srgb("#22211d"))
    spot = n.noise(where, 7.0, 8, 0.7).smooth(0.6, 0.66)
    base = n.mix(spot * 0.6, base, n.mix(n.noise(where, 2.0, 2).above(0.52), srgb("#a19c84"), srgb("#7f7a48")))
    base, roughness, height = old.mossy(0.3)(n, where, base, roughness, height)
    return base, roughness, height


# The hill


def _hill(kit, m, rng):
    season = kit.air.season

    def turf(n, where, base, roughness, height):
        x, y, _ = n.split(where)
        off = (x - (y * 0.13 - 0.2).sin() - 0.45).abs() + (n.noise(where, 1.5, 6, 0.6) - 0.5) * 0.6
        worn = off.smooth(0.85, 0.5)
        gravel = n.cells(where, 24.0, "F1", 1)
        base = n.mix(worn, base, n.mix(n.split(gravel)[0], srgb("#4b463d"), srgb("#8d8675")))
        return base, roughness, n.between(worn, height, n.cells(where, 24.0, "F1") * 1.2)

    colours = {"SPRING": ("#3d4a22", "#2b2a18"), "SUMMER": ("#3f4a22", "#33301b"), "AUTUMN": ("#4c4425", "#2e2718"), "WINTER": ("#4a4229", "#2c2619")}[season]
    turfed = kit.surface("turf", *colours, pattern="earth", rough=0.95, bump=0.9, ground=True, detail=turf, trodden=lambda n, where: _on_path(n, where) * 0.75)
    xs = np.unique(np.concatenate([np.arange(-12, 12.1, 0.09), -np.geomspace(12, 420, 60), np.geomspace(12, 420, 60)]))
    ys = np.unique(np.concatenate([np.arange(-3, 29, 0.09), np.geomspace(29, 215, 70)]))
    old.terrain(kit, xs, ys, ground, turfed)
    clear = lambda x, y: np.clip((np.abs(x - path(y)) - 0.62) / 0.5, 0, 1) * (np.hypot(x - TOMB[0], y - TOMB[1]) > 2.5)
    old.meadow(kit, rng, 15000, (-15, 0.2, 15, 29), ground, lambda x, y: clear(x, y) * np.clip(0.72 + old.billows(x * 0.5, y * 0.5, 3, 33), 0.15, 1), tall=0.17, flowers=season in ("SPRING", "SUMMER"))
    old.meadow(kit, rng, 4200, (-13, 1, 13, 27), ground, lambda x, y: clear(x, y) * np.clip(old.billows(x * 0.4, y * 0.4, 3, 51) * 2, 0, 1), tall=0.33, flowers=False)
    share = {"AUTUMN": 1.0, "WINTER": 0.25, "SPRING": 0.12, "SUMMER": 0.06}[season]
    brown = kit.surface("old leaves", *(("#8a4a20", "#a87a34") if season == "AUTUMN" else ("#5e4630", "#3a2a1c")), rough=0.65, grime=0.0, bump=0.1, see_through=0.3, sheltered=not kit.air.snowy, size=0.3)
    old.fallen(kit, rng, old.spots_in(rng, int(52000 * share), (-13, 0.2, 13, 27), ground, lambda x, y: np.clip(1.15 - np.hypot(x + 5, y - 9) / 13, 0.15, 1) * (np.hypot(x - TOMB[0], y - TOMB[1]) > 2.4)), brown, 0.07)


def _on_path(n, where):
    x, y, _ = n.split(where)
    return (x - (y * 0.13 - 0.2).sin() - 0.45).abs().smooth(0.6, 0.35) - n.noise(where, 2.0, 6) * 0.45


# The graves


def _settled(ones):
    """`Kit.sow` forgets where the parts of a model are, so their meshes have to know."""
    for one in ones:
        one.data.transform(one.matrix_basis)
        one.matrix_basis.identity()
    return ones


def _slab(kit, outline, deep, surface, bevel=0.018):
    count = len(outline)
    spots = [(x, side * deep / 2, z) for side in (-1, 1) for x, z in outline]
    faces = [tuple(range(count)), tuple(reversed(range(count, 2 * count)))] + [((i + 1) % count, i, count + i, count + (i + 1) % count) for i in range(count)]
    return kit.shape("slab", spots, faces, surface, bevel=bevel)


def _top(kind, half, straight):
    """The upper edge of a headstone, from right to left."""
    if kind == "round":
        return [(half * math.cos(a), straight + half * 0.85 * math.sin(a)) for a in np.linspace(0, math.pi, 17)]
    if kind == "pointed":
        reach = half * 1.7
        last = math.acos((reach - half) / reach)
        right = [(half - reach + reach * math.cos(a), straight + reach * math.sin(a)) for a in np.linspace(0, last, 9)]
        return right + [(-x, z) for x, z in reversed(right[:-1])]
    if kind == "shoulders":
        middle = [(half * 0.66 * math.cos(a), straight + 0.05 + half * 0.6 * math.sin(a)) for a in np.linspace(0, math.pi, 13)]
        return [(half, straight), *middle, (-half, straight)]
    return [(half, straight), (half * 0.55, straight + half * 0.24), (0, straight + half * 0.34), (-half * 0.55, straight + half * 0.24), (-half, straight)]


def _headstone(kit, m, kind, half, tall, seed, surface):
    """`tall` is where its sides end. The lines on it have been washed out long ago."""
    def make():
        rng = np.random.default_rng(seed)
        deep = rng.uniform(0.11, 0.17)
        made = [_slab(kit, [(-half, -0.5), (half, -0.5), *_top(kind, half, tall)], deep, surface),
                kit.box((half * 2 + 0.2, deep + 0.2, 0.62), (0, 0, -0.5), surface, bevel=0.03)]
        lines = old.Pile(kit, seed)
        for row in range(7):
            z, long = tall * 0.95 - row * 0.062, half * rng.uniform(0.75, 1.35)
            x = -long / 2
            while x < long / 2:
                wide = rng.uniform(0.005, 0.016)
                if rng.random() < 0.8:
                    lines.box((x + wide / 2, -deep / 2 - 0.0005, z + rng.uniform(-0.003, 0.003)), (wide, 0.003, rng.uniform(0.012, 0.024)), m.letters, bevel=0.0)
                x += wide + 0.005
        return _settled(made) + lines.build()
    return kit.model(f"headstone {kind} {seed}", make)


def _cross(kit, m, tall, seed, surface):
    def make():
        w, arm, level = 0.085, 0.31, tall * 0.7
        outline = [(-w * 1.25, 0.2), (w * 1.25, 0.2), (w, level - w), (arm, level - w * 1.15), (arm, level + w * 1.15), (w, level + w), (w * 1.1, tall), (-w * 1.1, tall), (-w, level + w), (-arm, level + w * 1.15), (-arm, level - w * 1.15), (-w, level - w)]
        ring = [(math.cos(a) * r, y, level + math.sin(a) * r) for r, y in ((0.24, -0.04), (0.185, -0.04), (0.185, 0.04), (0.24, 0.04)) for a in np.arange(32) * math.tau / 32]
        faces = [(part * 32 + i, ((part + 1) % 4) * 32 + i, ((part + 1) % 4) * 32 + (i + 1) % 32, part * 32 + (i + 1) % 32) for part in range(4) for i in range(32)]
        made = [_slab(kit, outline, 0.13, surface)] + ([kit.shape("ring", ring, faces, surface, bevel=0.008)] if seed % 2 else [])
        return _settled(made + [kit.box((wide, wide * 0.8, high), (0, 0, z), surface, bevel=0.03) for wide, high, z in ((0.44, 0.16, 0.12), (0.62, 0.17, -0.04), (0.84, 0.4, -0.43))])
    return kit.model(f"grave cross {seed}", make)


def _obelisk(kit, m, tall, surface):
    def make():
        made = [kit.box((wide, wide, high), (0, 0, z), surface, bevel=0.03) for wide, high, z in ((1.0, 0.5, -0.35), (0.8, 0.16, 0.15), (0.6, 0.62, 0.31), (0.72, 0.09, 0.93), (0.5, 0.08, 1.02))]
        w, t = 0.19, 0.12
        spots = [(-w, -w, 1.1), (w, -w, 1.1), (w, w, 1.1), (-w, w, 1.1), (-t, -t, tall), (t, -t, tall), (t, t, tall), (-t, t, tall), (0, 0, tall + 0.2)]
        faces = [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 8), (5, 6, 8), (6, 7, 8), (7, 4, 8)]
        return _settled([*made, kit.shape("obelisk", spots, faces, surface, bevel=0.012)])
    return kit.model(f"obelisk {tall}", make)


URN = [(0.09, 0), (0.1, 0.03), (0.045, 0.06), (0.035, 0.1), (0.1, 0.16), (0.16, 0.26), (0.165, 0.34), (0.12, 0.42), (0.09, 0.45), (0.13, 0.48), (0.125, 0.5), (0.06, 0.55), (0.03, 0.58), (0.035, 0.61), (0.001, 0.65)]


def _table_tomb(kit, m, surface):
    def make():
        pile = old.Pile(kit, 17)
        for wide, long, high, z in ((1.3, 2.5, 0.4, -0.3), (1.0, 2.15, 0.62, 0.1), (1.24, 2.42, 0.11, 0.72), (1.14, 2.32, 0.05, 0.83)):
            pile.box((0, 0, z), (wide, long, high), surface, bevel=0.03, rough=0.006)
        for side in (-1, 1):
            for y in (-0.98, -0.33, 0.33, 0.98):
                pile.box((side * 0.51, y, 0.1), (0.07, 0.14, 0.6), surface, bevel=0.015)
        pile.box((0, -1.08, 0.2), (0.6, 0.03, 0.4), surface, bevel=0.012)
        return pile.build()
    return kit.model("table tomb", make)


def _broken_column(kit, m, surface):
    def make():
        made = [kit.box((0.8, 0.8, 0.5), (0, 0, -0.35), surface, bevel=0.03), kit.box((0.62, 0.62, 0.5), (0, 0, 0.15), surface, bevel=0.03)]
        a, z = np.meshgrid(np.arange(72) * math.tau / 72, np.linspace(0, 1, 30))
        r = 0.2 * (1 - 0.12 * z) * (1 - 0.05 * np.abs(np.cos(a * 8)) ** 3)
        edge = 1.95 + 0.16 * np.cos(a - 1) + 0.07 * old.billows(np.cos(a) * 3, np.sin(a) * 3, 3, 5)
        points = np.stack([np.cos(a) * r, np.sin(a) * r, 0.65 + (edge - 0.65) * z], axis=-1)
        pile = old.Pile(kit, 18)
        pile.grid(np.concatenate([points, [points[-1] * (0.02, 0.02, 1) - (0, 0, 0.03)]]), surface, closed=True)
        pile.lathe([(0.27, 0.65), (0.28, 0.7), (0.22, 0.75), (0.2, 0.77)], (0, 0, 0), surface, sides=32)
        return _settled(made) + pile.build()
    return kit.model("broken column", make)


def _hides_figure(x, y):
    t = (y - EYE[1]) / (FIGURE[1] - EYE[1])
    return t < 1 and abs(x - EYE[0] - t * (FIGURE[0] - EYE[0])) < 0.75


def _graves(kit, m, rng):
    stones = [_headstone(kit, m, "round", 0.31, 0.72, 1, m.pale), _headstone(kit, m, "pointed", 0.33, 0.82, 2, m.grey), _headstone(kit, m, "shoulders", 0.36, 0.86, 3, m.pale), _headstone(kit, m, "low", 0.4, 0.78, 4, m.grey),
              _headstone(kit, m, "round", 0.26, 0.5, 5, m.grey), _headstone(kit, m, "pointed", 0.29, 1.05, 6, m.pale), _cross(kit, m, 1.45, 7, m.pale), _cross(kit, m, 1.2, 8, m.grey)]
    high = _obelisk(kit, m, 3.1, m.pale)
    chosen = [(stones[2], -1.75, 3.7, 0.12, (0.05, -0.07)), (stones[1], -3.3, 4.6, 0.05, (-0.04, 0.05)), (stones[6], 2.75, 4.9, -0.12, (0.03, 0.06)), (stones[0], 4.2, 4.5, -0.2, (0.08, -0.05)),
              (stones[5], -2.5, 7.0, 0.1, (0.02, 0.05)), (stones[3], -4.4, 7.6, 0.2, (-0.05, 0.0)), (stones[0], 3.0, 8.0, -0.1, (-0.05, -0.08)), (stones[4], 4.5, 8.4, -0.3, (0.02, 0.1)),
              (stones[7], -1.95, 9.0, 0.06, (0.03, -0.06)), (stones[2], -3.5, 10.4, 0.15, (-0.03, 0.05)), (high, -4.7, 13.6, 0.1, (0.0, 0.03)), (_table_tomb(kit, m, m.pale), 5.0, 6.6, 0.18, (0.0, 0.02)),
              (_broken_column(kit, m, m.grey), -0.5, 15.8, 0.3, (0.02, -0.03)), (stones[6], -2.9, 16.4, 0.1, (0.03, 0.05)), (stones[5], 6.9, 11.4, -0.3, (0.03, -0.04)), (stones[1], 0.1, 19.6, 0.0, (0.0, 0.07)), (high, 1.1, 24.4, 0.4, (0.0, -0.02))]
    for one, x, y, turn, lean in chosen:
        kit.sow(one, [(x, y, at_ground(x, y))], np.array([(*lean, turn)]))
    taken = [np.array(one[1:3]) for one in chosen] + [np.array(FIGURE)]
    sown = [[] for _ in stones]
    for y in np.arange(5.5, CREST - 1, 1.95):
        for x in np.arange(-19, 19, 1.25):
            spot = np.array((x + rng.normal(0, 0.22), y + rng.normal(0, 0.2)))
            if abs(spot[0] - path(spot[1])) < 1.0 or _hides_figure(*spot) or np.hypot(*(spot - TOMB)) < 3.3 or min(np.hypot(*(spot - other)) for other in taken) < 1.15 or np.hypot(spot[0] + 6.3, spot[1] - 9.6) < 2.2 or rng.random() < 0.3:
                continue
            sown[int(rng.integers(len(stones)))].append((*spot, at_ground(*spot)))
    for one, spots in zip(stones, sown):
        count = len(spots)
        kit.sow(one, spots, np.column_stack([rng.normal(0, 0.055, (count, 2)), rng.normal(0.08, 0.12, count)]), rng.uniform(0.85, 1.15, count))
    kerb = old.Pile(kit, 19)
    for x, y, turn in ((-1.75, 4.8, 0.12), (-2.5, 8.1, 0.1), (3.0, 9.1, -0.1), (-1.95, 10.1, 0.06)):
        with kerb.frame((x, y, at_ground(x, y) - 0.12), turn):
            for side in (-1, 1):
                kerb.box((side * 0.42, 0, 0), (0.1, 1.9, 0.24), m.pale, bevel=0.025, rough=0.012)
            kerb.box((0, 0.95 if y > 9 else -0.95, 0), (0.94, 0.1, 0.24), m.pale, bevel=0.025, rough=0.012)
    kerb.build()
    red = kit.glass("grave light glass", (0.75, 0.09, 0.05), 0.08)
    for x, y in ((-1.62, 3.32), (-1.82, 8.66), (3.12, 7.62), (-3.3, 10.0)):
        z = at_ground(x, y)
        kit.turned([(0.045, 0), (0.05, 0.01), (0.05, 0.15), (0.04, 0.17), (0.036, 0.17), (0.044, 0.148), (0.044, 0.015)], (x, y, z), red, sides=24)
        kit.turned([(0.045, 0.165), (0.05, 0.175), (0.03, 0.2), (0.001, 0.205)], (x, y, z), m.iron, sides=24)
        kit.turned([(0.001, 0), (0.008, 0.005), (0.0125, 0.017), (0.011, 0.03), (0.007, 0.047), (0.003, 0.061), (0.001, 0.07)], (x, y, z + 0.05), kit.light("grave light", "#ff8a3a", 30), sides=16)
        kit.lamp((x, y - 0.03, z + 0.23), "#ff5a2a", 0.32, size=0.03, kind="fire", always=True)


# What stands out


def _mausoleum(kit, m):
    """A small house of dressed stone with an iron door, behind which candles burn."""
    pile = old.Pile(kit, 23)
    x, y = TOMB
    foot = at_ground(x, y)
    wide, deep, high = 3.3, 3.8, 3.05
    stone = m.pale
    with pile.frame((x, y, foot), TOMB_TURN):
        for index, (grow, z, tall) in enumerate(((1.0, -0.7, 0.82), (0.7, 0.12, 0.16), (0.4, 0.28, 0.16))):
            count = 5
            for part in range(count):
                w = (wide + grow) / count
                pile.box(((part - 2) * w, 0, z), (w - 0.008, deep + grow, tall), stone, bevel=0.025, rough=0.008)
        with pile.frame((0, 0, 0.44)):
            for turn, long, out in ((0, wide, deep), (math.pi / 2, deep, wide), (math.pi, wide, deep), (-math.pi / 2, deep, wide)):
                with pile.frame((math.sin(turn) * out / 2, -math.cos(turn) * out / 2, 0), turn):
                    hole = old.arched(0, 0, 1.24, 2.3) if turn == 0 else None
                    old.wall_of_stone(pile, long, high, stone, stone=(0.72, 0.38), deep=0.3, hole=hole, rough=0.005)
                    for side in (-1, 1):
                        pile.box((side * (long / 2 - 0.17), -0.07, 0), (0.42, 0.16, 0.24), stone, bevel=0.02)
                        pile.box((side * (long / 2 - 0.17), -0.05, 0.24), (0.34, 0.12, high - 0.5), stone, bevel=0.02)
                        pile.box((side * (long / 2 - 0.17), -0.08, high - 0.26), (0.44, 0.18, 0.12), stone, bevel=0.02)
            with pile.frame((0, -deep / 2, 0)):
                old.arch_stones(pile, 0, 0, 1.24, 2.3, stone, deep=0.42, thick=0.24, out=0.08)
                _door(kit, pile, m)
            for grow, z, tall in ((0.16, high - 0.02, 0.2), (0.34, high + 0.18, 0.1), (0.5, high + 0.28, 0.12)):
                pile.box((0, 0, z), (wide + grow, deep + grow, tall), stone, bevel=0.025, rough=0.004)
            rise, steps = 0.85, 11
            for step in range(steps):
                w = (wide + 0.36) * (1 - (step + 0.5) / steps)
                pile.box((0, 0, high + 0.4 + step * rise / steps), (w, deep + 0.1, rise / steps + 0.004), stone, bevel=0.0)
            pitch = math.atan2(rise, (wide + 0.5) / 2)
            for side in (-1, 1):
                down, normal = np.array((side * math.cos(pitch), 0, -math.sin(pitch))), np.array((side * math.sin(pitch), 0, math.cos(pitch)))
                long = (wide + 0.62) / 2 / math.cos(pitch)
                for row in range(4):
                    for column in range(5):
                        spot = np.array((0, (column - 2) * (deep + 0.6) / 5, high + 0.44 + rise)) + down * (row + 0.5) * long / 4 + normal * (0.055 - row * 0.012)
                        pile.many([spot], (long / 8 + 0.03, (deep + 0.6) / 10 - 0.004, 0.045), stone, axes=(down * side, (0, 1.0, 0), np.cross(down * side, (0, 1.0, 0))), bevel=0.015, rough=0.005)
            pile.lathe(URN, (0, -deep / 2 + 0.05, high + 0.42 + rise), stone, sides=28)
            for side in (-1, 1):
                pile.box((side * (wide / 2 - 0.3), 0, 0), (0.06, deep - 0.5, high), m.mortar, bevel=0)
                pile.box((side * (wide / 4 + 0.32), -deep / 2 + 0.31, 0), (wide / 2 - 0.86, 0.06, high), m.mortar, bevel=0)
            pile.box((0, deep / 2 - 0.3, 0), (wide - 0.5, 0.06, high), m.mortar, bevel=0)
            pile.box((0, -deep / 2 + 0.31, 2.52), (1.5, 0.06, high - 2.52), m.mortar, bevel=0)
            pile.box((0, 0.2, 0), (wide - 0.5, deep - 1.0, 0.02), m.mortar)
            pile.box((0, deep / 2 - 0.62, 0.0), (1.7, 0.62, 0.85), stone, bevel=0.03)
            pile.box((0, deep / 2 - 0.62, 0.85), (1.9, 0.76, 0.1), stone, bevel=0.03)
            wax = kit.surface("wax", "#e8dcc0", "#cdbb94", rough=0.5, grime=0.1, soft=0.4, sheltered=True)
            flame = kit.light("tomb candle", "#ffb050", 24)
            for index in range(9):
                cx, tall = (index - 4) * 0.19, (0.12, 0.26, 0.17, 0.32, 0.38, 0.22, 0.3, 0.14, 0.2)[index]
                pile.lathe([(0.03, 0), (0.029, tall), (0.012, tall)], (cx, deep / 2 - 0.62 + 0.08 * (index % 2), 0.95), wax, sides=12)
                pile.lathe([(0.001, 0), (0.015, 0.02), (0.01, 0.05), (0.001, 0.09)], (cx, deep / 2 - 0.62 + 0.08 * (index % 2), 0.955 + tall), flame, sides=8)
            inside = pile.at + pile.turn @ np.array((0, 0.1, 1.75))
            behind = pile.at + pile.turn @ np.array((0, deep / 2 - 0.85, 1.55))
        ivy = kit.surface("ivy", *{"AUTUMN": ("#5c2f1c", "#3a3a1c"), "WINTER": ("#26301c", "#1c2415")}.get(kit.air.season, ("#2b3b1c", "#40552a")), rough=0.5, grime=0.0, bump=0.1, see_through=0.3, sheltered=not kit.air.snowy)
        for index in range(46):
            t = index / 45
            spread = 0.75 * (1 - t) + 0.12
            pile.bush((-wide / 2 + 0.1 + pile.rng.uniform(0, spread), -deep / 2 - 0.13, 0.4 + t * 2.7), (0.17, 0.05, 0.17), 80, ivy, 0.075)
            pile.bush((-wide / 2 - 0.12, -deep / 2 + pile.rng.uniform(0, 1 + spread * 1.6), 0.4 + t * 3.0), (0.05, 0.22, 0.19), 80, ivy, 0.075)
    pile.build()
    kit.lamp(tuple(inside), "#ff9a45", {"NIGHT": 60, "EVENING": 60, "MORNING": 45, "DAY": 26}[kit.air.time], size=0.12, kind="fire", always=True)
    kit.lamp(tuple(behind), "#ff9a45", 20, size=0.1, kind="fire", always=True)
    kit.marks.pop()


def _door(kit, pile, m):
    """Two iron wings of bars and scrolls, one of them ajar."""
    for side, ajar in ((-1, 0.0), (1, 0.62)):
        axes = ((-side * math.cos(ajar), -math.sin(ajar), 0), (-side * math.sin(ajar), math.cos(ajar), 0), (0, 0, 1))
        with pile.frame((side * 0.6, 0.1, 0.02), 0.0, axes=axes):
            for index in range(6):
                x = 0.03 + index * 0.108
                top = 1.66 + math.sqrt(max(0.0, 0.6 ** 2 - (0.6 - x) ** 2))
                pile.beam((x, 0, 0.05), (x, 0, top), 0.022 if index in (0, 5) else 0.014, m.iron, rough=0, bevel=0.003)
            for z in (0.06, 0.75, 0.9, 1.66):
                pile.beam((0.03, 0, z), (0.57, 0, z), (0.018, 0.035), m.iron, rough=0, bevel=0.004)
            pile.box((0.3, 0, 0.08), (0.52, 0.01, 0.67), m.iron, bevel=0.002)
            a = np.linspace(0, math.tau, 25)
            for cx in (0.165, 0.435):
                pile.tube(np.column_stack([cx + 0.11 * np.cos(a), 0 * a, 1.28 + 0.2 * np.sin(a)]), 0.007, m.iron, sides=6)


def _figure(kit, m):
    """Somebody veiled in stone, with a bowed head, who has looked down at the same grave for a long time."""
    x, y = FIGURE
    pile = old.Pile(kit, 29)
    v, a = np.meshgrid(np.linspace(0, 1, 170), np.arange(160) * math.tau / 160, indexing="ij")
    knots = np.array([(0.0, 0.36, 0.33), (0.05, 0.33, 0.3), (0.3, 0.255, 0.225), (0.52, 0.215, 0.185), (0.62, 0.225, 0.19), (0.74, 0.245, 0.165), (0.8, 0.2, 0.145), (0.835, 0.12, 0.125), (0.87, 0.108, 0.13), (0.92, 0.112, 0.138), (0.965, 0.09, 0.11), (0.99, 0.045, 0.055), (1.0, 0.001, 0.001)])
    grid = np.linspace(0, 1, 170)
    smooth = lambda values: np.convolve(np.pad(np.interp(grid, knots[:, 0], values), 5, mode="edge"), np.ones(11) / 11, mode="valid")
    rx, ry = smooth(knots[:, 1])[:, None], smooth(knots[:, 2])[:, None]
    cloth = np.clip((0.97 - v) / 0.2, 0, 1)
    folds = np.abs(np.sin(a * 6.5 + 1.1 * np.sin(v * 5 + a) + v * 2.2)) ** 0.7 * 0.6 + 0.4 * np.sin(a * 17 + 2 * np.sin(v * 9))
    out = 1 + cloth * (0.13 * (1 - v) + 0.045) * (folds - 0.4)
    px, py, pz = np.cos(a) * rx * out, np.sin(a) * ry * out, v * 1.78
    bow = np.clip((v - 0.76) / 0.24, 0, 1)
    py, pz = py - 0.17 * bow ** 1.3 - 0.05 * np.clip((v - 0.5) / 0.3, 0, 1), pz - 0.07 * bow
    hood = np.exp(-(((v - 0.885) / 0.045) ** 2)) * np.exp(-(((a - math.pi * 1.5) / 0.55) ** 2))
    py = py + hood * 0.075
    with pile.frame((x, y, at_ground(x, y) - 0.3), 0.5):
        for wide, z, high in ((1.25, 0, 0.42), (1.0, 0.42, 0.16), (0.78, 0.58, 0.72), (0.94, 1.3, 0.1), (0.8, 1.4, 0.06)):
            pile.box((0, 0, z), (wide, wide, high), m.pale, bevel=0.03, rough=0.006)
        with pile.frame((0, 0, 1.44)):
            pile.grid(np.stack([px, py, pz], axis=-1), m.pale, closed=True)
            for side in (-1, 1):
                pile.tube([(side * 0.2, -0.05, 1.27), (side * 0.235, -0.13, 1.08), (side * 0.15, -0.23, 0.98), (side * 0.02, -0.255, 1.06)], [0.075, 0.072, 0.06, 0.036], m.pale, sides=14)
    pile.build()


def _fence(kit, m):
    """Iron spikes between stone piers where the hill falls away."""
    pile = old.Pile(kit, 37)
    line = lambda x: CREST - 0.6 - 0.012 * x * x * 0.3
    piers = np.arange(-24, 24.1, 4.0)
    for index, x in enumerate(piers):
        y = float(line(x))
        z = at_ground(x, y) - 0.3
        pile.box((x, y, z), (0.46, 0.46, 1.75), m.grey, bevel=0.03, rough=0.008)
        pile.box((x, y, z + 1.75), (0.6, 0.6, 0.12), m.grey, bevel=0.03)
        pile.lathe([(0.12, 0), (0.17, 0.08), (0.19, 0.17), (0.17, 0.27), (0.1, 0.34), (0.001, 0.37)], (x, y, z + 1.86), m.grey, sides=20)
        if index == len(piers) - 1:
            break
        end = np.array((piers[index + 1], float(line(piers[index + 1]))))
        start = np.array((x, y))
        z1 = at_ground(*end) - 0.3
        for low in (0.42, 1.45):
            pile.beam((*start, z + low), (*end, z1 + low), (0.022, 0.04), m.iron, rough=0, bevel=0.003)
        for t in np.linspace(0.07, 0.93, 25):
            spot, foot = start + (end - start) * t, z + (z1 - z) * t
            pile.beam((*spot, foot + 0.3), (*spot, foot + 1.6), 0.02, m.iron, rough=0, bevel=0.003)
            pile.lathe([(0.008, 0), (0.026, 0.03), (0.001, 0.13)], (*spot, foot + 1.59), m.iron, sides=6)
    pile.build()


# Trees


def _trees(kit, rng):
    bark = kit.surface("old bark", "#4a4238", "#26211b", rough=0.92, bump=1.0, size=0.3, grime=0.6, detail=old.mossy(0.22))
    leaves = {"SPRING": ("#5c7031", "#84974f"), "SUMMER": ("#2c3d1b", "#46572a"), "AUTUMN": ("#7d3d1a", "#a26a26"), "WINTER": ("#5a4326", "#6e5530")}[kit.air.season]
    leafy = kit.leaves_surface("graveyard leaves", leaves)
    needles = None if kit.air.snowy else kit.surface("yew", "#18251a", "#2a3a22", rough=0.6, grime=0.0, bump=0.1, see_through=0.2, sheltered=True)
    oak = kit.tree("grave oak", 15, seed=3, bark=bark, leaves=leafy, bare=0.24, spread=1.15, thick=0.043, roots=1.0, leaf=0.13, density=0.42)
    ash = kit.tree("grave ash", 14, seed=9, bark=bark, leaves=leafy, bare=0.3, spread=0.9, thick=0.024, roots=0.5, leaf=0.13, density=0.5)
    yew = kit.tree("grave yew", 9, seed=5, bark=bark, leaves=needles, evergreen=True, bare=0.08, spread=0.62, thick=0.022, leaf=0.13, density=0.7)
    for one, x, y, turn, size in ((oak, -6.3, 9.6, 5.2, 1.0), (ash, 11.2, 13.5, 1.0, 1.0), (yew, 8.7, 17.5, 0.4, 1.0), (yew, 10.9, 20.0, 2.0, 1.15), (yew, -10.4, 18.5, 1.0, 1.1), (yew, -12.8, 15.0, 3.0, 1.2), (ash, -15.5, 24.0, 4.0, 0.95), (ash, 17.0, 24.0, 2.6, 1.0)):
        kit.again(one, (x, y, at_ground(x, y, 0.1)), turn, size)
    for one, count in ((ash, 60), (yew, 46)):
        x, y = rng.uniform(-150, 150, count * 3), rng.uniform(CREST + 24, 150, count * 3)
        near = np.abs(x) < 16 + y
        spots = np.column_stack([x, y, ground(x, y) - 0.2])[near][:count]
        kit.sow(one, spots, rng.uniform(0, math.tau, len(spots)), rng.uniform(0.7, 1.1, len(spots)))


# The city


def _far(ones):
    """Thousands of small lights would only turn into noise in the air above them."""
    for one in ones:
        one.visible_volume_scatter = one.visible_diffuse = False


def _houses(kit, index):
    """One block of old houses around a yard."""
    def make(p):
        rng = np.random.default_rng(index + 70)
        roof = kit.surface("city roofs", "#3c3a3b", "#252426", rough=0.8, grime=0.0, bump=0.0)
        face = skin(kit, f"city front {index % 3}", ("#8d8271", "#6f675c", "#7a5c4b")[index % 3], "#1d242a", bay=2.6, storey=3.4, window=(0.46, 0.55), lit=0.42, power=3.0, tones=WARM, mirror=0.2)
        for x, y, turn, long in ((0, -19, 0, 56), (0, 19, 0, 56), (-19, 0, math.pi / 2, 20), (19, 0, math.pi / 2, 20)):
            count = 3 if long > 30 else 1
            for part in range(count):
                w, high = long / count, rng.uniform(13, 24)
                with p.within((x + (part - (count - 1) / 2) * w, y, 0), turn):
                    p.prism(block(w - 0.2, 15), 0, high, face, cap=roof)
                    p.prism(block(w, 15.6), high, high + rng.uniform(4, 6.5), roof, shrink=0.62)
                    p.box((1.2, 1.0, 3.0), (rng.uniform(-w / 4, w / 4), 2, high + 4), roof, bevel=0)
    return model(kit, f"city block {index}", make)


def river(x):
    return 2150 + 420 * np.sin(np.asarray(x) / 900 + 0.6)


def _city(kit, rng):
    night = SHINE[kit.air.time] if kit.air.lamps else 0.04
    floor = kit.surface("city streets", "#4a3c2e", "#2e271f", rough=0.9, bump=0.0, grime=0.0, size=40.0, glow=0.12 * night if night > 0.2 else 0.0)
    floor.cycles.emission_sampling = "NONE"
    _far([kit.shape("city floor", [(-9000, 150, PLAIN), (9000, 150, PLAIN), (9000, 9500, PLAIN), (-9000, 9500, PLAIN)], [(0, 1, 2, 3)], floor)])
    water = kit.surface("river", "#0b1115", "#080c0f", rough=0.09, bump=0.0, grime=0.0, sheltered=True)
    xs = np.linspace(-5000, 5000, 80)
    pile = old.Pile(kit, 41)
    pile.grid(np.stack([np.column_stack([xs, river(xs) + side * 75, np.full(80, PLAIN + 0.5)]) for side in (-1, 1)]), water)
    pile.build()
    pitch = 74.0
    columns, rows = np.meshgrid(np.arange(-62, 63), np.arange(4, 88))
    x, y = (columns.ravel() * pitch), rows.ravel() * pitch
    turn = 0.32
    cx, cy = x * math.cos(turn) - (y - 1500) * math.sin(turn), 1500 + x * math.sin(turn) + (y - 1500) * math.cos(turn)
    seen = (cy > 330) & (cy < 6400) & (np.abs(cx) < 160 + cy * 0.82) & (np.abs(cy - river(cx)) > 120) & (np.hypot(cx - CATHEDRAL[0], cy - CATHEDRAL[1]) > 105)
    green = old.billows(cx / 700, cy / 700, 3, 61) > 0.42
    spots = np.column_stack([cx, cy, np.full(len(cx), PLAIN)])
    built = spots[seen & ~green]
    pick = rng.integers(0, 6, len(built))
    for index in range(6):
        mine = built[pick == index]
        sizes = np.column_stack([np.ones((len(mine), 2)), rng.uniform(0.75, 1.25, len(mine)) * (1 + 0.35 * np.exp(-((mine[:, 0] + 200) ** 2 + (mine[:, 1] - 1900) ** 2) / 900 ** 2))])
        _far(kit.sow(_houses(kit, index), mine, np.column_stack([np.zeros((len(mine), 2)), turn + rng.integers(0, 4, len(mine)) * math.pi / 2]), sizes))
    _street_lights(kit, spots[seen], turn, pitch, night)
    _cathedral(kit, night)
    for index, x, y, high in ((1, 900, 3300, 105), (5, 1010, 3420, 140), (3, 820, 3500, 88), (7, 1120, 3280, 120), (6, -1900, 4300, 95), (9, -2010, 4400, 125), (2, 2150, 4100, 110)):
        kit.again(tower(kit, index, high=high), (x, y, PLAIN), index)
    _hills(kit)


def _street_lights(kit, blocks, turn, pitch, night):
    if not kit.air.lamps:
        return
    rng = np.random.default_rng(5)
    along, across = np.array((math.cos(turn), math.sin(turn))), np.array((-math.sin(turn), math.cos(turn)))
    for name, colour, share in (("sodium", "#ff9d45", 1.0), ("pale", "#ffd6a0", 0.35)):
        glow = kit.light(f"street light {name}", colour, 7 * night)
        glow.cycles.emission_sampling = "NONE"
        bulb = kit.model(f"street light {name}", lambda: kit.box((1.5, 1.5, 1.5), (0, 0, 0), glow, bevel=0))
        lots = []
        for step in (-0.5, -0.17, 0.17):
            for one, other in ((along, across), (across, along)):
                keep = rng.random(len(blocks)) < 0.62 * share
                lots.append(np.column_stack([blocks[keep, :2] + one * step * pitch + other * pitch * 0.5, np.full(keep.sum(), PLAIN + 9)]))
        spots = np.concatenate(lots)
        _far(kit.sow(bulb, spots, 0.0, 0.7 + spots[:, 1] / 4200))
    row = np.arange(-1500, 1500, 34.0)
    quay = np.concatenate([np.column_stack([row, river(row) + side * 84, np.full(len(row), PLAIN + 9)]) for side in (-1, 1)])
    bridges = np.concatenate([np.column_stack([np.full(9, x) + np.linspace(-20, 20, 9), river(x) + np.linspace(-80, 80, 9), np.full(9, PLAIN + 14)]) for x in (-900, -380, 160, 640)])
    _far(kit.sow(kit.models["street light pale"], np.concatenate([quay, bridges]), 0.0, 1.35))


def _cathedral(kit, night):
    """Two towers and a dome that somebody still lights at night."""
    parts = Assembly(kit)
    stone = kit.surface("cathedral", "#8a7f6c", "#5f584c", rough=0.9, grime=0.0, bump=0.0, glow=0.035 * night if night > 0.2 else 0.0)
    roof = kit.surface("city roofs", "#3c3a3b")
    with parts.within((*CATHEDRAL, PLAIN), 0.5):
        parts.box((34, 88, 30), (0, 0, 0), stone, bevel=0)
        parts.prism(block(36, 90), 30, 42, roof, shrink=0.5)
        parts.box((74, 24, 28), (0, 14, 0), stone, bevel=0)
        parts.turned([(15, 0), (15, 14), (16, 15), (15, 20), (12, 27), (7, 32), (3, 34), (3, 39), (0.5, 47)], (0, 14, 38), stone, sides=24)
        for x in (-13, 13):
            parts.box((13, 13, 54), (x, -44, 0), stone, bevel=0)
            parts.box((14, 14, 1.5), (x, -44, 54), stone, bevel=0)
            parts.turned([(7, 0), (4.4, 12), (1.6, 28), (0.2, 36)], (x, -44, 55.5), roof, sides=8)
    parts.done("cathedral")


def _hills(kit):
    wood = {"WINTER": "#3a3d3a", "AUTUMN": "#4a3b28", "SPRING": "#3a4a30", "SUMMER": "#2c3a28"}[kit.air.season]
    rock = kit.surface("far hills", wood, "#23281f", rough=0.95, bump=0.0, grime=0.0, size=300.0)
    x, y = np.meshgrid(np.linspace(-9500, 9500, 220), np.linspace(6000, 12000, 50))
    rise = np.clip((y - 6300) / 3200, 0, 1)
    points = np.stack([x, y, PLAIN + rise * (190 + 230 * old.billows(x / 2300, y / 2600, 5, 8))], axis=-1)
    pile = old.Pile(kit, 43)
    pile.grid(points, rock)
    pile.build()
