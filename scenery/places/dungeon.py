"""A flooded corridor of vaulted stone with cells, torches, chains and roots, and a light at its end that nobody lit."""
import math

import numpy as np
from mathutils import Matrix, Vector

import sky
from nodes import fresh, plug
from places import indoors
from places.indoors import Arch, Pieces, frame

HALF, SPRING, NEAR, FAR = 2.7, 2.0, -3.4, 21.0
ARCHES = (1.9, 6.7, 11.5, 16.3)
CELLS = (4.3, 9.1, 13.9)
CELL = 1.15


def build(kit):
    sky.hang(kit, sun=20, clouds=0.2)
    stone = _stones(kit)
    _floor(kit, stone)
    _corridor(kit, stone)
    _cells(kit, stone)
    _arches(kit, stone)
    _end(kit, stone)
    _torches(kit, stone)
    _overgrown(kit, stone)
    _litter(kit, stone)
    kit.fog(0.013, size=(2 * HALF + 0.1, FAR - NEAR + 4, 4.7), at=(0, (FAR + NEAR) / 2 + 2, 0.02))
    kit.panel((0, NEAR + 0.3, 3.4), (0, 4, 0.6), 3, 1, "#7fa6b8", 26)
    kit.camera((0.45, -3.0, 1.5), (-0.15, 10, 2.02), lens=24)
    return {"key": 1.55, "glow": 0.45, "colour": 1.05}


def _stones(kit):
    return {
        "wall": kit.surface("dungeon stone", "#7d7d74", "#4a4b46", pattern="stones", rough=0.62, bump=1.7, grime=1.0, sheltered=True),
        "dressed": kit.surface("dungeon arch", "#948b7c", "#5d574d", pattern="stones", rough=0.6, bump=1.4, grime=0.9, sheltered=True),
        "mortar": kit.surface("dungeon mortar", "#3f3b35", "#2b2824", rough=0.9, bump=0.8, sheltered=True),
        "floor": kit.surface("dungeon floor", "#6d675d", "#3c3933", pattern="stones", rough=0.4, bump=0.7, grime=0.9, sheltered=True),
        "iron": kit.surface("rusty iron", "#3a3230", "#221d1b", rough=0.6, metal=0.8, bump=0.8, wear=0.8, sheltered=True),
        "oak": kit.surface("rotten oak", "#4b3a2a", "#241a12", pattern="wood", rough=0.8, bump=0.8, sheltered=True),
    }


def _floor(kit, stone):
    indoors.flags(kit, (-HALF - 3.4, NEAR, HALF + 3.4, FAR + 5), stone["floor"], size=0.62, uneven=0.016, chamfer=0.03, gap=0.025, seed=6)
    kit.box((14, 34, 0.2), (0, 9, -0.36), stone["mortar"], bevel=0)
    water = kit.light("water", "#000000", 0)
    n = fresh(water.node_tree)
    where = n.new("ShaderNodeNewGeometry", 0)
    x, y, z = n.split(where)
    ring = n.new("ShaderNodeVectorMath", "Value", {"operation": "LENGTH"}, **{"Vector": n.join(x + 0.75, y - 3.4, 0.0)})
    ripple = n.noise(where, 2.2, 3) * 0.4 + (ring * 38.0).sin() * ring.smooth(1.3, 0.1) * 0.12
    normal = n.bump(ripple, 0.16, 0.05)
    gloss, clear, both = (n.tree.nodes.new(f"ShaderNode{one}") for one in ("BsdfGlossy", "BsdfTransparent", "MixShader"))
    gloss.inputs["Roughness"].default_value = 0.02
    plug(n.tree, normal, gloss.inputs["Normal"])
    plug(n.tree, (0.42, 0.5, 0.46), clear.inputs[0])
    plug(n.tree, n.new("ShaderNodeFresnel", 0, IOR=1.33, Normal=normal) * 1.5 + 0.05, both.inputs[0])
    n.tree.links.new(clear.outputs[0], both.inputs[1])
    n.tree.links.new(gloss.outputs[0], both.inputs[2])
    kit._finish(water, both.outputs[0])
    kit.shape("water", [(-7, NEAR, 0.004), (7, NEAR, 0.004), (7, FAR + 5, 0.004), (-7, FAR + 5, 0.004)], [(0, 1, 2, 3)], water)


def _corridor(kit, stone):
    long = FAR - NEAR
    left, right = frame((-HALF, NEAR, 0), (-HALF, FAR, 0)), frame((HALF, FAR, 0), (HALF, NEAR, 0))
    for wall, seed, spots in ((left, 3, [y - NEAR for y in CELLS]), (right, 4, [FAR - y for y in CELLS])):
        doors = [Arch(at, 0, 1.45, CELL, 1.0) for at in spots]
        for door in doors:
            door.reach, door.off = CELL * 1.6, CELL * 0.6
            door.top = door.spring + math.sqrt(door.reach ** 2 - door.off ** 2)
            door.spring, door.top = 1.2, 1.2 + door.top - door.spring
        indoors.masonry(kit, wall, long, 2.75, stone["wall"], stone["mortar"], openings=doors, row=0.33, long=0.62, deep=0.16, back=0.4, relief=0.05, rough=0.014, chamfer=0.028, seed=seed)
        dressed = Pieces(seed + 5)
        for door in doors:
            door.stones(dressed, wall, deep=0.55, thick=0.24, long=0.3, out=0.07, rough=0.012, chamfer=0.028)
        dressed.built(kit, stone["dressed"], "door stones")
    vault, filling = Pieces(11), Pieces(12)
    rng, y = vault.rng, NEAR
    top = 4.55 - SPRING
    angles = np.linspace(0, math.pi, 24)
    ring = [(math.cos(a) * HALF, SPRING + math.sin(a) * top) for a in angles]
    for (x0, z0), (x1, z1) in zip(ring, ring[1:]):
        way = Vector((x1 - x0, 0, z1 - z0))
        turn = Matrix.Rotation(-math.atan2(way.z, way.x), 3, "Y")
        out = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2 - SPRING)).normalized()
        middle = Vector(((x0 + x1) / 2, 0, (z0 + z1) / 2))
        filling.add((way.length + 0.12, long + 4, 0.3), middle + out * 0.24 + Vector((0, (NEAR + FAR) / 2, 0)), None, turn, chamfer=0)
        y = NEAR - rng.uniform(0, 0.5)
        while y < FAR:
            size = rng.uniform(0.4, 0.85)
            vault.add((way.length - 0.016, size - 0.018, 0.2), middle + out * (0.1 - rng.uniform(0, 0.045)) + Vector((0, y + size / 2, 0)), None, turn, chamfer=0.026, rough=0.012)
            y += size
    vault.built(kit, stone["wall"], "vault")
    filling.built(kit, stone["mortar"], "vault filling")
    kit.box((2 * HALF + 2, 0.4, 5.5), (0, NEAR - 0.2, 0), stone["mortar"], bevel=0)


def _arches(kit, stone):
    """Piers and round arches that divide the corridor."""
    dressed = Pieces(21)
    top = 4.55 - SPRING
    for y in ARCHES:
        for side in (-1, 1):
            for level in range(7):
                dressed.add((0.5 + (0.05 if level % 2 else 0), 0.72 + (0.05 if level % 2 else 0), 0.275), (side * (HALF - 0.2), y, 0.16 + level * 0.285), chamfer=0.032, rough=0.012)
            dressed.add((0.72, 0.92, 0.2), (side * (HALF - 0.2), y, 0.08), chamfer=0.05, rough=0.012)
            dressed.add((0.72, 0.9, 0.16), (side * (HALF - 0.22), y, SPRING + 0.04), chamfer=0.045, rough=0.008)
        angles = np.linspace(0.03, math.pi - 0.03, 20)
        ring = [(math.cos(a) * (HALF - 0.2), SPRING + 0.1 + math.sin(a) * (top - 0.25)) for a in angles]
        for (x0, z0), (x1, z1) in zip(ring, ring[1:]):
            way = Vector((x1 - x0, 0, z1 - z0))
            dressed.add((way.length - 0.01, 0.68 + dressed.rng.uniform(-0.03, 0.03), 0.42), ((x0 + x1) / 2, y, (z0 + z1) / 2), None, Matrix.Rotation(-math.atan2(way.z, way.x), 3, "Y"), chamfer=0.032, rough=0.012, taper=-0.06)
    dressed.built(kit, stone["dressed"], "arches")


def _cells(kit, stone):
    iron = stone["iron"]

    def bars():
        made = []
        for index in range(11):
            x = (index - 5) * 0.205
            made.append(kit.tube([(x, 0, 0), (x, 0, 2.6)], 0.017, iron, sides=10))
        for z in (0.12, 0.95, 1.75):
            made.append(kit.box((2.5, 0.055, 0.02), (0, 0, z), iron, bevel=0.004))
        made.append(kit.box((0.2, 0.09, 0.26), (0.42, 0, 0.98), iron, bevel=0.015))
        made.append(kit.tube([(math.cos(a) * 0.05 + 0.42, -0.06, 0.96 + math.sin(a) * 0.05) for a in (i / 14 * math.tau for i in range(15))], 0.008, iron))
        return made

    model = kit.model("cell bars", bars)
    for number, y in enumerate(CELLS):
        for side in (-1, 1):
            back = side * (HALF + 3.0)
            wall = frame((back, y - 1.9, 0), (back, y + 1.9, 0)) if side < 0 else frame((back, y + 1.9, 0), (back, y - 1.9, 0))
            indoors.masonry(kit, wall, 3.8, 2.9, stone["wall"], stone["mortar"], row=0.33, long=0.6, relief=0.05, rough=0.014, chamfer=0.028, seed=30 + number)
            for way in (-1, 1):
                a, b = (side * (HALF + 0.3), y + way * 1.9, 0), (back, y + way * 1.9, 0)
                start, end = (a, b) if (way > 0) == (side > 0) else (b, a)
                indoors.masonry(kit, frame(start, end), 2.7, 2.9, stone["wall"], stone["mortar"], row=0.33, long=0.6, relief=0.05, rough=0.014, chamfer=0.028, seed=40 + number + way)
            kit.box((3.2, 4.2, 0.3), (side * (HALF + 1.7), y, 2.85), stone["mortar"], bevel=0)
            kit.again(model, (side * (HALF + 0.22), y, 0), math.pi / 2)
            if side < 0 or number != 1:
                kit.lamp((side * (HALF + 1.9), y - 0.6, 2.2), "#4fb8c8" if side > 0 else "#ff9a50", 22 if side > 0 else 26, size=0.3, always=True)
            cot = Pieces(number + 50)
            cot.add((0.8, 2.0, 0.07), (side * (HALF + 2.45), y + 0.6, 0.5), chamfer=0.01, rough=0.004)
            for dy in (-0.3, 1.5):
                cot.add((0.7, 0.08, 0.46), (side * (HALF + 2.45), y + dy, 0.23), chamfer=0.01)
            cot.built(kit, stone["oak"], "cot")
            for dy in (-0.9, -0.5):
                indoors.chain(kit, (back - side * 0.02, y + dy, 1.9), (back - side * 0.12, y + dy, 0.95), iron)


def _end(kit, stone):
    """Steps down to an arch, with something shining behind it."""
    hole = Arch(HALF, 0, 1.75, 1.25, 1.35)
    wall = frame((-HALF, FAR, 0), (HALF, FAR, 0))
    indoors.masonry(kit, wall, 2 * HALF, 4.8, stone["wall"], stone["mortar"], openings=[hole], row=0.33, long=0.6, deep=0.16, back=0.5, relief=0.05, rough=0.014, chamfer=0.028, seed=60)
    dressed = Pieces(61)
    hole.stones(dressed, wall, deep=0.7, thick=0.34, long=0.36, out=0.12, rough=0.01, chamfer=0.03)
    dressed.built(kit, stone["dressed"], "gate stones")
    glow = kit.light("far glow", "#3fd0c4", 5)
    n = fresh(glow.node_tree)
    x, y, z = n.split(n.new("ShaderNodeNewGeometry", 0))
    away = n.new("ShaderNodeVectorMath", "Value", {"operation": "LENGTH"}, **{"Vector": n.join(x, (z - 1.5) * 0.75, 0.0)})
    mist = n.noise(n.join(x, z, 0.0), 1.6, 6)
    shine = n.tree.nodes.new("ShaderNodeEmission")
    plug(n.tree, n.mix(away.smooth(0.0, 1.5), (0.55, 1.0, 0.9), (0.03, 0.42, 0.45)), shine.inputs[0])
    plug(n.tree, away.smooth(2.2, 0.0) * (mist * 1.2 + 0.4) * 3.2 + 0.08, shine.inputs[1])
    kit._finish(glow, shine.outputs[0])
    kit.shape("glow", [(-3, FAR + 4.5, -0.5), (3, FAR + 4.5, -0.5), (3, FAR + 4.5, 5), (-3, FAR + 4.5, 5)], [(0, 1, 2, 3)], glow)
    for side in (-1, 1):
        kit.box((0.4, 4.4, 4.8), (side * 1.9, FAR + 2.6, 0), stone["wall"], bevel=0)
    kit.box((4.4, 4.4, 0.3), (0, FAR + 2.6, 4.0), stone["wall"], bevel=0)
    kit.panel((0, FAR - 0.1, 1.9), (0, 0, 1.0), 2.2, 2.9, "#45d8cc", 75, kind="lamp")
    for x in (-0.95, -0.6, 0.62, 0.97):
        kit.tube([(x, FAR + 0.3, 1.1 if abs(x) < 0.7 else 0), (x + (0.05 if abs(x) < 0.7 else 0), FAR + 0.3, 3.4)], 0.028, stone["iron"], sides=10)
    kit.box((2.6, 0.05, 0.06), (0, FAR + 0.3, 2.35), stone["iron"])


def _torches(kit, stone):
    iron, pitch = stone["iron"], kit.surface("pitch", "#1d1510", "#0b0806", rough=0.9, bump=1.0, sheltered=True)
    for number, (side, y) in enumerate(((-1, ARCHES[0]), (1, ARCHES[1]), (-1, ARCHES[2]), (1, ARCHES[3]))):
        x = side * (HALF - 0.5)
        foot, head = Vector((x - side * 0.05, y, 1.62)), Vector((x - side * 0.27, y, 2.14))
        kit.tube([foot, head], [0.02, 0.027], stone["oak"], sides=12)
        kit.tube([head - Vector((-side * 0.05, 0, 0.12)), head + Vector((-side * 0.02, 0, 0.05))], [0.04, 0.05], pitch, sides=14)
        for share in (0.25, 0.7):
            at = foot.lerp(head, share)
            kit.tube([(x + side * 0.05, y, at.z), at], 0.012, iron)
            kit.tube([at + Vector((math.cos(a) * 0.036, math.sin(a) * 0.036, 0)) for a in (i / 14 * math.tau for i in range(15))], 0.008, iron)
        kit.box((0.03, 0.12, 0.5), (x, y, 1.62), iron)
        indoors.fire(kit, head + Vector((0, 0, 0.01)), 0.09, 0.46, (44, 40, 36, 30)[number], count=8, seed=number + 2, spread=0.09, colour="#ffa05c")


def _overgrown(kit, stone):
    root = kit.surface("roots", "#8a6c4c", "#503a27", rough=0.85, bump=0.9, sheltered=True)
    moss = kit.surface("moss", "#6d8036", "#41521f", rough=0.95, bump=1.0, see_through=0.2, sheltered=True)
    chance = kit.chance
    top = 4.55 - SPRING

    def ceiling(x):
        return SPRING + top * math.sqrt(max(0.0, 1 - (x / HALF) ** 2))

    for number, (x, y, reach) in enumerate(((-1.35, 3.4, 1.0), (1.55, 7.7, 1.2), (-0.7, 8.4, 0.75), (1.0, 3.0, 0.6), (-1.6, 12.6, 1.3), (0.3, 13.2, 0.9))):
        for index in range(15):
            at = Vector((x + chance.gauss(0, 0.28), y + chance.gauss(0, 0.45), 0))
            at.z = ceiling(at.x) + 0.05
            long, points = reach * chance.uniform(0.35, 1.1), [at.copy()]
            for step in range(9):
                at = at + Vector((chance.gauss(0, 0.035), chance.gauss(0, 0.035), -long / 9))
                points.append(at.copy())
            thick = chance.uniform(0.008, 0.026) if index else 0.042
            kit.tube(points, [thick * (1 - 0.88 * t / 9) for t in range(10)], root, sides=8)
        for index in range(5):
            x0 = x + chance.gauss(0, 0.2)
            way = chance.choice((-1, 1))
            path = []
            for step in range(14):
                sx = max(-HALF + 0.03, min(HALF - 0.03, x0 + way * step * 0.11))
                path.append((sx, y + chance.gauss(0, 0.04) + step * 0.05 * (index - 2), ceiling(sx) - 0.03))
            kit.tube(path, [0.034 * (1 - 0.8 * t / 13) for t in range(14)], root, sides=8)
    rng = np.random.default_rng(8)
    spots = []
    for _ in range(52000):
        side = rng.choice((-1, 1))
        y = rng.uniform(NEAR + 1, FAR)
        patch = math.sin(y * 1.7 + side) + math.sin(y * 3.9 + 2 * side)
        high = abs(rng.normal(0, 0.26)) + 0.02
        if patch > 0.25 and not any(abs(y - cell) < CELL + 0.1 for cell in CELLS) and high < 0.3 * (patch + 0.5):
            spots.append((side * (HALF - 0.05 - 0.16 * max(0, 0.12 - high) * 3), y, high))
    spots = np.array(spots)
    corners = np.stack([spots + rng.normal(0, 0.017, spots.shape) for _ in range(3)], axis=1).reshape(-1, 3)
    kit.shape("moss", corners, np.arange(len(corners)).reshape(-1, 3), moss)


def _litter(kit, stone):
    def heap(x, y, wide, deep):
        return lambda t, rng: (x + rng.normal(0, wide), y + rng.normal(0, deep), max(0.0, 0.22 * math.exp(-((t * 2) ** 2)) * rng.random()))

    indoors.rubble(kit, 150, heap(2.15, 1.35, 0.28, 0.7), stone["wall"], size=(0.025, 0.24), seed=1)
    indoors.rubble(kit, 110, heap(-2.2, 7.4, 0.25, 0.6), stone["wall"], size=(0.025, 0.22), seed=2)
    indoors.rubble(kit, 90, heap(2.2, 11.6, 0.25, 0.7), stone["wall"], size=(0.03, 0.22), seed=3)
    indoors.rubble(kit, 120, lambda t, rng: (rng.uniform(-HALF + 0.1, HALF - 0.1), rng.uniform(-1, FAR), 0.0), stone["wall"], size=(0.01, 0.05), seed=4)
    iron = stone["iron"]
    for x, y, long in ((-1.15, 6.55, 1.25), (-0.95, 6.75, 0.8), (1.5, 1.85, 1.0), (1.72, 2.05, 1.5), (0.9, 11.4, 1.3)):
        high = SPRING + (4.55 - SPRING - 0.3) * math.sqrt(1 - (x / HALF) ** 2)
        indoors.chain(kit, (x, y, high), (x + 0.02, y, high - long), iron, link=0.07)
        kit.tube([(x + 0.02 + math.cos(a) * 0.09, y, high - long - 0.09 + math.sin(a) * 0.09) for a in (i / 20 * math.tau for i in range(19))], 0.014, iron, sides=10)
    indoors.chain(kit, (-HALF + 0.05, 0.4, 2.35), (-HALF + 0.05, 1.45, 2.3), iron, link=0.07, sag=0.4)
    kit.again(indoors.barrel(kit, stone["oak"], iron), (-2.2, 0.75, 0), 0.4, 0.88)
    crate = Pieces(70)
    for index in range(4):
        for face, turn in ((-0.27, 0), (0.27, 0)):
            crate.add((0.54, 0.025, 0.125), (0, face, 0.07 + index * 0.133), chamfer=0.006, rough=0.003)
            crate.add((0.025, 0.54, 0.125), (face, 0, 0.07 + index * 0.133), chamfer=0.006, rough=0.003)
        crate.add((0.13, 0.54, 0.025), ((index - 1.5) * 0.135, 0, 0.54), chamfer=0.006, rough=0.003)
    one = crate.built(kit, stone["oak"], "crate")
    one.matrix_world = Matrix.Translation((-2.15, 1.6 - 0.05, 0)) @ Matrix.Rotation(0.3, 4, "Z")
    bone = kit.surface("bone", "#cfc3a4", "#9c8d6b", rough=0.55, bump=0.4, soft=0.15, sheltered=True)
    for index, (x, y, a) in enumerate(((-1.55, 2.6, 0.4), (-1.35, 2.45, 1.7), (-1.72, 2.35, 2.6))):
        way = Vector((math.cos(a), math.sin(a), 0)) * 0.17
        kit.tube([Vector((x, y, 0.035)) + way * t for t in (-1, -0.88, -0.6, 0.6, 0.88, 1)], [0.018, 0.024, 0.012, 0.012, 0.024, 0.018], bone, sides=10)
    skull = Matrix.Translation((-1.72, 2.72, 0.03)) @ Matrix.Rotation(0.5, 4, "Z")
    black = kit.surface("hollow", "#080706", rough=1.0, sheltered=True)
    for size, at, surface, power in (((0.14, 0.18, 0.14), (0, 0, 0.085), bone, 0.95), ((0.095, 0.08, 0.085), (0, -0.07, 0.035), bone, 0.7), ((0.036, 0.03, 0.036), (-0.03, -0.088, 0.075), black, 0.9), ((0.036, 0.03, 0.036), (0.03, -0.088, 0.075), black, 0.9), ((0.018, 0.02, 0.026), (0, -0.108, 0.045), black, 0.9)):
        one = indoors.pillow(kit, size, (0, 0, 0), surface, power=power)
        one.matrix_world = skull @ Matrix.Translation(at)
