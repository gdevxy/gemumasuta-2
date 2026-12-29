"""A night club under a railway arch before anybody has come: a long bar, haze, and a few strong lights."""
import math

import numpy as np
from mathutils import Matrix, Vector

import sky
from kit import colour_of
from nodes import fresh, plug
from places import brickwork, indoors, parlour
from places.brickwork import Barrel
from places.indoors import Pieces, frame

HALF, NEAR, FAR = 4.3, -3.4, 17.5
VAULT = Barrel(HALF, 1.7, 5.3)
RIBS = (0.4, 5.0, 9.6, 14.2)
BALL = Vector((0.25, 8.3, 3.72))
BONE, AMBER, RED = "#ffd9ac", "#ff9c4a", "#ff1c0e"


def build(kit):
    sky.hang(kit, sun=20, clouds=0.2)
    use = _surfaces(kit)
    _arch(kit, use)
    _floor(kit, use)
    _bar(kit, use)
    _seats(kit, use)
    _stage(kit, use)
    _lights(kit, use)
    kit.fog(0.021, size=(2 * HALF - 0.1, FAR - NEAR - 0.2, 5.2), at=(0, (FAR + NEAR) / 2, 0.02), colour=(0.95, 0.94, 0.92), forward=0.5)
    kit.camera((0.95, -2.7, 1.5), (0.0, 10, 1.95), lens=24)
    return {"key": 1.0, "glow": 0.5, "colour": 0.85}


def _surfaces(kit):
    return {
        "brick": brickwork.bricks(kit, "arch brick", "#5c4d47", "#241e1c", rough=0.8, grime=1.0),
        "lime": brickwork.lime(kit),
        "floor": kit.surface("club floor", "#17171a", "#0d0d0f", rough=0.27, bump=0.1, grime=0.6, size=2.5, sheltered=True),
        "steel": kit.surface("club steel", "#1a1b1d", "#101112", rough=0.4, metal=0.8, bump=0.1, grime=0.4, sheltered=True),
        "alu": kit.surface("truss", "#6d6f72", "#4a4c4f", rough=0.35, metal=0.95, grime=0.5, sheltered=True),
        "black": kit.surface("stage black", "#121213", "#0a0a0b", rough=0.75, bump=0.2, sheltered=True),
        "grille": kit.surface("speaker grille", "#0f0f10", "#1c1c1d", pattern="tiles", size=0.025, rough=0.5, metal=0.5, bump=0.8, sheltered=True),
        "wood": parlour.mahogany(kit),
        "leather": parlour.leather(kit),
        "brass": parlour.brass(kit),
    }


def _arch(kit, use):
    brick, lime, long = use["brick"], use["lime"], FAR - NEAR
    for wall, seed in ((frame((-HALF, NEAR, 0), (-HALF, FAR, 0)), 2), (frame((HALF, FAR, 0), (HALF, NEAR, 0)), 3)):
        brickwork.wall(kit, wall, long, VAULT.spring, brick, lime, seed=seed)
    VAULT.lining(kit, NEAR, FAR, brick, lime, seed=4)
    ribs = Pieces(5)
    for y in RIBS:
        VAULT.rib(ribs, y, deep=0.7, thick=0.24, rings=2)
        for side in (-1, 1):
            ribs.add((0.62, 0.84, 0.16), (side * (HALF - 0.25), y, VAULT.spring - 0.02), chamfer=0.03, rough=0.004)
    ribs.built(kit, brick, "ribs")
    brickwork.wall(kit, frame((-HALF, FAR, 0), (HALF, FAR, 0)), 2 * HALF, 5.4, brick, lime, seed=6)
    kit.box((2 * HALF + 2, 0.3, 6), (0, NEAR - 0.15, 0), use["black"], bevel=0)
    for side in (-1, 1):
        kit.box((0.3, long + 2, 6), (side * (HALF + 0.6), (FAR + NEAR) / 2, 0), use["black"], bevel=0)
    pipe = use["steel"]
    for x, radius in ((2.35, 0.06), (2.55, 0.035)):
        z = VAULT.height(x) - 0.62
        kit.tube([(x, NEAR, z), (x, FAR, z)], radius, pipe, sides=16)
        for y in RIBS:
            kit.tube([(x, y, z), (x, y, z + 0.3)], 0.01, pipe)


def _floor(kit, use):
    kit.box((2 * HALF + 1, FAR - NEAR + 1, 0.3), (0, (FAR + NEAR) / 2, -0.3), use["floor"], bevel=0)
    seams = Pieces(7)
    for y in np.arange(NEAR + 0.9, FAR, 3.1):
        seams.add((2 * HALF, 0.008, 0.002), (0, y, 0.0005), chamfer=0)
    for x in (-1.45, 1.45):
        seams.add((0.008, FAR - NEAR, 0.002), (x, (FAR + NEAR) / 2, 0.0005), chamfer=0)
    parlour.crisp(seams.built(kit, use["black"], "seams"))


def _shelf_light(kit):
    """Warm light that rises behind the bottles from every board."""
    made = kit.light("shelf light", AMBER, 1.0)
    n = fresh(made.node_tree)
    x, y, z = n.split(n.new("ShaderNodeNewGeometry", 0))
    shine = n.tree.nodes.new("ShaderNodeEmission")
    plug(n.tree, n.mix(((z - 1.06) / 0.4).fract().smooth(0.0, 0.8), colour_of("#ffc182"), colour_of("#c9581c")), shine.inputs[0])
    plug(n.tree, ((z - 1.06) / 0.4).fract().smooth(0.0, 0.9, 1.5, 0.1) * (n.noise(n.join(x, y, z), 1.3) * 0.7 + 0.5), shine.inputs[1])
    kit._finish(made, shine.outputs[0])
    return made


def _bar(kit, use):
    """Along the left wall, with bottles in front of a dim light."""
    x, y0, y1 = -2.55, 1.6, 8.9
    long, middle = y1 - y0, (y0 + y1) / 2
    wall = -HALF + 0.42
    counter = Pieces(11)
    counter.add((0.5, long, 1.03), (x, middle, 0.515), chamfer=0.01)
    for index in range(int(long / 0.61)):
        for z, high in ((0.31, 0.4), (0.76, 0.4)):
            counter.add((0.03, 0.54, high), (x + 0.26, y0 + 0.31 + index * 0.61, z), chamfer=0.012)
    counter.add((0.68, long + 0.16, 0.06), (x + 0.02, middle, 1.07), chamfer=0.016)
    parlour.crisp(counter.built(kit, use["wood"], "counter"))
    kit.tube([(x + 0.42, y0, 0.2), (x + 0.42, y1, 0.2)], 0.022, use["brass"], sides=16)
    kit.tube([(x + 0.375, y0 - 0.06, 1.07), (x + 0.375, y1 + 0.06, 1.07)], 0.016, use["brass"], sides=14)
    for index in range(7):
        y = y0 + 0.3 + index * (long - 0.6) / 6
        kit.tube([(x + 0.42, y, 0.2), (x + 0.25, y, 0.2)], 0.013, use["brass"])
    back = Pieces(12)
    back.add((0.55, long, 0.98), (wall + 0.27, middle, 0.49), chamfer=0.01)
    back.add((0.6, long + 0.08, 0.04), (wall + 0.28, middle, 1.0), chamfer=0.01)
    bays = 4
    for index in range(bays + 1):
        back.add((0.36, 0.09, 1.5), (wall + 0.18, y0 + index * long / bays, 1.77), chamfer=0.01)
    back.add((0.44, long + 0.2, 0.13), (wall + 0.2, middle, 2.56), chamfer=0.025)
    parlour.crisp(back.built(kit, use["wood"], "back bar"))
    shelves = Pieces(13)
    colours, labels = ["#8a5a22", "#2b4a2c", "#5e1a14", "#b9a98a", "#6b3b16", "#22302f"], ["#b7ab8d", "#1c1a18", "#6b2018", "#8f7a45"]
    for bay in range(bays):
        start, end = y0 + bay * long / bays + 0.05, y0 + (bay + 1) * long / bays - 0.05
        kit.box((0.02, end - start, 1.48), (wall + 0.01, (start + end) / 2, 1.02), _shelf_light(kit), bevel=0)
        for level in (1.44, 1.84, 2.24):
            shelves.add((0.28, end - start, 0.02), (wall + 0.16, (start + end) / 2, level), chamfer=0.003)
        for level in (1.02, 1.452, 1.852, 2.252):
            for row in (0.11, 0.22):
                y = start + 0.06
                while y < end - 0.05:
                    if kit.chance.random() < 0.88:
                        form = kit.chance.choice(["round", "round", "squat", "tall", "bell"])
                        kit.again(indoors.bottle(kit, form, kit.chance.choice(colours), kit.chance.choice(labels)), (wall + row + kit.chance.uniform(-0.012, 0.012), y, level), kit.chance.uniform(0, 6), 0.68 if level > 2.2 else 0.95)
                    y += kit.chance.uniform(0.085, 0.13)
        kit.panel((wall + 0.42, (start + end) / 2, 1.8), (0, (start + end) / 2, 0.9), end - start, 1.3, AMBER, 7)
    parlour.crisp(shelves.built(kit, use["steel"], "shelves"))
    stool = kit.model("club stool", lambda: [
        kit.turned([(0.21, 0), (0.215, 0.006), (0.2, 0.018), (0.04, 0.035), (0.026, 0.06), (0.026, 0.7), (0.12, 0.735), (0.12, 0.745)], (0, 0, 0), use["steel"], sides=36),
        kit.turned([(0.17, 0.745), (0.195, 0.755), (0.2, 0.79), (0.19, 0.825), (0.09, 0.836), (0.002, 0.834)], (0, 0, 0), use["leather"], sides=36),
        kit.tube([(math.cos(a) * 0.16, math.sin(a) * 0.16, 0.28) for a in np.linspace(0, math.tau, 25)], 0.009, use["brass"], sides=8)])
    for index in range(8):
        kit.again(stool, (x + 0.78 + kit.chance.uniform(-0.04, 0.04), y0 + 0.5 + index * 0.9, 0), index * 1.3)
    for index, y in enumerate((2.0, 2.25, 4.1, 6.2, 6.4, 8.2)):
        kit.again(indoors.goblet(kit, *(("tumbler", "#7a3c14"), ("stem", "#4a070c"))[index % 2]), (x + 0.12 * (index % 2), y, 1.1), index)
    for y in (2.6, 5.2, 7.8):
        _pendant(kit, use, (x + 0.05, y, 2.15), 11)


def _pendant(kit, use, at, watts):
    shade = kit.model("club pendant", lambda: [
        indoors.hoop(kit, [(0.13, 0), (0.133, 0.004), (0.125, 0.1), (0.06, 0.19), (0.03, 0.24), (0.02, 0.24), (0.05, 0.185), (0.117, 0.1), (0.125, 0.002)], (0, 0, 0), use["brass"], sides=36),
        kit.turned([(0.002, 0.0), (0.03, 0.012), (0.042, 0.045), (0.03, 0.08), (0.016, 0.12)], (0, 0, 0), kit.light("club bulb", "#ffbe78", 24), sides=18)])
    kit.again(shade, at)
    kit.tube([Vector(at) + Vector((0, 0, 0.23)), (at[0], at[1], VAULT.height(at[0]))], 0.005, use["steel"])
    kit.lamp(Vector(at) + Vector((0, 0, -0.05)), "#ffab62", watts, size=0.05, always=True)


def _seats(kit, use):
    """Low benches in the bays on the right, each with a table and a candle."""
    leather, x = use["leather"], HALF - 0.55
    for index, y in enumerate((2.7, 7.3, 11.9)):
        long = 3.3
        shell = Pieces(20 + index)
        shell.add((0.12, long, 1.16), (HALF - 0.12, y, 0.58), chamfer=0.02)
        shell.add((0.78, long, 0.2), (x - 0.02, y, 0.1), chamfer=0.02)
        for side in (-1, 1):
            shell.add((0.82, 0.09, 0.72), (x, y + side * (long / 2 + 0.02), 0.36), chamfer=0.03)
        parlour.crisp(shell.built(kit, use["wood"], "bench"))
        for part in range(3):
            middle = y + (part - 1) * long / 3
            place = Matrix.Translation((HALF - 0.23, middle, 0.44)) @ Matrix.Rotation(-math.pi / 2, 4, "Z") @ Matrix.Rotation(math.radians(-7), 4, "X")
            for one in parlour.padded(kit, long / 3 - 0.01, 0.68, 0.17, leather, buttons=(5, 3), square=9, steps=70):
                one.matrix_world = place
            indoors.pillow(kit, (0.66, long / 3 - 0.01, 0.24), (x - 0.06, middle, 0.33), leather, power=0.3)
        for way in (-0.75, 0.75):
            table = kit.model("club table", lambda: [kit.turned([(0.29, 0.69), (0.3, 0.695), (0.3, 0.715), (0.292, 0.72), (0.001, 0.72)], (0, 0, 0), use["wood"], sides=48),
                                                     kit.turned([(0.302, 0.698), (0.305, 0.705), (0.302, 0.712)], (0, 0, 0), use["brass"], sides=48),
                                                     kit.turned([(0.2, 0), (0.2, 0.012), (0.04, 0.03), (0.026, 0.06), (0.026, 0.69)], (0, 0, 0), use["steel"], sides=28)])
            spot = Vector((x - 0.72, y + way, 0))
            kit.again(table, spot)
            glass = kit.glass("candle glass", (0.9, 0.5, 0.3), 0.05)
            kit.turned([(0.034, 0), (0.038, 0.004), (0.042, 0.09), (0.04, 0.09), (0.035, 0.008)], spot + Vector((0, 0, 0.721)), glass, sides=24)
            indoors.candle(kit, spot + Vector((0, 0, 0.726)), 0.035, wide=0.024, watts=2.6, seed=index)
            kit.again(indoors.goblet(kit, "stem", "#4a070c"), spot + Vector((0.08, 0.14, 0.721)), way)


def _stage(kit, use):
    """A low platform at the end, the desk on it and the loudspeakers beside it."""
    y = FAR - 2.6
    kit.box((5.0, 4.4, 0.42), (0, y + 0.6, 0), use["black"], bevel=0.02)
    kit.box((5.04, 0.03, 0.05), (0, y - 1.61, 0.36), use["steel"], bevel=0.004)
    desk = Pieces(31)
    desk.add((2.3, 0.75, 0.05), (0, y, 1.45), chamfer=0.01)
    desk.add((2.2, 0.06, 1.0), (0, y - 0.32, 0.93), chamfer=0.01)
    for x in (-0.68, 0.68):
        desk.add((0.44, 0.36, 0.09), (x, y, 1.52), chamfer=0.012)
    desk.add((0.34, 0.38, 0.11), (0, y, 1.53), chamfer=0.012)
    parlour.crisp(desk.built(kit, use["steel"], "desk"))
    for x in (-0.68, 0.68):
        kit.turned([(0.15, 0), (0.15, 0.012), (0.001, 0.013)], (x - 0.04, y, 1.565), use["black"], sides=40)
    for side in (-1, 1):
        x = side * 2.95
        for level, high in enumerate((0.95, 0.95, 0.72)):
            z = 0.02 + (0, 0.96, 1.92)[level]
            box = Pieces(40 + level)
            wide = 0.95 if level < 2 else 0.8
            box.add((wide, 0.85, high), (x, y - 0.9, z + high / 2), chamfer=0.02)
            parlour.crisp(box.built(kit, use["black"], "loudspeaker"))
            kit.box((wide - 0.1, 0.02, high - 0.1), (x, y - 1.335, z + 0.05), use["grille"], bevel=0.004)
            r = 0.36 if level < 2 else 0.24
            kit.turned([(r, 0), (r + 0.012, 0.012), (r - 0.02, 0.02), (r - 0.05, -0.03), (0.13, -0.1), (0.12, -0.06), (0.001, -0.03)], (x, y - 1.35, z + high * 0.5), use["steel"], turn=(math.pi / 2, 0, 0), sides=48)


def _can(kit, use, at, aim, colour, watts, *, open=0.5, lens=30.0, size=0.06):
    """A lamp in its housing that hangs from the truss and throws a beam into the haze."""
    at, aim = Vector(at), Vector(aim)
    way = (aim - at).normalized()
    lay = way.to_track_quat("Z", "Y").to_matrix().to_4x4()
    body = kit.model("can", lambda: [kit.turned([(0.05, -0.26), (0.085, -0.22), (0.1, -0.02), (0.108, 0.0), (0.108, 0.03), (0.096, 0.03), (0.094, -0.005)], (0, 0, 0), use["steel"], sides=28)])
    glow = kit.model(f"lens {colour}", lambda: [kit.turned([(0.092, 0.0), (0.05, 0.012), (0.001, 0.016)], (0, 0, 0), kit.light(f"lens {colour}", colour, lens), sides=24)])
    for model in (body, glow):
        for one in kit.again(model, (0, 0, 0)):
            one.matrix_world = Matrix.Translation(at) @ lay
            one.visible_shadow = False
    for side in (-1, 1):
        kit.tube([at + Vector((side * 0.12, 0, -0.02)), at + Vector((side * 0.12, 0, 0.2)), at + Vector((0, 0, 0.22))], 0.008, use["steel"], sides=6)
    kit.lamp(at + way * 0.05, colour, watts, size=size, aim=aim, open=open, always=True).visible_glossy = False


def _truss(kit, use, y, z, half):
    parts, size = [], 0.14
    for dy in (-size, size):
        for dz in (-size, size):
            parts.append(kit.tube([(-half, y + dy, z + dz), (half, y + dy, z + dz)], 0.022, use["alu"], sides=10))
    count = int(half * 2 / 0.3)
    for index in range(count):
        a, b = -half + index * 0.3, -half + (index + 1) * 0.3
        flip = 1 if index % 2 else -1
        for dy in (-size, size):
            kit.tube([(a, y + dy, z - size * flip), (b, y + dy, z + size * flip)], 0.009, use["alu"], sides=6)
        for dz in (-size, size):
            kit.tube([(a, y - size * flip, z + dz), (b, y + size * flip, z + dz)], 0.009, use["alu"], sides=6)
    for x in (-half * 0.7, half * 0.7):
        kit.tube([(x, y, z), (x, y, VAULT.height(x))], 0.008, use["steel"])


def _lights(kit, use):
    _truss(kit, use, 6.6, 4.05, 2.35)
    _truss(kit, use, 13.4, 4.05, 2.35)
    for x, aim in ((-2.0, (-2.9, 3.2, 0)), (-1.0, (-1.3, 3.4, 0)), (0.0, (0.0, 3.6, 0)), (1.0, (1.3, 3.4, 0)), (2.0, (2.9, 3.2, 0))):
        _can(kit, use, (x, 13.4, 3.78), aim, BONE, 1500 if x else 2100, open=0.2)
    _can(kit, use, (0.45, 6.6, 3.78), (0.1, 6.9, 0), BONE, 900, open=0.42)
    for x in (-1.6, 1.6):
        _can(kit, use, (x, 16.9, 0.62), (x * 1.25, 16.6, 4.5), RED, 130, open=0.9, lens=12.0)
    _can(kit, use, (-1.5, 6.6, 3.78), BALL, BONE, 700, open=0.16)
    _ball(kit, use, BALL, 0.36)
    for y in RIBS[1:3]:
        for side in (-1, 1):
            foot = Vector((side * (HALF - 0.95), y, 0.12 if side > 0 else 2.75))
            kit.lamp(foot, AMBER, 38, size=0.08, aim=(side * (HALF - 0.5), y, 5.0), open=1.5, always=True).visible_glossy = False
            kit.marks.pop()


def _ball(kit, use, at, radius):
    """A ball of small mirrors."""
    tiles = Pieces(51)
    rows = 26
    for row in range(1, rows):
        polar = row / rows * math.pi
        count = max(4, round(2 * rows * math.sin(polar)))
        for index in range(count):
            a = index / count * math.tau
            out = Vector((math.sin(polar) * math.cos(a), math.sin(polar) * math.sin(a), math.cos(polar)))
            tiles.add((radius * math.pi / rows * 0.93, radius * math.pi / rows * 0.93, 0.006), at + out * radius, None, (out + Vector(tiles.rng.normal(0, 0.012, 3))).to_track_quat("Z", "Y"), chamfer=0.001)
    parlour.crisp(tiles.built(kit, kit.surface("mirrors", "#d9d6cf", "#c4c1ba", rough=0.05, metal=1.0, bump=0.0, grime=0.0, sheltered=True), "mirror ball"))
    kit.boulder(radius * 0.985, use["black"], detail=4, rugged=0).location = at
    kit.tube([at + Vector((0, 0, radius)), (at.x, at.y, VAULT.crown - 0.4)], 0.008, use["steel"])
