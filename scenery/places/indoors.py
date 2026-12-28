"""What rooms are built from: masonry and carpentry out of single pieces, arches, fire, daylight, pictures and things on tables."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import ImageFont

from kit import colour_of
from nodes import fresh, plug

UP = Vector((0, 0, 1))


def frame(start, end):
    """A wall seen from inside the room: x runs along it from `start` on its left to `end`, y goes into it and z goes up."""
    start, along = Vector(start), (Vector(end) - Vector(start)).normalized()
    into = UP.cross(along)
    return Matrix.Translation(start) @ Matrix((along, into, UP)).transposed().to_4x4()


def _template():
    corners = np.array([(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
    points = np.repeat(corners, 3, axis=0) * 0.5
    points[np.arange(24), np.tile(range(3), 8)] *= 2
    faces = []
    for axis in range(3):
        one, other = [a for a in range(3) if a != axis]
        for side in (-1, 1):
            ring = sorted((c for c in range(8) if corners[c][axis] == side), key=lambda c: math.atan2(corners[c][one], corners[c][other]))
            faces.append([c * 3 + axis for c in ring])
        for a in (-1, 1):
            for b in (-1, 1):
                low, high = [c for c in range(8) if corners[c][one] == a and corners[c][other] == b]
                faces.append([low * 3 + one, high * 3 + one, high * 3 + other, low * 3 + other])
    faces += [[c * 3, c * 3 + 1, c * 3 + 2] for c in range(8)]
    turned = []
    for face in faces:
        a, b, c = points[face[:3]]
        turned.append(face if np.cross(b - a, c - a) @ points[face].mean(axis=0) > 0 else face[::-1])
    turned.sort(key=len, reverse=True)
    return corners, turned


CORNERS, FACES = _template()
LOOPS = np.concatenate(FACES)
STARTS = np.concatenate([[0], np.cumsum([len(face) for face in FACES])[:-1]])


class Pieces:
    """Hundreds of stones, planks or panels with chamfered edges in one mesh, each with a look of its own."""

    def __init__(self, seed=1):
        self.rng = np.random.default_rng(seed)
        self.rows = []

    def add(self, size, at, within=None, turn=None, *, chamfer=0.008, rough=0.0, taper=0.0):
        """`at` is the middle of the piece. `taper` makes its top wider than its foot, as the stones of an arch are."""
        place = Matrix.Translation(at)
        if turn is not None:
            place = place @ turn.to_matrix().to_4x4() if hasattr(turn, "to_matrix") else place @ turn.to_4x4()
        if within is not None:
            place = within @ place
        self.rows.append((np.array(place), size, min(chamfer, min(size) * 0.45), rough, taper))
        return self

    def beam(self, start, end, thick, within=None, *, chamfer=0.012, rough=0.0):
        start, end = Vector(start), Vector(end)
        way = end - start
        wide, high = thick if isinstance(thick, tuple) else (thick, thick)
        return self.add((wide, high, way.length), (start + end) / 2, within, way.to_track_quat("Z", "Y" if abs(way.normalized().y) < 0.9 else "X"), chamfer=chamfer, rough=rough)

    def built(self, kit, surface, name="pieces"):
        many = len(self.rows)
        place = np.array([row[0] for row in self.rows])
        half = np.array([row[1] for row in self.rows], float)[:, None, :] / 2
        chamfer, rough, taper = (np.array([row[index] for row in self.rows], float)[:, None, None] for index in (2, 3, 4))
        near = CORNERS[None] * half + self.rng.normal(0, 1, (many, 8, 3)) * rough
        near[..., 0] *= 1 + taper[..., 0] * CORNERS[None, :, 2]
        points = np.repeat(near, 3, axis=1)
        inset = np.repeat(CORNERS, 3, axis=0)[None] * chamfer
        inset[:, np.arange(24), np.tile(range(3), 8)] = 0
        points = points - inset
        there = np.einsum("nij,nkj->nki", place[:, :3, :3], points) + place[:, None, :3, 3]
        mesh = bpy.data.meshes.new(name)
        mesh.vertices.add(many * 24)
        mesh.vertices.foreach_set("co", there.astype(np.float32).ravel())
        mesh.loops.add(many * len(LOOPS))
        mesh.loops.foreach_set("vertex_index", (LOOPS[None] + np.arange(many)[:, None] * 24).astype(np.int32).ravel())
        mesh.polygons.add(many * len(FACES))
        mesh.polygons.foreach_set("loop_start", (STARTS[None] + np.arange(many)[:, None] * len(LOOPS)).astype(np.int32).ravel())
        mesh.update(calc_edges=True)
        order = np.argsort(-half[:, 0], axis=1)
        grain = np.take_along_axis(points, np.repeat(order[:, None], 24, axis=1), axis=2) + self.rng.uniform(0, 90, (many, 1, 3))
        write_grain(mesh, grain)
        return kit._place(name, mesh, surface, (0, 0, 0), 0.0)


def write_grain(mesh, values):
    mesh.attributes.new("grain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", np.asarray(values, np.float32).ravel())


def with_grain(one, how):
    """Tells a mesh how its wood or pattern runs. `how` takes the points and returns as many vectors."""
    points = np.empty(len(one.data.vertices) * 3, np.float32)
    one.data.vertices.foreach_get("co", points)
    write_grain(one.data, how(points.reshape(-1, 3)))
    return one


def upright_grain(one):
    return with_grain(one, lambda p: np.column_stack([p[:, 2], np.arctan2(p[:, 1], p[:, 0]) * 0.2, np.hypot(p[:, 0], p[:, 1])]))


def surface_mesh(kit, name, points, surface, *, grain=None, smooth=True, around=False):
    """A grid of points, rows by columns by three, as one skin."""
    rows, columns = points.shape[:2]
    index = np.arange(rows * columns).reshape(rows, columns)
    if around:
        index = np.column_stack([index, index[:, :1]])
    faces = np.stack([index[:-1, :-1], index[:-1, 1:], index[1:, 1:], index[1:, :-1]], axis=-1).reshape(-1, 4)
    one = kit.shape(name, points.reshape(-1, 3), faces, surface, smooth=smooth)
    if grain is not None:
        write_grain(one.data, grain.reshape(-1, 3))
    return one


def hoop(kit, profile, at, surface, *, sides=48, turn=0.0, closed=True, name="hoop"):
    """Turned like `kit.turned`, but hollow. The profile closes in itself, or stays a mere skin."""
    profile = np.array([*profile, profile[0]] if closed else profile, float)
    around = np.linspace(0, math.tau, sides, endpoint=False)
    points = np.stack([np.outer(profile[:, 0], np.cos(around)), np.outer(profile[:, 0], np.sin(around)), np.repeat(profile[:, 1:], sides, axis=1)], axis=-1)
    one = surface_mesh(kit, name, points, surface, around=True)
    one.location, one.rotation_euler = at, turn if isinstance(turn, tuple) else (0, 0, turn)
    one.data.set_sharp_from_angle(angle=math.radians(38))
    return one


# Arches and walls


class Arch:
    """An opening `half` as wide as given to both sides. `sharp` is 1 for a round arch and more for a pointed one."""

    def __init__(self, middle, sill, spring, half, sharp=1.0):
        self.middle, self.sill, self.spring, self.half, self.reach = middle, sill, spring, half, half * sharp
        self.off = self.reach - half
        self.top = spring + math.sqrt(self.reach ** 2 - self.off ** 2)

    def width_at(self, height):
        if height < self.sill or height >= self.top:
            return 0.0
        if height <= self.spring:
            return self.half
        return math.sqrt(max(self.reach ** 2 - (height - self.spring) ** 2, 0)) - self.off

    def curve(self, grow=0.0, steps=24):
        """From the right foot over the top to the left one."""
        reach = self.reach + grow
        last = math.acos(min(1, self.off / reach))
        right = [(self.middle - self.off + reach * math.cos(last * t / steps), self.spring + reach * math.sin(last * t / steps)) for t in range(steps + 1)]
        return right + [(2 * self.middle - x, z) for x, z in reversed(right[:-1])]

    def stones(self, pieces, within, *, deep, thick, long=0.32, out=0.05, legs=True, rough=0.004, chamfer=0.014):
        """The dressed stones around it. `out` is how far they stand out of the wall."""
        reach, last = self.reach + thick / 2, math.acos(self.off / self.reach)
        count = max(3, round(last * reach / long))
        step = last / count
        for side in (1, -1):
            for index in range(count):
                angle = (index + 0.5) * step
                turn = Matrix.Rotation(side * (math.pi / 2 - angle), 3, "Y")
                x, z = -self.off + reach * math.cos(angle), reach * math.sin(angle)
                pieces.add((reach * step - 0.008, deep, thick), (self.middle + side * x, deep / 2 - out, self.spring + z), within, turn, chamfer=chamfer, rough=rough, taper=thick / reach / 2)
            if legs:
                rows = max(1, round((self.spring - self.sill) / long))
                high = (self.spring - self.sill) / rows
                for row in range(rows):
                    wide = thick * (1.0 if row % 2 else 1.45)
                    pieces.add((wide, deep, high - 0.008), (self.middle + side * (self.half + wide / 2), deep / 2 - out, self.sill + (row + 0.5) * high), within, chamfer=chamfer, rough=rough)


def masonry(kit, within, wide, high, stone, mortar, *, openings=(), row=0.36, long=0.75, deep=0.12, back=0.5, seed=1, gap=0.014, rough=0.006, chamfer=0.016, relief=0.014, top=None):
    """A wall of single stones. `top` says how high it goes at a distance from its left end."""
    stones, filling = Pieces(seed), Pieces(seed)
    rng = stones.rng
    level = 0.0
    while level < high - 0.02:
        tall = min(row * rng.uniform(0.82, 1.2), high - level)
        if high - level - tall < row * 0.4:
            tall = high - level
        middle = level + tall / 2
        gone = sorted((hole.middle - width, hole.middle + width) for hole in openings if (width := max(hole.width_at(level + tall * 0.12), hole.width_at(middle))))
        runs, left = [], 0.0
        for start, end in gone:
            runs.append((left, start))
            left = end
        runs.append((left, wide))
        for start, end in runs:
            if end - start < 0.03:
                continue
            filling.add((end - start, back, tall), ((start + end) / 2, back / 2 + 0.03, middle), within, chamfer=0)
            at = start
            while at < end - 0.01:
                size = long * rng.uniform(0.6, 1.35)
                if end - at - size < long * 0.45:
                    size = end - at
                if top is None or middle < top(at + size / 2):
                    stones.add((size - gap, deep, tall - gap), (at + size / 2, deep / 2 - rng.uniform(0, relief), middle), within, chamfer=chamfer, rough=rough)
                at += size
        level += tall
    return stones.built(kit, stone, "stones"), filling.built(kit, mortar, "mortar")


def flags(kit, area, stone, *, size=0.7, seed=3, uneven=0.006, chamfer=0.012, gap=0.012, thick=0.12, along="x", level=0.0):
    """Slabs on the floor in rows of their own width."""
    x0, y0, x1, y1 = area if along == "x" else (area[1], area[0], area[3], area[2])
    slabs = Pieces(seed)
    rng, y = slabs.rng, y0
    while y < y1:
        deep = size * rng.uniform(0.75, 1.2)
        x = x0 - rng.uniform(0, size)
        while x < x1:
            wide = size * rng.uniform(0.7, 1.7)
            middle, extent = (x + wide / 2, y + deep / 2), (wide - gap, deep - gap)
            if along != "x":
                middle, extent = middle[::-1], extent[::-1]
            slabs.add((*extent, thick), (*middle, level - thick / 2 + rng.normal(0, uneven)), chamfer=chamfer, rough=uneven * 0.4)
            x += wide
        y += deep
    return slabs.built(kit, stone, "floor")


def boards(kit, area, wood, *, wide=0.2, long=2.6, seed=4, along="y", level=0.0, gap=0.005, uneven=0.002):
    x0, y0, x1, y1 = area if along == "x" else (area[1], area[0], area[3], area[2])
    planks = Pieces(seed)
    rng, y = planks.rng, y0
    while y < y1:
        deep = wide * rng.uniform(0.8, 1.25)
        x = x0 - rng.uniform(0, long)
        while x < x1:
            size = long * rng.uniform(0.7, 1.4)
            start, end = max(x, x0), min(x + size, x1)
            if end - start > 0.05:
                middle, extent = ((start + end) / 2, y + deep / 2), (end - start - gap, deep - gap)
                if along != "x":
                    middle, extent = middle[::-1], extent[::-1]
                planks.add((*extent, 0.05), (*middle, level - 0.025 + rng.normal(0, uneven)), chamfer=0.005, rough=uneven * 0.5)
            x += size
        y += deep
    return planks.built(kit, wood, "boards")


# Light


DAYLIGHT = {"MORNING": ("#ffdccb", 0.7), "DAY": ("#eaf2ff", 1.0), "EVENING": ("#b9a2dc", 0.42), "NIGHT": ("#7fa4ff", 0.05)}


def daylight(kit, at, aim, wide, high, watts, *, mark=True, night=None):
    """What a window lets in besides the sun itself. `night` is the share left then, for places where the moon or a city is bright."""
    colour, share = DAYLIGHT[kit.air.time]
    if kit.air.time == "NIGHT" and night is not None:
        share = night
    one = kit.panel(at, aim, wide, high, colour, watts * share, kind="window" if mark else None)
    one.visible_glossy = False
    return one


def outside(kit, sun, sky):
    """Seen from a room, sun and sky are far brighter than any lamp. Each is given as a multiple of what `sky.hang` made."""
    bpy.data.lights["sun"].energy *= sun
    for node in kit.scene.world.node_tree.nodes:
        if node.type == "BACKGROUND":
            node.inputs[1].default_value *= sky


def fire_surface(kit, name="fire", power=1.7, colours=("#ffa244", "#ff5c10", "#b82406")):
    """Flames that fade towards their edges and tips. The height within a tongue is the first part of its grain."""
    if name in kit.surfaces:
        return kit.surfaces[name]
    made = kit.surfaces[name] = bpy.data.materials.new(name)
    n = fresh(made.node_tree)
    high = n.split(n.new("ShaderNodeAttribute", 1, {"attribute_name": "grain"}))[0]
    thick = 1.0 - n.new("ShaderNodeLayerWeight", "Facing", Blend=0.5)
    where = n.new("ShaderNodeNewGeometry", 0)
    x, y, z = n.split(where)
    licks = n.noise(n.join(x * 14.0, y * 14.0, z * 5.0), 1.0, 4).smooth(0.25, 0.7)
    tint = n.mix(high.smooth(0.15, 0.6), colour_of(colours[0]), n.mix(high.smooth(0.5, 1.0), colour_of(colours[1]), colour_of(colours[2])))
    strength = (thick ** 1.8) * high.smooth(1.0, 0.25) * high.smooth(-0.04, 0.12) * (licks * 0.8 + 0.2) * power
    shine, clear, both = (n.tree.nodes.new(f"ShaderNode{one}") for one in ("Emission", "BsdfTransparent", "AddShader"))
    plug(n.tree, tint, shine.inputs[0])
    plug(n.tree, strength, shine.inputs[1])
    n.tree.links.new(shine.outputs[0], both.inputs[0])
    n.tree.links.new(clear.outputs[0], both.inputs[1])
    kit._finish(made, both.outputs[0])
    return made


def tongues(kit, wide, tall, count, surface, seed=1, deep=None):
    """Flames around the origin, tallest in the middle."""
    rng = np.random.default_rng(seed)
    rings, sides = 18, 12
    t = np.linspace(0, 1, rings)
    points, grain = [], []
    for index in range(count):
        x, y = rng.normal(0, 0.36, 2) * (wide, wide if deep is None else deep) if index else (0, 0)
        near = math.exp(-(x / wide) ** 2 * 2.5)
        high = tall * near * (rng.uniform(0.5, 1.05) if index else 1.0)
        thick = min(wide * rng.uniform(0.22, 0.36), high * 0.24)
        radius = thick * (np.sin(np.minimum(t * 1.35 + 0.12, 1) * math.pi * 0.5) * (1 - t) ** 0.75 * 1.25 + 0.002)
        phase, sway = rng.uniform(0, math.tau, 2), high * rng.uniform(0.04, 0.13, 2)
        middle = np.column_stack([x * (1 - 0.35 * t) + np.sin(t * 5 + phase[0]) * sway[0] * t, y * (1 - 0.35 * t) + np.sin(t * 6 + phase[1]) * sway[1] * t, t * high])
        around = np.linspace(0, math.tau, sides, endpoint=False)
        ring = np.stack([np.cos(around), np.sin(around), np.zeros(sides)], axis=-1)
        points.append(middle[:, None] + ring[None] * radius[:, None, None])
        grain.append(np.stack([np.repeat(t[:, None], sides, axis=1), np.full((rings, sides), index), np.zeros((rings, sides))], axis=-1))
    made = [surface_mesh(kit, "fire", one, surface, grain=how, around=True) for one, how in zip(points, grain)]
    for one in made:
        one.visible_shadow = False
    return made


def fire(kit, at, wide, tall, watts, *, count=14, seed=1, deep=None, colour="#ff8436", spread=None):
    """A fire that burns freely, with sparks above it."""
    move = Matrix.Translation(at)
    for one in tongues(kit, wide, tall, count, fire_surface(kit), seed, deep):
        one.matrix_world = move
    rng = np.random.default_rng(seed)
    spark = kit.model("spark", lambda: kit.boulder(0.004, kit.light("spark", "#ff9a3c", 60), detail=1))
    for _ in range(count):
        kit.again(spark, Vector(at) + Vector((*(rng.normal(0, 0.45, 2) * wide), tall * rng.uniform(0.7, 1.9))), scale=rng.uniform(0.4, 1.1))
    kit.lamp(Vector(at) + Vector((0, 0, tall * 0.45)), colour, watts, size=spread or max(tall * 0.3, wide * 0.4), kind="fire", always=True)


def wax(kit):
    return kit.surface("wax", "#e9dcbc", "#cdb987", rough=0.45, bump=0.1, grime=0.1, soft=0.6, sheltered=True)


def candle(kit, at, tall=0.12, *, wide=0.02, watts=1.6, seed=1, light=True):
    def make():
        surface = wax(kit)
        body = kit.turned([(wide * 1.25, 0), (wide * 1.1, 0.006), (wide, 0.02), (wide * 0.98, tall * 0.9), (wide * 1.04, tall), (wide * 0.6, tall - 0.006), (0.002, tall - 0.008)], (0, 0, 0), surface, sides=16)
        runs = [kit.tube([(math.cos(a) * wide, math.sin(a) * wide, tall), (math.cos(a) * wide * 1.06, math.sin(a) * wide * 1.06, tall * low), (math.cos(a) * wide * 1.1, math.sin(a) * wide * 1.1, tall * low - 0.012)], [0.003, 0.0035, 0.005], surface, sides=6) for a, low in ((0.4, 0.55), (2.1, 0.3), (4.4, 0.7))]
        wick = kit.tube([(0, 0, tall - 0.01), (0.001, 0, tall + 0.012)], 0.0012, kit.surface("wick", "#15100c"))
        flame = tongues(kit, 0.012, 0.05, 1, fire_surface(kit, "candle flame", 14.0, ("#ffe9b0", "#ffb04a", "#ff7a22")), 3)[0]
        flame.data.transform(Matrix.Translation((0, 0, tall + 0.002)) @ Matrix.Diagonal((3.4, 3.4, 1, 1)))
        return [body, *runs, wick, flame]

    kit.again(kit.model(f"candle {tall} {wide}", make), at, seed * 1.7)
    if light:
        kit.lamp(Vector(at) + Vector((0, 0, tall + 0.035)), "#ff9d4d", watts, size=0.025, kind="fire", always=True)


# Things


def pillow(kit, size, at, surface, *, turn=0.0, power=0.45, rings=20, sides=32, name="pillow"):
    """Something stuffed, from a loaf (`power` 1) to a seat with square corners (`power` 0.3)."""
    def curve(value):
        return np.sign(value) * np.abs(value) ** power

    up, around = np.linspace(-math.pi / 2, math.pi / 2, rings), np.linspace(0, math.tau, sides, endpoint=False)
    u, a = np.meshgrid(up, around, indexing="ij")
    points = np.stack([curve(np.cos(u)) * curve(np.cos(a)), curve(np.cos(u)) * curve(np.sin(a)), curve(np.sin(u))], axis=-1) * np.array(size) / 2
    one = surface_mesh(kit, name, points, surface, around=True)
    one.location, one.rotation_euler = at, turn if isinstance(turn, tuple) else (0, 0, turn)
    return one


def tinted(kit, name, colour, *, clear=0.6, rough=0.04):
    """Coloured glass that light passes without being broken."""
    return kit.glass(name, tuple(channel * clear + (1 - clear) * 0.02 for channel in colour_of(colour)), rough)


BOTTLES = {
    "round": [(0.036, 0), (0.038, 0.01), (0.038, 0.17), (0.034, 0.195), (0.016, 0.225), (0.0135, 0.24), (0.0135, 0.285), (0.016, 0.287), (0.016, 0.3), (0.012, 0.302)],
    "squat": [(0.05, 0), (0.054, 0.012), (0.054, 0.1), (0.045, 0.135), (0.018, 0.16), (0.015, 0.175), (0.015, 0.2), (0.02, 0.202), (0.02, 0.225), (0.016, 0.228)],
    "tall": [(0.03, 0), (0.032, 0.008), (0.031, 0.24), (0.024, 0.275), (0.012, 0.3), (0.012, 0.36), (0.015, 0.362), (0.015, 0.378), (0.01, 0.38)],
    "bell": [(0.045, 0), (0.047, 0.01), (0.03, 0.12), (0.034, 0.16), (0.026, 0.2), (0.013, 0.215), (0.013, 0.255), (0.019, 0.257), (0.022, 0.275), (0.014, 0.295)],
}


def bottle(kit, form, colour, label="#d8d2c0"):
    def make():
        profile = BOTTLES[form]
        body = kit.turned(profile, (0, 0, 0), tinted(kit, f"bottle {colour}", colour), sides=20)
        cap = kit.turned([(profile[-3][0] * 1.12, profile[-3][1]), (profile[-3][0] * 1.12, profile[-1][1] + 0.004), (0.002, profile[-1][1] + 0.005)], (0, 0, 0), kit.surface("caps", "#8c8474", rough=0.3, metal=0.9, sheltered=True), sides=14)
        wide, high = profile[2][0], profile[2][1]
        paper = hoop(kit, [(wide * 1.012, high * 0.28), (wide * 1.014, high * 0.29), (wide * 1.014, high * 0.8), (wide * 1.012, high * 0.81)], (0, 0, 0), kit.surface(f"label {label}", label, rough=0.7, grime=0.2, sheltered=True), sides=20)
        return [body, cap, paper] if form != "bell" else [body, cap]

    return kit.model(f"bottle {form} {colour} {label}", make)


def goblet(kit, form="tumbler", drink="#c8742a"):
    def make():
        glass = kit.glass("drinking glass", (0.93, 0.96, 0.97), 0.02)
        full = tinted(kit, f"drink {drink}", drink, clear=0.8)
        if form == "tumbler":
            return [kit.turned([(0.034, 0), (0.036, 0.004), (0.04, 0.095), (0.0385, 0.095), (0.034, 0.012), (0.001, 0.011)], (0, 0, 0), glass, sides=24),
                    kit.turned([(0.033, 0.013), (0.0365, 0.055), (0.001, 0.0552)], (0, 0, 0), full, sides=24)]
        return [kit.turned([(0.035, 0), (0.034, 0.003), (0.005, 0.008), (0.004, 0.075), (0.02, 0.09), (0.046, 0.15), (0.045, 0.15), (0.019, 0.092), (0.001, 0.088)], (0, 0, 0), glass, sides=24),
                kit.turned([(0.004, 0.09), (0.02, 0.0935), (0.036, 0.13), (0.001, 0.1302)], (0, 0, 0), full, sides=24)]

    return kit.model(f"glass {form} {drink}", make)


def barrel(kit, wood, iron, *, high=0.95, wide=0.33):
    """Staves and hoops, standing at the origin."""
    def make():
        staves, steps, belly = 20, 10, wide * 0.2
        heights = np.linspace(0, high, steps + 1)
        radius = wide + belly * np.sin(heights / high * math.pi)
        rng = np.random.default_rng(5)
        made = []
        for index in range(staves):
            a0, a1 = (index + 0.035) / staves * math.tau, (index + 0.965) / staves * math.tau
            out = radius * 1.0 + rng.normal(0, 0.0015)
            ring = [(a0, out - 0.03), (a0, out - 0.004), (a0 + 0.012, out), ((a0 + a1) / 2, out * 1.004), (a1 - 0.012, out), (a1, out - 0.004), (a1, out - 0.03)]
            points = np.stack([np.column_stack([np.cos(a) * r, np.sin(a) * r, heights]) for a, r in ring], axis=1)
            offset = rng.uniform(0, 50)
            grain = np.stack([np.column_stack([heights + offset, np.full(steps + 1, a * wide), np.full(steps + 1, offset)]) for a, _ in ring], axis=1)
            made.append(surface_mesh(kit, "stave", points, wood, grain=grain, smooth=False))
        for at in (0.05, 0.2, 0.33, 0.67, 0.8, 0.95):
            r = wide + belly * math.sin(at * math.pi) + 0.003
            tall = 0.034
            made.append(hoop(kit, [(r - 0.004, at * high - tall / 2), (r + 0.004, at * high - tall / 2), (r + 0.004, at * high + tall / 2), (r - 0.004, at * high + tall / 2)], (0, 0, 0), iron, sides=48))
        lid = Pieces(9)
        for index in range(6):
            x = (index - 2.5) * wide / 3.05
            lid.add((wide / 3.1, 2 * math.sqrt(max(wide ** 2 - (abs(x) + wide / 6) ** 2, 0.002)), 0.03), (x, 0, high - 0.05), chamfer=0.003)
            lid.add((wide / 3.1, 2 * math.sqrt(max(wide ** 2 - (abs(x) + wide / 6) ** 2, 0.002)), 0.03), (x, 0, 0.05), chamfer=0.003)
        made.append(lid.built(kit, wood, "lid"))
        made.append(kit.turned([(wide - 0.015, high - 0.1), (wide - 0.015, high - 0.066)], (0, 0, 0), wood, sides=40))
        return made

    return kit.model(f"barrel {high} {wide}", make)


def chain(kit, start, end, iron, *, link=0.055, sag=0.0):
    start, end = Vector(start), Vector(end)

    def make():
        around = [i / 14 * math.tau for i in range(15)]
        return kit.tube([(math.cos(a) * 0.3 * link, 0, math.sin(a) * 0.62 * link) for a in around], link * 0.11, iron, sides=8)

    model = kit.model(f"link {link}", make)[0]
    count = max(1, int((end - start).length * (1 + sag) / (link * 0.98)))

    def spot(t):
        return start.lerp(end, t) - UP * sag * 4 * t * (1 - t) * (end - start).length * 0.5

    for index in range(count):
        t = (index + 0.5) / count
        way = (spot(min(1, t + 0.01)) - spot(max(0, t - 0.01))).normalized()
        twin = kit.again(model, (0, 0, 0))[0]
        twin.matrix_world = Matrix.Translation(spot(t)) @ way.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Rotation(index % 2 * math.pi / 2 + 0.2, 4, "Z")


def cloth(kit, wide, high, surface, *, emblem=None, folds=3, wave=0.05, tip=0.0, step=0.02, seed=1, name="cloth"):
    """A banner hanging from the origin and facing -Y. `emblem` is a second surface and a function of u in -1..1 and v in 0..1 from the top."""
    columns, rows = int(wide / step) + 1, int(high / step) + 1
    u, v = np.meshgrid(np.linspace(-1, 1, columns), np.linspace(0, 1, rows))
    rng = np.random.default_rng(seed)
    phase = rng.uniform(0, math.tau, 3)
    drop = high * (1 - tip * np.abs(u) * v ** 6)
    loose = 0.25 + 0.75 * v
    y = wave * loose * (np.sin(u * folds * math.pi + phase[0] + v * 1.2) + 0.4 * np.sin(u * folds * 2.3 * math.pi + phase[1] - v * 2.0)) + 0.03 * np.sin(v * 5 + phase[2]) * v
    points = np.stack([u * wide / 2 * (1 - 0.03 * v), y, -v * drop], axis=-1)
    one = surface_mesh(kit, name, points[::-1], surface, grain=np.stack([u * wide / 2, v * high, v * 0], axis=-1)[::-1])
    if emblem:
        second, inside = emblem
        one.data.materials.append(second)
        middle_u, middle_v = (u[:-1, :-1] + u[1:, 1:]) / 2, (v[:-1, :-1] + v[1:, 1:]) / 2
        one.data.polygons.foreach_set("material_index", inside(middle_u, middle_v)[::-1].astype(np.int32).ravel())
    return one


def rubble(kit, count, spots, surface, *, size=(0.05, 0.22), seed=1):
    """`spots` gives a place for a number between 0 and 1 and a random source."""
    rng = np.random.default_rng(seed)
    forms = [kit.model(f"rubble {surface.name} {index}", lambda index=index: _stone(kit, surface, index)) for index in range(5)]
    for index in range(count):
        scale = size[0] + (size[1] - size[0]) * rng.random() ** 2.5
        at = spots(index / count, rng)
        twin = kit.again(forms[index % 5], (0, 0, 0))[0]
        twin.matrix_world = Matrix.Translation(Vector(at) + UP * scale * 0.3) @ Matrix(np.linalg.qr(rng.normal(size=(3, 3)))[0]).to_4x4() @ Matrix.Diagonal((scale, scale * rng.uniform(0.6, 1), scale * rng.uniform(0.5, 0.9), 1))


def _stone(kit, surface, seed):
    """A broken block: a lump cut off by planes."""
    rng = np.random.default_rng(seed + 40)
    one = kit.boulder(1.0, surface, seed, detail=4, rugged=0.12)
    points = np.empty(len(one.data.vertices) * 3, np.float32)
    one.data.vertices.foreach_get("co", points)
    points = points.reshape(-1, 3)
    for _ in range(11):
        way = rng.normal(size=3)
        way /= np.linalg.norm(way)
        points -= np.maximum(points @ way - rng.uniform(0.42, 0.72), 0)[:, None] * way * 0.97
    one.data.vertices.foreach_set("co", points.ravel())
    one.data.shade_smooth()
    one.data.set_sharp_from_angle(angle=math.radians(28))
    return one


# Pictures


def font(size):
    return ImageFont.load_default(size)


def picture(kit, name, drawn, *, glow=0.0, rough=0.5, worn=0.3):
    """A surface showing what was drawn with PIL, laid out by the texture coordinates of `sheet`."""
    if name in kit.surfaces:
        return kit.surfaces[name]
    made = kit.surfaces[name] = bpy.data.materials.new(name)
    drawn = drawn.convert("RGBA").transpose(1)
    image = bpy.data.images.new(name, *drawn.size)
    image.pixels.foreach_set(np.asarray(drawn, np.float32).ravel() / 255)
    image.pack()
    n = fresh(made.node_tree)
    seen = n.new("ShaderNodeTexImage", 0, {"image": image}, Vector=n.new("ShaderNodeUVMap", 0))
    shader = n.tree.nodes.new("ShaderNodeBsdfPrincipled")
    where = n.new("ShaderNodeNewGeometry", 0)
    dirt = n.noise(where, 5.0, 8, 0.65).smooth(0.5, 0.75) * worn
    if glow:
        plug(n.tree, seen, shader.inputs["Emission Color"])
        shader.inputs["Emission Strength"].default_value = glow
        plug(n.tree, (0.01, 0.012, 0.014), shader.inputs["Base Color"])
    else:
        plug(n.tree, n.mix(dirt, seen, (0.12, 0.1, 0.08)), shader.inputs["Base Color"])
    plug(n.tree, n.number(rough) + dirt * 0.4, shader.inputs["Roughness"])
    kit._finish(made, shader.outputs[0])
    return made


def sheet(kit, at, wide, high, surface, *, turn=(math.pi / 2, 0, 0)):
    """A flat picture. Without a turn of its own it stands upright and faces the camera."""
    one = kit.shape("sheet", [(-wide / 2, -high / 2, 0), (wide / 2, -high / 2, 0), (wide / 2, high / 2, 0), (-wide / 2, high / 2, 0)], [(0, 1, 2, 3)], surface, at=at, turn=turn)
    one.data.uv_layers.new(name="UVMap").data.foreach_set("uv", [0, 0, 1, 0, 1, 1, 0, 1])
    return one


STROKES = {
    "A": [[(0, 0), (0, 4), (2, 6), (4, 4), (4, 0)], [(0, 2.4), (4, 2.4)]], "B": [[(0, 0), (0, 6), (3, 6), (4, 5), (3, 3.2), (0, 3.2)], [(3, 3.2), (4, 1.8), (3, 0), (0, 0)]],
    "D": [[(0, 0), (0, 6), (2.4, 6), (4, 4.4), (4, 1.6), (2.4, 0), (0, 0)]], "E": [[(4, 0), (0, 0), (0, 6), (4, 6)], [(0, 3.1), (3, 3.1)]],
    "I": [[(1, 0), (1, 6)]], "K": [[(0, 0), (0, 6)], [(4, 6), (0, 2.6)], [(1.4, 3.7), (4, 0)]], "L": [[(0, 6), (0, 0), (3.6, 0)]], "M": [[(0, 0), (0, 6), (2, 3), (4, 6), (4, 0)]],
    "N": [[(0, 0), (0, 6), (4, 0), (4, 6)]], "O": [[(1.2, 0), (0, 1.2), (0, 4.8), (1.2, 6), (2.8, 6), (4, 4.8), (4, 1.2), (2.8, 0), (1.2, 0)]],
    "R": [[(0, 0), (0, 6), (3, 6), (4, 4.6), (3, 3), (0, 3)], [(2, 3), (4, 0)]], "S": [[(4, 5), (3, 6), (1, 6), (0, 5), (0.4, 3.6), (3.6, 2.4), (4, 1), (3, 0), (1, 0), (0, 1)]],
    "T": [[(0, 6), (4, 6)], [(2, 6), (2, 0)]], "U": [[(0, 6), (0, 1.3), (1.3, 0), (2.7, 0), (4, 1.3), (4, 6)]], "V": [[(0, 6), (2, 0), (4, 6)]], "X": [[(0, 0), (4, 6)], [(0, 6), (4, 0)]],
    "Y": [[(0, 6), (2, 3), (4, 6)], [(2, 3), (2, 0)]], "Z": [[(0, 6), (4, 6), (0, 0), (4, 0)]],
}


def neon(kit, word, within, high, colour, *, power=14.0, thick=0.012, holder=None, off=0.05):
    """A word bent out of glass tubes on a wall given by `frame`, starting at its origin. Returns how long it is."""
    shine, holder = kit.light(f"neon {colour}", colour, power), holder or kit.surface("neon holder", "#17181b", rough=0.5)
    unit, at = high / 6, 0.0
    for letter in word:
        if letter != " ":
            for line in STROKES[letter]:
                points = [within @ Vector((at + x * unit, -off, z * unit)) for x, z in line]
                kit.tube(points, thick, shine, sides=10)
                for x, z in (line[0], line[-1]):
                    kit.tube([within @ Vector((at + x * unit, -off, z * unit)), within @ Vector((at + x * unit, 0.02, z * unit))], thick * 1.25, holder, sides=8)
        at += (2 if letter == "I" else 5.6) * unit
    long = at - 1.6 * unit
    kit.mark("neon", within @ Vector((long / 2, -off, high / 2)), long / 2)
    return long
