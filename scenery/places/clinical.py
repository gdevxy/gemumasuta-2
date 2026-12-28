"""A laboratory of a corporation: somebody floats in a tank, between glass walls, screens and white cabinets."""
import math
from random import Random

import bpy
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw

import sky
from kit import colour_of
from nodes import fresh, plug
from places import indoors
from places.indoors import Pieces

HALF, NEAR, FAR, HIGH = 5.6, -3.2, 10.8, 3.6
TANK = Vector((0.0, 5.6, 0.0))
CYAN, AMBER = "#3fd8ee", "#ff9a3c"


def build(kit):
    sky.hang(kit, sun=0)
    made = _surfaces(kit)
    _shell(kit, made)
    _tank(kit, made)
    _theatre(kit, made)
    _cabinets(kit, made)
    _back(kit, made)
    _foreground(kit, made)
    kit.camera((0.55, -2.75, 1.5), (-0.12, 7, 1.78), lens=23)
    return {"key": 5.2, "glow": 0.35, "colour": 1.05}


def _surfaces(kit):
    return {
        "white": kit.surface("lacquer", "#e4e9ec", "#d9dfe3", rough=0.24, bump=0.04, grime=0.0, sheltered=True),
        "wall": kit.surface("wall panel", "#dae0e4", "#cbd3d8", rough=0.38, bump=0.05, grime=0.05, sheltered=True),
        "grey": kit.surface("grey panel", "#7b868d", "#606a71", rough=0.35, bump=0.08, grime=0.2, sheltered=True),
        "dark": kit.surface("dark polymer", "#20262b", "#14181c", rough=0.32, bump=0.1, grime=0.2, sheltered=True),
        "steel": kit.surface("brushed steel", "#c3cacf", "#b3bbc0", rough=0.24, metal=1.0, bump=0.05, grime=0.05, sheltered=True),
        "floor": kit.surface("resin floor", "#c3ccd1", "#b4bdc3", pattern="tiles", size=2.0, rough=0.12, bump=0.03, grime=0.2, sheltered=True),
        "cable": kit.surface("cable", "#17191c", "#0e1012", rough=0.45, sheltered=True),
        "amber": kit.surface("warning paint", "#e07b1c", "#b85e10", rough=0.4, grime=0.3, sheltered=True),
        "glass": kit.glass("partition", (0.86, 0.95, 0.95), 0.015),
        "cloth": kit.surface("mattress", "#5f7f8c", "#486470", rough=0.6, bump=0.2, sheltered=True),
    }


def _shell(kit, made):
    middle, long = (NEAR + FAR) / 2, FAR - NEAR
    kit.box((2 * HALF + 0.6, long + 0.6, 0.3), (0, middle, -0.3), made["floor"], bevel=0)
    kit.box((2 * HALF + 0.6, long + 0.6, 0.3), (0, middle, HIGH + 0.12), made["grey"], bevel=0)
    kit.box((2 * HALF + 0.6, 0.3, HIGH + 0.3), (0, NEAR - 0.15, 0), made["wall"], bevel=0)
    for side in (-1, 1):
        kit.box((0.3, long, HIGH + 0.3), (side * (HALF + 0.17), middle, 0), made["dark"], bevel=0)
    panels, plinth, strips = Pieces(2), Pieces(3), kit.light("cool strip", "#cfeeff", 5)
    for side in (-1, 1):
        for index in range(12):
            y = NEAR + 0.6 + index * 1.2
            for z, high in ((0.62, 0.92), (1.62, 1.02), (2.66, 1.0)):
                panels.add((0.06, 1.185, high - 0.012), (side * (HALF - 0.01), y, z), chamfer=0.012)
        plinth.add((0.09, long, 0.14), (side * (HALF - 0.03), middle, 0.07), chamfer=0.01)
        kit.box((0.02, long, 0.035), (side * (HALF - 0.06), middle, 3.2), strips, bevel=0)
        plinth.add((0.16, long, 0.05), (side * (HALF - 0.06), middle, 3.27), chamfer=0.01)
    plinth.built(kit, made["dark"], "plinth")
    grid = Pieces(4)
    lit = kit.light("ceiling light", "#e2f4ff", 3.6)
    for column in range(9):
        for row in range(12):
            x, y = (column - 4) * 1.2, NEAR + 0.6 + row * 1.2
            if math.hypot(x - TANK.x, y - TANK.y) < 1.5:
                continue
            if column in (1, 7) or column == 4 and row in (1, 3, 4):
                kit.box((1.02, 1.02, 0.02), (x, y, HIGH + 0.01), lit, bevel=0)
                kit.panel((x, y, HIGH - 0.03), (x, y, 0), 1.0, 1.0, "#eaf5ff", 34)
                kit.mark("lamp", (x, y, HIGH), 0.5)
                for dx, dy, wide, deep in ((-0.54, 0, 0.06, 1.14), (0.54, 0, 0.06, 1.14), (0, -0.54, 1.02, 0.06), (0, 0.54, 1.02, 0.06)):
                    grid.add((wide, deep, 0.05), (x + dx, y + dy, HIGH), chamfer=0.006)
            else:
                grid.add((1.185, 1.185, 0.04), (x, y, HIGH + 0.02), chamfer=0.01)
                if (column * 5 + row * 3) % 7 == 0:
                    for index in range(9):
                        grid.add((0.5, 0.018, 0.02), (x, y - 0.2 + index * 0.05, HIGH - 0.005), chamfer=0.003)
    kit.panel((0, middle, 2.3), (0, middle, 5), 9.0, 12.0, "#e6f3ff", 130)
    panels.built(kit, made["wall"], "wall panels")
    grid.built(kit, made["white"], "ceiling")
    for x in (-1.75, 1.75):
        kit.box((0.09, 6.2, 0.003), (x, 0.0, 0.0), made["amber"], bevel=0)
    kit.box((0.05, 6.2, 0.003), (-1.62, 0.0, 0.0), made["dark"], bevel=0)
    kit.box((0.05, 6.2, 0.003), (1.62, 0.0, 0.0), made["dark"], bevel=0)
    ring = indoors.hoop(kit, [(1.72, 0), (1.72, 0.003), (1.62, 0.003), (1.62, 0)], TANK, made["amber"], sides=96)
    ring.name = "warning ring"
    for x, z, thick in ((-2.9, 3.34, 0.06), (-2.74, 3.36, 0.035), (2.95, 3.34, 0.075), (2.76, 3.36, 0.03)):
        kit.tube([(x, NEAR, z), (x, FAR, z)], thick, made["steel"], sides=20)
        for index in range(6):
            kit.turned([(thick + 0.012, 0), (thick + 0.012, 0.06)], (x, NEAR + 1.1 + index * 2.4, z), made["dark"], turn=(-math.pi / 2, 0, 0), sides=24)


def _tank(kit, made):
    x, y, _ = TANK
    base = [(1.38, 0), (1.42, 0.02), (1.42, 0.12), (1.36, 0.16), (1.16, 0.18), (1.12, 0.22), (1.12, 0.48), (1.16, 0.52), (1.16, 0.6), (1.1, 0.64), (0.92, 0.65), (0.9, 0.6)]
    kit.turned(base, TANK, made["white"], sides=96)
    indoors.hoop(kit, [(1.125, 0.3), (1.135, 0.3), (1.135, 0.42), (1.125, 0.42)], TANK, made["dark"], sides=96)
    indoors.hoop(kit, [(1.0, 0.645), (1.03, 0.66), (1.03, 0.68), (0.97, 0.69), (0.94, 0.66)], TANK, kit.light("tank ring", CYAN, 9), sides=96)
    indoors.hoop(kit, [(1.43, 0.05), (1.434, 0.05), (1.434, 0.08), (1.43, 0.08)], TANK, kit.light("foot ring", CYAN, 6), sides=96)
    top = 2.82
    kit.turned([(0.9, top + 0.02), (0.94, top - 0.02), (1.08, top), (1.12, top + 0.04), (1.12, top + 0.2), (1.05, top + 0.27), (0.8, top + 0.31), (0.78, top + 0.42), (0.6, top + 0.46), (0.58, HIGH + 0.1)], TANK, made["white"], sides=96)
    indoors.hoop(kit, [(0.97, top - 0.03), (1.0, top - 0.035), (1.0, top - 0.01), (0.97, top - 0.01)], TANK, kit.light("tank ring", CYAN, 9), sides=96)
    indoors.hoop(kit, [(1.125, top + 0.08), (1.135, top + 0.08), (1.135, top + 0.16), (1.125, top + 0.16)], TANK, made["dark"], sides=96)
    indoors.hoop(kit, [(0.93, 0.62), (0.93, top + 0.05)], TANK, kit.glass("tank glass", (0.86, 0.97, 0.98), 0.012), sides=96, closed=False)
    _liquid(kit, top)
    _sleeper(kit, made, top)
    clamps = Pieces(5)
    for index in range(6):
        a = index / 6 * math.tau + math.pi / 6
        turn = Matrix.Rotation(a, 3, "Z")
        for z, high in ((0.68, 0.24), (top - 0.02, 0.22)):
            clamps.add((0.07, 0.12, high), TANK + Vector((math.cos(a) * 1.0, math.sin(a) * 1.0, z)), None, turn, chamfer=0.018)
    clamps.built(kit, made["steel"], "clamps")
    for index in range(10):
        a = index / 10 * math.tau + 0.2
        out = Vector((math.cos(a), math.sin(a), 0))
        kit.tube([TANK + out * 0.86 + Vector((0, 0, top + 0.3)), TANK + out * 0.98 + Vector((0, 0, top + 0.46)), TANK + out * 0.9 + Vector((0, 0, top + 0.66)), TANK + out * 0.72 + Vector((0, 0, HIGH + 0.1))], 0.034 if index % 3 else 0.055, made["cable"] if index % 3 else made["steel"], sides=14)
    for side, reach in ((-1, 2.2), (1, 2.3)):
        for index in range(3):
            start = TANK + Vector((side * 1.35, -0.2 + index * 0.16, 0.07))
            kit.tube([start, start + Vector((side * 0.3, 0.1, -0.03)), start + Vector((side * (reach - 1.2), 0.5 + index * 0.05, -0.035)), start + Vector((side * (reach + 1.2), 0.9 + index * 0.1, -0.035))], 0.028, made["cable"], sides=12)
    a = -math.pi / 2 + 0.42
    stand = TANK + Vector((math.cos(a) * 1.42, math.sin(a) * 1.42, 0))
    kit.beam(stand, stand + Vector((0, 0, 0.98)), (0.1, 0.06), made["steel"])
    screen = indoors.sheet(kit, stand + Vector((0.02, -0.06, 1.12)), 0.52, 0.34, _screen(kit, "tank panel", 4), turn=(math.radians(62), 0, 0.2))
    kit.box((0.56, 0.37, 0.025), (0, 0, 0), made["dark"]).matrix_world = Matrix.Translation(screen.location) @ screen.rotation_euler.to_matrix().to_4x4() @ Matrix.Translation((0, 0, -0.03))
    kit.lamp(TANK + Vector((0, 0, 0.8)), CYAN, 34, size=0.3, always=True)
    kit.lamp(TANK + Vector((0, 0, top - 0.14)), "#b8f4ff", 42, size=0.3, always=True)
    kit.mark("neon", TANK + Vector((0, -0.95, 0.67)), 0.9)


def _liquid(kit, top):
    """Murky enough for the light to show in it."""
    made = bpy.data.materials.new("liquid")
    tree = made.node_tree
    tree.nodes.clear()
    scatter, shine, absorb, both, all_ = (tree.nodes.new(f"ShaderNode{one}") for one in ("VolumeScatter", "Emission", "VolumeAbsorption", "AddShader", "AddShader"))
    scatter.inputs["Color"].default_value, scatter.inputs["Density"].default_value, scatter.inputs["Anisotropy"].default_value = (0.45, 0.95, 1.0, 1), 0.3, 0.3
    shine.inputs[0].default_value, shine.inputs[1].default_value = (*colour_of("#1fb4cf"), 1), 0.09
    absorb.inputs["Color"].default_value, absorb.inputs["Density"].default_value = (0.35, 0.9, 0.95, 1), 0.28
    tree.links.new(scatter.outputs[0], both.inputs[0])
    tree.links.new(shine.outputs[0], both.inputs[1])
    tree.links.new(both.outputs[0], all_.inputs[0])
    tree.links.new(absorb.outputs[0], all_.inputs[1])
    out = tree.nodes.new("ShaderNodeOutputMaterial")
    tree.links.new(all_.outputs[0], out.inputs["Volume"])
    kit.turned([(0.915, 0.66), (0.915, top - 0.02)], TANK, made, sides=64, smooth=False)
    bubble = kit.model("bubble", lambda: kit.boulder(0.009, kit.light("bubble", "#c9f8ff", 1.6), detail=2, rugged=0))
    for _ in range(170):
        a, r = kit.chance.uniform(0, math.tau), 0.85 * math.sqrt(kit.chance.random())
        kit.again(bubble, TANK + Vector((math.cos(a) * r, math.sin(a) * r, kit.chance.uniform(0.75, top - 0.05))), scale=kit.chance.uniform(0.25, 1.1))


def _sleeper(kit, made, top):
    """A body, drifting upright with hanging arms, breathing through a mask."""
    joints = {
        "hip": ((0, 0, 1.42), 0.125), "belly": ((0, -0.01, 1.58), 0.122), "chest": ((0, 0.0, 1.78), 0.172), "collar": ((0, 0.02, 1.93), 0.085), "neck": ((0, 0.01, 2.01), 0.062), "jaw": ((0, -0.03, 2.1), 0.088), "head": ((0, -0.01, 2.2), 0.125), "crown": ((0, 0.005, 2.28), 0.1),
    }
    bones = [("hip", "belly"), ("belly", "chest"), ("chest", "collar"), ("collar", "neck"), ("neck", "jaw"), ("jaw", "head"), ("head", "crown")]
    for name, side in (("l", -1), ("r", 1)):
        joints.update({
            f"{name}shoulder": ((side * 0.2, 0.02, 1.88), 0.078), f"{name}elbow": ((side * 0.3, 0.03 if side > 0 else 0.0, 1.62), 0.05), f"{name}wrist": ((side * (0.29 if side > 0 else 0.33), -0.12, 1.41), 0.031), f"{name}hand": ((side * (0.28 if side > 0 else 0.34), -0.17, 1.32), 0.042), f"{name}finger": ((side * 0.29, -0.18, 1.24), 0.013),
            f"{name}thigh": ((side * 0.095, -0.01, 1.35), 0.108), f"{name}knee": ((side * 0.125, -0.09 if side > 0 else -0.05, 0.98 if side > 0 else 0.96), 0.062), f"{name}calf": ((side * 0.125, 0.0, 0.82), 0.066), f"{name}ankle": ((side * 0.115, 0.05, 0.64), 0.038), f"{name}toe": ((side * 0.125, -0.04, 0.55), 0.024),
        })
        bones += [("collar", f"{name}shoulder"), (f"{name}shoulder", f"{name}elbow"), (f"{name}elbow", f"{name}wrist"), (f"{name}wrist", f"{name}hand"), (f"{name}hand", f"{name}finger"), ("hip", f"{name}thigh"), (f"{name}thigh", f"{name}knee"), (f"{name}knee", f"{name}calf"), (f"{name}calf", f"{name}ankle"), (f"{name}ankle", f"{name}toe")]
    names = list(joints)
    mesh = bpy.data.meshes.new("sleeper")
    mesh.from_pydata([joints[name][0] for name in names], [(names.index(a), names.index(b)) for a, b in bones], [])
    skin = kit.surface("pale skin", "#857d78", "#6a6460", rough=0.45, bump=0.1, grime=0.1, soft=0.3, sheltered=True)
    one = kit._place("sleeper", mesh, skin, TANK + Vector((0, 0, 0.22)), 0.0)
    one.modifiers.new("flesh", "SKIN").use_smooth_shade = True
    for index, name in enumerate(names):
        radius = joints[name][1]
        flat = 0.74 if name in ("hip", "belly", "chest", "collar") else 1.0
        mesh.skin_vertices[0].data[index].radius = (radius, radius * flat) if flat != 1 else (radius, radius)
    mesh.skin_vertices[0].data[0].use_root = True
    smooth = one.modifiers.new("smooth", "SUBSURF")
    smooth.levels = smooth.render_levels = 3
    there = TANK + Vector((0, 0, 0.22))
    kit.turned([(0.03, 0), (0.05, 0.02), (0.055, 0.05), (0.035, 0.075)], there + Vector((0, -0.075, 2.1)), made["dark"], turn=(math.pi / 2 + 0.3, 0, 0), sides=20)
    kit.tube([there + Vector(at) for at in ((0, -0.15, 2.1), (0.08, -0.26, 2.06), (0.24, -0.2, 2.16), (0.36, 0.0, 2.36), (0.38, 0.1, 2.62))], 0.018, made["dark"], sides=12)
    for index, (x, z) in enumerate(((-0.05, 1.86), (0.06, 1.74), (-0.09, 1.66), (0.04, 1.5))):
        side = -1 if index % 2 else 1
        kit.tube([there + Vector((x, 0.1, z)), there + Vector((x * 2, 0.3, z + 0.12)), there + Vector((side * 0.3, 0.42, z + 0.4)), there + Vector((side * 0.25, 0.4, 2.7))], 0.009, made["cable"], sides=8)


def _screen(kit, name, seed):
    chance = Random(seed)
    wide, high = 640, 400
    page = Image.new("RGB", (wide, high), "#04151c")
    draw = ImageDraw.Draw(page)
    cyan, pale, amber, dim = "#46dcf2", "#c9f6ff", "#ffab4d", "#0f4656"
    for x in range(0, wide, 32):
        draw.line((x, 0, x, high), fill="#07232d")
    for y in range(0, high, 32):
        draw.line((0, y, wide, y), fill="#07232d")
    draw.rectangle((0, 0, wide, 34), fill=dim)
    draw.text((12, 6), ("ORVENTIS  BIO", "VITALS", "SEQUENCE", "NEURAL LINK", "SUBJECT 09")[seed % 5], fill=pale, font=indoors.font(20))
    draw.text((wide - 90, 8), f"{chance.randint(10, 99)}.{chance.randint(10, 99)}", fill=amber, font=indoors.font(18))
    kind = seed % 3
    if kind == 0:
        for row in range(4):
            points = []
            for x in range(16, 430, 4):
                beat = (x + row * 37) % 96
                rise = -34 if 40 < beat < 46 else 20 if 46 <= beat < 52 else chance.uniform(-3, 3)
                points.append((x, 80 + row * 82 + rise))
            draw.line(points, fill=(cyan, amber, pale, cyan)[row], width=3)
            draw.text((460, 58 + row * 82), str(chance.randint(38, 142)), fill=(cyan, amber, pale, cyan)[row], font=indoors.font(44))
    elif kind == 1:
        for index in range(40):
            y = 50 + index * 8.4
            shift = math.sin(index * 0.42) * 70
            draw.ellipse((150 + shift - 5, y - 5, 150 + shift + 5, y + 5), fill=cyan)
            draw.ellipse((150 - shift - 5, y - 5, 150 - shift + 5, y + 5), fill=amber)
            draw.line((150 + shift, y, 150 - shift, y), fill=dim, width=2)
        for row in range(15):
            draw.rectangle((330, 56 + row * 22, 330 + chance.randint(40, 280), 66 + row * 22), fill=cyan if chance.random() < 0.8 else amber)
    else:
        for ring in range(6):
            draw.arc((60 + ring * 18, 70 + ring * 18, 340 - ring * 18, 350 - ring * 18), chance.randint(0, 180), chance.randint(200, 360), fill=cyan if ring % 2 else pale, width=7)
        for index in range(14):
            tall = chance.randint(20, 240)
            draw.rectangle((380 + index * 17, 350 - tall, 391 + index * 17, 350), fill=amber if index == 9 else cyan)
    return indoors.picture(kit, name, page, glow=2.6)


def _monitor(kit, made, name, seed, at, wide, turn):
    """A thin screen, `at` is its middle and `turn` the way it looks."""
    move = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z")
    high = wide * 0.625
    kit.box((wide + 0.05, 0.035, high + 0.05), (0, 0, 0), made["dark"]).matrix_world = move @ Matrix.Translation((0, 0.022, -high / 2 - 0.025))
    one = indoors.sheet(kit, (0, 0, 0), wide, high, _screen(kit, name, seed))
    one.matrix_world = move @ Matrix.Rotation(math.pi / 2, 4, "X")
    return move


def _theatre(kit, made):
    """On the left, behind glass: a table to be operated on, below a lamp and between robot arms."""
    glass, steel = made["glass"], Pieces(6)
    x = -3.05
    for y0, y1 in ((-0.4, 1.7), (1.7, 3.8), (3.8, 5.9), (7.4, 9.5)):
        kit.box((0.02, y1 - y0 - 0.05, 2.9), (x, (y0 + y1) / 2, 0.14), glass, bevel=0)
        kit.box((0.006, y1 - y0 - 0.06, 0.1), (x + 0.013, (y0 + y1) / 2, 1.32), made["white"], bevel=0)
        kit.box((0.006, y1 - y0 - 0.06, 0.025), (x + 0.013, (y0 + y1) / 2, 1.24), made["amber"], bevel=0)
    for y in (-0.4, 1.7, 3.8, 5.9, 7.4, 9.5):
        steel.add((0.07, 0.05, 3.2), (x, y, 1.6), chamfer=0.008)
    for z, high in ((0.07, 0.14), (3.1, 0.1)):
        steel.add((0.09, 11.2, high), (x, 5.2, z), chamfer=0.01)
    steel.built(kit, made["steel"], "partition frame")
    at = Vector((-4.35, 3.0, 0))
    bed = Pieces(7)
    bed.add((0.5, 0.9, 0.1), at + Vector((0, 0, 0.05)), chamfer=0.02)
    bed.add((0.28, 0.42, 0.62), at + Vector((0, 0, 0.4)), chamfer=0.03)
    bed.add((0.74, 2.05, 0.09), at + Vector((0, 0, 0.78)), chamfer=0.025)
    bed.built(kit, made["white"], "operating table")
    for index, (y, long) in enumerate(((-0.72, 0.5), (-0.1, 0.68), (0.64, 0.74))):
        indoors.pillow(kit, (0.7, long, 0.12), at + Vector((0, y, 0.88)), made["cloth"], power=0.3)
    kit.lamp(at + Vector((0, 0.1, 2.45)), "#f2fbff", 120, size=0.25, aim=at + Vector((0, 0, 0.8)), open=1.5, always=True)
    dish = at + Vector((0.05, 0.0, 2.5))
    kit.turned([(0.02, 0.1), (0.1, 0.09), (0.36, 0.05), (0.38, 0.0), (0.36, 0.0), (0.33, 0.03)][::-1], dish, made["white"], sides=48)
    for index in range(7):
        a = index / 6 * math.tau
        r = 0.22 if index < 6 else 0
        kit.turned([(0.07, 0), (0.075, 0.01), (0.07, 0.03)], dish + Vector((math.cos(a) * r, math.sin(a) * r, -0.004)), kit.light("theatre lamp", "#eefaff", 14), sides=20)
    kit.tube([dish + Vector((0, 0, 0.09)), dish + Vector((0, 0, 0.3)), dish + Vector((-0.5, 0.3, 0.55)), dish + Vector((-0.5, 0.3, 1.1))], 0.03, made["steel"], sides=14)
    _robot(kit, made, at + Vector((-0.55, 1.25, 0)), at + Vector((0, 0.35, 1.05)))
    _robot(kit, made, at + Vector((0.72, 1.35, 0)), at + Vector((0.12, -0.2, 1.12)))
    _monitor(kit, made, "theatre screen", 5, (-HALF + 0.12, 2.6, 1.9), 1.5, -math.pi / 2 + math.pi)
    _monitor(kit, made, "theatre screen two", 3, (-HALF + 0.12, 4.6, 1.9), 1.2, math.pi / 2)
    _trolley(kit, made, (-3.6, 1.1, 0))


def _robot(kit, made, foot, reach):
    foot, reach = Vector(foot), Vector(reach)
    way = (reach - foot) * Vector((1, 1, 0))
    way.normalize()
    shoulder = foot + Vector((0, 0, 1.0))
    elbow = foot.lerp(reach, 0.3) * Vector((1, 1, 0)) + Vector((0, 0, 1.95))
    wrist = reach + Vector((0, 0, 0.42)) - way * 0.08
    across = Vector((-way.y, way.x, 0))
    kit.turned([(0.2, 0), (0.21, 0.02), (0.2, 0.06), (0.13, 0.09), (0.12, 0.82), (0.14, 0.85), (0.14, 0.92)], foot, made["white"], sides=36)
    for joint, size in ((shoulder, 0.12), (elbow, 0.1), (wrist, 0.07)):
        drum = kit.turned([(size * 0.9, -size * 1.1), (size, -size), (size, size), (size * 0.9, size * 1.1)], joint, made["dark"], sides=32)
        drum.rotation_euler = across.to_track_quat("Z", "Y").to_euler()
    for start, end, thick in ((shoulder, elbow, 0.085), (elbow, wrist, 0.065)):
        kit.tube([start, start.lerp(end, 0.12), start.lerp(end, 0.5), start.lerp(end, 0.88), end], [thick * 0.8, thick * 1.1, thick, thick * 0.8, thick * 0.7], made["white"], sides=24)
        kit.tube([start + Vector((0, 0, thick * 1.5)), start.lerp(end, 0.5) + Vector((0, 0, thick * 2.6)), end + Vector((0, 0, thick * 1.5))], 0.012, made["cable"], sides=8)
    kit.tube([wrist, reach + Vector((0, 0, 0.14)), reach], [0.05, 0.035, 0.004], made["steel"], sides=16)
    indoors.hoop(kit, [(0.052, 0), (0.055, 0.005), (0.055, 0.025), (0.052, 0.03)], wrist + Vector((0, 0, -0.1)), kit.light("arm light", AMBER, 8), sides=24)


def _trolley(kit, made, at):
    at = Vector(at)
    for z in (0.28, 0.86):
        kit.box((0.44, 0.7, 0.025), at + Vector((0, 0, z)), made["steel"], bevel=0.006)
    for x in (-0.2, 0.2):
        for y in (-0.33, 0.33):
            kit.tube([at + Vector((x, y, 0.06)), at + Vector((x, y, 0.98))], 0.012, made["steel"])
            kit.turned([(0.03, -0.01), (0.035, 0), (0.035, 0.015), (0.03, 0.025)], at + Vector((x, y, 0.036)), made["dark"], turn=(math.pi / 2, 0, 0), sides=16)
    for index in range(5):
        kit.turned([(0.03, 0), (0.032, 0.005), (0.032, 0.09), (0.02, 0.1), (0.02, 0.125), (0.001, 0.126)], at + Vector((-0.1 + 0.09 * (index % 2), -0.25 + index * 0.1, 0.886)), indoors.tinted(kit, f"vial {index % 3}", ("#e08a2c", "#39c6d8", "#d8e4e8")[index % 3]), sides=20)


def _cabinets(kit, made):
    """On the right: a long bench with instruments, cupboards of glass above, and a rack of machines."""
    doors, top, handles, frames = Pieces(8), Pieces(9), Pieces(10), Pieces(11)
    x, y0, y1 = HALF - 0.42, -1.0, 7.4
    count = round((y1 - y0) / 0.7)
    for index in range(count):
        y = y0 + (index + 0.5) * 0.7
        for z, high in (((0.31, 0.38), (0.66, 0.3)) if index % 3 else ((0.46, 0.7),)):
            doors.add((0.04, 0.69, high - 0.008), (x - 0.36, y, z), chamfer=0.008)
            handles.add((0.03, 0.3, 0.014), (x - 0.4, y, z + high / 2 - 0.05), chamfer=0.005)
        frames.add((0.36, 0.02, 0.92), (HALF - 0.23, y - 0.34, 2.36), chamfer=0.004)
        if index % 4 != 3:
            kit.box((0.008, 0.66, 0.86), (HALF - 0.41, y, 1.93), made["glass"], bevel=0)
        for z in (1.93, 2.36):
            for item in range(6):
                if kit.chance.random() < 0.8:
                    pick = kit.chance.choice(["#e08a2c", "#39c6d8", "#d8e4e8", "#7f5fd0"])
                    kit.again(kit.model(f"flask {pick}", lambda pick=pick: [kit.turned([(0.036, 0), (0.038, 0.005), (0.038, 0.12), (0.022, 0.15), (0.022, 0.175)], (0, 0, 0), indoors.tinted(kit, f"flask {pick}", pick), sides=20), kit.turned([(0.026, 0.175), (0.026, 0.2), (0.001, 0.201)], (0, 0, 0), made["white"], sides=16)]), (HALF - 0.22 + kit.chance.uniform(-0.06, 0.06), y - 0.27 + item * 0.105, z + 0.012))
    kit.box((0.02, y1 - y0, 0.95), (HALF - 0.05, (y0 + y1) / 2, 1.9), made["white"], bevel=0)
    doors.add((0.7, y1 - y0, 0.1), (x, (y0 + y1) / 2, 0.05), chamfer=0.01)
    doors.add((0.66, y1 - y0, 0.8), (x + 0.02, (y0 + y1) / 2, 0.45), chamfer=0.01)
    top.add((0.8, y1 - y0 + 0.04, 0.045), (x - 0.02, (y0 + y1) / 2, 0.87), chamfer=0.012)
    for z in (1.91, 2.34, 2.82):
        frames.add((0.38, y1 - y0, 0.025), (HALF - 0.23, (y0 + y1) / 2, z), chamfer=0.004)
    doors.built(kit, made["white"], "cupboards")
    top.built(kit, made["dark"], "worktop")
    handles.built(kit, made["steel"], "handles")
    frames.built(kit, made["steel"], "wall cupboards")
    kit.box((0.03, y1 - y0 - 0.1, 0.012), (HALF - 0.3, (y0 + y1) / 2, 1.89), kit.light("cool strip", "#cfeeff", 5), bevel=0)
    kit.panel((HALF - 0.35, (y0 + y1) / 2, 1.87), (HALF - 0.4, (y0 + y1) / 2, 0), 0.2, y1 - y0, "#cfeeff", 40)
    kit.panel((HALF - 0.25, (y0 + y1) / 2, 2.8), (HALF - 0.25, (y0 + y1) / 2, 0), 0.2, y1 - y0, "#bfe8ff", 30)
    for index, (y, seed) in enumerate(((1.35, 1), (2.45, 6), (4.6, 2))):
        _monitor(kit, made, f"bench screen {index}", seed, (HALF - 0.6, y, 1.36), 0.8, math.pi / 2 + math.pi + 0.25)
        kit.box((0.2, 0.26, 0.02), (HALF - 0.55, y, 0.893), made["dark"])
        kit.beam((HALF - 0.5, y, 0.9), (HALF - 0.54, y, 1.25), 0.04, made["steel"])
        kit.box((0.16, 0.44, 0.018), (HALF - 0.95 + 0.17, y - 0.02, 0.893), made["grey"])
    for y in (0.35, 3.5, 5.7):
        kit.turned([(0.17, 0), (0.18, 0.015), (0.18, 0.18), (0.15, 0.24), (0.06, 0.26), (0.001, 0.262)], (HALF - 0.5, y, 0.893), made["white"], sides=40)
        indoors.hoop(kit, [(0.181, 0.08), (0.183, 0.08), (0.183, 0.1), (0.181, 0.1)], (HALF - 0.5, y, 0.893), kit.light("status", "#58ffb0", 5), sides=40)
    _microscope(kit, made, (HALF - 0.55, 6.6, 0.893))
    for y in (1.9, 4.1):
        kit.turned([(0.24, 0.0), (0.05, 0.03), (0.03, 0.06), (0.03, 0.55), (0.17, 0.57), (0.2, 0.6), (0.2, 0.64), (0.16, 0.66), (0.001, 0.655)], (HALF - 1.35, y, 0.02), made["dark"], sides=36)
    for index, y in enumerate((8.05, 8.75, 9.45, 10.15)):
        kit.box((0.75, 0.68, 2.3), (HALF - 0.42, y, 0), made["dark"], bevel=0.015)
        for slot in range(11):
            z = 0.2 + slot * 0.185
            kit.box((0.02, 0.6, 0.165), (HALF - 0.8, y, z), made["grey"], bevel=0.006)
            for light in range(5):
                if kit.chance.random() < 0.65:
                    kit.box((0.008, 0.022, 0.012), (HALF - 0.814, y - 0.24 + light * 0.045, z + 0.1), kit.light(f"diode {light % 3}", ("#48e6ff", "#6dffb4", AMBER)[light % 3], 9), bevel=0)


def _microscope(kit, made, at):
    at = Vector(at)
    kit.box((0.26, 0.2, 0.04), at, made["dark"])
    kit.tube([at + Vector((0.09, 0, 0.04)), at + Vector((0.11, 0, 0.2)), at + Vector((0.08, 0, 0.36)), at + Vector((0.0, 0, 0.4))], 0.03, made["white"], sides=16)
    kit.tube([at + Vector((0.0, 0, 0.14)), at + Vector((0.0, 0, 0.42))], [0.012, 0.035], made["steel"], sides=16)
    kit.tube([at + Vector((0.0, 0, 0.4)), at + Vector((-0.13, 0, 0.5))], 0.024, made["dark"], sides=16)
    kit.box((0.12, 0.14, 0.012), at + Vector((0, 0, 0.12)), made["dark"])


def _back(kit, made):
    """The far wall: more tanks in lit niches and the name of the house above."""
    y = FAR - 0.02
    kit.box((2 * HALF, 0.3, HIGH + 0.2), (0, FAR + 0.75, 0), made["dark"], bevel=0)
    wall = Pieces(13)
    wall.add((2 * HALF, 0.8, 0.95), (0, y + 0.35, HIGH - 0.35), chamfer=0.012)
    wall.add((2 * HALF, 0.8, 0.35), (0, y + 0.35, 0.175), chamfer=0.012)
    spots = (-4.35, -2.2, 2.2, 4.35)
    edges = [-HALF, *[edge for spot in spots for edge in (spot - 0.72, spot + 0.72)], HALF]
    for start, end in zip(edges[::2], edges[1::2]):
        for z, high in ((1.0, 1.28), (2.22, 1.13)):
            wall.add((end - start - 0.01, 0.8, high - 0.012), ((start + end) / 2, y + 0.35, z), chamfer=0.014)
    wall.built(kit, made["wall"], "far wall")
    for index, x in enumerate(spots):
        at = Vector((x, FAR + 0.3, 0))
        kit.turned([(0.6, 0.35), (0.6, 0.5), (0.55, 0.55), (0.5, 0.56)], at, made["white"], sides=56)
        kit.turned([(0.5, 2.42), (0.56, 2.44), (0.6, 2.5), (0.6, 2.8)], at, made["white"], sides=56)
        indoors.hoop(kit, [(0.52, 0.56), (0.54, 0.56), (0.54, 0.6), (0.52, 0.6)], at, kit.light("tank ring", CYAN, 9), sides=56)
        indoors.hoop(kit, [(0.48, 0.56), (0.48, 2.44)], at, _far_glow(kit), sides=56, closed=False)
        indoors.hoop(kit, [(0.5, 0.55), (0.5, 2.45)], at, kit.glass("tank glass", (0.86, 0.97, 0.98), 0.012), sides=56, closed=False)
        kit.lamp(at + Vector((0, -0.62, 1.6)), CYAN, 9, size=0.3, always=True)
        kit.box((0.34, 0.02, 0.1), (x, y - 0.07, 0.2), kit.light("status", "#58ffb0", 5) if index != 2 else kit.light("arm light", AMBER, 8), bevel=0)
    glow = kit.light("wall light", "#a9ecfa", 1.5)
    kit.box((2.3, 0.03, 2.6), (0, y - 0.09, 0.4), glow, bevel=0.006)
    kit.box((2.5, 0.06, 2.76), (0, y - 0.05, 0.32), made["dark"])
    for side, seed in ((-1, 8), (1, 1)):
        _monitor(kit, made, f"wall screen {side}", seed, (side * 3.28, y - 0.12, 1.75), 0.72, 0)
    kit.words("ORVENTIS", (4.2, y - 0.09, 3.2), 0.3, kit.light("house name", "#d9f6ff", 6), deep=0.02)
    kit.tube([(-0.0 + math.cos(a) * 0.13 + 3.25, y - 0.09, 3.2 + math.sin(a) * 0.13) for a in (0.6 + i / 24 * 5.2 for i in range(25))], 0.02, kit.light("house name", "#d9f6ff", 6))


def _far_glow(kit):
    name = "far tank"
    if name in kit.surfaces:
        return kit.surfaces[name]
    made = kit.surfaces[name] = bpy.data.materials.new(name)
    n = fresh(made.node_tree)
    where = n.new("ShaderNodeNewGeometry", 0)
    x, y, z = n.split(where)
    facing = 1.0 - n.new("ShaderNodeLayerWeight", "Facing", Blend=0.5)
    body = n.noise(n.join(x * 1.4, 0.0, z * 0.7), 2.2, 3).smooth(0.45, 0.62)
    ends = (z - 1.5).abs().smooth(0.2, 1.0) * 0.8 + 0.35
    shine = n.tree.nodes.new("ShaderNodeEmission")
    plug(n.tree, n.mix(ends, (0.04, 0.5, 0.62), (0.35, 0.95, 1.0)), shine.inputs[0])
    plug(n.tree, ends * (1.0 - body * facing * 0.75) * 1.6, shine.inputs[1])
    kit._finish(made, shine.outputs[0])
    return made


def _foreground(kit, made):
    """A desk with a hologram of nothing in particular: instruments close to the eye give the room its size."""
    at = Vector((2.55, 1.15, 0))
    parts = Pieces(17)
    parts.add((1.5, 0.7, 0.05), at + Vector((0, 0, 0.88)), chamfer=0.016)
    parts.add((0.08, 0.6, 0.86), at + Vector((-0.62, 0, 0.43)), chamfer=0.016)
    parts.add((0.5, 0.6, 0.86), at + Vector((0.45, 0, 0.43)), chamfer=0.016)
    parts.built(kit, made["white"], "desk")
    kit.box((1.44, 0.02, 0.015), at + Vector((0, -0.34, 0.85)), kit.light("cool strip", "#cfeeff", 5), bevel=0)
    _monitor(kit, made, "desk screen", 0, at + Vector((0.05, 0.12, 1.27)), 0.86, -0.28)
    kit.beam(at + Vector((0.05, 0.2, 0.9)), at + Vector((0.05, 0.16, 1.2)), 0.05, made["steel"])
    kit.box((0.3, 0.2, 0.015), at + Vector((0.05, 0.18, 0.905)), made["dark"])
    kit.box((0.46, 0.15, 0.015), at + Vector((0.0, -0.18, 0.905)), made["grey"], turn=-0.1)
    for index in range(4):
        kit.turned([(0.022, 0), (0.024, 0.004), (0.024, 0.12), (0.001, 0.121)], at + Vector((-0.55 + index * 0.075, 0.12, 0.905)), indoors.tinted(kit, f"vial {index % 3}", ("#e08a2c", "#39c6d8", "#d8e4e8")[index % 3]), sides=18)
    kit.box((0.36, 0.09, 0.04), at + Vector((-0.44, 0.12, 0.905)), made["steel"])
