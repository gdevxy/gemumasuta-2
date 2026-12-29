"""Old furniture and what lies on it: chairs with buttons, tables, books, candles, rugs and dark paintings in gilded frames."""
import math

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageDraw, ImageFilter

from nodes import fresh, plug
from places import indoors
from places.indoors import Pieces
from places.oldworld import billows


def brass(kit):
    return kit.surface("old brass", "#a5803f", "#5e4521", rough=0.32, metal=1.0, bump=0.15, grime=0.7, sheltered=True)


def mahogany(kit):
    return kit.surface("mahogany", "#43241a", "#1c0f0b", pattern="wood", rough=0.3, bump=0.2, grime=0.5, sheltered=True)


def leather(kit, name="black leather", colour="#2a1a16", other="#120b0a"):
    return kit.surface(name, colour, other, rough=0.4, bump=0.35, grime=0.4, size=0.12, sheltered=True)


def velvet(kit, name, colour, other):
    return kit.surface(name, colour, other, rough=0.85, bump=0.25, sheen=0.5, grime=0.3, sheltered=True)


def crisp(one):
    """Planed wood and dressed plaster have flat faces, unlike worn stones."""
    one.data.shade_flat()
    return one


# Upholstery


def padded(kit, wide, high, thick, surface, *, buttons=None, crown=0.0, narrow=0.0, square=5.0, steps=90, name="padding"):
    """A stuffed panel that stands on the origin and faces -y. `buttons` says how many across and up are pulled in, `crown` rounds its upper edge."""
    u, v = np.meshgrid(np.linspace(-1, 1, steps), np.linspace(-1, 1, steps))
    ease = lambda t: np.sign(t) * (1 - (1 - np.abs(t)) ** 1.6)
    u, v = ease(u), ease(v)
    full = ((1 - np.abs(u) ** square) * (1 - np.abs(v) ** square)).clip(0) ** 0.42
    front = -thick * 0.62 * full
    if buttons:
        across, up = buttons
        for row in range(up):
            for column in range(across - row % 2):
                bu, bv = (column + 0.5 + row % 2 * 0.5) / across * 2 - 1, (row + 0.6) / (up + 0.2) * 2 - 1
                du, dv = (u - bu) * across / 2, (v - bv) * up / 2
                front += thick * 0.42 * np.exp(-(du ** 2 + dv ** 2) * 26) * full
                for way in (-1, 1):
                    along, aside = du * 0.7 + way * dv * 0.7, du * 0.7 - way * dv * 0.7
                    front += thick * 0.13 * np.exp(-(aside * 11) ** 2) * np.exp(-(along * 1.9) ** 4) * full
    half = wide / 2 * (1 - narrow * (1 - v) / 2)
    x, z = u * half, (v + 1) / 2 * (high + crown * (1 - u ** 2)) if crown else (v + 1) / 2 * high
    points = np.stack([x, front, z], axis=-1)
    behind = np.stack([x, thick * 0.38 * full, z], axis=-1)
    return [indoors.surface_mesh(kit, name, points, surface), indoors.surface_mesh(kit, name, behind[:, ::-1], surface)]


def _set(ones, matrix):
    for one in ones:
        one.matrix_world = matrix @ one.matrix_basis
    return ones


def wing_chair(kit, name, cover):
    """An armchair with wings, around the origin and facing -y."""
    def make():
        wood, nail = mahogany(kit), brass(kit)
        lean = Matrix.Translation((0, 0.24, 0.4)) @ Matrix.Rotation(math.radians(-11), 4, "X")
        made = _set(padded(kit, 0.62, 0.72, 0.17, cover, buttons=(4, 5), crown=0.07), lean)
        made += _set(padded(kit, 0.7, 0.3, 0.6, cover, square=9), Matrix.Translation((0, 0.02, 0.17)))
        made.append(indoors.pillow(kit, (0.58, 0.64, 0.17), (0, -0.06, 0.45), cover, power=0.33))
        for side in (-1, 1):
            wing = Matrix.Translation((side * 0.335, 0.13, 0.62)) @ Matrix.Rotation(side * math.radians(64), 4, "Z") @ Matrix.Rotation(math.radians(-6), 4, "X")
            made += _set(padded(kit, 0.32, 0.46, 0.1, cover, crown=0.06, narrow=0.25, square=3.4, steps=40), wing)
            made += _set(padded(kit, 0.66, 0.44, 0.11, cover, square=9, steps=40), Matrix.Translation((side * 0.35, -0.03, 0.17)) @ Matrix.Rotation(side * math.pi / 2, 4, "Z"))
            roll = [(side * 0.365, y, 0.605 + 0.012 * math.cos(y * 5)) for y in np.linspace(-0.37, 0.24, 9)]
            made.append(kit.tube(roll, [0.07, 0.076, 0.077, 0.076, 0.074, 0.072, 0.07, 0.066, 0.06], cover, sides=20))
            made.append(kit.turned([(0.048, 0), (0.044, 0.006), (0.012, 0.012)], (side * 0.365, -0.37, 0.608), nail, turn=(math.pi / 2, 0, 0), sides=20))
            for index in range(9):
                made.append(kit.boulder(0.007, nail, detail=1, rugged=0))
                made[-1].location = (side * 0.365, -0.385, 0.2 + index * 0.038)
            made.append(kit.turned([(0.012, 0), (0.022, 0.015), (0.014, 0.05), (0.03, 0.13), (0.034, 0.19)], (side * 0.29, -0.27, 0), wood, sides=16))
            made.append(kit.beam((side * 0.29, 0.36, 0), (side * 0.27, 0.26, 0.2), 0.04, wood))
        return made
    return kit.model(name, make)


# Tables and light


def round_table(kit, wood, *, wide=0.6, high=0.62):
    def make():
        r = wide / 2
        made = [kit.turned([(r - 0.03, high - 0.05), (r - 0.012, high - 0.045), (r - 0.018, high - 0.026), (r, high - 0.018), (r, high - 0.006), (r - 0.008, high), (0.001, high)], (0, 0, 0), wood, sides=64),
                kit.turned([(0.03, 0.16), (0.055, 0.19), (0.06, 0.24), (0.03, 0.3), (0.024, 0.36), (0.034, 0.46), (0.026, 0.52), (0.07, high - 0.05)], (0, 0, 0), wood, sides=32)]
        for index in range(3):
            a = index / 3 * math.tau + 0.4
            made.append(kit.tube([(math.cos(a) * out, math.sin(a) * out, z) for out, z in ((0.02, 0.24), (0.1, 0.2), (r * 0.6, 0.08), (r * 0.8, 0.025), (r * 0.92, 0.022))], [0.028, 0.026, 0.02, 0.019, 0.024], wood, sides=12))
        return made
    return kit.model(f"round table {wood.name} {wide} {high}", make)


def candelabrum(kit, at, *, turn=0.0, watts=9.0, tall=0.42, talls=(0.13, 0.1, 0.16, 0.07, 0.12)):
    """Five candles, one of them on the stem and higher than the others."""
    metal = brass(kit)

    def make():
        made = [kit.turned([(0.09, 0), (0.092, 0.008), (0.07, 0.022), (0.022, 0.04), (0.014, 0.08), (0.028, 0.11), (0.013, 0.14), (0.011, tall * 0.62), (0.024, tall * 0.66), (0.011, tall * 0.72), (0.011, tall - 0.02), (0.032, tall), (0.03, tall + 0.006), (0.012, tall + 0.006)], (0, 0, 0), metal, sides=32)]
        for index in range(4):
            a = index * math.pi / 2 + 0.5
            made.append(kit.tube([(math.cos(a) * out, math.sin(a) * out, tall * 0.66 + z) for out, z in ((0.01, 0), (0.05, -0.035), (0.1, -0.035), (0.145, 0.0), (0.155, 0.05))], [0.008, 0.007, 0.006, 0.006, 0.008], metal, sides=10))
            made.append(kit.turned([(0.01, 0.045), (0.03, 0.055), (0.028, 0.062), (0.011, 0.062)], (math.cos(a) * 0.155, math.sin(a) * 0.155, tall * 0.66), metal, sides=20))
        return made

    kit.again(kit.model(f"candelabrum {tall}", make), at, turn)
    for index in range(5):
        a = index * math.pi / 2 + 0.5 + turn
        spot = Vector((math.cos(a) * 0.155, math.sin(a) * 0.155, tall * 0.66 + 0.06)) if index < 4 else Vector((0, 0, tall + 0.004))
        indoors.candle(kit, Vector(at) + spot, talls[index], wide=0.011, light=False, seed=index)
    kit.lamp(Vector(at) + Vector((0, 0, tall + 0.14)), "#ff9d4d", watts, size=0.07, kind="fire", always=True)


# Books


class Library:
    """Books in rows and piles, gathered by what they are bound in."""

    BINDINGS = (("#3a1512", "#1d0a09"), ("#2c2118", "#150f0b"), ("#1c241c", "#0d110d"), ("#4c3420", "#24180f"), ("#191a20", "#0c0c10"), ("#5e4a30", "#2f2417"))

    def __init__(self, kit, seed=1):
        self.kit = kit
        self.covers = [Pieces(seed + index) for index in range(len(self.BINDINGS))]
        self.pages, self.gilding = Pieces(seed + 20), Pieces(seed + 21)
        self.rng = np.random.default_rng(seed)

    def book(self, within, thick, high, deep):
        """Upright with its spine towards -y: `thick` along x, standing on the origin of `within`."""
        rng, cover = self.rng, self.covers[self.rng.integers(len(self.covers))]
        board = 0.0035
        for side in (-1, 1):
            cover.add((board, deep, high), (side * (thick - board) / 2, deep / 2, high / 2), within, chamfer=0.0012)
        cover.add((thick * 0.96, 0.012, high), (0, 0.0, high / 2), within, chamfer=0.0055)
        self.pages.add((thick - 2 * board, deep - 0.012, high - 0.01), (0, deep / 2 + 0.002, high / 2), within, chamfer=0)
        for level in (0.16, 0.36, 0.62, 0.84) if rng.random() < 0.6 else ():
            cover.add((thick, 0.004, 0.006), (0, -0.006, high * level), within, chamfer=0.0018)
        if rng.random() < 0.45:
            self.gilding.add((thick * 0.7, 0.002, high * 0.09), (0, -0.0055, high * 0.73), within, chamfer=0.0008)
            for level in (0.1, 0.9):
                self.gilding.add((thick * 0.86, 0.002, 0.003), (0, -0.0055, high * level), within, chamfer=0.0006)

    def row(self, within, start, end, room, deep=0.2, gaps=0.05):
        """Fills a board from `start` to `end`. `room` is how much height there is."""
        rng, x = self.rng, start
        while x < end - 0.06:
            if rng.random() < 0.05 and end - x > 0.32:
                spot = within @ Vector((x + 0.14, deep / 2, 0))
                self.pile(spot, rng.integers(2, 5), math.atan2(within[1][0], within[0][0]) + math.pi / 2)
                x += 0.3
                continue
            thick = rng.uniform(0.018, 0.055)
            high = min(room - 0.02, room * rng.uniform(0.55, 0.95))
            lean = rng.uniform(0.06, 0.2) if rng.random() < 0.06 else rng.normal(0, 0.006)
            self.book(within @ Matrix.Translation((x + thick / 2 + abs(math.sin(lean)) * high / 2, rng.uniform(0.0, 0.03), 0)) @ Matrix.Rotation(lean, 4, "Y"), thick, high, deep * rng.uniform(0.8, 1.0))
            x += thick + abs(math.sin(lean)) * high * 0.6 + 0.0015
            if rng.random() < gaps:
                x += rng.uniform(0.04, 0.16)

    def pile(self, at, count, turn=0.0):
        """Lying on top of each other. Gives back how high the pile is."""
        rng, z = self.rng, at[2]
        for index in range(count):
            thick, high, deep = rng.uniform(0.025, 0.06), rng.uniform(0.21, 0.3), rng.uniform(0.15, 0.2)
            lying = Matrix.Translation((at[0] + rng.normal(0, 0.012), at[1] + rng.normal(0, 0.012), z + thick / 2)) @ Matrix.Rotation(turn + rng.normal(0, 0.22), 4, "Z") @ Matrix.Rotation(math.pi / 2, 4, "Y") @ Matrix.Translation((0, -deep / 2, -high / 2))
            self.book(lying, thick, high, deep)
            z += thick + 0.001
        return z

    def built(self):
        for index, (pieces, (one, two)) in enumerate(zip(self.covers, self.BINDINGS)):
            if pieces.rows:
                pieces.built(self.kit, self.kit.surface(f"binding {index}", one, two, rough=0.5, bump=0.3, grime=0.6, size=0.2, sheltered=True), "bindings")
        self.pages.built(self.kit, self.kit.surface("pages", "#c4ae84", "#8c7650", rough=0.9, bump=0.2, grime=0.4, sheltered=True), "pages")
        if self.gilding.rows:
            self.gilding.built(self.kit, self.kit.surface("book gilding", "#b58c3e", "#6e5322", rough=0.4, metal=0.9, sheltered=True), "book gilding")


def open_book(kit, at, turn=0.0, scale=1.0):
    def make():
        paper = kit.surface("open pages", "#cdbb95", "#a08c64", rough=0.9, bump=0.1, grime=0.3, sheltered=True)
        cover = kit.surface("binding 0", *Library.BINDINGS[0], rough=0.5, sheltered=True)
        u, v = np.meshgrid(np.linspace(0, 1, 24), np.linspace(-1, 1, 6))
        made = [kit.box((0.37, 0.25, 0.006), (0, 0, 0), cover, bevel=0.002)]
        for side in (-1, 1):
            top = 0.008 + 0.03 * (np.sin(np.minimum(u * 3.2, 1.0) * math.pi / 2) - u ** 2 * 0.55)
            sheet = np.stack([side * u * 0.175, v * 0.118, top], axis=-1)
            skirt = np.stack([side * u * 0.175, v * 0.118, np.full_like(u, 0.006)], axis=-1)
            made.append(indoors.surface_mesh(kit, "page", sheet[:, ::side], paper))
            for edge in (0, -1):
                made.append(indoors.surface_mesh(kit, "page edge", np.stack([sheet[edge], skirt[edge]]), paper))
            made.append(indoors.surface_mesh(kit, "page edge", np.stack([sheet[:, -1], skirt[:, -1]]), paper))
        return made
    kit.again(kit.model("open book", make), at, turn, scale)


# What hangs and lies


def rug(kit, name, at, wide, long, *, turn=0.0, colours=("#3a0f0f", "#14110f", "#8d7a5a", "#5a1b16"), seed=1, fringe=True):
    """A knotted rug with borders and a medallion."""
    ground, dark, bone, second = colours
    w, h = 700, int(700 * long / wide)
    page = Image.new("RGB", (w, h), dark)
    draw = ImageDraw.Draw(page)
    rng = np.random.default_rng(seed)
    for inset, fill in ((14, bone), (20, dark), (34, second), (92, bone), (97, dark), (112, bone), (116, ground)):
        draw.rectangle((inset, inset, w - inset, h - inset), fill=fill)

    def flower(x, y, r, one, two):
        for index in range(8):
            a = index / 8 * math.tau
            draw.ellipse((x + math.cos(a) * r * 0.62 - r * 0.32, y + math.sin(a) * r * 0.62 - r * 0.32, x + math.cos(a) * r * 0.62 + r * 0.32, y + math.sin(a) * r * 0.62 + r * 0.32), fill=one)
        draw.ellipse((x - r * 0.36, y - r * 0.36, x + r * 0.36, y + r * 0.36), fill=two)

    for index in range(round((w - 126) / 57) + 1):
        x = 63 + index * (w - 126) / round((w - 126) / 57)
        for y in (63, h - 63):
            flower(x, y, 20, bone if index % 2 else dark, ground)
    for index in range(1, round((h - 126) / 57)):
        y = 63 + index * (h - 126) / round((h - 126) / 57)
        for x in (63, w - 63):
            flower(x, y, 20, bone if index % 2 else dark, ground)
    for x, y in rng.uniform((150, 150), (w / 2, h / 2), (46, 2)):
        r, one = rng.uniform(7, 17), [dark, bone, second][rng.integers(3)]
        for sx, sy in ((x, y), (w - x, y), (x, h - y), (w - x, h - y)):
            flower(sx, sy, r, one, second if one != second else dark)
    for size, fill in ((1.0, bone), (0.96, dark), (0.8, second), (0.62, bone), (0.58, ground), (0.3, bone), (0.25, dark)):
        rx, ry = w * 0.27 * size, min(h * 0.3, w * 0.42) * size
        points = []
        for index in range(160):
            a = index / 160 * math.tau
            r = 1 - 0.09 * abs(math.sin(a * 8))
            points.append((w / 2 + math.cos(a) * rx * r, h / 2 + math.sin(a) * ry * r))
        draw.polygon(points, fill=fill)
    pixels = np.asarray(page.filter(ImageFilter.GaussianBlur(0.8)), float)
    faded = np.repeat(np.repeat(rng.uniform(0.75, 1.1, (h // 7 + 1, 1)), 7, axis=0)[:h], w, axis=1)
    pixels = pixels * faded[..., None] * rng.uniform(0.82, 1.1, (h, w, 1))
    surface = shown(kit, f"rug {name}", Image.fromarray(pixels.clip(0, 255).astype(np.uint8)), rough=0.95, bump=0.5, fine=260.0, sheen=0.04)
    steps = 40
    u, v = np.meshgrid(np.linspace(0, 1, steps), np.linspace(0, 1, steps))
    lift = 0.012 + 0.004 * billows(u * 3 + seed, v * 3, 3, seed)
    lift *= 1 - 0.9 * (np.maximum(np.abs(u - 0.5), np.abs(v - 0.5)) > 0.499)
    points = np.stack([(u - 0.5) * wide, (v - 0.5) * long, lift], axis=-1)
    one = indoors.surface_mesh(kit, "rug", points, surface)
    spread = np.empty(len(one.data.loops), np.int32)
    one.data.loops.foreach_get("vertex_index", spread)
    one.data.uv_layers.new(name="UVMap").data.foreach_set("uv", np.stack([u, v], axis=-1).reshape(-1, 2)[spread].astype(np.float32).ravel())
    one.location, one.rotation_euler = at, (0, 0, turn)
    if fringe:
        wool = kit.surface("fringe", "#9a8a68", "#6b5d42", rough=0.95, sheltered=True)
        count = int(wide / 0.012)
        spots = np.concatenate([np.column_stack([rng.uniform(-wide / 2, wide / 2, count), np.full(count, side * long / 2), np.full(count, 0.006)]) for side in (-1, 1)])
        ways = np.column_stack([rng.normal(0, 0.014, 2 * count), np.sign(spots[:, 1]) * rng.uniform(0.04, 0.075, 2 * count), np.zeros(2 * count)])
        side = np.array((0.0022, 0, 0))
        corners = np.stack([spots - side, spots + side, spots + ways + side, spots + ways - side], axis=1).reshape(-1, 3)
        threads = kit.shape("fringe", corners, np.arange(len(corners)).reshape(-1, 4), wool)
        threads.location, threads.rotation_euler = at, (0, 0, turn)
    return one


def shown(kit, name, drawn, *, rough=0.5, bump=0.0, fine=120.0, sheen=0.0, coat=0.0):
    """A drawn picture laid out by texture coordinates, with a grain that light catches."""
    if name in kit.surfaces:
        return kit.surfaces[name]
    made = kit.surfaces[name] = bpy.data.materials.new(name)
    drawn = drawn.convert("RGBA").transpose(1)
    image = bpy.data.images.new(name, *drawn.size)
    image.pixels.foreach_set(np.asarray(drawn, np.float32).ravel() / 255)
    image.pack()
    n = fresh(made.node_tree)
    where = n.new("ShaderNodeNewGeometry", 0)
    shader = n.tree.nodes.new("ShaderNodeBsdfPrincipled")
    height = n.noise(where, fine, 3, 0.7) + n.noise(where, fine * 0.12, 4) * 0.5
    for socket, value in {"Base Color": n.new("ShaderNodeTexImage", 0, {"image": image}, Vector=n.new("ShaderNodeUVMap", 0)), "Roughness": n.number(rough) + (n.noise(where, 3.0, 6) - 0.5) * 0.2,
                          "Normal": n.bump(height, bump, 0.004), "Sheen Weight": sheen, "Coat Weight": coat, "Coat Roughness": 0.16}.items():
        plug(n.tree, value, shader.inputs[socket])
    kit._finish(made, shader.outputs[0])
    return made


def drapery(kit, wide, high, surface, *, folds=7, wave=0.05, gather=0.0, seed=1, step=0.025, puddle=0.06):
    """A curtain that hangs from the origin down to the floor and faces -y. With `gather` it is tied back towards its left side at two fifths of its height."""
    columns, rows = max(60, folds * 16), int(high / step)
    u, v = np.meshgrid(np.linspace(0, 1, columns), np.linspace(0, 1, rows))
    rng = np.random.default_rng(seed)
    phase = rng.uniform(0, math.tau, 4)
    pull = gather * np.exp(-((v - 0.62) / 0.2) ** 2) + gather * 0.45 * np.clip((v - 0.62) / 0.38, 0, 1)
    pull = np.clip(pull, 0, 0.92)
    sharp = np.sin(u * folds * math.tau + phase[0] + 0.5 * np.sin(v * 3 + phase[1]))
    y = wave * (1 - 0.35 * pull) * np.sign(sharp) * np.abs(sharp) ** 0.75 + wave * 0.35 * np.sin(u * folds * 2.7 * math.tau + phase[2] + v * 2) + 0.02 * np.sin(v * 4 + phase[3]) - 0.12 * pull * np.sin(u * math.pi)
    spread = puddle * np.clip((v - 0.96) / 0.04, 0, 1)
    points = np.stack([(u * (1 - pull)) * wide, y - spread, -v * high], axis=-1)
    return indoors.surface_mesh(kit, "drapery", points[::-1], surface)
