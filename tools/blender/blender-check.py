# Blender development acceptance check (Spec 1, task 14, requirement R13). See tools/blender-check.md.
# Run inside Blender (for example through the Blender MCP) after `npm run check:blender-export`:
#   REPO = "C:/path/to/solid-sketch"; exec(open(REPO + "/tools/blender/blender-check.py").read())
# Works only in its own scene, SolidSketch_BlenderCheck, and switches the window back afterwards.
# The expected values are computed here from the fixture formulas in design section 6, written
# again in Python; nothing is taken from the app's TypeScript code or from the imported mesh.
import bpy, json, os, itertools, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

REPO = globals().get("REPO") or os.environ["SOLID_SKETCH_REPO"]
OUT = REPO + "/docs/kiro-workflows/reconstruction-core/blender-check"
OBJS = {
    "steps-three-view": OUT + "/steps-three-view.obj",
    "steps-two-view": OUT + "/steps-two-view.obj",
    "head-64": REPO + "/scratch/blender-check/head-64.obj",
}
HEAD_MODEL = REPO + "/docs/fixtures/blender-head-model.obj"
SCENE = "SolidSketch_BlenderCheck"
EPS = 1e-5

# --- 1. Importer settings, read from the installed Blender ------------------------------------
rna = bpy.ops.wm.obj_import.get_rna_type()
enum_ids = {
    p: [i.identifier for i in rna.properties[p].enum_items]
    for p in ("forward_axis", "up_axis")
}
FORWARD = next(i for i in enum_ids["forward_axis"] if i == "NEGATIVE_Z")
UP = next(i for i in enum_ids["up_axis"] if i == "Y")
settings = {
    "blender": bpy.app.version_string,
    "operator": "bpy.ops.wm.obj_import",
    "forward_axis": FORWARD,
    "up_axis": UP,
    "global_scale": 1.0,
    "use_split_objects": False,
    "use_split_groups": False,
    "validate_meshes": False,
    "enum_identifiers_found": enum_ids,
    "defaults_found": {
        p: rna.properties[p].default
        for p in ("forward_axis", "up_axis", "global_scale")
    },
}

# --- 2. A separate scene -----------------------------------------------------------------------
win = bpy.context.window
previous_scene = win.scene.name
if (
    previous_scene == SCENE
):  # an earlier run left the window here; never delete the shown scene
    win.scene = next(s for s in bpy.data.scenes if s.name != SCENE)
    previous_scene = win.scene.name
old = bpy.data.scenes.get(SCENE)
if old:
    for o in list(old.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.scenes.remove(old)
scene = bpy.data.scenes.new(SCENE)
win.scene = scene


def import_obj(path, name):
    before = set(bpy.data.objects)
    bpy.ops.wm.obj_import(
        filepath=path,
        forward_axis=FORWARD,
        up_axis=UP,
        global_scale=1.0,
        use_split_objects=False,
        use_split_groups=False,
        validate_meshes=False,
    )
    new = [o for o in bpy.data.objects if o not in before]
    assert len(new) == 1, f"{name}: expected one object, got {len(new)}"
    o = new[0]
    o.name = name
    return o


def world_verts(o):
    return [tuple(o.matrix_world @ v.co) for v in o.data.vertices]


def raw_obj_verts(path):
    out = []
    with open(path) as f:
        for line in f:
            if line.startswith("v "):
                out.append(tuple(float(t) for t in line.split()[1:4]))
    return out


def key(p):
    return tuple(round(c / 0.0005) for c in p)


def measure_axis_map(raw, blender):
    """Find the signed permutation M with blender[i] = M(raw[i]) by trying all 48. Measured, not assumed.
    Compares vertex by vertex (the importer keeps the file's vertex order), within 1e-5.
    """
    assert len(raw) == len(blender), "vertex count changed on import"
    found = []
    for perm in itertools.permutations(range(3)):
        for signs in itertools.product((1, -1), repeat=3):
            f = lambda p: tuple(signs[a] * p[perm[a]] for a in range(3))
            if all(
                max(abs(f(r)[a] - b[a]) for a in range(3)) < 1e-5
                for r, b in zip(raw, blender)
            ):
                found.append(
                    {
                        ax: ("-" if signs[a] < 0 else "+") + "xyz"[perm[a]]
                        for a, ax in enumerate("XYZ")
                    }
                )
    return found


def bounds(vs):
    lo = [min(v[a] for v in vs) for a in range(3)]
    hi = [max(v[a] for v in vs) for a in range(3)]
    return lo, hi


def r6(x):
    return [round(c, 6) for c in x]


# --- 3. Expected values for the stepped fixture (design section 6), in app coordinates ----------
N, S = 8, 1.0 / 8  # H = W = D = 1, voxel size 1/8, box centered on the origin


def occ_two(i, j, k):
    return (
        0 <= i < N
        and 0 <= j < N
        and 0 <= k < N
        and j <= i
        and (j < 4 or 7 - k <= 3)
    )


def occ_three(i, j, k):
    return occ_two(i, j, k) and not (i >= 6 and k >= 6)


def app_to_blender(p):  # the expected mapping, design section 12
    x, y, z = p
    return (x, -z, y)


def expected_corners(occ):
    """Lattice corners that touch at least one occupied and one empty cell (the boundary)."""
    out = set()
    for ci in range(N + 1):
        for cj in range(N + 1):
            for ck in range(N + 1):
                cells = [
                    occ(ci - a, cj - b, ck - c)
                    for a in (0, 1)
                    for b in (0, 1)
                    for c in (0, 1)
                ]
                if any(cells) and not all(cells):
                    out.add((-0.5 + ci * S, -0.5 + cj * S, -0.5 + ck * S))
    return out


LANDMARKS = {
    "steps-three-view": {
        "lowest back-left corner": (-0.5, -0.5, -0.5),
        "top of the stair, front-right corner (stops at the notch)": (
            0.5,
            0.5,
            0.25,
        ),
        "inner corner of the L-step, right side": (0.5, 0.0, 0.0),
        "inner corner of the top-view notch, bottom": (0.25, -0.5, 0.25),
    },
    "steps-two-view": {
        "lowest back-left corner": (-0.5, -0.5, -0.5),
        "top of the stair, front-right corner": (0.5, 0.5, 0.5),
        "inner corner of the L-step, right side": (0.5, 0.0, 0.0),
    },
}


def world_bvh(o):
    # The importer keeps the mesh data in OBJ coordinates and puts the axis change in the object's
    # rotation, so the tree is built from world-space vertices (BVHTree.FromObject is local space).
    return BVHTree.FromPolygons(
        world_verts(o), [tuple(p.vertices) for p in o.data.polygons]
    )


def inside_count(bvh, point):
    """Ray parity: number of surface hits along a slanted ray from the point (avoids grazing edges)."""
    d = Vector((0.31, 0.47, 0.83)).normalized()
    p, hits = Vector(point), 0
    while True:
        loc, _n, _i, _dist = bvh.ray_cast(p, d)
        if loc is None:
            return hits
        hits += 1
        p = loc + d * 1e-6


results = {"settings": settings, "scene": SCENE, "objects": {}}

# --- 4. Stepped fixture -------------------------------------------------------------------------
for name, occ in (
    ("steps-three-view", occ_three),
    ("steps-two-view", occ_two),
):
    o = import_obj(OBJS[name], name)
    bv = world_verts(o)
    raw = raw_obj_verts(OBJS[name])
    lo, hi = bounds(bv)
    dims = [hi[a] - lo[a] for a in range(3)]
    exp_set = {key(app_to_blender(p)) for p in expected_corners(occ)}
    got_set = {key(p) for p in bv}
    # occupancy measured in Blender at every voxel center, against the formula
    occ_mismatch = []
    bvh = world_bvh(o)
    for i in range(N):
        for j in range(N):
            for k in range(N):
                c = (
                    -0.5 + (i + 0.5) * S,
                    -0.5 + (j + 0.5) * S,
                    -0.5 + (k + 0.5) * S,
                )
                inside = inside_count(bvh, app_to_blender(c)) % 2 == 1
                if inside != occ(i, j, k):
                    occ_mismatch.append([i, j, k])
    lms = {}
    for lname, app_p in LANDMARKS[name].items():
        e = Vector(app_to_blender(app_p))
        nearest = min(bv, key=lambda v: (Vector(v) - e).length)
        dist = (Vector(nearest) - e).length
        lms[lname] = {
            "app": list(app_p),
            "expected_blender": r6(e),
            "measured_blender": r6(nearest),
            "distance": round(dist, 9),
            "within_one_voxel": dist <= S,
        }
    # axis directions, measured from features of the shape
    top = [v for v in bv if abs(v[2] - hi[2]) < EPS]
    upper = [v for v in bv if v[2] > EPS]
    axes = {
        "app +X -> Blender +X: the stair rises toward +X (x of the highest vertices)": r6(
            bounds(top)[0][:1] + bounds(top)[1][:1]
        ),
        "app +Y -> Blender +Z: the top of the stair is at max Z, the full-width base at min Z": [
            round(hi[2], 6),
            round(lo[2], 6),
        ],
        "app +Z -> Blender -Y: the upper half of the L-step sits on the front, y range above the step": r6(
            [bounds(upper)[0][1], bounds(upper)[1][1]]
        ),
    }
    if name == "steps-three-view":
        notch = (
            0.4375,
            -0.4375,
            -0.4375,
        )  # center of voxel i=7, j=0, k=7 in Blender coordinates
        axes[
            "notch at app +X +Z -> Blender +X -Y: voxel center (0.4375, -0.4375, -0.4375) is empty"
        ] = (inside_count(bvh, notch) % 2 == 0)
    results["objects"][name] = {
        "file": os.path.relpath(OBJS[name], REPO).replace("\\", "/"),
        "vertices": len(bv),
        "triangles": len(o.data.polygons),
        "dimensions_measured": r6(dims),
        "dimensions_expected": [1.0, 1.0, 1.0],
        "bounds_measured": [r6(lo), r6(hi)],
        "bounds_expected": [[-0.5, -0.5, -0.5], [0.5, 0.5, 0.5]],
        "object_dimensions_property": r6(o.dimensions),
        "object_rotation_euler_degrees": r6(
            [round(math.degrees(a), 6) for a in o.rotation_euler]
        ),
        "axis_map_measured_raw_obj_to_blender": measure_axis_map(raw, bv),
        "axis_map_expected": {"X": "+x", "Y": "-z", "Z": "+y"},
        "vertex_set_expected": len(exp_set),
        "vertex_set_equal": exp_set == got_set,
        "vertices_missing": len(exp_set - got_set),
        "vertices_extra": len(got_set - exp_set),
        "occupancy_mismatches": occ_mismatch,
        "axis_directions": axes,
        "landmarks": lms,
    }

# --- 5. Blender head: the exported mesh against its own model's bounds ---------------------------
model = raw_obj_verts(HEAD_MODEL)  # Blender Z-up already, front toward -Y
mlo, mhi = bounds(model)
mh = mhi[2] - mlo[2]
mcen = [(mlo[a] + mhi[a]) / 2 for a in range(3)]
norm = lambda p: tuple(
    (p[a] - mcen[a]) / mh for a in range(3)
)  # model scaled to height 1, centered
nm = [norm(p) for p in model]
o = import_obj(OBJS["head-64"], "head-64")
bv = world_verts(o)
lo, hi = bounds(bv)
dims = [hi[a] - lo[a] for a in range(3)]
exp_dims = [(mhi[a] - mlo[a]) / mh for a in range(3)]
voxel = [d / 64 for d in exp_dims]


def extreme(vs, axis, sign):
    v = (max if sign > 0 else min)(vs, key=lambda p: p[axis])
    return r6(v)


nose_model = extreme(
    nm, 1, -1
)  # the most forward point of the model (toward -Y)
front_band = [
    v for v in bv if v[1] < lo[1] + voxel[1] + EPS
]  # the hull's front-most layer
nose_hull_z = [min(v[2] for v in front_band), max(v[2] for v in front_band)]


def band_z(vs, axis, sign, width):
    """z range of the vertices within `width` of the extreme along `axis` (sign -1: min side)."""
    edge = (max if sign > 0 else min)(p[axis] for p in vs)
    sel = [p for p in vs if abs(p[axis] - edge) <= width + EPS]
    return r6([min(p[2] for p in sel), max(p[2] for p in sel)])


# Front (-Y) and back (+Y) layers: the model's nose band and skull-back band against the hull's.
# If the Y axis were flipped, the hull's front layer would be the back of the skull.
# The hull's outer voxel layer is kept where the model reaches its voxel centers, half a voxel in, so
# the model band is half a voxel wide. The middles are compared; the ends are recorded.
layers = {}
for label, sign in (("front -Y", -1), ("back +Y", 1)):
    m = band_z(nm, 1, sign, voxel[1] / 2)
    h = band_z(bv, 1, sign, voxel[1])
    mid_m, mid_h = (m[0] + m[1]) / 2, (h[0] + h[1]) / 2
    layers[label] = {
        "model_z_range": m,
        "hull_z_range": h,
        "middle_difference_in_voxels": round(abs(mid_m - mid_h) / voxel[2], 3),
        "middle_within_one_voxel": abs(mid_m - mid_h) <= voxel[2],
    }
layers["front is lower than back (nose below the skull's back)"] = (
    layers["front -Y"]["hull_z_range"][1]
    < layers["back +Y"]["hull_z_range"][0]
)
results["objects"]["head-64"] = {
    "file": "scratch/blender-check/head-64.obj (regenerated by npm run check:blender-export)",
    "model": os.path.relpath(HEAD_MODEL, REPO).replace("\\", "/"),
    "model_bounds_blender_units": [r6(mlo), r6(mhi)],
    "vertices": len(bv),
    "triangles": len(o.data.polygons),
    "dimensions_measured": r6(dims),
    "dimensions_expected_from_model": r6(exp_dims),
    "dimension_error_in_voxels": [
        round(abs(dims[a] - exp_dims[a]) / voxel[a], 3) for a in range(3)
    ],
    "bounds_measured": [r6(lo), r6(hi)],
    "object_rotation_euler_degrees": r6(
        [math.degrees(a) for a in o.rotation_euler]
    ),
    "axis_map_measured_raw_obj_to_blender": measure_axis_map(
        raw_obj_verts(OBJS["head-64"]), bv
    ),
    "nose": {
        "model_front_most_point_normalized": nose_model,
        "hull_front_layer_z_range": r6(nose_hull_z),
        "model_nose_z_inside_hull_front_layer": nose_hull_z[0] - voxel[2]
        <= nose_model[2]
        <= nose_hull_z[1] + voxel[2],
    },
    "front_and_back_layers": layers,
    "voxel_size": r6(voxel),
}

with open(OUT + "/results.json", "w") as f:
    json.dump(results, f, indent=2)
results["previous_scene"] = previous_scene
for n, v in results["objects"].items():
    short = {
        k: v[k]
        for k in v
        if k not in ("occupancy_mismatches", "file", "model")
    }
    if "occupancy_mismatches" in v:
        short["occupancy_mismatch_count"] = len(v["occupancy_mismatches"])
    print(n, json.dumps(short))
# The window stays on the check scene for screenshots. Switch back with:
#   bpy.context.window.scene = bpy.data.scenes[PREVIOUS_SCENE]
PREVIOUS_SCENE = previous_scene
print("previous scene:", previous_scene)
