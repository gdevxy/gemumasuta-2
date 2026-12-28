"""Fronts of houses with real depth: piers, sills, frames, shops, fire escapes and everything that gets bolted on."""
import random

from mathutils import Vector

from places.modern import HOMES, OFFICES, SHOPS, air_conditioner, rooms, shining, sign, spill


def materials(kit):
    s = kit.surface
    return {
        "brick": s("brick wall", "#7a4334", "#4d2a24", pattern="brick", size=1.0, rough=0.9, bump=0.6, grime=0.6),
        "dark brick": s("dark brick wall", "#4b4340", "#2f2b2c", pattern="brick", size=1.0, rough=0.88, bump=0.6, grime=0.6),
        "concrete": s("concrete wall", "#8d8a84", "#64625f", pattern="panels", size=1.3, rough=0.85, bump=0.4, grime=0.8),
        "tiles": s("tiled wall", "#b9ab93", "#94866f", pattern="tiles", size=0.32, rough=0.5, bump=0.25, grime=0.7),
        "teal": s("teal wall", "#3f5f62", "#2c4448", pattern="tiles", size=0.4, rough=0.45, bump=0.25, grime=0.6),
        "steel": s("steel wall", "#4a5058", "#33383f", pattern="panels", size=0.8, rough=0.42, metal=0.7, bump=0.3, grime=0.5),
        "render": s("rendered wall", "#a38f7c", "#7c6b5c", pattern="plaster", rough=0.9, bump=0.4, grime=0.8),
        "trim": s("stone trim", "#a09a8e", "#77726a", rough=0.85, grime=0.6),
        "iron": s("black iron", "#1d1f22", "#121315", rough=0.55, metal=0.5, grime=0.4),
        "rusty": s("rusty iron", "#5b5f61", "#3d4143", rough=0.6, metal=0.6, wear=0.9),
        "frame": s("window frame", "#25272a", "#1a1b1d", rough=0.5, grime=0.3),
        "pale": s("pale frame", "#b8b2a6", "#98938a", rough=0.6, grime=0.5),
        "shutter": s("roller shutter", "#7d8083", "#595c5f", rough=0.5, metal=0.6, wear=0.5, grime=0.6),
        "roof": s("flat roof", "#4a4a4c", "#333335", rough=0.95, grime=0.4),
        "duct": s("duct", "#a7abae", "#7f8386", rough=0.38, metal=0.85, grime=0.5),
    }


STYLES = {
    "brick": {"wall": "brick", "bay": 2.9, "floor": 3.3, "window": (1.35, 1.9), "sill": 0.75, "frame": "pale", "tones": HOMES, "split": (2, 2)},
    "dark": {"wall": "dark brick", "bay": 3.2, "floor": 3.4, "window": (1.9, 1.9), "sill": 0.75, "frame": "frame", "tones": HOMES, "split": (3, 2)},
    "tiles": {"wall": "tiles", "bay": 3.6, "floor": 3.1, "window": (2.5, 1.55), "sill": 0.85, "frame": "frame", "tones": HOMES, "split": (2, 1), "balcony": True},
    "teal": {"wall": "teal", "bay": 2.6, "floor": 3.2, "window": (1.7, 1.7), "sill": 0.8, "frame": "frame", "tones": HOMES, "split": (2, 1)},
    "concrete": {"wall": "concrete", "bay": 4.2, "floor": 3.5, "window": (3.7, 1.8), "sill": 0.95, "frame": "frame", "tones": OFFICES, "split": (4, 1)},
    "steel": {"wall": "steel", "bay": 3.0, "floor": 3.7, "window": (2.8, 3.0), "sill": 0.35, "frame": "iron", "tones": OFFICES, "split": (2, 1), "fins": True},
    "render": {"wall": "render", "bay": 3.0, "floor": 3.2, "window": (1.2, 1.7), "sill": 0.85, "frame": "pale", "tones": HOMES, "split": (2, 1), "balcony": True},
}
THICK = 0.34
SHOP = 4.3


def house(kit, p, wide, floors, style, *, deep=12.0, seed=1, lit=0.6, shops=None, escape=None, plain=False):
    """Built inside the current frame of `p`: it starts at x 0, its front is y 0 and looks towards -y. Returns how high it is."""
    form, use, chance = STYLES[style], materials(kit), random.Random(seed)
    wall, bay_goal, storey = use[form["wall"]], form["bay"], form["floor"]
    bays = max(1, round(wide / bay_goal))
    bay = wide / bays
    glass_wide, glass_high = min(form["window"][0], bay - 0.2), form["window"][1]
    glass = rooms(kit, f"rooms {style}", bay_goal, storey, 4.2, lit=lit, power=3.2, tones=form["tones"], curtains=0.65 if form["tones"] is HOMES else 0.25)
    top = SHOP + floors * storey
    p.box((wide, deep - THICK, top), (wide / 2, THICK + (deep - THICK) / 2, 0), wall, bevel=0)
    shift = chance.randint(0, 400)
    for floor in range(floors):
        base = SHOP + floor * storey
        below = form["sill"]
        above = storey - below - glass_high
        p.box((wide, THICK, below), (wide / 2, THICK / 2, base), wall, bevel=0.008)
        p.box((wide, THICK, above), (wide / 2, THICK / 2, base + below + glass_high), wall, bevel=0.008)
        for index in range(bays + 1):
            side = bay - glass_wide
            x, broad = (index * bay, side) if 0 < index < bays else ((side / 4, side / 2) if index == 0 else (wide - side / 4, side / 2))
            p.box((broad, THICK, glass_high), (x, THICK / 2, base + below), wall, bevel=0.008)
        for index in range(bays):
            _window(kit, p, use, form, chance, (index + 0.5) * bay, base, below, glass_wide, glass_high, glass, bay, storey, shift + index, shift + floor, plain)
        if form.get("fins") is None and not plain and floor % 3 == 0:
            p.box((wide, 0.12, 0.16), (wide / 2, -0.05, base - 0.08), use["trim"], bevel=0.02)
    if form.get("fins"):
        for index in range(bays * 2 + 1):
            p.box((0.07, 0.3, top - SHOP), (index * bay / 2, -0.13, SHOP), use["iron"], bevel=0.01)
        for floor in range(floors + 1):
            p.box((wide, 0.1, 0.22), (wide / 2, -0.04, SHOP + floor * storey - 0.11), use["steel"], bevel=0.01)
    _top(kit, p, use, chance, wide, deep, top, wall)
    _ground_floor(kit, p, use, chance, wide, wall, shops, seed)
    if escape is not None:
        _fire_escape(p, use, escape, form, floors)
    if not plain:
        _bolted_on(p, use, chance, wide, top)
    return top


def _window(kit, p, use, form, chance, x, base, below, wide, high, glass, bay, storey, room_x, room_y, plain):
    frame, z = use[form["frame"]], base + below
    left, right = x - wide / 2, x + wide / 2
    u0, u1 = room_x + 0.5 - wide / bay / 2, room_x + 0.5 + wide / bay / 2
    v0, v1 = room_y + below / storey, room_y + (below + high) / storey
    p.upright(left, right, z, z + high, 0.24, glass, uv=[(u0, v0), (u1, v0), (u1, v1), (u0, v1)])
    for edge in (left + 0.03, right - 0.03):
        p.box((0.06, 0.08, high), (edge, 0.2, z), frame, bevel=0.01)
    for edge in (z, z + high - 0.06):
        p.box((wide, 0.08, 0.06), (x, 0.2, edge), frame, bevel=0.01)
    across, up = form["split"]
    for index in range(1, across):
        p.box((0.045, 0.06, high), (left + wide * index / across, 0.205, z), frame, bevel=0.008)
    for index in range(1, up):
        p.box((wide, 0.06, 0.045), (x, 0.205, z + high * (0.6 if up == 2 else index / up)), frame, bevel=0.008)
    if form.get("fins"):
        return
    p.box((wide + 0.18, 0.2, 0.07), (x, -0.02, z - 0.07), use["trim"], bevel=0.015)
    if form["wall"] in ("brick", "dark brick"):
        p.box((wide + 0.24, 0.08, 0.2), (x, -0.01, z + high), use["trim"], bevel=0.015)
    if plain:
        return
    dice = chance.random()
    if form.get("balcony") and dice < 0.45:
        _balcony(kit, p, use, chance, x, base, min(bay - 0.15, wide + 0.7))
    elif dice > 0.74:
        unit = air_conditioner(kit)
        place = p.base.copy()
        kit.again(unit, place @ Vector((x + chance.uniform(-0.25, 0.25) * wide, 0, z - 0.72)), turn=place.to_euler().z)


def _balcony(kit, p, use, chance, x, base, wide):
    p.box((wide, 0.95, 0.14), (x, -0.45, base - 0.02), use["trim"], bevel=0.015)
    for z in (0.35, 0.65, 1.0):
        p.beam((x - wide / 2, -0.9, base + z), (x + wide / 2, -0.9, base + z), 0.035, use["iron"])
        for s in (-1, 1):
            p.beam((x + s * wide / 2, -0.9, base + z), (x + s * wide / 2, 0, base + z), 0.035, use["iron"])
    for index in range(int(wide / 0.14) + 1):
        p.box((0.014, 0.014, 0.9), (x - wide / 2 + index * 0.14, -0.9, base + 0.12), use["iron"], bevel=0)
    if chance.random() < 0.6:
        cloth = kit.surface(f"laundry {chance.randint(0, 3)}", ["#b9c4cc", "#8c3f48", "#3f5a7a", "#c9a55c"][chance.randint(0, 3)], rough=0.95, grime=0.1)
        for index in range(chance.randint(2, 4)):
            p.box((0.42, 0.02, chance.uniform(0.5, 0.85)), (x - wide / 2 + 0.4 + index * 0.5, -0.8, base + 1.05), cloth, bevel=0.004)


def _top(kit, p, use, chance, wide, deep, top, wall):
    p.box((wide + 0.24, 0.42, 0.16), (wide / 2, 0.1, top + 0.72), use["trim"], bevel=0.025)
    p.box((wide, 0.28, 0.75), (wide / 2, 0.16, top), wall, bevel=0.01)
    for x in (0.14, wide - 0.14):
        p.box((0.28, deep, 0.75), (x, deep / 2, top), wall, bevel=0.01)
    p.box((wide - 0.3, deep - 0.4, 0.05), (wide / 2, deep / 2, top), use["roof"], bevel=0)
    p.box((2.6, 2.4, 2.4), (wide * chance.uniform(0.3, 0.7), 4.5, top), wall, bevel=0.02)
    if chance.random() < 0.7:
        x = wide * chance.uniform(0.2, 0.8)
        for dx in (-0.9, 0.9):
            for dy in (-0.9, 0.9):
                p.beam((x + dx, 2.4 + dy, top), (x + dx * 0.9, 2.4 + dy * 0.9, top + 2.2), 0.12, use["rusty"])
        p.turned([(1.25, 0), (1.25, 2.3), (1.3, 2.35), (0.1, 3.0)], (x, 2.4, top + 2.2), use["rusty"], sides=28)
    x = wide * chance.uniform(0.15, 0.85)
    p.pole((x, 1.6, top), (x, 1.6, top + chance.uniform(4, 7)), 0.05, use["iron"], thin=0.015)
    for index in range(4):
        p.beam((x - 0.6 + index * 0.08, 1.6, top + 2.6 + index * 0.35), (x + 0.6 - index * 0.08, 1.6, top + 2.6 + index * 0.35), 0.025, use["iron"])


def _bolted_on(p, use, chance, wide, top):
    for _ in range(2 + int(wide / 8)):
        x = chance.uniform(0.2, wide - 0.2)
        p.pipe([(x, -0.09, SHOP + 0.4), (x, -0.09, top - 0.4), (x, 0.1, top)], chance.uniform(0.035, 0.07), use["rusty"], sides=8)
        for z in range(int(SHOP) + 2, int(top), 3):
            p.box((0.2, 0.12, 0.05), (x, -0.06, z), use["iron"], bevel=0.005)
    x = chance.uniform(0.8, wide - 0.8)
    p.box((0.42, 0.38, top - SHOP - 1.2), (x, -0.22, SHOP + 0.8), use["duct"], bevel=0.015)
    for z in range(int(SHOP) + 2, int(top), 2):
        p.box((0.48, 0.44, 0.06), (x, -0.22, z), use["duct"], bevel=0.01)


def _fire_escape(p, use, x, form, floors):
    iron, storey, wide, out = use["rusty"], form["floor"], 3.4, 1.15
    for floor in range(floors):
        z = SHOP + floor * storey + form["sill"] - 0.15
        for index in range(9):
            p.box((wide, 0.05, 0.035), (x, -0.12 - index * 0.125, z), iron, bevel=0)
        for y in (-0.05, -out):
            p.beam((x - wide / 2, y, z), (x + wide / 2, y, z), 0.07, iron)
        for level in (0.5, 1.0):
            p.beam((x - wide / 2, -out, z + level), (x + wide / 2, -out, z + level), 0.035, iron)
            for s in (-1, 1):
                p.beam((x + s * wide / 2, -out, z + level), (x + s * wide / 2, 0, z + level), 0.035, iron)
        for index in range(int(wide / 0.2) + 1):
            p.box((0.016, 0.016, 1.0), (x - wide / 2 + index * 0.2, -out, z), iron, bevel=0)
        for s in (-1, 1):
            p.beam((x + s * wide / 2, -out, z), (x + s * wide / 2, 0, z - 0.8), 0.05, iron)
        if floor < floors - 1:
            way = 1 if floor % 2 else -1
            for y in (-0.55, -1.05):
                p.beam((x - way * wide * 0.36, y, z), (x + way * wide * 0.36, y, z + storey), (0.03, 0.14), iron)
            for step in range(12):
                t = (step + 0.5) / 12
                p.box((0.2, 0.5, 0.03), (x - way * wide * 0.36 * (1 - 2 * t), -0.8, z + storey * t), iron, bevel=0)
    for y in (-0.7, -1.05):
        p.beam((x - 1.3, y, 2.6), (x - 1.3, y, SHOP + 1.6), 0.035, iron)


SHOP_NAMES = [("麺処 アマギリ", "red"), ("ORBIT 24", "cyan"), ("修理 クロガネ", "amber"), ("酒場 ヨル", "magenta"), ("薬局 シロハ", "green"), ("NEKTAR", "violet"), ("電脳部品", "cyan"), ("質屋 ミナト", "amber"), ("LUMEN", "white")]


def _ground_floor(kit, p, use, chance, wide, wall, shops, seed):
    glass = rooms(kit, "shop rooms", 4.4, SHOP, 5.0, lit=1.0, power=3.4, tones=SHOPS, shop=True, curtains=0)
    count = max(1, round(wide / 4.6))
    unit = wide / count
    kinds = shops or [chance.choice(["shop", "shop", "shop", "shutter", "door"]) for _ in range(count)]
    for index in range(count + 1):
        p.box((0.5, THICK + 0.08, SHOP - 0.1), (min(max(index * unit, 0.25), wide - 0.25), THICK / 2 - 0.04, 0), wall, bevel=0.015)
        p.box((0.56, THICK + 0.14, 0.45), (min(max(index * unit, 0.25), wide - 0.25), THICK / 2 - 0.05, 0), use["trim"], bevel=0.02)
    p.box((wide, THICK + 0.1, 0.95), (wide / 2, THICK / 2 - 0.05, SHOP - 0.95), wall, bevel=0.015)
    p.box((wide + 0.1, 0.42, 0.14), (wide / 2, -0.06, SHOP - 0.05), use["trim"], bevel=0.025)
    for index in range(count):
        left, right = index * unit + 0.25, (index + 1) * unit - 0.25
        middle, broad, high = (left + right) / 2, right - left, SHOP - 0.95
        kind = kinds[index % len(kinds)]
        if kind == "shutter":
            for row in range(int(high / 0.11)):
                p.box((broad, 0.05, 0.1), (middle, 0.2, row * 0.11), use["shutter"], bevel=0.018)
            p.box((broad, 0.3, 0.32), (middle, 0.1, high - 0.32), use["frame"], bevel=0.02)
        elif kind == "door":
            p.box((broad, 0.1, high), (middle, 0.26, 0), use["steel"], bevel=0.01)
            p.box((1.05, 0.08, 2.15), (middle, 0.18, 0.12), use["rusty"], bevel=0.015)
            p.box((1.5, 0.5, 0.12), (middle, 0.0, 0), use["trim"], bevel=0.02)
            p.beam((middle + 0.4, 0.1, 1.0), (middle + 0.4, 0.1, 1.25), 0.03, use["duct"])
            p.box((0.5, 0.16, 0.1), (middle, 0.08, 2.5), shining(kit, "amber", 5), bevel=0.02)
            p.box((0.7, 0.3, 0.9), (left + 0.45, 0.1, 1.2), use["duct"], bevel=0.02)
        else:
            _shop(kit, p, use, chance, glass, left, right, high, seed * 5 + index)


def _shop(kit, p, use, chance, glass, left, right, high, number):
    middle, broad, base = (left + right) / 2, right - left, 0.45
    room = number * 1.0
    p.box((broad, 0.22, base), (middle, 0.2, 0), use["steel"], bevel=0.015)
    p.upright(left, right, base, high, 0.26, glass, uv=[(room + 0.04, base / SHOP), (room + 0.96, base / SHOP), (room + 0.96, high / SHOP), (room + 0.04, high / SHOP)])
    for index in range(5):
        p.box((0.06, 0.1, high - base), (left + broad * index / 4, 0.2, base), use["frame"], bevel=0.01)
    for z in (base, 2.45, high - 0.08):
        p.box((broad, 0.1, 0.07), (middle, 0.2, z), use["frame"], bevel=0.01)
    door = left + broad * (0.125 if number % 2 else 0.875)
    p.box((broad / 4 - 0.1, 0.05, 0.4), (door, 0.12, 0.05), use["frame"], bevel=0.01)
    p.beam((door + 0.3, 0.1, 0.9), (door + 0.3, 0.1, 1.5), 0.03, use["duct"])
    text, colour = SHOP_NAMES[number % len(SHOP_NAMES)]
    with p.within((middle, -0.32, SHOP - 0.52)):
        sign(kit, p, text, (0, 0, 0), 0.5, colour, upright=False, strength=5, watts=26)
    if number % 3 != 1:
        cloth = kit.surface(f"awning {number % 4}", ["#7a2430", "#2c4a5c", "#8a6a2c", "#2f5243"][number % 4], pattern="corrugated", size=1.2, rough=0.9, grime=0.5, bump=0.1)
        p.mesh([(left, -0.05, 3.1), (right, -0.05, 3.1), (right, -1.25, 2.62), (left, -1.25, 2.62), (left, -1.25, 2.42), (right, -1.25, 2.42)], [[0, 3, 2, 1], [3, 4, 5, 2]], cloth)
        for x in (left + 0.03, right - 0.03):
            p.beam((x, -0.02, 2.45), (x, -1.22, 2.6), 0.03, use["iron"])
    if kit.air.lamps:
        around = p.base
        spill(kit, around @ Vector((middle, -0.15, 2.2)), around @ Vector((middle, -4, 0.2)), broad * 0.8, 1.6, ["#ffd9a0", "#cfeaff", "#ffb87a"][number % 3], 60, "window")
