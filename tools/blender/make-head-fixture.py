"""
Build the Blender head fixture and export its silhouettes and its true 3D shape.

Run inside Blender (Blender 5.2), for example through the Blender MCP:
    exec(open(r"<repo>/tools/blender/make-head-fixture.py").read())

What it does
- Builds a simple head from overlapping primitives in a separate scene called "SolidSketchHead"
  (skull, jaw, chin, two ears sunk into the skull, neck, and a nose cone whose base sits inside the
  face). Only primitives and arithmetic: no AI generation, no downloaded assets.
- Casts one orthographic ray per pixel to make three 1024 x 1024 silhouettes from the same model:
  the front view (camera on the face side), the canonical left-side view (camera at +X, face on the
  image left) and the top view (camera above, back of the head at the image top). All three cover a
  square of the same size, so they share one scale.
- Casts rays through the model on a 256 x 256 raster of columns to record, for every column, the
  intervals that are inside the solid. That is the ground truth the reconstruction is measured against.
- Writes src/reconstruction/fixtures-data/blender-head.json and exports the model as an OBJ.

Axes. Blender is Z-up with the front of the model facing -Y. The app is Y-up with the front facing +Z.
app (x, y, z) = Blender (x, z, -y).
"""
import bpy, bmesh, json, os, time
from mathutils import Vector
from mathutils.bvhtree import BVHTree

REPO = os.environ.get('SOLID_SKETCH_REPO', r'C:\Users\ramsi\OneDrive\Documents\Github Projects\solid-sketch')
OUT_JSON = os.path.join(REPO, 'src', 'reconstruction', 'fixtures-data', 'blender-head.json')
OUT_OBJ = os.path.join(REPO, 'docs', 'fixtures', 'blender-head-model.obj')
VERSION = 1
IMAGE_SIZE = 1024
GT_COLUMNS = 256
# Square window of the world shown by both images (Blender units).
HALF = 0.16          # half the side of the square
Z_CENTER = 0.135     # vertical centre of the window

# ---------------------------------------------------------------------------- build
SCENE = 'SolidSketchHead'
if SCENE in bpy.data.scenes:
    old = bpy.data.scenes[SCENE]
    for o in list(old.collection.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
scene = bpy.data.scenes.new(SCENE)
bpy.context.window.scene = scene

def link(nm, bm):
    me = bpy.data.meshes.new(nm)
    bm.to_mesh(me); bm.free(); me.validate()
    ob = bpy.data.objects.new(nm, me)
    scene.collection.objects.link(ob)
    return ob

def ellipsoid(nm, c, r):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=128, v_segments=64, radius=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x * r[0] + c[0], v.co.y * r[1] + c[1], v.co.z * r[2] + c[2]))
    return link(nm, bm)

def cylinder(nm, c, radius, depth):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=128, radius1=radius, radius2=radius, depth=depth)
    for v in bm.verts:
        v.co += Vector(c)
    return link(nm, bm)

def nose(nm):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=64, radius1=0.022, radius2=0.002, depth=0.06)
    for v in bm.verts:
        x, y, z = v.co
        v.co = Vector((x * 0.8, -z - 0.105, y * 0.9 + 0.135))  # axis along -Y, tip out of the face
    return link(nm, bm)

PARTS = [
    ellipsoid('Skull', (0, 0.0, 0.17), (0.088, 0.108, 0.112)),
    ellipsoid('Jaw', (0, -0.025, 0.095), (0.068, 0.078, 0.07)),
    ellipsoid('Chin', (0, -0.075, 0.062), (0.03, 0.025, 0.022)),
    ellipsoid('EarL', (0.084, 0.012, 0.158), (0.018, 0.03, 0.042)),
    ellipsoid('EarR', (-0.084, 0.012, 0.158), (0.018, 0.03, 0.042)),
    cylinder('Neck', (0, 0.015, 0.03), 0.042, 0.08),
    nose('Nose'),
]

def bvh_of(obs):
    verts, polys, off = [], [], 0
    for ob in obs:
        verts += [tuple(ob.matrix_world @ v.co) for v in ob.data.vertices]
        polys += [tuple(i + off for i in p.vertices) for p in ob.data.polygons]
        off += len(ob.data.vertices)
    return BVHTree.FromPolygons(verts, polys)

ALL = bvh_of(PARTS)
EACH = [bvh_of([p]) for p in PARTS]

# ---------------------------------------------------------------------------- silhouettes
def silhouette(view):
    """Front: rows z high to low, columns x from -half to +half, ray along +Y from the face side.
    Canonical left side (camera at +X): rows z high to low, columns y from -half (face) to +half (back), ray along -X.
    Top (camera above): rows y from +half (back of the head, app -Z) to -half (face, app +Z),
    columns x from -half to +half, ray along -Z. This is the app's top view: image top is the back."""
    n = IMAGE_SIZE
    px = 2 * HALF / n
    runs = []
    count = 0
    for r in range(n):
        z = Z_CENTER + HALF - (r + 0.5) * px
        ty = HALF - (r + 0.5) * px
        row, start = [], -1
        for c in range(n):
            h = -HALF + (c + 0.5) * px
            if view == 'front':
                hit = ALL.ray_cast(Vector((h, -1.0, z)), Vector((0, 1, 0)), 2.0)[0] is not None
            elif view == 'side':
                hit = ALL.ray_cast(Vector((1.0, h, z)), Vector((-1, 0, 0)), 2.0)[0] is not None
            else:
                hit = ALL.ray_cast(Vector((h, ty, 2.0)), Vector((0, 0, -1)), 4.0)[0] is not None
            if hit and start < 0:
                start = c
            if not hit and start >= 0:
                row.append([start, c - start]); start = -1
            count += hit
        if start >= 0:
            row.append([start, n - start])
        runs.append(row)
    return runs, count

def inside_intervals(origin, direction, bvh, max_hits=16):
    """Distances along the ray where it enters and leaves one closed object."""
    hits, o, travelled = [], Vector(origin), 0.0
    for _ in range(max_hits):
        loc, nrm, idx, dist = bvh.ray_cast(o, direction, 4.0)
        if loc is None:
            break
        travelled += dist
        hits.append(travelled)
        o = loc + direction * 1e-7
        travelled += 1e-7
    return [(hits[i], hits[i + 1]) for i in range(0, len(hits) - 1, 2)]

def union(intervals):
    out = []
    for a, b in sorted(intervals):
        if out and a <= out[-1][1]:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out

def ground_truth():
    """For a 256 x 256 raster of (x, z) column centres over the same window, the inside intervals in
    Blender y. Rays start at y = -1 and travel along +Y."""
    n = GT_COLUMNS
    px = 2 * HALF / n
    cols = []
    for r in range(n):
        z = Z_CENTER + HALF - (r + 0.5) * px
        row = []
        for c in range(n):
            x = -HALF + (c + 0.5) * px
            iv = []
            for b in EACH:
                iv += inside_intervals((x, -1.0, z), Vector((0, 1, 0)), b)
            row.append([[round(-1.0 + a, 6), round(-1.0 + bb, 6)] for a, bb in union(iv)])
        cols.append(row)
    return cols

t0 = time.time()
front, front_px = silhouette('front')
t1 = time.time()
side, side_px = silhouette('side')
top, top_px = silhouette('top')
t2 = time.time()
gt = ground_truth()
t3 = time.time()

data = {
    'version': VERSION,
    'note': 'Generated by tools/blender/make-head-fixture.py. Do not edit by hand.',
    'blender': bpy.app.version_string,
    'imageSize': IMAGE_SIZE,
    'window': {'half': HALF, 'zCenter': Z_CENTER, 'units': 'Blender units'},
    'axes': 'Blender Z-up, face toward -Y. app (x, y, z) = Blender (x, z, -y).',
    'front': {'rows': front, 'pixels': front_px, 'meaning': 'rows top to bottom = Blender z high to low; columns = Blender x from -half to +half'},
    'side': {'rows': side, 'pixels': side_px, 'meaning': 'canonical left-side view: camera at +X; columns = Blender y from -half (face) to +half (back)'},
    'top': {'rows': top, 'pixels': top_px, 'meaning': 'top view: camera above; rows = Blender y from +half (back) to -half (face); columns = Blender x from -half to +half'},
    'groundTruth': {'columns': GT_COLUMNS, 'rows': gt, 'meaning': 'per (row = z high to low, column = x from -half), inside intervals in Blender y'},
    'parts': [p.name for p in PARTS],
}
os.makedirs(os.path.dirname(OUT_JSON), exist_ok=True)
with open(OUT_JSON, 'w') as f:
    json.dump(data, f, separators=(',', ':'))

# Export the model itself, for the record. Written directly from the mesh data (Blender Z-up
# coordinates, one object per part), so it does not depend on selection or the active view layer.
os.makedirs(os.path.dirname(OUT_OBJ), exist_ok=True)
with open(OUT_OBJ, 'w', newline='\n') as f:
    f.write('# Solid Sketch Blender head fixture model, Blender Z-up, face toward -Y\n')
    base = 1
    for ob in PARTS:
        f.write('o %s\n' % ob.name)
        for v in ob.data.vertices:
            w = ob.matrix_world @ v.co
            f.write('v %.6f %.6f %.6f\n' % (w.x, w.y, w.z))
        for p in ob.data.polygons:
            f.write('f ' + ' '.join(str(i + base) for i in p.vertices) + '\n')
        base += len(ob.data.vertices)

print('front px', front_px, 'side px', side_px, 'top px', top_px)
print('times: front %.1fs side %.1fs gt %.1fs' % (t1 - t0, t2 - t1, t3 - t2))
print('json bytes', os.path.getsize(OUT_JSON), 'obj bytes', os.path.getsize(OUT_OBJ))
