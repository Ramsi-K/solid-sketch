import bpy, sys, json
p = sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
print('DEF', bpy.ops.wm.obj_import.get_rna_type().properties['forward_axis'].default, bpy.ops.wm.obj_import.get_rna_type().properties['up_axis'].default); bpy.ops.wm.obj_import(filepath=p, forward_axis='NEGATIVE_Z', up_axis='Y')
o = bpy.context.selected_objects[0]
o.name = 'SolidSketch_torso-128'
bpy.context.scene.name = 'SolidSketch_torso-128'
import mathutils
d = o.dimensions
me = o.data
import bmesh
bm = bmesh.new(); bm.from_mesh(me)
nm = sum(1 for e in bm.edges if not e.is_manifold)
ws=[o.matrix_world @ v.co for v in me.vertices]; wb=[round(max(w[i] for w in ws)-min(w[i] for w in ws),4) for i in range(3)]; wmin=[round(min(w[i] for w in ws),4) for i in range(3)]; print('WORLD', wb, wmin)
print('Q7RESULT', json.dumps({'scene': bpy.context.scene.name, 'obj': o.name, 'verts': len(me.vertices), 'tris': len(me.polygons), 'dims_blender_zup': [round(x,4) for x in d], 'nonmanifold_edges': nm, 'volume': round(bm.calc_volume(),5)}))
