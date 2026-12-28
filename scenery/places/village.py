"""A cobbled lane between timbered houses, a well where it widens, and a church tower at its end."""
import math

import numpy as np

import sky
from places import oldworld as old


def middle_of(y):
    """Where the lane runs."""
    return 0.55 * np.sin(np.asarray(y) * 0.075 + 0.3) + 0.012 * np.asarray(y)


def half_width(y):
    return 2.5 + 3.2 * np.exp(-((np.asarray(y) - 21.5) / 6.0) ** 2) + 0.18 * old.noise(np.asarray(y) * 0.45, 4.0)


def ground(x, y):
    away = np.abs(x - middle_of(y)) - half_width(y)
    hills = np.clip((np.hypot(x * 1.1, y - 14) - 42) / 60, 0, 1) ** 1.4 * (15 + 9 * old.noise(x * 0.016, y * 0.016, 8))
    return 0.022 * np.clip(y, -10, 60) + 0.05 * old.billows(x * 0.5, y * 0.5, 3, 2) + 0.12 * np.clip(away, 0, 1) - 0.05 * np.clip(-away, 0, 1.5) * np.cos(np.clip(away, -1.5, 0) * 2.1) + hills


def church(kit, m):
    """A square tower of stone with a steep shingled spire."""
    def make():
        pile = old.Pile(kit, 31)
        pile.bend = old.crooked(0.06, 4)
        wide, tall = 5.2, 14.5
        thick = 0.42
        pile.box((0, 0, 0), (wide - 1.0, wide - 1.0, tall), m.mortar)
        belfry = [old.arched(x, 10.9, 1.15, 2.5) for x in (-1.0, 1.0)]
        narrow = old.arched(0, 6.3, 0.75, 2.0)
        gate = old.arched(0, -0.1, 1.9, 3.1)
        for turn in (0, math.pi / 2, math.pi, -math.pi / 2):
            holes = [*belfry, narrow, *([gate] if turn == 0 else [])]
            with pile.frame((math.sin(turn) * wide / 2, -math.cos(turn) * wide / 2, 0), turn):
                old.wall_of_stone(pile, wide, tall, m.stone, stone=(0.5, 0.29), deep=thick, hole=lambda x, z, holes=holes: np.any([hole(x, z) for hole in holes], axis=0))
                for x in (-1.0, 1.0):
                    old.arch_stones(pile, x, 10.9, 1.15, 2.5, m.stone)
                    pile.box((x, 0.48, 10.8), (1.3, 0.03, 2.7), m.room)
                    for z in np.arange(11.0, 13.2, 0.27):
                        pile.beam((x - 0.58, 0.2, z), (x + 0.58, 0.2, z), (0.26, 0.035), m.timber, up=(0, 0.6, 1))
                old.arch_stones(pile, 0, 6.3, 0.75, 2.0, m.stone)
                pile.box((0, 0.48, 6.2), (0.9, 0.03, 2.2), m.room)
                for z in np.arange(6.5, 8.3, 0.3):
                    pile.box((0, 0.34, z), (0.75, 0.02, 0.02), m.iron)
                pile.box((0, 0.34, 6.3), (0.03, 0.02, 2.0), m.iron)
                if turn == 0:
                    old.arch_stones(pile, 0, -0.1, 1.9, 3.1, m.stone, thick=0.34, out=0.12)
                    for board in range(8):
                        pile.box((-0.84 + board * 0.24, 0.34, 0), (0.232, 0.06, 3.0), m.paint[1], rough=0.003)
                    for z in (0.6, 1.9):
                        pile.box((0, 0.3, z), (1.7, 0.02, 0.08), m.iron)
                for z in (5.3, 10.2, tall - 0.25):
                    pile.many([(x, 0.06, z + 0.13) for x in np.arange(-wide / 2 + 0.2, wide / 2, 0.52)], (0.27, 0.22, 0.12), m.stone, bevel=0.04, rough=0.01)
                for side in (-1, 1):
                    for z in np.arange(0, 10.0, 0.4):
                        out = 0.75 if z < 4.6 else 0.45
                        pile.box((side * (wide / 2 - 0.42), 0.1 - out / 2, z), (0.8 + 0.05 * (round(z / 0.4) % 2), out + 0.2, 0.39), m.stone, bevel=0.03, rough=0.014)
        pitch = math.radians(72)
        half = wide / 2 + 0.35
        reach = half / math.cos(pitch)
        for turn in range(4):
            with pile.frame((0, 0, tall), turn * math.pi / 2):
                old.shingled(pile, 0.01, reach, pitch, half * math.tan(pitch), m.slate, size=(0.26, 0.42), show=0.26, sides=(-1,), narrow=lambda t: 2 * half * t / reach + 0.05)
                pile.beam((-half, -half, 0.02), (half, -half, 0.02), 0.2, m.timber)
        top = tall + half * math.tan(pitch)
        pile.lathe([(half * 1.36, tall - top), (0.02, -0.2)], (0, 0, top), m.timber, sides=4, turn=math.pi / 4, smooth=False)
        pile.tube([(0, 0, top - 0.3), (0, 0, top + 1.5)], 0.035, m.iron)
        pile.lathe([(0.001, -0.13), (0.1, -0.08), (0.13, 0), (0.1, 0.08), (0.001, 0.13)], (0, 0, top + 0.25), m.gold)
        pile.beam((-0.55, 0.1, top + 1.1), (0.5, -0.1, top + 1.1), (0.02, 0.05), m.gold)
        pile.beam((0.3, -0.06, top + 1.12), (0.52, -0.1, top + 1.38), (0.02, 0.16), m.gold)
        return pile.build()
    return kit.model("church", make)


def houses(kit, m):
    left, right = math.pi / 2, -math.pi / 2
    inn = old.house(kit, m, "inn", width=7.4, depth=7.5, storeys=(2.7, 2.5), fronts=("sdw", "wxw"), sides=("w/w", "\\ww"), plaster=m.cream, paint=m.paint[0], seed=3, flowers=0)
    cottage = old.house(kit, m, "cottage", width=8.4, depth=5.6, storeys=(2.5, 2.1), fronts=("wd/w", "/ww\\"), sides=("w/", "/w"), plaster=m.white, kind="thatch", facing="eaves", jetty=0.25, paint=m.paint[1], seed=5, flowers=2, pitch=50, chimney=(0.3, 0.5))
    tall = old.house(kit, m, "tall house", width=6.2, depth=8, storeys=(2.6, 2.4, 2.2), fronts=("wdw", "w.w", "xwx"), sides=("w/w", "\\w/", "w.w"), plaster=m.ochre, kind="tile", paint=m.paint[2], seed=8, flowers=3, pitch=56)
    smith = old.house(kit, m, "low house", width=7.0, depth=6.5, storeys=(2.6, 2.2), fronts=("w/d", "\\w/"), sides=("ww", "w/"), plaster=m.rose, kind="tile", paint=m.paint[3], seed=11, flowers=1, pitch=50, jetty=0.35)
    plots = ((tall, -3.9, 5.6, left, 16), (inn, -4.2, 13.6, left, 26), (smith, -7.6, 22.4, left + 0.12, 18), (cottage, -5.6, 32.4, left - 0.5, 16),
             (inn, 4.3, 8.2, right, 26), (cottage, 5.0, 17.2, right - 0.06, 18), (tall, 8.3, 27.6, right + 0.35, 18), (smith, 6.6, 36.0, right + 0.6, 14))
    for model, x, y, turn, spill in plots:
        old.put(kit, model, (x, y, float(ground(np.array(x), np.array(y))) - 0.05), turn, spill=spill * (0.1 if kit.air.time == "MORNING" else 0.3), marks=1 if y < 16 else 0)
    for x, y, turn, model in ((-15, 40, 1.0, smith), (17, 44, -1.2, inn), (-20, 52, 0.4, cottage), (23, 58, -0.5, tall), (-10, 60, 0.2, inn), (13, 64, -0.2, cottage)):
        old.put(kit, model, (x, y, float(ground(np.array(x), np.array(y))) - 0.3), turn, spill=0)


def belongings(kit, m):
    at = lambda x, y, z=0.0: (x, y, float(ground(np.array(x), np.array(y))) + z)
    pile = old.Pile(kit, 20)
    signs = [old.shop_sign(pile, m, at(3.7, 10.7, 3.25), (-1, 0, 0), "cup", m.paint[1]), old.shop_sign(pile, m, at(-3.45, 8.3, 3.05), (1, 0, 0), "ring", m.paint[2])]
    for x, y, z, way in ((3.98, 6.6, 2.55, (-1, 0, 0)), (-3.82, 11.4, 2.5, (1, 0, 0)), (-6.9, 20.0, 2.5, (1, 0.1, 0)), (4.7, 19.7, 2.4, (-1, 0, 0)), (7.4, 25.2, 2.5, (-1, 0.3, 0))):
        old.hang_lantern(kit, m, old.bracket(pile, m, at(x, y, z), way), 8 if kit.air.time == "MORNING" else 20)
    for x, y in ((-3.1, 27.5), (3.6, 31.0)):
        foot = at(x, y)
        pile.beam(foot, (x, y, foot[2] + 3.1), 0.14, m.timber, rough=0.01)
        old.hang_lantern(kit, m, old.bracket(pile, m, (x, y, foot[2] + 3.0), (-math.copysign(1, x), -0.4, 0), 0.75), 26)
    old.fence(pile, m, [(-4.6, 18.6), (-6.2, 18.4)], ground=ground)
    old.fence(pile, m, [(-6.4, 26.4), (-4.9, 27.6), (-4.6, 29.2)], ground=ground)
    old.fence(pile, m, [(4.6, 32.6), (5.4, 30.8), (7.2, 30.6)], ground=ground)
    for one in pile.build():
        kit.again(one, (0, 0, 0))
        one.hide_render = True
    kit.again(old.well(kit, m), at(-1.7, 20.6), 0.35)
    kit.again(old.cart(kit, m), at(3.5, 23.4), 2.3)
    for x, y, turn in ((-3.35, 9.75, 0.3), (-3.3, 10.45, 1.0), (3.65, 12.3, 2.0), (3.55, 5.0, 0.6), (-5.6, 24.9, 0.4), (-6.2, 25.3, 1.4)):
        kit.again(old.barrel(kit, m), at(x, y), turn)
    kit.again(old.firewood(kit, m), at(4.45, 14.7), math.pi / 2)
    kit.again(old.firewood(kit, m), at(-7.0, 25.2), math.pi / 2 + 0.12)
    if kit.air.season == "AUTUMN":
        for x, y, size in ((3.5, 11.6, 1.1), (3.2, 11.3, 0.8), (3.45, 11.1, 0.95), (-3.2, 7.6, 1.2), (-3.0, 7.2, 0.8), (-2.9, 21.7, 1.2), (-2.5, 22.1, 0.9), (-0.55, 19.9, 0.8)):
            kit.again(old.pumpkin(kit), at(x, y), x * 7, size)


def nature(kit, m, rng):
    at = lambda x, y: (x, y, float(ground(np.array(x), np.array(y))) - 0.05)
    plum = kit.tree("plum", 7.5, seed=4, blossom=True, spread=0.95, leaf=0.1)
    lime = kit.tree("lime", 10.5, seed=9, spread=0.8, leaf=0.12)
    fir = kit.tree("fir", 13, seed=2, evergreen=True, spread=0.7)
    kit.again(plum, at(5.9, 23.6), 0.4)
    kit.again(plum, at(-4.6, 29.4), 2.0, 0.85)
    kit.again(lime, at(-10.5, 30.0), 1.0, 1.05)
    kit.again(plum, at(8.8, 33.0), 4.1, 0.9)
    kit.again(lime, at(10.6, 40.0), 3.0)
    around = old.spots_in(rng, 420, (-85, 38, 85, 125), ground, lambda x, y: (np.abs(x - 1) > 6 + (y < 55) * 6) * np.where(y > 62, 1.0, 0.35))
    for kind, share in ((lime, 0), (fir, 1), (plum, 2)):
        mine = around[np.arange(len(around)) % 3 == share]
        kit.sow(kind, mine - (0, 0, 0.1), rng.uniform(0, math.tau, len(mine)), rng.uniform(0.7, 1.15, len(mine)))
    verge = lambda x, y: np.clip((np.abs(x - middle_of(y)) - half_width(y) + 0.25) * 1.6, 0.0, 1.0)
    old.meadow(kit, rng, 9000, (-11, 1, 11, 42), ground, verge, tall=0.2)
    under = lambda x, y: np.exp(-(((x - 5.4) / 3.4) ** 2 + ((y - 22.6) / 3.8) ** 2)) + 0.55 * np.exp(-(((x + 4) / 3) ** 2 + ((y - 28) / 3) ** 2))
    if kit.air.season == "AUTUMN":
        drift = lambda x, y: 0.16 + under(x, y) + 0.8 * np.exp(-((np.abs(x - middle_of(y)) - half_width(y)) / 0.4) ** 2) * (old.noise(x, y * 0.6, 5) > -0.1)
        old.fallen(kit, rng, old.spots_in(rng, 26000, (-7, 1, 9, 36), ground, drift), kit.leaves_surface(), 0.085)
    elif kit.air.season == "SPRING":
        old.fallen(kit, rng, old.spots_in(rng, 16000, (-7, 6, 9, 36), ground, under), kit.leaves_surface("blossom", ("#f3c3d0", "#fdf0f2")), 0.04)


def lane(kit, m, rng):
    grass = kit.surface("village green", *{"SPRING": ("#5f7a2e", "#6b5a38"), "SUMMER": ("#5a6d2c", "#6d5c38"), "AUTUMN": ("#75682f", "#5d4a30"), "WINTER": ("#6e6242", "#574a34")}[kit.air.season], pattern="grass", rough=0.95, bump=0.9, ground=True)
    paving = kit.surface("lane", "#5c5244", "#3a332a", pattern="cobble", size=0.95, rough=0.85, bump=1.0, ground=True, trodden=lambda n, where: tracks(n, where))
    fine = lambda low, high, near, step, far: np.unique(np.concatenate([np.arange(-near, near + step, step), -np.geomspace(near, -low, far), np.geomspace(near, high, far)]))
    old.terrain(kit, fine(-130, 130, 12, 0.16, 40), np.unique(np.concatenate([np.arange(-4, 42, 0.16), np.geomspace(42, 190, 50)])), lambda x, y: ground(x, y) - 0.06 * (np.abs(x - middle_of(y)) < half_width(y) - 0.25), grass)
    ys = np.arange(-4, 42, 0.14)
    share = np.linspace(-1, 1, 70)
    y, s = np.meshgrid(ys, share, indexing="ij")
    x = middle_of(y) + s * half_width(y)
    r, c = np.mgrid[0:len(ys) - 1, 0:len(share) - 1]
    wide = len(share)
    kit.shape("lane", np.stack([x, y, ground(x, y) - 0.05 * np.abs(s) ** 12], axis=-1).reshape(-1, 3), np.stack([r * wide + c, r * wide + c + 1, (r + 1) * wide + c + 1, (r + 1) * wide + c], axis=-1).reshape(-1, 4), paving, smooth=True)
    cobbles = old.pebbles(kit, "cobble", kit.surface("cobblestones", "#7d7568", "#403a33", pattern="stones", rough=0.62, bump=0.35, trodden=lambda n, where: tracks(n, where)), 6, flat=0.62, rugged=0.16)
    rows = np.arange(-1.0, 27, 0.145)
    spots = []
    for index, row in enumerate(rows):
        half = float(half_width(row)) - 0.08
        xs = np.arange(-half, half, 0.165) + (index % 2) * 0.08
        spots.append(np.column_stack([xs + float(middle_of(row)), np.full(len(xs), row)]))
    spots = np.concatenate(spots) + rng.normal(0, 0.014, (sum(map(len, spots)), 2))
    spots = np.column_stack([spots, ground(spots[:, 0], spots[:, 1])])
    old.strewn(kit, rng, cobbles, spots, rng.uniform(0.078, 0.1, len(spots)), sink=0.3)
    if kit.air.wet:
        water = kit.surface("puddle", "#14120f", "#0d0c0a", rough=0.02, bump=0.12, grime=0.0, size=0.2, sheltered=True)
        level = 0.022 * y + 0.022 + 0.09 * old.noise(x * 0.3 + 3, y * 0.22, 17)
        pile = old.Pile(kit, 3)
        pile.grid(np.stack([x, y, level], axis=-1), water)
        pile.build()


def tracks(n, where):
    x, y, _ = n.split(where)
    off = x - (y * 0.075 + 0.3).sin() * 0.55 - y * 0.012 + (n.noise(where, 0.6, 4) - 0.5) * 1.6
    return off.abs().smooth(1.0, 0.35) * n.noise(where, 1.8, 5).smooth(0.32, 0.55) * 0.9


def build(kit):
    rng = np.random.default_rng(12)
    drowned = kit.air.time in ("EVENING", "NIGHT") and kit.air.weather == "FOG"
    sky.hang(kit, sun=-52 if kit.air.time == "MORNING" else 38 if kit.air.time == "EVENING" else 128, glow=(0.05, 0.075, 0.12) if drowned else (0.006, 0.004, 0.003))
    old.moonlight(kit, 128, 0.3)
    m = old.surfaces(kit)
    lane(kit, m, rng)
    houses(kit, m)
    kit.again(church(kit, m), (2.3, 47.0, float(ground(np.array(2.3), np.array(47.0))) - 0.2), 0.08)
    if kit.air.lamps:
        for z in (7.3, 12.0):
            kit.mark("window", (2.3, 44.4, z + 0.8), 0.6)
        kit.panel((2.3, 44.2, 13.0), (2.3, 38, 12), 2.4, 1.6, "#ffb068", 60, always=False)
    belongings(kit, m)
    nature(kit, m, rng)
    kit.weather(thick=0.4 if drowned else 0.8)
    kit.camera((0.15, -1.6, 1.85), (0.75, 20, 4.9), lens=25)
    return {"key": {"MORNING": 1.05, "DAY": 0.72, "NIGHT": 1.25}.get(kit.air.time, 1.0), "glow": 0.4, "contrast": "AgX - High Contrast", "colour": 1.0 if drowned else 1.16}
