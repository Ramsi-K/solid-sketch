import bpy, json, pathlib
from mathutils.kdtree import KDTree
bpy.ops.wm.read_factory_settings(use_empty=True)
path=pathlib.Path('scratch/studio-check/head.obj').resolve()
bpy.ops.wm.obj_import(filepath=str(path),forward_axis='NEGATIVE_Z',up_axis='Y')
objects=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(objects)==1
obj=objects[0]
assert len(obj.data.vertices)>0 and len(obj.data.polygons)>0
points=[obj.matrix_world@v.co for v in obj.data.vertices]
bounds=[[min(p[i] for p in points),max(p[i] for p in points)] for i in range(3)]
result={'vertices':len(points),'triangles':len(obj.data.polygons),'bounds_blender':bounds,'dimensions':list(obj.dimensions)}
source=[]
for line in path.read_text().splitlines():
 if line.startswith('v '):
  x,y,z=map(float,line.split()[1:]);source.append((x,-z,y))
assert len(source)==len(points),'Vertex count changed during import'
tree=KDTree(len(source))
for i,p in enumerate(source): tree.insert(p,i)
tree.balance()
distances=[tree.find(p)[2] for p in points]
result['maximum_coordinate_error']=max(distances,default=0)
# Blender stores float32 coordinates and importer object rotation; allow numeric roundoff.
assert result['maximum_coordinate_error']<2e-6,'Imported coordinates differ'
pathlib.Path('scratch/studio-check/blender-result.json').write_text(json.dumps(result,indent=2))
print('STUDIO_BLENDER_PASS',json.dumps(result))

