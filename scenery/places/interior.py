"""A bar high above the city: a counter under neon, booths along the windows, pipes under the ceiling."""
import math

from mathutils import Matrix, Vector
from PIL import Image, ImageDraw

import sky
from kit import colour_of
from nodes import fresh, plug
from places import indoors
from places.indoors import Pieces, frame

LEFT, RIGHT, NEAR, FAR, HIGH = -6.4, 5.0, -2.6, 8.2, 4.0
BAR, GLASS = -2.1, -2.75
GROUND = 78.0
WIDE, MIDDLE = RIGHT - LEFT, (RIGHT + LEFT) / 2
SKY = {"MORNING": 1.6, "DAY": 2.6, "EVENING": 1.7, "NIGHT": 1.0}
MAGENTA, CYAN, AMBER = "#ff2a86", "#22d3e6", "#ffae5c"
HAZE = {"MORNING": (0.5, 0.42, 0.42), "DAY": (0.42, 0.55, 0.7), "EVENING": (0.2, 0.1, 0.17), "NIGHT": (0.012, 0.012, 0.028)}


def build(kit):
    sky.hang(kit, sun={"MORNING": -58, "DAY": -50, "EVENING": -27, "NIGHT": -40}[kit.air.time], glow=(0.05, 0.022, 0.05), clouds=0.5)
    indoors.outside(kit, 4 * SKY[kit.air.time], SKY[kit.air.time])
    _city(kit)
    _shell(kit)
    _ceiling(kit)
    _back_bar(kit)
    _counter(kit)
    _booths(kit)
    _walls(kit)
    indoors.daylight(kit, (LEFT + 0.15, 3.4, 2.1), (3, 3.4, 0.4), 8.4, 2.7, 300, mark=False, night=0.1)
    indoors.daylight(kit, ((LEFT + GLASS) / 2, FAR - 0.15, 2.1), (0, 0, 0.6), GLASS - LEFT - 0.3, 2.7, 150, night=0.1)
    kit.fog({"MORNING": 0.004, "DAY": 0.004}.get(kit.air.time, 0.01), size=(WIDE - 0.2, FAR - NEAR - 0.2, 3.9), at=(MIDDLE, (FAR + NEAR) / 2, 0.02))
    kit.camera((0.95, -2.35, 1.55), (-0.45, 8, 2.0), lens=21)
    return {"key": {"NIGHT": 1.9, "EVENING": 0.95, "MORNING": 1.0, "DAY": 1.1}[kit.air.time], "glow": 0.42}


def _facade(kit, name, tone, lit, warm):
    """Glass and concrete with a light behind some of the windows, fading into the air of the city."""
    made = kit.light(name, tone, 1.0)
    n = fresh(made.node_tree)
    where = n.new("ShaderNodeNewGeometry", 0)
    facing = n.split(n.new("ShaderNodeNewGeometry", "True Normal"))
    x, y, z = n.split(where)
    along = n.between(facing[0].abs().above(0.5), x, y)
    u, v = along / 1.5, z / 3.1
    cell = n.join(u.floor(), v.floor(), facing[0].floor())
    chance = n.new("ShaderNodeTexWhiteNoise", 0, Vector=cell)
    tint = n.new("ShaderNodeTexWhiteNoise", 0, Vector=n.join(v.floor(), u.floor(), 3.0))
    pane = (u.fract() - 0.5).abs().smooth(0.44, 0.38) * (v.fract() - 0.5).abs().smooth(0.38, 0.3)
    floors = n.noise(n.join(0.0, 0.0, v.floor() * 3.7), 1.0, 1).smooth(0.4, 0.6)
    burning = pane * chance.smooth(1.0 - lit * 1.6, 1.0 - lit) * (floors * 0.8 + 0.2) * (1.0 - facing[2].abs())
    colour = n.mix(tint.above(0.7), colour_of(warm), (0.5, 0.8, 1.0))
    distance = n.new("ShaderNodeCameraData", "View Distance")
    fade = distance.smooth(20.0, 950.0, 0.03, 0.92)
    base = n.mix(pane, tuple(channel * 0.6 for channel in colour_of(tone)), (0.02, 0.026, 0.034))
    shader = n.tree.nodes.new("ShaderNodeBsdfPrincipled")
    plug(n.tree, base, shader.inputs["Base Color"])
    plug(n.tree, n.between(pane, 0.7, 0.12), shader.inputs["Roughness"])
    power = {"DAY": 0.0, "MORNING": 0.35, "EVENING": 1.0, "NIGHT": 1.1}[kit.air.time]
    glow = n.mix(1.0, n.mix(burning * power, (0, 0, 0), colour), n.mix(fade, (0, 0, 0), tuple(channel * SKY[kit.air.time] for channel in HAZE[kit.air.time])), "ADD")
    plug(n.tree, glow, shader.inputs["Emission Color"])
    shader.inputs["Emission Strength"].default_value = 1.0
    plug(n.tree, n.between(fade, 0.5, 0.0), shader.inputs["Specular IOR Level"])
    kit._finish(made, shader.outputs[0])
    return made


def _city(kit):
    chance = kit.chance
    faces = [_facade(kit, "tower grey", "#59606a", 0.17, "#ffc88a"), _facade(kit, "tower dark", "#2b3038", 0.12, "#ffdba8"), _facade(kit, "tower tan", "#6d6258", 0.2, "#ffb878")]
    signs = [kit.light(f"sign {colour}", colour, 5.0 * max(kit.air.lamps, 0.25)) for colour in (MAGENTA, CYAN, "#ff7a2a")]
    red = kit.light("beacon", "#ff2a1a", 30)
    for index in range(420):
        far = 130 + 750 * chance.random() ** 1.4
        angle = math.radians(chance.uniform(2, 80))
        x, y = LEFT + 2 - math.sin(angle) * far, 6 + math.cos(angle) * far
        wide, deep = chance.uniform(13, 26) + far * 0.02, chance.uniform(13, 26) + far * 0.02
        tall = GROUND * chance.uniform(0.35, 0.98) + (chance.random() ** 7) * (30 + far * 0.24)
        base = kit.box((wide, deep, tall), (x, y, -GROUND), faces[index % 3], bevel=0)
        base.name = "tower"
        if index % 2:
            kit.box((wide * 0.7, deep * 0.7, tall * 0.16), (x, y, tall - GROUND), faces[(index + 1) % 3], bevel=0)
        if tall > GROUND + 22:
            kit.box((0.5, 0.5, tall * 0.2), (x, y, tall * 1.1 - GROUND), faces[1], bevel=0)
            kit.box((0.9, 0.9, 0.9), (x, y, tall * 1.3 - GROUND), red, bevel=0)
        if chance.random() < 0.3 and far < 420:
            size = chance.uniform(1.6, 3.2)
            kit.box((size, 0.5, chance.uniform(6, 16)), (x + wide * 0.3, y - deep / 2 - 0.5, tall * 0.55 - GROUND), signs[index % 3], bevel=0)
    kit.box((1500, 1500, 1), (-600, 500, -GROUND - 1), kit.surface("streets", "#22252a", rough=0.9, sheltered=True), bevel=0)


def _shell(kit):
    floor = kit.surface("bar floor", "#3a3c40", "#26282b", pattern="tiles", size=2.0, rough=0.2, bump=0.12, grime=0.5, sheltered=True)
    kit.box((WIDE + 0.6, FAR - NEAR + 0.6, 0.3), (MIDDLE, (FAR + NEAR) / 2, -0.3), floor, bevel=0)
    slab = kit.surface("slab", "#5c5d60", "#3c3d40", pattern="panels", size=0.9, rough=0.85, bump=0.4, grime=0.8, sheltered=True)
    kit.box((WIDE + 0.6, FAR - NEAR + 0.6, 0.3), (MIDDLE, (FAR + NEAR) / 2, HIGH), slab, bevel=0)
    kit.box((WIDE + 0.6, 0.3, HIGH), (MIDDLE, NEAR - 0.15, 0), slab, bevel=0)
    steel = kit.surface("mullions", "#1d2024", "#2d3035", rough=0.42, metal=0.8, sheltered=True)
    concrete = kit.surface("raw concrete", "#6c6a68", "#4a4947", pattern="panels", size=0.55, rough=0.8, bump=0.5, grime=0.7, sheltered=True)
    frames = Pieces(2)
    glass = kit.glass("window", (0.86, 0.93, 0.95), 0.01)
    for wall in (frame((LEFT, NEAR, 0), (LEFT, FAR, 0)), frame((LEFT, FAR, 0), (GLASS, FAR, 0))):
        long = FAR - NEAR if wall.translation.y < 0 else GLASS - LEFT
        for low, high in ((0, 0.42), (3.62, HIGH)):
            kit.box((long, 0.35, high - low), (long / 2, 0.17, low), concrete).matrix_world = wall @ Matrix.Translation((long / 2, 0.17, low))
        count = round(long / 1.75)
        for index in range(count + 1):
            frames.add((0.09, 0.16, 3.2), (index * long / count, 0.08, 2.02), wall, chamfer=0.01)
        for z in (0.45, 2.9, 3.6):
            frames.add((long, 0.11, 0.07), (long / 2, 0.08, z), wall, chamfer=0.01)
        frames.add((long, 0.34, 0.04), (long / 2, 0.0, 0.42), wall, chamfer=0.008)
        kit.box((long, 0.012, 3.2), (0, 0, 0), glass, bevel=0).matrix_world = wall @ Matrix.Translation((long / 2, 0.09, 0.42))
    frames.built(kit, steel, "window frames")


def _ceiling(kit):
    zinc = kit.surface("zinc", "#9da2a6", "#7b8085", rough=0.38, metal=0.9, bump=0.25, grime=0.5, sheltered=True)
    girder = kit.surface("girder", "#33373c", "#24272b", rough=0.55, metal=0.5, grime=0.6, wear=0.3, sheltered=True)
    copper = kit.surface("copper", "#a86a45", "#6c4430", rough=0.35, metal=0.9, grime=0.6, sheltered=True)
    red = kit.surface("sprinkler", "#a3271d", "#6d1a14", rough=0.45, grime=0.5, sheltered=True)
    black = kit.surface("rubber", "#141517", "#0d0e10", rough=0.6, sheltered=True)
    long, middle = FAR - NEAR, (FAR + NEAR) / 2
    beams = Pieces(3)
    for y in (-0.4, 2.0, 4.4, 6.8):
        beams.add((WIDE, 0.24, 0.03), (MIDDLE, y, HIGH - 0.37), chamfer=0.004)
        beams.add((WIDE, 0.03, 0.34), (MIDDLE, y, HIGH - 0.2), chamfer=0.004)
        beams.add((WIDE, 0.24, 0.03), (MIDDLE, y, HIGH - 0.02), chamfer=0.004)
        for x in (-3.9, -1.4, 1.1, 3.6):
            beams.add((0.012, 0.22, 0.32), (x, y, HIGH - 0.2), chamfer=0.002)
    beams.built(kit, girder, "girders")

    def duct(x, z, radius, start=NEAR, end=FAR):
        steps = int((end - start) / 1.15)
        profile = [(radius, 0)]
        for index in range(1, steps + 1):
            at = index * (end - start) / steps
            profile += [(radius, at - 0.03), (radius + 0.022, at - 0.028), (radius + 0.022, at), (radius, at + 0.002)]
        one = kit.turned(profile, (x, start, z), zinc, sides=48, turn=(-math.pi / 2, 0, 0), name="duct")
        for y in (0.8, 3.2, 5.6):
            kit.tube([(x + math.cos(a) * (radius + 0.012), y, z + math.sin(a) * (radius + 0.012)) for a in (i / 24 * math.tau for i in range(25))], 0.012, girder)
            for side in (-1, 1):
                kit.tube([(x + side * (radius + 0.012), y, z), (x + side * (radius + 0.012), y, HIGH)], 0.008, girder)
        return one

    duct(-2.55, 3.22, 0.31)
    duct(3.55, 3.36, 0.2)
    for y in (1.6, 4.4, 7.0):
        grille = Pieces(4)
        grille.add((0.5, 0.36, 0.1), (-2.55, y, 2.93), chamfer=0.01)
        for index in range(8):
            grille.add((0.46, 0.008, 0.05), (-2.55, y - 0.14 + index * 0.04, 2.87), chamfer=0.001)
        grille.built(kit, girder, "grille")
    for x, z, radius, surface in ((2.55, 3.5, 0.045, copper), (2.67, 3.5, 0.03, copper), (2.76, 3.5, 0.02, black), (0.35, 3.56, 0.035, red), (-3.6, 3.55, 0.05, girder), (-3.75, 3.55, 0.03, copper)):
        kit.tube([(x, NEAR, z), (x, FAR, z)], radius, surface, sides=16)
        for y in (-1.2, 0.8, 2.8, 4.8, 6.8):
            kit.turned([(radius + 0.012, 0), (radius + 0.012, 0.05)], (x, y, z), girder, turn=(-math.pi / 2, 0, 0), sides=20)
            kit.tube([(x, y + 0.025, z), (x, y + 0.025, HIGH)], 0.006, girder)
    for y in (0.6, 3.1, 5.6):
        kit.tube([(0.35, y, 3.56), (0.35, y, 3.38)], 0.012, red)
        kit.turned([(0.035, 0), (0.035, 0.006), (0.01, 0.01), (0.012, 0.05)], (0.35, y, 3.33), zinc, sides=16)
    tray = Pieces(6)
    for side in (-0.16, 0.16):
        tray.add((0.012, long, 0.07), (1.65 + side, middle, 3.42), chamfer=0.002)
    for index in range(int(long / 0.3)):
        tray.add((0.32, 0.03, 0.012), (1.65, NEAR + index * 0.3, 3.39), chamfer=0.002)
    tray.built(kit, zinc, "tray")
    for index in range(9):
        x = 1.53 + index * 0.03
        kit.tube([(x + 0.012 * math.sin(t * 1.3 + index), NEAR + t * long / 24, 3.41 + 0.012 * (index % 3) + 0.01 * math.sin(t + index * 2)) for t in range(25)], 0.011, black if index % 3 else red, sides=6)
    for start, end in (((1.65, 6.2, 3.41), (1.1, FAR - 0.1, 3.0)), ((-3.6, 5.1, 3.5), (-2.55, 5.4, 3.5)), ((1.5, 2.0, 3.41), (2.55, 3.2, 3.5))):
        kit.cable(start, end, 0.18, 0.012, black)
    strip = kit.light("led line", "#ff4a9a", 5.0)
    kit.box((0.03, long, 0.02), (-1.55, middle, HIGH - 0.4), strip, bevel=0)
    kit.panel((-1.55, middle, HIGH - 0.44), (-1.55, middle, 0), 0.1, long, MAGENTA, 16)
    kit.panel((0.6, 4.5, 2.7), (0.6, 4.5, 5), 3.0, 8.0, "#b9c4ff", 60)


def _back_bar(kit):
    wood = kit.surface("walnut", "#4a2f20", "#25160e", pattern="wood", rough=0.32, bump=0.25, sheltered=True)
    black = kit.surface("black steel", "#17191c", "#24272b", rough=0.35, metal=0.8, sheltered=True)
    wall = kit.surface("back wall", "#23272e", "#15181d", pattern="tiles", size=0.25, rough=0.22, bump=0.6, sheltered=True)
    kit.box((RIGHT - GLASS, 0.4, HIGH), ((RIGHT + GLASS) / 2, FAR + 0.2, 0), wall, bevel=0)
    x0, x1, y = BAR, 3.7, FAR - 0.02
    middle, wide = (x0 + x1) / 2, x1 - x0
    kit.box((wide + 0.1, 0.55, 0.95), (middle, y - 0.27, 0), wood)
    kit.box((wide + 0.16, 0.6, 0.04), (middle, y - 0.28, 0.95), kit.surface("counter stone", "#1f2226", "#34383d", rough=0.12, bump=0.1, sheltered=True))
    bays = [(x0, x0 + 1.75, CYAN, 1.7), (x0 + 1.75, x1 - 1.75, AMBER, 1.9), (x1 - 1.75, x1, CYAN, 1.7)]
    shelves, posts = Pieces(7), Pieces(8)
    for edge in (x0, x0 + 1.75, x1 - 1.75, x1):
        posts.add((0.07, 0.4, 2.02), (edge, y - 0.2, 2.0), chamfer=0.006)
    posts.add((wide + 0.07, 0.42, 0.08), (middle, y - 0.2, 3.02), chamfer=0.008)
    posts.built(kit, black, "posts")
    colours = ["#d98a2b", "#2f9e5b", "#b8322a", "#e8e2cf", "#3f7fd0", "#8a4bc0", "#c9a13a", "#5ec7c0"]
    labels = ["#d8d2c0", "#1c1f26", "#a83a2c", "#c9b25a"]
    for start, end, colour, power in bays:
        glow = _shelf_glow(kit, colour, power)
        kit.box((end - start - 0.06, 0.02, 1.98), ((start + end) / 2, y - 0.02, 1.0), glow, bevel=0)
        for level in (1.42, 1.83, 2.24, 2.65):
            shelves.add((end - start - 0.07, 0.3, 0.018), ((start + end) / 2, y - 0.2, level), chamfer=0.003)
        for level in (0.99, 1.43, 1.84, 2.25, 2.66):
            for row in (0.12, 0.23):
                x = start + 0.09
                while x < end - 0.08:
                    if kit.chance.random() < 0.9:
                        form = kit.chance.choice(["round", "round", "squat", "tall", "bell"])
                        scale = 0.92 if level > 2.6 else 0.98
                        kit.again(indoors.bottle(kit, form, kit.chance.choice(colours), kit.chance.choice(labels)), (x, y - row + kit.chance.uniform(-0.015, 0.015), level + 0.005), kit.chance.uniform(0, 6), scale)
                    x += kit.chance.uniform(0.085, 0.13)
        kit.panel(((start + end) / 2, y - 0.5, 2.1), ((start + end) / 2, 4, 0.9), end - start, 1.6, colour, 26)
    shelves.built(kit, kit.surface("shelf", "#6d7a80", "#4c565b", rough=0.1, sheltered=True), "shelves")
    sign = frame((x0 + 0.62, y, 0), (x1, y, 0)) @ Matrix.Translation((0, 0, 3.17))
    kit.box((wide - 0.3, 0.08, 0.74), (middle, y - 0.0, 3.1), black)
    long = indoors.neon(kit, "NOKTUVA", sign, 0.6, MAGENTA, power=12, thick=0.017, off=0.12)
    kit.panel((middle, y - 0.35, 3.4), (middle, 5, 2.0), long, 0.4, MAGENTA, 34)
    x = 4.4
    door = Pieces(9)
    door.add((0.9, 0.08, 2.3), (x, y - 0.02, 1.15), chamfer=0.012)
    for z in (0.5, 1.7):
        door.add((0.66, 0.03, 0.9 if z > 1 else 0.7), (x, y - 0.075, z), chamfer=0.012)
    for side in (-0.51, 0.51):
        door.add((0.12, 0.16, 2.45), (x + side, y - 0.05, 1.22), chamfer=0.01)
    door.add((1.14, 0.16, 0.12), (x, y - 0.05, 2.47), chamfer=0.01)
    door.built(kit, black, "door")
    kit.box((0.5, 0.05, 0.16), (x, y - 0.12, 2.6), kit.light("exit", "#38ffb0", 3.0))


def _shelf_glow(kit, colour, power):
    made = kit.light(f"shelf glow {colour}", colour, power)
    n = fresh(made.node_tree)
    x, y, z = n.split(n.new("ShaderNodeNewGeometry", 0))
    level = ((z - 1.0) / 0.41).fract()
    shine = n.tree.nodes.new("ShaderNodeEmission")
    plug(n.tree, colour_of(colour), shine.inputs[0])
    plug(n.tree, (level.smooth(0.0, 1.0, 1.5, 0.22)) * power * (n.noise(n.join(x, y, z), 1.5) * 0.6 + 0.7), shine.inputs[1])
    kit._finish(made, shine.outputs[0])
    return made


def _counter(kit):
    x0, x1, y = BAR - 0.2, 3.7, 5.75
    middle, wide = (x0 + x1) / 2, x1 - x0
    wood = kit.surface("walnut", "#4a2f20", "#25160e", pattern="wood", rough=0.32, bump=0.25, sheltered=True)
    brass = kit.surface("brass", "#b8894a", "#7d5a2c", rough=0.25, metal=1.0, sheltered=True)
    stone = kit.surface("counter stone", "#1f2226", "#34383d", rough=0.12, bump=0.1, sheltered=True)
    slats = Pieces(11)
    slats.add((wide, 0.5, 1.02), (middle, y + 0.08, 0.53), chamfer=0.01)
    for index in range(int(wide / 0.085)):
        slats.add((0.055, 0.04, 0.82), (x0 + 0.05 + index * 0.085, y - 0.19, 0.6), chamfer=0.01)
    slats.built(kit, wood, "counter")
    kit.box((wide + 0.24, 0.78, 0.07), (middle, y, 1.06), stone, bevel=0.018)
    kit.box((wide, 0.03, 0.02), (middle, y - 0.27, 1.035), kit.light("counter light", AMBER, 14), bevel=0)
    kit.panel((middle, y - 0.33, 1.0), (middle, y - 0.35, 0), wide, 0.06, AMBER, 26)
    kit.tube([(x0, y - 0.42, 0.22), (x1, y - 0.42, 0.22)], 0.022, brass, sides=16)
    for index in range(6):
        x = x0 + 0.2 + index * (wide - 0.4) / 5
        kit.tube([(x, y - 0.42, 0.22), (x, y - 0.18, 0.22)], 0.014, brass)

    def stool():
        leather = _leather(kit)
        return [kit.turned([(0.21, 0), (0.215, 0.006), (0.2, 0.018), (0.04, 0.035), (0.028, 0.06), (0.028, 0.7), (0.05, 0.72), (0.12, 0.735), (0.12, 0.745)], (0, 0, 0), brass, sides=40),
                kit.turned([(0.17, 0.745), (0.195, 0.755), (0.205, 0.79), (0.198, 0.825), (0.17, 0.842), (0.09, 0.836), (0.002, 0.832)], (0, 0, 0), leather, sides=40),
                indoors.hoop(kit, [(0.2, 0.75), (0.207, 0.752), (0.207, 0.768), (0.2, 0.77)], (0, 0, 0), brass, sides=40),
                kit.tube([(math.cos(a) * 0.16, math.sin(a) * 0.16, 0.3) for a in (i / 24 * math.tau for i in range(25))], 0.01, brass, sides=8)]

    for index in range(7):
        kit.again(kit.model("stool", stool), (x0 + 0.5 + index * 0.85 + kit.chance.uniform(-0.05, 0.05), y - 0.78 + kit.chance.uniform(-0.05, 0.05), 0), index * 2.1)
    for index, x in enumerate((-2.0, -1.72, -0.6, -0.42, 0.5, 1.5, 1.66, 2.7)):
        kit.again(indoors.goblet(kit, *(("tumbler", "#c8742a"), ("stem", "#e0355f"), ("tumbler", "#35c9a0"))[index % 3]), (x, y - 0.12 + 0.08 * (index % 2), 1.13), index)
    for x, form, colour in ((-1.2, "round", "#2f9e5b"), (0.75, "tall", "#d98a2b"), (3.1, "squat", "#3f7fd0")):
        kit.again(indoors.bottle(kit, form, colour), (x, y + 0.08, 1.13))
    taps = [kit.turned([(0.05, 0), (0.05, 0.01), (0.028, 0.03), (0.028, 0.32), (0.05, 0.34), (0.05, 0.4), (0.02, 0.42)], (1.08, y + 0.1, 1.13), brass)]
    for index in range(3):
        x = 0.96 + index * 0.12
        taps.append(kit.tube([(x, y + 0.1, 1.49), (x, y, 1.49), (x, y - 0.03, 1.44)], 0.01, brass))
        kit.turned([(0.008, 0), (0.014, 0.05), (0.018, 0.13), (0.008, 0.15)], (x, y + 0.03, 1.5), kit.surface(f"tap {index}", ("#b3202e", "#e0b13c", "#1f6f8f")[index], rough=0.3, sheltered=True))
    for x in (-1.75, -0.35, 1.05, 2.45):
        _pendant(kit, (x, y - 0.05, 2.35), 9)


def _pendant(kit, at, watts, wide=0.2):
    metal = kit.surface("lamp shade", "#1a1c1f", "#2a2c30", rough=0.3, metal=0.7, sheltered=True)

    def make():
        shade = indoors.hoop(kit, [(wide, 0), (wide * 1.02, 0.004), (wide * 0.94, 0.07), (wide * 0.55, 0.17), (0.05, 0.215), (0.035, 0.29), (0.03, 0.29), (0.045, 0.21), (wide * 0.53, 0.165), (wide * 0.92, 0.07), (wide * 0.98, 0.002)], (0, 0, 0), metal, sides=40)
        bulb = kit.turned([(0.002, -0.05), (0.03, -0.04), (0.046, -0.01), (0.038, 0.03), (0.018, 0.08), (0.018, 0.16)], (0, 0, 0), kit.light("bulb", "#ffc27a", 26), sides=20)
        return [shade, bulb]

    kit.again(kit.model(f"pendant {wide}", make), at)
    kit.tube([Vector(at) + Vector((0, 0, 0.28)), (at[0], at[1], HIGH)], 0.006, kit.surface("rubber", "#141517"))
    kit.lamp(Vector(at) + Vector((0, 0, -0.06)), "#ffb066", watts, size=0.05, always=True)


def _leather(kit):
    return kit.surface("oxblood", "#7a2420", "#3f1210", rough=0.36, bump=0.3, grime=0.5, wear=0.0, sheltered=True)


def _booths(kit):
    leather = _leather(kit)
    teal = kit.surface("teal leather", "#1f5a5c", "#103436", rough=0.38, bump=0.3, grime=0.5, sheltered=True)
    shell = kit.surface("booth shell", "#2a2d31", "#1b1d20", rough=0.4, metal=0.2, sheltered=True)
    top = kit.surface("table top", "#2f2b28", "#1d1a18", rough=0.16, bump=0.12, grime=0.3, sheltered=True)

    def bench(surface, name):
        """Two seats back to back, 1.5 m along x."""
        def make():
            made = [kit.box((1.5, 0.12, 1.1), (0, 0, 0), shell, bevel=0.02), kit.box((1.5, 1.12, 0.26), (0, 0, 0.04), shell, bevel=0.02)]
            for side in (-1, 1):
                for index in range(6):
                    x = -0.62 + index * 0.248
                    made.append(indoors.pillow(kit, (0.255, 0.17, 0.62), (x, side * 0.13, 0.8), surface, power=0.55))
                for index in range(3):
                    made.append(indoors.pillow(kit, (0.5, 0.56, 0.2), (-0.5 + index * 0.5, side * 0.3, 0.38), surface, power=0.35))
                made.append(kit.tube([(-0.74, side * 0.13, 1.12), (0.74, side * 0.13, 1.12)], 0.045, surface, sides=16))
            return made
        return kit.model(name, make)

    def table():
        steel = kit.surface("black steel", "#17191c", "#24272b", rough=0.35, metal=0.8, sheltered=True)
        brass = kit.surface("brass", "#b8894a", "#7d5a2c", rough=0.25, metal=1.0, sheltered=True)
        return [kit.box((1.3, 0.72, 0.045), (0, 0, 0.72), top, bevel=0.012), kit.box((1.312, 0.732, 0.018), (0, 0, 0.733), brass, bevel=0.004),
                kit.turned([(0.26, 0), (0.26, 0.01), (0.05, 0.03), (0.035, 0.06), (0.035, 0.68), (0.12, 0.72)], (0, 0, 0), steel)]

    sets = [("tumbler", "#c8742a"), ("stem", "#e0355f"), ("tumbler", "#35c9a0"), ("stem", "#e8b13c")]
    for side, x, surface, name in ((-1, LEFT + 0.95, teal, "teal bench"), (1, RIGHT - 0.85, leather, "red bench")):
        for y in ((-0.05, 2.15, 4.35) if side > 0 else (0.55, 2.75, 4.95)):
            kit.again(bench(surface, name), (x, y, 0))
            if y < 4.3:
                kit.again(kit.model("booth table", table), (x, y + 1.1, 0))
                for index in range(4):
                    form = sets[(index + int(y * 3)) % 4]
                    kit.again(indoors.goblet(kit, *form), (x - 0.45 + index * 0.27, y + 1.1 + (0.18 if index % 2 else -0.15), 0.766), index)
                kit.again(indoors.bottle(kit, "round" if side > 0 else "tall", "#d98a2b" if side > 0 else "#2f9e5b"), (x + 0.1, y + 1.15, 0.766))
                _pendant(kit, (x, y + 1.1, 1.95), 11, 0.16)
        kit.again(bench(surface, name), (x, -2.05, 0))


def _poster(size, ground, ink, accent, title, small, seed):
    from random import Random
    chance = Random(seed)
    wide, high = size
    page = Image.new("RGB", size, ground)
    draw = ImageDraw.Draw(page)
    if seed % 3 == 0:
        for index in range(14):
            r = wide * 0.42 - index * wide * 0.03
            draw.ellipse((wide / 2 - r, high * 0.42 - r, wide / 2 + r, high * 0.42 + r), outline=accent if index % 2 else ink, width=6)
        draw.rectangle((0, high * 0.44, wide, high * 0.5), fill=ground)
    elif seed % 3 == 1:
        for index in range(26):
            y = high * 0.18 + index * high * 0.019
            shift = math.sin(index * 0.5) * wide * 0.2
            draw.rectangle((wide * 0.25 + shift, y, wide * 0.75 + shift * 0.4, y + high * 0.011), fill=accent if chance.random() < 0.6 else ink)
    else:
        for index in range(9):
            x = wide * 0.1 + index * wide * 0.09
            tall = high * chance.uniform(0.15, 0.5)
            draw.rectangle((x, high * 0.7 - tall, x + wide * 0.075, high * 0.7), fill=accent if index % 3 == 1 else ink)
        draw.ellipse((wide * 0.55, high * 0.1, wide * 0.85, high * 0.1 + wide * 0.3), fill=accent)
    draw.text((wide * 0.07, high * 0.76), title, fill=ink, font=indoors.font(int(wide * 0.17)))
    for index, line in enumerate(small):
        draw.text((wide * 0.08, high * (0.88 + index * 0.04)), line, fill=accent, font=indoors.font(int(wide * 0.055)))
    draw.rectangle((6, 6, wide - 6, high - 6), outline=ink, width=4)
    return page


def _walls(kit):
    brick = kit.surface("bar brick", "#6a4034", "#3c2622", pattern="brick", size=1.0, rough=0.85, bump=0.9, grime=0.8, sheltered=True)
    kit.box((0.3, FAR - NEAR, HIGH), (RIGHT + 0.15, (FAR + NEAR) / 2, 0), brick, bevel=0)
    wall = frame((RIGHT, FAR, 0), (RIGHT, NEAR, 0))
    turn = (math.pi / 2, 0, -math.pi / 2)
    posters = [("OSMIREN", ["LIVE  /  LEVEL 41"], "#12161f", "#e9e2d0", "#ff3f7f"), ("VELKRAD", ["TOUR  2091"], "#d9cdb4", "#1b1d24", "#d8492c"), ("KYRUNE", ["SYNTH  +  NOISE"], "#0f2b30", "#f0ead8", "#f2b134"),
               ("TAZORIN", ["NO SLEEP TONIGHT"], "#201026", "#f2dfe8", "#37d0d8"), ("ULMEXA", ["DRINK COLD"], "#c33a2a", "#f7e9cf", "#1c1c22")]
    for index, (y, z, wide) in enumerate(((0.75, 2.05, 0.85), (1.75, 2.2, 0.7), (3.05, 2.1, 0.85), (3.95, 1.95, 0.62), (6.9, 1.9, 0.75))):
        title, small, ground, ink, accent = posters[index]
        surface = indoors.picture(kit, f"poster {title}", _poster((600, 840), ground, ink, accent, title, small, index + 3), rough=0.45)
        indoors.sheet(kit, (RIGHT - 0.012, y, z), wide, wide * 1.4, surface, turn=turn)
    zig = wall @ Matrix.Translation((FAR - 7.2, 0, 2.35))
    long = indoors.neon(kit, "SAKUDO", zig, 0.42, CYAN, power=11, thick=0.014, off=0.07)
    kit.panel(wall @ Vector((FAR - 7.2 + long / 2, -0.3, 2.55)), (0, 5.4, 1.2), long, 0.5, CYAN, 24)
    for y in (2.6, 5.2):
        kit.panel((3.7, y, 3.55), (RIGHT, y, 1.7), 0.3, 0.8, "#ffc89a", 9)
    conduit = kit.surface("conduit", "#7d8286", "#565b60", rough=0.4, metal=0.8, sheltered=True)
    for y, bend in ((2.42, 0.6), (4.8, 1.1), (6.95, 1.4)):
        kit.tube([(RIGHT - 0.03, y, HIGH), (RIGHT - 0.03, y, bend), (RIGHT - 0.03, y + 0.05, bend - 0.05)], 0.018, conduit)
        kit.box((0.06, 0.14, 0.2), (RIGHT - 0.03, y + 0.02, bend - 0.2), conduit)
