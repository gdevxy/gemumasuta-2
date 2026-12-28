"""What the places of the near future share: a quick way to put many parts together, facades, rooms behind windows, signs, cars."""
import math
from contextlib import contextmanager

import bpy
import numpy as np
from mathutils import Matrix, Vector

from kit import srgb
from nodes import Value, fresh, plug

BOLD = "/System/Library/Fonts/ヒラギノ角ゴシック W8.ttc"
NEON = {"red": "#ff2a3c", "magenta": "#ff2f9e", "cyan": "#25d8ff", "amber": "#ff9a2e", "green": "#3dffa0", "violet": "#8a5cff", "white": "#dfeeff"}

SHINE = {"NIGHT": 1.0, "EVENING": 0.42, "MORNING": 0.3, "DAY": 0.16}


def _chamfered():
    """Corners and faces of a box whose edges are cut off, as signs and axes to be scaled later."""
    signs = [Vector((x, y, z)) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    spots = [signs[c] - Vector([0.0 if axis == k else 0.2 * signs[c][axis] for axis in range(3)]) for c in range(8) for k in range(3)]
    index = {(tuple(signs[c]), k): c * 3 + k for c in range(8) for k in range(3)}
    faces = []
    for k in range(3):
        a, b = (k + 1) % 3, (k + 2) % 3
        for s in (-1, 1):
            ring = []
            for sa, sb in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                corner = [0, 0, 0]
                corner[k], corner[a], corner[b] = s, sa, sb
                ring.append(index[(tuple(map(float, corner)), k)])
            faces.append(ring)
            for t in (-1, 1):
                low, high = [0, 0, 0], [0, 0, 0]
                low[k] = high[k] = s
                low[a] = high[a] = t
                low[b], high[b] = -1, 1
                low, high = tuple(map(float, low)), tuple(map(float, high))
                faces.append([index[(low, k)], index[(low, a)], index[(high, a)], index[(high, k)]])
    faces += [[c * 3, c * 3 + 1, c * 3 + 2] for c in range(8)]
    outward = []
    for face in faces:
        a, b, c = (spots[i] for i in face[:3])
        outward.append(face if (b - a).cross(c - a).dot(sum((spots[i] for i in face), Vector())) > 0 else face[::-1])
    sign = np.repeat(np.array([tuple(s) for s in signs]), 3, axis=0)
    own = np.tile(np.eye(3), (8, 1))
    return sign, own, outward


SIGN, OWN, CHAMFERED = _chamfered()
PLAIN_SIGN = SIGN[::3]
PLAIN = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]


def frame(at=(0, 0, 0), turn=0.0):
    return Matrix.Translation(at) @ (Matrix.Rotation(turn, 4, "Z") if isinstance(turn, (int, float)) else turn.to_4x4())


class Assembly:
    """Collects thousands of parts and makes a single mesh of them. Everything is placed inside the current frame."""

    def __init__(self, kit):
        self.kit = kit
        self.base = Matrix.Identity(4)
        self.surfaces, self.boxes, self.chunks = [], [], []

    @contextmanager
    def within(self, at, turn=0.0):
        before, self.base = self.base, self.base @ frame(at, turn)
        yield self
        self.base = before

    def world(self, at):
        return self.base @ Vector(at)

    def _slot(self, surface):
        if surface not in self.surfaces:
            self.surfaces.append(surface)
        return self.surfaces.index(surface)

    def box(self, size, at, surface, *, turn=0.0, bevel=0.01):
        """`at` is the middle of its foot, as with the box of the kit."""
        place = self.base @ frame(at, turn) @ Matrix.Translation((0, 0, size[2] / 2))
        self.boxes.append((place, size, min(bevel, min(size) * 0.3), self._slot(surface)))

    def beam(self, start, end, thick, surface, *, bevel=0.008):
        start, end = Vector(start), Vector(end)
        wide, deep = thick if isinstance(thick, tuple) else (thick, thick)
        self.box((wide, deep, (end - start).length), start, surface, turn=(end - start).to_track_quat("Z", "Y").to_matrix(), bevel=bevel)

    def mesh(self, vertices, faces, surface, *, smooth=False, uv=None, normals=None):
        """`normals` holds one direction for every corner of every face."""
        vertices = np.asarray([tuple(v) for v in vertices] if not isinstance(vertices, np.ndarray) else vertices, dtype=float)
        if not len(vertices):
            return
        around = np.array(self.base)
        self.chunks.append((vertices @ around[:3, :3].T + around[:3, 3], faces, self._slot(surface), smooth, uv, None if normals is None else normals @ around[:3, :3].T))

    def face(self, corners, surface, uv=None):
        self.mesh(corners, [list(range(len(corners)))], surface, uv=uv)

    def upright(self, x0, x1, z0, z1, y, surface, uv=None):
        """A rectangle that looks towards -y."""
        self.face([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], surface, uv=uv)

    def pole(self, start, end, thick, surface, *, thin=None, sides=12):
        self.pipe([start, end], [thick, thick if thin is None else thin], surface, sides=sides)

    def pipe(self, points, thick, surface, *, sides=8, caps=True):
        points = [Vector(p) for p in points]
        radii = thick if isinstance(thick, (list, tuple)) else [thick] * len(points)
        first = (points[1] - points[0]).normalized()
        side = first.orthogonal().normalized()
        ring_angles = [math.tau * s / sides for s in range(sides)]
        vertices = []
        for index, (point, radius) in enumerate(zip(points, radii)):
            way = (points[min(index + 1, len(points) - 1)] - points[max(index - 1, 0)]).normalized()
            side = (side - way * side.dot(way)).normalized()
            other = way.cross(side)
            vertices += [point + (side * math.cos(a) + other * math.sin(a)) * radius for a in ring_angles]
        faces = [[r * sides + s, r * sides + (s + 1) % sides, (r + 1) * sides + (s + 1) % sides, (r + 1) * sides + s] for r in range(len(points) - 1) for s in range(sides)]
        self.mesh(vertices, faces, surface, smooth=True)
        if caps:
            last = (len(points) - 1) * sides
            self.mesh(vertices[:sides], [list(range(sides))[::-1]], surface)
            self.mesh(vertices[last:], [list(range(sides))], surface)

    def cable(self, start, end, sag, thick, surface, steps=14):
        start, end = Vector(start), Vector(end)
        self.pipe([start.lerp(end, t / steps) - Vector((0, 0, sag * 4 * (t / steps) * (1 - t / steps))) for t in range(steps + 1)], thick, surface, sides=5, caps=False)

    def turned(self, profile, at, surface, *, sides=24, axis=None):
        """(radius, height) from bottom to top, standing up or along `axis`."""
        lay = Vector(axis).to_track_quat("Z", "Y").to_matrix() if axis else Matrix.Identity(3)
        with self.within(at, lay):
            vertices = [(r * math.cos(math.tau * s / sides), r * math.sin(math.tau * s / sides), z) for r, z in profile for s in range(sides)]
            for ring in range(len(profile) - 1):
                self.mesh(vertices[ring * sides:(ring + 2) * sides], [[s, (s + 1) % sides, sides + (s + 1) % sides, sides + s] for s in range(sides)], surface, smooth=True)
            self.mesh(vertices[:sides], [list(range(sides))[::-1]], surface)
            self.mesh(vertices[-sides:], [list(range(sides))], surface)

    def prism(self, outline, low, high, surface, *, cap=None, shrink=1.0, smooth=False):
        """An outline pulled up. Its walls know how many metres along and up they are."""
        count = len(outline)
        length = 0.0
        for index in range(count):
            a, b = Vector(outline[index]), Vector(outline[(index + 1) % count])
            wide = (b - a).length
            self.mesh([(*a, low), (*b, low), (*(b * shrink), high), (*(a * shrink), high)], [[0, 1, 2, 3]], surface, smooth=smooth,
                      uv=[(length, low), (length + wide, low), (length + wide, high), (length, high)])
            length += wide
        self.mesh([(*(Vector(p) * shrink), high) for p in outline], [list(range(count))], cap or surface)

    def add(self, objects):
        """Takes over finished objects with all their modifiers, and removes them."""
        around = bpy.context.evaluated_depsgraph_get()
        for one in objects if isinstance(objects, (list, tuple)) else [objects]:
            mesh = bpy.data.meshes.new_from_object(one.evaluated_get(around))
            place = np.array(one.matrix_basis)
            spots = np.empty(len(mesh.vertices) * 3)
            mesh.vertices.foreach_get("co", spots)
            spots = spots.reshape(-1, 3) @ place[:3, :3].T + place[:3, 3]
            directions = np.empty(len(mesh.loops) * 3)
            mesh.corner_normals.foreach_get("vector", directions)
            directions = directions.reshape(-1, 3) @ place[:3, :3].T
            by_slot = {}
            for polygon in mesh.polygons:
                by_slot.setdefault(polygon.material_index, []).append(polygon)
            for slot, polygons in by_slot.items():
                corners = np.concatenate([np.array(polygon.loop_indices) for polygon in polygons])
                self.mesh(spots, [list(polygon.vertices) for polygon in polygons], mesh.materials[slot], smooth=True, normals=directions[corners])
            bpy.data.objects.remove(one)
            bpy.data.meshes.remove(mesh)
        return self

    def _box_chunks(self):
        for bevelled in (True, False):
            chosen = [one for one in self.boxes if (one[2] > 0) == bevelled]
            if not chosen:
                continue
            places = np.array([np.array(one[0]) for one in chosen])
            half = np.array([one[1] for one in chosen]) / 2
            cut = np.array([one[2] for one in chosen])[:, None, None]
            sign, faces = (SIGN, CHAMFERED) if bevelled else (PLAIN_SIGN, PLAIN)
            spots = sign[None] * (half[:, None] - (cut * (1 - OWN[None]) if bevelled else 0.0))
            spots = np.einsum("nij,nvj->nvi", places[:, :3, :3], spots) + places[:, None, :3, 3]
            corners = np.concatenate([np.array(face) for face in faces])
            sizes = np.array([len(face) for face in faces])
            shift = np.arange(len(chosen)) * len(sign)
            yield spots.reshape(-1, 3), (corners[None] + shift[:, None]).ravel(), np.tile(sizes, len(chosen)), np.repeat([one[3] for one in chosen], len(faces))

    def done(self, name):
        spots, corners, sizes, slots, smooth, uvs, normals = [], [], [], [], [], [], []
        count = 0
        for vertices, loops, size, slot in self._box_chunks():
            spots.append(vertices), corners.append(loops + count), sizes.append(size), slots.append(slot)
            smooth.append(np.zeros(len(size), bool)), uvs.append(np.zeros((len(loops), 2))), normals.append(np.zeros((len(loops), 3)))
            count += len(vertices)
        for vertices, faces, slot, round_, uv, directions in self.chunks:
            loops = np.concatenate([np.asarray(face) for face in faces])
            spots.append(vertices), corners.append(loops + count), sizes.append(np.array([len(face) for face in faces]))
            slots.append(np.full(len(faces), slot)), smooth.append(np.full(len(faces), round_))
            uvs.append(np.asarray(uv, float)[loops] if uv is not None else np.zeros((len(loops), 2)))
            normals.append(np.zeros((len(loops), 3)) if directions is None else directions)
            count += len(vertices)
        spots, corners, sizes = np.concatenate(spots), np.concatenate(corners), np.concatenate(sizes)
        mesh = bpy.data.meshes.new(name)
        mesh.vertices.add(len(spots))
        mesh.vertices.foreach_set("co", spots.astype(np.float32).ravel())
        mesh.loops.add(len(corners))
        mesh.loops.foreach_set("vertex_index", corners.astype(np.int32))
        mesh.polygons.add(len(sizes))
        mesh.polygons.foreach_set("loop_start", (np.cumsum(sizes) - sizes).astype(np.int32))
        for surface in self.surfaces:
            mesh.materials.append(surface)
        mesh.polygons.foreach_set("material_index", np.concatenate(slots).astype(np.int32))
        mesh.polygons.foreach_set("use_smooth", np.concatenate(smooth))
        mesh.uv_layers.new(name="UVMap").data.foreach_set("uv", np.concatenate(uvs).astype(np.float32).ravel())
        mesh.update(calc_edges=True)
        if any(chunk[5] is not None for chunk in self.chunks):
            mesh.normals_split_custom_set(np.concatenate(normals).tolist())
        return self.kit._place(name, mesh, None, (0, 0, 0), 0.0)


def model(kit, name, make):
    """A pattern for `kit.again`, put together by `make(assembly)`."""
    def together():
        parts = Assembly(kit)
        make(parts)
        return parts.done(name)
    return kit.model(name, together)


# Light


def shining(kit, name, strength):
    """A coloured tube or a lit letter, dimmer against daylight."""
    colour = NEON.get(name, name)
    return kit.light(f"neon {name}", colour, strength * SHINE[kit.air.time])


def tone_of(n, chance, tones):
    colour = tones[0]
    for index, tone in enumerate(tones[1:], 1):
        colour = n.mix(chance.above(index / len(tones)), colour, tone)
    return colour


HOMES = ("#ffb266", "#ffc98a", "#ff9d4d", "#ffe2bd", "#a9d2ff", "#ff7fae")
OFFICES = ("#fff0d8", "#e6f1ff", "#ffe0b0", "#cfe6ff")
SHOPS = ("#ffe9c9", "#e4f3ff", "#ffc37d", "#9fe8ff", "#ff9ecb")


def rooms(kit, name, wide, tall, deep, *, lit=0.4, power=2.0, tones=HOMES, shop=False, curtains=0.6):
    """Glass with a whole room behind it, which shifts as one walks past although it is only painted by formula.

    The glass must know which part of which room it shows: whole numbers count rooms, the rest is the place inside one.
    """
    if name in kit.surfaces:
        return kit.surfaces[name]
    made = kit.surfaces[name] = bpy.data.materials.new(name)
    tree = made.node_tree
    n = fresh(tree)
    geometry = tree.nodes.new("ShaderNodeNewGeometry")
    along = tree.nodes.new("ShaderNodeTangent")
    along.direction_type = "UV_MAP"
    x, y, _ = n.split(n.new("ShaderNodeUVMap", 0))
    room_x, room_y = x.floor(), y.floor()
    u, v = x.fract(), y.fract()
    house = n.new("ShaderNodeObjectInfo", 0)
    house = Value(tree, house.socket.node.outputs["Random"])
    run, rise = _dot(n, geometry.outputs["Incoming"], along.outputs[0]) * (-1.0 / wide), n.split(geometry.outputs["Incoming"])[2] * (-1.0 / tall)
    into = (_dot(n, geometry.outputs["Incoming"], geometry.outputs["True Normal"]).abs() / deep).max(0.001)
    to_side, to_floor, to_back = (run.above(0.0) - u) / run, (rise.above(0.0) - v) / rise, n.number(1.0) / into
    way = to_side.min(to_floor).min(to_back)
    hu, hv, hd = u + run * way, v + rise * way, into * way
    back, level = to_back.min(to_side) + 0.0, to_floor
    on_level = (to_side.min(to_back)).above(level)
    on_back = (to_side.min(to_floor)).above(to_back)
    ident = n.join(room_x, room_y, house * 91.0)
    dice = n.new("ShaderNodeTexWhiteNoise", 1, Vector=ident)
    r1, r2, r3 = n.split(dice)
    more = n.new("ShaderNodeTexWhiteNoise", 1, Vector=n.join(room_x + 17.0, room_y + 5.0, house * 37.0))
    r4, r5, r6 = n.split(more)
    dx, dy, dz = (hu - 0.5) * wide, (hv - 0.93) * tall, (hd - 0.45) * deep
    near = n.number(1.6) / (dx * dx + dy * dy + dz * dz + 1.1)
    wall = n.mix(r4, srgb("#d9c7a9"), srgb("#8f9aa3"))
    wall = n.mix(on_level, wall, n.mix(rise.above(0.0), srgb("#4a3524"), srgb("#d8d4cc")))
    if shop:
        run_along = n.between(on_back, hd * deep, hu * wide) * 9.0
        spot = n.join(run_along.floor(), (hv * 11.0).floor(), room_x * 3.0 + room_y * 11.0)
        goods, size = n.new("ShaderNodeTexWhiteNoise", 1, Vector=spot), n.new("ShaderNodeTexWhiteNoise", 0, Vector=spot)
        there = (size * 0.55 + 0.35).above((hv * 11.0).fract()) * (run_along.fract() - 0.5).abs().smooth(0.47, 0.42)
        wares = n.mix(0.55, n.mix(0.5, goods, wall), srgb("#4a4038"))
        wall = n.mix((1.0 - on_level) * hv.smooth(0.62, 0.6), wall, n.mix(there, srgb("#2b2723"), wares))
    else:
        piece = n.new("ShaderNodeTexWhiteNoise", 0, Vector=n.join((hu * 4.0 + r3).floor(), room_x + r4 * 9.0, room_y))
        thing = (piece * 0.62 - hv).above(0.0) * on_back
        wall = n.mix(thing * 0.85, wall, n.mix(piece, srgb("#3a2a20"), srgb("#5a4a3c")))
        picture = ((hu - 0.3 - r5 * 0.4).abs().smooth(0.1, 0.09) * (hv - 0.6).abs().smooth(0.1, 0.09)) * on_back
        wall = n.mix(picture * 0.8, wall, tone_of(n, r6, [srgb("#28414f"), srgb("#7a2f2a"), srgb("#c9b458")]))
    lamp = on_level * rise.above(0.0) * (hu - 0.5).abs().smooth(0.17, 0.15) * (hd - 0.45).abs().smooth(0.24, 0.22)
    glow = n.mix(lamp, n.mix(1.0, wall, n.join(near, near, near), "MULTIPLY"), (3.0, 3.0, 3.0))
    if curtains:
        drawn = r5.smooth(1.0 - curtains, 1.0) * 0.5
        cloth = (drawn + (u - 0.5).abs() - 0.5).above(0.0)
        folds = (u * wide * 34.0 + r6 * 9.0).sin() * 0.18 + 0.5
        glow = n.mix(cloth, glow, n.join(folds, folds * 0.92, folds * 0.8))
    tone = tone_of(n, r2, [srgb(one) for one in tones])
    share = {"NIGHT": lit, "EVENING": lit * 1.1, "MORNING": lit * 0.6, "DAY": lit * 0.35}[kit.air.time]
    on = r1.smooth(1.0 - share, 1.0 - share + 0.02) * (r3 * 0.7 + 0.45)
    daylight = {"NIGHT": 0.004, "EVENING": 0.03, "MORNING": 0.05, "DAY": 0.12}[kit.air.time] * (0.6 if kit.air.overcast else 1.0)
    colour = n.mix(1.0, glow, n.mix(on, tuple(daylight * c for c in (0.8, 0.95, 1.1)), n.mix(1.0, tone, (power * SHINE[kit.air.time],) * 3, "MULTIPLY")), "MULTIPLY")
    shader = tree.nodes.new("ShaderNodeBsdfPrincipled")
    wave = n.noise(n.new("ShaderNodeNewGeometry", 0), 0.6, 2)
    for socket, value in {"Base Color": (0.006, 0.008, 0.01), "Roughness": 0.05, "IOR": 1.7, "Emission Color": colour, "Normal": n.bump(wave, 0.08, 0.05)}.items():
        plug(tree, value, shader.inputs[socket])
    shader.inputs["Emission Strength"].default_value = 1.0
    kit._finish(made, shader.outputs[0])
    made.cycles.emission_sampling = "NONE"
    return made


def _dot(n, a, b):
    node = n.tree.nodes.new("ShaderNodeVectorMath")
    node.operation = "DOT_PRODUCT"
    plug(n.tree, a, node.inputs[0])
    plug(n.tree, b, node.inputs[1])
    return Value(n.tree, node.outputs["Value"])


def spill(kit, at, aim, wide, high, colour, watts, kind):
    """The light that something bright throws in front of itself. What shines is modelled, so this one is not to be seen in puddles."""
    one = kit.panel(at, aim, wide, high, NEON.get(colour, colour), watts * SHINE[kit.air.time], kind=kind, always=False)
    if one:
        one.visible_glossy = False
    return one


def lamp(kit, at, colour, watts, **wishes):
    """As the lamp of the kit, but it gives way to the light that is left in the evening."""
    return kit.lamp(at, colour, watts * SHINE[kit.air.time], **wishes)


# Things in the street


def sign(kit, parts, text, at, size, colour, *, wall=None, strength=5.0, watts=60, upright=True, frame_on=True):
    """A lit sign that looks towards -y of its place, `wall` metres (with a sign) away from what holds it."""
    metal = kit.surface("sign body", "#120d14", rough=0.45, metal=0.4, grime=0.2)
    glow = shining(kit, colour, strength)
    letters = len(text) if upright else 1
    wide = size * 1.35 if upright else size * (len(text) * (1.0 if ord(text[0]) > 0x3000 else 0.72) + 0.5)
    tall = size * 1.12 * letters + size * 0.35
    with parts.within(at):
        parts.box((wide, 0.22, tall), (0, 0.12, -tall / 2), metal, bevel=0.03)
        if frame_on:
            edge = 0.035 * min(1.4, max(0.7, size))
            for x in (-1, 1):
                parts.box((edge, edge, tall - 0.12), (x * (wide / 2 - 0.07), -0.02, -tall / 2 + 0.06), glow, bevel=0)
                parts.box((wide - 0.14, edge, edge), (0, -0.02, x * (tall / 2 - 0.07) - edge / 2), glow, bevel=0)
        if wall:
            for z in (-0.32, 0.32):
                parts.beam((math.copysign(wide / 2, wall), 0.12, z * tall), (wall, 0.12, z * tall), 0.07, metal)
        around = parts.base.copy()
    for index in range(letters):
        z = (letters / 2 - 0.5 - index) * size * 1.12 if upright else 0.0
        one = kit.words(text[index] if upright else text, (0, 0, 0), size, glow, deep=0.012, font=BOLD)
        one.matrix_world = around @ Matrix.Translation((0, -0.035, z)) @ Matrix.Rotation(math.pi / 2, 4, "X")
    ahead = around @ Vector((0, -0.35, 0))
    spill(kit, ahead, around @ Vector((0, -3, 0)), wide, tall, colour, watts, "neon")


def street_lamp(kit, tall=8.0, reach=1.8, colour="#ffd9a8"):
    def make(p):
        iron = kit.surface("lamp post", "#2b2f33", "#1a1c1f", rough=0.5, metal=0.6, grime=0.3)
        p.turned([(0.17, 0), (0.17, 0.25), (0.12, 0.35), (0.1, 1.2), (0.075, tall - 0.6), (0.06, tall)], (0, 0, 0), iron, sides=14)
        p.pipe([(0, 0, tall - 0.7), (0.25, 0, tall - 0.15), (0.7, 0, tall + 0.05), (reach, 0, tall + 0.08)], 0.045, iron)
        p.box((0.85, 0.26, 0.09), (reach + 0.2, 0, tall + 0.02), iron, bevel=0.03)
        p.box((0.68, 0.18, 0.015), (reach + 0.2, 0, tall + 0.004), kit.light("lamp head", colour, 14 * SHINE[kit.air.time] if kit.air.lamps else 0.2), bevel=0)
        p.box((0.2, 0.14, 0.4), (0, -0.16, 2.6), iron)
    return model(kit, f"street lamp {tall}", make)


def wheel(kit, p, at, radius, wide, side):
    rubber = kit.surface("tyre", "#17171a", "#0d0d0f", rough=0.85, grime=0.5)
    rim = kit.surface("rim", "#8d9196", "#55585c", rough=0.35, metal=0.9, grime=0.4)
    p.turned([(radius * 0.62, -wide / 2), (radius * 0.93, -wide / 2), (radius, -wide * 0.3), (radius, wide * 0.3), (radius * 0.93, wide / 2), (radius * 0.62, wide / 2)], at, rubber, sides=28, axis=(1, 0, 0))
    x = at[0] + side * wide * 0.42
    p.turned([(radius * 0.64, -0.02), (radius * 0.64, 0.02), (radius * 0.56, 0.03), (radius * 0.55, 0.0)], (x, at[1], at[2]), rim, sides=24, axis=(side, 0, 0))
    p.turned([(radius * 0.16, 0.0), (radius * 0.15, 0.05)], (x, at[1], at[2]), rim, sides=12, axis=(side, 0, 0))
    for spoke in range(5):
        a = math.tau * spoke / 5
        p.beam((x + side * 0.03, at[1], at[2]), (x + side * 0.025, at[1] + math.cos(a) * radius * 0.6, at[2] + math.sin(a) * radius * 0.6), (0.03, radius * 0.16), rim)


def slab(kit, side, half, surface, soft, *, lean=None, low=0.0):
    """A side view (y, z) made as wide as a car. `lean` pulls its upper edge inwards."""
    count = len(side)
    def across(z):
        return half - (lean * (z - low) if lean else 0.0)
    vertices = [(-across(z), y, z) for y, z in side] + [(across(z), y, z) for y, z in side]
    faces = [list(range(count)), [count + i for i in reversed(range(count))]] + [[(i + 1) % count, i, count + i, count + (i + 1) % count] for i in range(count)]
    one = kit.shape("slab", vertices, faces, surface)
    edge = one.modifiers.new("edge", "BEVEL")
    edge.width, edge.segments, edge.limit_method, edge.angle_limit = soft, 4, "ANGLE", math.radians(24)
    one.data.shade_smooth()
    one.data.set_sharp_from_angle(angle=math.radians(50))
    normals = one.modifiers.new("normals", "WEIGHTED_NORMAL")
    normals.keep_sharp = True
    return one


def arch(y, radius, low, steps=9):
    """The way over a wheel, from front to back."""
    start = math.asin(max(-1.0, min(1.0, low / radius)))
    return [(y + math.cos(a) * radius, 0.33 + math.sin(a) * radius) for a in np.linspace(math.pi - start, start, steps)]


CARS = {
    "sedan": {"half": 0.92, "wheels": (-1.42, 1.42), "wheel": 0.34,
              "nose": [(2.28, 0.34), (2.34, 0.55), (2.26, 0.7), (1.05, 0.93)], "tail": [(-1.75, 0.99), (-2.24, 0.95), (-2.32, 0.7), (-2.26, 0.34)],
              "cabin": [(1.12, 0.9), (0.18, 1.44), (-0.95, 1.46), (-1.95, 0.95)], "lean": 0.36},
    "hatch": {"half": 0.86, "wheels": (-1.2, 1.22), "wheel": 0.32,
              "nose": [(1.9, 0.32), (1.96, 0.6), (1.86, 0.82), (1.2, 0.98)], "tail": [(-1.8, 1.0), (-1.88, 0.7), (-1.84, 0.32)],
              "cabin": [(1.3, 0.94), (0.55, 1.56), (-1.35, 1.6), (-1.78, 0.98)], "lean": 0.26},
    "van": {"half": 0.88, "wheels": (-1.25, 1.4), "wheel": 0.32,
            "nose": [(2.12, 0.34), (2.16, 0.62), (2.1, 0.98)], "tail": [(-2.1, 1.0), (-2.12, 0.34)],
            "cabin": [(2.1, 0.96), (1.55, 1.86), (1.3, 1.95), (-2.02, 1.97), (-2.1, 0.96)], "lean": 0.09},
}


def car(kit, kind, paint, *, lights=False, rust=0.0):
    """Stands around the origin and looks towards +y."""
    return model(kit, f"car {kind} {paint} {lights} {rust}", lambda p: _car(kit, p, CARS[kind], kind, paint, lights, rust))


def _car(kit, p, form, kind, paint, lights, rust):
    body = kit.surface(f"car paint {paint} {rust}", paint, tuple(c * 0.8 for c in srgb(paint)), rough=0.28 + rust * 0.4, metal=0.25, bump=0.02, grime=0.25, wear=rust)
    dark = kit.surface("car trim", "#101113", "#0a0a0b", rough=0.55, grime=0.3)
    pane = kit.surface("car glass", "#06080a", "#040506", rough=0.06, bump=0.0, grime=0.05)
    half, (rear, front), radius = form["half"], form["wheels"], form["wheel"]
    lower = [(form["tail"][-1][0], 0.3)] + arch(rear, radius + 0.06, 0.0) + arch(front, radius + 0.06, 0.0) + [(form["nose"][0][0], 0.3)] + form["nose"][1:] + form["tail"][:-1]
    p.add(slab(kit, lower[::-1], half, body, 0.055))
    low = form["cabin"][0][1]
    closed = kind == "van"
    p.add(slab(kit, form["cabin"][::-1], half - 0.045, body if closed else pane, 0.05, lean=form["lean"], low=low))
    across = lambda z, more=0.0: half - 0.045 - form["lean"] * (z - low) + more
    cabin = form["cabin"]
    glass_side = [(1.72, 1.12), (1.3, 1.72), (0.55, 1.74), (0.55, 1.12)] if closed else None
    for s in (-1, 1):
        if closed:
            for window in (glass_side, [(0.4, 1.12), (0.4, 1.74), (-0.6, 1.74), (-0.6, 1.12)]):
                corners = [(s * across(z, 0.004), y, z) for y, z in window]
                p.face(corners if s < 0 else corners[::-1], pane)
        else:
            for start, end in zip(cabin[:-1], cabin[1:]):
                a, b = Vector((s * across(start[1], -0.012), start[0], start[1])), Vector((s * across(end[1], -0.012), end[0], end[1]))
                p.beam(a, b, (0.075, 0.06), body, bevel=0.02)
            p.beam((s * across(low, 0.0), -0.15, low), (s * across(1.44, 0.0), -0.25, 1.42), (0.03, 0.08), dark)
        for y in (0.62 if closed else 0.98, -0.42 if closed else -0.2, -1.2):
            p.box((0.004, 0.008, low - 0.4), (s * (half + 0.0005), y, 0.42), dark, bevel=0)
        p.box((0.02, front - rear - 2 * radius - 0.1, 0.1), (s * half, (front + rear) / 2, 0.28), dark, bevel=0.008)
        for y in (0.05, -0.95):
            p.box((0.025, 0.17, 0.028), (s * (half + 0.008), y - 0.12, low - 0.14), dark, bevel=0.008)
        p.box((0.16, 0.1, 0.12), (s * (half + 0.08), cabin[0][0] - 0.35 if not closed else 1.75, low + 0.06), body, bevel=0.035)
        for y in (rear, front):
            wheel(kit, p, (s * (half - 0.12), y, radius), radius, 0.21, s)
    if not closed:
        roof = [cabin[1], cabin[2]]
        width = across(roof[0][1], 0.01)
        p.box((width * 2, roof[0][0] - roof[1][0] + 0.12, 0.045), (0, (roof[0][0] + roof[1][0]) / 2, 1.44 if kind == "sedan" else 1.57), body, bevel=0.02)
    else:
        a, b = cabin[0], cabin[1]
        wide_low, wide_high = across(1.05, -0.1), across(1.8, -0.1)
        p.face([(wide_low, 2.056, 1.05), (-wide_low, 2.056, 1.05), (-wide_high, 1.596, 1.8), (wide_high, 1.596, 1.8)], pane)
    p.box((half * 1.7, rear * -2 + 0.6, 0.24), (0, (rear + front) / 2, 0.2), dark, bevel=0)
    nose, tail = form["nose"][1][0], form["tail"][-2][0]
    z = form["nose"][1][1]
    head = kit.light("head lights", "#eaf3ff", 24 * SHINE[kit.air.time]) if lights else kit.surface("lamp glass", "#c9d2d8", "#aab4ba", rough=0.12, grime=0.1, bump=0.0)
    back = kit.light("tail lights", "#ff1a14", 7 * SHINE[kit.air.time]) if lights else kit.surface("tail glass", "#5a0a0a", "#3a0606", rough=0.15, grime=0.1, bump=0.0)
    for s in (-1, 1):
        p.box((0.42, 0.05, 0.09), (s * (half - 0.3), nose - 0.015, z), head, bevel=0.015)
        p.box((0.34, 0.05, 0.12), (s * (half - 0.25), tail + 0.012, z + 0.1), back, bevel=0.015)
    p.box((half * 1.75, 0.08, 0.2), (0, nose - 0.02, 0.3), dark, bevel=0.03)
    p.box((half * 1.75, 0.08, 0.2), (0, tail + 0.02, 0.3), dark, bevel=0.03)
    plate = kit.surface("number plate", "#c8c4b0", "#a8a490", rough=0.5)
    p.box((0.42, 0.012, 0.12), (0, tail - 0.012, 0.6), plate, bevel=0.003)
    p.box((0.42, 0.012, 0.12), (0, nose + 0.022, 0.38), plate, bevel=0.003)


def air_conditioner(kit):
    def make(p):
        case = kit.surface("ac case", "#b9b7ad", "#8f8c82", rough=0.6, grime=0.8, metal=0.1)
        dark = kit.surface("ac dark", "#1c1d1e", rough=0.7)
        p.box((0.82, 0.32, 0.58), (0, -0.2, 0), case, bevel=0.02)
        p.turned([(0.23, 0), (0.23, 0.012)], (-0.13, -0.36, 0.29), dark, sides=24, axis=(0, -1, 0))
        for i in range(9):
            p.box((0.46, 0.008, 0.008), (-0.13, -0.378, 0.09 + i * 0.05), case, bevel=0)
        p.box((0.16, 0.012, 0.4), (0.27, -0.362, 0.09), dark, bevel=0)
        for x in (-0.3, 0.3):
            p.beam((x, 0, -0.03), (x, -0.36, -0.03), 0.035, dark)
            p.beam((x, 0, -0.3), (x, -0.34, -0.04), 0.025, dark)
    return model(kit, "air conditioner", make)
