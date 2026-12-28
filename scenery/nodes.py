"""Shader nodes, written as sums instead of being wired by hand."""


class Value:
    def __init__(self, tree, socket):
        self.tree, self.socket = tree, socket

    def _math(self, operation, *others, clamp=False):
        node = self.tree.nodes.new("ShaderNodeMath")
        node.operation, node.use_clamp = operation, clamp
        for index, one in enumerate((self, *others)):
            plug(self.tree, one, node.inputs[index])
        return Value(self.tree, node.outputs[0])

    def __add__(self, other): return self._math("ADD", other)
    def __sub__(self, other): return self._math("SUBTRACT", other)
    def __mul__(self, other): return self._math("MULTIPLY", other)
    def __truediv__(self, other): return self._math("DIVIDE", other)
    def __pow__(self, other): return self._math("POWER", other)
    def __rsub__(self, other): return (self * -1.0) + other
    __radd__, __rmul__ = __add__, __mul__

    def abs(self): return self._math("ABSOLUTE")
    def fract(self): return self._math("FRACT")
    def floor(self): return self._math("FLOOR")
    def sin(self): return self._math("SINE")
    def max(self, other): return self._math("MAXIMUM", other)
    def min(self, other): return self._math("MINIMUM", other)
    def above(self, other): return self._math("GREATER_THAN", other)
    def clamp(self): return self._math("ADD", 0.0, clamp=True)

    def smooth(self, start, end, low=0.0, high=1.0):
        """From `low` to `high` while the value goes from `start` to `end`. `start` may be the larger one."""
        node = self.tree.nodes.new("ShaderNodeMapRange")
        node.interpolation_type = "SMOOTHSTEP"
        if start > end:
            start, end, low, high = end, start, high, low
        for index, one in enumerate((self, start, end, low, high)):
            plug(self.tree, one, node.inputs[index])
        return Value(self.tree, node.outputs[0])


def plug(tree, value, socket):
    if isinstance(value, Value):
        tree.links.new(value.socket, socket)
    elif hasattr(value, "bl_idname"):
        tree.links.new(value, socket)
    elif isinstance(value, (tuple, list)) and len(value) == 3 and socket.type == "RGBA":
        socket.default_value = (*value, 1.0)
    else:
        socket.default_value = value


class Nodes:
    """Everything a surface or a sky is mixed from."""

    def __init__(self, tree):
        self.tree = tree

    def new(self, kind, output=0, props=None, **inputs):
        node = self.tree.nodes.new(kind)
        for name, value in (props or {}).items():
            setattr(node, name, value)
        for name, value in inputs.items():
            plug(self.tree, value, node.inputs[name.replace("_", " ")])
        return Value(self.tree, node.outputs[output])

    def number(self, value):
        node = self.tree.nodes.new("ShaderNodeValue")
        node.outputs[0].default_value = value
        return Value(self.tree, node.outputs[0])

    def split(self, vector):
        node = self.tree.nodes.new("ShaderNodeSeparateXYZ")
        plug(self.tree, vector, node.inputs[0])
        return [Value(self.tree, one) for one in node.outputs]

    def join(self, x=0.0, y=0.0, z=0.0):
        node = self.tree.nodes.new("ShaderNodeCombineXYZ")
        for one, socket in zip((x, y, z), node.inputs):
            plug(self.tree, one, socket)
        return Value(self.tree, node.outputs[0])

    def noise(self, at, scale=1.0, detail=6.0, rough=0.55, distortion=0.0):
        return self.new("ShaderNodeTexNoise", Vector=at, Scale=scale, Detail=detail, Roughness=rough, Distortion=distortion)

    def cells(self, at, scale=1.0, feature="DISTANCE_TO_EDGE", output=0, randomness=1.0):
        return self.new("ShaderNodeTexVoronoi", output, {"feature": feature}, Vector=at, Scale=scale, Randomness=randomness)

    def mix(self, factor, a, b, blend="MIX"):
        node = self.tree.nodes.new("ShaderNodeMix")
        node.data_type, node.blend_type = "RGBA", blend
        for one, socket in ((factor, node.inputs[0]), (a, node.inputs[6]), (b, node.inputs[7])):
            plug(self.tree, one, socket)
        return Value(self.tree, node.outputs[2])

    def between(self, factor, a, b):
        return self.new("ShaderNodeMapRange", Value=factor, From_Min=0.0, From_Max=1.0, To_Min=a, To_Max=b)

    def bump(self, height, strength=0.3, distance=0.02, normal=None):
        inputs = {"Height": height, "Strength": strength, "Distance": distance}
        if normal is not None:
            inputs["Normal"] = normal
        return self.new("ShaderNodeBump", **inputs)


def fresh(tree):
    tree.nodes.clear()
    return Nodes(tree)
