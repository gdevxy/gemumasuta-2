"""What every place is built from: surfaces that age and take on the weather, shapes, plants and lamps."""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector, noise as perlin

from air import Air
from nodes import Value, fresh, plug

SNOW = (0.86, 0.9, 0.97)


def srgb(code):
    """#rrggbb as linear light."""
    values = [int(code[index:index + 2], 16) / 255 for index in (1, 3, 5)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values)


def colour_of(value):
    return srgb(value) if isinstance(value, str) else value


class Kit:
    def __init__(self, air: Air, seed=7):
        self.air = air
        self.chance = random.Random(seed)
        self.marks = []
        self.surfaces = {}
        self.models = {}
        self.scene = bpy.context.scene
        self.haze = None
        self.key = None

    # Surfaces

    def surface(self, name, colour, other=None, *, pattern=None, size=1.0, rough=0.7, metal=0.0, bump=0.35, grime=0.35, glow=0.0,
                sheltered=False, ground=False, see_through=0.0, transmission=0.0, sheen=0.0, wear=0.0, soft=0.0, mapped=False, detail=None, trodden=None):
        """A material that knows about dirt, rain and snow.

        `pattern` is one of brick, planks, cobble, tiles, blocks, panels, corrugated, plaster, asphalt, earth, rock, grass, stones, wood, or None for plain noise.
        With stones and wood every loose part of a mesh is a piece of its own, and wood runs along the first axis of its "grain" attribute.
        `size` is how large one brick, plank or stone is, in metres. `sheltered` keeps rain and snow away, `ground` lets puddles form.
        `detail(nodes, where, base, roughness, height)` may change all three before the weather falls on them, and returns them.
        `trodden(nodes, where)` says from 0 to 1 where feet and wheels have cleared the snow.
        `soft` lets light into it as wax or skin does. `mapped` lays the pattern out along the "grain" attribute, for vaults and other bent things.
        """
        if name in self.surfaces:
            return self.surfaces[name]
        made = self.surfaces[name] = bpy.data.materials.new(name)
        n = fresh(made.node_tree)
        colour = colour_of(colour)
        other = colour_of(other) if other else tuple(channel * 0.55 for channel in colour)
        geometry = made.node_tree.nodes.new("ShaderNodeNewGeometry")
        where = n.new("ShaderNodeNewGeometry", 0)
        facing = n.split(geometry.outputs["True Normal"])
        flat = n.new("ShaderNodeAttribute", 1, {"attribute_name": "grain"}) if mapped else self._flattened(n, where, facing)
        broad = n.noise(where, 0.7, 5)
        fine = n.noise(where, 14.0, 6)
        height, joint, own = self._pattern(n, pattern, flat, where, size, facing)
        base = n.mix((broad * 0.55 + own * 0.6 - 0.1).clamp(), colour, other)
        base = n.mix((fine - 0.5) * 0.7 * grime + 0.0, base, (0.02, 0.018, 0.015))
        base = n.mix(joint * 0.8, base, tuple(channel * 0.22 for channel in colour))
        roughness = (n.number(rough) + (fine - 0.5) * 0.35 + (broad - 0.5) * 0.25).max(0.04)
        if grime:
            corners = n.new("ShaderNodeAmbientOcclusion", 1, {"samples": 4}, Distance=0.6)
            base = n.mix(corners.smooth(0.85, 0.2) * grime * 1.4 * broad.smooth(0.25, 0.6), base, (0.018, 0.015, 0.012))
        if wear:
            rust = n.noise(where, 2.2, 9, 0.7).smooth(0.56, 0.68) * wear
            base = n.mix(rust, base, n.mix(fine, srgb("#6b3216"), srgb("#2c130a")))
            roughness = roughness + rust * 0.4
            metal = (1.0 - rust) * metal
        height = height + (fine - 0.5) * 0.25 + (broad - 0.5) * 0.15
        if detail:
            base, roughness, height = detail(n, where, base, roughness, height)
        if not sheltered and (self.air.wet or self.air.snowy):
            up = n.split(geometry.outputs["Normal"])[2]
            open_sky = n.new("ShaderNodeAmbientOcclusion", 1, {"samples": 6, "only_local": False}, Distance=5.0, Normal=(0.0, 0.0, 1.0)).smooth(0.25, 0.75)
            if self.air.wet:
                base, roughness, height = self._rained_on(n, base, roughness, height, where, up, open_sky, ground)
            else:
                if trodden:
                    open_sky = open_sky * (1.0 - trodden(n, where).clamp())
                base, roughness, metal, height = self._snowed_on(n, base, roughness, metal, height, where, up, open_sky, ground)
        shader = made.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
        for socket, value in {"Base Color": base, "Roughness": roughness, "Metallic": metal, "Normal": n.bump(height, bump, 0.03 if pattern else 0.012),
                              "Transmission Weight": transmission, "Sheen Weight": sheen, "Subsurface Weight": soft, "Subsurface Scale": 0.02}.items():
            plug(made.node_tree, value, shader.inputs[socket])
        if glow:
            plug(made.node_tree, base, shader.inputs["Emission Color"])
            shader.inputs["Emission Strength"].default_value = glow
        surface = shader.outputs[0]
        if see_through:
            leaf = made.node_tree.nodes.new("ShaderNodeBsdfTranslucent")
            plug(made.node_tree, base, leaf.inputs["Color"])
            both = made.node_tree.nodes.new("ShaderNodeMixShader")
            both.inputs[0].default_value = see_through
            made.node_tree.links.new(surface, both.inputs[1])
            made.node_tree.links.new(leaf.outputs[0], both.inputs[2])
            surface = both.outputs[0]
        self._finish(made, surface)
        return made

    @staticmethod
    def _finish(made, surface):
        out = made.node_tree.nodes.new("ShaderNodeOutputMaterial")
        made.node_tree.links.new(surface, out.inputs["Surface"])

    @staticmethod
    def _flattened(n, where, facing):
        """Patterns run along walls and lie on floors without being told which is which."""
        x, y, z = n.split(where)
        up = facing[2].abs().above(0.7)
        sideways = facing[0].abs().above(facing[1].abs())
        along = n.between(up, n.between(sideways, x, y), x)
        across = n.between(up, z, y)
        return n.join(along, across, 0.0)

    def _pattern(self, n, pattern, flat, where, size, facing):
        """How high it is, how much of a joint, and a number of its own for every stone."""
        nothing = n.number(0.0)
        if pattern in ("brick", "planks", "tiles", "blocks", "panels"):
            wide, tall, gap = {"brick": (0.24, 0.075, 0.05), "planks": (2.6, 0.17, 0.03), "tiles": (0.6, 0.6, 0.015), "blocks": (0.9, 0.42, 0.035), "panels": (2.4, 1.2, 0.012)}[pattern]
            u, v, _ = n.split(flat)
            u, v = u / (wide * size), v / (tall * size)
            row = v.floor()
            if pattern == "planks":
                u = u + n.new("ShaderNodeTexWhiteNoise", 0, {"noise_dimensions": "1D"}, W=row)
            elif pattern in ("brick", "blocks"):
                u = u + (row * 0.5).fract()
            wobble = (n.noise(where, 9.0 / size, 3) - 0.5) * (0.0 if pattern in ("tiles", "panels") else gap * 1.6)
            edge = ((u.fract() - 0.5).abs() * -1.0 + 0.5) * wide / tall
            edge = edge.min((v.fract() - 0.5).abs() * -1.0 + 0.5) + wobble
            joint = edge.smooth(gap * 1.6, gap * 0.5)
            own = n.new("ShaderNodeTexWhiteNoise", 0, {"noise_dimensions": "2D"}, Vector=n.join(u.floor(), row))
            height = (1.0 - joint) * (own * 0.25 + 0.85)
            if pattern == "planks":
                grain = n.noise(n.join(u * 1.2 + own * 40.0, v * 9.0), 3.0, 8, 0.65)
                height, own = height + grain * 0.35, own * 0.6 + grain * 0.5
            return height, joint, own
        if pattern in ("cobble", "rock"):
            at = n.new("ShaderNodeVectorMath", 0, {"operation": "ADD"}, **{"Vector": flat if pattern == "cobble" else where})
            scale = 1.0 / (0.16 * size) if pattern == "cobble" else 0.9 / size
            if pattern == "rock":
                crag = n.noise(at, scale, 12, 0.62, 0.6)
                crack = n.cells(at, scale * 0.8).smooth(0.05, 0.0)
                return crag * 2.2 - crack * 0.5, crack * 0.5, n.noise(at, scale * 2.5, 6)
            edge = n.cells(at, scale, randomness=0.75)
            joint = edge.smooth(0.09, 0.02)
            return edge.smooth(0.0, 0.32), joint, n.split(n.cells(at, scale, "F1", 1, 0.75))[0]
        if pattern in ("stones", "wood"):
            own = (n.new("ShaderNodeNewGeometry", "Random Per Island") + n.new("ShaderNodeObjectInfo", "Random")).fract()
            if pattern == "stones":
                hewn = n.noise(where, 5.0 / size, 9, 0.62)
                return hewn * 1.3 + n.cells(where, 9.0 / size, "F1") * 0.35, nothing, own * 0.75 + hewn * 0.35
            x, y, z = n.split(n.new("ShaderNodeAttribute", 1, {"attribute_name": "grain"}))
            bend = n.noise(n.join(x * 0.7, y * 3.0, z * 3.0), 1.0, 3)
            grain = n.noise(n.join(x * 1.3, y * 30.0 + bend * 7.0, z * 30.0 + bend * 7.0), 1.0 / size, 8, 0.62)
            crack = grain.smooth(0.36, 0.3) * 0.6
            return grain * 1.1 - crack, crack, own * 0.55 + grain * 0.6
        if pattern == "corrugated":
            u, _, _ = n.split(flat)
            wave = (u * (math.tau / (0.2 * size))).sin()
            return wave.smooth(-0.6, 0.6) * 2.0, nothing, n.noise(n.join(u * 8.0, 0.0, 0.0), 2.0)
        if pattern == "asphalt":
            grit = n.noise(where, 90.0, 4, 0.7)
            crack = n.cells(n.new("ShaderNodeVectorMath", 0, {"operation": "ADD"}, Vector=where), 0.35).smooth(0.012, 0.0) * n.noise(where, 0.5).smooth(0.5, 0.6)
            return grit * 0.6 - crack, crack, n.noise(where, 1.3, 8, 0.7)
        if pattern in ("earth", "grass"):
            clumps = n.noise(where, 3.0 / size, 10, 0.68)
            return clumps * 2.4, nothing, n.noise(where, 0.5 / size, 7, 0.6)
        if pattern == "plaster":
            flaw = n.cells(where, 0.5).smooth(0.01, 0.0) * n.noise(where, 0.8).smooth(0.52, 0.62)
            return n.noise(where, 5.0, 8) * 0.5 - flaw * 0.6, flaw, n.noise(where, 0.9, 8, 0.65)
        return nothing, nothing, n.noise(where, 2.0 / size, 6)

    @staticmethod
    def _rained_on(n, base, roughness, height, where, up, open_sky, ground):
        base = n.mix(open_sky * 0.55, base, (0.004, 0.004, 0.005))
        roughness = n.between(open_sky, roughness, roughness * 0.42)
        if ground:
            puddle = n.noise(where, 0.42, 6, 0.55).smooth(0.47, 0.55) * up.smooth(0.9, 0.98) * open_sky
            base = n.mix(puddle * 0.75, base, (0.004, 0.005, 0.006))
            roughness = n.between(puddle, roughness, 0.015)
            height = n.between(puddle, height, 0.9)
        return base, roughness, height

    @staticmethod
    def _snowed_on(n, base, roughness, metal, height, where, up, open_sky, ground):
        patchy = n.noise(where, 1.1, 8, 0.6)
        cover = (up + (patchy - 0.5) * (0.35 if ground else 0.6)).smooth(0.45, 0.72) * open_sky
        if ground:
            cover = cover * n.noise(where, 0.35, 7, 0.6).smooth(0.3, 0.44)
        base = n.mix(cover, base, SNOW)
        soft = n.noise(where, 2.4, 4) * 1.4 + n.noise(where, 40.0, 2) * 0.12
        return base, n.between(cover, roughness, 0.62), (1.0 - cover) * metal, n.between(cover, height, soft + 1.2)

    def light(self, name, colour, strength, *, pattern=None):
        """Something that shines by itself, such as a flame, a tube or a lit window."""
        key = f"light {name} {strength}"
        if key in self.surfaces:
            return self.surfaces[key]
        made = self.surfaces[key] = bpy.data.materials.new(key)
        n = fresh(made.node_tree)
        colour = colour_of(colour)
        if pattern == "curtain":
            where = n.new("ShaderNodeNewGeometry", 0)
            x, y, z = n.split(where)
            folds = ((x + y) * 26.0).sin() * 0.18 + n.noise(where, 1.3) * 0.7 + 0.35
            power = folds * strength
        else:
            power = strength
        shader = made.node_tree.nodes.new("ShaderNodeEmission")
        plug(made.node_tree, colour, shader.inputs[0])
        plug(made.node_tree, power, shader.inputs[1])
        self._finish(made, shader.outputs[0])
        return made

    def glass(self, name="glass", colour=(0.9, 0.95, 0.96), rough=0.03, thin=True):
        if name in self.surfaces:
            return self.surfaces[name]
        made = self.surfaces[name] = bpy.data.materials.new(name)
        tree = made.node_tree
        tree.nodes.clear()
        gloss, clear, both, facing = (tree.nodes.new(f"ShaderNode{one}") for one in ("BsdfGlossy", "BsdfTransparent", "MixShader", "LayerWeight"))
        gloss.inputs["Roughness"].default_value = rough
        clear.inputs[0].default_value = (*colour, 1)
        facing.inputs[0].default_value = 0.25
        if not thin:
            clear = tree.nodes.new("ShaderNodeBsdfGlass")
            clear.inputs["Color"].default_value = (*colour, 1)
            clear.inputs["Roughness"].default_value = rough
        front = Value(tree, tree.nodes.new("ShaderNodeNewGeometry").outputs["Backfacing"]) * -1.0 + 1.0
        plug(tree, Value(tree, facing.outputs["Fresnel"]) * front, both.inputs[0])
        tree.links.new(clear.outputs[0], both.inputs[1])
        tree.links.new(gloss.outputs[0], both.inputs[2])
        self._finish(made, both.outputs[0])
        return made

    # Shapes

    def shape(self, name, vertices, faces, surface, *, at=(0, 0, 0), turn=0.0, smooth=False, bevel=0.0):
        mesh = bpy.data.meshes.new(name)
        if isinstance(vertices, np.ndarray) and isinstance(faces, np.ndarray):
            mesh.vertices.add(len(vertices))
            mesh.vertices.foreach_set("co", vertices.astype(np.float32).ravel())
            mesh.loops.add(faces.size)
            mesh.loops.foreach_set("vertex_index", faces.astype(np.int32).ravel())
            mesh.polygons.add(len(faces))
            mesh.polygons.foreach_set("loop_start", np.arange(0, faces.size, faces.shape[1], dtype=np.int32))
            mesh.update(calc_edges=True)
        elif isinstance(vertices, np.ndarray):
            mesh.from_pydata(vertices.tolist(), [], faces)
        else:
            mesh.from_pydata(vertices, [], faces)
        mesh.update()
        return self._place(name, mesh, surface, at, turn, smooth, bevel)

    def _place(self, name, mesh, surface, at, turn, smooth=False, bevel=0.0):
        one = bpy.data.objects.new(name, mesh)
        if surface and not mesh.materials:
            mesh.materials.append(surface)
        one.location = at
        one.rotation_euler = turn if isinstance(turn, (tuple, list)) else (0, 0, turn)
        self.scene.collection.objects.link(one)
        if smooth:
            mesh.shade_smooth()
        if bevel:
            edge = one.modifiers.new("edge", "BEVEL")
            edge.width, edge.segments, edge.limit_method = bevel, 2, "ANGLE"
            edge.harden_normals = False
        return one

    def again(self, model, at, turn=0.0, scale=1.0):
        """The same thing once more, without taking up more memory. `model` is one object or a list of them made around the origin."""
        placed = []
        for one in model if isinstance(model, (list, tuple)) else [model]:
            twin = one.copy()
            move = Matrix.Translation(at) @ Matrix.Rotation(turn, 4, "Z") @ (Matrix.Diagonal((*scale, 1)) if isinstance(scale, tuple) else Matrix.Scale(scale, 4))
            twin.matrix_world = move @ one.matrix_basis
            twin.hide_render = twin.hide_viewport = False
            self.scene.collection.objects.link(twin)
            placed.append(twin)
        return placed

    def model(self, name, make):
        """Something that is only a pattern for `again`. `make` returns what it built around the origin."""
        if name not in self.models:
            made = make()
            made = made if isinstance(made, list) else [made]
            for one in made:
                one.hide_render = one.hide_viewport = True
            self.models[name] = made
        return self.models[name]

    def box(self, size, at, surface, *, turn=0.0, bevel=0.012, name="box"):
        """`at` is the middle of its foot."""
        x, y, z = size[0] / 2, size[1] / 2, size[2]
        corners = [(-x, -y, 0), (x, -y, 0), (x, y, 0), (-x, y, 0), (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
        return self.shape(name, corners, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], surface, at=at, turn=turn, bevel=min(bevel, min(size) * 0.3))

    def beam(self, start, end, thick, surface, *, bevel=0.012, name="beam"):
        """A square timber from one point to another."""
        start, end = Vector(start), Vector(end)
        one = self.box((thick, thick, (end - start).length) if not isinstance(thick, tuple) else (*thick, (end - start).length), (0, 0, 0), surface, bevel=bevel, name=name)
        one.location, one.rotation_euler = start, (end - start).to_track_quat("Z", "Y").to_euler()
        return one

    def turned(self, profile, at, surface, *, sides=32, turn=0.0, smooth=True, name="turned"):
        """Turned on a lathe. `profile` is a list of (radius, height) from bottom to top."""
        vertices = [(r * math.cos(math.tau * s / sides), r * math.sin(math.tau * s / sides), z) for r, z in profile for s in range(sides)]
        faces = [(ring * sides + s, ring * sides + (s + 1) % sides, (ring + 1) * sides + (s + 1) % sides, (ring + 1) * sides + s) for ring in range(len(profile) - 1) for s in range(sides)]
        faces += [tuple(reversed(range(sides))), tuple(range((len(profile) - 1) * sides, len(profile) * sides))]
        one = self.shape(name, vertices, faces, surface, at=at, turn=turn)
        if smooth:
            one.data.shade_smooth()
            one.data.set_sharp_from_angle(angle=math.radians(38))
        return one

    def tube(self, points, thick, surface, *, sides=10, name="tube"):
        """A pipe or a cable through all points. `thick` is a radius, or one for every point."""
        curve = bpy.data.curves.new(name, "CURVE")
        curve.dimensions, curve.bevel_depth, curve.bevel_resolution, curve.use_fill_caps = "3D", 1.0, max(1, sides // 4), True
        line = curve.splines.new("POLY")
        line.points.add(len(points) - 1)
        for index, (spot, point) in enumerate(zip(line.points, points)):
            spot.co, spot.radius = (*point, 1), thick[index] if isinstance(thick, (list, tuple)) else thick
        curve.materials.append(surface)
        one = bpy.data.objects.new(name, curve)
        self.scene.collection.objects.link(one)
        return one

    def cable(self, start, end, sag, thick, surface, steps=16):
        start, end = Vector(start), Vector(end)
        return self.tube([start.lerp(end, t / steps) - Vector((0, 0, sag * 4 * (t / steps) * (1 - t / steps))) for t in range(steps + 1)], thick, surface, sides=6)

    def words(self, text, at, size, surface, *, turn=(math.pi / 2, 0, 0), deep=0.02, font=None, upright=False):
        curve = bpy.data.curves.new("words", "FONT")
        curve.body = "\n".join(text) if upright else text
        curve.size, curve.extrude, curve.align_x, curve.align_y = size, deep, "CENTER", "CENTER"
        if font:
            curve.font = bpy.data.fonts.load(font, check_existing=True)
        curve.materials.append(surface)
        one = bpy.data.objects.new("words", curve)
        one.location, one.rotation_euler = at, turn
        self.scene.collection.objects.link(one)
        return one

    def land(self, width, depth, at, surface, *, height=None, step=0.4, name="land"):
        """Ground that is not flat. `height` takes x and y in the world and says how high it is there."""
        columns, rows = int(width / step) + 1, int(depth / step) + 1
        xs, ys = np.linspace(-width / 2, width / 2, columns), np.linspace(-depth / 2, depth / 2, rows)
        height = height or (lambda x, y: 0.0)
        vertices = [(x, y, height(x + at[0], y + at[1])) for y in ys for x in xs]
        faces = [(r * columns + c, r * columns + c + 1, (r + 1) * columns + c + 1, (r + 1) * columns + c) for r in range(rows - 1) for c in range(columns - 1)]
        return self.shape(name, vertices, faces, surface, at=at, smooth=True)

    def boulder(self, size, surface, seed=0, *, detail=4, rugged=0.35):
        """A rock around the origin."""
        mesh = bpy.data.meshes.new("boulder")
        form = bmesh.new()
        bmesh.ops.create_icosphere(form, subdivisions=detail, radius=1.0)
        shift = Vector((seed * 7.3, seed * 3.1, seed * 1.7))
        for vertex in form.verts:
            way = vertex.co.normalized()
            bulge = perlin.fractal(way * 1.1 + shift, 1.0, 2.0, 5) * rugged + perlin.cell(way * 2.2 + shift) * rugged * 0.12
            vertex.co = way * (1 + bulge)
        form.to_mesh(mesh)
        form.free()
        one = self._place("boulder", mesh, surface, (0, 0, 0), 0.0, True)
        one.scale = size if isinstance(size, tuple) else (size,) * 3
        return one

    # Plants

    LEAVES = {"SPRING": ("#7c9a45", "#a3b862"), "SUMMER": ("#3b5523", "#5f7431"), "AUTUMN": ("#a8481c", "#cc8a2a"), "WINTER": ("#5a4326", "#6e5530")}

    def leaves_surface(self, name="leaves", colours=None):
        first, second = colours or self.LEAVES[self.air.season]
        return self.surface(name, first, second, rough=0.55, grime=0.0, bump=0.1, see_through=0.45, sheltered=self.air.season != "WINTER", size=0.6)

    def tree(self, name, height=9.0, *, seed=1, spread=0.75, bark=None, leaves=None, density=1.0, leaf=0.09, evergreen=False, blossom=False, bare=0.24, thick=0.019, roots=0.0):
        """A tree around the origin, to be planted with `again`. Leaves come and go with the seasons.

        `bare` is the share of its height without branches, `thick` the radius of the trunk as a share of the height.
        `roots` from 0 to 1 gives an old trunk with furrowed bark that spreads out over the ground.
        """
        return self.model(name, lambda: self._grow(height, seed, spread, bark, leaves, density, leaf, evergreen, blossom, bare, thick, roots))

    def _grow(self, height, seed, spread, bark, leaves, density, leaf, evergreen, blossom, bare, thick, roots):
        bark = bark or self.surface("bark", "#5a4a3c", "#2e251d", rough=0.92, bump=0.9, size=0.25)
        rng = np.random.default_rng(seed)
        if evergreen:
            branches, twigs, ways = self._conifer(rng, height, spread, bare * 0.5, thick)
            made = [self._wood(branches[1:], bark), self._trunk(rng, *branches[0], roots, bark)] if roots else [self._wood(branches, bark)]
            made += [self._sprays(rng, twigs, ways, leaves or self._needles(), density, leaf)]
            if self.air.snowy:
                pick = rng.random(len(twigs)) < 0.6
                made.append(self._sprays(rng, twigs[pick] + (0, 0, 0.05), ways[pick], self.snow(), 0.8 * density, leaf))
            return made
        branches, twigs, ways = self._broadleaf(rng, height, spread, bare, thick)
        made = [self._wood(branches[1:], bark), self._trunk(rng, *branches[0], roots, bark)] if roots else [self._wood(branches, bark)]
        if self.air.snowy:
            made.append(self._laden(branches))
        flowering = blossom and self.air.season == "SPRING"
        share = {"SPRING": 0.8, "SUMMER": 1.0, "AUTUMN": 0.75, "WINTER": 0.0}[self.air.season]
        if share:
            surface = leaves or (self.leaves_surface("blossom", ("#f3c3d0", "#fdf0f2")) if flowering else self.leaves_surface())
            made.append(self._foliage(rng, twigs, ways, surface, share * density, leaf * (0.75 if flowering else 1.0), height))
        return made

    @staticmethod
    def _crown(rng, height, spread, bare):
        """Points a tree wants to reach, in clumps, so that its outline is uneven like a real one."""
        low = height * bare
        middle, wide, tall = (low + height) / 2, height * 0.42 * spread, (height - low) / 2
        clumps = []
        for index in range(15):
            up, around = 1 - 2 * (index + 0.5) / 15, index * 2.39996 + rng.uniform(-0.5, 0.5)
            flat = math.sqrt(1 - up * up)
            out = rng.uniform(0.4, 1.12)
            clumps.append((math.cos(around) * flat * wide * out, math.sin(around) * flat * wide * out, middle + up * tall * 0.66 + rng.uniform(-0.1, 0.1) * tall))
        clumps = np.array(clumps)[rng.permutation(15)[:12]]
        mine = rng.integers(0, len(clumps), 2600)
        spots, size = clumps[mine], rng.uniform(0.7, 1.25, len(clumps))[mine][:, None]
        way = rng.normal(size=(2600, 3))
        way /= np.linalg.norm(way, axis=1, keepdims=True)
        return spots + way * rng.random((2600, 1)) ** 0.45 * size * (wide * 0.32, wide * 0.32, min(wide, tall) * 0.24)

    def _broadleaf(self, rng, height, spread, bare, thick):
        """Branches grow towards free space, which is what gives a crown its shape in winter too."""
        wanted = self._crown(rng, height, spread, bare)
        step = height * 0.021
        lean = rng.normal(0, 0.09, 2)
        nodes, parents = [np.zeros(3)], [-1]
        while nodes[-1][2] < height * (bare + 0.16):
            sway = np.array([*(lean + rng.normal(0, 0.1, 2)), 1.0])
            nodes.append(nodes[-1] + sway / np.linalg.norm(sway) * step)
            parents.append(len(nodes) - 2)
        near, best = np.full(len(wanted), np.inf), np.zeros(len(wanted), int)

        def look(first):
            nonlocal near, best
            for index in range(first, len(nodes)):
                far = np.linalg.norm(wanted - nodes[index], axis=1)
                closer = far < near
                near, best = np.where(closer, far, near), np.where(closer, index, best)

        look(int(len(nodes) * 0.55))
        for _ in range(90):
            first = len(nodes)
            pulled = np.unique(best)
            total = np.zeros((first, 3))
            np.add.at(total, best, (wanted - np.array(nodes)[best]) / np.maximum(near, 1e-6)[:, None])
            for index in pulled:
                way = total[index] / max(np.linalg.norm(total[index]), 1e-6) + rng.normal(0, 0.22, 3) + (0, 0, 0.08)
                nodes.append(nodes[index] + way / np.linalg.norm(way) * step)
                parents.append(int(index))
            look(first)
            keep = near > step * 1.7
            wanted, near, best = wanted[keep], near[keep], best[keep]
            if len(wanted) < 8:
                break
        return self._limbs(rng, np.array(nodes), np.array(parents), height, thick)

    @staticmethod
    def _limbs(rng, nodes, parents, height, thick):
        count = len(nodes)
        tips = np.ones(count)
        children = [[] for _ in range(count)]
        for index in range(count - 1, 0, -1):
            children[parents[index]].append(index)
        for index in range(count - 1, -1, -1):
            if children[index]:
                tips[index] = sum(tips[child] for child in children[index])
        finest = 0.0009 * height
        radii = finest * tips ** (math.log(thick * height / finest) / math.log(max(tips[0], 3)))
        radii *= 1 + 0.55 * np.exp(-nodes[:, 2] / (height * 0.03))
        for _ in range(2):
            calm = nodes.copy()
            for index in range(1, count):
                if children[index]:
                    calm[index] = nodes[index] * 0.5 + nodes[parents[index]] * 0.25 + nodes[max(children[index], key=lambda one: tips[one])] * 0.25
            nodes = calm
        points = [Vector(node) for node in nodes]
        branches, waiting = [], [(0, None)]
        while waiting:
            index, root = waiting.pop()
            line, widths = ([points[root]], [min(radii[root], radii[index] * 1.25)]) if root is not None else ([], [])
            while True:
                line.append(points[index])
                widths.append(radii[index])
                if not children[index]:
                    break
                follow = max(children[index], key=lambda one: tips[one])
                waiting += [(child, index) for child in children[index] if child != follow]
                index = follow
            branches.append((line, widths))
        fine = np.array([index for index in range(1, count) if tips[index] <= 4])
        ways = nodes[fine] - nodes[parents[fine]]
        ways /= np.maximum(np.linalg.norm(ways, axis=1, keepdims=True), 1e-6)
        twigs, headings = [], []
        for start, way in zip(nodes[fine], ways):
            for _ in range(2):
                heading = way + rng.normal(0, 0.55, 3) + (0, 0, 0.1)
                heading /= np.linalg.norm(heading)
                end = start + heading * height * rng.uniform(0.025, 0.05)
                bow = (start + end) / 2 + rng.normal(0, 0.004 * height, 3)
                branches.append(([Vector(start), Vector(bow), Vector(end)], [finest * 0.8, finest * 0.6, finest * 0.3]))
                twigs += [bow, end]
                headings += [heading, heading]
        return branches, np.array(twigs), np.array(headings)

    @staticmethod
    def _conifer(rng, height, spread, bare, thick):
        """A straight trunk with rings of drooping branches, each of them with twigs to both sides."""
        lean = rng.uniform(-0.012, 0.012, 2)
        trunk = lambda z: Vector((lean[0] * z + math.sin(z * 0.6) * 0.03, lean[1] * z, z))
        branches = [([trunk(z) for z in np.linspace(0, height, 16)], [height * thick * (1 - i / 15.4) ** 0.9 for i in range(16)])]
        twigs, ways = [], []
        z = height * max(bare, 0.03)
        while z < height * 0.985:
            left = (height - z) / height
            reach = height * 0.36 * spread * (left ** 0.85) * (1 - 0.35 * max(0.0, left - 0.8) / 0.2) + 0.12
            around = rng.uniform(0, math.tau)
            ring = rng.integers(5, 8)
            for index in range(ring):
                turn = around + math.tau * index / ring + rng.uniform(-0.3, 0.3)
                out = np.array([math.cos(turn), math.sin(turn), 0.0])
                aside = np.array([-out[1], out[0], 0.0])
                long = reach * rng.uniform(0.62, 1.12)
                start = np.array(trunk(z + rng.uniform(-0.012, 0.012) * height))
                rise, droop = 0.55 - left * 0.75, 0.32 + left * 0.18
                along = lambda t: start + out * long * t + np.array([0, 0, long * (rise * t - droop * t * t + 0.16 * t ** 4)])
                branches.append(([Vector(along(t)) for t in (0, 0.3, 0.6, 0.85, 1)], [0.011 * long + 0.004, 0.009 * long + 0.003, 0.006 * long + 0.002, 0.004, 0.002]))
                for t in np.arange(0.14, 1.0, min(0.3, 0.013 * height / long)):
                    at = along(t)
                    twig = long * 0.42 * (1.05 - t) ** 0.7 * rng.uniform(0.7, 1.15)
                    for hand in (-1, 1):
                        way = out * 0.75 + aside * hand * 0.8 + np.array([0, 0, rng.uniform(-0.38, 0.02)])
                        way /= np.linalg.norm(way)
                        pieces = max(2, int(twig / 0.11))
                        twigs += [at + way * twig * (piece + 0.5) / pieces - np.array([0, 0, 0.12 * twig * ((piece + 0.5) / pieces) ** 2]) for piece in range(pieces)]
                        ways += [way] * pieces
                twigs.append(along(1.0))
                ways.append(out)
            z += height * (0.016 + 0.017 * left)
        for t in np.linspace(0.965, 1.005, 9):
            twigs.append(np.array(trunk(height * t)))
            ways.append(np.array((0.0, 0.0, 1.0)))
        return branches, np.array(twigs), np.array(ways)

    def _needles(self):
        """Laden with snow in winter, on whatever faces up."""
        if not self.air.snowy:
            return self.surface("needles", "#26402a", "#40592f", rough=0.6, grime=0.0, bump=0.1, see_through=0.25, sheltered=True)
        return self.surface("snowy needles", "#8fa09c", "#22362a", rough=0.7, grime=0.0, bump=0.1, see_through=0.15, sheltered=True, size=0.35)

    def snow(self):
        """Snow that lies thick enough to have a shape of its own."""
        return self.surface("snow", SNOW, (0.74, 0.8, 0.92), rough=0.6, grime=0.0, bump=0.25, sheltered=True, size=0.5)

    def _laden(self, branches):
        """A line of snow along the top of every branch that is not too steep."""
        lines = []
        for points, radii in branches:
            line = []
            for index in range(len(points) - 1):
                way = points[index + 1] - points[index]
                if abs(way.z) < 0.75 * way.length and radii[index] > 0.006:
                    line.append((points[index] + Vector((0, 0, radii[index] * 0.75)), radii[index] * 0.85 + 0.006))
                else:
                    lines.append(line)
                    line = []
            lines.append(line)
        return self._wood([tuple(zip(*line)) for line in lines if len(line) > 1], self.snow(), flat=0.7)

    def _wood(self, branches, surface, flat=1.0):
        vertices, faces = [], []
        first = 0
        for points, radii in branches:
            sides = 14 if radii[0] > 0.12 else 8 if radii[0] > 0.03 else 5 if radii[0] > 0.012 else 3
            line = np.array([tuple(point) for point in points])
            way = np.empty_like(line)
            way[1:-1], way[0], way[-1] = line[2:] - line[:-2], line[1] - line[0], line[-1] - line[-2]
            way /= np.maximum(np.linalg.norm(way, axis=1, keepdims=True), 1e-9)
            steady = np.array((1.0, 0.0, 0.0) if abs(way[0][0]) < 0.8 else (0.0, 1.0, 0.0))
            side = np.cross(way, steady)
            side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-9)
            other = np.cross(way, side)
            turn = np.arange(sides) * math.tau / sides
            ring = side[:, None] * np.cos(turn)[None, :, None] + other[:, None] * np.sin(turn)[None, :, None]
            vertices.append((line[:, None] + ring * np.array(radii)[:, None, None] * (1, 1, flat)).reshape(-1, 3))
            r, s = np.mgrid[0:len(line) - 1, 0:sides]
            faces.append((first + np.stack([r * sides + s, r * sides + (s + 1) % sides, (r + 1) * sides + (s + 1) % sides, (r + 1) * sides + s], axis=-1)).reshape(-1, 4))
            first += len(line) * sides
        return self.shape("wood", np.concatenate(vertices), np.concatenate(faces), surface, smooth=True)

    def _trunk(self, rng, points, radii, roots, surface):
        line, radii = np.array([tuple(point) for point in points]), np.array(radii)
        along = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
        base = radii[min(3, len(radii) - 1)]
        rows, sides = 150, 120
        at = along[-1] * np.linspace(0, 1, rows) ** 1.7
        line = np.column_stack([np.interp(at, along, line[:, axis]) for axis in range(3)])
        radii = np.minimum(np.interp(at, along, radii), base * 1.12)
        around = np.arange(sides) * math.tau / sides
        count = int(rng.integers(6, 9))
        legs = np.sort((np.arange(count) + rng.uniform(-0.3, 0.3, count)) * math.tau / count)
        lobes = sum(np.exp(-((((around - leg + math.pi) % math.tau) - math.pi) / 0.27) ** 2) * weight for leg, weight in zip(legs, rng.uniform(0.7, 1.3, count)))
        shift = rng.uniform(0, 50)
        furrow = np.array([[1 - abs(perlin.noise((math.cos(a) * 5.5 + shift, math.sin(a) * 5.5, z / base * 0.42 + perlin.noise((a, z / base, shift)) * 0.3))) * 2.6 for a in around] for z in line[:, 2]])
        bulge = np.array([[perlin.noise((math.cos(a) * 1.3, math.sin(a) * 1.3 + shift, z / base * 0.35)) for a in around] for z in line[:, 2]])
        flare = np.exp(-line[:, 2] / (base * 1.15))[:, None] * (0.22 + 1.25 * lobes[None]) * roots + 0.12 * np.exp(-line[:, 2] / (base * 5))[:, None] * lobes[None]
        reach = radii[:, None] * (1 + flare + bulge * 0.2 - np.clip(furrow, 0, 1) ** 2 * 0.085)
        rough = np.array([[perlin.fractal((math.cos(a) * far * 3.2 + shift, math.sin(a) * far * 3.2, z * 3.2), 0.8, 2.0, 4) for a, far in zip(around, row)] for z, row in zip(line[:, 2], reach)])
        reach = reach + rough * 0.05 * np.minimum(1, base / 0.4)
        ring = np.stack([np.cos(around), np.sin(around), 0 * around], axis=-1)
        vertices = (line[:, None] + ring[None] * reach[..., None]).reshape(-1, 3)
        r, c = np.mgrid[0:rows - 1, 0:sides]
        faces = np.stack([r * sides + c, r * sides + (c + 1) % sides, (r + 1) * sides + (c + 1) % sides, (r + 1) * sides + c], axis=-1).reshape(-1, 4)
        spread = []
        for leg, weight in zip(legs, rng.uniform(0.7, 1.3, count)):
            for fork in range(2):
                turn, spot = leg + (fork - 0.5) * rng.uniform(0.1, 0.5), np.array([math.cos(leg), math.sin(leg), 0]) * base * 1.0 + (0, 0, base * 0.42)
                long, points, widths = base * rng.uniform(3.2, 6.0) * weight * roots, [], []
                for step in range(12):
                    t = step / 11
                    points.append(Vector(spot))
                    widths.append(base * 0.24 * weight * (1 - t) ** 0.8 + 0.008)
                    turn += rng.normal(0, 0.22)
                    spot = spot + np.array([math.cos(turn), math.sin(turn), 0]) * long / 11
                    spot[2] = base * 0.42 * math.exp(-t * 5) - 0.05 - 0.1 * t + rng.normal(0, 0.02)
                spread.append((points, widths))
        made = self._wood(spread, surface)
        body = self.shape("trunk", vertices, faces, surface, smooth=True)
        bpy.context.view_layer.update()
        with bpy.context.temp_override(active_object=body, selected_editable_objects=[body, made]):
            bpy.ops.object.join()
        return body

    def _sprays(self, rng, twigs, ways, surface, density, leaf):
        """Needles around every twig, longer and broader than real ones, so that fewer are enough."""
        each = max(3, int(15 * density))
        middles, ways = np.repeat(twigs, each, axis=0), np.repeat(ways, each, axis=0)
        count = len(middles)
        middles = middles + ways * rng.uniform(-0.07, 0.07, (count, 1))
        long = ways * 0.7 + rng.normal(0, 0.5, (count, 3)) * (1, 1, 0.75)
        return self._blades(rng, middles, long, surface, leaf * 1.5 * rng.uniform(0.7, 1.25, (count, 1)), 0.075)

    def _foliage(self, rng, twigs, ways, surface, density, leaf, height):
        each = max(1, int(17 * density))
        middles, ways = np.repeat(twigs, each, axis=0), np.repeat(ways, each, axis=0)
        count = len(middles)
        middles = middles + rng.normal(0, 0.0145 * height, (count, 3))
        long = ways * 0.5 + rng.normal(0, 0.55, (count, 3)) + (0, 0, -0.2)
        return self._blades(rng, middles, long, surface, leaf * rng.uniform(0.6, 1.3, (count, 1)), 0.36, up=0.7)

    def _blades(self, rng, middles, long, surface, scale, thin, up=0.0):
        """Leaves or needles that begin in `middles` and point along `long`. With `up` they turn towards the light."""
        long = long / np.maximum(np.linalg.norm(long, axis=1, keepdims=True), 1e-6)
        face = rng.normal(0, 1, long.shape) * (1 - up * 0.6) + (0, 0, up)
        side = np.cross(long, face)
        side /= np.maximum(np.linalg.norm(side, axis=1, keepdims=True), 1e-6)
        corners = np.stack([middles, middles + (long * 0.45 + side * thin) * scale, middles + long * scale, middles + (long * 0.45 - side * thin) * scale], axis=1).reshape(-1, 3)
        return self.shape("foliage", corners, np.arange(len(middles) * 4).reshape(-1, 4), surface)

    def sow(self, model, spots, turns=0.0, sizes=1.0):
        """`model` at thousands of `spots` at once. `turns` are angles around the vertical or (x, y, z) angles, `sizes` one or three numbers each."""
        spots = np.asarray(spots, float).reshape(-1, 3)
        count = len(spots)
        turns, sizes = np.asarray(turns, float), np.asarray(sizes, float)
        if turns.ndim < 2:
            turns = np.column_stack([np.zeros((count, 2)), np.broadcast_to(turns, count)])
        if sizes.ndim < 2:
            sizes = np.repeat(np.broadcast_to(sizes, count)[:, None], 3, axis=1)
        sown = []
        for part in model if isinstance(model, (list, tuple)) else [model]:
            mesh = bpy.data.meshes.new("spots")
            mesh.vertices.add(count)
            mesh.vertices.foreach_set("co", spots.astype(np.float32).ravel())
            for name, values in (("turn", turns), ("size", sizes)):
                mesh.attributes.new(name, "FLOAT_VECTOR", "POINT").data.foreach_set("vector", values.astype(np.float32).ravel())
            one = bpy.data.objects.new("sown", mesh)
            self.scene.collection.objects.link(one)
            one.modifiers.new("sow", "NODES").node_group = self._sowing(part)
            sown.append(one)
        return sown

    @staticmethod
    def _sowing(part):
        group = bpy.data.node_groups.new("sow", "GeometryNodeTree")
        for way in ("INPUT", "OUTPUT"):
            group.interface.new_socket("Geometry", in_out=way, socket_type="NodeSocketGeometry")
        new, link = group.nodes.new, group.links.new
        into, out, what, put = new("NodeGroupInput"), new("NodeGroupOutput"), new("GeometryNodeObjectInfo"), new("GeometryNodeInstanceOnPoints")
        what.inputs["Object"].default_value = part
        what.inputs["As Instance"].default_value = True
        grown = new("GeometryNodeTransform")
        grown.inputs["Scale"].default_value = part.scale
        link(what.outputs["Geometry"], grown.inputs["Geometry"])
        turn, size, angles = new("GeometryNodeInputNamedAttribute"), new("GeometryNodeInputNamedAttribute"), new("FunctionNodeEulerToRotation")
        for node, name in ((turn, "turn"), (size, "size")):
            node.data_type = "FLOAT_VECTOR"
            node.inputs["Name"].default_value = name
        link(into.outputs[0], put.inputs["Points"])
        link(grown.outputs[0], put.inputs["Instance"])
        link(turn.outputs["Attribute"], angles.inputs[0])
        link(angles.outputs[0], put.inputs["Rotation"])
        link(size.outputs["Attribute"], put.inputs["Scale"])
        link(put.outputs[0], out.inputs[0])
        return group

    def scatter(self, count, area, surface, *, height=None, size=0.05, seed=3, keep=None, flat=True):
        """Fallen leaves, petals or litter. `area` is x0, y0, x1, y1, `keep` says where they may lie."""
        rng = np.random.default_rng(seed)
        spots = np.column_stack([rng.uniform(area[0], area[2], count), rng.uniform(area[1], area[3], count)])
        if keep:
            spots = np.array([spot for spot in spots if keep(*spot)])
        height = height or (lambda x, y: 0.0)
        middles = np.array([(x, y, height(x, y) + 0.012 + 0.02 * rng.random()) for x, y in spots])
        turn, tilt = rng.uniform(0, math.tau, len(middles)), rng.normal(0, 0.28 if flat else 1.0, (len(middles), 2))
        long = np.column_stack([np.cos(turn), np.sin(turn), tilt[:, 0]]) * size * rng.uniform(0.6, 1.3, (len(middles), 1))
        side = np.column_stack([-np.sin(turn), np.cos(turn), tilt[:, 1]]) * size * 0.45
        corners = np.stack([middles - long, middles + side, middles + long, middles - side], axis=1).reshape(-1, 3)
        return self.shape("litter", corners, np.arange(len(middles) * 4).reshape(-1, 4), surface)

    def grass(self, count, area, *, height=None, tall=0.22, seed=5, keep=None, surface=None):
        """Blades of grass, dry in autumn and mostly under the snow in winter."""
        colours = {"SPRING": ("#5f8a2c", "#7fa53c"), "SUMMER": ("#3d6420", "#6a7f2e"), "AUTUMN": ("#7d6a2c", "#5b5a26"), "WINTER": ("#7a6a45", "#5b4e33")}[self.air.season]
        surface = surface or self.surface("grass blades", *colours, rough=0.6, grime=0.0, bump=0.0, see_through=0.35, sheltered=True)
        rng = np.random.default_rng(seed)
        count = count // 5 if self.air.snowy else count
        spots = np.column_stack([rng.uniform(area[0], area[2], count), rng.uniform(area[1], area[3], count)])
        if keep:
            spots = np.array([spot for spot in spots if keep(*spot)])
        ground = height or (lambda x, y: 0.0)
        feet = np.array([(x, y, ground(x, y)) for x, y in spots])
        turn = rng.uniform(0, math.tau, len(feet))
        side = np.column_stack([np.cos(turn), np.sin(turn), np.zeros(len(feet))]) * 0.006
        lean = np.column_stack([rng.normal(0, 0.35, (len(feet), 2)), np.ones(len(feet))]) * tall * rng.uniform(0.5, 1.4, (len(feet), 1))
        bend = np.column_stack([rng.normal(0, 0.06, (len(feet), 2)), np.zeros(len(feet))])
        corners = np.stack([feet - side, feet + side, feet + lean * 0.55 + side * 0.7, feet + lean + bend, feet + lean * 0.55 - side * 0.7], axis=1).reshape(-1, 3)
        return self.shape("grass", corners, np.arange(len(feet) * 5).reshape(-1, 5), surface)

    # Lamps

    def lamp(self, at, colour, watts, *, size=0.1, kind="lamp", aim=None, open=1.2, always=False):
        """Light without a body. `kind` tells the page what it is: lamp, fire, neon or window. Daylight drowns it, unless it is `always` on."""
        share = 1.0 if always else self.air.lamps
        if share == 0:
            return None
        data = bpy.data.lights.new(kind, "SPOT" if aim else "POINT")
        data.color, data.energy, data.shadow_soft_size = colour_of(colour), watts * share, size
        one = bpy.data.objects.new(kind, data)
        one.location = at
        if aim:
            data.spot_size, data.spot_blend = open, 0.7
            one.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        self.scene.collection.objects.link(one)
        self.mark(kind, at, size)
        return one

    def panel(self, at, aim, wide, high, colour, watts, *, kind=None, seen=False, always=True):
        """A soft rectangle of light, such as a window or a ceiling light."""
        share = 1.0 if always else self.air.lamps
        if share == 0:
            return None
        data = bpy.data.lights.new("panel", "AREA")
        data.shape, data.size, data.size_y, data.color, data.energy = "RECTANGLE", wide, high, colour_of(colour), watts * share
        one = bpy.data.objects.new("panel", data)
        one.location, one.rotation_euler = at, (Vector(aim) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        one.visible_camera = seen
        self.scene.collection.objects.link(one)
        if kind:
            self.mark(kind, at, max(wide, high) / 2)
        return one

    def flame(self, at, tall, watts, *, colour="#ff8a3c"):
        """A fire that burns by day and night, with tongues that taper off."""
        body = self.light("flame", "#ff7a22", 26)
        core = self.light("flame core", "#ffd27a", 70)
        for index in range(5 if tall > 0.15 else 1):
            lean = Vector((self.chance.uniform(-1, 1), self.chance.uniform(-1, 1), 0)) * tall * (0.22 if index else 0)
            high = tall * (1 if index == 0 else self.chance.uniform(0.45, 0.8))
            wide = high * 0.17
            for surface, share in ((body, 1.0), (core, 0.55)):
                self.turned([(0.001, 0), (wide * 0.8 * share, high * 0.12 * share), (wide * share, high * 0.28 * share), (wide * 0.55 * share, high * 0.62 * share), (0.001, high * share)], Vector(at) + lean, surface, sides=10)
        self.lamp(Vector(at) + Vector((0, 0, tall * 0.6)), colour, watts, size=tall * 0.35, kind="fire", always=True)

    def mark(self, kind, at, size):
        self.marks.append((kind, Vector(at), size))

    # The view

    def camera(self, at, to, lens=28, focus=None, blur=None):
        data = bpy.data.cameras.new("camera")
        data.lens, data.clip_end = lens, 5000
        one = bpy.data.objects.new("camera", data)
        one.location, one.rotation_euler = at, (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        if focus:
            data.dof.use_dof, data.dof.focus_distance, data.dof.aperture_fstop = True, focus, blur or 4.0
        self.scene.collection.objects.link(one)
        self.scene.camera = one
        return one

    def weather(self, *, thick=1.0, size=(500, 500, 90)):
        """The air outside: clear, hazy or full of fog. `thick` makes a place mistier than others."""
        density = {"CLEAR": 0.0012, "RAIN": 0.006, "SNOW": 0.007, "FOG": 0.03}[self.air.weather]
        if self.air.weather == "CLEAR" and self.air.time in ("MORNING", "NIGHT"):
            density *= 2.5
        return self.fog(density * thick, size=size)

    def fog(self, density, *, size=(400, 400, 60), at=(0, 0, -2), colour=(0.9, 0.93, 1.0), forward=0.35):
        """Air that light can be seen in. A room needs about 0.02, a misty street 0.03."""
        made = bpy.data.materials.new("air")
        tree = made.node_tree
        tree.nodes.clear()
        air = tree.nodes.new("ShaderNodeVolumeScatter")
        air.inputs["Color"].default_value, air.inputs["Density"].default_value, air.inputs["Anisotropy"].default_value = (*colour, 1), density, forward
        out = tree.nodes.new("ShaderNodeOutputMaterial")
        tree.links.new(air.outputs[0], out.inputs["Volume"])
        one = self.box(size, at, made, bevel=0, name="air")
        one.display_type = "WIRE"
        return one
