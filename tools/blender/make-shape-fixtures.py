"""
Build the Blender test shapes and export, for each one, its front, side and top silhouettes and its
true 3D shape. Supersedes make-head-fixture.py (the head is built here with the same parts and window).

Run inside Blender (5.2), for example through the Blender MCP:
    exec(open(r"<repo>/tools/blender/make-shape-fixtures.py").read())

Each shape is made only of primitives placed by arithmetic: no AI generation, no downloaded assets.
For every shape the script:
- builds it in its own scene "SolidSketch_<name>" so the user's scenes are untouched;
- casts one orthographic ray per pixel to make 1024 x 1024 front, canonical left-side and top
  silhouettes, all covering a square window of the same size (one shared scale);
- records the true inside intervals on a 256 x 256 raster of vertical columns as ground truth;
- writes src/reconstruction/fixtures-data/blender-<name>.json (the three views, which the app loads),
  blender-<name>-truth.json (the true shape, used only by tests and experiments) and
  docs/fixtures/blender-<name>-model.obj.

Axes. Blender is Z-up with the front of each shape facing -Y. The app is Y-up with the front facing +Z.
app (x, y, z) = Blender (x, z, -y).
"""
import bpy, bmesh, json, math, os, time
from mathutils import Vector
from mathutils.bvhtree import BVHTree

REPO = os.environ.get('SOLID_SKETCH_REPO', r'C:\Users\ramsi\OneDrive\Documents\Github Projects\solid-sketch')
IMAGE_SIZE = 1024
GT_COLUMNS = 256
VERSION = 3  # 2: several shapes, merged ground-truth hits; 3: views and ground truth in separate files
HIT_MERGE = 1e-5

# ------------------------------------------------------------------------------------ primitives
def link(scene, nm, bm):
    me = bpy.data.meshes.new(nm)
    bm.to_mesh(me); bm.free(); me.validate()
    ob = bpy.data.objects.new(nm, me)
    scene.collection.objects.link(ob)
    return ob

def ellipsoid(scene, nm, c, r):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=128, v_segments=64, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * r[0] + c[0], v.co.y * r[1] + c[1], v.co.z * r[2] + c[2]))
    return link(scene, nm, bm)

def cylinder(scene, nm, c, radius, depth, radius2=None, segs=128):
    """Upright (along Z), centred at c."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=radius,
                          radius2=radius if radius2 is None else radius2, depth=depth)
    for v in bm.verts:
        v.co += Vector(c)
    return link(scene, nm, bm)

def box(scene, nm, lo, hi):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector(tuple(lo[i] + (v.co[i] + 0.5) * (hi[i] - lo[i]) for i in range(3)))
    return link(scene, nm, bm)

def torus_y(scene, nm, c, major, minor, segs=96, rings=32):
    """Ring standing upright in the XZ plane (hole along Y), centred at c."""
    bm = bmesh.new()
    verts = []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        row = []
        for j in range(rings):
            b = 2 * math.pi * j / rings
            rr = major + minor * math.cos(b)
            row.append(bm.verts.new((c[0] + rr * math.cos(a), c[1] + minor * math.sin(b), c[2] + rr * math.sin(a))))
        verts.append(row)
    for i in range(segs):
        for j in range(rings):
            bm.faces.new((verts[i][j], verts[(i + 1) % segs][j], verts[(i + 1) % segs][(j + 1) % rings], verts[i][(j + 1) % rings]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return link(scene, nm, bm)

def nose_cone(scene, nm):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=0.022, radius2=0.002, depth=0.06)
    for v in bm.verts:
        x, y, z = v.co
        v.co = Vector((x * 0.8, -z - 0.105, y * 0.9 + 0.135))
    return link(scene, nm, bm)

def capsule_z(scene, nm, c, radius, length):
    """An upright rounded rod (cylinder with ellipsoid caps), as separate overlapping parts."""
    return [
        cylinder(scene, nm + 'Rod', c, radius, length, segs=64),
        ellipsoid(scene, nm + 'Top', (c[0], c[1], c[2] + length / 2), (radius, radius, radius)),
        ellipsoid(scene, nm + 'End', (c[0], c[1], c[2] - length / 2), (radius, radius, radius)),
    ]

# ------------------------------------------------------------------------------------ shapes
def build_head(s):
    return [
        ellipsoid(s, 'Skull', (0, 0.0, 0.17), (0.088, 0.108, 0.112)),
        ellipsoid(s, 'Jaw', (0, -0.025, 0.095), (0.068, 0.078, 0.07)),
        ellipsoid(s, 'Chin', (0, -0.075, 0.062), (0.03, 0.025, 0.022)),
        ellipsoid(s, 'EarL', (0.084, 0.012, 0.158), (0.018, 0.03, 0.042)),
        ellipsoid(s, 'EarR', (-0.084, 0.012, 0.158), (0.018, 0.03, 0.042)),
        cylinder(s, 'Neck', (0, 0.015, 0.03), 0.042, 0.08),
        nose_cone(s, 'Nose'),
    ]

def build_crate(s):
    return [box(s, 'Crate', (-0.12, -0.08, 0.0), (0.12, 0.08, 0.18))]

def build_bottle(s):
    return [
        cylinder(s, 'Body', (0, 0, 0.08), 0.05, 0.16),
        cylinder(s, 'Shoulder', (0, 0, 0.185), 0.05, 0.05, radius2=0.018),
        cylinder(s, 'Neck', (0, 0, 0.235), 0.018, 0.06),
        cylinder(s, 'Lip', (0, 0, 0.262), 0.022, 0.012),
    ]

def build_torso(s):
    parts = [
        ellipsoid(s, 'Chest', (0, 0, 0.30), (0.11, 0.07, 0.10)),
        ellipsoid(s, 'Belly', (0, -0.005, 0.20), (0.09, 0.065, 0.09)),
        ellipsoid(s, 'Hips', (0, 0.005, 0.11), (0.10, 0.07, 0.07)),
        ellipsoid(s, 'ShoulderL', (0.105, 0, 0.36), (0.045, 0.045, 0.04)),
        ellipsoid(s, 'ShoulderR', (-0.105, 0, 0.36), (0.045, 0.045, 0.04)),
        cylinder(s, 'Neck', (0, 0.005, 0.42), 0.035, 0.06),
    ]
    # Arms hang beside the body with a gap, like a reference sheet in an A-pose with the arms close.
    parts += capsule_z(s, 'ArmL', (0.15, 0.0, 0.24), 0.028, 0.22)
    parts += capsule_z(s, 'ArmR', (-0.15, 0.0, 0.24), 0.028, 0.22)
    return parts

def build_chair(s):
    t = 0.018  # leg thickness
    parts = [
        box(s, 'Seat', (-0.10, -0.10, 0.20), (0.10, 0.10, 0.23)),
        box(s, 'Back', (-0.10, 0.08, 0.23), (0.10, 0.10, 0.45)),
    ]
    for nm, x, y in (('LegFL', -0.10, -0.10), ('LegFR', 0.10 - t, -0.10), ('LegBL', -0.10, 0.10 - t), ('LegBR', 0.10 - t, 0.10 - t)):
        parts.append(box(s, nm, (x, y, 0.0), (x + t, y + t, 0.20)))
    return parts

def build_mug(s):
    return [
        cylinder(s, 'Cup', (0, 0, 0.06), 0.05, 0.12),
        torus_y(s, 'Handle', (0.072, 0, 0.06), 0.032, 0.009),
    ]

SHAPES = {
    # name: (builder, window (cx, cy, cz, half) or None for automatic)
    'head': (build_head, (0.0, 0.0, 0.135, 0.16)),
    'crate': (build_crate, None),
    'bottle': (build_bottle, None),
    'torso': (build_torso, None),
    'chair': (build_chair, None),
    'mug': (build_mug, None),
}

# ------------------------------------------------------------------------------------ sampling
def bvh_of(obs):
    verts, polys, off = [], [], 0
    for ob in obs:
        verts += [tuple(ob.matrix_world @ v.co) for v in ob.data.vertices]
        polys += [tuple(i + off for i in p.vertices) for p in ob.data.polygons]
        off += len(ob.data.vertices)
    return BVHTree.FromPolygons(verts, polys)

def auto_window(parts):
    pts = [p.matrix_world @ v.co for p in parts for v in p.data.vertices]
    lo = [min(q[i] for q in pts) for i in range(3)]
    hi = [max(q[i] for q in pts) for i in range(3)]
    half = 0.55 * max(hi[i] - lo[i] for i in range(3))
    return ((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, round(half, 4))

def silhouette(bvh, view, win):
    cx, cy, cz, half = win
    n = IMAGE_SIZE
    px = 2 * half / n
    rows, count = [], 0
    for r in range(n):
        z = cz + half - (r + 0.5) * px
        ty = cy + half - (r + 0.5) * px
        row, start = [], -1
        for c in range(n):
            if view == 'front':     # columns x, ray along +Y from the front
                o, d = Vector((cx - half + (c + 0.5) * px, cy - 2.0, z)), Vector((0, 1, 0))
            elif view == 'side':    # canonical left side: camera at +X, columns y from the face (-y) to the back
                o, d = Vector((cx + 2.0, cy - half + (c + 0.5) * px, z)), Vector((-1, 0, 0))
            else:                   # top: camera above, rows y from the back (+y) to the face, columns x
                o, d = Vector((cx - half + (c + 0.5) * px, ty, cz + 2.0)), Vector((0, 0, -1))
            hit = bvh.ray_cast(o, d, 4.0)[0] is not None
            if hit and start < 0:
                start = c
            if not hit and start >= 0:
                row.append([start, c - start]); start = -1
            count += hit
        if start >= 0:
            row.append([start, n - start])
        rows.append(row)
    return rows, count

def inside_intervals(origin, direction, bvh, max_hits=32):
    hits, o, travelled = [], Vector(origin), 0.0
    for _ in range(max_hits):
        loc, nrm, idx, dist = bvh.ray_cast(o, direction, 8.0)
        if loc is None:
            break
        travelled += dist
        if not hits or travelled - hits[-1] > HIT_MERGE:   # the same surface hit twice is one hit
            hits.append(travelled)
        o = loc + direction * HIT_MERGE
        travelled += HIT_MERGE
    return [(hits[i], hits[i + 1]) for i in range(0, len(hits) - 1, 2)]

def union(intervals):
    out = []
    for a, b in sorted(intervals):
        if out and a <= out[-1][1]:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out

def ground_truth(each, win):
    cx, cy, cz, half = win
    n = GT_COLUMNS
    px = 2 * half / n
    rows = []
    start_y = cy - 2.0
    for r in range(n):
        z = cz + half - (r + 0.5) * px
        row = []
        for c in range(n):
            x = cx - half + (c + 0.5) * px
            iv = []
            for b in each:
                iv += inside_intervals((x, start_y, z), Vector((0, 1, 0)), b)
            row.append([[round(start_y + a, 6), round(start_y + bb, 6)] for a, bb in union(iv)])
        rows.append(row)
    return rows

def write_obj(path, parts):
    with open(path, 'w', newline='\n') as f:
        f.write('# Solid Sketch Blender test shape, Blender Z-up, front toward -Y\n')
        base = 1
        for ob in parts:
            f.write('o %s\n' % ob.name)
            for v in ob.data.vertices:
                w = ob.matrix_world @ v.co
                f.write('v %.6f %.6f %.6f\n' % (w.x, w.y, w.z))
            for p in ob.data.polygons:
                f.write('f ' + ' '.join(str(i + base) for i in p.vertices) + '\n')
            base += len(ob.data.vertices)

# ------------------------------------------------------------------------------------ run
ONLY = globals().get('ONLY_SHAPES')  # optionally set before exec to build a subset
summary = []
for name, (builder, window) in SHAPES.items():
    if ONLY and name not in ONLY:
        continue
    t0 = time.time()
    scene_name = 'SolidSketch_' + name
    if scene_name in bpy.data.scenes:
        old = bpy.data.scenes[scene_name]
        for o in list(old.collection.objects):
            bpy.data.objects.remove(o, do_unlink=True)
        bpy.data.scenes.remove(old)
    scene = bpy.data.scenes.new(scene_name)
    parts = builder(scene)
    if isinstance(parts[0], list):
        parts = [p for group in parts for p in group]
    win = window or auto_window(parts)
    whole = bvh_of(parts)
    each = [bvh_of([p]) for p in parts]
    views = {v: silhouette(whole, v, win) for v in ('front', 'side', 'top')}
    gt = ground_truth(each, win)
    data = {
        'version': VERSION, 'shape': name,
        'note': 'Generated by tools/blender/make-shape-fixtures.py. Do not edit by hand.',
        'blender': bpy.app.version_string, 'imageSize': IMAGE_SIZE,
        'window': {'cx': win[0], 'cy': win[1], 'zCenter': win[2], 'half': win[3], 'units': 'Blender units'},
        'axes': 'Blender Z-up, front toward -Y. app (x, y, z) = Blender (x, z, -y).',
        'front': {'rows': views['front'][0], 'pixels': views['front'][1]},
        'side': {'rows': views['side'][0], 'pixels': views['side'][1]},
        'top': {'rows': views['top'][0], 'pixels': views['top'][1]},
        'parts': [p.name for p in parts],
    }
    truth = {
        'version': VERSION, 'shape': name, 'window': data['window'],
        'note': 'Generated by tools/blender/make-shape-fixtures.py. Do not edit by hand.',
        'groundTruth': {'columns': GT_COLUMNS, 'rows': gt,
                        'meaning': 'per (row = z high to low, column = x from cx - half), inside intervals in Blender y'},
    }
    out_dir = os.path.join(REPO, 'src', 'reconstruction', 'fixtures-data')
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, 'blender-%s.json' % name), 'w') as f:
        json.dump(data, f, separators=(',', ':'))
    with open(os.path.join(out_dir, 'blender-%s-truth.json' % name), 'w') as f:
        json.dump(truth, f, separators=(',', ':'))
    out_obj = os.path.join(REPO, 'docs', 'fixtures', 'blender-%s-model.obj' % name)
    write_obj(out_obj, parts)
    summary.append('%s: front %d side %d top %d px, window %s, %.1fs' % (
        name, views['front'][1], views['side'][1], views['top'][1], tuple(round(w, 4) for w in win), time.time() - t0))
print('\n'.join(summary))
