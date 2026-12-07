# Builds the One More Stone models for the web version in the modelling manner of Bruno Simon's folio-2025:
# bevelled low-poly shapes, coloured only through UVs into his 128x4 palette texture (public/folio/palette.png).
# Run: blender --background --factory-startup --python tools/blender/build_models.py
# Output: public/models/figure.glb (parts with their pivots for animation), pickaxe.glb, axe.glb, stone.glb, rock.glb, workshop.glb
import bmesh
import bpy
import math
import os
import random
from mathutils import Vector, Matrix

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'models')
os.makedirs(OUT, exist_ok=True)

# Palette cells (4 px wide each, 128 px texture): index -> u at the cell centre. Colours read from palette.png.
PALETTE = {
    'lilacGrey': 0,   # #7c7691
    'sand': 1,        # #ebd1a3
    'darkBrown': 2,   # #574e37
    'sky': 3,         # #3dbbe7
    'lightStone': 4,  # #c8c2c1
    'charcoal': 5,    # #4a413c
    'iron': 6,        # #575a5e
    'skin': 7,        # #eec3af
    'gold': 8,        # #e4a90c
    'sage': 9,        # #91ad78
    'peach': 10,      # #e49a78
    'leather': 11,    # #988165
    'olive': 12,      # #abae2b
    'khaki': 13,      # #a49876
    'wood': 14,       # #b36d45
    'orange': 15,     # #e46202
    'red': 16,        # #ed3f1c
    'white': 17,      # #fde6e2
    'apricot': 18,    # #f8a658
    'crimson': 19,    # #c30e3a
    'violet': 20,     # #c366ef
    'pink': 21,       # #ed719f
    'black': 22,      # #1e0603
    'cream': 23,      # #fff2e8
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def palette_material():
    m = bpy.data.materials.get('palette')
    if m is None:
        m = bpy.data.materials.new('palette')  # name matters: the game swaps it for the folio palette material
    return m


def colour(obj, name):
    u = (PALETTE[name] * 4 + 2) / 128.0
    me = obj.data
    if not me.uv_layers:
        me.uv_layers.new(name='UVMap')
    uv = me.uv_layers.active.data
    for loop in me.loops:
        uv[loop.index].uv = (u, 0.5)
    if not me.materials:
        me.materials.append(palette_material())


def box(name, size, pos, colour_name, bevel=0.02, segments=2, taper=None):
    """Bevelled box; taper=(sx, sy) scales the top face (local +Z) for tapered shapes."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if taper and v.co.z > 0:
            v.co.x *= taper[0]
            v.co.y *= taper[1]
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = pos
    if bevel > 0:
        mod = obj.modifiers.new('bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = segments
        mod.limit_method = 'ANGLE'
    colour(obj, colour_name)
    return obj


def finish(obj):
    """Apply modifiers and set smooth-by-angle normals (his models: soft bevels, flat faces)."""
    bpy.context.view_layer.objects.active = obj
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    for mod in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35))
    return obj


def join(name, parts, origin):
    """Join parts into one object whose origin (pivot) is at `origin`."""
    for p in parts:
        finish(p)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    # move origin to the pivot
    offset = Vector(origin) - obj.location
    obj.data.transform(Matrix.Translation(-offset))
    obj.location = Vector(origin)
    return obj


def export(path, objects):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objects:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_materials='EXPORT', export_normals=True, export_texcoords=True)
    print('OMS_MODEL', path)


# ---------------------------------------------------------------------------------------------------------------------
# Figure, 1.80 m, facing Blender -Y (exported: +Z). Parts: body (torso, neck, hips), head (pivot at the neck: it tilts
# with the aim, user 07.12.), armL/armR (pivot at the shoulder), legL/legR (pivot at the hip). Chunky proportions like his characters: big head, short legs.
def build_figure():
    reset()
    hip = 0.80
    shoulder = 1.36
    # Body
    body = [
        box('tunic', (0.44, 0.27, 0.58), (0, 0, 1.08), 'crimson', bevel=0.05, taper=(1.05, 0.95)),
        box('skirt', (0.48, 0.30, 0.16), (0, 0, 0.78), 'crimson', bevel=0.04),
        box('belt', (0.47, 0.29, 0.07), (0, 0, 0.90), 'leather', bevel=0.02),
        box('buckle', (0.09, 0.03, 0.06), (0, -0.155, 0.90), 'gold', bevel=0.01),
        box('collar', (0.30, 0.22, 0.05), (0, 0, 1.385), 'leather', bevel=0.02),
        box('neck', (0.12, 0.12, 0.06), (0, 0, 1.42), 'skin', bevel=0.02),
    ]
    body_obj = join('body', body, (0, 0, 0))
    head = [
        box('head', (0.31, 0.30, 0.32), (0, 0, 1.60), 'skin', bevel=0.07, segments=3),
        box('hair', (0.33, 0.31, 0.12), (0, 0.015, 1.735), 'wood', bevel=0.05, segments=3),
        box('hairBack', (0.33, 0.10, 0.22), (0, 0.115, 1.64), 'wood', bevel=0.04),
        box('nose', (0.05, 0.05, 0.07), (0, -0.165, 1.58), 'peach', bevel=0.015),
        box('eyeL', (0.035, 0.02, 0.05), (-0.07, -0.152, 1.63), 'black', bevel=0.008),
        box('eyeR', (0.035, 0.02, 0.05), (0.07, -0.152, 1.63), 'black', bevel=0.008),
        box('browL', (0.07, 0.02, 0.02), (-0.07, -0.153, 1.685), 'darkBrown', bevel=0.006),
        box('browR', (0.07, 0.02, 0.02), (0.07, -0.153, 1.685), 'darkBrown', bevel=0.006),
    ]
    head_obj = join('head', head, (0, 0, 1.45))

    def arm(side):
        x = side * 0.28
        parts = [
            box('sleeve', (0.14, 0.15, 0.30), (x, 0, shoulder - 0.13), 'crimson', bevel=0.04),
            box('forearm', (0.11, 0.12, 0.22), (x, 0, shoulder - 0.38), 'skin', bevel=0.035),
            box('cuff', (0.13, 0.14, 0.04), (x, 0, shoulder - 0.27), 'leather', bevel=0.012),
            box('hand', (0.12, 0.13, 0.12), (x, 0, shoulder - 0.54), 'skin', bevel=0.04, segments=3),
        ]
        return join('armL' if side < 0 else 'armR', parts, (x, 0, shoulder))

    def leg(side):
        x = side * 0.11
        parts = [
            box('trouser', (0.16, 0.18, 0.62), (x, 0, hip - 0.36), 'darkBrown', bevel=0.04),
            box('boot', (0.18, 0.27, 0.15), (x, -0.04, 0.075), 'charcoal', bevel=0.04, segments=3),
            box('bootTop', (0.19, 0.20, 0.06), (x, 0, 0.17), 'leather', bevel=0.02),
        ]
        return join('legL' if side < 0 else 'legR', parts, (x, 0, hip))

    objs = [body_obj, head_obj, arm(-1), arm(1), leg(-1), leg(1)]
    export(os.path.join(OUT, 'figure.glb'), objs)


# ---------------------------------------------------------------------------------------------------------------------
# Pickaxe: hickory handle 0.80 m with a swell knob, iron head 0.46 m curved, pointed pick on one side, flat chisel on the
# other, an eye collar around the handle. Pivot at the grip (0.15 m above the knob); the handle runs along +Z.
def build_pickaxe():
    reset()
    parts = []
    # Handle: slightly tapered towards the head
    parts.append(box('handle', (0.036, 0.036, 0.80), (0, 0, 0.40), 'wood', bevel=0.012, taper=(0.85, 0.85)))
    parts.append(box('knob', (0.05, 0.05, 0.05), (0, 0, 0.02), 'wood', bevel=0.018))
    # Eye collar around the handle top
    parts.append(box('eye', (0.07, 0.062, 0.10), (0, 0, 0.79), 'iron', bevel=0.012))
    parts.append(box('wedge', (0.028, 0.064, 0.012), (0, 0, 0.843), 'wood', bevel=0.004))
    # Head: one swept body along a downward arc (radius 0.55 m, 0.23 m to each side), cross-section changing from the
    # eye (5 x 6.5 cm) to a sharp point on one side and a thin, wider chisel edge on the other.
    R = 0.55
    span = 0.23
    stations = 25
    bm = bmesh.new()
    rings = []
    for i in range(stations):
        t = -1 + 2 * i / (stations - 1)          # -1 chisel end .. +1 point end
        a = t * span / R
        cx = R * math.sin(a)
        cz = 0.80 - R * (1 - math.cos(a))
        tangent = Vector((math.cos(a), 0, -math.sin(a)))
        normal = Vector((math.sin(a), 0, math.cos(a)))  # up, perpendicular to the arc
        u = abs(t)
        if t >= 0:   # point: both sides taper to a tip
            k = (1 - u) ** 0.8
            w = 0.05 * k + 0.004
            h = 0.065 * k + 0.004
        else:        # chisel: flatter and a little wider towards the edge
            w = 0.05 + 0.025 * u ** 1.5
            h = 0.065 * (1 - u) ** 0.9 + 0.005
        side = Vector((0, 1, 0))
        centre = Vector((cx, 0, cz))
        ring = [bm.verts.new(centre + side * sy * w / 2 + normal * sz * h / 2) for sy, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        rings.append(ring)
    for i in range(stations - 1):
        a_, b_ = rings[i], rings[i + 1]
        for k in range(4):
            bm.faces.new((a_[k], a_[(k + 1) % 4], b_[(k + 1) % 4], b_[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('head')
    bm.to_mesh(me)
    bm.free()
    head = bpy.data.objects.new('head', me)
    bpy.context.collection.objects.link(head)
    colour(head, 'iron')
    parts.append(head)
    # bright worn edges at both ends
    for t, size in ((1, (0.03, 0.012, 0.012)), (-1, (0.012, 0.074, 0.008))):
        a = t * span / R
        e = box('edge', size, (R * math.sin(a) - t * 0.006, 0, 0.80 - R * (1 - math.cos(a))), 'lightStone', bevel=0.002)
        e.rotation_euler = (0, a, 0)
        parts.append(e)
    for p in parts:
        bpy.context.view_layer.objects.active = p
    obj = join('pickaxe', parts, (0, 0, 0.15))
    export(os.path.join(OUT, 'pickaxe.glb'), [obj])


# ---------------------------------------------------------------------------------------------------------------------
# Felling axe (forest axe): overall length 0.65-0.70 m and a head of 0.85-1 kg (Husqvarna forest axe / A1400 product
# pages), cutting edge 9.5 cm (Barebones felling axe, 3.75 in). Head length 0.18 m is an estimate (no source found).
# Hickory handle 0.66 m with a knob, iron head: short poll behind the eye, a wedge blade that thins and widens towards
# the edge with a slight beard, bright honed edge. Pivot at the grip (0.15 m above the knob, as the pickaxe); the
# handle runs along +Z, the blade points to +X (the side of the pick point).
def build_axe():
    reset()
    parts = []
    top = 0.66
    parts.append(box('handle', (0.034, 0.03, top), (0, 0, top / 2), 'wood', bevel=0.011, taper=(0.9, 0.9)))
    parts.append(box('knob', (0.046, 0.04, 0.045), (0, 0, 0.02), 'wood', bevel=0.016))
    cz = top - 0.035  # head centre height
    parts.append(box('eye', (0.06, 0.036, 0.065), (0, 0, cz), 'iron', bevel=0.01))
    parts.append(box('poll', (0.03, 0.034, 0.06), (-0.042, 0, cz), 'iron', bevel=0.008))
    parts.append(box('wedge', (0.026, 0.02, 0.01), (0, 0, cz + 0.037), 'wood', bevel=0.003))
    # blade: rings along +X from the eye to the edge
    stations = 9
    x0, x1 = 0.03, 0.15
    bm = bmesh.new()
    rings = []
    for i in range(stations):
        u = i / (stations - 1)
        x = x0 + (x1 - x0) * u
        w = 0.034 * (1 - u) ** 1.2 + 0.004          # thickness: eye -> thin edge
        h = 0.062 + (0.095 - 0.062) * u ** 1.6      # height: eye -> 9.5 cm edge
        zc = cz - 0.012 * u ** 2                     # slight beard
        ring = [bm.verts.new(Vector((x, sy * w / 2, zc + sz * h / 2))) for sy, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        rings.append(ring)
    for i in range(stations - 1):
        a_, b_ = rings[i], rings[i + 1]
        for k in range(4):
            bm.faces.new((a_[k], a_[(k + 1) % 4], b_[(k + 1) % 4], b_[k]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new('blade')
    bm.to_mesh(me)
    bm.free()
    blade = bpy.data.objects.new('blade', me)
    bpy.context.collection.objects.link(blade)
    colour(blade, 'iron')
    parts.append(blade)
    parts.append(box('edge', (0.008, 0.009, 0.094), (x1 - 0.002, 0, cz - 0.012), 'lightStone', bevel=0.002))
    for p in parts:
        bpy.context.view_layer.objects.active = p
    obj = join('axe', parts, (0, 0, 0.15))
    export(os.path.join(OUT, 'axe.glb'), [obj])


# ---------------------------------------------------------------------------------------------------------------------
# Building stone: 0.6 x 0.3 x 0.3 m (smithy.json stone_size), bevelled, light stone colour from the palette.
def build_stone():
    reset()
    s = box('stone', (1.0, 1.0, 1.0), (0, 0, 0), 'lightStone', bevel=0.06, segments=2)
    s.scale = (0.6, 0.3, 0.3)
    bpy.context.view_layer.objects.active = s
    s.select_set(True)
    bpy.ops.object.transform_apply(scale=True)
    # unit stone again (the game scales each slot to its size): bevel stays even on the real 0.6 x 0.3 x 0.3 stone
    finish(s)
    s.scale = (1 / 0.6, 1 / 0.3, 1 / 0.3)
    bpy.ops.object.transform_apply(scale=True)
    export(os.path.join(OUT, 'stone.glb'), [s])


# ---------------------------------------------------------------------------------------------------------------------
# Quarry rock: a cluster of faceted boulders (flat facets like his basalt rocks), lilac grey with lighter tops.
def build_rock():
    reset()
    random.seed(9)
    parts = []
    for i in range(7):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0)
        o = bpy.context.active_object
        o.name = 'lump'
        for v in o.data.vertices:
            v.co *= 0.85 + random.random() * 0.3
        s = 0.9 + random.random() * 0.9
        o.scale = (s * (1 + random.random() * 0.4), s * (1 + random.random() * 0.4), s * (0.6 + random.random() * 0.4))
        a = random.random() * math.tau
        d = 0 if i == 0 else 0.8 + random.random() * 1.2
        o.location = (math.cos(a) * d, math.sin(a) * d, s * 0.35)
        o.rotation_euler = (random.random() * 0.4, random.random() * 0.4, random.random() * math.tau)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        colour(o, 'lilacGrey' if i % 3 else 'lightStone')
        parts.append(o)
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    rock = bpy.context.active_object
    rock.name = 'rock'
    bpy.ops.object.shade_flat()
    export(os.path.join(OUT, 'rock.glb'), [rock])

# ---------------------------------------------------------------------------------------------------------------------
# Bauhütte (masons' lodge): open timber shed 4 x 3 m, posts 2.4 m, thatched gable roof, plank back wall with the building
# boards (drawn by the game), a work bench with a stone, mallet and chisel, a few stones stacked outside. Same layout as the Unreal prototype
# (archiv/unreal/projekt/Tools/Blender/build_props.py workshop()). Open front faces Blender -Y (exported: +Z).
def build_workshop():
    reset()
    parts = []
    for x in (-1.8, 1.8):
        for y in (-1.3, 1.3):
            parts.append(box('post', (0.16, 0.16, 2.4), (x, y, 1.2), 'wood', bevel=0.03))
    for y in (-1.3, 1.3):
        parts.append(box('beam', (3.9, 0.14, 0.14), (0, y, 2.4), 'wood', bevel=0.025))
    for x in (-1.8, 1.8):
        parts.append(box('tie', (0.14, 2.75, 0.14), (x, 0, 2.4), 'wood', bevel=0.025))
        # gable posts holding the ridge
        parts.append(box('king', (0.12, 0.12, 1.0), (x, 0, 2.95), 'wood', bevel=0.02))
    for side in (-1, 1):
        roof = box('thatch', (4.6, 2.0, 0.3), (0, side * 0.84, 3.0), 'sand', bevel=0.1, segments=3)
        roof.rotation_euler = (side * math.radians(-32), 0, 0)
        parts.append(roof)
    parts.append(box('ridge', (4.7, 0.34, 0.2), (0, 0, 3.56), 'khaki', bevel=0.08, segments=3))
    # back wall: vertical boards in two wood tones
    for i in range(9):
        x = -1.6 + i * 0.4
        parts.append(box('board', (0.42, 0.08, 2.3), (x, 1.3, 1.15), 'wood' if i % 2 else 'leather', bevel=0.015))  # overlapping: no light through the joints
    # (the two boards for shop and skill tree hang here, drawn by the game: src/main.ts)
    # work bench
    parts.append(box('benchTop', (2.2, 0.8, 0.1), (-0.1, 0.65, 0.88), 'wood', bevel=0.02))
    for x in (-1.1, 0.9):
        for y in (0.33, 0.97):
            parts.append(box('benchLeg', (0.1, 0.1, 0.83), (x, y, 0.415), 'darkBrown', bevel=0.02))
    # stone and tools at the ends: the middle of the bench is for the blueprint (Bauhütte from inside)
    parts.append(box('benchStone', (0.3, 0.6, 0.3), (-0.97, 0.65, 1.08), 'lightStone', bevel=0.03))
    parts.append(box('malletHead', (0.14, 0.12, 0.12), (0.6, 0.5, 0.99), 'darkBrown', bevel=0.02))
    mallet = box('malletHandle', (0.3, 0.035, 0.035), (0.8, 0.5, 0.96), 'wood', bevel=0.008)
    parts.append(mallet)
    parts.append(box('chisel', (0.22, 0.025, 0.025), (0.75, 0.82, 0.945), 'iron', bevel=0.006))
    # stones stacked outside, beside the shed
    for i, (x, y, z) in enumerate(((2.45, -0.3, 0.15), (2.45, 0.35, 0.15), (2.45, 0.02, 0.45))):
        parts.append(box('pileStone', (0.3, 0.6, 0.3), (x, y, z), 'lightStone', bevel=0.03))
    obj = join('workshop', parts, (0, 0, 0))
    export(os.path.join(OUT, 'workshop.glb'), [obj])


build_figure()
build_pickaxe()
build_axe()
build_stone()
build_rock()
build_workshop()
print('OMS_MODELS_DONE')
