"""An old wood with a brook, and a path that leads past a wayside shrine into the haze."""
import math

import numpy as np

import sky
from kit import srgb
from places import oldworld as old


def path(y):
    return 0.35 + 0.9 * np.sin(0.17 * np.asarray(y) + 1.2)


def brook(y):
    return -3.5 + 1.0 * np.sin(0.19 * np.asarray(y) + 0.5)


def level(y):
    """The wood climbs away from the camera, and the brook comes down with it."""
    y = np.asarray(y)
    return 0.062 * np.clip(y, -6, 40) + 0.2 * np.clip(y - 40, 0, 200)


SHRINE = (1.75, 13.6)


def ground(x, y):
    wild = np.clip(np.abs(x - path(y)) / 1.6, 0.12, 1)
    rise = 0.07 * np.clip(np.abs(x - path(y)) - 1.5, 0, 40) ** 1.25 * np.where(x < brook(y), 1.25, 1.0)
    bed = 0.62 * np.exp(-((x - brook(y)) / 1.05) ** 4)
    mound = 0.5 * np.exp(-(((x - SHRINE[0]) / 1.7) ** 2 + ((y - SHRINE[1]) / 1.6) ** 2))
    return level(y) + rise + wild * (0.42 * old.billows(x * 0.16, y * 0.16, 3, 3) + 0.09 * old.billows(x * 0.9, y * 0.9, 3, 6)) + 0.018 * old.billows(x * 3.2, y * 3.2, 2, 9) - bed + mound - 0.07 * np.exp(-((x - path(y)) / 0.6) ** 2)


def bark_of(kit, name, one, two, moss):
    def furrowed(n, where, base, roughness, height):
        x, y, z = n.split(where)
        up = n.split(n.new("ShaderNodeNewGeometry", 1))[2]
        crack = n.noise(n.join(x * 9.0, y * 9.0, z * 1.5), 1.0, 9, 0.66, 0.5)
        base = n.mix(crack.smooth(0.52, 0.36), base, srgb("#120d09"))
        base = n.mix(n.noise(where, 3.0, 6, 0.6).smooth(0.6, 0.72) * 0.5, base, srgb("#7f8a72"))
        green = n.noise(where, 1.3, 9, 0.7)
        grown = (green + up * 0.35 + (z * -0.05 + 0.16).max(-0.12) - 0.02).smooth(0.68 - moss * 0.3, 0.8 - moss * 0.26)
        tuft = n.noise(where, 40.0, 4, 0.7)
        base = n.mix(grown, base, n.mix(tuft.smooth(0.3, 0.7), srgb("#161f0a"), srgb("#4a581e")))
        roughness = n.between(grown, roughness, 0.95)
        if kit.air.wet:
            base, roughness = n.mix(0.5, base, (0.003, 0.003, 0.003)), roughness * 0.72
        return base, roughness, height * 0.5 + crack * 1.8 + grown * tuft
    return kit.surface(name, one, two, rough=0.92, bump=0.9, size=0.3, grime=0.5, detail=furrowed, sheltered=not kit.air.snowy)


def fern(kit, seed):
    """A crown of fronds that arch outwards."""
    def make():
        pile = old.Pile(kit, seed)
        rng = pile.rng
        green = kit.surface("fern", *{"SPRING": ("#6d9a34", "#94b84a"), "SUMMER": ("#3f7026", "#6f9438"), "AUTUMN": ("#a8662a", "#c79a45"), "WINTER": ("#6b4a2a", "#8a6a42")}[kit.air.season], rough=0.55, grime=0.0, bump=0.1, see_through=0.45, sheltered=True, size=0.5)
        fronds = 6 if kit.air.season == "WINTER" else 13
        for index in range(fronds):
            turn = index * 2.39996 + rng.uniform(-0.3, 0.3)
            out = np.array((math.cos(turn), math.sin(turn), 0.0))
            aside = np.array((-out[1], out[0], 0.0))
            long, rise = rng.uniform(0.55, 0.95), rng.uniform(0.35, 1.15) * (0.4 if kit.air.season == "WINTER" else 1)
            t = np.linspace(0.12, 1, 26)
            line = out * (long * t)[:, None] + old.UP * (long * (rise * t - (0.35 + rise * 0.55) * t ** 2.3))[:, None] + aside * (rng.normal(0, 0.1) * t * t)[:, None]
            pile.tube(np.concatenate([[(0, 0, 0)], line[::4]]), np.linspace(0.006, 0.0015, 8), green, sides=4)
            way = old.unit(np.gradient(line, axis=0))
            side = old.unit(np.cross(way, old.UP))
            width = 0.3 * long * np.sin(np.clip(t * 0.93 + 0.07, 0, 1) * math.pi) ** 0.75 + 0.01
            for hand in (-1, 1):
                leaf = (side * hand + way * 0.35 - old.UP * 0.12 + rng.normal(0, 0.06, (26, 3))) * width[:, None]
                for part in range(5):
                    a = 0.12 + part * 0.18
                    small = (0.42 * (1.05 - a)) * width[:, None]
                    for lean in (-1, 1):
                        pile.slivers(line + leaf * a, (way * lean * 0.8 + side * hand * 0.75) * small * 0.75, 0.014, green, face=np.cross(side, way))
                pile.slivers(line, leaf, 0.012, green, face=np.cross(side, way))
        if kit.air.snowy:
            pile.bush((0, 0, 0.1), (0.28, 0.28, 0.07), 160, kit.snow(), 0.07)
        return pile.build()
    return kit.model(f"fern {seed}", make)


def shrub(kit, seed, tall=1.3):
    return kit.tree(f"shrub {seed}", tall, seed=seed, spread=0.95, bare=0.06, leaf=0.05, thick=0.012, density=0.7)


def shrine(kit, m):
    """A pillar with a niche in which candles burn, under a small stone roof."""
    def make():
        pile = old.Pile(kit, 41)
        pile.bend = old.crooked(0.05, 2)
        for wide, z, high in ((1.75, -0.35, 0.55), (1.3, 0.2, 0.24)):
            count = round(wide / 0.45)
            for row in range(count):
                for column in range(count):
                    pile.box(((column - (count - 1) / 2) * wide / count, (row - (count - 1) / 2) * wide / count, z + pile.rng.normal(0, 0.012)), (wide / count - 0.012, wide / count - 0.012, high), m.old_stone, bevel=0.035, rough=0.02)
        with pile.frame((0, 0, 0.44)):
            for row, high in enumerate((0.3, 0.27, 0.3)):
                z = sum((0.3, 0.27, 0.3)[:row])
                cut = pile.rng.uniform(-0.12, 0.12)
                for side in (-1, 1):
                    long = 0.42 - side * cut
                    pile.box((side * 0.42 - side * long / 2, 0, z), (long - 0.008, 0.8, high - 0.01), m.old_stone, bevel=0.03, rough=0.014)
        with pile.frame((0, 0, 1.31)):
            pile.box((0, 0, 0), (1.02, 0.98, 0.11), m.old_stone, bevel=0.03, rough=0.012)
            for side in (-1, 1):
                pile.box((side * 0.35, 0, 0.11), (0.2, 0.78, 0.52), m.old_stone, bevel=0.03, rough=0.01)
            pile.box((0, 0.32, 0.11), (0.6, 0.14, 0.8), m.old_stone, bevel=0.02)
            with pile.frame((0, -0.39, 0.0)):
                old.arch_stones(pile, 0, 0.35, 0.5, 0.52, m.old_stone, deep=0.62, thick=0.19, out=0.0)
            pile.box((0, 0, 0.94), (1.08, 1.0, 0.1), m.old_stone, bevel=0.03, rough=0.01)
            pitch = math.radians(44)
            for side in (-1, 1):
                down, normal = old.slope(side, pitch)
                for row in range(3):
                    for column in range(3):
                        spot = np.array(((column - 1) * 0.4 + (row % 2 - 0.5) * 0.06, 0, 1.6)) + down * (0.17 + row * 0.25) + normal * (0.05 - row * 0.012)
                        pile.many([spot], (0.2, 0.17, 0.035), m.old_stone, axes=((1.0, 0, 0), old.unit(down + normal * 0.1), np.cross((1.0, 0, 0), old.unit(down + normal * 0.1))), bevel=0.018, rough=0.012)
            for x in (-0.5, 0.0, 0.5):
                for step in range(5):
                    pile.box((x * 0.92, 0, 1.02 + step * 0.11), (0.12, 0.9 * (1 - step / 5.4), 0.12), m.old_stone, bevel=0.015)
            pile.beam((-0.62, 0, 1.63), (0.62, 0, 1.63), 0.13, m.old_stone, bevel=0.04, rough=0.012)
            for x, y, tall in ((-0.14, -0.12, 0.17), (0.02, -0.2, 0.1), (0.13, -0.08, 0.23), (-0.03, 0.02, 0.27), (0.17, -0.22, 0.07)):
                pile.lathe([(0.03, 0.11), (0.029, 0.11 + tall), (0.012, 0.11 + tall)], (x, y, 0), m.wax, sides=12)
                pile.lathe([(0.001, 0), (0.013, 0.02), (0.009, 0.045), (0.001, 0.075)], (x, y, 0.125 + tall), m.candle, sides=8)
        return pile.build()
    return kit.model("shrine", make)


def standing_stones(kit, m):
    """What is left of an older circle around the shrine."""
    stone = kit.model("menhir", lambda: kit.boulder((0.5, 0.32, 1.45), m.old_stone, seed=5, detail=5, rugged=0.42))
    other = kit.model("low menhir", lambda: kit.boulder((0.55, 0.3, 1.0), m.old_stone, seed=9, detail=5, rugged=0.5))
    for model, x, y, turn, size in ((stone, 4.4, 15.2, 0.4, 1.0), (other, -1.6, 17.2, 1.2, 1.0), (stone, 0.9, 19.0, 2.0, 1.1), (other, 4.1, 11.2, 0.2, 0.8)):
        kit.again(model, (x, y, float(ground(np.array(x), np.array(y))) + 0.35), turn, size)


def trees(kit, m, rng):
    dark = bark_of(kit, "old bark", "#574a3c", "#2f261e", 0.42)
    pale = bark_of(kit, "fir bark", "#5d4636", "#33251c", 0.22)
    elder = kit.tree("elder", 21, seed=3, bark=dark, bare=0.36, spread=0.85, thick=0.034, roots=1.0, leaf=0.17, density=0.8)
    beech = kit.tree("beech", 23, seed=8, bark=dark, bare=0.42, spread=0.7, thick=0.024, roots=0.8, leaf=0.17, density=0.8)
    fir = kit.tree("old fir", 25, seed=5, bark=pale, evergreen=True, bare=0.62, spread=0.62, thick=0.019, roots=0.7, leaf=0.16, density=0.7)
    young = kit.tree("young beech", 7, seed=12, bark=dark, bare=0.2, spread=0.9, leaf=0.09, density=0.5)
    place = lambda model, x, y, turn, size=1.0: kit.again(model, (x, y, float(ground(np.array(x), np.array(y))) - 0.12), turn, size)
    chosen = ((elder, -5.9, 7.6, 0.6, 1.05), (beech, 5.3, 8.6, 2.2, 1.1), (elder, 6.6, 16.8, 3.9, 0.95), (fir, -6.6, 15.4, 1.0, 1.0), (beech, -2.3, 24.0, 4.4, 0.95),
              (fir, 3.7, 23.5, 0.3, 1.0), (beech, -8.6, 21.5, 0.9, 1.0), (elder, 2.4, 33.0, 5.2, 1.0), (fir, 9.4, 12.5, 2.0, 1.0), (fir, -10.4, 9.6, 2.7, 1.05))
    for one in chosen:
        place(*one)
    taken = [np.array(one[1:3]) for one in chosen]
    kinds, sown = [beech, fir, elder, fir], [[], [], [], []]
    for x, y in zip(rng.uniform(-62, 62, 4000), 9 + 135 * rng.random(4000) ** 0.8):
        clear = 1.6 - 0.02 * max(y - 30, 0)
        if abs(x) > 8 + y * 0.72 or abs(x - path(y)) < clear or abs(x - brook(y)) < 1.7 or (abs(x - 0.6) < 3.2 and y < 22):
            continue
        if min(np.hypot(*(np.array((x, y)) - other)) for other in taken) < 3.3 + 0.012 * y:
            continue
        taken.append(np.array((x, y)))
        sown[int(rng.integers(4))].append((x, y, float(ground(np.array(x), np.array(y))) - 0.12))
        if len(taken) > 230:
            break
    for kind, spots in zip(kinds, sown):
        kit.sow(kind, spots, rng.uniform(0, math.tau, len(spots)), rng.uniform(0.75, 1.15, len(spots)))
    for x, y, turn, size in ((-7.6, 12.0, 1.0, 0.8), (7.6, 13.6, 3.0, 0.9), (4.9, 20.5, 0.2, 0.75), (-4.9, 20.0, 5.0, 0.7), (8.8, 7.6, 2.0, 0.7)):
        place(young, x, y, turn, size)


def undergrowth(kit, m, rng):
    off = lambda x, y, near=1.0: np.clip((np.abs(x - path(y)) - 0.55) / near, 0, 1) * (np.abs(x - brook(y)) > 0.95) * (np.hypot(x - SHRINE[0], y - SHRINE[1]) > 1.25)
    patchy = lambda x, y: off(x, y) * np.clip(old.billows(x * 0.32, y * 0.32, 3, 21) * 1.6 + 0.45, 0, 1)
    for index in range(3):
        spots = old.spots_in(rng, 330, (-15, 2.6, 15, 40), ground, patchy)
        kit.sow(fern(kit, 50 + index), spots, rng.uniform(0, math.tau, len(spots)), rng.uniform(0.6, 1.35, len(spots)))
    for index in range(2):
        spots = old.spots_in(rng, 38, (-18, 9, 18, 48), ground, lambda x, y: off(x, y, 3.0) * (np.abs(x) > 3))
        kit.sow(shrub(kit, 30 + index), spots, rng.uniform(0, math.tau, len(spots)), rng.uniform(0.6, 1.3, len(spots)))
    old.meadow(kit, rng, 5200, (-14, 1.5, 14, 34), ground, lambda x, y: off(x, y, 0.5) * np.clip(old.billows(x * 0.5, y * 0.5, 3, 33) * 1.4 + 0.42, 0, 1), tall=0.2)
    brown = kit.surface("old leaves", *{"AUTUMN": ("#b8561c", "#d29a32")}.get(kit.air.season, ("#7a5230", "#4a3320")), rough=0.6, grime=0.0, bump=0.1, see_through=0.3, sheltered=not kit.air.snowy, size=0.3)
    share = {"AUTUMN": 1.0, "WINTER": 0.35, "SPRING": 0.4, "SUMMER": 0.3}[kit.air.season]
    old.fallen(kit, rng, old.spots_in(rng, int(70000 * share), (-13, 0.5, 13, 32), ground, lambda x, y: (np.abs(x - brook(y)) > 0.62) * (0.55 + 0.45 * np.clip(np.abs(x - path(y)), 0, 1))), brown, 0.075)
    if kit.air.season == "SPRING":
        bells = old.Pile(kit, 61)
        blue = kit.surface("bluebells", "#5a5fd0", "#8f86e6", rough=0.6, grime=0.0, bump=0.0, see_through=0.4, sheltered=True)
        for x, y, z in old.spots_in(rng, 40, (-0.09, -0.09, 0.09, 0.09), lambda x, y: np.full(len(x), 0.17)):
            bells.slivers(np.tile((x, y, z + rng.uniform(-0.05, 0.05)), (3, 1)), rng.normal(0, 0.012, (3, 3)) - (0, 0, 0.026), 0.017, blue)
        model = kit.model("bluebells", bells.build)
        spots = old.spots_in(rng, 5200, (-13, 2, 13, 34), ground, lambda x, y: off(x, y, 1.2) * np.clip(old.billows(x * 0.24, y * 0.24, 3, 77) * 2.4 + 0.25, 0, 1))
        kit.sow(model, spots, rng.uniform(0, math.tau, len(spots)), rng.uniform(0.7, 1.4, len(spots)))
    twigs = old.Pile(kit, 63)
    for spot in old.spots_in(rng, 160, (-9, 1.5, 9, 24), ground):
        turn, long = rng.uniform(0, math.tau), rng.uniform(0.2, 0.9)
        t = np.linspace(0, 1, 6)
        line = spot + np.column_stack([np.cos(turn) * t * long, np.sin(turn) * t * long, 0.02 + 0 * t]) + rng.normal(0, 0.02, (6, 3))
        twigs.tube(line, np.linspace(0.014, 0.004, 6) * (0.6 + long), m.timber, sides=5)
    twigs.build()


def stones_and_water(kit, m, rng):
    rocks = old.crag(kit, "forest rock", m.rock, 6)
    ys = np.arange(0.6, 34, 0.34)
    banks = np.concatenate([np.column_stack([brook(ys) + side * rng.uniform(0.62, 1.15, len(ys)), ys + rng.uniform(-0.15, 0.15, len(ys))]) for side in (-1, 1)])
    bed = np.column_stack([brook(ys) + rng.uniform(-0.6, 0.6, len(ys)), ys])
    for spots, low, high, sink in ((banks, 0.09, 0.34, 0.2), (bed, 0.08, 0.24, -0.35)):
        spots = np.column_stack([spots, ground(spots[:, 0], spots[:, 1])])
        old.strewn(kit, rng, rocks, spots, low + (high - low) * rng.random(len(spots)) ** 2, sink=sink)
    loose = old.spots_in(rng, 60, (-13, 5, 13, 40), ground, lambda x, y: (np.abs(x - path(y)) > 1.6) * (np.hypot(x - SHRINE[0], y - SHRINE[1]) > 1.8))
    old.strewn(kit, rng, rocks, loose, 0.2 + 0.75 * rng.random(len(loose)) ** 2.2, sink=0.25)
    ys, across = np.arange(-1, 60, 0.12), np.linspace(-1.5, 1.5, 24)
    y, x = np.meshgrid(ys, across, indexing="ij")
    x = x + brook(y)
    frozen = kit.air.snowy
    water = (kit.surface("frozen brook", "#8fa9b8", "#c9d8e0", rough=0.12, bump=0.25, grime=0.0, size=0.7) if frozen
             else kit.surface("brook", "#10170f", "#0a0f0b", rough=0.03, bump=0.35, grime=0.0, size=0.12, sheltered=True))
    points = np.stack([x, y, level(y) - 0.3 + 0.012 * old.billows(x * 2.5, y * 1.6, 3, 4) * (not frozen)], axis=-1)
    pile = old.Pile(kit, 71)
    pile.grid(points, water)
    pile.build()


def fallen_log(kit, m, rng):
    pile = old.Pile(kit, 81)
    t = np.linspace(0, 1, 130)
    line = np.column_stack([-5.6 + 5.0 * t, 9.6 + 1.5 * t, 0 * t])
    line[:, 2] = np.maximum(np.interp(t, (0, 1), (float(ground(line[0, 0], line[0, 1])) + 0.36, float(ground(line[-1, 0], line[-1, 1])) + 0.16)), 0)
    sides = 72
    a = np.arange(sides) * math.tau / sides
    way = old.unit(line[-1] - line[0])
    side = old.unit(np.cross(way, old.UP))
    up = np.cross(side, way)
    radius = 0.3 - 0.1 * t[:, None] + 0.035 * old.billows(np.cos(a)[None] * 2.4 + t[:, None] * 9, np.sin(a)[None] * 2.4 + t[:, None], 5, 3)
    bark = kit.surfaces["old bark"]
    pile.grid(line[:, None] + (side * np.cos(a)[:, None] + up * np.sin(a)[:, None])[None] * radius[..., None], bark, closed=True)
    for end, turn in ((0, 1), (-1, -1)):
        rings = line[end] + (side * np.cos(a)[:, None] + up * np.sin(a)[:, None])[None] * (radius[end][None] * np.array((1.0, 0.75, 0.5, 0.02))[:, None])[..., None]
        pile.grid(rings[:, ::turn], m.plank, closed=True)
    for spot, reach, lean in ((30, 0.8, 0.8), (65, 0.55, -0.5), (95, 0.9, 0.4)):
        pile.tube(line[spot] + np.linspace(0, 1, 6)[:, None] * (up + side * lean + way * 0.3) * reach, np.linspace(0.07, 0.02, 6), bark)
    cap = kit.surface("mushroom", "#c98a4a", "#e0b880", rough=0.5, grime=0.0, bump=0.1, see_through=0.2, sheltered=True)
    if kit.air.season in ("AUTUMN", "SUMMER"):
        for spot in rng.integers(40, 120, 26):
            foot = line[spot] - side * 0.2 * (1 if (side @ (0, -1, 0)) < 0 else -1) + up * rng.uniform(0.0, 0.2) + way * rng.uniform(-0.1, 0.1)
            size = rng.uniform(0.5, 1.3)
            pile.lathe([(0.008 * size, 0), (0.007 * size, 0.05 * size), (0.045 * size, 0.05 * size), (0.034 * size, 0.068 * size), (0.001, 0.078 * size)], foot, cap, sides=10)
    pile.build()


def build(kit):
    air = kit.air
    rng = np.random.default_rng(5)
    sky.hang(kit, sun={"MORNING": 16, "DAY": 24, "EVENING": -14, "NIGHT": 28}[air.time], clouds=0.3)
    old.moonlight(kit, -40, 0.35)
    m = old.surfaces(kit)
    m.old_stone = kit.surface("shrine stone", "#736f61", "#3a382f", pattern="stones", size=0.6, rough=0.92, bump=0.8, detail=old.mossy(0.5))
    m.rock = kit.surface("mossy rock", "#55524a", "#2a2925", pattern="rock", size=0.9, rough=0.88, bump=0.7, detail=old.mossy(0.45))
    m.wax = kit.surface("wax", "#e8dcc0", "#cdbb94", rough=0.5, grime=0.1, soft=0.4, sheltered=True)
    m.candle = kit.light("shrine candle", "#ffb050", 16 if air.time == "NIGHT" else 40)

    def trodden_earth(n, where, base, roughness, height):
        x, y, _ = n.split(where)
        off = (x - (y * 0.17 + 1.2).sin() * 0.9 - 0.35).abs() + (n.noise(where, 1.6, 6, 0.6) - 0.5) * 0.9
        worn = off.smooth(0.95, 0.4)
        green = n.noise(where, 0.8, 9, 0.68).smooth(0.42, 0.6) * (1.0 - worn)
        base = n.mix(green * {"SPRING": 0.9, "SUMMER": 0.85, "AUTUMN": 0.6, "WINTER": 0.4}[air.season], base, n.mix(n.noise(where, 30.0, 4, 0.7).smooth(0.3, 0.7), srgb("#25300f"), srgb("#5f6f28")))
        return n.mix(worn * 0.7, base, n.mix(n.noise(where, 9.0, 7, 0.7), srgb("#3a2b1e"), srgb("#7a6248"))), roughness, height

    floor = kit.surface("forest floor", "#4a3826", "#2a1f15", pattern="earth", rough=0.95, bump=1.0, ground=True, detail=trodden_earth)
    xs = np.unique(np.concatenate([np.arange(-11, 11.1, 0.09), -np.geomspace(11, 95, 50), np.geomspace(11, 95, 50)]))
    ys = np.unique(np.concatenate([np.arange(-1.5, 24, 0.09), np.geomspace(24, 150, 110)]))
    old.terrain(kit, xs, ys, ground, floor)
    trees(kit, m, rng)
    undergrowth(kit, m, rng)
    stones_and_water(kit, m, rng)
    fallen_log(kit, m, rng)
    standing_stones(kit, m)
    foot = np.array((*SHRINE, float(ground(np.array(SHRINE[0]), np.array(SHRINE[1]))) - 0.1))
    kit.again(shrine(kit, m), tuple(foot), 0.16)
    kit.lamp(tuple(foot + (-0.02, -0.3, 1.82)), "#ff9a40", 13 if air.time == "NIGHT" else 26, size=0.07, kind="fire", always=True)
    post = old.Pile(kit, 91)
    x, y = -0.95, 9.4
    z = float(ground(np.array(x), np.array(y)))
    post.beam((x, y, z - 0.2), (x - 0.06, y, z + 2.35), 0.12, m.timber, rough=0.014)
    post.beam((x + 0.02, y, z + 1.75), (x + 0.42, y, z + 2.18), 0.07, m.timber)
    post.beam((x - 0.2, y, z + 2.2), (x + 0.62, y, z + 2.24), 0.09, m.timber, rough=0.01)
    post.build()
    old.hang_lantern(kit, m, (x + 0.5, y, z + 2.17), 28 if air.time in ("EVENING", "NIGHT") else 14)
    kit.fog({"CLEAR": 0.0065, "RAIN": 0.011, "SNOW": 0.011, "FOG": 0.021}[air.weather] * (1.5 if air.time == "MORNING" and air.weather == "CLEAR" else 1.0), size=(260, 200, 70), at=(0, 80, -4), forward=0.55)
    kit.camera((0.55, -0.6, 1.75), (0.75, 20, 4.6), lens=25)
    return {"glow": 0.6, "contrast": "AgX - High Contrast", "colour": 1.14, "key": {"DAY": 0.62, "MORNING": 0.72, "EVENING": 0.88}.get(air.time, 1.05)}
