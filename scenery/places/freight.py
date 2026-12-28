"""What stands around where goods are moved: containers, lorries, forklifts, cranes, pallets, fences."""
import math

import bpy
import numpy as np
from mathutils import Vector

from kit import srgb
from nodes import fresh, plug
from places.modern import BOLD, SHINE, model, slab, wheel

LONG, WIDE, HIGH = 12.19, 2.44, 2.6
LINES = {
    "#7d3a28": "NORVANTA", "#27455f": "TIDEWARD", "#335548": "クロガネ海運", "#b9b3a4": "HAKUREN", "#a06a2c": "OSTVIK", "#5a2030": "NORVANTA", "#3a464e": "MERIDANE", "#2f666c": "TIDEWARD"}


def weathered(much=1.0):
    """Rust that runs down from seams and scratches, and dust that settles low."""
    def detail(n, where, base, roughness, height):
        x, y, z = n.split(where)
        run = n.noise(n.join(x * 5.0, y * 5.0, z * 0.35), 1.0, 7, 0.65)
        spots = n.noise(where, 1.7, 9, 0.75)
        rust = ((run - 0.5) * 1.3 + (spots - 0.5) * 1.6).smooth(0.16, 0.34) * much
        base = n.mix(n.noise(where, 0.7, 6).smooth(0.4, 0.75) * 0.35 * much, base, (0.14, 0.12, 0.1))
        return n.mix(rust * 0.9, base, n.mix(spots, srgb("#7a3a1a"), srgb("#2e150c"))), roughness + rust * 0.35, height + rust * 0.2
    return detail


def container(kit, paint):
    """Lies along y with its doors towards -y."""
    return model(kit, f"container {paint}", lambda p: _container(kit, p, paint))


def corrugated(p, start, end, low, high, surface, *, period=0.28, deep=0.04):
    """A wall of folded steel. Seen from outside it runs from left to right."""
    start, end = Vector((*start, 0)), Vector((*end, 0))
    way = (end - start).normalized()
    inward = Vector((-way.y, way.x, 0))
    long = (end - start).length
    points = []
    for index in range(int(long / period)):
        x = index * period
        points += [(x, 0), (x + period * 0.36, 0), (x + period * 0.5, deep), (x + period * 0.86, deep)]
    points.append((long, 0))
    line = [start + way * x + inward * y for x, y in points]
    vertices = [v + Vector((0, 0, low)) for v in line] + [v + Vector((0, 0, high)) for v in line]
    count = len(line)
    p.mesh(vertices, [[i, i + 1, count + i + 1, count + i] for i in range(count - 1)], surface)


def _container(kit, p, paint):
    steel = kit.surface(f"container {paint}", paint, tuple(c * 0.62 for c in srgb(paint)), rough=0.58, metal=0.15, bump=0.15, grime=0.75, wear=0.4, detail=weathered(0.85))
    dark = kit.surface("container underside", "#2a2624", rough=0.9)
    bar = kit.surface("locking bar", "#8d9090", "#6a6c6c", rough=0.45, metal=0.8, wear=0.7)
    x, y = WIDE / 2, LONG / 2
    p.box((WIDE - 0.1, LONG - 0.1, HIGH - 0.24), (0, 0, 0.14), dark, bevel=0)
    corrugated(p, (-x + 0.02, y - 0.12), (-x + 0.02, -y + 0.12), 0.15, HIGH - 0.1, steel)
    corrugated(p, (x - 0.02, -y + 0.12), (x - 0.02, y - 0.12), 0.15, HIGH - 0.1, steel)
    corrugated(p, (x - 0.1, y - 0.02), (-x + 0.1, y - 0.02), 0.15, HIGH - 0.1, steel)
    p.box((WIDE - 0.08, LONG - 0.08, 0.03), (0, 0, HIGH - 0.07), steel, bevel=0)
    for index in range(42):
        p.box((WIDE - 0.2, 0.13, 0.02), (0, -y + 0.35 + index * 0.28, HIGH - 0.045), steel, bevel=0.008)
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.box((0.13, 0.13, HIGH), (sx * (x - 0.065), sy * (y - 0.065), 0), steel, bevel=0.012)
            for z in (0, HIGH - 0.13):
                p.box((0.17, 0.19, 0.13), (sx * (x - 0.075), sy * (y - 0.085), z), steel, bevel=0.015)
                p.box((0.012, 0.09, 0.055), (sx * (x + 0.012), sy * (y - 0.085), z + 0.038), dark, bevel=0)
                p.box((0.08, 0.012, 0.055), (sx * (x - 0.075), sy * (y + 0.012), z + 0.038), dark, bevel=0)
        for z in (0.0, HIGH - 0.09):
            p.box((0.07, LONG, 0.13 if z == 0 else 0.09), (sx * (x - 0.035), 0, z), steel, bevel=0.01)
        p.box((WIDE / 2 - 0.14, 0.05, HIGH - 0.3), (sx * (x / 2 - 0.03), -y + 0.05, 0.15), steel, bevel=0.01)
        for level in range(4):
            p.box((WIDE / 2 - 0.3, 0.03, 0.36), (sx * (x / 2 - 0.03), -y + 0.02, 0.34 + level * 0.54), steel, bevel=0.012)
        for at in (0.22, 0.78):
            bx = sx * (0.06 + at * (x - 0.2))
            p.pole((bx, -y - 0.03, 0.1), (bx, -y - 0.03, HIGH - 0.1), 0.022, bar, sides=8)
            for z in (0.18, 0.9, 1.7, HIGH - 0.24):
                p.box((0.11, 0.05, 0.05), (bx, -y - 0.012, z), bar, bevel=0.006)
            p.box((0.36, 0.02, 0.045), (bx - sx * 0.15, -y - 0.045, 1.05 + 0.12 * at), bar, bevel=0.006)
        for z in (0.35, 1.0, 1.65, 2.2):
            p.box((0.07, 0.04, 0.16), (sx * (x - 0.13), -y - 0.0, z), steel, bevel=0.01)
    for z in (0.0, HIGH - 0.12):
        for sy in (-1, 1):
            p.box((WIDE, 0.09, 0.13), (0, sy * (y - 0.045), z), steel, bevel=0.01)
    ink = kit.surface("container letters light", "#d9d5c8", "#a8a496", rough=0.7, wear=0.4) if sum(srgb(paint)) < 0.9 else kit.surface("container letters dark", "#22384a", "#1b2b38", rough=0.7, wear=0.4)
    name = LINES[paint]
    for s in (-1, 1):
        p.add(kit.words(name, (s * (x - 0.012), s * -1.2, 1.5), 1.05 if len(name) > 6 else 1.25, ink, turn=(math.pi / 2, 0, s * math.pi / 2), deep=0.004, font=BOLD))
    p.add(kit.words(f"{name[:2]}KU {4100 + len(name) * 137} 7", (0.58, -y - 0.012, 2.12), 0.17, ink, turn=(math.pi / 2, 0, 0), deep=0.003, font=BOLD))


def lorry(kit, paint, load=None, *, lights=True):
    """Looks towards -y, with its cab at the origin and the trailer behind it."""
    def make(p):
        body = kit.surface(f"lorry {paint}", paint, tuple(c * 0.8 for c in srgb(paint)), rough=0.3, metal=0.2, bump=0.02, grime=0.4)
        dark = kit.surface("car trim", "#101113", "#0a0a0b", rough=0.55, grime=0.3)
        pane = kit.surface("car glass", "#06080a", "#040506", rough=0.06, bump=0.0, grime=0.05)
        steel = kit.surface("chassis", "#33363a", "#1f2124", rough=0.6, metal=0.5, wear=0.5)
        chrome = kit.surface("chrome", "#c9cdd0", rough=0.15, metal=1.0, grime=0.2, bump=0.0)
        cab = [(2.35, 0.75), (0.2, 0.75), (0.06, 1.7), (0.34, 3.05), (0.75, 3.55), (2.35, 3.6)]
        p.add(slab(kit, [(y, z) for y, z in cab][::-1], 1.22, body, 0.09))
        p.face([(-1.06, 0.045, 1.78), (1.06, 0.045, 1.78), (0.98, 0.3, 2.98), (-0.98, 0.3, 2.98)], pane)
        p.beam((-1.0, 0.17, 2.4), (-0.15, 0.03, 1.86), 0.02, dark)
        p.beam((0.9, 0.17, 2.4), (0.1, 0.03, 1.86), 0.02, dark)
        for s in (-1, 1):
            p.face([(s * 1.226, y, z) for y, z in ([(0.42, 1.8), (1.5, 1.8), (1.5, 2.75), (0.55, 2.75)] if s > 0 else [(0.55, 2.75), (1.5, 2.75), (1.5, 1.8), (0.42, 1.8)])], pane)
            for y in (0.32, 1.62):
                p.box((0.006, 0.012, 2.0), (s * 1.222, y, 0.95), dark, bevel=0)
            p.box((0.12, 0.2, 0.62), (s * 1.42, 0.1, 1.95), dark, bevel=0.04)
            p.beam((s * 1.2, 0.25, 2.5), (s * 1.42, 0.12, 2.5), 0.035, dark)
            p.box((0.34, 0.06, 0.16), (s * 0.92, 0.12, 0.98), kit.light("lorry lights", "#eef5ff", 26 * SHINE[kit.air.time]) if lights and kit.air.lamps else chrome, bevel=0.02)
            p.box((0.5, 1.0, 0.09), (s * 1.0, 1.05, 0.62), dark, bevel=0.03)
            p.turned([(0.32, 0), (0.32, 1.2)], (s * 0.98, 3.0, 0.72), chrome, sides=24, axis=(0, 1, 0))
            for y in (0.95, 4.0, 5.2) + ((11.6, 12.9) if load else ()):
                wheel(kit, p, (s * 1.02, y, 0.5), 0.5, 0.32, s)
            p.box((0.22, 13.6 if load else 6, 0.26), (s * 0.45, 7.8 if load else 3.8, 0.85), steel, bevel=0.02)
        for index in range(5):
            p.box((1.9, 0.05, 0.07), (0, 0.06, 1.12 + index * 0.105), dark, bevel=0.012)
        p.box((2.4, 0.22, 0.42), (0, 0.12, 0.42), dark, bevel=0.05)
        for index in range(5):
            p.box((0.13, 0.06, 0.045), (index * 0.44 - 0.88, 0.62, 3.56), kit.light("marker lights", "#ffae42", 16 * SHINE[kit.air.time]) if kit.air.lamps else chrome, bevel=0.01)
        p.pole((0.95, 2.5, 0.9), (0.95, 2.5, 3.95), 0.075, chrome)
        if load:
            p.box((2.44, 12.4, 0.16), (0, 8.7, 1.1), steel, bevel=0.02)
            for x in (-1.19, 1.19):
                p.box((0.05, 5.2, 0.5), (x, 7.8, 0.55), steel, bevel=0.01)
    return model(kit, f"lorry {paint} {bool(load)}", make)


def forklift(kit):
    """Looks towards -y."""
    def make(p):
        yellow = kit.surface("forklift paint", "#d08a12", "#b87610", rough=0.42, grime=0.6, wear=0.35, bump=0.05)
        dark = kit.surface("car trim", "#101113", "#0a0a0b", rough=0.55, grime=0.3)
        steel = kit.surface("chassis", "#33363a", "#1f2124", rough=0.6, metal=0.5, wear=0.5)
        p.add(slab(kit, [(-0.75, 0.3), (-0.75, 0.75), (-0.25, 0.82), (-0.05, 0.62), (0.35, 0.62), (0.45, 1.0), (1.35, 1.02), (1.5, 0.8), (1.45, 0.3)], 0.55, yellow, 0.05))
        p.box((0.5, 0.5, 0.14), (0, 0.4, 0.98), dark, bevel=0.05)
        p.box((0.5, 0.12, 0.5), (0, 0.72, 1.08), dark, bevel=0.05)
        for s in (-1, 1):
            p.beam((s * 0.48, -0.6, 0.72), (s * 0.45, -0.3, 2.1), 0.06, dark)
            p.beam((s * 0.48, 1.0, 1.0), (s * 0.45, 0.8, 2.1), 0.06, dark)
            p.beam((s * 0.45, -0.32, 2.1), (s * 0.45, 0.82, 2.1), 0.06, dark)
            p.beam((s * 0.36, -0.98, 0.1), (s * 0.36, -0.98, 2.5), (0.09, 0.14), steel)
            p.box((0.12, 1.15, 0.045), (s * 0.27, -1.65, 0.16), steel, bevel=0.01)
            p.box((0.12, 0.05, 0.55), (s * 0.27, -1.09, 0.16), steel, bevel=0.01)
            wheel(kit, p, (s * 0.5, -0.55, 0.32), 0.32, 0.22, s)
            wheel(kit, p, (s * 0.48, 1.1, 0.26), 0.26, 0.2, s)
            p.box((0.13, 0.08, 0.1), (s * 0.4, -0.36, 2.0), kit.light("lorry lights", "#eef5ff", 26 * SHINE[kit.air.time]) if kit.air.lamps else steel, bevel=0.02)
        for y in (-0.3, 0.0, 0.3, 0.6, 0.8):
            p.box((0.9, 0.05, 0.03), (0, y, 2.1), dark, bevel=0)
        for z in (0.4, 0.75, 2.42):
            p.box((0.76, 0.08, 0.09), (0, -1.02, z), steel, bevel=0.01)
        p.beam((0, -0.35, 0.8), (0, -0.1, 1.2), 0.04, dark)
        p.turned([(0.16, 0), (0.18, 0.015), (0.16, 0.03)], (0, -0.1, 1.2), dark, sides=20, axis=(0, 0.5, 1))
        p.turned([(0.05, 0), (0.05, 0.1), (0.01, 0.12)], (0, 0.7, 2.13), kit.light("beacon", "#ff9a1e", 30 * SHINE[kit.air.time]), sides=12)
    return model(kit, "forklift", make)


def pallet(kit):
    def make(p):
        wood = kit.surface("pallet", "#94785a", "#6b543c", pattern="planks", size=0.6, rough=0.9, grime=0.6, bump=0.6)
        for index in range(6):
            p.box((1.2, 0.115, 0.022), (0, -0.44 + index * 0.176, 0.122), wood, bevel=0.004)
        for x in (-0.53, 0, 0.53):
            p.box((0.1, 1.0, 0.022), (x, 0, 0.1), wood, bevel=0.003)
            p.box((0.1, 1.0, 0.02), (x, 0, 0), wood, bevel=0.003)
            for y in (-0.44, 0, 0.44):
                p.box((0.1, 0.12, 0.08), (x, y, 0.02), wood, bevel=0.004)
    return model(kit, "pallet", make)


def barrel(kit, paint):
    def make(p):
        steel = kit.surface(f"barrel {paint}", paint, rough=0.45, metal=0.3, grime=0.6, wear=0.7)
        profile = [(0.28, 0.0), (0.295, 0.01), (0.285, 0.04)]
        for z in (0.29, 0.58):
            profile += [(0.283, z - 0.03), (0.3, z), (0.283, z + 0.03)]
        p.turned(profile + [(0.285, 0.85), (0.297, 0.87), (0.28, 0.885), (0.275, 0.865), (0.02, 0.865)], (0, 0, 0), steel, sides=32)
        p.turned([(0.035, 0), (0.035, 0.02)], (0.17, 0.05, 0.865), steel, sides=12)
    return model(kit, f"barrel {paint}", make)


def barrier(kit):
    """A block of concrete that keeps cars away, along x."""
    def make(p):
        concrete = kit.surface("barrier", "#a5a198", "#77736b", pattern="plaster", rough=0.9, grime=0.9, bump=0.4)
        side = [(-0.3, 0), (-0.3, 0.1), (-0.17, 0.32), (-0.1, 0.82), (0.1, 0.82), (0.17, 0.32), (0.3, 0.1), (0.3, 0)]
        vertices = [(-1.25, y, z) for y, z in side] + [(1.25, y, z) for y, z in side]
        one = kit.shape("barrier", vertices, [list(range(8))[::-1], list(range(8, 16))] + [[i, (i + 1) % 8, 8 + (i + 1) % 8, 8 + i] for i in range(8)], concrete)
        edge = one.modifiers.new("edge", "BEVEL")
        edge.width, edge.segments = 0.02, 2
        p.add(one)
    return model(kit, "barrier", make)


def chain(p, start, end, sag, surface, *, link=0.075):
    """Hangs from one point to another, link by link."""
    start, end = Vector(start), Vector(end)
    count = int(((end - start).length + sag) / (link * 0.72))
    for index in range(count):
        t = (index + 0.5) / count
        spot = start.lerp(end, t) - Vector((0, 0, sag * 4 * t * (1 - t)))
        way = (end - start) - Vector((0, 0, sag * 4 * (1 - 2 * t)))
        turn = way.to_track_quat("X", "Z").to_matrix()
        with p.within(spot, turn):
            flat = index % 2
            ring = [Vector((math.cos(a) * link * 0.5, math.sin(a) * link * 0.3 * flat, math.sin(a) * link * 0.3 * (1 - flat))) for a in np.linspace(0, math.tau, 9)]
            p.pipe(ring, link * 0.085, surface, sides=6, caps=False)


def mesh_wire(kit):
    """Wire netting, mostly holes."""
    name = "wire netting"
    if name in kit.surfaces:
        return kit.surfaces[name]
    made = kit.surfaces[name] = bpy.data.materials.new(name)
    tree = made.node_tree
    n = fresh(tree)
    u, v, _ = n.split(n.new("ShaderNodeUVMap", 0))
    wire = ((u + v) / 0.075).fract().smooth(0.1, 0.09).max(((u - v) / 0.075).fract().smooth(0.1, 0.09))
    steel = tree.nodes.new("ShaderNodeBsdfPrincipled")
    for socket, value in {"Base Color": (0.35, 0.36, 0.37), "Metallic": 0.7, "Roughness": 0.5}.items():
        plug(tree, value, steel.inputs[socket])
    hole, both = tree.nodes.new("ShaderNodeBsdfTransparent"), tree.nodes.new("ShaderNodeMixShader")
    plug(tree, wire, both.inputs[0])
    tree.links.new(hole.outputs[0], both.inputs[1])
    tree.links.new(steel.outputs[0], both.inputs[2])
    kit._finish(made, both.outputs[0])
    return made


def fence(kit, p, start, end, *, tall=2.4, seed=1):
    """Netting between posts, with barbed wire on top."""
    steel = kit.surface("fence post", "#7c8184", "#5c6063", rough=0.5, metal=0.7, wear=0.5)
    start, end = Vector(start), Vector(end)
    long = (end - start).length
    p.face([start, end, end + Vector((0, 0, tall)), start + Vector((0, 0, tall))], mesh_wire(kit), uv=[(0, 0), (long, 0), (long, tall), (0, tall)])
    count = max(1, round(long / 2.6))
    out = (end - start).normalized().cross(Vector((0, 0, 1))) * 0.32
    for index in range(count + 1):
        foot = start.lerp(end, index / count)
        p.pole(foot, foot + Vector((0, 0, tall + 0.05)), 0.032, steel)
        p.pole(foot + Vector((0, 0, tall)), foot + Vector((0, 0, tall + 0.4)) + out, 0.018, steel, sides=6)
    for height in (0.05, tall):
        p.pole(start + Vector((0, 0, height)), end + Vector((0, 0, height)), 0.02, steel, sides=6)
    for step in (0.3, 0.65, 1.0):
        shift = Vector((0, 0, tall + 0.4 * step)) + out * step
        p.pole(start + shift, end + shift, 0.006, steel, sides=4)


def flood_mast(kit, tall=20.0):
    """Four floodlights which look towards -y."""
    def make(p):
        steel = kit.surface("mast", "#8b9094", "#686c70", rough=0.5, metal=0.7, wear=0.4)
        concrete = kit.surface("barrier", "#a5a198", "#77736b", pattern="plaster", rough=0.9, grime=0.9, bump=0.4)
        p.box((1.3, 1.3, 0.9), (0, 0, 0), concrete, bevel=0.06)
        p.pole((0, 0, 0.9), (0, 0, tall), 0.2, steel, thin=0.1, sides=14)
        p.box((3.4, 0.12, 0.12), (0, 0, tall - 0.6), steel, bevel=0.01)
        p.box((3.4, 0.12, 0.12), (0, 0, tall + 0.4), steel, bevel=0.01)
        lamp = kit.light("flood lamp", "#eaf4ff", 30 * SHINE[kit.air.time] if kit.air.lamps else 0.5)
        for index in range(4):
            for z in (tall - 0.6, tall + 0.4):
                with p.within((index * 0.95 - 1.42, -0.2, z), Vector((0, -0.75, -0.65)).to_track_quat("Z", "Y").to_matrix()):
                    p.box((0.62, 0.5, 0.2), (0, 0, 0), steel, bevel=0.04)
                    p.box((0.54, 0.42, 0.012), (0, 0, 0.2), lamp, bevel=0)
        for index in range(int(tall / 0.4)):
            p.box((0.36, 0.02, 0.02), (0, 0.2, 1.2 + index * 0.38), steel, bevel=0)
    return model(kit, f"flood mast {tall}", make)


def quay_crane(kit, paint, *, raised=False):
    """Loads ships. Its legs stand on two rails along x, and its arm reaches towards +y."""
    def make(p):
        steel = kit.surface(f"crane {paint}", paint, tuple(c * 0.75 for c in srgb(paint)), rough=0.5, metal=0.2, wear=0.25, grime=0.6, detail=weathered(0.6))
        dark = kit.surface("chassis", "#33363a", "#1f2124", rough=0.6, metal=0.5, wear=0.5)
        red = kit.light("crane beacon", "#ff2a1a", 30 * SHINE[kit.air.time])
        white = kit.light("crane lamp", "#fff1d6", 30 * SHINE[kit.air.time] if kit.air.lamps else 0.4)
        half, deep, deck = 9.0, 15.0, 30.0
        for x in (-half, half):
            for y in (0, deep):
                p.beam((x, y, 2.2), (x, y, deck), (1.3, 1.6), steel, bevel=0.08)
                p.box((5.4, 1.1, 1.0), (x, y, 1.3), steel, bevel=0.08)
                for index in range(4):
                    p.turned([(0.42, -0.2), (0.42, 0.2)], (x - 1.9 + index * 1.27, y, 0.62), dark, sides=20, axis=(0, 1, 0))
                    p.box((0.9, 0.7, 0.7), (x - 1.9 + index * 1.27, y, 0.75), dark, bevel=0.05)
            for z in (11.5, deck - 0.8):
                p.beam((x, 0, z), (x, deep, z), 1.2, steel, bevel=0.06)
            p.beam((x, 0, 12), (x, deep, deck - 1), 0.6, steel, bevel=0.04)
        for y in (0, deep):
            for z in (11.5, deck - 0.8):
                p.beam((-half, y, z), (half, y, z), (1.0, 1.4), steel, bevel=0.06)
        p.beam((-half, 0, 12), (0, 0, deck - 1), 0.5, steel, bevel=0.04)
        p.beam((half, 0, 12), (0, 0, deck - 1), 0.5, steel, bevel=0.04)
        apex = Vector((0, deep, deck + 21))
        for x in (-1, 1):
            p.beam((x * half * 0.5, deep, deck), apex + Vector((x * 1.2, 0, 0)), 0.8, steel, bevel=0.05)
            p.beam((x * 2.4, -13, deck + 1.6), (x * 2.4, deep, deck + 1.6), (0.7, 1.7), steel, bevel=0.05)
            p.beam((x * 2.4, -12, deck + 1.6), apex, 0.3, steel, bevel=0)
        for z in (7, 13):
            wide = half * 0.5 * (1 - z / 21) + 0.9
            p.beam((-wide, deep, deck + z), (wide, deep, deck + z), 0.5, steel, bevel=0)
        angle = math.radians(76 if raised else 0)
        def arm(along, x=0.0, up=0.0):
            return Vector((x, deep + math.cos(angle) * along - math.sin(angle) * up, deck + 1.6 + math.sin(angle) * along + math.cos(angle) * up))
        for x in (-2.4, 2.4):
            p.beam(arm(0, x), arm(46, x), (0.7, 1.5), steel, bevel=0.05)
            p.beam(arm(0.0, x, 2.2), arm(45, x, 2.2), 0.16, steel, bevel=0)
            for index in range(23):
                p.beam(arm(index * 2, x), arm(index * 2 + 1, x, 2.2), 0.12, steel, bevel=0)
                p.beam(arm(index * 2 + 1, x, 2.2), arm(index * 2 + 2, x), 0.12, steel, bevel=0)
            for along in (22, 43):
                p.beam(apex, arm(along, x), 0.22, steel, bevel=0)
        for index in range(12):
            p.beam(arm(index * 4 + 1, -2.4), arm(index * 4 + 1, 2.4), 0.45, steel, bevel=0)
        p.box((6.4, 9, 4.2), (0, -7.5, deck + 2.6), steel, bevel=0.1)
        p.box((2.4, 2.6, 2.5), (3.8, deep - 3, deck - 3.6), kit.surface("car glass", "#06080a", "#040506", rough=0.06, bump=0.0, grime=0.05), bevel=0.08)
        for spot in (apex, arm(46), Vector((0, -13, deck + 7))):
            p.box((0.7, 0.7, 0.8), spot, red, bevel=0.1)
        for x in (-half, half):
            for y in (0, deep):
                p.box((0.8, 0.5, 0.3), (x * 0.8, y - 0.7, deck - 1.9), white, bevel=0)
        for index in range(20):
            z = 2.5 + index * 1.4
            p.beam((half + 0.9, 1 + (index % 2) * 3.4, z), (half + 0.9, 1 + (1 - index % 2) * 3.4, z + 1.4), (0.08, 0.5), dark, bevel=0)
    return model(kit, f"crane {paint} {raised}", make)
