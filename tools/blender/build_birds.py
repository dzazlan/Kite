"""Makes world/data/birds.bin: the birds of the game, light enough for a phone, out of three detailed ones by vinish.dev.

    python3 tools/blender/build_birds.py <folder with common-tern.glb, grey-heron.glb and crow.glb> world/data/birds.bin        (needs bpy, numpy, scipy and Pillow)

Sources: "Grey Heron", "Common Tern" and "Crow" by vinish.dev, https://vinish.dev/free-3d-models/, CC BY 4.0. Changed: far fewer triangles, one colour for each point,
their movements kept as poses in a small picture. The heron has a longer bill and folds its neck to fly; the crow has the grey neck of a house crow; the tern is
recoloured and resized into the black-naped tern, the crested tern and the noddy, and, with longer legs and shorter wings and tail, into the common sandpiper.

The file: 4 bytes length of a JSON head, the head, then the numbers. For each bird: two meshes (near, far) and its poses, 3 x 4 matrices as half floats, one column a pose.
"""
import sys,json,struct,io,glob,os
import numpy as np
from PIL import Image
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
import bpy
src,out=sys.argv[1:3]
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32};NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Glb:
    def __init__(s,p):
        b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+n]);s.b=b[28+n:]
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];t=CT[a['componentType']];n=NC[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);st=v.get('byteStride') or n*t().itemsize
        r=np.ndarray((a['count'],n),t,s.b,o,(st,t().itemsize)).copy()
        if a.get('normalized'):r=r.astype(np.float32)/np.iinfo(t).max
        return r
    def img(s,tex):
        v=s.j['bufferViews'][s.j['images'][s.j['textures'][tex]['source']]['bufferView']];o=v.get('byteOffset',0);im=np.asarray(Image.open(io.BytesIO(s.b[o:o+v['byteLength']])).convert('RGB'),np.float32)/255
        return np.where(im<.04045,im/12.92,((im+.055)/1.055)**2.4)
def quat(q):
    x,y,z,w=q/np.linalg.norm(q);return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
def slerp(a,b,t):
    d=a@b
    if d<0:b,d=-b,-d
    if d>.9995:q=a+(b-a)*t;return q/np.linalg.norm(q)
    o=np.arccos(d);return(np.sin((1-t)*o)*a+np.sin(t*o)*b)/np.sin(o)
def qmul(a,b):
    x,y,z,w=a;X,Y,Z,W=b;return np.array([w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z])
rx=lambda a:np.array([np.sin(a/2),0,0,np.cos(a/2)])
smooth=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
lerp=lambda a,b,t:a+(b-a)*np.asarray(t)[...,None]
class Bird:
    def __init__(s,file):
        g=s.g=Glb(glob.glob(os.path.join(src,'*'+file+'.glb'))[0]);j=g.j;s.parts=[]
        for q in j['meshes'][0]['primitives']:
            A=q['attributes'];p=g.acc(A['POSITION']);m=j['materials'][q['material']];r=m['pbrMetallicRoughness'];c=np.tile(np.array(r.get('baseColorFactor',[1]*4)[:3],np.float32),(len(p),1))
            if 'COLOR_0' in A:c=c*g.acc(A['COLOR_0'])[:,:3]
            if 'baseColorTexture' in r:
                im=g.img(r['baseColorTexture']['index']);im=im if 'Eye' in m['name'] else np.ones_like(im)*im.mean((0,1));uv=g.acc(A['TEXCOORD_0'])%1;c=c*im[np.minimum((uv[:,1]*im.shape[0]).astype(int),im.shape[0]-1),np.minimum((uv[:,0]*im.shape[1]).astype(int),im.shape[1]-1)]
            s.parts.append(dict(name=m['name'].split('_')[0],p=p.astype(float),n=g.acc(A['NORMAL']).astype(float),c=c.astype(float),j=g.acc(A['JOINTS_0']).astype(int),w=g.acc(A['WEIGHTS_0']).astype(float),i=g.acc(q['indices']).reshape(-1,3).astype(int)))
        sk=j['skins'][0];s.joint=sk['joints'];s.names=[j['nodes'][k]['name'] for k in s.joint];s.ix={n:i for i,n in enumerate(s.names)}
        par={c:k for k,n in enumerate(j['nodes']) for c in n.get('children',[])};s.par=[s.joint.index(par[k]) if par.get(k) in s.joint else -1 for k in s.joint]
        s.rest=[[np.array(j['nodes'][k].get('translation',[0,0,0]),float),np.array(j['nodes'][k].get('rotation',[0,0,0,1]),float)] for k in s.joint]
        s.ibm=g.acc(sk['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1).astype(float);s.scale={}
        s.clips={}
        for a in j['animations']:
            ch={}
            for c in a['channels']:
                sm=a['samplers'][c['sampler']];ch[(s.joint.index(c['target']['node']),c['target']['path'])]=(g.acc(sm['input'])[:,0],g.acc(sm['output']).astype(float))
            s.clips[a['name']]=(ch,max(t[-1] for t,_ in ch.values()))
    def pose(s,clip,t):
        ch,L=s.clips[clip];t*=L;R=[[a.copy(),b.copy()] for a,b in s.rest]
        for (k,path),(T,V) in ch.items():
            if path=='scale':continue
            i=min(max(np.searchsorted(T,t)-1,0),len(T)-2) if len(T)>1 else 0;f=0 if len(T)<2 else np.clip((t-T[i])/(T[i+1]-T[i]),0,1);a,b=V[i],V[min(i+1,len(T)-1)]
            R[k][0 if path=='translation' else 1]=a+(b-a)*f if path=='translation' else slerp(a,b,f)
        return R
    def world(s,R,scale=True):
        W=[None]*len(R)
        def go(k):
            if W[k] is None:
                M=np.eye(4);M[:3,:3]=quat(R[k][1]);M[:3,3]=R[k][0]*(s.scale.get(s.names[k],1) if scale else 1);W[k]=M if s.par[k]<0 else go(s.par[k])@M
            return W[k]
        for k in range(len(R)):go(k)
        return np.array(W)
    def stretch(s,scale,leaf={}):
        """other lengths: {bone: how much further it sits from its parent}. The skin follows; what hangs on a bone is stretched along with its child. leaf: feathers that get longer or shorter"""
        old=s.world(s.rest);s.scale=scale;new=s.world(s.rest);s.lift=0
        s.ibm=np.linalg.inv(new)
        for q in s.parts:
            v=np.zeros_like(q['p'])
            for k in range(4):
                J=q['j'][:,k];w=q['w'][:,k:k+1];h=np.c_[q['p'],np.ones(len(J))]
                loc=np.einsum('nij,nj->ni',np.linalg.inv(old)[J],h)[:,:3]
                # along the bone, towards its child
                for b in np.unique(J):
                    ch=[c for c in range(len(s.par)) if s.par[c]==b and s.names[c] in scale]
                    if ch and w[J==b].max()>0:
                        t=s.rest[ch[0]][0];d=t/np.linalg.norm(t);m=J==b;f=scale[s.names[ch[0]]];a=loc[m]@d;loc[m]+=np.outer(np.where(a>0,np.minimum(a,np.linalg.norm(t))*(f-1),0),d)
                for b in np.unique(J):
                    for n,f in leaf.items():
                        if s.names[b].startswith(n):loc[J==b]*=f
                v+=w*np.einsum('nij,nj->ni',new[J],np.c_[loc,np.ones(len(J))])[:,:3]
            q['p']=v
        for q in s.parts:
            if q['name']=='Leg':s.lift=-q['p'][:,1].min()
    def frames(s):
        """name -> [first, how many]; matrices"""
        F=[];at={}
        def add(n,poses):at[n]=[len(F),len(poses)];F.extend(poses)
        P=s.pose;add('idle',[P('Idle',k/6) for k in range(7)]);add('walk',[P('Walk',k/10) for k in range(11)])
        # how deep the bill gets in the clip, and when
        def bill(R):
            W=s.world(R);k=s.ix['Head'];return(W[k]@s.ibm[k]@np.r_[s.tip,1])[1]
        T=np.linspace(0,1,61);low=T[int(np.argmin([bill(P('Peck',t)) for t in T]))];start=max(t for t in T if t<low and bill(P('Peck',t))>.93*bill(P('Peck',0)))
        add('peck',[P('Peck',start+(low-start)*k/7) for k in range(8)])
        fl=s.fly;add('fly',[fl(P('Fly',k/12)) for k in range(13)]);add('glide',[fl(P('Glide',0))])
        g=fl(P('Glide',0));q=P('Idle',0);add('tuck',[[[a[0],slerp(a[1],b[1],.62 if n.startswith(('Wing','Prim','Sec','Ter')) else .4 if n.startswith('Tail') else 0)] for a,b,n in zip(g,q,s.names)]])
        M=[]
        for R in F:
            W=s.world(R)@s.ibm;W[:,1,3]+=s.lift;M.append(W[:,:3])
        return at,np.array(M)
    fly=staticmethod(lambda R:R);lift=0;tip=np.zeros(3)
def decimate(P,I,want):
    me=bpy.data.meshes.new('m');me.from_pydata(P.tolist(),[],I.tolist());o=bpy.data.objects.new('m',me);bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=1e-5);bpy.ops.object.mode_set(mode='OBJECT')
    m=o.modifiers.new('d','DECIMATE');m.ratio=min(1,want/len(me.polygons))
    m.use_collapse_triangulate=True;e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());r=e.to_mesh();r.calc_loop_triangles()
    p=np.array([v.co[:] for v in r.vertices]);i=np.array([t.vertices[:] for t in r.loop_triangles]);bpy.data.objects.remove(o);return p,i
def feathers(q,cuts,most):
    """every feather is a thin shell of its own: it becomes one sheet, cut across a few times. most: only so many, the largest"""
    P=q['p'];u,inv=np.unique(np.round(P,5),axis=0,return_inverse=True);I=inv.ravel()[q['i']];N=len(u);_,l=connected_components(coo_matrix((np.ones(len(I)*2),(np.r_[I[:,0],I[:,1]],np.r_[I[:,1],I[:,2]])),(N,N)));got=[]
    for k in np.unique(l[I[:,0]]):
        m=u[l==k];c=m.mean(0);_,sv,ax=np.linalg.svd(m-c,full_matrices=False);t=(m-c)@ax[0];w=(m-c)@ax[1]
        if abs(np.linalg.det(ax)+1)<.1:ax[2]*=-1
        t=t if (abs(m[t.argmax(),0])-m[t.argmax(),2])>(abs(m[t.argmin(),0])-m[t.argmin(),2]) else -t;t=(t-t.min())/np.ptp(t);rows=[]
        for x in cuts:
            z=abs(t-x)<=np.sort(abs(t-x))[7];a,e=m[z],w[z];mid=a.mean(0)
            rows.append((mid+ax[1]*(e.max()-e.mean()),mid+ax[1]*(e.min()-e.mean())))
        # the ends reach as far as the feather does
        for r,x in((0,t.argmin()),(-1,t.argmax())):
            a,b_=rows[r];h=(a+b_)/2;a,b_=h+(a-h)*(.8,.3)[r],h+(b_-h)*(.8,.3)[r];d=(m[x]-(a+b_)/2)@ax[0]*ax[0];rows[r]=(a+d,b_+d)
        got.append((np.ptp((m-c)@ax[0])*np.ptp(w),rows))
    got.sort(key=lambda g:-g[0]);p=[];i=[]
    for _,rows in got[:most]:
        o=len(p)
        for a,b_ in rows:p+=[a,b_]
        for r in range(len(rows)-1):k=o+r*2;i+=[[k,k+1,k+3],[k,k+3,k+2]]
    return np.array(p),np.array(i)
def light(b,share,size):
    """fewer triangles; the rest of each point from the nearest one of the detailed bird"""
    V=[];I=[];n=0
    for q in b.parts:
        k=share.get(q['name'],0)
        if not k:continue
        p,i=feathers(q,*k) if q['name']=='Feather' else decimate(q['p'],q['i'],k);d,t=cKDTree(q['p']).query(p,k=3);a=t[:,0]
        J=np.zeros((len(p),len(b.names)))
        for z in range(4):J[np.arange(len(p)),q['j'][a,z]]+=q['w'][a,z]
        two=np.argsort(-J,1)[:,:2];w=np.take_along_axis(J,two,1);w=w[:,0]/np.maximum(w.sum(1),1e-9)
        nn=q['n'][t].mean(1);nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
        V.append(np.c_[p*1,nn,q['c'][t].mean(1),two,w,np.full(len(p),q['name']=='Feather')]);I.append(i+n);n+=len(p)
    return np.concatenate(V),np.concatenate(I)
# ---------- the birds
def part(b,n):return next(q for q in b.parts if q['name']==n)
def longer(b,f,thick=1):
    """the bill, from its root forward"""
    q=part(b,'Beak');z0=q['p'][:,2].min();cy=q['p'][:,1].mean();z=q['p'][:,2]-z0;q['p'][:,2]=z0+z*f;q['p'][:,0]*=thick;q['p'][:,1]=cy+(q['p'][:,1]-cy)*thick;b.tip=q['p'][q['p'][:,2].argmax()].copy()
def paint(b,n,f):q=part(b,n);q['c']=f(q['p'],q['n'],q['c'],q)
flat=lambda c:lambda p,n,o,q:np.tile(np.array(c,float),(len(p),1))
def on(b,q,names):return sum(q['w'][:,k]*np.isin(q['j'][:,k],[b.ix[x] for x in b.names if x.startswith(names)]) for k in range(4))
WHITE,BLACK=np.array([.76,.76,.75]),np.array([.016,.016,.019])
def heron():
    b=Bird('grey-heron');longer(b,1.75,1.3)
    paint(b,'Beak',lambda p,n,o,q:lerp(np.array([.56,.27,.05]),np.array([.62,.40,.10]),smooth(.33,.46,p[:,2])));paint(b,'Leg',flat([.26,.17,.085]))
    paint(b,'Plumage',lambda p,n,o,q:np.minimum(o*1.12,.8))
    # in the air the neck is drawn in
    fold={'Neck1':.62,'Neck2':-.72,'Neck3':-1.15,'Neck4':-1.0,'Neck5':1.15,'Neck6':1.05,'Head':.05}
    def fly(R):
        for n,a in fold.items():R[b.ix[n]][1]=qmul(R[b.ix[n]][1],rx(a))
        return R
    b.fly=fly;return b
def crow():
    b=Bird('crow');longer(b,1.18)
    def c(p,n,o,q):
        z,y=p[:,2],p[:,1];s=z*.75+y*.66;t=smooth(.235,.262,s)*(1-smooth(.318,.338,s));return lerp(np.maximum(o*.8,.008),np.array([.125,.122,.12]),t*np.clip(1-on(b,q,('Wing',)),0,1))
    paint(b,'Plumage',c)
    for q in b.parts:q['c']=lerp(q['c'],q['c'].mean(1,keepdims=True)*[1,1,1.06],np.full(len(q['c']),.8))
    return b
def tern(size,cap,back,bill,legs,fn=None,beak=1,scale=None,leaf={},under=WHITE,tips=None,thick=1):
    b=Bird('common-tern')
    if scale or leaf:b.stretch(scale or {},leaf)
    longer(b,beak,thick);b.size=size;paint(b,'Beak',flat(bill));paint(b,'Leg',flat(legs))
    def body(p,n,o,q):
        up=smooth(-.05,.45,n[:,1]);c=lerp(np.asarray(under),np.asarray(back),up);h=on(b,q,('Head','Neck'));c=lerp(c,np.asarray(under),h);c=lerp(c,np.asarray(back),np.clip(on(b,q,('Wing',))*1.6,0,1));return cap(p,n,c,h)
    def fea(p,n,o,q):
        c=np.tile(np.asarray(back,float),(len(p),1));lum=o.mean(1);c*=np.clip(lum/np.percentile(lum,70),.55,1.12)[:,None]
        if tips is not None:c=lerp(c,np.asarray(tips),smooth(.30,.50,abs(p[:,0]))*.8)
        return c
    paint(b,'Plumage',body);paint(b,'Feather',fea);return b
EYE=(.1766,.118)
def naped():
    def cap(p,n,c,h):
        y,z,x=p[:,1],p[:,2],abs(p[:,0]);back=smooth(.126,.075,z);mid=EYE[0]+.0005-.010*back;half=.0042+.0085*back;t=smooth(1.25,.8,abs(y-mid)/half)*(z<.133)*(z>.062);return lerp(c,BLACK,t*(h>.3))
    return tern(.95,cap,[.60,.62,.64],BLACK,[.02,.02,.02],beak=1.12)
def crested():
    def cap(p,n,c,h):
        y,z=p[:,1],p[:,2];t=smooth(.1765,.180,y+.10*np.maximum(.105-z,0))*smooth(.131,.126,z)*(z>.055);return lerp(c,BLACK,t*(h>.3))
    return tern(1.35,cap,[.30,.315,.335],[.68,.47,.045],[.02,.02,.02],beak=1.25,thick=1.15,tips=[.17,.175,.185])
def noddy():
    B=np.array([.050,.036,.028])
    def cap(p,n,c,h):
        t=smooth(.178,.187,p[:,1])*(h>.3);return lerp(np.tile(B,(len(p),1)),np.array([.44,.43,.42]),t)
    return tern(1.12,cap,B,BLACK,[.02,.016,.014],under=B,beak=1.15,tips=B*.6,leaf={'Tail_L2':.86,'Tail_R2':.86,'Tail_L3':.62,'Tail_R3':.62})
def sandpiper():
    BR=np.array([.105,.080,.053])
    def cap(p,n,c,h):
        y,z,x=p[:,1],p[:,2],abs(p[:,0]);side=smooth(EYE[0]-.010,EYE[0]-.002,y);c=lerp(c,BR,np.clip(side*(h>.3),0,1));brow=smooth(1.3,.7,abs(y-EYE[0]-.0075)/.0028)*(z>.085)*(z<.135);c=lerp(c,WHITE,brow*(h>.3)*.8)
        breast=smooth(.055,.075,z)*smooth(.105,.118,y)*(1-smooth(.165,.175,y))*smooth(.004,.014,x);return lerp(c,BR*1.35,breast*.85)
    return tern(.7,cap,BR,[.075,.058,.045],[.20,.185,.11],beak=1.30,thick=.85,tips=BR*.55,scale={'Shin_L':1.5,'Shin_R':1.5,'Tarsus_L':1.9,'Tarsus_R':1.9,'Toes_L':2.3,'Toes_R':2.3,'Wing_Fore_L':.85,'Wing_Fore_R':.85,'Wing_Hand_L':.8,'Wing_Hand_R':.8},leaf={'Prim':.72,'Tail_L1':.8,'Tail_R1':.8,'Tail_L2':.62,'Tail_R2':.62,'Tail_L3':.42,'Tail_R3':.42})
NEAR={'Plumage':2200,'Feather':((0,.74,1),999),'Beak':60,'Leg':300,'Eye':60,'Eyelid':0,'Claw':0};FAR={'Plumage':330,'Feather':((0,.74,1),130),'Beak':12,'Leg':70,'Eye':0}
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True);head={};data=b''
    def put(a):
        global data
        while len(data)%4:data+=b'\0'
        o=len(data);data+=a.tobytes();return o
    for name,make in dict(heron=heron,crow=crow,naped=naped,crested=crested,noddy=noddy,sandpiper=sandpiper).items():
        b=make();size=getattr(b,'size',1);at,M=b.frames();h=head[name]={'size':size,'hip':round(float(np.linalg.inv(b.ibm[b.ix['Hips']])[1,3]+b.lift),4),'clips':at,'bones':len(b.names),'frames':len(M),'lod':[]}
        for sh in(NEAR,FAR):
            V,I=light(b,sh,size);m=abs(V[:,:3]).max();n=len(V)
            h['lod'].append({'n':n,'i':len(I)*3,'scale':m,'p':put(np.c_[np.round(V[:,:3]/m*32767),V[:,11]*32767].astype('<i2')),'q':put(np.c_[np.round(V[:,3:6]*127),np.zeros(n)].astype('i1')),'c':put(np.c_[np.round(np.sqrt(np.clip(V[:,6:9],0,1))*255),V[:,12]*255].astype('u1')),'j':put(V[:,9:11].astype('u1')),'x':put(I.astype('<u2').ravel())})
        # rows: bone 0 line 0, line 1, line 2, bone 1 ...; columns: poses
        h['m']=put(M.transpose(1,2,0,3).astype('<f2'));T=[l['i']//3 for l in h['lod']];print(name,at,'triangles',T,'points',[l['n'] for l in h['lod']],'lift',round(b.lift,4),flush=True)
    H=json.dumps(head,separators=(',',':')).encode();H+=b' '*(-len(H)%4);open(out,'wb').write(struct.pack('<I',len(H))+H+data);print(len(H)+len(data)+4,'bytes')
