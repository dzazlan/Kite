"""The player's rider from a ready-made rigged man: "Man Player" by RiverofCreative (sketchfab.com), CC BY 4.0.

  python import_man.py -- <man-player.glb> <a rider.glb built by build_rider.py> <out dir>

He is bent from his T pose into the grip pose, his weights are moved on to the bones of the game, shirt and shorts are dyed
and the drawing goes on the back. Feet and harness are taken from the rider built by build_rider.py (the man wears boots)."""
import bpy,bmesh,sys,os,math,numpy as np
from mathutils import Vector
from mathutils.kdtree import KDTree
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,HERE)
from export_rider import export
MAN,OLD,OUT=sys.argv[sys.argv.index('--')+1:][:3];os.makedirs(OUT,exist_ok=True)
# ---- to be tuned
HEIGHT=1.805
SHIRT,SHORTS='#1b1c20','#1b6fc4'
TAN=(.88,.79,.70)                     # times the colour of his skin
HAIR=(.45,.40,.38)                    # times the colour of his hair
TRIS=dict(arm=4700,hair=4700,nails=300,lash=300,head=5600)
ATLAS,CELL=2048,512

U=lambda v:np.asarray(v,float)/np.linalg.norm(v)
def rot(axis,a):
    x,y,z=U(axis);c,s=math.cos(a),math.sin(a);C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
def about(R,p):T=np.eye(4);T[:3,:3]=R;T[:3,3]=p-R@p;return T
def between(a,b):
    a,b=U(a),U(b);c=np.cross(a,b);s=np.linalg.norm(c)
    return np.eye(3) if s<1e-8 else rot(c,math.atan2(s,a@b))
ap=lambda T,p:T[:3,:3]@p+T[:3,3]
game=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1)      # Blender (z up, faces -y) to the game (y up, faces +z)
back=lambda v:(float(v[0]),float(-v[2]),float(v[1]))

def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=path)
def picture(m,socket):
    """the picture feeding a socket of the material, as floats, top row first"""
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED');l=bs.inputs[socket].links
    if not l:return None
    n=l[0].from_node
    if n.type=='NORMAL_MAP':n=n.inputs['Color'].links[0].from_node
    while n.type!='TEX_IMAGE':n=next(i for i in n.inputs if i.links).links[0].from_node
    w,h=n.image.size;b=np.zeros(w*h*4,np.float32);n.image.pixels.foreach_get(b);return b.reshape(h,w,4)[::-1].copy()

# ================= the feet and the harness of the rider so far
load(OLD)
old={}
for o in bpy.data.objects:
    if o.type=='MESH' and o.name.split('.')[0] in('Rider','Harness'):
        me=o.data;me.calc_loop_triangles();P=game(np.array([o.matrix_world@v.co for v in me.vertices]))
        uv=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
        old[o.name]=dict(P=P,T=np.array([t.vertices for t in me.loop_triangles]),UV=uv[np.array([t.loops for t in me.loop_triangles])],
            W=[{o.vertex_groups[g.group].name:g.weight for g in v.groups} for v in me.vertices])
m=bpy.data.objects['Harness'].data.materials[0]
OLDPIC={k:picture(m,k) for k in('Base Color','Normal','Roughness')}
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE')
OJ={b.name:game(np.array(rig.matrix_world@b.head_local)) for b in rig.data.bones}
OD={b.name:U(game(np.array(rig.matrix_world.to_3x3()@(b.tail_local-b.head_local)))) for b in rig.data.bones}

# ================= the man
load(MAN)
rig=next(o for o in bpy.data.objects if o.type=='ARMATURE');rig.data.pose_position='REST';bpy.context.view_layer.update()
def short(n):
    n=n.replace('CC_Base_','')
    if n.endswith('_scaleCompensation'):return None
    p=n.rsplit('_',1)
    return p[0] if len(p)==2 and p[1].isdigit() else n
B={};PARENT={}
for b in rig.data.bones:
    n=short(b.name)
    if not n:continue
    B[n]=np.array(rig.matrix_world@b.head_local);q=b.parent
    while q and not short(q.name):q=q.parent
    PARENT[n]=short(q.name) if q else None
NAMES=list(B)
KIND={'Std_Skin_Head':'head','Std_Skin_Body':'body','Std_Skin_Arm':'arm','Std_Skin_Leg':'leg','Std_Nails':'nails','Std_Eyelash':'lash',
      'Std_Eye_R':'eyeR','Std_Eye_L':'eyeL','T_shirt':'shirt','Classic_Shorts':'shorts','embed_hair_male':'hair'}
dg=bpy.context.evaluated_depsgraph_get();PARTS={};PIC={}
for o in bpy.data.objects:
    if o.type!='MESH' or not o.data.materials or o.data.materials[0].name not in KIND:continue
    k=KIND[o.data.materials[0].name];me=o.data;me.calc_loop_triangles()
    ev=o.evaluated_get(dg).to_mesh();P=np.array([o.matrix_world@v.co for v in ev.vertices]);assert len(P)==len(me.vertices)
    uv=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    W=np.zeros((len(P),len(NAMES)),np.float32)
    for v in me.vertices:
        for g in v.groups:
            n=short(o.vertex_groups[g.group].name)
            if n in B:W[v.index,NAMES.index(n)]+=g.weight
    W/=np.maximum(W.sum(1,keepdims=True),1e-9)
    PARTS[k]=dict(P=P,T=np.array([t.vertices for t in me.loop_triangles]),UV=uv[np.array([t.loops for t in me.loop_triangles])],W=W)
    mm=o.data.materials[0];PIC[k]={s:picture(mm,s) for s in('Base Color','Normal','Roughness')}
assert set(PARTS)==set(KIND.values()),set(KIND.values())-set(PARTS)

# ---- into metres of the game: soles at 0
top=max(p['P'][:,2].max() for p in PARTS.values());sole=B['L_Foot'][2]-.076;S=HEIGHT/(top-sole)
conv=lambda p:(game(p)-np.array([0,sole,0]))*S
for p in PARTS.values():p['P']=conv(p['P'])
B={n:conv(v) for n,v in B.items()}

# ---- the grip pose: T pose -> arms down, elbows and knees a little bent, fingers round the bar
Tm={};GRIP={};AX={};KN={}
def chain(n):
    s=n[0];side=n[2:]
    par=Tm[PARENT[n]] if PARENT[n] in Tm else np.eye(4)
    head=ap(par,B[n])
    def aim(child,target):   # turn this bone so that it points from its head to the child along target
        cur=par[:3,:3]@(B[child]-B[n]);return about(between(cur,target),head)@par
    if n[1:2]!='_':return par
    if side=='Upperarm':return aim(s+'_Forearm',OJ['LowerArm_'+s]-OJ['UpperArm_'+s])
    if side=='Forearm':return aim(s+'_Hand',OJ['Hand_'+s]-OJ['LowerArm_'+s])
    if side=='Thigh':return aim(s+'_Calf',OJ['LowerLeg_'+s]-OJ['UpperLeg_'+s])
    if side=='Calf':return aim(s+'_Foot',OJ['Foot_'+s]-OJ['LowerLeg_'+s])
    if side=='Foot':T=np.eye(4);T[:3,3]=head-B[n];return T    # the sole stays flat, the toes ahead
    return par
def frame(ax,fw):
    ax=U(ax);fw=U(fw-ax*(ax@fw));return np.stack([ax,fw,np.cross(ax,fw)],1)
order=[]
def visit(n):
    if n in order:return
    if PARENT[n]:visit(PARENT[n])
    order.append(n)
for n in NAMES:visit(n)
FINGERS=('Index','Mid','Ring','Pinky','Thumb')
for n in order:
    if any(f in n for f in FINGERS) and n[2:-1] in FINGERS:continue
    if n[1:]=='_Hand':continue
    Tm[n]=chain(n)
for s,g in(('L',1),('R',-1)):
    wr=B[s+'_Hand'];mcp={f:B[f'{s}_{f}1'] for f in FINGERS}
    ax=U(mcp['Pinky']-mcp['Index']);fw=U(mcp['Mid']-wr);n=U(np.cross(ax,fw));n=n if n[1]<0 else -n      # palms face down in a T pose
    fwp=U(fw-ax*(ax@fw));ax=U(ax-n*(ax@n));R={}
    tail={}
    for f in FINGERS:
        for j in(1,2):tail[f,j]=B[f'{s}_{f}{j+1}']
        tail[f,3]=B[f'{s}_{f}3']+(B[f'{s}_{f}3']-B[f'{s}_{f}2'])*.85
    def curl(f,angs,axis):
        T=np.eye(4)
        for j,a in enumerate(angs):
            b=f'{s}_{f}{j+1}';c=B[b];d=U(tail[f,j+1]-c);h=axis if np.cross(axis,d)@n>0 else -axis
            T=T@about(rot(h,math.radians(a)),c);R[b]=T.copy()
    for f,a in(('Index',(50,62,38)),('Mid',(54,64,38)),('Ring',(56,64,38)),('Pinky',(56,62,38))):curl(f,a,ax)
    c=B[f'{s}_Thumb1'];d=U(tail['Thumb',3]-c);want=U(n*.80+fwp*.42+ax*.28);h=U(np.cross(d,want));ang=math.acos(np.clip(d@want,-1,1));T=np.eye(4)
    for j,a in enumerate((ang*.62,ang*.30,ang*.30)):
        b=f'{s}_Thumb{j+1}';T=T@about(rot(h,a),B[b]);R[b]=T.copy()
    mid=np.mean([[B[f'{s}_{f}1']]+[ap(R[f'{s}_{f}{j}'],tail[f,j]) for j in(1,2,3)] for f in FINGERS[:4]],0)
    mm=[(mid[0]+mid[1])/2,(mid[1]+mid[2])/2,(mid[2]+mid[3])/2];Q=np.array([[p@fwp,p@n] for p in mm])
    C=np.linalg.solve(2*(Q[1:]-Q[0]),(Q[1:]**2).sum(1)-(Q[0]**2).sum());grip=fwp*C[0]+n*C[1]+ax*np.mean([p@ax for p in mm])
    # the hand as a whole: the bar through it, the knuckles ahead
    tax=OD['Grip_'+s];tfw=OD['Hand_'+s];Rh=frame(tax,tfw)@frame(ax,fwp).T
    par=Tm[s+'_Forearm'];head=ap(par,wr);H=about(np.eye(3),head);H[:3,:3]=Rh;H[:3,3]=head-Rh@wr
    Tm[s+'_Hand']=H
    for b,T in R.items():Tm[b]=H@T
    # the forearm turns with the hand, more the nearer the wrist, so that the wrist does not twist like a sweet paper
    axis=U(head-ap(par,B[s+'_Forearm']));D=Rh@par[:3,:3].T
    w=math.sqrt(max(0,1+np.trace(D)))/2;v=np.array([D[2,1]-D[1,2],D[0,2]-D[2,0],D[1,0]-D[0,1]])/max(4*w,1e-6)
    tw=2*math.atan2(v@axis,w);tw=(tw+math.pi)%(2*math.pi)-math.pi
    for b,k in(('ForearmTwist01',.35),('ForearmTwist02',.75),('ElbowShareBone',0)):
        n_=f'{s}_{b}'
        if n_ in B:Tm[n_]=about(rot(axis,tw*k),head)@par
    GRIP[s]=ap(H,grip);AX[s]=U(Rh@ax);KN[s]=U(Rh@fwp)
TM=np.stack([Tm.get(n,np.eye(4)) for n in NAMES])
for p in PARTS.values():
    P,W=p['P'],p['W'];M=np.einsum('vb,bij->vij',W,TM[:,:3,:]);p['P']=np.einsum('vij,vj->vi',M,np.c_[P,np.ones(len(P))])
J={n:ap(Tm.get(n,np.eye(4)),B[n]) for n in NAMES}

# ================= the bones of the game
def jt(n):return J[n]
hipY=(jt('L_Thigh')[1]+jt('R_Thigh')[1])/2
G=dict(Hips=np.array([0,hipY,jt('Waist')[2]]),Spine_02=jt('Spine01'),Chest=jt('Spine02'),Neck=jt('NeckTwist01'),Head=jt('Head'))
for s in'LR':G.update({f'UpperArm_{s}':jt(s+'_Upperarm'),f'LowerArm_{s}':jt(s+'_Forearm'),f'Hand_{s}':jt(s+'_Hand'),f'UpperLeg_{s}':jt(s+'_Thigh'),f'LowerLeg_{s}':jt(s+'_Calf'),f'Foot_{s}':jt(s+'_Foot')})
def target(n):
    s=n[0];side=n[2:]
    if n[1:2]=='_':
        if 'Upperarm' in side:return{f'UpperArm_{s}':1}
        if side.startswith('Forearm'):return{f'LowerArm_{s}':1}
        if side=='ElbowShareBone':return{f'UpperArm_{s}':.5,f'LowerArm_{s}':.5}
        if side=='Hand' or side[:-1] in FINGERS:return{f'Hand_{s}':1}
        if 'Thigh' in side:return{f'UpperLeg_{s}':1}
        if side.startswith('Calf'):return{f'LowerLeg_{s}':1}
        if side=='KneeShareBone':return{f'UpperLeg_{s}':.5,f'LowerLeg_{s}':.5}
        if side=='Foot' or 'Toe' in side:return{f'Foot_{s}':1}
        return{'Chest':1}                       # clavicle, ribs, breast
    if n in('Hip','Pelvis','BoneRoot','_rootJoint'):return{'Hips':1}
    if n=='Waist':return{'Hips':.35,'Spine_02':.65}
    if n=='Spine01':return{'Spine_02':1}
    if n=='Spine02':return{'Chest':1}
    if n.startswith('NeckTwist'):return{'Neck':1}
    q=n
    while q and q!='Head':q=PARENT.get(q)
    if q=='Head':return{'Head':1}
    return target(PARENT[n]) if PARENT.get(n) else {'Hips':1}
BONES=list(G);M=np.zeros((len(NAMES),len(BONES)),np.float32)
for i,n in enumerate(NAMES):
    for k,v in target(n).items():M[i,BONES.index(k)]=v
for p in PARTS.values():p['G']={b:(p['W']@M)[:,i] for i,b in enumerate(BONES)}
def between_bones(w):
    for a,b,c,k in [('Hips','Spine_02','Spine_01',.8),('Spine_02','Chest','Spine_03',.8)]+[(f'{a}_{s}',f'{b}_{s}',f'{c}_{s}',.9) for s in'LR' for a,b,c in(('UpperArm','LowerArm','Elbow'),('UpperLeg','LowerLeg','Knee'))]:
        m_=np.minimum(w[a],w[b])*k;w[a]=w[a]-m_;w[b]=w[b]-m_;w[c]=2*m_
    return w
for p in PARTS.values():p['G']=between_bones(p['G'])

def cut(p,keep):
    """only the triangles named stay"""
    T=p['T'][keep];used=np.unique(T);new=np.full(len(p['P']),-1);new[used]=np.arange(len(used))
    return dict(P=p['P'][used],T=new[T],UV=p['UV'][keep],G={k:v[used] for k,v in p['G'].items()})
def clip(p,h,above):
    """slices a part flat at height h and keeps one side: the open edge is then one clean ring"""
    P=list(p['P']);G={k:list(v) for k,v in p['G'].items()};T=[];UV=[];made={}
    s=1 if above else -1
    def point(a,b):
        k=(min(a,b),max(a,b));t=(h-P[k[0]][1])/(P[k[1]][1]-P[k[0]][1])
        if k not in made:
            made[k]=len(P);P.append(P[k[0]]+(P[k[1]]-P[k[0]])*t)
            for v in G.values():v.append(v[k[0]]+(v[k[1]]-v[k[0]])*t)
        return made[k],(t if a==k[0] else 1-t)
    for tri,uv in zip(p['T'],p['UV']):
        poly=[]
        for i in range(3):
            a,b=int(tri[i]),int(tri[(i+1)%3]);ia=s*(P[a][1]-h)>=0;ib=s*(P[b][1]-h)>=0
            if ia:poly.append((a,uv[i]))
            if ia!=ib:n,t=point(a,b);poly.append((n,uv[i]+(uv[(i+1)%3]-uv[i])*t))
        for i in range(1,len(poly)-1):
            T.append((poly[0][0],poly[i][0],poly[i+1][0]));UV.append((poly[0][1],poly[i][1],poly[i+1][1]))
    T=np.array(T);used=np.unique(T);new=np.full(len(P),-1);new[used]=np.arange(len(used))
    return dict(P=np.array(P)[used],T=new[T],UV=np.array(UV),G={k:np.array(v,np.float32)[used] for k,v in G.items()})
# ---- no legs under the ankle: the feet of the rider so far go there
LEG_CUT,FOOT_CUT=.14,.088
leg=PARTS['leg'];PARTS['leg']=clip(leg,LEG_CUT,True)
o_=old['Rider'];P,T=o_['P'],o_['T'];isfoot=(P[T][:,:,1]<.125).all(1)
foot=dict(P=P.copy(),T=T,UV=o_['UV'],G={b:np.array([w.get(b,0) for w in o_['W']],np.float32) for b in set(BONES)|{'Spine_01','Spine_03','Elbow_L','Elbow_R','Knee_L','Knee_R'}})
for s,g in(('L',1),('R',-1)):
    side=foot['P'][:,0]*g>0;foot['P'][side]+=(G['Foot_'+s]-OJ['Foot_'+s])*np.array([1,0,1])
PARTS['foot']=clip(cut(foot,(foot['P'][foot['T']][:,:,1]<.14).all(1)),FOOT_CUT,False)
# ---- sew each foot to its leg: a ring of skin from the lower rim of the leg to the upper rim of the foot
def rim(p,g,h):
    """the open edge at the ankle, as points round it: the longest one on that side"""
    P,T=p['P'],p['T'];key={};W=np.array([key.setdefault(tuple(np.round(v,4)),i) for i,v in enumerate(P)])
    n={}
    for t in W[T]:
        for a,b in((t[0],t[1]),(t[1],t[2]),(t[2],t[0])):e=(min(a,b),max(a,b));n[e]=n.get(e,0)+1
    pts=sorted({v for e,c in n.items() if c==1 for v in e if P[v,0]*g>0 and abs(P[v,1]-h)<2e-3})
    return np.array(pts)
def sew(leg_,foot_,g):
    a,b=rim(leg_,g,LEG_CUT),rim(foot_,g,FOOT_CUT);print('ankle rims',len(a),len(b));assert len(a)>5 and len(b)>5,(len(a),len(b))
    c=(leg_['P'][a].mean(0)+foot_['P'][b].mean(0))/2
    ang=lambda P:np.arctan2(P[:,0]-c[0],P[:,2]-c[2])
    a=a[np.argsort(ang(leg_['P'][a]))];b=b[np.argsort(ang(foot_['P'][b]))];aa,bb=ang(leg_['P'][a]),ang(foot_['P'][b])
    base=len(foot_['P']);V=list(a);foot_['P']=np.concatenate([foot_['P'],leg_['P'][a]])
    for k in foot_['G']:foot_['G'][k]=np.concatenate([foot_['G'][k],leg_['G'].get(k,np.zeros(len(leg_['P'])))[a]])
    for k in leg_['G']:
        if k not in foot_['G']:foot_['G'][k]=np.r_[np.zeros(base),leg_['G'][k][a]].astype(np.float32)
    uvof={}
    for t,u in zip(foot_['T'],foot_['UV']):
        for v,q in zip(t,u):uvof.setdefault(int(v),q)
    T=[];UV=[];i=j=0;na,nb=len(a),len(b)
    while i<na or j<nb:
        na_=aa[(i+1)%na]+(2*np.pi if i+1>=na else 0);nb_=bb[(j+1)%nb]+(2*np.pi if j+1>=nb else 0)
        if j>=nb or(i<na and na_<=nb_):T.append((base+i%na,b[j%nb],base+(i+1)%na));UV.append((uvof[int(b[j%nb])],)*3);i+=1
        else:T.append((base+i%na,b[j%nb],b[(j+1)%nb]));UV.append((uvof[int(b[j%nb])],)*3);j+=1
    foot_['T']=np.concatenate([foot_['T'],np.array(T)]);foot_['UV']=np.concatenate([foot_['UV'],np.array(UV)])
for g in(1,-1):sew(PARTS['leg'],PARTS['foot'],g)

# ---- the harness, made as wide as this man
h=old['Harness'];H=h['P'].copy()
def radius(V,ys,angles,zc):
    r=np.hypot(V[:,0],V[:,2]-zc);a=np.arctan2(V[:,0],V[:,2]-zc);out=np.zeros(len(ys))
    for i,(y,t) in enumerate(zip(ys,angles)):
        near=(np.abs(V[:,1]-y)<.05)&(np.abs((a-t+np.pi)%(2*np.pi)-np.pi)<.22)&(r<.24)
        out[i]=r[near].max() if near.any() else np.nan
    return out
torso=np.concatenate([PARTS['shirt']['P'],PARTS['shorts']['P']]);ob=old['Rider']['P']
zo=(H[:,2].max()+H[:,2].min())/2;band=torso[(np.abs(torso[:,1]-H[:,1].mean())<.04)&(np.abs(torso[:,0])<.1)];zn=(band[:,2].max()+band[:,2].min())/2
ang=np.arctan2(H[:,0],H[:,2]-zo);grid=np.linspace(-np.pi,np.pi,73);ym=H[:,1].mean()
d=radius(torso,np.full(73,ym),grid,zn)-radius(ob,np.full(73,ym),grid,zo);d=np.interp(grid,grid[~np.isnan(d)],d[~np.isnan(d)])
d=np.convolve(np.r_[d[-6:],d,d[:6]],np.ones(9)/9,'same')[6:-6]+.004
r=np.hypot(H[:,0],H[:,2]-zo)+np.interp(ang,grid,d);H[:,0]=r*np.sin(ang);H[:,2]=zn+r*np.cos(ang)
front=np.interp(0,grid,d);G_HOOK=OJ['Hook']+np.array([0,0,front+zn-zo])
PARTS['harness']=dict(P=H,T=h['T'],UV=h['UV'],G={b:np.array([w.get(b,0) for w in h['W']],np.float32) for b in{k for w in h['W'] for k in w}})
print('harness: front moved',round(float(front+zn-zo),3),'m')

# ================= Blender meshes, fewer triangles
def build(name,p):
    me=bpy.data.meshes.new(name);me.from_pydata([back(v) for v in p['P']],[],p['T'].tolist())
    assert len(me.polygons)==len(p['T']),(name,len(me.polygons),len(p['T']))
    uv=p['UV']-np.floor(p['UV'].mean(1,keepdims=True));uv=np.clip(uv,0,1)
    me.uv_layers.new(name='atlas').data.foreach_set('uv',uv.astype(np.float32).ravel())
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    for b,w in p['G'].items():
        idx=np.where(w>.004)[0]
        if len(idx):
            vg=o.vertex_groups.new(name=b)
            for i in idx:vg.add([int(i)],float(w[i]),'REPLACE')
    b=bmesh.new();b.from_mesh(me);bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-6 if name in('hair','lash') else 2e-5);b.to_mesh(me);b.free()
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));return o
def activate(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.select_set(True)
    bpy.context.view_layer.objects.active=o[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
OBJ={}
for k,p in PARTS.items():
    o=OBJ[k]=build(k,p);n=len(o.data.polygons)
    if TRIS.get(k,1e9)<n:
        m=o.modifiers.new('d','DECIMATE');m.ratio=TRIS[k]/n;m.use_collapse_triangulate=True;activate(o);bpy.ops.object.modifier_apply(modifier='d')
print('triangles',{k:len(o.data.polygons) for k,o in OBJ.items()},sum(len(o.data.polygons) for o in OBJ.values()))

# ================= one atlas: each picture gets its own square, nothing is packed anew
CELLS={k:(i%4,i//4,1) for i,k in enumerate(['head','body','arm','leg','nails','lash','eyeR','eyeL','shirt','shorts','hair'])}
CELLS['hair']=(0,3,1);CELLS['old']=(2,2,2)          # feet and harness share the picture of the rider so far (x, y from the lower left, size in squares)
cell=lambda k:CELLS['old' if k in('foot','harness') else k]
colour=np.zeros((ATLAS,ATLAS,4),np.float32);normal=np.zeros((ATLAS,ATLAS,3),np.float32)+np.array([.5,.5,1],np.float32);rough=np.zeros((ATLAS,ATLAS),np.float32)+.7
def fit(a,size):return np.asarray(Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).resize((size,size),Image.LANCZOS)).astype(np.float32)/255
lin=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)],np.float32)
ROUGH=dict(head=.55,body=.56,arm=.55,leg=.56,nails=.40,lash=.9,eyeR=.15,eyeL=.15,shirt=.82,shorts=.72,hair=.62)

def places(o,size):
    """for every dot of a part's own square: where on the body it lies"""
    me=o.data;me.calc_loop_triangles();P=game(np.array([v.co for v in me.vertices]));uv=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    pos=np.zeros((size,size,3),np.float32);on=np.zeros((size,size),bool);arm=np.zeros((size,size),np.float32)
    names=[g.name for g in o.vertex_groups];al=np.array([sum(g.weight for g in v.groups if names[g.group].startswith(('UpperArm','LowerArm','Elbow'))) for v in me.vertices])
    for t in me.loop_triangles:
        q=uv[list(t.loops)]*size;q[:,1]=size-q[:,1];x0,y0=np.maximum(np.floor(q.min(0)-2).astype(int),0);x1,y1=np.minimum(np.ceil(q.max(0)+2).astype(int),size)
        d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(d)<1e-9 or x1<=x0 or y1<=y0:continue
        gx,gy=np.meshgrid(np.arange(x0,x1),np.arange(y0,y1));px,py=gx+.5-q[2,0],gy+.5-q[2,1]
        w0=((q[1,1]-q[2,1])*px+(q[2,0]-q[1,0])*py)/d;w1=((q[2,1]-q[0,1])*px+(q[0,0]-q[2,0])*py)/d;w=np.stack([w0,w1,1-w0-w1],-1)
        side=max(np.linalg.norm(q[0]-q[1]),np.linalg.norm(q[1]-q[2]),1.);ok=(w.min(-1)>-1.5*side/abs(d))
        w=np.clip(w[ok],0,1);w/=w.sum(1,keepdims=True);v=list(t.vertices)
        pos[gy[ok],gx[ok]]=w@P[v];on[gy[ok],gx[ok]]=True;arm[gy[ok],gx[ok]]=w@al[v]
    return pos,on,arm

LOGO=np.asarray(Image.open(os.path.join(HERE,'back-logo.png')).convert('RGBA')).astype(np.float32)/255
for k in list(ROUGH)+['old']:
    cx,cy,n=CELLS[k];size=CELL*n;y0=ATLAS-(cy+n)*CELL;x0=cx*CELL;at=(slice(y0,y0+size),slice(x0,x0+size))
    src=OLDPIC if k=='old' else PIC[k]
    c=fit(src['Base Color'],size)
    if c.shape[2]==3:c=np.dstack([c,np.ones((size,size),np.float32)])
    if k not in('hair','lash','old'):c[:,:,3]=1
    if k in('head','body','arm','leg','nails'):c[:,:,:3]*=np.array(TAN,np.float32)
    if k=='hair':c[:,:,:3]*=np.array(HAIR,np.float32)
    if k in('shirt','shorts'):
        pos,on,arm=places(OBJ[k],size);l=c[:,:,:3].mean(2);shade=np.clip(l/np.median(l[on]),.45,1.6)**.8
        c[:,:,:3]=lin(SHIRT if k=='shirt' else SHORTS)*shade[:,:,None]
        if k=='shirt':
            x,y,z=pos[...,0],pos[...,1],pos[...,2];chest=G['Chest'];hh=.30;ww=hh*LOGO.shape[1]/LOGO.shape[0]
            u=-x/ww+.5;v=(y-(chest[1]+.11))/hh+.5;sel=on&(z<chest[2]-.02)&(arm<.5)&(u>0)&(u<1)&(v>0)&(v<1)
            t=LOGO[np.clip(((1-v)*LOGO.shape[0]).astype(int),0,LOGO.shape[0]-1),np.clip((u*LOGO.shape[1]).astype(int),0,LOGO.shape[1]-1)]
            c[:,:,:3]=np.where(sel[:,:,None],c[:,:,:3]*(1-t[:,:,3:])+t[:,:,:3]*t[:,:,3:],c[:,:,:3]);print('logo dots',int((sel&(t[:,:,3]>.5)).sum()))
    colour[at]=c
    if src['Normal'] is not None:normal[at]=fit(src['Normal'][:,:,:3],size)
    if k=='head':   # the scalp is dark under the hair, so that no skin shows between its locks
        pos,on,_=places(OBJ[k],size);h_=PARTS['hair']['P'];tree=KDTree(len(h_))
        for i,v in enumerate(h_):tree.insert(v,i)
        tree.balance();ys,xs=np.where(on&(pos[...,1]>G['Head'][1]+.07));dark=np.zeros((size,size),np.float32)
        for yy,xx in zip(ys,xs):
            q=pos[yy,xx]
            if q[2]<G['Head'][2]+.075 or q[1]>HEIGHT-.075:dark[yy,xx]=max(0,min(1,(.022-tree.find(q)[2])/.012))
        colour[at][:,:,:3]*=(1-.78*dark)[:,:,None]
    rough[at]=fit(np.repeat(src['Roughness'][:,:,1:2],3,2),size)[:,:,0] if k=='old' else ROUGH[k]
# ---- the feet take the colour of the legs
cx,cy,n=CELLS['leg'];lp,lon,_=places(OBJ['leg'],CELL);leg_c=colour[ATLAS-(cy+1)*CELL:ATLAS-cy*CELL,cx*CELL:(cx+1)*CELL,:3][lon&(lp[...,1]<.3)].mean(0)
cx,cy,n=CELLS['old'];size=n*CELL;fp,fon,_=places(OBJ['foot'],size);view=colour[ATLAS-(cy+n)*CELL:ATLAS-cy*CELL,cx*CELL:(cx+n)*CELL,:3]
gain=leg_c/view[fon&(fp[...,1]>.05)].mean(0);grown=fon.copy()
for _ in range(3):grown|=np.roll(grown,1,0)|np.roll(grown,-1,0)|np.roll(grown,1,1)|np.roll(grown,-1,1)
view[grown]*=gain;print('feet colour times',gain.round(2))
metal=np.zeros((ATLAS,ATLAS),np.float32)
cx,cy,n=CELLS['old'];metal[ATLAS-(cy+n)*CELL:ATLAS-cy*CELL,cx*CELL:(cx+n)*CELL]=fit(np.repeat(OLDPIC['Roughness'][:,:,2:3],3,2),n*CELL)[:,:,0]

# ---- move every part's uv into its square, a dot away from the edge
for k,o in OBJ.items():
    cx,cy,n=cell(k);d=o.data.uv_layers[0].data;uv=np.zeros(len(d)*2,np.float32);d.foreach_get('uv',uv);uv=uv.reshape(-1,2)
    uv=(np.array([cx,cy])*CELL+1+uv*(n*CELL-2))/ATLAS;d.foreach_set('uv',uv.astype(np.float32).ravel())

# ---- how loose the cloth sits
ramp=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
TOP=max((v.co.z for v in OBJ['harness'].data.vertices));NECK=G['Neck'][1]
for k,o in OBJ.items():
    v=np.zeros(len(o.data.vertices),np.float32)
    if k in('shirt','shorts'):
        P=game(np.array([x.co for x in o.data.vertices]));y=P[:,1];names=[g.name for g in o.vertex_groups]
        al=np.array([sum(g.weight for g in x.groups if names[g.group].startswith(('UpperArm','Elbow'))) for x in o.data.vertices])
        if k=='shirt':v=np.where(al>.5,ramp(.15,.95,np.abs(P[:,0]-np.sign(P[:,0])*abs(G['UpperArm_L'][0]))/.14),.8*ramp(TOP+.01,TOP+.11,y)*(1-ramp(NECK-.24,NECK-.04,y)))
        else:v=ramp(min(y.max()-.12,.93),y.min()+.05,y)
        v=np.where((y>.5)&(y<1.5),v,0)
    o.data.attributes.new('_CLOTH','FLOAT','POINT').data.foreach_set('value',v.astype(np.float32))

# ---- one body and one harness
def join(names,name):
    activate(*[OBJ[n] for n in names]);bpy.ops.object.join();o=bpy.context.view_layer.objects.active;o.name=o.data.name=name;return o
harness=join(['harness'],'Harness');body=join([k for k in OBJ if k!='harness'][::-1],'Rider')

# ---- how much sky every place sees
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=24;scene.cycles.device='CPU';w=bpy.data.worlds.new('w');scene.world=w;w.light_settings.distance=.22
occ=bpy.data.images.new('occ',1024,1024);occ.generated_color=(1,1,1,1);bake=bpy.data.materials.new('bake');bake.use_nodes=True;node=bake.node_tree.nodes.new('ShaderNodeTexImage');node.image=occ;bake.node_tree.nodes.active=node
for o in(body,harness):o.data.materials.clear();o.data.materials.append(bake)
for o in(body,harness):activate(o);bpy.ops.object.bake(type='AO',margin=4,use_clear=False)
buf=np.zeros(1024*1024*4,np.float32);occ.pixels.foreach_get(buf);ao=np.clip(buf.reshape(1024,1024,4)[::-1,:,0]*1.15,0,1)

def save(name,a,mode):
    Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8),mode).save(f'{OUT}/{name}.png');return bpy.data.images.load(f'{OUT}/{name}.png')
ci=save('rider_colour',colour,'RGBA');ni=save('rider_normal',fit(normal,1024),'RGB');orm=save('rider_orm',np.dstack([ao,fit(np.repeat(rough[:,:,None],3,2),1024)[:,:,0],fit(np.repeat(metal[:,:,None],3,2),1024)[:,:,0]]),'RGB')
ni.colorspace_settings.name=orm.colorspace_settings.name='Non-Color'
mat=bpy.data.materials.new('Rider');mat.use_nodes=True;nt=mat.node_tree;nt.nodes.clear();N=lambda t:nt.nodes.new('ShaderNode'+t);out,bs=N('OutputMaterial'),N('BsdfPrincipled');nt.links.new(bs.outputs[0],out.inputs[0])
c_=N('TexImage');c_.image=ci;nt.links.new(c_.outputs[0],bs.inputs['Base Color']);clip=N('Math');clip.operation='GREATER_THAN';clip.inputs[1].default_value=.45;nt.links.new(c_.outputs[1],clip.inputs[0]);nt.links.new(clip.outputs[0],bs.inputs['Alpha'])
o_=N('TexImage');o_.image=orm;sp=N('SeparateColor');nt.links.new(o_.outputs[0],sp.inputs[0]);nt.links.new(sp.outputs[1],bs.inputs['Roughness']);nt.links.new(sp.outputs[2],bs.inputs['Metallic'])
grp=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree');grp.interface.new_socket('Occlusion',in_out='INPUT',socket_type='NodeSocketFloat');gn=N('Group');gn.node_tree=grp;nt.links.new(sp.outputs[0],gn.inputs[0])
n_=N('TexImage');n_.image=ni;nm=N('NormalMap');nt.links.new(n_.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal']);mat.use_backface_culling=False
for o in(body,harness):o.data.materials.clear();o.data.materials.append(mat)

# ---- the armature, as build_rider.py makes it
mid=lambda a,b,t=.5:G[a]+(G[b]-G[a])*t
top=np.array([0,HEIGHT,G['Head'][2]])
BL=[('Hips',G['Hips'],G['Spine_02'],None),('Spine_01',mid('Hips','Spine_02',.6),mid('Spine_02','Chest',.2),'Hips'),('Spine_02',G['Spine_02'],mid('Spine_02','Chest'),'Spine_01'),('Spine_03',mid('Spine_02','Chest'),G['Chest'],'Spine_02'),('Chest',G['Chest'],G['Neck'],'Spine_03'),('Neck',G['Neck'],G['Head'],'Chest'),('Head',G['Head'],top,'Neck')]
for s in'LR':
    ha=G['Hand_'+s];toe=G['Foot_'+s]+np.array([0,-.05,.17])
    BL+=[(f'UpperArm_{s}',G['UpperArm_'+s],G['LowerArm_'+s],'Chest'),(f'LowerArm_{s}',G['LowerArm_'+s],ha,f'UpperArm_{s}'),(f'Hand_{s}',ha,ha+KN[s]*.1,f'LowerArm_{s}'),(f'UpperLeg_{s}',G['UpperLeg_'+s],G['LowerLeg_'+s],'Hips'),(f'LowerLeg_{s}',G['LowerLeg_'+s],G['Foot_'+s],f'UpperLeg_{s}'),(f'Foot_{s}',G['Foot_'+s],toe,f'LowerLeg_{s}'),
         (f'Elbow_{s}',G['LowerArm_'+s],mid('LowerArm_'+s,'Hand_'+s,.25),f'UpperArm_{s}'),(f'Knee_{s}',G['LowerLeg_'+s],mid('LowerLeg_'+s,'Foot_'+s,.2),f'UpperLeg_{s}')]
arm=bpy.data.armatures.new('Armature');rig=bpy.data.objects.new('Armature',arm);scene.collection.objects.link(rig);activate(rig);bpy.ops.object.mode_set(mode='EDIT')
for n,h_,t,p in BL:
    b=arm.edit_bones.new(n);b.head,b.tail=back(h_),back(t)
    if p:b.parent=arm.edit_bones[p]
for n,at,to,p in [('Hook',G_HOOK,G_HOOK+np.array([0,.03,0]),'Hips')]+[(f'Grip_{s}',GRIP[s],GRIP[s]+AX[s]*.03,f'Hand_{s}') for s in'LR']:
    b=arm.edit_bones.new(n);b.head,b.tail=back(at),back(to);b.parent=arm.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
for o in(body,harness):
    activate(o);bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4);bpy.ops.object.vertex_group_normalize_all(lock_active=False);o.parent=rig;m=o.modifiers.new('Armature','ARMATURE');m.object=rig
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT+'/rider.blend'),compress=True)
export(OUT+'/rider.glb')
print('done',os.path.getsize(OUT+'/rider.glb'))
