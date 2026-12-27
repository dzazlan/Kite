"""The player's kite, made ready for the game from a detailed model of a kite with a front tube, three struts and a canopy.

  blender -b -P build_kite.py -- <model.glb> <out dir>        or, without Blender: pip install bpy numpy, then python build_kite.py -- ...

It joins and reduces the parts, gives them their real size, and lays the picture coordinates along the wing (u from tip to tip, v from the front to the back edge),
so that the print is drawn by the game (world/player/kite.js) and colours can be changed there. The model's own pictures and brand names are not used.
Frame of the result: x across, y away from the rider, z where it flies; metres. The places where the lines are tied are small empty nodes: Front_L, Front_R (the knots), Front_L1..3 on the front tube, Back_L, Back_R at the wing tips."""
import bpy,bmesh,sys,os,numpy as np
from mathutils import Vector
SRC,OUT=sys.argv[sys.argv.index('--')+1:][:2];os.makedirs(OUT,exist_ok=True)

# ---- to be tuned
AREA=9.                                                   # m2 of cloth, measured along the bow; the game makes it larger or smaller from there
PARTS={'Canopy':('Spi',3400),'Struts':('latte',900),'LeadingEdge':('Centrale',2600)}   # name here: how its name in the model begins, triangles
FRONT=(.30,.46,.62)                                       # where the bridle holds the front tube: shares of the way from the middle to the tip
KNOT=dict(inward=.80,below=.85,back=.30)                  # the knot of the bridle: its x as a share of the middle hold's, how far below the lowest hold and behind it (m)
PULL=.38                                                  # the lines pull at this share of the middle's chord behind the front edge: there is 0

bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=SRC);scene=bpy.context.scene
src=[o for o in bpy.data.objects if o.type=='MESH'];raw={}
for name,(start,_) in PARTS.items():
    o=next(o for o in src if o.name.startswith(start));p=np.array([o.matrix_world@v.co for v in o.data.vertices]);raw[name]=(np.stack([p[:,0],p[:,2],-p[:,1]],1),[list(f.vertices) for f in o.data.polygons])   # Blender's z is up; here y is
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
c=raw['Canopy'][0];mid=(c[:,0].min()+c[:,0].max())/2;half=(c[:,0].max()-c[:,0].min())/2;top=c[:,1].max()
for k in raw:raw[k][0][:]-=[mid,top-half,0]                # now 0 is the middle of the bow
def area(p,f):
    a=0
    for q in f:
        for i in range(1,len(q)-1):a+=np.linalg.norm(np.cross(p[q[i]]-p[q[0]],p[q[i+1]]-p[q[0]]))/2
    return a
p,f=raw['Canopy'];S=np.sqrt(AREA/area(p,f));print('scale',S.round(3),'span',(2*half*S).round(2))
for k in raw:raw[k][0][:]*=S
# ---- along the bow: the length of the cloth from the middle, by the angle at which a point is seen from the middle of the bow
p=raw['Canopy'][0];ang=lambda p:np.arctan2(p[:,0],p[:,1]);th=ang(p);B=np.linspace(-abs(th).max(),abs(th).max(),121);r=np.hypot(p[:,0],p[:,1]);near=lambda b,w=.05:np.abs(th-b)<w
rad=np.array([np.median(r[near(b)]) if near(b).any() else np.nan for b in B]);rad=np.interp(B,B[~np.isnan(rad)],rad[~np.isnan(rad)]);X,Y=np.sin(B)*rad,np.cos(B)*rad;s=np.concatenate([[0],np.cumsum(np.hypot(np.diff(X),np.diff(Y)))]);print('flat span',s[-1].round(2));s=s/s[-1]*2-1
along=lambda p:np.interp(ang(p),B,s)
a=along(p);A=np.linspace(-1,1,81);z=p[:,2];w=.03
edge=lambda f:np.convolve(np.pad(np.array([f(z[np.abs(a-q)<w]) for q in A]),2,'edge'),np.ones(5)/5,'valid')
lead,trail=edge(np.max),edge(np.min);print('chord',(lead-trail)[[0,10,20,40,60,70,80]].round(2))
O=lead[40]-PULL*(lead[40]-trail[40]);lead-=O;trail-=O
for k in raw:raw[k][0][:,2]-=O
# ---- the parts
mats={n:bpy.data.materials.new(n) for n in PARTS};made=[]
for name,(_,tris) in PARTS.items():
    p,f=raw[name];m=bpy.data.meshes.new(name);m.from_pydata(np.stack([p[:,0],-p[:,2],p[:,1]],1).tolist(),[],f);o=bpy.data.objects.new(name,m);scene.collection.objects.link(o);b=bmesh.new();b.from_mesh(m);bmesh.ops.remove_doubles(b,verts=b.verts,dist=2e-4);b.to_mesh(m);b.free()
    n=sum(len(q.vertices)-2 for q in m.polygons);d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,tris/n);d.use_symmetry=False;bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.modifier_apply(modifier='d')
    m=o.data;m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));v=np.array([x.co for x in m.vertices]);q=np.stack([v[:,0],v[:,2],-v[:,1]],1);u=along(q);t=(np.interp(u,A,lead)-q[:,2])/np.maximum(.05,np.interp(u,A,lead)-np.interp(u,A,trail))
    uv=m.uv_layers.new(name='along');li=np.zeros(len(m.loops),int);m.loops.foreach_get('vertex_index',li);uv.data.foreach_set('uv',np.stack([u*.5+.5,1-np.clip(t,0,1)],1)[li].ravel())   # glTF turns v round again
    m.materials.append(mats[name]);made.append(o);print(name,n,'to',sum(len(q.vertices)-2 for q in m.polygons),'low',q.min(0).round(2),'high',q.max(0).round(2))
# ---- where the lines are tied
T=raw['LeadingEdge'][0];tu=along(T)
def tube(a,into=True):   # the inner side of the front tube
    q=T[np.abs(tu-a)<.02];c=q.mean(0);n=np.array([c[0],c[1],0])/np.hypot(c[0],c[1]);k=(q@n)-(c@n);return c+n*(k.min() if into else 0)
def node(n,p):o=bpy.data.objects.new(n,None);o.location=(p[0],-p[2],p[1]);scene.collection.objects.link(o);made.append(o);print(n,np.round(p,2))
C=raw['Canopy'][0]
for g,side in((-1,'L'),(1,'R')):
    H=[tube(g*q) for q in FRONT]
    for i,q in enumerate(H):node(f'Front_{side}{i+1}',q)
    node(f'Front_{side}',(H[1][0]*KNOT['inward'],H[2][1]-KNOT['below'],H[1][2]-KNOT['back']))
    e=C[(g*C[:,0]>0)];low=e[e[:,1]<e[:,1].min()+.35];node(f'Back_{side}',low[low[:,2].argmin()])
bpy.ops.object.select_all(action='SELECT');bpy.ops.wm.save_as_mainfile(filepath=OUT+'/kite.blend')
bpy.ops.export_scene.gltf(filepath=OUT+'/kite.glb',export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_materials='PLACEHOLDER');print('kB',os.path.getsize(OUT+'/kite.glb')//1024)
