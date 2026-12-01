"""
Reference preparation for the quality harness (spec reconstruction-quality, task Q1, requirement R3.2).
Development aid only. Run in Blender 5.2, headless:
    blender --background --factory-startup --python tools/blender/make-reference-union.py
For each docs/fixtures/blender-<name>-model.obj (Blender Z-up coordinates, as written by make-shape-fixtures.py):
- reads every part ("o" line) into its own mesh, with no axis conversion;
- checks each part: closed (every edge in exactly two faces) and outward oriented (positive volume);
- measures how the parts overlap: pairwise exact intersection volume, and the sum of part volumes against
  the volume of the union;
- builds the boundary of the exact union with the Boolean modifier (Exact solver), one part after the other.
  Holes and separate parts stay as they are: no remesh, no fill, no merging of unrelated parts. The only
  other operation is triangulating the faces, which does not move any point of the surface;
- writes docs/fixtures/blender-<name>-model-union.obj beside the original (only where the shape has more than
  one part) and docs/kiro-workflows/reconstruction-quality/task-Q1/reference-union-report.json.
"""

import bpy, bmesh, json, os, time

REPO = os.environ.get(
    "SOLID_SKETCH_REPO",
    r"C:\Users\ramsi\OneDrive\Documents\Github Projects\solid-sketch",
)
NAMES = ["head", "torso", "bottle", "mug", "crate", "chair"]
OVERLAP_EPS = 1e-12  # cubic metres; the smallest part is about 1e-6


def read_parts(path):
    parts, name, allv, cur_faces = [], None, [], []
    for line in open(path):
        t = line.split()
        if not t or t[0] == "#":
            continue
        if t[0] == "o":
            if name is not None:
                parts.append((name, cur_faces))
            name, cur_faces = t[1], []
        elif t[0] == "v":
            allv.append((float(t[1]), float(t[2]), float(t[3])))
        elif t[0] == "f":
            cur_faces.append([int(x.split("/")[0]) - 1 for x in t[1:]])
    parts.append((name, cur_faces))
    return allv, parts


def part_object(scene, name, allv, faces):
    used = sorted({i for f in faces for i in f})
    remap = {g: l for l, g in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata(
        [allv[i] for i in used], [], [[remap[i] for i in f] for f in faces]
    )
    me.update()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    return ob


def stats(me):
    bm = bmesh.new()
    bm.from_mesh(me)
    open_edges = sum(1 for e in bm.edges if len(e.link_faces) != 2)
    nonmanifold = sum(1 for e in bm.edges if len(e.link_faces) > 2)
    vol = bm.calc_volume(signed=True)
    area = sum(f.calc_area() for f in bm.faces)
    bm.free()
    return open_edges, nonmanifold, vol, area


def boolean(scene, a, b, op):
    """Exact boolean of two objects, returned as a new mesh. a and b are not changed."""
    m = a.modifiers.new("B", "BOOLEAN")
    m.operation, m.solver, m.object = op, "EXACT", b
    m.use_self = False
    m.use_hole_tolerant = False
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    me = bpy.data.meshes.new_from_object(a.evaluated_get(dg))
    a.modifiers.remove(m)
    return me


def bbox(ob):
    xs = [v.co for v in ob.data.vertices]
    return [min(c[i] for c in xs) for i in range(3)], [
        max(c[i] for c in xs) for i in range(3)
    ]


def components_and_genus(me):
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table(); bm.edges.index_update(); bm.faces.index_update()
    seen, comps = set(), []
    for v in bm.verts:
        if v.index in seen:
            continue
        stack, vs = [v], set()
        while stack:
            u = stack.pop()
            if u.index in vs:
                continue
            vs.add(u.index)
            stack.extend(e.other_vert(u) for e in u.link_edges)
        seen |= vs
        es = {e.index for u in vs for e in bm.verts[u].link_edges}
        fs = {f.index for u in vs for f in bm.verts[u].link_faces}
        chi = len(vs) - len(es) + len(fs)
        comps.append(
            {"vertices": len(vs), "euler": chi, "genus": (2 - chi) // 2}
        )
    bm.free()
    return comps


report = {
    "blender": bpy.app.version_string,
    "steps": [
        "Read each part of the OBJ into its own mesh, no axis conversion.",
        "Check each part: every edge in exactly two faces; signed volume positive.",
        "Measure pairwise overlap with the exact Boolean (Intersect) on every pair whose bounding boxes touch.",
        "Union the parts one after the other with the Boolean modifier (Union, Exact solver, use_self off).",
        "Triangulate (beauty), which moves no point of the surface; write the OBJ, 6 decimals.",
    ],
    "shapes": {},
}
for name in NAMES:
    t0 = time.time()
    path = os.path.join(
        REPO, "docs", "fixtures", "blender-%s-model.obj" % name
    )
    allv, parts = read_parts(path)
    scene = (
        bpy.context.scene
    )  # background mode has no window; emptied after each shape
    obs = [part_object(scene, n, allv, f) for n, f in parts]
    info = {"parts": []}
    for ob in obs:
        open_edges, nonmanifold, vol, area = stats(ob.data)
        info["parts"].append(
            {
                "name": ob.name,
                "faces": len(ob.data.polygons),
                "openEdges": open_edges,
                "nonManifoldEdges": nonmanifold,
                "volume": vol,
                "area": area,
                "closed": open_edges == 0,
            }
        )
    pairs = []
    boxes = [bbox(o) for o in obs]
    for i in range(len(obs)):
        for j in range(i + 1, len(obs)):
            lo_i, hi_i = boxes[i]
            lo_j, hi_j = boxes[j]
            if any(
                hi_i[k] < lo_j[k] - 1e-9 or hi_j[k] < lo_i[k] - 1e-9
                for k in range(3)
            ):
                continue
            me = boolean(scene, obs[i], obs[j], "INTERSECT")
            vol = stats(me)[2] if len(me.polygons) else 0.0
            bpy.data.meshes.remove(me)
            pairs.append(
                {"a": obs[i].name, "b": obs[j].name, "overlapVolume": vol}
            )
    info["pairs"] = pairs
    sum_vol = sum(p["volume"] for p in info["parts"])
    sum_area = sum(p["area"] for p in info["parts"])
    info["sumPartVolume"] = sum_vol
    info["overlapping"] = any(p["overlapVolume"] > OVERLAP_EPS for p in pairs)
    if len(obs) == 1:
        info["union"] = None
        info["note"] = "single closed part: the original is the reference"
    else:
        acc = bpy.data.objects.new("acc", obs[0].data.copy())
        scene.collection.objects.link(acc)
        for ob in obs[1:]:
            acc.data = boolean(scene, acc, ob, "UNION")
        bm = bmesh.new()
        bm.from_mesh(acc.data)
        bmesh.ops.triangulate(
            bm, faces=bm.faces[:], quad_method="BEAUTY", ngon_method="BEAUTY"
        )
        out = bpy.data.meshes.new("union")
        bm.to_mesh(out)
        bm.free()
        open_edges, nonmanifold, vol, area = stats(out)
        out_path = os.path.join(
            REPO, "docs", "fixtures", "blender-%s-model-union.obj" % name
        )
        with open(out_path, "w", newline="\n") as f:
            f.write(
                "# Solid Sketch reference: exact union of the parts of blender-%s-model.obj (Blender %s, Exact Boolean, triangulated). Blender Z-up, front toward -Y\n"
                % (name, bpy.app.version_string)
            )
            f.write("o Union\n")
            for v in out.vertices:
                f.write("v %.6f %.6f %.6f\n" % tuple(v.co))
            for p in out.polygons:
                f.write("f " + " ".join(str(i + 1) for i in p.vertices) + "\n")
        info["union"] = {
            "file": "docs/fixtures/blender-%s-model-union.obj" % name,
            "triangles": len(out.polygons),
            "openEdges": open_edges,
            "nonManifoldEdges": nonmanifold,
            "volume": vol,
            "area": area,
            "sumPartArea": sum_area,
            "components": components_and_genus(out),
        }
    for o in list(scene.collection.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    info["seconds"] = round(time.time() - t0, 1)
    report["shapes"][name] = info
    print(
        name,
        json.dumps(
            {k: v for k, v in info.items() if k not in ("parts", "pairs")},
            default=str,
        )[:600],
        flush=True,
    )

out_dir = os.path.join(
    REPO, "docs", "kiro-workflows", "reconstruction-quality", "task-Q1"
)
os.makedirs(out_dir, exist_ok=True)
with open(os.path.join(out_dir, "reference-union-report.json"), "w") as f:
    json.dump(report, f, indent=1)
print("done")
