"""Turns the light that was measured into a picture: haze, glow around what is bright, exposure and colours."""
import math

import bpy
import numpy as np

LUMA = np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)

# How bright the middle of a picture is meant to be, and how it is coloured in the shade and in the light.
MOODS = {
    "MORNING": {"key": 0.2, "shade": (0.95, 0.98, 1.07), "light": (1.04, 1.0, 0.95)},
    "DAY": {"key": 0.24, "shade": (0.96, 0.99, 1.05), "light": (1.02, 1.0, 0.97)},
    "EVENING": {"key": 0.1, "shade": (0.93, 0.99, 1.06), "light": (1.05, 1.0, 0.9)},
    "NIGHT": {"key": 0.04, "shade": (0.9, 0.98, 1.12), "light": (1.05, 1.0, 0.93)},
}


def read(path):
    image = bpy.data.images.load(str(path))
    wide, high = image.size
    pixels = np.empty(wide * high * 4, dtype=np.float32)
    image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return np.nan_to_num(pixels.reshape(high, wide, 4)[..., :3], posinf=100.0)


def _halved(light):
    light = light[: light.shape[0] // 2 * 2, : light.shape[1] // 2 * 2]
    return (light[::2, ::2] + light[1::2, ::2] + light[::2, 1::2] + light[1::2, 1::2]) / 4


def _soft(light):
    for axis in (0, 1):
        light = sum(np.take(light, np.clip(np.arange(light.shape[axis]) + shift, 0, light.shape[axis] - 1), axis=axis) * weight
                    for shift, weight in zip(range(-3, 4), (0.03, 0.11, 0.22, 0.28, 0.22, 0.11, 0.03)))
    return light


def _stretched(light, shape):
    rows = np.linspace(0, light.shape[0] - 1, shape[0])
    columns = np.linspace(0, light.shape[1] - 1, shape[1])
    r, c = np.floor(rows).astype(int), np.floor(columns).astype(int)
    down, right = np.minimum(r + 1, light.shape[0] - 1), np.minimum(c + 1, light.shape[1] - 1)
    fr, fc = (rows - r)[:, None, None], (columns - c)[None, :, None]
    return (light[r][:, c] * (1 - fc) + light[r][:, right] * fc) * (1 - fr) + (light[down][:, c] * (1 - fc) + light[down][:, right] * fc) * fr


def glowing(light, share, threshold):
    """What a lens does with something much brighter than the rest."""
    brightness = light @ LUMA
    excess = light * (np.clip(brightness - threshold, 0, None) / np.maximum(brightness, 1e-5))[..., None]
    excess = np.minimum(excess, threshold * 14)
    level, total = excess, np.zeros_like(light)
    for weight in (0.0, 0.32, 0.26, 0.2, 0.13, 0.09):
        level = _soft(_halved(level))
        total += _stretched(level, light.shape) * weight
    return light + total * share


def exposure_for(light, key):
    brightness = np.maximum(light @ LUMA, 1e-6)
    middle = math.exp(float(np.mean(np.log(np.clip(brightness, np.percentile(brightness, 4), np.percentile(brightness, 96))))))
    return key / middle


def develop(source, target, air, *, key=1.0, glow=0.5, contrast="AgX - Medium High Contrast", colour=1.12):
    """`key` makes a place brighter or darker than usual for its hour."""
    mood = MOODS[air.time]
    light = read(source)
    light *= exposure_for(light, mood["key"] * key)
    light = glowing(light, glow, 1.6)
    brightness = (light @ LUMA)[..., None]
    share = np.clip(np.log2(np.maximum(brightness, 1e-4) / 0.18) / 6 + 0.5, 0, 1)
    light = light * (np.array(mood["shade"], np.float32) * (1 - share) + np.array(mood["light"], np.float32) * share)
    light = np.maximum((light @ LUMA)[..., None] * (1 - colour) + light * colour, 0)
    high, wide = light.shape[:2]
    y, x = np.mgrid[0:high, 0:wide]
    light *= (1 - 0.32 * np.clip(((x / wide - 0.5) ** 2 + (y / high - 0.5) ** 2) * 2, 0, 1) ** 1.3)[..., None]
    image = bpy.data.images.new("developed", wide, high, float_buffer=True)
    image.pixels.foreach_set(np.concatenate([light, np.ones((high, wide, 1), np.float32)], axis=2).astype(np.float32).ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform, scene.view_settings.look = "AgX", contrast
    scene.render.image_settings.file_format, scene.render.image_settings.color_depth = "PNG", "8"
    image.save_render(str(target), scene=scene)
    bpy.data.images.remove(image)
