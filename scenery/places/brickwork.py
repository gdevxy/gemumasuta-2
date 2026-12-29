"""Walls and vaults of single bricks, for cellars and railway arches."""
import math

import numpy as np
from mathutils import Matrix, Vector

from places.indoors import Pieces

LONG, DEEP, TALL, JOINT = 0.225, 0.108, 0.068, 0.011


def bricks(kit, name="old brick", colour="#7c4a38", other="#3a2620", **wishes):
    return kit.surface(name, colour, other, pattern="stones", size=0.4, **{"rough": 0.88, "bump": 0.8, "grime": 1.0, "sheltered": True, **wishes})


def lime(kit):
    return kit.surface("lime mortar", "#6f665a", "#453f37", rough=0.96, bump=0.9, size=0.15, grime=0.8, sheltered=True)


def _laid(rng, start, end, row):
    """Where the bricks of one course begin and end. Every fourth course shows their short sides."""
    long = (DEEP if row % 4 == 3 else LONG) + JOINT
    at = start - rng.uniform(0, 0.03) - (row % 2) * long / 2
    while at < end:
        left, right = max(at, start), min(at + long, end)
        if right - left > 0.03:
            yield left, right - JOINT
        at += long


class Barrel:
    """The curve of a vault seen from its end: half as wide as `half`, springing at `spring`, with its crown at `crown`."""

    def __init__(self, half, spring, crown):
        self.half, self.spring, self.crown = half, spring, crown
        angles = np.linspace(0, math.pi, 400)
        self.x, self.z = np.cos(angles) * half, spring + np.sin(angles) * (crown - spring)
        self.away = np.concatenate([[0], np.cumsum(np.hypot(np.diff(self.x), np.diff(self.z)))])
        self.long = self.away[-1]

    def at(self, away):
        """A spot on the curve and the way out of it, measured along it from the right foot."""
        x, z = np.interp(away, self.away, self.x), np.interp(away, self.away, self.z)
        out = Vector((x / self.half ** 2, 0, (z - self.spring) / (self.crown - self.spring) ** 2)).normalized()
        return Vector((x, 0, z)), out

    def height(self, x):
        return self.spring + (self.crown - self.spring) * math.sqrt(max(0.0, 1 - (x / self.half) ** 2))

    def lining(self, kit, near, far, brick, mortar, *, seed=1, worn=0.012):
        """The bricks between two depths along y."""
        pieces, filling = Pieces(seed), Pieces(seed)
        rng = pieces.rng
        rows = round(self.long / (TALL + JOINT))
        step = self.long / rows
        for row in range(rows):
            spot, out = self.at((row + 0.5) * step)
            turn = Matrix((Vector((0, 1, 0)), out, Vector((0, 1, 0)).cross(out))).transposed()
            filling.add((far - near, 0.3, step * 1.3), spot + out * (0.158) + Vector((0, (near + far) / 2, 0)), None, turn, chamfer=0)
            for left, right in _laid(rng, near, far, row):
                if rng.random() > 0.0008:
                    pieces.add((right - left, DEEP, step - JOINT), spot + out * (DEEP / 2 - rng.uniform(0, worn)) + Vector((0, (left + right) / 2, 0)), None, turn, chamfer=0.006, rough=0.0022)
        return pieces.built(kit, brick, "vault"), filling.built(kit, mortar, "vault mortar")

    def rib(self, pieces, y, *, deep=0.45, thick=0.23, rings=1, within=None, foot=0.0):
        """An arch of bricks on edge below the vault, with its piers down to `foot`."""
        rng = pieces.rng
        for ring in range(rings):
            count = round(self.long / (TALL + JOINT))
            for index in range(count):
                spot, out = self.at((index + 0.5) / count * self.long)
                turn = Matrix((out, Vector((0, 1, 0)), out.cross(Vector((0, 1, 0))))).transposed()
                cuts = (0.5,) if index % 2 else (0.25, 0.75)
                for cut in cuts:
                    pieces.add((thick - JOINT, deep / len(cuts) - JOINT, self.long / count - JOINT), spot - out * (thick * (ring + 0.5) + rng.uniform(-0.006, 0.006)) + Vector((0, y + (cut - 0.5) * deep, 0)), within, turn, chamfer=0.007, rough=0.003)
        level, row = foot, 0
        while level < self.spring:
            for side in (-1, 1):
                for cut in (0.25, 0.75) if row % 2 else (0.5,):
                    pieces.add((thick - rng.uniform(0, 0.01), deep / (2 if row % 2 else 1) - JOINT, TALL), (side * (self.half - thick / 2), y + (cut - 0.5) * deep, level + TALL / 2), within, chamfer=0.007, rough=0.003)
            level += TALL + JOINT
            row += 1


def wall(kit, within, wide, high, brick, mortar, *, openings=(), top=None, seed=1, worn=0.012, back=0.4):
    """A wall of a frame as `indoors.masonry` makes it, but of bricks. `openings` are arches of `indoors`."""
    pieces, filling = Pieces(seed), Pieces(seed)
    rng = pieces.rng
    step = TALL + JOINT
    for row in range(math.ceil(high / step)):
        middle = (row + 0.5) * step
        runs, left = [], 0.0
        for start, end in sorted((hole.middle - width, hole.middle + width) for hole in openings if (width := hole.width_at(middle))):
            runs.append((left, start))
            left = end
        for start, end in [*runs, (left, wide)]:
            if end - start < 0.03:
                continue
            filling.add((end - start, back, step + 0.002), ((start + end) / 2, back / 2 + 0.012, middle), within, chamfer=0)
            for left, right in _laid(rng, start, end, row):
                if (top is None or middle < top((left + right) / 2)) and rng.random() > 0.0008:
                    pieces.add((right - left, DEEP, TALL), ((left + right) / 2, DEEP / 2 - rng.uniform(0, worn), middle), within, chamfer=0.006, rough=0.0022)
    return pieces.built(kit, brick, "bricks"), filling.built(kit, mortar, "mortar")


def arch(pieces, hole, within, *, deep=0.4, rings=2, out=0.02):
    """Bricks on edge around an opening."""
    rng = pieces.rng
    for ring in range(rings):
        reach = hole.reach + (LONG / 2 + JOINT) * (ring + 0.5)
        last = math.acos(min(1, hole.off / reach))
        count = max(5, round(last * reach / (TALL + JOINT)))
        for side in (1, -1):
            for index in range(count):
                angle = (index + 0.5) / count * last
                x, z = -hole.off + reach * math.cos(angle), reach * math.sin(angle)
                pieces.add((LONG / 2, deep, last * reach / count - JOINT), (hole.middle + side * x, deep / 2 - out + rng.uniform(-0.004, 0.004), hole.spring + z), within, Matrix.Rotation(-side * angle, 3, "Y"), chamfer=0.007, rough=0.002)
