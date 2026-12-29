"""Step 2 of 2: the rider in Blender. Parts from rider_parts.py -> a detailed and a light mesh -> atlas -> baked pictures -> armature -> rider.blend and rider.glb.

  blender -b -P build_rider.py -- <ara3d-data/assets> <out dir>          (Blender 4.2 or later; its Python needs scipy and pillow)
  python build_rider.py -- <ara3d-data/assets> <out dir>                 (without Blender: pip install bpy numpy scipy pillow)

What you may want to change stands at the top."""
import bpy,bmesh,sys,os,math,json,numpy as np
from mathutils import Vector
from PIL import Image,ImageDraw,ImageFilter
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from rider_parts import PARTS,JOINTS,A as ASSETS,G as _G
OUT=sys.argv[sys.argv.index('--')+2];os.makedirs(OUT,exist_ok=True)

# ---- to be tuned
TRIS=dict(skin=13500,shirt=4000,shorts=2000,belt=900,metal=600,hair=2500)   # triangles of each part; parts not named stay as they are. All together stay under 26,000
LOOSE=dict(shirt=.80,sleeve=1.,shorts=1.)     # how freely the cloth moves in the wind (0 not at all): the game reads it from the attribute _CLOTH
ATLAS,SMALL=2048,1024                       # size of the colour picture; of the normal and the roughness picture
DENSITY=dict(head=1.75,hand=1.25,shirt=1.5,shorts=1.0,hair=.80,eyes=2.2,brows=1.3,belt=.7,metal=.5,webbing=.6,string=.4,collar=.1)   # share of the atlas a part gets, 1 = as large as it is
SHIRT,SHORTS,NAVY,WHITE='#17181b','#1b6fc4','#0d2a52','#eceae4'
SKIN_MIX=(.60,.40)                          # a light and a dark skin of the source, mixed to a tan
ROUGH=dict(skin=.56,shirt=.82,shorts=.72,belt=.70,metal=.28,eyes=.12,hair=.62,brows=.9,string=.8,webbing=.8,collar=1.)
LOGO=None                                   # a picture of your own (white on transparent) for chest, back and shorts; None draws our wave and the word KITE

# ---- the bones: name, head, tail, parent, which of the 17 bones of rider_parts they carry
J={k:Vector(v) for k,v in JOINTS.items()};mid=lambda a,b,t=.5:J[a].lerp(J[b],t)
BONES=[('Hips',J['pelvis'],J['spine'],None),('Spine_01',mid('pelvis','spine',.6),mid('spine','chest',.2),'Hips'),('Spine_02',J['spine'],mid('spine','chest'),'Spine_01'),('Spine_03',mid('spine','chest'),J['chest'],'Spine_02'),('Chest',J['chest'],J['neck'],'Spine_03'),('Neck',J['neck'],J['head'],'Chest'),('Head',J['head'],J['top'],'Neck')]
for s in'LR':BONES+=[(f'UpperArm_{s}',J['ua'+s],J['fa'+s],'Chest'),(f'LowerArm_{s}',J['fa'+s],J['ha'+s],f'UpperArm_{s}'),(f'Hand_{s}',J['ha'+s],J['kn'+s],f'LowerArm_{s}'),(f'UpperLeg_{s}',J['th'+s],J['sh'+s],'Hips'),(f'LowerLeg_{s}',J['sh'+s],J['fo'+s],f'UpperLeg_{s}'),(f'Foot_{s}',J['fo'+s],J['toe'+s],f'LowerLeg_{s}'),
   # corrective bones: they turn half as far as the joint, so that elbow and knee keep their thickness
   (f'Elbow_{s}',J['fa'+s],mid('fa'+s,'ha'+s,.25),f'UpperArm_{s}'),(f'Knee_{s}',J['sh'+s],mid('sh'+s,'fo'+s,.2),f'UpperLeg_{s}')]
OLD=['Hips','Spine_02','Chest','Neck','Head','UpperArm_L','LowerArm_L','Hand_L','UpperArm_R','LowerArm_R','Hand_R','UpperLeg_L','LowerLeg_L','Foot_L','UpperLeg_R','LowerLeg_R','Foot_R']
BETWEEN=[('Hips','Spine_02','Spine_01',.8),('Spine_02','Chest','Spine_03',.8)]+[(f'{a}_{s}',f'{b}_{s}',f'{c}_{s}',.9) for s in'LR' for a,b,c in(('UpperArm','LowerArm','Elbow'),('UpperLeg','LowerLeg','Knee'))]
def weights(g):
    w={n:g[:,i].copy() for i,n in enumerate(OLD)}
    for a,b,c,k in BETWEEN:m=np.minimum(w[a],w[b])*k;w[a]-=m;w[b]-=m;w[c]=2*m
    return w

# ---- folds in the cloth: smooth noise, stretched along the way the cloth is pulled
rs=np.random.RandomState(4);LAT=rs.rand(32,32,32)
def noise(p):
    i=np.floor(p).astype(int);f=p-i;f=f*f*(3-2*f);r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1):r=r+LAT[(i[:,0]+a)&31,(i[:,1]+b)&31,(i[:,2]+c)&31]*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return r
ridge=lambda n:1-np.abs(2*n-1)**.8
def folds(name,p,along):
    x,y,z=p.T;ax=np.abs(x);warp=np.stack([noise(p*9+3),noise(p*9+11),noise(p*9+23)],1)-.5;q=p+warp*.07
    if name=='shirt':
        arm=along>.002;belly=np.exp(-((y-1.19)/.075)**2)
        a=ridge(noise(np.stack([q[:,0]*7,q[:,1]*26,q[:,2]*7],1)))                    # lies in rings above the harness
        d=ridge(noise(np.stack([(ax-(y-1.2)*.55)*24,y*5,z*9],1)+7))                  # runs from the armpit down to the waist
        s=ridge(noise(np.stack([q[:,0]*22,q[:,1]*22,q[:,2]*10],1)+2))
        return np.where(arm,.0032*s,.0085*a*belly+.0055*d*np.clip((1.40-y)/.12,0,1)*np.clip((ax-.03)/.10,0,1)+.0012*s)
    d=ridge(noise(np.stack([(ax*1.1+y*.9)*17,(y-ax)*5,z*8],1)+5));v=ridge(noise(np.stack([q[:,0]*17,q[:,1]*3.5,q[:,2]*17],1)+9));k=np.clip((.99-y)/.10,0,1)
    return k*(.0065*d*np.clip((y-.62)/.2,.2,1)+.0060*v)

bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=1;scene.cycles.device='CPU'
def activate(*o):
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:x.select_set(True)
    bpy.context.view_layer.objects.active=o[-1]
# the figure is y up and looks along +z, Blender is z up and looks along -y
up=lambda p:np.stack([p[:,0],-p[:,2],p[:,1]],1);down=lambda p:np.stack([p[:,0],p[:,2],-p[:,1]],1)
def make(name,d):
    f=d['q'];uv=d['uv'].astype(float)
    if name=='skin':   # inside of the mouth: never seen
        c=uv[f].mean(1);bad=((c[:,0]>.25)&(c[:,0]<.445)&(c[:,1]>.14)&(c[:,1]<.37)&(np.abs(d['p'][f].mean(1)[:,1]-1.66)<.09))|((c[:,0]<.16)&(c[:,1]>.53)&(c[:,1]<.65))|((c[:,0]>.74)&(c[:,1]<.15));f=f[~bad]
    m=bpy.data.meshes.new(name);m.from_pydata(up(d['p']).tolist(),[],[list(dict.fromkeys(q)) for q in f.tolist()]);u=m.uv_layers.new(name='src');li=np.zeros(len(m.loops),int);m.loops.foreach_get('vertex_index',li);u.data.foreach_set('uv',uv[li].ravel())
    for k in('e','along'):m.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',d[k].astype(float))
    o=bpy.data.objects.new(name,m);scene.collection.objects.link(o)
    for n,w in weights(d['g']).items():
        i=np.where(w>.004)[0]
        if len(i):
            vg=o.vertex_groups.new(name=n)
            for v in i:vg.add([int(v)],float(w[v]),'REPLACE')
    b=bmesh.new();b.from_mesh(m);bmesh.ops.remove_doubles(b,verts=b.verts,dist=2e-5 if name!='hair' else 1e-6);
    if name in('shirt','shorts','belt','skin'):bmesh.ops.recalc_face_normals(b,faces=b.faces)
    b.to_mesh(m);b.free();m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));return o
def trim(o):
    """cuts the cloth along its hem: where e, the distance to the edge, is 0"""
    b=bmesh.new();b.from_mesh(o.data);k=b.verts.layers.float['e'];new=[]
    for x in[x for x in b.edges if x.verts[0][k]*x.verts[1][k]<0]:
        a,c=x.verts;t=a[k]/(a[k]-c[k]);_,v=bmesh.utils.edge_split(x,a,min(max(t,.001),.999));v[k]=0.;new.append(v)
    bmesh.ops.connect_verts(b,verts=new);bmesh.ops.delete(b,geom=[v for v in b.verts if v[k]<-1e-7],context='VERTS');bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-4)
    left={x for x in b.edges if x.is_boundary}   # small holes are closed; neck, hem, sleeves and legs stay open
    while left:
        st=[left.pop()];ring=[]
        while st:
            x=st.pop();ring.append(x)
            for v in x.verts:
                for y in v.link_edges:
                    if y in left:left.discard(y);st.append(y)
        print(o.name,'opening',len(ring),round(sum(x.calc_length() for x in ring),3),[round(c,2) for c in ring[0].verts[0].co])
        if sum(x.calc_length() for x in ring)<.24:bmesh.ops.holes_fill(b,edges=ring,sides=0)
    b.to_mesh(o.data);b.free();o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
def apply(o):
    activate(o)
    for m in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=m.name)
get=lambda o:np.array([v.co for v in o.data.vertices])
LOW,HIGH={},{}
for name,d in PARTS.items():
    o=make(name,d);LOW[name]=o
    if name in('skin','shirt','shorts','belt','metal'):
        h=o.copy();h.data=o.data.copy();h.name='high_'+name;scene.collection.objects.link(h);s=h.modifiers.new('s','SUBSURF');s.levels=s.render_levels=3 if name in('shirt','shorts') else 1;apply(h)
        if name in('shirt','shorts'):trim(h)
        if name in('shirt','shorts'):
            for x in(h,o):
                p=get(x);nn=np.zeros(len(p)*3);x.data.vertices.foreach_get('normal',nn);al=np.zeros(len(p));x.data.attributes['along'].data.foreach_get('value',al);p+=nn.reshape(-1,3)*folds(name,down(p),al)[:,None];x.data.vertices.foreach_set('co',p.ravel());x.data.update()
        HIGH[name]=h
        if name in('shirt','shorts'):   # the light cloth is cut from the detailed one, so that it carries the large folds
            bpy.data.objects.remove(o);o=h.copy();o.data=h.data.copy();o.name=name;scene.collection.objects.link(o);LOW[name]=o
    if name=='skin':s=o.modifiers.new('s','SUBSURF');s.levels=s.render_levels=1;apply(o)
    n=sum(len(p.vertices)-2 for p in o.data.polygons)
    if TRIS.get(name,1e9)<n:
        m=o.modifiers.new('d','DECIMATE');m.ratio=TRIS[name]/n;m.use_collapse_triangulate=True
        if name=='skin':   # face, hands, elbows and knees keep more of their points: a joint without them tears when it bends
            v=o.vertex_groups.new(name='less');p=down(get(o));face=(p[:,1]>1.60)&(p[:,2]>.05);hand=(p[:,1]<1.17)&(p[:,1]>.95)&(np.abs(p[:,0])>.40);bend=np.min([np.linalg.norm(p-np.array(b[1]),axis=1) for b in BONES if b[0][:-2] in('LowerArm','LowerLeg')],0)<.085
            for i in range(len(p)):v.add([i],.15 if face[i] else .25 if p[i,1]<.62 and p[i,1]>.12 else .40 if bend[i] else .55 if hand[i] else 1.,'REPLACE')
            m.vertex_group='less';m.vertex_group_factor=2.
        apply(o)
        if name=='skin':o.vertex_groups.remove(o.vertex_groups['less'])
print('triangles',{n:sum(len(p.vertices)-2 for p in o.data.polygons) for n,o in LOW.items()})

# ---- one atlas for all
for n,o in LOW.items():
    a=o.data.uv_layers.new(name='atlas',do_init=True);o.data.uv_layers.active=a
    if n in('metal','webbing','string','collar','belt'):   # these have no picture of their own
        activate(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.2,island_margin=.002);bpy.ops.object.mode_set(mode='OBJECT')
    # make a metre of every part equally large, then give more to what is looked at
    bm=bmesh.new();bm.from_mesh(o.data);uvl=bm.loops.layers.uv['atlas'];seen=set();bm.faces.ensure_lookup_table()
    for f0 in bm.faces:
        if f0.index in seen:continue
        isl=[];st=[f0];seen.add(f0.index)
        while st:
            f=st.pop();isl.append(f)
            for l in f.loops:
                l2=l.link_loop_radial_next
                if l2 is not l and l2.face.index not in seen and (l[uvl].uv-l2.link_loop_next[uvl].uv).length<1e-5 and (l.link_loop_next[uvl].uv-l2[uvl].uv).length<1e-5:seen.add(l2.face.index);st.append(l2.face)
        a3=sum(f.calc_area() for f in isl);a2=0
        for f in isl:
            q=[l[uvl].uv for l in f.loops];a2+=abs(sum(q[i].x*q[(i+1)%len(q)].y-q[(i+1)%len(q)].x*q[i].y for i in range(len(q))))/2
        c=sum((f.calc_center_median() for f in isl),Vector())/len(isl);k=DENSITY.get(n,1.)
        if n=='skin':k=DENSITY['head'] if c.z>1.5 else DENSITY['hand'] if .95<c.z<1.2 and abs(c.x)>.36 else 1.
        s=math.sqrt(a3/max(a2,1e-12))*k
        for f in isl:
            for l in f.loops:l[uvl].uv*=s
    bm.to_mesh(o.data);bm.free()
objs=list(LOW.values());activate(*objs);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(rotate=True,scale=True,margin_method='FRACTION',margin=.004,shape_method='CONCAVE');bpy.ops.object.mode_set(mode='OBJECT')
# ---- the small forms of the detailed meshes, as a normal picture; and how much sky every place sees
mat=bpy.data.materials.new('Rider');mat.use_nodes=True;nt=mat.node_tree
def image(name,size,colour=False,fill=(.5,.5,1,1)):
    im=bpy.data.images.new(name,size,size,alpha=False);im.generated_color=fill
    if not colour:im.colorspace_settings.name='Non-Color'
    return im
nrm,occ=image('rider_normal',SMALL),image('rider_occlusion',SMALL,fill=(1,1,1,1));node=nt.nodes.new('ShaderNodeTexImage')
for o in objs:o.data.materials.clear();o.data.materials.append(mat)
def bake(kind,img,target,sources=(),**k):
    node.image=img;nt.nodes.active=node
    for o in list(LOW.values())+list(HIGH.values()):o.hide_render=o is not target and o not in sources
    activate(*sources,target);target.data.uv_layers['atlas'].active_render=True;bpy.ops.object.bake(type=kind,margin=6,use_clear=False,use_selected_to_active=bool(sources),**k)
for n,h in HIGH.items():bake('NORMAL',nrm,LOW[n],[h],cage_extrusion=.012,max_ray_distance=.03)
scene.cycles.samples=24;world=bpy.data.worlds.new('w');scene.world=world;world.light_settings.distance=.22
for n,o in LOW.items():
    if n in('hair','brows','eyes'):continue
    node.image=occ;nt.nodes.active=node
    for x in HIGH.values():x.hide_render=True
    for m_,x in LOW.items():x.hide_render=m_ in('hair','brows')
    activate(o);o.data.uv_layers['atlas'].active_render=True;bpy.ops.object.bake(type='AO',margin=6,use_clear=False,use_selected_to_active=False)
print('baked',flush=True)

# ---- colours: every dot of the atlas knows where on the body it lies
lin=lambda h:tuple(int(h[i:i+2],16)/255 for i in(1,3,5))
def pic(n):return np.asarray(Image.open(ASSETS+'/textures/'+n).convert('RGBA')).astype(np.float32)/255
def take(t,u):   # smooth look-up, uv from the lower left
    h,w=t.shape[:2];x=np.clip(u[:,0]*w-.5,0,w-1.001);y=np.clip((1-u[:,1])*h-.5,0,h-1.001);i=x.astype(int);j=y.astype(int);a=(x-i)[:,None];b=(y-j)[:,None];return(t[j,i]*(1-a)+t[j,i+1]*a)*(1-b)+(t[j+1,i]*(1-a)+t[j+1,i+1]*a)*b
def mark(w,h,word,wave=True):   # our own sign: a breaking wave over the word
    if LOGO:return np.asarray(Image.open(LOGO).convert('RGBA').resize((w,h))).astype(np.float32)[:,:,3]/255
    from PIL import ImageFont
    im=Image.new('L',(w*2,h*2),0);g=ImageDraw.Draw(im);W,H=w*2,h*2
    if wave:
        T=np.linspace(0,1,40);top=[(W*(.10+.70*t),H*(.50-.42*math.sin(t*1.75))) for t in T];x,y=top[-1];curl=[(x+W*.13*math.sin(t*3.4),y+H*.17*(1-math.cos(t*3.4))) for t in T];back=[(W*(.10+.60*(1-t)),H*(.57-.24*math.sin((1-t)*1.9))) for t in T];g.polygon(top+curl+back,fill=255);g.polygon([(W*(.10+.8*t),H*(.60-.05*math.sin(t*6))) for t in T]+[(W*(.90-.8*t),H*(.635-.05*math.sin((1-t)*6))) for t in T],fill=255)
    f=ImageFont.load_default(size=int(H*(.34 if wave else .8)));b=g.textbbox((0,0),word,font=f,stroke_width=W//110);tw=Image.new('L',(b[2]-b[0]+4,b[3]-b[1]+4),0);ImageDraw.Draw(tw).text((2-b[0],2-b[1]),word,font=f,fill=255,stroke_width=W//110,stroke_fill=255);th=int(H*(.29 if wave else .8));tw=tw.resize((int(W*.80),th));im.paste(tw,(int(W*.10),int(H*.68) if wave else int(H*.1)))
    return np.asarray(im.resize((w,h),Image.LANCZOS)).astype(np.float32)/255
M1,M2=mark(256,256,'KITE'),mark(512,128,'KITE',False)
def stamp(m,u,v):   # u to the right, v up, 0 to 1
    ok=(u>0)&(u<1)&(v>0)&(v<1);r=np.zeros(len(u));h,w=m.shape;r[ok]=m[np.clip(((1-v[ok])*h).astype(int),0,h-1),np.clip((u[ok]*w).astype(int),0,w-1)];return r
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
a1,b1=pic('skin_young_caucasian_male_bare.jpg'),pic('skin_young_african_male_bare.jpg');SKINP=(a1*SKIN_MIX[0]+b1*SKIN_MIX[1])[:,:,:3]
from scipy.ndimage import gaussian_filter
blur=lambda t,r:np.stack([gaussian_filter(t[:,:,i],r) for i in range(3)],2)
wide=blur(SKINP,60);SKINP=wide+(blur(SKINP,3)-blur(SKINP,60))*.55+(SKINP-blur(SKINP,3))*.5   # two photographs do not agree in every spot: only their fine grain and their large forms are kept
EVEN=np.array([.640,.455,.340]);HAIRP,BROWP,EYEP=pic('hair_short01.png'),pic('eyebrows_eyebrow001.png'),pic('eyes_brown.png')
def paint(n,p,u,e,al):
    N=len(p);x,y,z=p.T;ax=np.abs(x);c=np.ones((N,4),np.float32);r=np.full(N,ROUGH[n]);met=np.zeros(N);mix=lambda a,b,t:a+(b-a)*np.asarray(t)[:,None];fine=noise(p*260);soft=noise(p*14)
    if n=='skin':
        k=take(SKINP,u);l=k.mean(1,keepdims=True)/SKINP[700:900,500:900].mean();low=ss(1.60,1.50,y)[:,None]
        c[:,:3]=k*(1-low)+EVEN*np.clip(l,.72,1.2)**.8*low;c[:,:3]*=np.array([1.02,.95,.90])
        hand=(y<1.17)&(y>.95)&(ax>.40);foot=y<.12;c[:,:3]=mix(c[:,:3],c[:,:3]*np.array([1.04,.95,.92]),(hand|foot)*1.)
        # the hollows a sculptor would leave in a trained body: under the calf, along the shin, round the kneecap, between the muscles of the upper arm
        c[:,:3]*=(.955+.09*soft)[:,None];beard=ss(1.735,1.69,y)*ss(.045,.085,z)*ss(1.60,1.625,y)*(1-.8*np.exp(-((ax/.026)**4+((y-1.668)/.010)**4)));c[:,:3]=mix(c[:,:3],c[:,:3]*np.array([.70,.70,.74]),beard*(.45+.5*fine));r=r-.10*hand+.05*(fine-.5)
        scalp=ss(1.745,1.76,y+np.clip(.07-z,0,.2)*.75)*ss(.115,.085,z);c[:,:3]=mix(c[:,:3],np.array([.09,.07,.06])*np.ones((N,3)),scalp)
    elif n=='shirt':
        c[:,:3]=lin(SHIRT);arm=al>.002;c[:,:3]*=(.93+.14*soft)[:,None];weave=.94+.12*fine;c[:,:3]*=weave[:,None];r=r+.06*(fine-.5)
        neck=(y>1.42)&(ax<.13)&~arm;c[neck&(e<.017)]*=np.array([.80,.80,.80,1]);seam=neck&(np.abs(e-.018)<.0012)|~neck&((np.abs(e-.016)<.0008)|(np.abs(e-.020)<.0008));c[seam,:3]*=1.55
        front=(z>0)&~arm;w=.074;c[:,:3]=mix(c[:,:3],np.array(lin(WHITE))*np.ones((N,3)),stamp(M1,(x-.088)/w+.5,(y-1.352)/w+.5)*front);back=(z<0)&~arm;c[:,:3]=mix(c[:,:3],np.array(lin(WHITE))*np.ones((N,3)),0*x);big=Image.open(os.path.dirname(os.path.abspath(__file__))+'/back-logo.png').convert('RGBA');big=np.asarray(big).astype(np.float32)/255;hh=.31;ww=hh*big.shape[1]/big.shape[0];u_,v_=-x/ww+.5,(y-1.315)/hh+.5;on=back&(u_>0)&(u_<1)&(v_>0)&(v_<1);t=big[np.clip(((1-v_)*big.shape[0]).astype(int),0,big.shape[0]-1),np.clip((u_*big.shape[1]).astype(int),0,big.shape[1]-1)];c[:,:3]=mix(c[:,:3],t[:,:3],t[:,3]*on)
    elif n=='shorts':
        s=np.arctan2(z-.012,ax-.105);out_=np.abs(s+.12);side=ss(.50,.47,out_*(1+.55*ss(.60,.95,y)));pipe=(np.abs(out_*(1+.55*ss(.60,.95,y))-.52)<.035)
        c[:,:3]=lin(SHORTS);c[:,:3]=mix(c[:,:3],np.array(lin(NAVY))*np.ones((N,3)),side);c[pipe,:3]=lin(WHITE);c[:,:3]*=(.955+.09*soft)[:,None]*(.97+.06*fine)[:,None]
        c[(np.abs(e-.018)<.0010)&(y<.8),:3]*=.72;c[(ax<.0012)&(y>.86),:3]*=.80;c[(np.abs(ax-.010)<.0010)&(z>.05)&(y>.86),:3]*=.75
        w=.055;c[:,:3]=mix(c[:,:3],np.array(lin(WHITE))*np.ones((N,3)),stamp(M1,(x-.150)/w+.5,(y-.655)/w+.5)*(z>.03))
    elif n=='belt':
        v=u[:,1];edge=np.minimum(v,1-v);c[:,:3]=.075;c[edge<.10,:3]=.125;c[:,:3]*=(.9+.2*fine)[:,None];stitch=(np.abs(edge-.115)<.012);c[stitch,:3]=.16;panel=np.abs(np.abs(u[:,0]*8%1)-.5)<.012;c[panel&(edge>.12),:3]*=.55
    elif n=='metal':c[:,:3]=.80;met[:]=1.;r=r+.12*(noise(p*np.array([900,60,60]))-.5)
    elif n=='eyes':c[:,:3]=take(EYEP,u)[:,:3]**1.05*np.array([.90,.86,.84])
    elif n=='hair':
        t=take(HAIRP,u);l=t[:,:3].mean(1);c[:,:3]=np.array([.105,.080,.066])*(.35+3.2*l[:,None]);c[:,3]=t[:,3]
    elif n=='brows':t=take(BROWP,u);c[:,:3]=(.085,.062,.052);c[:,3]=t[:,3]
    elif n=='string':c[:,:3]=lin(WHITE)
    elif n=='webbing':v=u[:,1];c[:,:3]=.10;c[np.abs(np.abs(v-.5)-.38)<.05,:3]=.20
    elif n=='collar':c[:,:3]=.02
    return c.clip(0,1),r.clip(.04,1),met
S=ATLAS;col=np.zeros((S,S,4),np.float32);rm=np.zeros((S,S,2),np.float32);rm[:,:,0]=.8;full=np.zeros((S,S),bool)
for n,o in LOW.items():
    m=o.data;m.calc_loop_triangles();T=np.array([t.vertices for t in m.loop_triangles]);L=np.array([t.loops for t in m.loop_triangles]);p=down(get(o));a=np.zeros(len(m.loops)*2);m.uv_layers['atlas'].data.foreach_get('uv',a);a=a.reshape(-1,2);u=np.zeros(len(m.loops)*2);m.uv_layers['src'].data.foreach_get('uv',u);u=u.reshape(-1,2)
    e,al=[(lambda b:(m.attributes[k].data.foreach_get('value',b),b)[1])(np.zeros(len(m.vertices))) for k in('e','along')];X=[];Y=[];W=[];I=[]
    for t in range(len(T)):
        q=a[L[t]]*S;q[:,1]=S-q[:,1];x0,y0=np.floor(q.min(0)-1.5).astype(int);x1,y1=np.ceil(q.max(0)+1.5).astype(int);gx,gy=np.meshgrid(np.arange(max(x0,0),min(x1,S)),np.arange(max(y0,0),min(y1,S)));gx=gx.ravel();gy=gy.ravel();d=(q[1,1]-q[2,1])*(q[0,0]-q[2,0])+(q[2,0]-q[1,0])*(q[0,1]-q[2,1])
        if abs(d)<1e-9:continue
        px,py=gx+.5-q[2,0],gy+.5-q[2,1];w0=((q[1,1]-q[2,1])*px+(q[2,0]-q[1,0])*py)/d;w1=((q[2,1]-q[0,1])*px+(q[0,0]-q[2,0])*py)/d;w2=1-w0-w1;sz=max(np.linalg.norm(q[0]-q[1]),np.linalg.norm(q[1]-q[2]),1.);ok=np.minimum(np.minimum(w0,w1),w2)>-1.2*sz/abs(d)-1e-6
        X.append(gx[ok]);Y.append(gy[ok]);W.append(np.stack([w0,w1,w2],1)[ok]);I.append(np.full(ok.sum(),t))
    X,Y,W,I=map(np.concatenate,(X,Y,W,I));W=np.clip(W,-.02,1.02);W/=W.sum(1,keepdims=True);f=lambda v,i:(v[i[I]]*W[:,:,None]).sum(1) if v.ndim>1 else (v[i[I]]*W).sum(1)
    c,r,k=paint(n,f(p,T),f(u,L),f(e,T),f(al,T));col[Y,X]=c;rm[Y,X,0]=r;rm[Y,X,1]=k;full[Y,X]=True
# round the islands the colours run on, so that no seam shows from afar
im=col[:,:,:3].copy();have=full.copy()
for _ in range(10):
    acc=np.zeros_like(im);cnt=np.zeros((S,S))
    for dy,dx in((0,1),(1,0),(0,-1),(-1,0)):acc+=np.roll(im*have[:,:,None],(dy,dx),(0,1));cnt+=np.roll(have,(dy,dx),(0,1))
    new=~have&(cnt>0);im[new]=acc[new]/cnt[new][:,None];have|=new
im[~have]=.3;alpha=np.where(full,col[:,:,3],1.)
def save(name,a,mode):q=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8),mode);q.save(f'{OUT}/{name}.png');return bpy.data.images.load(f'{OUT}/{name}.png')
buf=np.zeros(SMALL*SMALL*4,np.float32);occ.pixels.foreach_get(buf);ao=buf.reshape(SMALL,SMALL,4)[::-1,:,0];small=np.asarray(Image.fromarray(rm[:,:,0]).resize((SMALL,SMALL),Image.BOX)),np.asarray(Image.fromarray(rm[:,:,1]).resize((SMALL,SMALL),Image.BOX))
colour=save('rider_colour',np.dstack([im,alpha]),'RGBA');orm=save('rider_orm',np.dstack([np.clip(ao*1.15,0,1),small[0],small[1]]),'RGB');orm.colorspace_settings.name='Non-Color'
nrm.pixels.foreach_get(buf);save('rider_normal',buf.reshape(SMALL,SMALL,4)[::-1,:,:3],'RGB').colorspace_settings.name='Non-Color'

# ---- the material as glTF understands it
nt.nodes.clear();N=lambda t:nt.nodes.new('ShaderNode'+t);out_,bs=N('OutputMaterial'),N('BsdfPrincipled');nt.links.new(bs.outputs[0],out_.inputs[0])
ci=N('TexImage');ci.image=colour;nt.links.new(ci.outputs[0],bs.inputs['Base Color']);clip=N('Math');clip.operation='GREATER_THAN';clip.inputs[1].default_value=.45;nt.links.new(ci.outputs[1],clip.inputs[0]);nt.links.new(clip.outputs[0],bs.inputs['Alpha'])
oi=N('TexImage');oi.image=orm;sp=N('SeparateColor');nt.links.new(oi.outputs[0],sp.inputs[0]);nt.links.new(sp.outputs[1],bs.inputs['Roughness']);nt.links.new(sp.outputs[2],bs.inputs['Metallic'])
grp=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree');grp.interface.new_socket('Occlusion',in_out='INPUT',socket_type='NodeSocketFloat');gn=N('Group');gn.node_tree=grp;nt.links.new(sp.outputs[0],gn.inputs[0])
ni=N('TexImage');ni.image=bpy.data.images['rider_normal.png'];nm=N('NormalMap');nt.links.new(ni.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal']);mat.use_backface_culling=False
# ---- how loose the cloth sits at every point: tight at the belt, the shoulders and the waistband, free at the back, the sleeves and the legs
ramp=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1));belt=down(get(LOW['belt']))[:,1];TOP,NECK=belt.max(),J['neck'].y
for n in('shirt','shorts'):
    m=LOW[n].data;p=down(get(LOW[n]));al=np.zeros(len(p));m.attributes['along'].data.foreach_get('value',al);y=p[:,1]
    v=LOOSE['shirt']*ramp(TOP+.01,TOP+.11,y)*(1-ramp(NECK-.24,NECK-.04,y))*(al<=0)+LOOSE['sleeve']*ramp(.15,.95,al)*(al>0) if n=='shirt' else LOOSE['shorts']*ramp(y.max()-.12,y.min()+.05,y)
    m.attributes.new('_CLOTH','FLOAT','POINT').data.foreach_set('value',v.astype(np.float32));print('loose',n,round(float(v.mean()),2),'belt',round(float(TOP),3),'neck',round(NECK,3))
# ---- one body and one harness, so that the harness can be taken off
for h in HIGH.values():h.hide_render=h.hide_viewport=True   # kept in the file: the normal picture can be baked again from them
for o in objs:o.hide_render=False;o.data.uv_layers.remove(o.data.uv_layers['src']);[o.data.attributes.remove(o.data.attributes[k]) for k in('e','along')]
def join(names,name):activate(*[LOW[n] for n in names]);bpy.ops.object.join();o=bpy.context.view_layer.objects.active;o.name=o.data.name=name;return o
harness=join(['belt','metal','webbing'],'Harness');body=join(['shorts','shirt','eyes','hair','brows','string','collar','skin'],'Rider')
arm=bpy.data.armatures.new('Armature');rig=bpy.data.objects.new('Armature',arm);scene.collection.objects.link(rig);activate(rig);bpy.ops.object.mode_set(mode='EDIT');Z=lambda v:Vector((v.x,-v.z,v.y))
for n,h,t,p in BONES:
    b=arm.edit_bones.new(n);b.head,b.tail=Z(h),Z(t)
    if p:b.parent=arm.edit_bones[p]
for n in('Hook','Grip_L','Grip_R'):   # places, not bones: where the harness is hooked in and where the bar lies in the hands
    b=arm.edit_bones.new(n);k='hook' if n=='Hook' else 'grip'+n[-1];b.head=Z(J[k]);b.tail=Z(J[k]+Vector((0,.03,0)) if n=='Hook' else J[k]+J['ax'+n[-1]]*.03);b.parent=arm.edit_bones['Hips' if n=='Hook' else 'Hand_'+n[-1]]
bpy.ops.object.mode_set(mode='OBJECT')
for o in(body,harness):
    activate(o);bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4);bpy.ops.object.vertex_group_normalize_all(lock_active=False);o.parent=rig;m=o.modifiers.new('Armature','ARMATURE');m.object=rig
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(OUT+'/rider.blend'),compress=True)
from export_rider import export
export(OUT+'/rider.glb');export(OUT+'/rider-draco.glb',draco=True)   # Blender from pip has no Draco: then the second file is not packed
print('done',{o.name:sum(len(p.vertices)-2 for p in o.data.polygons) for o in(body,harness)},{f:os.path.getsize(OUT+'/'+f) for f in sorted(os.listdir(OUT))})
