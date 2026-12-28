"""The sky above a place, as a formula: sun or moon, clouds, stars, and the light all of it throws."""
import math

import bpy

from nodes import Value, fresh, plug

SUN_HEIGHT = {"MORNING": 11, "DAY": 46, "EVENING": 4}


def hang(kit, *, sun=150, glow=(0.0, 0.0, 0.0), clouds=0.45):
    """`sun` is where it stands, in degrees to the right of where the camera looks. `glow` is what a city throws at the clouds by night."""
    air = kit.air
    world = bpy.data.worlds.new("sky")
    kit.scene.world = world
    n = fresh(world.node_tree)
    way = n.new("ShaderNodeTexCoord", 0)
    way = Value(n.tree, way.socket.node.outputs["Generated"])
    x, y, z = n.split(way)
    high = z.max(0.0)
    deck = n.join(x / (high + 0.12), y / (high + 0.12), 0.0)
    billows = n.noise(deck, 0.75, 12, 0.58, 0.5)
    if air.time == "NIGHT":
        colour = _night(kit, n, way, high, billows, glow, clouds, sun)
    elif air.overcast:
        colour = _overcast(kit, n, high, billows, air)
    else:
        colour = _sunny(kit, n, way, high, billows, clouds, sun, air)
    back = n.tree.nodes.new("ShaderNodeBackground")
    plug(n.tree, colour, back.inputs[0])
    out = n.tree.nodes.new("ShaderNodeOutputWorld")
    n.tree.links.new(back.outputs[0], out.inputs[0])
    world.cycles.sampling_method, world.cycles.sample_map_resolution = "MANUAL", 1024


def _sunlight(kit, sun, height, colour, strength, wide):
    data = bpy.data.lights.new("sun", "SUN")
    data.color, data.energy, data.angle = colour, strength, math.radians(wide)
    one = bpy.data.objects.new("sun", data)
    one.rotation_euler = (math.radians(90 - height), 0, math.radians(180 - sun))
    kit.scene.collection.objects.link(one)


def _towards(n, way, sun, height):
    a, h = math.radians(sun), math.radians(height)
    there = (math.sin(a) * math.cos(h), math.cos(a) * math.cos(h), math.sin(h))
    dot = n.tree.nodes.new("ShaderNodeVectorMath")
    dot.operation = "DOT_PRODUCT"
    plug(n.tree, way, dot.inputs[0])
    dot.inputs[1].default_value = there
    return Value(n.tree, dot.outputs["Value"])


SUNNY = {
    "MORNING": {"zenith": (0.16, 0.29, 0.56), "horizon": (0.92, 0.66, 0.5), "sun": (1.0, 0.7, 0.44), "strength": 3.4, "lit": (1.25, 0.95, 0.8), "shade": (0.42, 0.42, 0.54)},
    "DAY": {"zenith": (0.09, 0.23, 0.6), "horizon": (0.55, 0.72, 0.92), "sun": (1.0, 0.93, 0.82), "strength": 5.0, "lit": (1.35, 1.33, 1.3), "shade": (0.5, 0.57, 0.68)},
    "EVENING": {"zenith": (0.07, 0.14, 0.28), "horizon": (1.0, 0.54, 0.24), "sun": (1.0, 0.56, 0.24), "strength": 2.6, "lit": (1.3, 0.68, 0.36), "shade": (0.2, 0.18, 0.24)},
}


def _sunny(kit, n, way, high, billows, clouds, sun, air):
    tone = SUNNY[air.time]
    height = SUN_HEIGHT[air.time]
    _sunlight(kit, sun, height, tone["sun"], tone["strength"], 1.2)
    near = _towards(n, way, sun, height).max(0.0)
    colour = n.mix((high ** 0.5).smooth(0.0, 0.75), tone["horizon"], tone["zenith"])
    colour = n.mix((near ** 6.0) * 0.55, colour, tuple(channel * 1.5 for channel in tone["sun"]))
    cover = billows.smooth(0.68 - clouds * 0.32, 0.86 - clouds * 0.3) * high.smooth(0.0, 0.12)
    body = n.mix((billows.smooth(0.5, 0.8) * 0.75 - near ** 3.0 * 0.4).clamp(), tone["lit"], tone["shade"])
    colour = n.mix(cover * 0.92, colour, body)
    return n.mix((near ** 900.0).clamp(), colour, tuple(channel * 14 for channel in tone["sun"]), "ADD")


OVERCAST = {"MORNING": ((0.42, 0.44, 0.52), (0.72, 0.68, 0.68)), "DAY": ((0.46, 0.5, 0.56), (0.78, 0.82, 0.86)), "EVENING": ((0.055, 0.075, 0.12), (0.17, 0.17, 0.2))}
HEAVY = {"RAIN": 0.72, "SNOW": 1.0, "FOG": 0.95}


def _overcast(kit, n, high, billows, air):
    zenith, horizon = (tuple(channel * HEAVY[air.weather] for channel in one) for one in OVERCAST[air.time])
    colour = n.mix(high.smooth(0.0, 0.6), horizon, zenith)
    rough = 0.55 if air.weather == "RAIN" else 0.25 if air.weather == "SNOW" else 0.05
    return n.mix(billows.smooth(0.35, 0.75) * rough, colour, tuple(channel * 0.35 for channel in zenith))


def _night(kit, n, way, high, billows, glow, clouds, sun):
    air = kit.air
    colour = n.mix(high.smooth(0.0, 0.5), (0.013, 0.021, 0.044), (0.0035, 0.007, 0.02))
    if air.overcast:
        colour = n.mix(billows.smooth(0.3, 0.75), colour, (0.02, 0.025, 0.038))
        moon = 0.05
    else:
        speck = n.cells(way, 190.0, "F1")
        size = n.split(n.cells(way, 190.0, "F1", 1))[0]
        stars = speck.smooth(0.075, 0.0) * size.smooth(0.72, 1.0)
        colour = n.mix(1.0, colour, n.join(stars * 1.1, stars * 1.15, stars * 1.3), "ADD")
        cover = billows.smooth(0.62 - clouds * 0.2, 0.86 - clouds * 0.2)
        colour = n.mix(cover * 0.9, colour, (0.026, 0.034, 0.052))
        moon = 0.16
    _sunlight(kit, sun, 38, (0.55, 0.7, 1.0), moon, 2.0)
    lit = high.smooth(0.55, 0.0) * (billows * 0.8 + 0.4)
    return n.mix(1.0, colour, n.mix(lit, (0, 0, 0), glow), "ADD")
