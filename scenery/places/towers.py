"""Skyscrapers whose windows are a formula, and the things that stand on top of them."""
import math
import random

import bpy
from mathutils import Vector

from kit import srgb
from nodes import Value, fresh, plug
from places.modern import OFFICES, SHINE, model, shining, tone_of


def skin(kit, name, wall, glass, *, bay=1.6, storey=3.7, window=(0.8, 0.62), lit=0.4, power=1.3, tones=OFFICES, mirror=0.35):
    """The outside of a tower. Its mesh says how many metres along the wall and above the street it is."""
    if name in kit.surfaces:
        return kit.surfaces[name]
    air = kit.air
    made = kit.surfaces[name] = bpy.data.materials.new(name)
    tree = made.node_tree
    n = fresh(tree)
    geometry = tree.nodes.new("ShaderNodeNewGeometry")
    where = n.new("ShaderNodeNewGeometry", 0)
    up = n.split(geometry.outputs["True Normal"])[2]
    house = Value(tree, n.new("ShaderNodeObjectInfo", 0).socket.node.outputs["Random"])
    u, v, _ = n.split(n.new("ShaderNodeUVMap", 0))
    column, row = (u / bay).floor(), (v / storey).floor()
    pane = ((u / bay).fract() - 0.5).abs().smooth(window[0] / 2 + 0.02, window[0] / 2 - 0.02) * ((v / storey).fract() - 0.5).abs().smooth(window[1] / 2 + 0.02, window[1] / 2 - 0.02)
    pane = pane * up.abs().smooth(0.6, 0.5)
    dice = n.split(n.new("ShaderNodeTexWhiteNoise", 1, Vector=n.join(column, row, house * 83.0)))
    office = n.new("ShaderNodeTexWhiteNoise", 0, Vector=n.join((column / 5.0).floor(), row, house * 31.0))
    share = {"NIGHT": lit, "EVENING": lit * 1.15, "MORNING": lit * 0.5, "DAY": lit * 0.15}[air.time]
    busy = (n.noise(n.join(column * 0.05, row * 0.21, house * 60.0), 1.0, 2).smooth(0.3, 0.7) * 1.3 + 0.25) * share + v.smooth(16.0, 5.0) * share
    on = busy.above(dice[0] * 0.55 + office * 0.45) * pane
    grime = n.noise(where, 0.05, 8, 0.65)
    base = n.mix((grime - 0.4) * 1.2, srgb(wall), tuple(c * 0.45 for c in srgb(wall)))
    base = n.mix(pane, base, n.mix(dice[1] * 0.5, srgb(glass), tuple(c * 0.4 for c in srgb(glass))))
    roughness = n.between(pane, 0.75 if not air.wet else 0.4, dice[2] * 0.1 + 0.06)
    metal = pane * mirror
    if air.snowy:
        cover = up.smooth(0.5, 0.8)
        base, roughness = n.mix(cover, base, (0.8, 0.85, 0.93)), n.between(cover, roughness, 0.7)
    tone = tone_of(n, (house * 7.3).fract() * 0.7 + office * 0.3, [srgb(one) for one in tones])
    strength = on * (dice[1] * 0.8 + 0.35) * power * SHINE[air.time]
    shader = tree.nodes.new("ShaderNodeBsdfPrincipled")
    for socket, value in {"Base Color": base, "Roughness": roughness, "Metallic": metal, "Emission Color": tone, "Emission Strength": strength}.items():
        plug(tree, value, shader.inputs[socket])
    kit._finish(made, shader.outputs[0])
    made.cycles.emission_sampling = "NONE"
    return made


def skins(kit):
    homes = ("#ffc078", "#ffd9a6", "#ffaa5c", "#cfe3ff")
    return [
        skin(kit, "tower glass", "#3d464e", "#5f7f92", bay=1.3, storey=3.5, window=(0.9, 0.78), lit=0.3, mirror=0.75),
        skin(kit, "tower stone", "#8a7f72", "#2e3a44", bay=1.5, storey=3.3, window=(0.5, 0.58), lit=0.32, tones=homes),
        skin(kit, "tower bands", "#74797c", "#33454f", bay=1.6, storey=3.6, window=(0.95, 0.5), lit=0.3, mirror=0.5),
        skin(kit, "tower dark", "#22262b", "#37505c", bay=1.2, storey=3.4, window=(0.8, 0.72), lit=0.26, mirror=0.7),
        skin(kit, "tower homes", "#8d7565", "#29333a", bay=1.7, storey=3.0, window=(0.55, 0.5), lit=0.36, tones=homes),
        skin(kit, "tower pale", "#8f9496", "#3b535f", bay=1.4, storey=3.5, window=(0.66, 0.6), lit=0.28, mirror=0.5),
    ]


def ring(sides, reach, start=0.0, squash=1.0):
    return [(math.cos(start + math.tau * s / sides) * reach, math.sin(start + math.tau * s / sides) * reach * squash) for s in range(sides)]


def cut_corners(wide, deep, cut):
    x, y = wide / 2, deep / 2
    return [(-x + cut, -y), (x - cut, -y), (x, -y + cut), (x, y - cut), (x - cut, y), (-x + cut, y), (-x, y - cut), (-x, -y + cut)]


def block(wide, deep):
    return [(-wide / 2, -deep / 2), (wide / 2, -deep / 2), (wide / 2, deep / 2), (-wide / 2, deep / 2)]


def tower(kit, index, *, high=None):
    """One of twelve towers around the origin."""
    return model(kit, f"tower {index} {high}", lambda p: _tower(kit, p, index, high))


CROWNS = ("cyan", "magenta", None, "amber", None, "red", None, "violet", "white", None, "cyan", None)


def _tower(kit, p, index, high):
    chance = random.Random(index * 13 + 5)
    faces = skins(kit)
    face = faces[index % len(faces)]
    roof = kit.surface("tower roof", "#4d4f52", "#36383b", rough=0.9)
    trim = kit.surface(f"tower trim {index % 3}", ["#5d6366", "#8d857a", "#2b2f33"][index % 3], rough=0.6, metal=0.3, sheltered=True, grime=0.0, bump=0.0)
    high = high or (70, 118, 165, 92, 210, 135, 84, 188, 104, 150, 60, 245)[index]
    wide, deep = chance.uniform(24, 34), chance.uniform(22, 32)
    kind = index % 6
    if kind == 0:
        tiers = [(block(wide, deep), 0, high * 0.62), (block(wide * 0.78, deep * 0.8), high * 0.62, high * 0.86), (block(wide * 0.5, deep * 0.55), high * 0.86, high)]
    elif kind == 1:
        tiers = [(cut_corners(wide, deep, 5), 0, high * 0.9), (cut_corners(wide * 0.7, deep * 0.7, 4), high * 0.9, high)]
    elif kind == 2:
        tiers = [(ring(28, wide * 0.5), 0, high * 0.94), (ring(28, wide * 0.38), high * 0.94, high)]
    elif kind == 3:
        tiers = [(block(wide * 1.15, deep), 0, 18), (block(wide * 0.95, deep * 0.5), 18, high)]
    elif kind == 4:
        tiers = [(cut_corners(wide, wide, 8), 0, high)]
    else:
        tiers = [(block(wide, deep), 0, high * 0.45), (block(wide * 0.86, deep * 0.9), high * 0.45, high * 0.75), (block(wide * 0.7, deep * 0.74), high * 0.75, high)]
    for outline, low, top in tiers:
        smooth = len(outline) > 20
        p.prism(outline, low, top, face, cap=roof, shrink=0.72 if kind == 4 else 1.0, smooth=smooth)
        scale = 0.72 if kind == 4 else 1.0
        _relief(p, outline, low, top, scale, trim, 4.2 if index % 4 < 2 else 7.4)
        p.prism([(x * scale * 1.015, y * scale * 1.015) for x, y in outline], top - 0.6, top + 1.3, roof, smooth=smooth)
    outline, _, top = tiers[-1]
    reach = max(x for x, _ in outline) * (0.72 if kind == 4 else 1.0)
    _on_top(kit, p, chance, reach, top)
    colour = CROWNS[index]
    if colour:
        glow = shining(kit, colour, 5)
        edge = [(x * (0.74 if kind == 4 else 1.03), y * (0.74 if kind == 4 else 1.03)) for x, y in outline]
        for a, b in zip(edge, edge[1:] + edge[:1]):
            p.beam((*a, top + 0.4), (*b, top + 0.4), 0.45, glow, bevel=0)
        if kind in (0, 5):
            x, y = tiers[0][0][0]
            p.beam((x, y - 0.2, 14), (x, y - 0.2, tiers[0][2]), 0.5, glow, bevel=0)
    if kind == 3:
        for x in (-wide * 0.48, wide * 0.48):
            p.box((1.4, deep * 0.55, high + 5), (x, 0, 0), roof, bevel=0.1)


def _relief(p, outline, low, top, scale, trim, every):
    """Ribs along the walls and ledges around them, which throw shadows."""
    turn = outline[1:] + outline[:1]
    if len(outline) > 20:
        for step in range(1, int((top - low) / 14.4)):
            edge = [(x * 1.02, y * 1.02) for x, y in outline]
            p.prism(edge, low + step * 14.4 - 0.3, low + step * 14.4 + 0.3, trim, smooth=True)
        return
    for a, b in zip(outline, turn):
        a, b = Vector((*a, 0)), Vector((*b, 0))
        count = max(1, round((b - a).length / every))
        for index in range(count):
            foot = a.lerp(b, index / count)
            p.beam((foot.x, foot.y, low), (foot.x * scale, foot.y * scale, top), 0.75, trim, bevel=0)
    for step in range(1, int((top - low) / 27) + 1):
        level = low + step * 27
        if level < top - 6:
            share = 1 + (scale - 1) * (level - low) / (top - low)
            p.prism([(x * share * 1.02, y * share * 1.02) for x, y in outline], level - 0.45, level + 0.45, trim)


def _on_top(kit, p, chance, reach, top):
    metal = kit.surface("tower plant", "#7b7f82", "#55585b", rough=0.6, metal=0.4)
    for _ in range(5):
        size = chance.uniform(0.15, 0.4) * reach
        p.box((size, size * chance.uniform(0.6, 1.4), chance.uniform(2, 5)), (chance.uniform(-0.55, 0.55) * reach, chance.uniform(-0.55, 0.55) * reach, top), metal, bevel=0.1)
    x, y, tall = chance.uniform(-0.3, 0.3) * reach, chance.uniform(-0.3, 0.3) * reach, chance.uniform(14, 34)
    p.pole((x, y, top), (x, y, top + tall), 0.45, metal, thin=0.1)
    for share in (0.5, 1.0):
        p.turned([(0.1, 0), (0.6, 0.3), (0.6, 0.9), (0.1, 1.2)], (x, y, top + tall * share), shining(kit, "red", 14), sides=8)
