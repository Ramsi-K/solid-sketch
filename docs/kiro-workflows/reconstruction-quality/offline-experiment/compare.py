import json
from pathlib import Path
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, label
from skimage.measure import marching_cubes
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection

P=Path(__file__).parent
OUT=P.parents[1]/'outputs'
OUT.mkdir(exist_ok=True)
results=[]
meshes={}
def measure(a,truth,hull):
    both=np.count_nonzero(a&truth); extra=np.count_nonzero(a&~truth); missing=np.count_nonzero(truth&~a)
    proj=[]
    for axis in range(3):
        ref=hull.any(axis=axis); got=a.any(axis=axis)
        proj.append(float(np.count_nonzero(ref^got)/max(1,np.count_nonzero(ref))))
    return dict(iou=round(both/max(1,both+extra+missing),4),extra_pct=round(100*extra/truth.sum(),2),missing_pct=round(100*missing/truth.sum(),2),projection_change_pct=round(100*max(proj),2),components=int(label(a)[1]))
def surface(field,spacing,size):
    v,f,_,_=marching_cubes(field,level=0,spacing=spacing,allow_degenerate=False)
    # Input has three empty padding cells; samples are voxel centres.
    v=v-np.array(spacing)*2.5-np.array([size['H'],size['D'],size['W']])/2
    return v[:,[2,1,0]], f  # x, depth, height for plotting
for name in ['torso','head','bottle','mug','crate','chair']:
    meta=json.loads((P/f'{name}-meta.json').read_text()); N=meta['N']; size=meta['size']
    load=lambda key:np.fromfile(P/f'{name}-{key}.bin',dtype=np.uint8).reshape(N,N,N).astype(bool)
    truth=load('truth'); hull=load('hull'); rounded=load('rounded'); adaptive=load('adaptive')
    spacing=np.array([size['H'],size['D'],size['W']])/N
    for key in ['hull','distance','rounded','adaptive']:
        a=load(key); results.append(dict(shape=name,method=key,**measure(a,truth,hull)))
    for key,occ in [('rounded',rounded),('adaptive',adaptive)]:
        a=np.pad(occ,3)
        field=distance_transform_edt(~a,sampling=spacing)-distance_transform_edt(a,sampling=spacing)
        for radius in [.004,.008,.016]:
            filtered=gaussian_filter(field,sigma=radius/spacing,mode='nearest')
            inside=filtered[3:-3,3:-3,3:-3]<0
            method=f'{key}-field-{radius}'
            results.append(dict(shape=name,method=method,**measure(inside,truth,hull)))
            if name in ['torso','head'] and radius in [.008,.016]:
                meshes[(name,method)]=surface(filtered,spacing,size)
    if name in ['torso','head']:
        for key in ['current-medium','current-distance']:
            m=json.loads((P/f'{name}-{key}.json').read_text())
            verts=np.array(m['vertices']).reshape(-1,3)
            meshes[(name,key)]=(verts[:,[0,2,1]],np.array(m['faces']).reshape(-1,3))
        a=np.pad(truth,3);field=distance_transform_edt(~a,sampling=spacing)-distance_transform_edt(a,sampling=spacing)
        meshes[(name,'truth')]=surface(field,spacing,size)
json.dump(results,open(OUT/'quality-experiment-results.json','w'),indent=2)
for r in results:
    if r['shape'] in ['torso','head'] or r['method'] in ['rounded','adaptive']:
        print(json.dumps(r))

def draw(ax,mesh,title,size):
    v,f=mesh;tri=v[f]
    normal=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]);normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-12)
    if np.einsum('ij,ij->',tri[:,0],np.cross(tri[:,1],tri[:,2]))<0:
        normal=-normal
    light=np.array([-.4,-.65,.65]);light/=np.linalg.norm(light)
    intensity=.55+.45*np.maximum(0,normal@light)
    colors=np.clip(np.array([.39,.64,.72])[None,:]*intensity[:,None],0,1)
    obj=Poly3DCollection(tri,facecolors=colors,edgecolors='none',linewidths=0,antialiaseds=False,rasterized=True,zsort='average');ax.add_collection3d(obj)
    ax.set(xlim=(-size['W']*.58,size['W']*.58),ylim=(-size['D']*.65,size['D']*.65),zlim=(-.56,.56))
    ax.set_box_aspect([size['W'],size['D'],1]);ax.view_init(elev=14,azim=-65);ax.set_axis_off();ax.set_title(title,fontsize=11,pad=0)
for name in ['torso','head']:
    size=json.loads((P/f'{name}-meta.json').read_text())['size']
    candidates=[('current-medium','Current: rounded + Medium'),('current-distance','Current: distance surface'),('rounded-field-0.008','Rounded volume + field smoothing'),('adaptive-field-0.008','Local depth + field smoothing'),('adaptive-field-0.016','Local depth + stronger field smoothing'),('truth','Known reference (sampled at 64)')]
    fig=plt.figure(figsize=(14,9),facecolor='#f4f2ed')
    for n,(key,title) in enumerate(candidates):
        ax=fig.add_subplot(2,3,n+1,projection='3d',facecolor='#f4f2ed');draw(ax,meshes[(name,key)],title,size)
    fig.suptitle(f'{name.title()}: geometry experiments at resolution 64',fontsize=18)
    fig.text(.5,.025,'Same camera and flat lighting throughout. Reference is for evaluation only; it is not an algorithm input.',ha='center',fontsize=10)
    fig.subplots_adjust(left=.01,right=.99,bottom=.06,top=.93,hspace=.05,wspace=.01)
    fig.savefig(OUT/f'{name}-quality-comparison.png',dpi=150);plt.close(fig)
print('Saved measurements and comparison images to',OUT)
validation=[]
for name in ['torso','head']:
    verts,faces=meshes[(name,'adaptive-field-0.016')]
    # Convert plotting x/depth/height to app x/height/depth.
    verts=verts[:,[0,2,1]]
    tri=verts[faces]
    if np.einsum('ij,ij->',tri[:,0],np.cross(tri[:,1],tri[:,2]))<0:
        faces=faces[:,[0,2,1]]
    edges=np.sort(np.vstack([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]]),axis=1)
    _,counts=np.unique(edges,axis=0,return_counts=True)
    areas=np.linalg.norm(np.cross(verts[faces[:,1]]-verts[faces[:,0]],verts[faces[:,2]]-verts[faces[:,0]]),axis=1)/2
    validation.append(dict(shape=name,vertices=len(verts),triangles=len(faces),edges_not_shared_twice=int(np.sum(counts!=2)),zero_area_triangles=int(np.sum(areas<1e-12)),finite=bool(np.isfinite(verts).all())))
    with open(OUT/f'{name}-experimental-surface.obj','w') as f:
        f.write('# Experimental local-depth rounded reconstruction + signed-distance smoothing\n# Axes: X right, Y up, Z depth. Not integrated into app.\n')
        for v in verts:f.write('v %.7f %.7f %.7f\n'%tuple(v))
        for t in faces+1:f.write('f %d %d %d\n'%tuple(t))
json.dump(validation,open(OUT/'experimental-mesh-checks.json','w'),indent=2)
print('Mesh checks:',validation)
name='torso';size=json.loads((P/f'{name}-meta.json').read_text())['size']
fig=plt.figure(figsize=(14,6),facecolor='#f4f2ed')
for n,(key,title) in enumerate([('current-medium','Existing Rounded + Medium'),('current-distance','Existing Smooth (distance)'),('adaptive-field-0.016','Prototype: rounded + local depth + field smoothing')]):
    ax=fig.add_subplot(1,3,n+1,projection='3d',facecolor='#f4f2ed');draw(ax,meshes[(name,key)],title,size)
fig.suptitle('Actual geometry change — same resolution, camera and flat shading',fontsize=16)
fig.text(.5,.035,'Experimental result, not integrated into the app. No reference geometry was supplied to the reconstruction.',ha='center',fontsize=10)
fig.subplots_adjust(left=.005,right=.995,bottom=.08,top=.86,wspace=.01)
fig.savefig(OUT/'torso-before-after.png',dpi=150);plt.close(fig)
