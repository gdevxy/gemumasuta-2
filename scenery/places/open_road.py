"""A road through wide country, with an old filling station beside it."""
import math
import random

import numpy as np
from mathutils import Vector, noise as perlin

import sky
from places.facades import materials
from places.freight import barrel, weathered
from places.modern import SHINE, Assembly, arch, car, lamp, model, rooms, shining, sign, slab, spill, wheel

HALF = 3.7
STATION = (15.5, 40.0)


def bend(y):
    """How far the middle of the road is to the right."""
    return 0.0 if y < 45 else -((y - 45) ** 2) * 0.0011 + max(0.0, y - 170) ** 2 * 0.0021


def rise(y):
    """How high the road is."""
    return 1.5 * math.sin((y - 5) * 0.022) * min(1.0, max(0.0, (y - 5) / 60)) + max(0.0, y - 120) * 0.018


def land_height(x, y):
    away = abs(x - bend(y)) if y < 420 else 300.0
    base = rise(min(y, 420))
    if away < HALF + 0.7:
        return base - 0.25
    wild = perlin.fractal((x * 0.02, y * 0.02, 1.5), 1.0, 2.0, 5) * 1.9 + perlin.fractal((x * 0.0055, y * 0.0055, 7.0), 1.0, 2.0, 4) * min(22.0, away * 0.13)
    lifted = max(0.0, away - 45) * 0.055 * (0.6 + 0.8 * perlin.noise((x * 0.004, y * 0.004, 3)))
    blend = min(1.0, (away - HALF - 0.9) / 14)
    ditch = -0.5 * math.exp(-((away - HALF - 2.9) ** 2) / 1.1)
    high = base - 0.1 + ditch + (wild + lifted) * blend * blend
    if y < 75 and x > 0:
        flat = min(1.0, max(0.0, 1.6 - max(abs(x - STATION[0]) / 11.5, abs(y - STATION[1] - 1) / 13.0)) / 0.45)
        high = high * (1 - flat) + (rise(STATION[1]) - 0.06) * flat
    return high


def build(kit):
    air = kit.air
    sky.hang(kit, sun={"MORNING": 16, "DAY": 138, "EVENING": -13, "NIGHT": -22}[air.time], glow=(0.006, 0.006, 0.01), clouds=0.55)
    _country(kit)
    _road(kit)
    _poles(kit)
    _station(kit)
    _vehicles(kit)
    _plants(kit)
    kit.weather(thick={"FOG": 0.5, "CLEAR": 0.35}.get(air.weather, 0.5), size=(3000, 3400, 70 if air.weather == "FOG" else 300))
    kit.camera((0.75, -3.0, 1.7), (2.4, 30, 4.3), lens=26).data.clip_end = 30000
    return {"glow": 0.5, "key": {"DAY": 1.05 if air.snowy else 0.85, "NIGHT": 1.5 if air.overcast else 1.05, "EVENING": 1.15, "MORNING": 1.35 if air.overcast else 1.0}.get(air.time, 1.0)}


def _meadow(n, where, base, roughness, height):
    x, y, _ = n.split(where)
    fields = n.noise(where, 0.02, 4)
    bare = n.noise(where, 0.35, 8, 0.65).smooth(0.56, 0.7)
    base = n.mix(fields.smooth(0.35, 0.65) * 0.5, base, tuple(v for v in (0.16, 0.13, 0.06)))
    return n.mix(bare * 0.6, base, (0.09, 0.07, 0.05)), roughness, height


def _country(kit):
    first, second = {"SPRING": ("#4a6a24", "#5f7a30"), "SUMMER": ("#34491a", "#565a28"), "AUTUMN": ("#6b5526", "#4c4320"), "WINTER": ("#625840", "#463e2d")}[kit.air.season]
    meadow = kit.surface("meadow", first, second, pattern="earth", size=1.2, rough=0.95, grime=0.2, ground=kit.air.snowy, detail=_meadow)
    _ground(kit, meadow, np.concatenate([np.arange(-70, -12, 1.5), np.arange(-12, 32, 0.4), np.arange(32, 91, 1.5)]), np.concatenate([np.arange(-8, 60, 0.45), np.arange(60, 260, 2.0)]), land_height)
    _ground(kit, meadow, np.arange(-900, 901, 14.0), np.arange(-8, 1300, 12.0), lambda x, y: land_height(x, y) - (0.9 if -68 < x < 88 and y < 255 else 0.0) + max(0.0, y - 300) * 0.03)
    rock = kit.surface("far mountains", "#5a625e", "#6d716c", rough=0.95, grime=0.0, bump=0.0, sheltered=True, detail=_slopes(kit.air))
    def mountain(x, y):
        ridge = 1 - abs(perlin.fractal((x * 0.00042, y * 0.00042, 21.0), 0.95, 2.1, 7)) * 1.5
        valley = 0.45 + 0.55 * min(1.0, abs(x + 300) / 2600)
        return 1500 * max(0.0, ridge) * valley * math.sin(math.pi * min(1.0, max(0.0, (y - 3600) / 4600))) ** 0.8 - 20
    _ground(kit, rock, np.arange(-8500, 8501, 55.0), np.arange(3600, 8200, 75.0), mountain)
    plain = kit.surface("plain", first, second, rough=0.95, grime=0.0, bump=0.0)
    kit.shape("plain", [(-9000, 1100, -4), (9000, 1100, -4), (9000, 5000, 60), (-9000, 5000, 60)], [(0, 1, 2, 3)], plain)


def _slopes(air):
    line = {"WINTER": 60.0, "SPRING": 620.0, "SUMMER": 1050.0, "AUTUMN": 800.0}[air.season]
    wood = {"WINTER": (0.06, 0.075, 0.07), "SPRING": (0.05, 0.09, 0.045), "SUMMER": (0.03, 0.07, 0.03), "AUTUMN": (0.13, 0.075, 0.03)}[air.season]

    def detail(n, where, base, roughness, height):
        _, _, z = n.split(where)
        level = z + (n.noise(where, 0.003, 12, 0.7) - 0.5) * 500.0
        base = n.mix(level.smooth(780.0, 260.0), base, wood)
        return n.mix(level.smooth(line, line + 130.0), base, (0.8, 0.84, 0.92)), roughness, height
    return detail


def _ground(kit, surface, xs, ys, height):
    columns, rows = len(xs), len(ys)
    spots = [(x, y, height(x, y)) for y in ys for x in xs]
    faces = [(r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c) for r in range(rows - 1) for c in range(columns - 1)]
    return kit.shape("ground", spots, faces, surface, smooth=True)


def _painted(n, where, base, roughness, height):
    u, v, _ = n.split(n.new("ShaderNodeUVMap", 0))
    worn = n.noise(where, 3.2, 9, 0.72).smooth(0.4, 0.55)
    wander = n.noise(where, 0.9, 6, 0.6) - 0.5
    grit = n.noise(where, 70.0, 3, 0.7)
    base = n.mix((grit - 0.35).max(0.0) * 1.1, base, (0.2, 0.195, 0.185))
    base = n.mix(n.noise(where, 0.22, 4).smooth(0.45, 0.6) * 0.35, base, (0.11, 0.105, 0.1))
    crust = n.cells(where, 3.4).smooth(0.05, 0.015) * n.noise(where, 0.45, 4).smooth(0.54, 0.62)
    across = ((v / 8.5 + wander * 0.09).fract() - 0.5).abs().smooth(0.0045, 0.003)
    along = (u - 0.62 + wander * 0.7).abs().smooth(0.035, 0.022) * n.noise(n.join(0.0, v * 0.06, 0.0), 1.0, 1).smooth(0.5, 0.52)
    tar = (across + along + crust * 0.7).clamp()
    base = n.mix(tar * 0.85, base, (0.008, 0.008, 0.009))
    base = n.mix((u.abs() - 1.8).abs().smooth(0.75, 0.0) * 0.4, base, (0.018, 0.018, 0.019))
    side = (u.abs() - (HALF - 0.35)).abs().smooth(0.075, 0.06)
    twin = (u.abs() - 0.12).abs().smooth(0.06, 0.048) * (((v / 9.0).fract().above(0.45) + u.above(0.0)).clamp())
    base = n.mix(side * worn * 0.8, base, (0.55, 0.54, 0.5))
    base = n.mix(twin * worn * 0.85, base, (0.58, 0.34, 0.03))
    gravel = (u.abs() + wander * 0.55).smooth(HALF - 0.08, HALF + 0.06)
    stones = n.split(n.cells(where, 26.0, "F1", 1))[0]
    base = n.mix(gravel, base, n.mix(stones, (0.1, 0.085, 0.065), (0.27, 0.24, 0.2)))
    return base, n.between(gravel, roughness - tar * 0.25, 0.95), n.between(gravel, grit * 0.5 - tar * 0.6, n.cells(where, 26.0).smooth(0.0, 0.3) * 1.2)


def _driven(n, where):
    u, v, _ = n.split(n.new("ShaderNodeUVMap", 0))
    ragged = (n.noise(where, 2.0, 8, 0.7) - 0.5) * 0.9
    lanes = sum(((u - at + ragged * 0.4).abs().smooth(0.44, 0.12) for at in (-2.6, -1.1, 1.1, 2.6)), n.number(0.0))
    return (lanes * n.noise(n.join(u, v * 0.2, 7.0), 1.0, 4).smooth(0.28, 0.5) - ragged.max(0.0) * 1.3).clamp()


def _road(kit):
    asphalt = kit.surface("old asphalt", "#4c4c4d", "#363637", rough=0.88, bump=0.55, grime=0.2, ground=True, detail=_painted, trodden=_driven)
    p = Assembly(kit)
    rows = list(np.arange(-8, 60, 0.7)) + list(np.arange(60, 420, 2.5))
    across = np.linspace(-HALF - 1.1, HALF + 1.1, 19)
    vertices, uv, long = [], [], 0.0
    for index, y in enumerate(rows):
        long += rows[index] - rows[index - 1] if index else 0
        for u in across:
            vertices.append((bend(y) + u, y, rise(y) - 0.006 * u * u + (0.0 if abs(u) < HALF + 0.8 else -0.2)))
            uv.append((u, long))
    count = len(across)
    p.mesh(vertices, [[r * count + c, r * count + c + 1, (r + 1) * count + c + 1, (r + 1) * count + c] for r in range(len(rows) - 1) for c in range(count - 1)], asphalt, smooth=True, uv=uv)
    _guard_rail(kit, p)
    p.done("road")


def _guard_rail(kit, p):
    steel = kit.surface("guard rail", "#a9adaf", "#7f8486", rough=0.45, metal=0.8, wear=0.75, grime=0.7)
    timber = kit.surface("guard post", "#6b5a48", "#4a3d30", pattern="planks", size=0.4, rough=0.92)
    shape = [(0.0, 0.0), (0.05, 0.03), (0.05, 0.08), (0.0, 0.13), (0.0, 0.18), (0.05, 0.23), (0.05, 0.28), (0.0, 0.31)]
    ys = np.arange(-5, 130, 2.0)
    line = [(bend(y) - HALF - 0.75, y, rise(y) - 0.12) for y in ys]
    vertices = [(x + 0.1 + d, y, z + 0.48 + h) for x, y, z in line for d, h in shape]
    count = len(shape)
    p.mesh(vertices, [[r * count + c, (r + 1) * count + c, (r + 1) * count + c + 1, r * count + c + 1] for r in range(len(line) - 1) for c in range(count - 1)], steel, smooth=True)
    reflect = kit.light("reflector", "#ff8a1a", 1.6 * SHINE[kit.air.time])
    for index, (x, y, z) in enumerate(line):
        p.box((0.16, 0.15, 1.1), (x, y, z - 0.3), timber, bevel=0.015)
        p.box((0.05, 0.12, 0.3), (x + 0.1, y, z + 0.48), steel, bevel=0.01)
        if index % 3 == 0:
            p.box((0.09, 0.02, 0.09), (x, y - 0.09, z + 0.72), reflect, bevel=0)


def _poles(kit):
    p = Assembly(kit)
    timber = kit.surface("power pole", "#5c4a3a", "#3c2f25", pattern="planks", size=0.5, rough=0.95, bump=0.8)
    iron = materials(kit)["iron"]
    glass = kit.surface("insulator", "#7f9c98", "#5d7a76", rough=0.15, grime=0.2)
    tops = []
    for index, y in enumerate((-12, 14, 41, 70, 101, 134, 170, 208, 250)):
        x = bend(y) - HALF - 5.2
        foot = land_height(x, y)
        lean = 0.12 * math.sin(index * 2.3)
        p.pole((x, y, foot - 0.4), (x + lean, y, foot + 9.6), 0.17, timber, thin=0.11, sides=12)
        spots = []
        for z, wide in ((9.0, 1.25), (8.1, 0.9)):
            p.box((wide * 2, 0.11, 0.13), (x + lean, y - 0.14, foot + z), timber, bevel=0.01)
            for s in (-1, -0.45, 0.45, 1):
                at = Vector((x + lean + s * (wide - 0.08), y - 0.14, foot + z + 0.13))
                p.turned([(0.02, 0), (0.05, 0.05), (0.035, 0.09), (0.055, 0.13), (0.02, 0.19)], at, glass, sides=10)
                spots.append(at + Vector((0, 0, 0.17)))
            p.beam((x + lean - wide * 0.6, y - 0.14, foot + z), (x + lean, y - 0.14, foot + z - 0.6), 0.04, iron)
            p.beam((x + lean + wide * 0.6, y - 0.14, foot + z), (x + lean, y - 0.14, foot + z - 0.6), 0.04, iron)
        if index in (2, 5):
            p.turned([(0.3, 0), (0.3, 0.9), (0.22, 1.0)], (x + lean + 0.42, y, foot + 6.4), iron, sides=20)
        tops.append(spots)
    for a, b in zip(tops, tops[1:]):
        for start, end in zip(a, b):
            p.cable(start, end, 0.75, 0.013, iron)
    p.done("poles")


def _pump(kit):
    def make(p):
        red = kit.surface("pump", "#a8302a", "#8c2822", rough=0.45, metal=0.2, wear=0.55, grime=0.6)
        pale = kit.surface("pump face", "#cfc9b8", "#aaa492", rough=0.5, wear=0.3, grime=0.5)
        dark = materials(kit)["iron"]
        p.box((0.75, 0.5, 0.12), (0, 0, 0), dark, bevel=0.02)
        p.box((0.68, 0.44, 1.15), (0, 0, 0.12), red, bevel=0.03)
        p.box((0.72, 0.48, 0.55), (0, 0, 1.27), pale, bevel=0.05)
        for s in (-1, 1):
            p.box((0.52, 0.012, 0.3), (0, s * 0.243, 1.4), kit.light("pump display", "#ffdf9e", 3.5 * SHINE[kit.air.time]) if kit.air.lamps else dark, bevel=0)
            p.box((0.1, 0.09, 0.28), (s * 0.39, 0, 0.95), dark, bevel=0.02)
            p.pipe([(s * 0.4, 0.02, 0.98), (s * 0.55, 0.05, 0.5), (s * 0.52, 0.05, 0.22), (s * 0.4, 0.06, 0.4), (s * 0.36, 0.06, 0.8)], 0.016, dark, sides=6)
    return model(kit, "pump", make)


def _station(kit):
    use = materials(kit)
    x, y = STATION
    z = rise(y) - 0.06
    p = Assembly(kit)
    concrete = kit.surface("forecourt", "#8f8b81", "#6c6961", pattern="panels", size=1.5, rough=0.88, grime=0.8, ground=True)
    white = kit.surface("station wall", "#d2cbb9", "#b0a892", pattern="plaster", rough=0.8, grime=0.8, bump=0.4, wear=0.12)
    red = kit.surface("station red", "#a3322a", "#7f2720", rough=0.5, wear=0.55, grime=0.6)
    glass = rooms(kit, "diner rooms", 3.2, 3.0, 4.5, lit=1.0, power=3.6, tones=("#ffd9a0", "#ffcf8a"), shop=True, curtains=0)
    tube = kit.light("canopy tube", "#eef6ff", 8 * SHINE[kit.air.time] if kit.air.lamps else 0.4)
    with p.within((x, y, z)):
        p.box((21, 22, 0.3), (0, 0, -0.24), concrete, bevel=0.03)
        p.box((9.5, 6.2, 0.42), (-4.2, -3.4, 4.55), white, bevel=0.05)
        p.box((9.7, 6.4, 0.3), (-4.2, -3.4, 4.6), red, bevel=0.03)
        for dx, dy in ((-7.2, -3.4), (-1.2, -3.4)):
            p.box((0.3, 0.3, 4.6), (dx, dy, 0), white, bevel=0.03)
            p.box((1.1, 2.6, 0.18), (dx, dy, 0.02), concrete, bevel=0.03)
        for dx in (-7.0, -4.2, -1.4):
            for dy in (-5.0, -1.8):
                p.box((1.6, 0.22, 0.05), (dx, dy, 4.51), tube, bevel=0)
        with p.within((-4.6, 4.2, 0.06)):
            _shop_front(kit, p, use, white, red, glass)
        _tall_sign(kit, p, use, red, white)
        for dx, dy, size in ((8.6, 6.4, 0.9), (9.2, 5.2, 0.7)):
            p.box((size * 1.3, size, size), (dx, dy, 0.06), use["rusty"], bevel=0.03, turn=0.3)
    for dx, dy in ((-7.2, -4.2), (-7.2, -2.6), (-1.2, -4.2), (-1.2, -2.6)):
        kit.again(_pump(kit), (x + dx, y + dy, z + 0.2), 0 if dy < -3 else math.pi)
    p.done("station")
    for dx in (-6.6, -1.8):
        lamp(kit, (x + dx, y - 3.4, z + 4.4), "#e9f3ff", 520, size=0.7, aim=(x + dx, y - 3.4, 0), open=2.7)
    spill(kit, (x - 4.6, y + 3.8, z + 2.0), (x - 4.6, y - 6, z), 8.5, 1.8, "#ffd08a", 220, "window")
    for dx, dy, paint in ((3.2, 3.2, "#2d5f7a"), (3.85, 3.4, "#8a3a22")):
        kit.again(barrel(kit, paint), (x + dx, y + dy, z + 0.06), dx)


def _shop_front(kit, p, use, white, red, glass):
    """The house of the station: its front is at y 0 and as wide as ten metres."""
    p.box((10.6, 7, 3.5), (0, 3.8, 0), white, bevel=0.03)
    p.box((10.6, 0.3, 0.75), (0, 0.12, 0), white, bevel=0.02)
    p.box((10.6, 0.3, 0.8), (0, 0.12, 2.7), white, bevel=0.02)
    for index in range(4):
        at = -5.15 + index * 3.43
        p.box((0.32, 0.32, 3.4), (at, 0.12, 0), white, bevel=0.02)
        if index < 3:
            left, right = at + 0.16, at + 3.27
            p.upright(left, right, 0.75, 2.7, 0.2, glass, uv=[(index + 0.03, 0.25), (index + 0.97, 0.25), (index + 0.97, 0.9), (index + 0.03, 0.9)])
            for bar in range(5):
                p.box((0.05, 0.08, 1.95), (left + (right - left) * bar / 4, 0.16, 0.75), use["frame"], bevel=0.008)
            p.box((right - left, 0.08, 0.05), (left + 1.55, 0.16, 2.2), use["frame"], bevel=0.008)
    p.box((11.4, 1.5, 0.16), (0, -0.5, 3.3), red, bevel=0.03)
    p.box((11.0, 0.35, 0.6), (0, -0.1, 3.45), white, bevel=0.03)
    p.box((11.42, 0.04, 0.05), (0, -1.27, 3.34), shining(kit, "red", 6), bevel=0)
    for at in (-3.2, 0.8):
        p.beam((at, 1.2, 3.5), (at, 1.2, 7.2), 0.1, use["rusty"])
        p.beam((at, 3.4, 3.5), (at, 1.2, 6.6), 0.06, use["rusty"])
    sign(kit, p, "DINER", (-1.2, 0.9, 7.0), 1.25, "red", upright=False, strength=6, watts=140, frame_on=False)
    p.box((1.0, 0.9, 0.8), (2.6, 3.4, 3.5), use["duct"], bevel=0.03)
    p.pole((3.9, 3.0, 3.5), (3.9, 3.0, 5.2), 0.12, use["rusty"])
    p.box((0.9, 0.6, 1.75), (4.6, -0.42, 0), kit.surface("ice box", "#b9c4c8", rough=0.4, metal=0.4, wear=0.5, grime=0.6), bevel=0.04)
    p.box((1.9, 0.42, 0.06), (-3.4, -0.6, 0.45), use["rusty"], bevel=0.01)
    for at in (-4.2, -2.6):
        p.box((0.06, 0.4, 0.45), (at, -0.6, 0), use["iron"], bevel=0.01)


def _tall_sign(kit, p, use, red, white):
    for dx in (-0.45, 0.45):
        p.pole((-10.6 + dx, -7.6, 0), (-10.6 + dx, -7.6, 8.4), 0.09, use["rusty"])
    for level in range(4):
        p.beam((-11.05, -7.6, 1.2 + level * 1.4), (-10.15, -7.6, 2.4 + level * 1.4), 0.04, use["rusty"])
    sign(kit, p, "給油所", (-10.6, -7.6, 7.2), 1.0, "cyan", strength=4, watts=260)
    sign(kit, p, "OASIS", (-10.6, -7.6, 9.55), 0.95, "amber", upright=False, strength=4, watts=200)
    p.box((1.5, 0.16, 0.7), (-10.6, -7.6, 4.4), white, bevel=0.03)


def _pickup(kit):
    """An old one, which was left where it broke down."""
    def make(p):
        paint = kit.surface("old paint", "#4f7f80", "#3f6768", rough=0.6, metal=0.1, wear=0.8, grime=0.8, bump=0.1, detail=weathered(1.0))
        dark = kit.surface("car trim", "#101113", "#0a0a0b", rough=0.55, grime=0.3)
        pane = kit.surface("car glass", "#06080a", "#040506", rough=0.06, bump=0.0, grime=0.05)
        low = [(-2.55, 0.42)] + arch(-1.55, 0.44, 0.04) + arch(1.6, 0.44, 0.04) + [(2.4, 0.42), (2.5, 0.75), (2.42, 1.05), (2.1, 1.16), (0.95, 1.22), (0.9, 1.05), (-2.55, 1.05)]
        p.add(slab(kit, low[::-1], 0.94, paint, 0.05))
        cabin = [(0.98, 1.18), (0.45, 1.82), (-0.45, 1.86), (-0.62, 1.04)]
        p.add(slab(kit, cabin[::-1], 0.86, pane, 0.04, lean=0.2, low=1.04))
        for s in (-1, 1):
            for a, b in zip(cabin[:-1], cabin[1:]):
                p.beam((s * (0.855 - 0.2 * (a[1] - 1.04)), *a), (s * (0.855 - 0.2 * (b[1] - 1.04)), *b), (0.08, 0.07), paint, bevel=0.02)
            p.box((0.09, 1.95, 0.34), (s * 0.88, -1.58, 1.02), paint, bevel=0.03)
            for y in (-1.55, 1.6):
                wheel(kit, p, (s * 0.84, y, 0.38), 0.38, 0.24, s)
            p.turned([(0.13, 0), (0.12, 0.04), (0.02, 0.06)], (s * 0.68, 2.44, 0.86), kit.surface("lamp glass", "#c9d2d8", "#aab4ba", rough=0.12, grime=0.1, bump=0.0), sides=20, axis=(0, 1, 0))
            p.box((0.1, 0.03, 0.24), (s * 0.82, -2.56, 0.72), kit.surface("tail glass", "#5a0a0a", "#3a0606", rough=0.15, grime=0.1, bump=0.0), bevel=0.01)
        p.box((1.4, 0.98, 0.05), (0, 0.0, 1.82), paint, bevel=0.02)
        p.box((1.75, 0.08, 0.36), (0, -2.52, 1.0), paint, bevel=0.03)
        p.box((1.9, 0.12, 0.16), (0, 2.52, 0.46), dark, bevel=0.03)
        p.box((1.9, 0.12, 0.16), (0, -2.6, 0.46), dark, bevel=0.03)
        for index in range(6):
            p.box((0.95, 0.03, 0.03), (0, 2.49, 0.68 + index * 0.06), dark, bevel=0)
    return model(kit, "pickup", make)


def _vehicles(kit):
    z = rise(STATION[1]) - 0.02
    kit.again(_pickup(kit), (6.4, 17.5, land_height(6.4, 17.5) + 0.02), math.pi - 0.28)
    kit.again(car(kit, "sedan", "#7e2028"), (13.0, 34.6, z), 0.1)
    kit.again(car(kit, "van", "#8c8f92"), (20.5, 41, z), 1.2)
    y = 118.0
    kit.again(car(kit, "hatch", "#c9c6bb", lights=True), (bend(y) - 1.8, y, rise(y)), math.pi + 0.16)
    for dx in (-0.6, 0.6):
        lamp(kit, (bend(y) - 1.8 + dx, y - 2.6, rise(y) + 0.66), "#eaf3ff", 900, size=0.06, aim=(bend(y - 40) - 1.8 + dx, y - 40, rise(y - 40)), open=0.6)


def _plants(kit):
    air = kit.air
    chance = random.Random(11)
    broad = [kit.tree(f"road tree {seed}", 9.5, seed=seed, spread=0.75, leaf=0.12, density=0.75, blossom=seed == 3) for seed in (3, 7, 15)]
    pines = [kit.tree(f"road pine {seed}", 13, seed=seed, evergreen=True, leaf=0.14, density=0.5) for seed in (4, 9)]
    for index, (x, y, scale) in enumerate(((-9.6, 11.5, 1.0), (-11.5, 25, 1.15), (9.6, 9.5, 0.8), (28, 47, 1.2), (24, 53, 1.0), (13, 57, 1.1), (7.0, 62, 0.95), (-13.5, 47, 1.2), (-16.5, 36, 1.3), (-12.5, 66, 1.0), (3.5, 84, 1.0), (-22, 58, 1.3))):
        kit.again(broad[index % 3], (x, y, land_height(x, y) - 0.05), index * 2.4, scale)
    for _ in range(1500):
        y = chance.uniform(75, 620) if chance.random() < 0.55 else chance.uniform(300, 1100)
        x = chance.uniform(-0.95, 0.95) * (60 + y * 0.8)
        away = abs(x - bend(y)) if y < 420 else 100
        if away < 11 or perlin.noise((x * 0.011, y * 0.011, 2.0)) + min(0.45, y / 1400) < 0.02 or abs(x) > 880:
            continue
        lift = max(0.0, y - 300) * 0.03
        inside = -68 < x < 88 and y < 255
        spot = (x, y, land_height(x, y) + (0 if inside else lift) - 0.15)
        kit.again(chance.choice(pines) if chance.random() < 0.6 else chance.choice(broad), spot, chance.uniform(0, 6), chance.uniform(0.7, 1.35))
    roadside = lambda x, y: abs(x - bend(y)) > HALF + 0.8 + 0.35 * perlin.noise((x, y, 0)) and not (STATION[0] - 11 < x < STATION[0] + 11 and STATION[1] - 11.5 < y < STATION[1] + 11.5)
    kit.grass(90000, (-9, -1, 11, 16), height=land_height, tall=0.3, keep=lambda x, y: roadside(x, y) and abs(x) < 4.4 + (y + 4) * 0.75)
    kit.grass(90000, (-26, 14, 28, 58), height=land_height, tall=0.42, seed=8, keep=roadside)
    verge = lambda x, y: HALF + 0.75 + 0.25 * perlin.noise((x * 2, y * 2, 0)) < abs(x - bend(y)) < HALF + 2.3
    kit.grass(70000, (-6.2, -1, 6.2, 26), height=land_height, tall=0.13, seed=12, keep=verge)
    straw = kit.surface("tall straw", "#a38f58", "#7f6c3e", rough=0.7, grime=0.0, bump=0.0, see_through=0.3, sheltered=True)
    kit.grass(9000, (-10, 0, 12, 34), height=land_height, tall=0.75, seed=9, surface=straw, keep=lambda x, y: roadside(x, y) and perlin.noise((x * 0.5, y * 0.5, 9)) > 0.12)
    if air.season in ("SPRING", "SUMMER"):
        for name, colour, seed in (("poppies", "#c23a22", 21), ("daisies", "#e8e4d4", 22), ("buttercups", "#d8b021", 23)):
            petals = kit.surface(name, colour, colour, rough=0.6, grime=0.0, bump=0.0, see_through=0.3, sheltered=True)
            kit.scatter(2600 if air.season == "SPRING" else 900, (-12, 1, 14, 30), petals, height=lambda x, y: land_height(x, y) + 0.24, size=0.028, seed=seed, flat=False,
                        keep=lambda x, y: roadside(x, y) and perlin.noise((x * 0.35, y * 0.35, seed)) > 0.05)
    if air.season in ("AUTUMN", "SPRING"):
        leaf = kit.leaves_surface() if air.season == "AUTUMN" else kit.leaves_surface("blossom", ("#f0b8c8", "#fbe6ea"))
        ground = lambda x, y: rise(y) - 0.006 * (x - bend(y)) ** 2 if abs(x - bend(y)) < HALF else land_height(x, y) + 0.05
        near = [(-9.6, 11.5), (9.6, 9.5), (-11.5, 25), (0, 6)] if air.season == "AUTUMN" else [(-9.6, 11.5)]
        kit.scatter(26000, (-14, 0, 14, 32), leaf, height=ground, size=0.055, keep=lambda x, y: chance.random() < 0.05 + 0.75 * max(math.exp(-((x - a) ** 2 + (y - b) ** 2) / 26) for a, b in near))
