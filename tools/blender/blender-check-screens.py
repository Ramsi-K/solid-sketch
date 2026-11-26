# Screenshots for the Blender check (task 14). Run after blender-check.py, in the same Blender:
#   REPO = "C:/path/to/solid-sketch"; exec(open(REPO + "/tools/blender/blender-check-screens.py").read())
# Renders the objects of SolidSketch_BlenderCheck one at a time with an orthographic camera and the
# Workbench engine. Views are named from Blender's side: front looks along +Y (from -Y), right looks
# along -X (from +X, the app's canonical left-side view), top looks down -Z.
import bpy, math, os
from mathutils import Vector

REPO = globals().get("REPO") or os.environ["SOLID_SKETCH_REPO"]
OUT = (
    REPO + "/docs/kiro-workflows/reconstruction-core/blender-check/screenshots"
)
os.makedirs(OUT, exist_ok=True)
scene = bpy.data.scenes["SolidSketch_BlenderCheck"]

# The engine enum lists only BLENDER_EEVEE here (it under-reports); the assignment itself is the
# check, and its TypeError message would list the valid engines.
try:
    scene.render.engine = "BLENDER_WORKBENCH"
except TypeError as e:
    raise RuntimeError(f"Workbench engine not available: {e}")
scene.render.resolution_x = scene.render.resolution_y = 640
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
shading = scene.display.shading
shading.light = "STUDIO"
shading.color_type = "SINGLE"
shading.single_color = (0.75, 0.75, 0.78)
shading.show_object_outline = True
shading.show_cavity = True
shading.cavity_type = "WORLD"
scene.display.shading.show_xray = False

cam_data = bpy.data.cameras.get("CheckCamera") or bpy.data.cameras.new(
    "CheckCamera"
)
cam_data.type = "ORTHO"
cam = scene.objects.get("CheckCamera")
if cam is None:
    cam = bpy.data.objects.new("CheckCamera", cam_data)
    scene.collection.objects.link(cam)
scene.camera = cam

VIEWS = {  # direction from the object toward the camera
    "front": Vector((0, -1, 0)),
    "right": Vector((1, 0, 0)),
    "top": Vector((0, 0, 1)),
    "three-quarter": Vector((1, -1, 0.8)).normalized(),
}
SHOTS = {
    "steps-three-view": ["front", "right", "top", "three-quarter"],
    "steps-two-view": ["front", "right", "top", "three-quarter"],
    "head-64": ["front", "right", "top", "three-quarter"],
}
meshes = [o for o in scene.objects if o.type == "MESH"]
written = []
for name, views in SHOTS.items():
    target = scene.objects[name]
    for o in meshes:
        o.hide_render = o is not target
    corners = [target.matrix_world @ Vector(c) for c in target.bound_box]
    center = sum(corners, Vector()) / 8
    radius = max((c - center).length for c in corners)
    cam_data.ortho_scale = 2.3 * radius
    for view in views:
        d = VIEWS[view]
        cam.location = center + d * 5
        # Explicit rotations for the axis views (top: image up is Blender +Y, the back).
        fixed = {"front": (90, 0, 0), "right": (90, 0, 90), "top": (0, 0, 0)}
        if view in fixed:
            cam.rotation_euler = [math.radians(a) for a in fixed[view]]
        else:
            cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
        path = f"{OUT}/{name}-{view}.png"
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True, scene=scene.name)
        written.append(os.path.relpath(path, REPO).replace("\\", "/"))
for o in meshes:
    o.hide_render = False
print("\n".join(written))
