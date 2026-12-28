"""What the villages, woods and mountains of a medieval land are built from: rough timber, masonry, roofs, houses and their belongings."""
import math
from contextlib import contextmanager
from itertools import product
from types import SimpleNamespace

import bpy
import numpy as np

from kit import SNOW, srgb

UP = np.array((0.0, 0.0, 1.0))


def unit(vectors):
    vectors = np.asarray(vectors, float)
    return vectors / np.maximum(np.linalg.norm(vectors, axis=-1, keepdims=True), 1e-9)


# Noise for many points at once

def _hashed(*cells):
    mixed = np.zeros((*cells[0].shape, 1), np.uint32)
    for cell, prime in zip(cells, (0x9E3779B1, 0x85EBCA77, 0xC2B2AE3D)):
        mixed = (mixed ^ (cell[..., None].astype(np.int64) & 0xFFFFFFFF).astype(np.uint32)) * np.uint32(prime)
        mixed ^= mixed >> np.uint32(15)
    return mixed[..., 0]


def noise(x, y, seed=0):
    """Smooth hills between about -1 and 1."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    cx, cy = np.floor(x), np.floor(y)
    fx, fy = x - cx, y - cy
    ease = lambda t: t * t * t * (t * (t * 6 - 15) + 10)
    corners = []
    for dx, dy in product((0, 1), repeat=2):
        turn = _hashed(cx + dx, cy + dy, np.full(cx.shape, seed)) * (math.tau / 2 ** 32)
        corners.append(np.cos(turn) * (fx - dx) + np.sin(turn) * (fy - dy))
    a, b, c, d = corners
    u, v = ease(fx), ease(fy)
    return ((a * (1 - v) + b * v) * (1 - u) + (c * (1 - v) + d * v) * u) * 1.5


def billows(x, y, octaves=5, seed=0, fade=0.5):
    total, share = 0.0, 1.0
    for octave in range(octaves):
        total = total + noise(x * 2 ** octave, y * 2 ** octave, seed + octave) * share
        share *= fade
    return total


# Many boxes in one mesh

def _template():
    signs = np.array(list(product((-1, 1), repeat=3)), float)
    spots = np.array([sign * (1.0 - 0.2 * (np.arange(3) != axis)) for sign in signs for axis in range(3)])
    index = {tuple(sign): number for number, sign in enumerate(signs)}
    quads, triangles = [], []
    for axis in range(3):
        a, b = [one for one in range(3) if one != axis]
        for side in (-1, 1):
            ring = []
            for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                sign = [0, 0, 0]
                sign[axis], sign[a], sign[b] = side, u, v
                ring.append(index[tuple(sign)] * 3 + axis)
            quads.append(ring)
        for u, v in product((-1, 1), repeat=2):
            low, high = [0, 0, 0], [0, 0, 0]
            low[axis], high[axis] = -1, 1
            low[a] = high[a] = u
            low[b] = high[b] = v
            i, j = index[tuple(low)] * 3, index[tuple(high)] * 3
            quads.append([i + a, j + a, j + b, i + b])
    triangles = [[corner * 3, corner * 3 + 1, corner * 3 + 2] for corner in range(8)]

    def outward(face):
        p = spots[face]
        return face if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), p.mean(axis=0)) > 0 else face[::-1]

    return signs, np.array([outward(face) for face in quads]), np.array([outward(face) for face in triangles])


SIGNS, QUADS, TRIANGLES = _template()


class Pile:
    """Collects thousands of hewn boxes and other shapes, and makes one object out of all that share a surface."""

    def __init__(self, kit, seed=1):
        self.kit = kit
        self.rng = np.random.default_rng(seed)
        self.boxes, self.meshes, self.windows = {}, {}, []
        self.turn, self.at = np.eye(3), np.zeros(3)
        self.bend = None

    @contextmanager
    def frame(self, at=(0, 0, 0), turn=0.0, axes=None):
        """Whatever is added inside stands at `at`, turned by `turn` around the vertical."""
        before = self.turn, self.at
        c, s = math.cos(turn), math.sin(turn)
        axes = np.array(((c, -s, 0), (s, c, 0), (0, 0, 1))) if axes is None else np.array(axes, float).T
        self.at, self.turn = self.at + self.turn @ np.array(at, float), self.turn @ axes
        yield self
        self.turn, self.at = before

    def many(self, middles, halves, surface, *, axes=None, bevel=0.012, rough=0.0):
        """`axes` holds three rows for every box: where its x, y and z point."""
        middles = np.atleast_2d(np.asarray(middles, float))
        count = len(middles)
        halves = np.broadcast_to(np.asarray(halves, float), (count, 3))
        axes = np.broadcast_to(np.eye(3) if axes is None else np.asarray(axes, float), (count, 3, 3))
        self.boxes.setdefault(surface.name, (surface, []))[1].append(
            (middles @ self.turn.T + self.at, halves, axes @ self.turn.T, np.broadcast_to(np.asarray(bevel, float), count), np.broadcast_to(np.asarray(rough, float), count)))

    def box(self, foot, size, surface, *, bevel=0.012, rough=0.0, turn=0.0):
        """`foot` is the middle of its foot."""
        c, s = math.cos(turn), math.sin(turn)
        self.many([(foot[0], foot[1], foot[2] + size[2] / 2)], [np.array(size) / 2], surface, axes=[((c, s, 0), (-s, c, 0), (0, 0, 1))], bevel=bevel, rough=rough)

    def beam(self, start, end, thick, surface, *, bevel=0.012, rough=0.006, up=UP):
        """`thick` is one number, or how wide and how high its section is."""
        start, end = np.array(start, float), np.array(end, float)
        way = end - start
        long = np.linalg.norm(way)
        way = way / max(long, 1e-9)
        up = np.array(up, float) if abs(way @ np.array(up, float)) < 0.98 else np.array((0.0, 1.0, 0.0))
        side = unit(np.cross(up, way))
        wide, high = thick if isinstance(thick, tuple) else (thick, thick)
        self.many([(start + end) / 2], [(long / 2, wide / 2, high / 2)], surface, axes=[(way, side, np.cross(way, side))], bevel=bevel, rough=rough)

    def mesh(self, vertices, quads, surface, *, smooth=False):
        vertices = np.asarray(vertices, float)
        self.meshes.setdefault((surface.name, smooth), (surface, []))[1].append((vertices @ self.turn.T + self.at, np.asarray(quads, int)))

    def grid(self, points, surface, *, closed=False, smooth=True):
        """A sheet through points in rows and columns."""
        rows, columns = points.shape[:2]
        r, c = np.mgrid[0:rows - 1, 0:columns if closed else columns - 1]
        after = (c + 1) % columns
        self.mesh(points.reshape(-1, 3), np.stack([r * columns + c, r * columns + after, (r + 1) * columns + after, (r + 1) * columns + c], axis=-1).reshape(-1, 4), surface, smooth=smooth)

    def lathe(self, profile, at, surface, *, sides=20, smooth=True, turn=0.0):
        around = np.arange(sides) * math.tau / sides + turn
        points = np.array([[(at[0] + r * math.cos(a), at[1] + r * math.sin(a), at[2] + z) for a in around] for r, z in profile])
        self.grid(points, surface, closed=True, smooth=smooth)

    def tube(self, points, radii, surface, *, sides=8):
        points = np.asarray(points, float)
        radii = np.broadcast_to(np.asarray(radii, float), len(points))
        way = unit(np.gradient(points, axis=0))
        side = unit(np.cross(way, (0.13, 0.31, 0.94)))
        other = np.cross(way, side)
        turn = np.arange(sides) * math.tau / sides
        self.grid(points[:, None] + (side[:, None] * np.cos(turn)[None, :, None] + other[:, None] * np.sin(turn)[None, :, None]) * radii[:, None, None], surface, closed=True)

    def slivers(self, starts, ways, wide, surface, *, face=None):
        """Leaves, straws and petals: thin diamonds from `starts` along `ways`."""
        starts, ways = np.asarray(starts, float), np.asarray(ways, float)
        face = self.rng.normal(size=starts.shape) if face is None else face
        side = unit(np.cross(ways, face)) * np.broadcast_to(wide, len(starts))[:, None] / 2
        corners = np.stack([starts, starts + ways * 0.45 + side, starts + ways, starts + ways * 0.45 - side], axis=1).reshape(-1, 3)
        self.mesh(corners, np.arange(len(corners)).reshape(-1, 4), surface)

    def bush(self, at, size, count, surface, leaf=0.06):
        """A clump of leaves. `size` is half its width, depth and height."""
        way = unit(self.rng.normal(size=(count, 3)))
        out = self.rng.random((count, 1)) ** 0.4
        self.slivers(np.array(at) + way * out * np.array(size), unit(way + self.rng.normal(0, 0.6, (count, 3))) * leaf * self.rng.uniform(0.6, 1.3, (count, 1)), leaf * 0.7, surface)

    def build(self):
        """The finished objects, still around the origin."""
        done = []
        for surface, lots in self.boxes.values():
            done.append(self._boxed(surface, *(np.concatenate(one) for one in zip(*lots))))
        for (_, smooth), (surface, lots) in self.meshes.items():
            first, quads = 0, []
            for vertices, faces in lots:
                quads.append(faces + first)
                first += len(vertices)
            vertices = np.concatenate([one for one, _ in lots])
            done.append(self._object(surface, vertices, np.concatenate(quads), np.empty((0, 3), int), vertices, smooth))
        return done

    def _boxed(self, surface, middles, halves, axes, bevel, rough):
        count = len(middles)
        bevel = np.minimum(bevel, halves.min(axis=1) * 0.45)[:, None, None]
        shift = self.rng.normal(0, 1, (count, 8, 3)) * rough[:, None, None]
        local = (SIGNS[None] * halves[:, None] + shift)[:, :, None, :] - SIGNS[None, :, None, :] * (1 - np.eye(3))[None, None] * bevel[..., None]
        local = local.reshape(count, 24, 3)
        spots = middles[:, None] + np.einsum("nvi,nij->nvj", local, axes)
        order = np.argsort(-halves, axis=1)
        grain = np.take_along_axis(local, np.broadcast_to(order[:, None], local.shape), axis=2) + self.rng.uniform(0, 60, (count, 1, 3))
        first = np.arange(count)[:, None, None] * 24
        return self._object(surface, spots.reshape(-1, 3), (QUADS[None] + first).reshape(-1, 4), (TRIANGLES[None] + first).reshape(-1, 3), grain.reshape(-1, 3), False)

    def _object(self, surface, vertices, quads, triangles, grain, smooth):
        if self.bend is not None:
            vertices = self.bend(vertices)
        mesh = bpy.data.meshes.new(surface.name)
        mesh.vertices.add(len(vertices))
        mesh.vertices.foreach_set("co", vertices.astype(np.float32).ravel())
        mesh.loops.add(quads.size + triangles.size)
        mesh.loops.foreach_set("vertex_index", np.concatenate([quads.ravel(), triangles.ravel()]).astype(np.int32))
        mesh.polygons.add(len(quads) + len(triangles))
        mesh.polygons.foreach_set("loop_start", np.concatenate([np.arange(len(quads)) * 4, quads.size + np.arange(len(triangles)) * 3]).astype(np.int32))
        mesh.attributes.new("grain", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", grain.astype(np.float32).ravel())
        mesh.update(calc_edges=True)
        return self.kit._place(surface.name, mesh, surface, (0, 0, 0), 0.0, smooth)


def crooked(amount=0.04, seed=0):
    """Nothing old is quite straight."""
    def bend(spots):
        x, y, z = spots.T
        return spots + np.column_stack([noise(y * 0.31 + 7, z * 0.42, seed), noise(x * 0.31, z * 0.42 + 3, seed + 1), noise(x * 0.36, y * 0.36, seed + 2) * np.clip(z / 3, 0, 1)]) * amount
    return bend


# Surfaces

def mossy(amount):
    """Moss on whatever faces up, for the `detail` of a surface."""
    def grow(n, where, base, roughness, height):
        up = n.split(n.new("ShaderNodeNewGeometry", 1))[2]
        grown = (n.noise(where, 1.7, 9, 0.68) + up * 0.16 - 0.1).smooth(0.66 - amount * 0.24, 0.74 - amount * 0.2)
        tuft = n.noise(where, 45.0, 4, 0.7)
        base = n.mix(grown, base, n.mix(tuft.smooth(0.3, 0.7), srgb("#1d280d"), srgb("#525f22")))
        return base, n.between(grown, roughness, 0.95), height + grown * (tuft * 0.8 + 0.3)
    return grow


def weathered(n, where, base, roughness, height):
    """Streaks below whatever drips, and splashed mud at the foot of a wall."""
    x, y, z = n.split(where)
    streak = n.noise(n.join(x * 5.0, y * 5.0, z * 0.35), 1.0, 7, 0.65).smooth(0.5, 0.74) * n.noise(where, 0.55, 4).smooth(0.35, 0.65)
    mud = z.smooth(1.7, 0.5) * n.noise(where, 2.6, 7, 0.7).smooth(0.3, 0.62)
    base = n.mix(streak * 0.5, base, srgb("#4d4130"))
    return n.mix(mud * 0.55, base, srgb("#43372a")), roughness, height


def moonlight(kit, bearing, strength, height=42):
    """More of the moon than the sky gives, so that what no lamp reaches turns blue instead of black. `bearing` as in `sky.hang`."""
    if kit.air.time != "NIGHT":
        return
    data = bpy.data.lights.new("moonlight", "SUN")
    data.color, data.energy, data.angle = (0.42, 0.6, 1.0), strength * (0.6 if kit.air.overcast else 1.0), math.radians(3 if not kit.air.overcast else 25)
    one = bpy.data.objects.new("moonlight", data)
    one.rotation_euler = (math.radians(90 - height), 0, math.radians(180 - bearing))
    kit.scene.collection.objects.link(one)


def frosted(n, where, base, roughness, height):
    """Snow that sticks in patches where it is too steep for a blanket."""
    x, y, z = n.split(where)
    held = (n.noise(where, 0.8, 8, 0.7) + n.noise(n.join(x * 6.0, y * 6.0, z * 2.0), 1.0, 5) * 0.35).smooth(0.6, 0.74)
    return n.mix(held * 0.9, base, SNOW), n.between(held, roughness, 0.65), height


def surfaces(kit):
    lit = kit.air.lamps
    leafy = {"SPRING": ("#6f9a35", "#9dbb55"), "SUMMER": ("#3f6a26", "#6d8a35"), "AUTUMN": ("#8d5a22", "#b8862e"), "WINTER": ("#33422a", "#4a5636")}[kit.air.season]
    # Flower boxes hang right in front of lit windows, which would burn them out in the dark.
    dimmed = lambda code: tuple(channel * (0.3 if kit.air.time in ("EVENING", "NIGHT") else 1.0) for channel in srgb(code))
    return SimpleNamespace(
        timber=kit.surface("timber", "#4c3c2f", "#1f1711", pattern="wood", rough=0.82, bump=0.7),
        plank=kit.surface("grey plank", "#857562", "#4d4134", pattern="wood", rough=0.85, bump=0.7),
        shingle=kit.surface("shingle", "#77624e", "#392e26", pattern="wood", rough=0.85, bump=0.8, detail=mossy(0.35)),
        tile=kit.surface("clay tile", "#a2583a", "#5e3021", pattern="stones", rough=0.8, bump=0.35, detail=mossy(0.25)),
        slate=kit.surface("slate", "#5d646d", "#33383f", pattern="stones", rough=0.5, bump=0.35, detail=frosted if kit.air.snowy else mossy(0.15)),
        straw=kit.surface("straw", "#94804f", "#54452c", rough=0.9, bump=0.8, size=0.2, detail=mossy(0.12)),
        cream=kit.surface("cream plaster", "#cdbd9b", "#a58d66", pattern="plaster", rough=0.92, bump=0.6, grime=0.5, detail=weathered),
        ochre=kit.surface("ochre plaster", "#c2a06c", "#8f7146", pattern="plaster", rough=0.92, bump=0.6, grime=0.5, detail=weathered),
        rose=kit.surface("rose plaster", "#c08a72", "#9a6552", pattern="plaster", rough=0.92, bump=0.6, grime=0.5, detail=weathered),
        white=kit.surface("white plaster", "#cfc9bb", "#a1978a", pattern="plaster", rough=0.92, bump=0.6, grime=0.55, detail=weathered),
        stone=kit.surface("hewn stone", "#8a8172", "#4a443b", pattern="stones", rough=0.9, bump=0.6, detail=mossy(0.22)),
        mortar=kit.surface("mortar", "#4a443b", "#332f29", rough=0.95, bump=0.8, size=0.2),
        iron=kit.surface("wrought iron", "#2b2a2b", "#19191a", rough=0.5, metal=0.8, bump=0.3, grime=0.1),
        paint=[kit.surface(f"paint {index}", first, second, pattern="wood", rough=0.7, bump=0.5) for index, (first, second) in
               enumerate((("#41604f", "#2b4035"), ("#8a3f2d", "#5c2a1f"), ("#4b6076", "#324252"), ("#8f7440", "#5e4b29")))],
        gold=kit.surface("gilding", "#d8a840", "#a87a28", rough=0.4, metal=0.7, bump=0.2),
        rope=kit.surface("rope", "#a08a62", "#6e5c3e", rough=0.95, bump=0.5, size=0.05),
        cloth=kit.surface("curtain", "#c9b48c", "#a08258", rough=0.95, bump=0.2, grime=0.1, see_through=0.4, sheltered=True),
        leafy=kit.surface("garden leaves", *map(dimmed, leafy), rough=0.55, grime=0.0, bump=0.1, see_through=0.4, sheltered=True, size=0.4),
        petals=[kit.surface(f"petals {index}", dimmed(one), dimmed(two), rough=0.6, grime=0.0, bump=0.0, see_through=0.4, sheltered=True) for index, (one, two) in
                enumerate((("#d2382e", "#e8695a"), ("#e9b63a", "#f3d273"), ("#c86aa4", "#efc0dc"), ("#cfcabd", "#b9b2cc")))],
        glass=kit.glass("leaded glass", (0.72, 0.78, 0.66), 0.05),
        pane=kit.glass("lantern glass", (0.95, 0.9, 0.78), 0.08),
        room=kit.light("room", "#ffa650", 1.3 * lit, pattern="curtain") if lit else kit.surface("dark room", "#2c241c", "#15110d", rough=0.9, sheltered=True),
        ice=kit.surface("ice", "#dfeaf2", "#b9cfdf", rough=0.12, grime=0.0, bump=0.1, transmission=0.6, sheltered=True),
        dark=kit.surface("dark room", "#2c241c", "#15110d", rough=0.9, sheltered=True),
        flame=kit.light("candle", "#ffb45a", 60 * max(lit, 0.02)),
    )


# Masonry

def courses(rng, height, stone):
    levels = [0.0]
    while levels[-1] < height - stone * 0.4:
        levels.append(levels[-1] + stone * rng.uniform(0.75, 1.25))
    return np.array(levels) * height / levels[-1]


def _hewn_around(hole, middles, halves, steps=24):
    """Cuts stones off where an opening begins."""
    share = (np.arange(steps) + 0.5) / steps * 2 - 1
    x = middles[:, :1] + halves[:, :1] * share
    inside = hole(x.ravel(), np.repeat(middles[:, 2], steps)).reshape(x.shape)
    whole = ~inside.any(axis=1)
    spots, sizes = [middles[whole]], [halves[whole]]
    for index in np.flatnonzero(~whole):
        cut = np.flatnonzero(inside[index])
        for first, last in ((0, cut[0]), (cut[-1] + 1, steps)):
            half = (last - first) / steps * halves[index, 0]
            if half > 0.03:
                spots.append([(middles[index, 0] + halves[index, 0] * ((first + last) / steps - 1), *middles[index, 1:])])
                sizes.append([(half, *halves[index, 1:])])
    return np.concatenate(spots), np.concatenate(sizes)


def wall_of_stone(pile, width, height, surface, *, stone=(0.42, 0.24), deep=0.24, hole=None, top=None, rough=0.012):
    """Stones in courses from x = -width / 2 on, with their faces towards -y. `hole` and `top` take arrays of x and z and say what to leave out."""
    rng = pile.rng
    levels = courses(rng, height, stone[1])
    middles, halves = [], []
    for low, high in zip(levels[:-1], levels[1:]):
        x = -width / 2
        while x < width / 2 - 0.01:
            long = min(stone[0] * rng.uniform(0.6, 1.5), width / 2 - x)
            long = width / 2 - x if width / 2 - x - long < stone[0] * 0.4 else long
            middles.append((x + long / 2, deep / 2 - rng.uniform(0, 0.03), (low + high) / 2))
            halves.append((long / 2 - 0.007, deep / 2, (high - low) / 2 - 0.007))
            x += long
    middles, halves = np.array(middles), np.array(halves)
    if hole:
        middles, halves = _hewn_around(hole, middles, halves)
    keep = np.ones(len(middles), bool)
    if top:
        keep &= middles[:, 2] < top(middles[:, 0])
    if keep.any():
        pile.many(middles[keep], halves[keep], surface, bevel=0.03, rough=rough)


def square_masonry(pile, wide, deep, height, stones, mortar, *, stone=(0.4, 0.22), thick=0.22):
    """Four walls of stone around a core, standing on the origin of the frame."""
    pile.box((0, 0, 0), (wide - thick * 1.3, deep - thick * 1.3, height - 0.03), mortar)
    for turn, long, out in ((0, wide, deep), (math.pi / 2, deep, wide), (math.pi, wide, deep), (-math.pi / 2, deep, wide)):
        with pile.frame((math.sin(turn) * out / 2, -math.cos(turn) * out / 2, 0), turn):
            wall_of_stone(pile, long, height, stones, stone=stone, deep=thick)


def round_masonry(pile, radius, height, stones, mortar, *, stone=(0.42, 0.26), thick=0.3, top=None, hole=None, taper=0.0, rough=0.014):
    """A round wall. `top` takes angles and says how high it still stands, `hole` takes angles and heights."""
    rng = pile.rng
    levels = courses(rng, height, stone[1])
    spots, halves, axes = [], [], []
    for index, (low, high) in enumerate(zip(levels[:-1], levels[1:])):
        middle = (low + high) / 2
        r = radius - taper * middle
        count = max(6, int(math.tau * r / stone[0]))
        cuts = np.sort((np.arange(count) + rng.uniform(-0.24, 0.24, count) + index * 0.5) / count) * math.tau
        wide = np.diff(np.append(cuts, cuts[0] + math.tau))
        angle = cuts + wide / 2
        keep = np.ones(count, bool)
        if top is not None:
            keep &= middle < top(angle)
        if hole is not None:
            keep &= ~hole(angle, np.full(count, middle))
        c, s = np.cos(angle), np.sin(angle)
        out = r - thick / 2 + rng.uniform(-0.02, 0.025, count)
        spots.append(np.column_stack([c * out, s * out, np.full(count, middle)])[keep])
        halves.append(np.column_stack([wide * r / 2 - 0.008, np.full(count, thick / 2), np.full(count, (high - low) / 2 - 0.007)])[keep])
        zero = np.zeros(count)
        axes.append(np.stack([np.column_stack([-s, c, zero]), np.column_stack([-c, -s, zero]), np.column_stack([zero, zero, zero + 1])], axis=1)[keep])
    pile.many(np.concatenate(spots), np.concatenate(halves), stones, axes=np.concatenate(axes), bevel=0.03, rough=rough)
    if mortar:
        around = np.linspace(0, math.tau, 49)
        reach = np.minimum(top(around) if top is not None else height, height) - 0.12
        rows = np.linspace(0, 1, 24)
        points = np.array([[((radius - taper * t * h - thick * 0.45) * math.cos(a), (radius - taper * t * h - thick * 0.45) * math.sin(a), t * h) for a, h in zip(around, np.broadcast_to(reach, 49))] for t in rows])
        if hole is None:
            pile.grid(points, mortar, smooth=False)


def arched(middle, foot, wide, tall):
    """A hole with a round top, for `hole`."""
    def inside(x, z):
        away, up = np.abs(x - middle), z - foot
        straight = tall - wide / 2
        return (up > 0) & np.where(up < straight, away < wide / 2, away ** 2 + (up - straight) ** 2 < (wide / 2) ** 2)
    return inside


def arch_stones(pile, middle, foot, wide, tall, surface, *, deep=0.3, thick=0.22, out=0.05):
    """Dressed stones around such a hole."""
    straight = tall - wide / 2
    count = max(7, int(math.pi * wide / 2 / 0.2) | 1)
    angles = (np.arange(count) + 0.5) / count * math.pi
    r = wide / 2 + thick / 2
    spots = np.column_stack([middle + np.cos(angles) * r, np.full(count, deep / 2 - out), foot + straight + np.sin(angles) * r])
    axes = np.stack([np.column_stack([-np.sin(angles), 0 * angles, np.cos(angles)]), np.tile((0.0, 1.0, 0.0), (count, 1)), np.column_stack([np.cos(angles), 0 * angles, np.sin(angles)])], axis=1)
    pile.many(spots, (math.pi * r / count / 2 - 0.004, deep / 2, thick / 2), surface, axes=axes, bevel=0.02, rough=0.005)
    rows = max(2, round(straight / 0.3))
    for side in (-1, 1):
        for row in range(rows):
            grow = 0.06 if row % 2 else 0.0
            pile.box((middle + side * (wide / 2 + thick / 2 + grow / 2), deep / 2 - out, foot + row * straight / rows), (thick + grow, deep, straight / rows - 0.01), surface, bevel=0.02, rough=0.005)


# Roofs. The ridge runs along x through the origin of the frame, y goes to both sides, z = 0 is where the walls end.

def slope(side, pitch):
    down = np.array((0.0, side * math.cos(pitch), -math.sin(pitch)))
    return down, np.array((0.0, side * math.sin(pitch), math.cos(pitch)))


def _sagging(x, long, sag):
    return -sag * np.cos(np.clip(x / long, -0.5, 0.5) * math.pi) + noise(x * 0.5, 3.3) * sag * 0.4


def covering(pile, long, reach, pitch, side, top, thick, surface, *, sag=0.0, seed=0, lift=0.0, ragged=0.05, step=0.12):
    """A thick layer that lies on one slope and is round at its edges, such as thatch or snow."""
    down, normal = slope(side, pitch)
    xs = np.linspace(-long / 2, long / 2, int(long / step) + 2)
    ts = np.linspace(0, 1, int(reach / step) + 2)
    x, t = np.meshgrid(xs, ts)
    length = reach + noise(xs * 1.3, seed + 0.5, seed) * ragged + noise(xs * 4.1, seed + 0.5, seed + 1) * ragged * 0.5
    t = 1 - (1 - t) ** 1.5
    edge = np.minimum(1, (long / 2 - np.abs(x)) / (thick * 0.9))
    foot = np.minimum(1, (1 - t) * reach / (thick * 0.9))
    round_off = np.sqrt(np.clip(1 - (1 - np.clip(edge, 0, 1)) ** 2, 0, 1)) * np.sqrt(np.clip(1 - (1 - np.clip(foot, 0, 1)) ** 2, 0, 1))
    high = thick * round_off * (1 + 0.3 * billows(x * 0.9, t * reach * 0.9, 4, seed)) + lift
    points = np.array((0.0, 0.0, top)) + x[..., None] * (1.0, 0, 0) + (t * length)[..., None] * down + high[..., None] * normal
    points[..., 2] += _sagging(x, long, sag)
    under = points[-1] + down * -0.35 * reach - normal * (high[-1][:, None] - lift)
    pile.grid(np.concatenate([points, under[None]]), surface)
    return points


def shingled(pile, long, reach, pitch, top, surface, *, size=(0.2, 0.36), show=0.19, sag=0.0, sides=(-1, 1), lift=0.0, narrow=None, untidy=1.0):
    """Every shingle by itself. `narrow` takes how far down a row is and gives how long it is there, for spires."""
    rng = pile.rng
    for side in sides:
        down, normal = slope(side, pitch)
        middles, halves, wobble = [], [], []
        for row, t in enumerate(np.arange(show * 0.5, reach + show * 0.4, show)):
            wide = narrow(t) if narrow else long
            count = max(1, int(wide / size[0]))
            cuts = np.sort(np.concatenate([[0, 1], (np.arange(1, count) + rng.uniform(-0.28, 0.28, count - 1) + (row % 2) * 0.3) / count])) * wide - wide / 2
            x = (cuts[1:] + cuts[:-1]) / 2
            along = np.minimum(t + show * 0.5, reach + show * 0.5) - size[1] / 2 + rng.normal(0, 0.011 * untidy, len(x))
            loose = np.where(rng.random(len(x)) < 0.02 * untidy, rng.uniform(-0.12, 0.12, len(x)), rng.normal(0, 0.012 * untidy, len(x)))
            z = lift + 0.035 + rng.normal(0, 0.004, len(x))
            middles.append(np.array((0, 0, top)) + x[:, None] * (1.0, 0, 0) + along[:, None] * down + z[:, None] * normal + np.column_stack([0 * x, 0 * x, _sagging(x, long, sag)]))
            halves.append(np.column_stack([np.diff(cuts) / 2 - 0.004, np.full(len(x), size[1] / 2), np.full(len(x), 0.011) + rng.uniform(0, 0.005, len(x))]))
            wobble.append(loose)
        middles, halves, wobble = np.concatenate(middles), np.concatenate(halves), np.concatenate(wobble)
        across = unit(np.array((1.0, 0, 0)) + wobble[:, None] * down)
        along = unit(down - wobble[:, None] * (1.0, 0, 0) + normal * (0.055 + rng.uniform(0, 0.03, len(middles)))[:, None])
        pile.many(middles, halves, surface, axes=np.stack([across, along, np.cross(across, along)], axis=1), bevel=0.004, rough=0.003)


def thatched(pile, long, reach, pitch, top, straw, *, sag=0.05, thick=0.34):
    rng = pile.rng
    for side in (-1, 1):
        down, normal = slope(side, pitch)
        points = covering(pile, long, reach, pitch, side, top, thick, straw, sag=sag, seed=5 + side)
        rows, columns = points.shape[:2]
        count = int(long * reach * 520)
        r, c = rng.uniform(0, rows - 1.001, count), rng.uniform(0, columns - 1.001, count)
        r = np.where(rng.random(count) < 0.25, rows - 1.001 - rng.random(count) ** 2 * rows * 0.12, r)
        ri, ci = r.astype(int), c.astype(int)
        fr, fc = (r - ri)[:, None], (c - ci)[:, None]
        spots = (points[ri, ci] * (1 - fc) + points[ri, ci + 1] * fc) * (1 - fr) + (points[ri + 1, ci] * (1 - fc) + points[ri + 1, ci + 1] * fc) * fr
        ways = down + normal * rng.uniform(-0.03, 0.12, count)[:, None] + rng.normal(0, 0.09, (count, 3))
        pile.slivers(spots + normal * 0.004, ways * rng.uniform(0.14, 0.42, count)[:, None], 0.011, straw, face=np.tile(normal, (count, 1)) + rng.normal(0, 0.3, (count, 3)))
    count = int(long / 0.075)
    x = np.linspace(-long / 2 + 0.05, long / 2 - 0.05, count)
    for side in (-1, 1):
        down, normal = slope(side, pitch)
        spots = np.column_stack([x, 0 * x, np.full(count, top)]) + down * 0.22 + normal * (thick + 0.03)
        spots[:, 2] += _sagging(x, long, sag)
        pile.many(spots, (0.045, 0.3, 0.05), straw, axes=np.array(((1.0, 0, 0), down, np.cross((1.0, 0, 0), down))), bevel=0.02, rough=0.02)


def icicles(pile, long, reach, pitch, top, surface, *, sag=0.0, sides=(-1, 1)):
    rng = pile.rng
    for side in sides:
        down, _ = slope(side, pitch)
        count = int(long * 5)
        x = rng.uniform(-long / 2, long / 2, count)
        foot = np.column_stack([x, 0 * x, np.full(count, top)]) + down * reach
        foot[:, 2] += _sagging(x, long, sag)
        tall = rng.uniform(0.04, 0.32, count) * (0.5 + np.abs(noise(x * 1.7, 9.0)))
        for spot, one in zip(foot, tall):
            wide = 0.011 + one * 0.035
            pile.lathe([(wide, 0.02), (wide * 0.7, -one * 0.4), (0.001, -one)], spot, surface, sides=5)


def roof(pile, m, long, span, pitch, kind, *, eave=0.45, gable=0.35, sag=0.07):
    """Covering, boards along the gables, rafter ends, ridge, and snow in winter. Gives back how high the ridge is."""
    rise = span / 2 * math.tan(pitch)
    reach = (span / 2 + eave) / math.cos(pitch)
    whole = long + gable * 2
    rng = pile.rng
    for side in (-1, 1):
        down, normal = slope(side, pitch)
        for x in np.arange(-whole / 2 + 0.06, whole / 2, 0.62):
            start = np.array((x, 0, rise - 0.1 + float(_sagging(x, whole, sag))))
            pile.beam(start, start + down * (reach - 0.05), (0.1, 0.13), m.timber, up=normal)
        for end in (-1, 1):
            start = np.array((end * (whole / 2 + 0.02), 0, rise - 0.05))
            pile.beam(start, start + down * (reach + 0.03), (0.05, 0.24), m.timber, up=normal)
        for t in np.arange(0.1, reach, 0.34):
            x0, x1 = -whole / 2, whole / 2
            spot = np.array((0, 0, rise - 0.02)) + down * t
            pile.many([spot + (x, 0, float(_sagging(x, whole, sag))) for x in np.linspace(x0, x1, 7)[:-1] + whole / 12], (whole / 12 + 0.02, 0.171, 0.014), m.timber, axes=((1.0, 0, 0), down, np.cross((1.0, 0, 0), down)))
    if kind == "thatch":
        thatched(pile, whole + 0.1, reach + 0.08, pitch, rise, m.straw, sag=sag)
    else:
        size, show = {"shingle": ((0.17, 0.4), 0.2), "tile": ((0.19, 0.3), 0.17), "slate": ((0.24, 0.36), 0.2)}[kind]
        surface = getattr(m, kind)
        shingled(pile, whole + 0.06, reach + 0.04, pitch, rise, surface, size=size, show=show, sag=sag)
        x = np.arange(-whole / 2, whole / 2, 0.3)
        for side in (-1, 1):
            down, normal = slope(side, pitch)
            spots = np.column_stack([x + 0.15, 0 * x, np.full(len(x), rise)]) + down * 0.09 + normal * (0.085 + (np.arange(len(x)) % 2)[:, None] * 0.012)
            spots[:, 2] += _sagging(x, whole, sag)
            pile.many(spots, (0.17, 0.12, 0.012), surface, axes=((1.0, 0, 0), down, np.cross((1.0, 0, 0), down)), bevel=0.005, rough=0.006)
    if pile.kit.air.snowy:
        lift = 0.34 if kind == "thatch" else 0.06
        for side in (-1, 1):
            covering(pile, whole + 0.08, reach + 0.05, pitch, side, rise, 0.17, pile.kit.snow(), sag=sag, seed=int(rng.integers(99)), lift=lift, ragged=0.16, step=0.09)
        icicles(pile, whole, reach, pitch, rise, m.ice, sag=sag)
    return rise


# Timbered walls, seen from -y, from x = -width / 2 to width / 2

def window(pile, m, x, z, wide, tall, *, lit=True, shutters=None, flowers=None, lattice=0.17):
    """An opening with a room behind it. `x`, `z` is the middle of its sill."""
    rng = pile.rng
    for side in (-1, 1):
        pile.box((x + side * (wide / 2 + 0.05), 0.07, z), (0.11, 0.2, tall), m.timber, rough=0.004)
        pile.box((x + side * (wide / 2 - 0.02), 0.13, z), (0.045, 0.05, tall), m.timber)
    pile.box((x, 0.02, z - 0.09), (wide + 0.36, 0.3, 0.09), m.timber, rough=0.006)
    pile.box((x, 0.05, z + tall), (wide + 0.3, 0.24, 0.13), m.timber, rough=0.006)
    pile.box((x, 0.125, z), (0.06, 0.07, tall), m.timber)
    for level in (0.0, 0.64, 0.965):
        pile.box((x, 0.13, z + tall * level), (wide, 0.05, 0.04), m.timber)
    across, up = max(2, round(wide / lattice)), max(2, round(tall / lattice / 1.15))
    w, h = wide / across, tall / up
    for column in range(1, across):
        pile.box((x - wide / 2 + column * w, 0.14, z), (0.012, 0.014, tall), m.iron, bevel=0.003)
    for row in range(1, up):
        pile.box((x, 0.14, z + row * h), (wide, 0.014, 0.012), m.iron, bevel=0.003)
    px, pz = np.meshgrid(x - wide / 2 + (np.arange(across) + 0.5) * w, z + (np.arange(up) + 0.5) * h)
    px, pz = px.ravel(), pz.ravel()
    tilt = rng.normal(0, 0.012, (len(px), 2))
    corners = np.stack([np.column_stack([px + sx * w / 2, 0.142 + sx * tilt[:, 0] * w * 3 + sz * tilt[:, 1] * h * 3, pz + sz * h / 2]) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], axis=1)
    pile.mesh(corners.reshape(-1, 3), np.arange(len(px) * 4).reshape(-1, 4), m.glass)
    room = m.room if lit else m.dark
    pile.box((x, 0.52, z - 0.3), (wide + 0.5, 0.04, tall + 0.5), room)
    for side in (-1, 1):
        pile.box((x + side * (wide / 2 + 0.24), 0.36, z - 0.3), (0.03, 0.34, tall + 0.5), m.dark)
        folds = np.linspace(0, 1, 26)
        reach = wide * (0.3 if lit else 0.36)
        line = np.column_stack([x + side * (wide / 2 + 0.04 - folds * reach), 0.24 + 0.02 * np.sin(folds * 34), np.zeros(26)])
        pile.grid(np.array([line + (0, 0, z + tall * t) + (side * 0.09 * wide * (1 - t) * folds)[:, None] * (1.0, 0, 0) for t in np.linspace(-0.05, 1.05, 6)]), m.cloth)
    for level in (z - 0.32, z + tall + 0.2):
        pile.box((x, 0.36, level), (wide + 0.5, 0.34, 0.03), m.dark)
    if lit:
        for _ in range(2):
            pile.lathe([(0.001, 0), (0.05, 0.0), (0.075, 0.07), (0.05, 0.15), (0.032, 0.19), (0.045, 0.23)], (x + rng.uniform(-0.35, 0.35) * wide, 0.23, z), m.dark, sides=10)
        pile.windows.append(pile.at + pile.turn @ np.array((x, -0.55, z + tall / 2)))
    if shutters:
        leaf = wide / 2 + 0.02
        for side in (-1, 1):
            ajar = rng.uniform(0.05, 0.3)
            with pile.frame((x + side * (wide / 2 + 0.11), -0.05, z - 0.02), 0.0, axes=((side * math.cos(ajar), -math.sin(ajar), 0), (side * math.sin(ajar), math.cos(ajar), 0), (0, 0, 1))):
                for board in range(3):
                    pile.box(((board + 0.5) * leaf / 3, 0, 0), (leaf / 3 - 0.006, 0.026, tall + 0.04), shutters, rough=0.003, bevel=0.005)
                for level in (0.14, 0.78):
                    pile.box((leaf / 2, -0.024, tall * level), (leaf - 0.05, 0.022, 0.09), shutters, bevel=0.005)
                    pile.box((leaf * 0.36, -0.038, tall * level + 0.035), (leaf * 0.72, 0.008, 0.022), m.iron, bevel=0.002)
    if flowers is not None:
        flower_box(pile, m, (x, -0.24, z - 0.28), wide + 0.1, flowers)


def flower_box(pile, m, at, wide, kind):
    x, y, z = at
    pile.box((x, y, z), (wide, 0.2, 0.19), m.plank, rough=0.004)
    for side in (-1, 1):
        pile.beam((x + side * wide * 0.36, y + 0.16, z - 0.18), (x + side * wide * 0.36, y - 0.06, z), 0.04, m.timber)
    season = pile.kit.air.season
    greens = {"SPRING": 420, "SUMMER": 700, "AUTUMN": 420, "WINTER": 260}[season]
    pile.bush((x, y - 0.02, z + 0.24), (wide * 0.5, 0.15, 0.15), int(greens * wide), m.leafy, 0.07)
    if season in ("SPRING", "SUMMER"):
        pile.bush((x, y - 0.05, z + 0.29), (wide * 0.5, 0.17, 0.16), int(300 * wide), m.petals[kind % 4], 0.055)
        pile.bush((x, y - 0.13, z + 0.12), (wide * 0.46, 0.05, 0.16), int(200 * wide), m.petals[kind % 4], 0.05)
    elif season == "AUTUMN":
        pile.bush((x, y - 0.05, z + 0.28), (wide * 0.48, 0.14, 0.1), int(150 * wide), m.petals[1], 0.045)
    elif pile.kit.air.snowy:
        pile.bush((x, y - 0.02, z + 0.31), (wide * 0.48, 0.12, 0.07), int(350 * wide), pile.kit.snow(), 0.05)


def door(pile, m, x, wide, tall, surface):
    for side in (-1, 1):
        pile.box((x + side * (wide / 2 + 0.08), 0.06, 0), (0.17, 0.26, tall), m.timber, rough=0.006)
    pile.box((x, 0.05, tall), (wide + 0.45, 0.28, 0.2), m.timber, rough=0.008)
    boards = 5
    for board in range(boards):
        pile.box((x - wide / 2 + (board + 0.5) * wide / boards, 0.16, 0.02), (wide / boards - 0.006, 0.05, tall - 0.02), surface, rough=0.003, bevel=0.006)
    pile.box((x, 0.22, 0), (wide, 0.04, tall), m.dark)
    for level in (0.32, tall - 0.42):
        pile.box((x - 0.04, 0.128, level), (wide * 0.82, 0.014, 0.05), m.iron, bevel=0.003)
        for nail in np.linspace(-0.38, 0.34, 5):
            pile.box((x + nail * wide, 0.118, level + 0.015), (0.022, 0.014, 0.022), m.iron, bevel=0.006)
    pile.lathe([(0.001, -0.02), (0.035, -0.01), (0.035, 0.01), (0.001, 0.02)], (x + wide * 0.36, 0.1, 1.02), m.iron, sides=10)
    pile.box((x, -0.2, -0.16), (wide + 0.5, 0.6, 0.18), m.stone, bevel=0.03, rough=0.015)


def timbered(pile, m, width, tall, bays, plaster, *, paint=None, flowers=None):
    """One storey. A letter for each bay: w window, W window without shutters, s wide shop window, d door, x cross, / and \\ braces, . empty."""
    rng = pile.rng
    bay = width / len(bays)
    pile.box((0, 0.1, 0), (width + 0.02, 0.24, 0.2), m.timber, rough=0.01)
    pile.box((0, 0.1, tall - 0.2), (width + 0.02, 0.24, 0.2), m.timber, rough=0.01)
    for index in range(len(bays) + 1):
        pile.box((-width / 2 + index * bay + (0.09 if index == 0 else -0.09 if index == len(bays) else 0), 0.1, 0.16), (0.2, 0.22, tall - 0.34), m.timber, rough=0.01)
    ends = width / 2 - 0.06
    wall = lambda x0, x1, z0, z1: x1 - x0 > 0.02 and z1 - z0 > 0.02 and pile.box(((max(x0, -ends) + min(x1, ends)) / 2, 0.13, z0), (min(x1, ends) - max(x0, -ends), 0.14, z1 - z0), plaster, bevel=0.004)
    for index, kind in enumerate(bays):
        left, right = -width / 2 + index * bay, -width / 2 + (index + 1) * bay
        x, rail = (left + right) / 2, tall * 0.36
        if kind in "wWs":
            wide = min(bay - 0.42, 1.75 if kind == "s" else 0.95)
            high = min(1.25, tall - rail - 0.62)
            foot = rail + 0.12
            wall(left, right, 0.1, foot - 0.05)
            wall(left, right, foot + high + 0.08, tall - 0.1)
            wall(left, x - wide / 2 - 0.05, foot - 0.05, foot + high + 0.08)
            wall(x + wide / 2 + 0.05, right, foot - 0.05, foot + high + 0.08)
            pile.box((x, 0.1, rail - 0.12), (bay - 0.16, 0.2, 0.15), m.timber, rough=0.008)
            window(pile, m, x, foot, wide, high, lit=rng.random() < 0.78, shutters=paint if kind == "w" else None, flowers=flowers if kind == "w" and rng.random() < 0.75 else None)
            if bay > 1.1:
                for way in (-1, 1):
                    pile.beam((x + way * (bay / 2 - 0.12), 0.09, rail - 0.12), (x + way * (bay / 2 - 0.5), 0.09, 0.18), (0.13, 0.16), m.timber, up=(0, 1, 0), rough=0.008)
        elif kind == "d":
            wide, high = min(1.05, bay - 0.4), min(2.1, tall - 0.4)
            wall(left, x - wide / 2 - 0.1, 0.1, tall - 0.1)
            wall(x + wide / 2 + 0.1, right, 0.1, tall - 0.1)
            wall(left, right, high + 0.15, tall - 0.1)
            door(pile, m, x, wide, high, paint or m.plank)
        else:
            wall(left, right, 0.1, tall - 0.1)
            low, high, near, far = 0.16, tall - 0.18, left + 0.12, right - 0.12
            if kind in "/x":
                pile.beam((near, 0.09, low), (far, 0.09, high), (0.16, 0.16), m.timber, up=(0, 1, 0), rough=0.01)
            if kind in "\\x":
                pile.beam((far, 0.095, low), (near, 0.095, high), (0.16, 0.16), m.timber, up=(0, 1, 0), rough=0.01)
            if kind in "/\\.":
                pile.box((x, 0.1, tall * 0.52), (bay - 0.16, 0.2, 0.15), m.timber, rough=0.008)


def gable(pile, m, width, rise, plaster, *, lit=True, paint=None):
    """The triangle under a roof."""
    steps = 14
    for step in range(steps):
        low, high = rise * step / steps, rise * (step + 1) / steps
        wide = width * (1 - (step + 0.7) / steps)
        hole = 0.62 if rise * 0.16 < (low + high) / 2 < rise * 0.16 + 1.05 and rise > 2.2 else 0
        for side in (-1, 1) if hole else (0,):
            pile.box((side * (wide / 4 + hole / 4), 0.13, low), (wide / 2 - hole / 2 if hole else wide, 0.14, high - low + 0.004), plaster, bevel=0.0)
    pile.box((0, 0.1, 0), (width, 0.24, 0.2), m.timber, rough=0.01)
    for side in (-1, 1):
        pile.beam((side * (width / 2 - 0.05), 0.09, 0.05), (0, 0.09, rise - 0.05), (0.16, 0.18), m.timber, up=(0, 1, 0), rough=0.01)
        for share in (0.24, 0.5):
            x = width * share * side
            pile.box((x * 0.98, 0.1, 0.15), (0.16, 0.2, (1 - abs(x) / (width / 2)) * rise - 0.2 if abs(x) < width / 2 - 0.2 else 0.05), m.timber, rough=0.01)
        pile.beam((side * width * 0.24, 0.095, 0.2), (side * width * 0.36, 0.095, rise * 0.24), (0.13, 0.14), m.timber, up=(0, 1, 0), rough=0.01)
    level = rise * 0.62
    pile.box((0, 0.1, level), (width * (1 - level / rise) - 0.1, 0.2, 0.16), m.timber, rough=0.01)
    pile.box((0, 0.1, level), (0.15, 0.2, rise - level - 0.1), m.timber, rough=0.01)
    if rise > 2.2:
        window(pile, m, 0, rise * 0.16 + 0.06, 0.6, 0.92, lit=lit, shutters=paint)


def house(kit, m, name, *, width, depth, storeys, fronts, sides, plaster, kind="shingle", pitch=52, facing="gable", jetty=0.42, seed=1, paint=None, flowers=0, footing=0.55, chimney=(0.25, 0.6), lit=True):
    """A house whose front is on y = 0 and looks to -y, standing around x = 0. Gives back its objects and where its windows shine.

    `fronts` and `sides` say from the ground up what the bays of each storey hold, see `timbered`.
    """
    pile = Pile(kit, seed)
    pile.bend = crooked(0.07, seed)
    with pile.frame((0, 0, -0.7)):
        for turn, long, at in ((0, width, (0, 0)), (math.pi / 2, depth, (width / 2, depth / 2)), (-math.pi / 2, depth, (-width / 2, depth / 2))):
            with pile.frame((*at, 0), turn):
                wall_of_stone(pile, long + 0.12, footing + 0.7, m.stone, stone=(0.5, 0.27), deep=0.4)
                pile.box((0, 0.3, 0), (long, 0.4, footing + 0.68), m.mortar)
    z, out = footing, 0.0
    for storey, tall in enumerate(storeys):
        if storey:
            out += jetty
            for x in np.arange(-width / 2 + 0.1, width / 2, 0.52):
                pile.beam((x, -out - 0.06, z - 0.12), (x, 1.2 - out, z - 0.12), (0.17, 0.2), m.timber, rough=0.008)
            pile.box((0, 0.05 - out / 2, z - 0.03), (width, jetty + 0.6, 0.05), m.timber)
            for x in np.linspace(-width / 2 + 0.1, width / 2 - 0.1, len(fronts[storey - 1]) + 1):
                points = [(x, 0.05 - out + jetty - 0.02 - jetty * 0.82 * t ** 1.6, z - 0.85 + 0.66 * t) for t in np.linspace(0, 1, 5)]
                for start, end in zip(points[:-1], points[1:]):
                    pile.beam(start, end, (0.15, 0.17), m.timber, rough=0.004)
        with pile.frame((0, -out, z)):
            timbered(pile, m, width, tall, fronts[storey], plaster, paint=paint, flowers=flowers)
        for side in (-1, 1):
            with pile.frame((side * width / 2, (depth - out) / 2, z), side * math.pi / 2):
                timbered(pile, m, depth + out, tall, sides[storey], plaster, paint=paint)
        z += tall
    angle = math.radians(pitch)
    whole = depth + out
    middle = (0, (depth - out) / 2, z)
    if facing == "gable":
        with pile.frame(middle, math.pi / 2):
            rise = roof(pile, m, whole, width, angle, kind)
        with pile.frame((0, -out, z)):
            gable(pile, m, width, rise, plaster, lit=lit, paint=paint)
    else:
        with pile.frame(middle):
            rise = roof(pile, m, width, whole, angle, kind)
        for side in (-1, 1):
            with pile.frame((side * width / 2, (depth - out) / 2, z), side * math.pi / 2):
                gable(pile, m, whole, rise, plaster, lit=lit)
    if chimney:
        x, y = chimney[0] * width, chimney[1] * depth
        ridge = z + rise * (1 - (abs(x) / (width / 2) if facing == "gable" else abs(y - middle[1]) / (whole / 2)))
        with pile.frame((x, y, ridge - 0.8)):
            square_masonry(pile, 0.8, 0.8, z + rise + 0.95 - ridge + 0.8, m.stone, m.mortar, stone=(0.3, 0.17), thick=0.2)
            top = z + rise + 0.95 - ridge + 0.8
            pile.box((0, 0, top), (0.98, 0.98, 0.1), m.stone, bevel=0.03, rough=0.012)
            for side in (-1, 1):
                pile.lathe([(0.12, 0), (0.11, 0.28), (0.13, 0.3), (0.13, 0.35), (0.09, 0.35), (0.08, 0.1)], (side * 0.2, 0, top + 0.08), m.tile, sides=14)
            if kit.air.snowy:
                pile.box((0, 0, top + 0.09), (0.94, 0.94, 0.1), kit.snow(), bevel=0.05, rough=0.02)
    made = kit.model(name, pile.build)
    made[0]["windows"] = [float(value) for spot in pile.windows for value in spot]
    return made


def put(kit, model, at, turn=0.0, scale=1.0, spill=0.0, marks=0):
    """Places a house and tells the page where the first `marks` of its windows shine. `spill` is how much light falls out of all of them."""
    kit.again(model, at, turn, scale)
    c, s = math.cos(turn), math.sin(turn)
    spots = np.array(model[0].get("windows", [])).reshape(-1, 3) * scale
    for index, (x, y, z) in enumerate(spots):
        there = (at[0] + x * c - y * s, at[1] + x * s + y * c, at[2] + z)
        if not kit.air.lamps:
            continue
        if spill:
            light = kit.panel(there, (there[0] + s * 2, there[1] - c * 2, there[2] - 1.1), 0.8, 1.0, "#ffb068", spill, always=False)
            light.visible_glossy = False
        if index < marks:
            kit.mark("window", (there[0] - s * 0.45, there[1] + c * 0.45, there[2]), 0.45)


# What stands around

def lantern(kit, m):
    """An iron lantern that hangs from the origin."""
    def make():
        pile = Pile(kit, 4)
        pile.lathe([(0.012, 0.0), (0.012, -0.05), (0.03, -0.06), (0.14, -0.15), (0.14, -0.165), (0.1, -0.165)], (0, 0, 0), m.iron, sides=6, smooth=False)
        pile.lathe([(0.001, -0.47), (0.115, -0.47), (0.115, -0.44), (0.09, -0.44), (0.001, -0.44)], (0, 0, 0), m.iron, sides=6, smooth=False)
        for index in range(6):
            a = index * math.tau / 6
            pile.beam((0.1 * math.cos(a), 0.1 * math.sin(a), -0.45), (0.112 * math.cos(a), 0.112 * math.sin(a), -0.16), 0.012, m.iron, bevel=0.002, rough=0)
        pile.lathe([(0.092, -0.44), (0.104, -0.16)], (0, 0, 0), m.pane, sides=6, smooth=False)
        pile.lathe([(0.03, -0.44), (0.03, -0.34), (0.001, -0.335)], (0, 0, 0), m.cream, sides=10)
        pile.lathe([(0.001, -0.33), (0.018, -0.305), (0.012, -0.275), (0.001, -0.24)], (0, 0, 0), m.flame, sides=8)
        return pile.build()
    return kit.model("lantern", make)


def hang_lantern(kit, m, at, watts=60, scale=1.0):
    kit.again(lantern(kit, m), at, 0.2, scale)
    kit.lamp((at[0], at[1], at[2] - 0.3 * scale), "#ffac5c", watts, size=0.09, kind="lamp")


def bracket(pile, m, at, way, reach=0.7):
    """A curled iron arm on a wall. Gives back where something can hang from it."""
    at, way = np.array(at, float), unit(way)
    tip = at + way * reach
    pile.beam(at, tip, 0.03, m.iron, rough=0)
    pile.box(at - UP * 0.25, (0.07, 0.07, 0.4), m.iron)
    t = np.linspace(0, 1, 12)[:, None]
    pile.tube(at - UP * 0.3 + (way * reach * 0.85) * t + UP * 0.28 * np.sin(t * math.pi / 2), 0.012, m.iron, sides=6)
    a = np.linspace(0, 4.5, 16)[:, None]
    pile.tube(tip + way * 0.05 * np.sin(a) + UP * (0.06 - 0.06 * np.cos(a)) * (1 - a / 9), 0.009, m.iron, sides=6)
    return tuple(tip - UP * 0.015)


def shop_sign(pile, m, at, way, emblem="cup", paint=None):
    """A painted board that hangs from chains."""
    spot = np.array(bracket(pile, m, at, way, 1.0))
    way = np.array(unit(way))
    face = np.cross(way, UP)
    middle = spot - way * 0.42 - UP * 0.52
    with pile.frame(middle, axes=(way, face, UP)):
        for x in (-0.3, 0.3):
            pile.tube([(x, 0, 0.33), (x, 0, 0.52)], 0.007, m.iron, sides=5)
        pile.box((0, 0, -0.34), (0.8, 0.045, 0.66), paint or m.plank, rough=0.004)
        for z in (-0.37, 0.29):
            pile.box((0, 0, z), (0.88, 0.06, 0.06), m.timber, rough=0.004)
        gold = m.gold
        if emblem == "cup":
            for side in (-1, 1):
                pile.box((-0.05, side * 0.03, -0.2), (0.28, 0.03, 0.34), gold, bevel=0.012)
                pile.tube([(0.09 + 0.13 * math.sin(a), side * 0.03, -0.02 + 0.11 * math.cos(a)) for a in np.linspace(0, math.pi, 10)], 0.018, gold, sides=6)
                pile.bush((-0.05, side * 0.035, 0.16), (0.15, 0.01, 0.05), 40, m.white, 0.07)
        else:
            for side in (-1, 1):
                pile.tube([(0.2 * math.cos(a), side * 0.03, 0.02 + 0.2 * math.sin(a)) for a in np.linspace(math.pi * 0.7, math.pi * 2.3, 18)], 0.03, gold, sides=6)


def barrel(kit, m):
    def make():
        pile = Pile(kit, 8)
        staves = 18
        for index in range(staves):
            a = index * math.tau / staves
            zs = np.linspace(0, 0.92, 8)
            bulge = 0.3 + 0.075 * np.sin(zs / 0.92 * math.pi)
            half = np.pi / staves * 0.965
            ring = np.array([[(r * math.cos(b), r * math.sin(b), z) for b, r in ((a - half, rr), (a, rr * 1.012), (a + half, rr))] for z, rr in zip(zs, bulge)])
            pile.grid(ring[:, ::-1], m.timber, smooth=False)
        for z in (0.07, 0.24, 0.66, 0.83):
            r = 0.306 + 0.075 * math.sin((z + 0.02) / 0.92 * math.pi)
            pile.lathe([(r - 0.01, z), (r + 0.006, z), (r + 0.006, z + 0.045), (r - 0.01, z + 0.045)], (0, 0, 0), m.iron, sides=30, smooth=False)
        for index in range(5):
            x = (index - 2) * 0.115
            pile.box((x, 0, 0.86), (0.11, 2 * math.sqrt(max(0.29 ** 2 - (abs(x) + 0.05) ** 2, 0.002)), 0.025), m.timber, bevel=0.004)
        return pile.build()
    return kit.model("barrel", make)


def wheel(pile, m, at, radius, axis):
    """A spoked wheel that turns around `axis`."""
    axis = unit(axis)
    up = UP
    side = np.cross(axis, up)
    parts = 12
    for index in range(parts):
        a, b = index * math.tau / parts, (index + 1) * math.tau / parts
        one, two = (np.array(at) + (side * math.cos(t) + up * math.sin(t)) * radius for t in (a, b))
        pile.beam(one, two, (0.07, 0.08), m.timber, up=axis, rough=0.002)
        pile.beam(np.array(at) + (one - at) * 0.12, (one + two) / 2 * 0.5 + one * 0.5, 0.045, m.timber, rough=0.002)
        out = 1.0 + 0.045 / radius
        pile.beam(at + (one - at) * out, at + (two - at) * out, (0.066, 0.012), m.iron, up=axis, rough=0)
    pile.beam(np.array(at) - axis * 0.13, np.array(at) + axis * 0.13, 0.17, m.timber, bevel=0.05)


def cart(kit, m):
    """A hay cart around the origin, its shafts towards -y."""
    def make():
        pile = Pile(kit, 9)
        for side in (-1, 1):
            wheel(pile, m, np.array((side * 0.78, 0.15, 0.62)), 0.58, (1, 0, 0))
            pile.beam((side * 0.42, -2.6, 0.32), (side * 0.5, 1.35, 0.78), (0.09, 0.11), m.timber)
            for y in np.linspace(-0.95, 1.25, 6):
                pile.beam((side * 0.56, y, 0.8), (side * 0.7, y, 1.42), 0.05, m.timber)
            for z in (0.98, 1.18, 1.38):
                out = 0.6 + (z - 0.8) * 0.22
                pile.beam((side * out, -1.05, z), (side * out, 1.38, z), (0.03, 0.11), m.plank, rough=0.005)
        pile.beam((-0.8, 0.15, 0.62), (0.8, 0.15, 0.62), 0.09, m.timber)
        for x in np.linspace(-0.5, 0.5, 6):
            pile.beam((x, -1.05, 0.85), (x, 1.38, 0.85), (0.185, 0.03), m.plank, rough=0.004)
        count = 2600
        out = pile.rng.normal(size=(count, 3)) * (0.27, 0.6, 0.17) + (0, 0.15, 1.2)
        pile.slivers(out, unit(pile.rng.normal(size=(count, 3)) * (1, 1, 0.45)) * pile.rng.uniform(0.15, 0.45, (count, 1)), 0.014, m.straw)
        pile.lathe([(0.55, 0.8), (0.56, 1.1), (0.4, 1.35), (0.001, 1.45)], (0, -0.35, 0), m.straw)
        pile.lathe([(0.55, 0.8), (0.56, 1.1), (0.4, 1.38), (0.001, 1.5)], (0, 0.65, 0), m.straw)
        return pile.build()
    return kit.model("cart", make)


def well(kit, m):
    def make():
        pile = Pile(kit, 12)
        round_masonry(pile, 1.0, 0.85, m.stone, None, stone=(0.4, 0.24), thick=0.3)
        count = 13
        a = np.arange(count) * math.tau / count
        pile.many(np.column_stack([np.cos(a) * 0.87, np.sin(a) * 0.87, np.full(count, 0.92)]), (0.215, 0.22, 0.075), m.stone, bevel=0.03, rough=0.012,
                  axes=np.stack([np.column_stack([-np.sin(a), np.cos(a), 0 * a]), np.column_stack([-np.cos(a), -np.sin(a), 0 * a]), np.tile(UP, (count, 1))], axis=1))
        pile.lathe([(0.71, 0.0), (0.71, 0.95)], (0, 0, 0), m.mortar, sides=24)
        pile.lathe([(0.7, 0.35), (0.001, 0.35)], (0, 0, 0), m.dark, sides=24)
        for side in (-1, 1):
            pile.beam((side * 0.98, 0, 0.7), (side * 0.98, 0, 2.55), 0.15, m.timber, rough=0.01)
            for way in (-1, 1):
                pile.beam((side * 0.98, 0, 2.1), (side * 0.98, way * 0.62, 2.6), (0.09, 0.1), m.timber, rough=0.006)
        pile.beam((-1.15, 0, 1.75), (1.15, 0, 1.75), 0.13, m.timber, bevel=0.03)
        pile.beam((1.15, 0, 1.75), (1.15, 0.3, 1.6), 0.04, m.iron)
        pile.beam((1.15, 0.3, 1.6), (1.4, 0.3, 1.6), 0.04, m.iron)
        for turn in np.linspace(-0.22, 0.22, 11):
            pile.tube([(turn, 0.105 * math.cos(b), 1.75 + 0.105 * math.sin(b)) for b in np.linspace(0, math.tau, 13)], 0.019, m.rope, sides=5)
        pile.tube([(0.1, -0.11, 1.75), (0.1, -0.12, 1.45), (0.1, -0.12, 1.32)], 0.017, m.rope, sides=6)
        pile.lathe([(0.001, 0), (0.12, 0), (0.155, 0.29), (0.135, 0.29), (0.11, 0.05)], (0.1, -0.12, 0.98), m.timber, sides=16, smooth=False)
        pile.tube([(0.1 + 0.15 * math.cos(b), -0.12, 1.25 + 0.13 * math.sin(b)) for b in np.linspace(0, math.pi, 9)], 0.009, m.iron, sides=5)
        with pile.frame((0, 0, 2.6)):
            roof(pile, m, 2.3, 1.3, math.radians(42), "shingle", eave=0.18, gable=0.12, sag=0.03)
        return pile.build()
    return kit.model("well", make)


def fence(pile, m, points, *, tall=1.0, ground=None):
    """Uneven pickets along a line."""
    points = np.asarray(points, float)
    for start, end in zip(points[:-1], points[1:]):
        long = np.linalg.norm(end - start)
        count = int(long / 0.15)
        for t in (np.arange(count) + 0.5) / count:
            x, y = start + (end - start) * t
            z = float(ground(x, y)) if ground else 0.0
            lean = pile.rng.normal(0, 0.025, 2)
            high = tall * pile.rng.uniform(0.86, 1.08)
            pile.beam((x, y, z - 0.1), (x + lean[0], y + lean[1], z + high), (0.09, 0.024), m.plank, up=(*(end - start)[::-1] * (1, -1), 0), rough=0.006)
        for level in (0.3, 0.78):
            ends = [(*spot, (float(ground(*spot)) if ground else 0.0) + tall * level) for spot in (start, end)]
            pile.beam(*ends, (0.05, 0.08), m.timber, rough=0.01)


def firewood(kit, m):
    def make():
        pile = Pile(kit, 14)
        for row in range(9):
            for index in range(13):
                r = pile.rng.uniform(0.055, 0.08)
                x, z = (index - 6) * 0.15 + (row % 2) * 0.075, 0.08 + row * 0.13
                sides = pile.rng.choice([5, 6, 9])
                y = pile.rng.uniform(-0.03, 0.03)
                points = np.array([[(x + rr * math.cos(b), y + yy, z + rr * math.sin(b)) for b in np.arange(sides) * math.tau / sides] for yy, rr in ((-0.25, 0.001), (-0.25, r), (0.25, r))])
                pile.grid(points[:2, ::-1], m.straw, closed=True, smooth=False)
                pile.grid(points[1:, ::-1], m.timber, closed=True, smooth=False)
        return pile.build()
    return kit.model("firewood", make)


def pumpkin(kit):
    def make():
        pile = Pile(kit, 15)
        skin = kit.surface("pumpkin", "#d8721c", "#b0500f", rough=0.45, grime=0.2, bump=0.2, size=0.3)
        around = np.arange(40) * math.tau / 40
        rings = []
        for a in np.linspace(0.03, math.pi - 0.03, 16):
            r = 0.2 * math.sin(a) ** 0.8 * (1 - 0.1 * np.abs(np.cos(around * 5)) ** 3)
            rings.append(np.column_stack([r * np.cos(around), r * np.sin(around), np.full(40, 0.15 - 0.14 * math.cos(a) * (1 - 0.35 * math.exp(-(math.sin(a) * 3) ** 2)))]))
        pile.grid(np.array(rings), skin, closed=True)
        pile.tube([(0, 0, 0.23), (0.01, 0, 0.3), (0.04, 0.01, 0.35)], [0.03, 0.018, 0.022], kit.surface("stalk", "#6f7a3a", "#4d5228", rough=0.8), sides=6)
        return pile.build()
    return kit.model("pumpkin", make)


# Ground

def terrain(kit, xs, ys, height, surface, name="land"):
    """Ground over uneven rows and columns, fine where the camera is near. `height` takes arrays."""
    x, y = np.meshgrid(xs, ys)
    points = np.stack([x, y, height(x, y)], axis=-1)
    rows, columns = x.shape
    r, c = np.mgrid[0:rows - 1, 0:columns - 1]
    quads = np.stack([r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c], axis=-1).reshape(-1, 4)
    return kit.shape(name, points.reshape(-1, 3), quads, surface, smooth=True)


def spots_in(rng, count, area, height, keep=None):
    """Places on the ground within x0, y0, x1, y1. `keep` takes arrays and says where, or how likely."""
    x, y = rng.uniform(area[0], area[2], count), rng.uniform(area[1], area[3], count)
    if keep is not None:
        chosen = keep(x, y) > rng.random(count)
        x, y = x[chosen], y[chosen]
    return np.column_stack([x, y, height(x, y)])


GRASS = {"SPRING": ("#54732f", "#768f43"), "SUMMER": ("#46632b", "#7a8339"), "AUTUMN": ("#8a7a35", "#6a6a2c"), "WINTER": ("#8a7a52", "#66583a")}


def tufts(kit, name="tuft", *, tall=0.24, blades=46, wide=0.16, flowers=0):
    """Clumps of grass around the origin, with flowers when it is warm."""
    def make():
        pile = Pile(kit, len(name))
        surface = kit.surface("grass blades", *GRASS[kit.air.season], rough=0.6, grime=0.0, bump=0.0, see_through=0.4, sheltered=True)
        rng = pile.rng
        count = blades // 2 if kit.air.snowy else blades
        feet = np.column_stack([rng.normal(0, wide / 2, (count, 2)), np.zeros(count)])
        lean = np.column_stack([rng.normal(0, 0.3, (count, 2)) + feet[:, :2] * 1.6, np.ones(count)]) * (tall * rng.uniform(0.5, 1.25, count))[:, None]
        side = unit(np.cross(lean, rng.normal(size=(count, 3)))) * 0.0045
        bend = np.column_stack([rng.normal(0, 0.05, (count, 2)), np.full(count, -0.02)]) * tall * 4
        rows = np.stack([np.stack([feet + side * w + lean * t + bend * t * t, feet - side * w + lean * t + bend * t * t], axis=1) for t, w in ((0, 1.0), (0.35, 0.95), (0.7, 0.7), (1.0, 0.1))], axis=1)
        for level in range(3):
            pile.mesh(np.concatenate([rows[:, level], rows[:, level + 1, ::-1]], axis=1).reshape(-1, 3), np.arange(count * 4).reshape(-1, 4), surface)
        if flowers and kit.air.season in ("SPRING", "SUMMER"):
            petals = kit.surface(f"meadow {flowers}", *(("#f4f1e4", "#e8d9f0") if flowers % 2 else ("#f0c738", "#e06a4a")), rough=0.6, grime=0.0, bump=0.0, see_through=0.4, sheltered=True)
            for spot in (feet + lean * 1.02)[:flowers * 2 + 2]:
                a = np.arange(6) * math.tau / 6
                pile.slivers(np.tile(spot, (6, 1)), np.column_stack([np.cos(a), np.sin(a), 0 * a + 0.3]) * 0.022, 0.018, petals, face=np.tile(UP, (6, 1)))
        return pile.build()
    return kit.model(name, make)


def meadow(kit, rng, count, area, height, keep=None, *, tall=0.24, flowers=True):
    """Grass and flowers in clumps."""
    count = count // 3 if kit.air.snowy else count
    kinds = [tufts(kit, f"tuft {tall}", tall=tall), tufts(kit, f"tall tuft {tall}", tall=tall * 1.5, blades=34, wide=0.12), tufts(kit, f"flowering tuft {tall}", tall=tall, flowers=1), tufts(kit, f"bright tuft {tall}", tall=tall * 0.9, flowers=2)]
    for kind, share in zip(kinds, (0.5, 0.2, 0.17, 0.13) if flowers else (0.75, 0.25, 0, 0)):
        spots = spots_in(rng, int(count * share), area, height, keep)
        if len(spots):
            kit.sow(kind, spots, rng.uniform(0, math.tau, len(spots)), rng.uniform(0.6, 1.4, len(spots)))


def fallen(kit, rng, spots, surface, size=0.05):
    """Leaves or petals that lie on the ground."""
    count = len(spots)
    turn, tilt = rng.uniform(0, math.tau, count), rng.normal(0, 0.3, count)
    ways = np.column_stack([np.cos(turn), np.sin(turn), tilt]) * (size * rng.uniform(0.6, 1.3, count))[:, None]
    face = np.column_stack([rng.normal(0, 0.25, (count, 2)), np.ones(count)])
    side = unit(np.cross(ways, face)) * size * 0.32
    lifted = spots + np.column_stack([np.zeros((count, 2)), rng.uniform(0.006, 0.03, count) + np.abs(ways[:, 2]) * 0.5])
    corners = np.stack([lifted - ways / 2, lifted + side, lifted + ways / 2, lifted - side], axis=1).reshape(-1, 3)
    return kit.shape("fallen", corners, np.arange(count * 4).reshape(-1, 4), surface)


def pebbles(kit, name, surface, kinds=5, *, flat=0.6, rugged=0.3, detail=3):
    """Stones about two units wide, to be sown."""
    return [kit.model(f"{name} {index}", lambda: kit.boulder((1.0, 0.8, flat), surface, seed=index + 1, detail=detail, rugged=rugged)) for index in range(kinds)]


def crag(kit, name, surface, kinds=5, *, detail=5, flat=0.75):
    """Broken rocks with faces and edges, about two units wide, to be sown."""
    def make(seed):
        rng = np.random.default_rng(seed + 100)
        form = kit.boulder(1.0, surface, seed=seed, detail=detail, rugged=0.0)
        count = len(form.data.vertices)
        spots = np.empty(count * 3, np.float32)
        form.data.vertices.foreach_get("co", spots)
        spots = spots.reshape(-1, 3).astype(float)
        for way, off in zip(unit(rng.normal(size=(17, 3))), rng.uniform(0.5, 0.92, 17)):
            spots -= np.clip(spots @ way - off, 0, None)[:, None] * way * 0.97
        out = unit(spots)
        rough = billows(out[:, 0] * 2.1 + out[:, 2] * 1.7, out[:, 1] * 2.1 - out[:, 2] * 1.3 + seed, 5, seed, 0.55)
        layers = np.abs(noise(spots[:, 2] * 5.0 + spots[:, 0] * 1.2, spots[:, 1] * 0.7, seed + 9))
        spots += out * (rough * 0.1 - np.clip(0.16 - layers, 0, 1) * 0.06)[:, None]
        form.data.vertices.foreach_set("co", (spots * (1.0, 0.82, flat)).astype(np.float32).ravel())
        form.data.update()
        form.data.set_sharp_from_angle(angle=math.radians(32))
        return form
    return [kit.model(f"{name} {index}", lambda: make(index)) for index in range(kinds)]


def strewn(kit, rng, stones, spots, sizes, sink=0.25):
    """Every kind of stone at its share of the spots."""
    sizes = np.broadcast_to(sizes, len(spots))
    pick = rng.integers(0, len(stones), len(spots))
    for index, stone in enumerate(stones):
        mine = pick == index
        if mine.any():
            turns = np.column_stack([rng.normal(0, 0.12, (mine.sum(), 2)), rng.uniform(0, math.tau, mine.sum())])
            kit.sow(stone, spots[mine] - np.column_stack([np.zeros((mine.sum(), 2)), sizes[mine] * sink]), turns, sizes[mine])
