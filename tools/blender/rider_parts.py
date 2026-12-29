"""Step 1 of 2: the parts of the rider as plain arrays, from MakeHuman's CC0 body (npm package ara3d-data 1.4.0).
Body with an athlete's build, 1.80 m, fingers closed round the bar; T-shirt, board shorts, waist harness with spreader bar, eyes, brows, hair.
build_rider.py imports this file and does the rest in Blender. PARTS[name] = dict(p, uv, g, e, q, along): points, picture coordinates, bone weights (17 bones),
distance to the cloth's edge in metres, four-sided faces, and how far down the arm a point lies (0 to 1, only on sleeves)."""
import gzip,json,struct,sys,numpy as np
from scipy.spatial import cKDTree
from PIL import Image,ImageFilter
A=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else sys.argv[1]
HEIGHT=1.80   # metres
TY={'Uint32Array':np.uint32,'Float32Array':np.float32,'Uint8Array':np.uint8,'Uint16Array':np.uint16}
def load(p):
    b=gzip.open(A+'/'+p).read();n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);sz=max(a['offset']+a['length']*np.dtype(TY[a['type']]).itemsize for a in h['arrays']);s=len(b)-sz
    while s%4 or s<8+n:s-=1
    s=(8+n+3)//4*4
    return h['meta'],{a['name']:np.frombuffer(b,TY[a['type']],a['length'],s+a['offset']) for a in h['arrays']}
M,B=load('base.pack');TM,TB=load('targets.pack')
P=B['positions'].reshape(-1,3).astype(float).copy()
def target(k,w):
    o,n,s=TM['targets'][k];i=np.cumsum(TB['idx'][o:o+n].astype(int))   # each number says how far on the next point is
    v=np.stack([(TB[c+'lo'][o:o+n].astype(np.uint16)|(TB[c+'hi'][o:o+n].astype(np.uint16)<<8)).astype(np.int16).cumsum(dtype=np.int64) for c in 'xyz'],1)*s   # and so are the ways the points go
    if not n:return
    assert i.max()<len(P),(k,i.max());np.add.at(P,i,v*w)
W={'macrodetails/caucasian-male-young':.50,'macrodetails/asian-male-young':.30,'macrodetails/african-male-young':.20,
 'macrodetails/universal-male-young-maxmuscle-averageweight':.55,'macrodetails/universal-male-young-averagemuscle-averageweight':.15,'macrodetails/universal-male-young-maxmuscle-minweight':.30,
 'head/head-age-incr':.12,'chin/chin-width-incr':.12,'mouth/mouth-upperlip-volume-decr':.15}   # a trained man of about thirty: first what he is made of, then his build, then small changes to the face
# fuller arms and legs: the small mesh of a phone takes something off every limb, so they are made a little stronger than life
for s in'lr':
    for k,w in(('upperarm-muscle',1.),('upperarm-shoulder-muscle',.9),('lowerarm-muscle',1.),('upperleg-muscle',.8),('lowerleg-muscle',.6),('upperarm-scale-depth',.2),('upperarm-scale-horiz',.2),('lowerarm-scale-horiz',.2),('upperleg-scale-horiz',.2),('lowerleg-scale-depth',.12),('lowerleg-scale-horiz',.25)):W[f'armslegs/{s}-{k}-incr']=w
for k,w in W.items():target(k,w)
J=lambda n:P[M['joints'][n]].mean(0)
F=B['faceVerts'].reshape(-1,4);U=B['faceUVs'].reshape(-1,4);uv=B['uvs'].reshape(-1,2)
used=np.unique(F);lo=P[used].min(0);hi=P[used].max(0);k=HEIGHT/(hi[1]-lo[1]);off=np.array([0,lo[1],0.])
HS=[abs(P[a][i]-P[b][i])*1. for i,(a,b) in enumerate(((5399,11998),(791,881),(962,5320)))]   # what hair is scaled by
P=(P-off)*k
V=np.array
unit=lambda v:v/np.linalg.norm(v)
def rotm(a,t):
    a=unit(a);K=V([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
bones=M['bones'];name={b['name']:i for i,b in enumerate(bones)}
wo,wb,wv=B['wOff'],B['wBone'],B['wVal'];nV=len(P)
Wf=np.zeros((nV,len(bones)),np.float32);r=np.repeat(np.arange(nV),np.diff(wo));Wf[r,wb]=wv
jt={k:P[v].mean(0) for k,v in M['joints'].items()}
head=lambda b:jt[bones[name[b]]['head']];tail=lambda b:jt[bones[name[b]]['tail']]
out={};PALM={}
for s,g in(('L',1),('R',-1)):
    mcp=[head(f'finger{i}-1.{s}') for i in range(1,6)];wr=head(f'wrist.{s}')
    ax=unit(mcp[4]-mcp[1]);fw=unit(mcp[2]-wr);n=unit(np.cross(ax,fw));n=n if n@V([-.75*g,-.66,0])>0 else -n;fw0=fw;fw=unit(fw-ax*(ax@fw))   # n: out of the palm
    ax=unit(ax-n*(ax@n));PALM[s]=(n,ax)
    R={}
    def curl(i,angs,axis):
        T=np.eye(4)
        for j,a in enumerate(angs):
            b=f'finger{i}-{j+1}.{s}';c=head(b);d=unit(tail(b)-c);h=axis if np.cross(axis,d)@n>0 else -axis
            L=np.eye(4);L[:3,:3]=rotm(h,np.radians(a));L[:3,3]=c-L[:3,:3]@c;T=T@L;R[name[b]]=T.copy()
    for i,a in((2,(50,62,38)),(3,(54,64,38)),(4,(56,64,38)),(5,(56,62,38))):curl(i,a,ax)
    # the thumb goes round the other way and lies under the bar, against the first finger
    b1=f'finger1-1.{s}';c=head(b1);T=np.eye(4)
    d=unit(tail(f'finger1-3.{s}')-c);want=unit(n*.80+fw*.42+ax*.28);h=unit(np.cross(d,want));ang=np.degrees(np.arccos(np.clip(d@want,-1,1)))
    for j,a in enumerate((ang*.62,ang*.30,ang*.30)):
        b=f'finger1-{j+1}.{s}';c=head(b);L=np.eye(4);L[:3,:3]=rotm(h,np.radians(a));L[:3,3]=c-L[:3,:3]@c;T=T@L;R[name[b]]=T.copy()
    ap=lambda T,p:T[:3,:3]@p+T[:3,3]
    pts=[]
    for i in(2,3,4,5):
        q=[head(f'finger{i}-1.{s}')]+[ap(R[name[f'finger{i}-{j}.{s}']],tail(f'finger{i}-{j}.{s}')) for j in(1,2,3)];pts.append(q)
    mid=np.mean(pts,0);mm=[(mid[0]+mid[1])/2,(mid[1]+mid[2])/2,(mid[2]+mid[3])/2]
    e1,e2=fw,n;Q=V([[p@e1,p@e2] for p in mm]);C=np.linalg.solve(2*(Q[1:]-Q[0]),(Q[1:]**2).sum(1)-(Q[0]**2).sum());grip=e1*C[0]+e2*C[1]+ax*(np.mean([m@ax for m in mm]))
    # move the skin
    w=Wf[:,list(R)];tot=w.sum(1);idx=np.where(tot>0)[0];new=P[idx]*(1-tot[idx,None])
    for k_,T in R.items():new+=Wf[idx,k_][:,None]*(P[idx]@T[:3,:3].T+T[:3,3])
    P[idx]=new
    out.update({'ua'+s:head(f'upperarm01.{s}'),'fa'+s:head(f'lowerarm01.{s}'),'ha'+s:wr,'th'+s:head(f'upperleg01.{s}'),'sh'+s:head(f'lowerleg01.{s}'),'fo'+s:head(f'foot.{s}'),'kn'+s:wr+fw0*.1,'grip'+s:grip,'ax'+s:ax})
    out['toe'+s]=out['fo'+s]+V([0,-.05,.17])
out.update(pelvis=(out['thL']+out['thR'])/2,spine=head('spine04'),chest=head('spine02'),neck=head('neck01'),head=head('head'))
out['pelvis'][0]=0;top=P[used][:,1].max();out['top']=V([0,top,out['head'][2]])
# 163 bones to the 17 of the game
def to(b):
    s=b[-1] if b[-2:] in('.L','.R') else '';q=0 if s!='R' else 3
    if b.startswith(('upperleg',)):return[(11+q,1)]
    if b.startswith('lowerleg'):return[(12+q,1)]
    if b.startswith(('foot','toe')):return[(13+q,1)]
    if b.startswith('shoulder01'):return[(2,.55),(5+q,.45)]
    if b.startswith('upperarm'):return[(5+q,1)]
    if b.startswith('lowerarm01'):return[(6+q,1)]
    if b.startswith('lowerarm02'):return[(6+q,.55),(7+q,.45)]
    if b.startswith(('wrist','finger','metacarpal')):return[(7+q,1)]
    if b.startswith(('clavicle','breast','spine02','spine01')):return[(2,1)]
    if b.startswith(('spine03','spine04')):return[(1,1)]
    if b.startswith(('root','pelvis','spine05')):return[(0,1)]
    if b.startswith('neck'):return[(3,1)]
    return[(4,1)]
G=np.zeros((nV,17),np.float32)
for i,b in enumerate(bones):
    for t,x in to(b['name']):G[:,t]+=Wf[:,i]*x
G/=np.maximum(G.sum(1,keepdims=True),1e-6)
def normals(p,q):
    n=np.zeros_like(p);t=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);f=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]])
    for c in range(3):np.add.at(n,t[:,c],f)
    return n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12)
N=normals(P,F)
arm=lambda s:(5,6,7) if s=='L' else(8,9,10)
wa=G[:,5:11].sum(1);wl=G[:,11:17].sum(1)
# how far along the arm, in metres from the shoulder
along=np.zeros(nV)
for s in'LR':
    c=G[:,list(arm(s))].sum(1)>.35;a,b,h=out['ua'+s],out['fa'+s],out['ha'+s];l1=np.linalg.norm(b-a);d1,d2=unit(b-a),unit(h-b);t1=(P-a)@d1;t2=(P-b)@d2+l1;along=np.where(c,np.where(G[:,arm(s)[0]]>.5,np.minimum(t1,l1),np.maximum(t2,t1*.0)),along)
LA=np.linalg.norm(out['faL']-out['uaL'])+np.linalg.norm(out['haL']-out['faL'])
isarm=wa>.5
nk=out['neck'];nd=unit(out['head']-nk)
LU=np.linalg.norm(out['faL']-out['uaL']);HEM=.972;SL=LU*.62   # a fitted T-shirt: to just under the harness, sleeves to the middle of the upper arm
eR=np.where(isarm,SL-along,P[:,1]-HEM);eR=np.where(isarm,eR,np.minimum(eR,.016-((P-nk)@nd)+.022*np.clip(np.abs(P[:,0])/.07,0,1)-.020*np.clip((P[:,2]-nk[2])/.06,0,1)));eR=np.where(isarm,eR,np.minimum(eR,(.4-G[:,4])*.15))
hem=out['shL'][1]+.105;eS=np.where(isarm|(P[:,1]>1.2),-1,np.minimum(P[:,1]-hem,1.045-P[:,1]))   # board shorts: from under the shirt to the middle of the thigh
parts=[]   # p,n,uv,G,kind,e,quads,along
def corner(faces,uvf,p,n,e,kind,g=G):
    key=np.stack([faces.ravel(),uvf.ravel()],1);uq,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();v=uq[:,0]
    parts.append((p[v],n[v],uv[uq[:,1]],g[v],np.full(len(v),kind),e[v],inv.reshape(-1,4),np.where(isarm[v],np.clip(along[v]/LA,.004,1),0)))
cover=(eR>.035)|(eS>.045)
skin=~cover[F].all(1)
# nothing inside the mouth or behind the eyes is ever seen
corner(F[skin],U[skin],P,N,np.full(nV,.05),0)
f=(eR[F]>0).any(1)&(eR[F]>-.06).all(1)
# the shirt: drawn tight over every hollow, smoothed again and again and pushed out of the body where it went in, then hung loose with folds
ed=np.unique(np.sort(np.concatenate([F[f][:,[i,(i+1)%4]] for i in range(4)]),1),axis=0);deg=np.bincount(ed.ravel(),minlength=nV).clip(1)
ar_=np.clip((wa-.15)/.5,0,1);used_=np.zeros(nV,bool);used_[used]=True;sm=(1-.75*ar_)*np.where((P[:,1]>1.35)&~isarm,np.clip(eR/.05,0,1),1);R0=P+N*.0045
for it in range(60):
    q=np.zeros_like(R0);np.add.at(q,ed[:,0],R0[ed[:,1]]);np.add.at(q,ed[:,1],R0[ed[:,0]]);q/=deg[:,None];R0+=(q-R0)*(sm*.55)[:,None]
    if it%6==5:
        # soft parts give way a little under neoprene
        d=((R0-P)*N).sum(1);lim=np.where(it<59,.002,.0045);R0+=N*np.maximum(lim-d,0)[:,None]
lo=np.clip((1.10-P[:,1])/.10,0,1)*(1-ar_);R0[:,1]+=(P[:,1]-R0[:,1])*lo   # the hem hangs where it was cut, straight round the hips and over every hollow
ho=np.where((P[:,1]>.93)&(P[:,1]<1.12)&~isarm&(np.abs(P[:,0])<.24)&used_)[0];zc=P[ho,2].mean();ha=np.arctan2(P[ho,0],P[ho,2]-zc);hr=np.hypot(P[ho,0],P[ho,2]-zc)
for v in np.where(lo>0)[0]:
    a_=np.arctan2(P[v,0],P[v,2]-zc);w=np.exp(-(np.angle(np.exp(1j*(ha-a_)))/.16)**2-((P[ho,1]-max(P[v,1],.94))/.025)**2);w/=w.sum();r_=(w*hr**12).sum()**(1/12)+.006;R0[v]+=(V([np.sin(a_)*r_,P[v,1],zc+np.cos(a_)*r_])-R0[v])*lo[v]
TOR=P[(P[:,1]>1.08)&(P[:,1]<1.44)&(ar_<.5)&used_&(np.abs(P[:,0])<.26)];TA=np.arctan2(TOR[:,0],TOR[:,2]-zc)
for v in np.where((P[:,1]>1.13)&(P[:,1]<1.40)&(ar_<.3)&used_&(np.abs(P[:,0])<.24))[0]:
    a_=np.arctan2(P[v,0],P[v,2]-zc);t=np.clip((1.40-P[v,1])/.27,0,1);r_=[]
    for y_ in(1.385,1.13):
        if (a_,y_) and True:
            q_=TOR[np.abs(np.angle(np.exp(1j*(TA-a_))))<.16];w=np.exp(-((q_[:,1]-y_)/.016)**2)+1e-9;r_.append((w*np.hypot(q_[:,0],q_[:,2]-zc)).sum()/w.sum())
    want=r_[0]*(1-t)+r_[1]*t;have=np.hypot(R0[v,0],R0[v,2]-zc)
    if want>have:R0[v,[0,2]]=V([0,zc])+(R0[v,[0,2]]-V([0,zc]))*(1+(want/have-1)*.85*min(1,4*t,4*(1-t)+.3))
N1=normals(R0,F);dn=np.clip((1.36-P[:,1])/.12,0,1)*(1-ar_);bl=np.exp(-((P[:,1]-1.245)/.055)**2)*(1-ar_);hm=np.clip((1.03-P[:,1])/.09,0,1)*(1-ar_);slv=np.clip(along/SL,0,1.1)*ar_
th_a=np.arctan2(P[:,0],P[:,2]);fold=np.sin(th_a*7+3*np.sin(P[:,1]*9))*.0022*np.clip(dn+hm,0,1)+np.sin(P[:,1]*70+2.5*np.sin(th_a*3))*.0028*bl+np.sin(along*75+th_a*4)*.0016*slv
R0+=N1*(.003+.004*dn+.007*bl+.009*hm+.010*slv**1.5+fold*.6)[:,None];R0[:,1]-=.007*slv**2
corner(F[f],U[f],R0,normals(R0,F),eR,1);SUIT=parts[-1]
# the shorts: wide at the hem, a few long folds
f=(eS[F]>0).any(1)&(eS[F]>-.09).all(1);k_=np.clip((1.0-P[:,1])/(1.0-hem),0,1);wr2=np.sin(P[:,1]*30+2.2*np.sin(P[:,0]*17+P[:,2]*13))*np.sin(np.arctan2(P[:,2],P[:,0]-np.sign(P[:,0])*.1)*5+P[:,1]*9)
ed2=np.unique(np.sort(np.concatenate([F[f][:,[i,(i+1)%4]] for i in range(4)]),1),axis=0);deg2=np.bincount(ed2.ravel(),minlength=nV).clip(1);S_=P+N*(.0055+.026*k_**1.1+.0042*wr2*np.clip(k_*2,.0,1))[:,None];ns=normals(S_,F);S0=S_.copy();top_=np.clip((P[:,1]-.74)/.08,0,1)*np.clip((1.02-P[:,1])/.04,0,1)
for it in range(40):
    q=np.zeros_like(S_);np.add.at(q,ed2[:,0],S_[ed2[:,1]]);np.add.at(q,ed2[:,1],S_[ed2[:,0]]);q/=deg2[:,None];S_=S_+(q-S_)*(top_*.6)[:,None]
    if it%5==4:d=((S_-S0)*ns).sum(1);S_=S_+ns*(np.maximum(-.004-d,0)*top_)[:,None]
corner(F[f],U[f],S_,normals(S_,F),eS,2)
# ---- things he wears, made of rings: a grid of points, i round and j up
tree=cKDTree(P[used])
def grid(p,e,kind,uvs=None,weights=None,closed=True,flip=False):
    a,b=p.shape[:2];q=[]
    for i in range(a if closed else a-1):
        for j in range(b-1):
            c=[i*b+j,((i+1)%a)*b+j,((i+1)%a)*b+j+1,i*b+j+1];q.append(c[::-1] if flip else c)
    p=p.reshape(-1,3);q=V(q);g=G[used[tree.query(p)[1]]] if weights is None else np.tile(np.eye(17,dtype=np.float32)[weights],(len(p),1))
    parts.append((p,normals(p,q),np.zeros((len(p),2)) if uvs is None else uvs.reshape(-1,2),g,np.full(len(p),kind),e.reshape(-1),q,np.zeros(len(p))))
# the shade inside the collar: seen only from his own eyes, where his head is not drawn
ca=np.linspace(0,2*np.pi,28,endpoint=False);cq=V([[[np.sin(t)*r,nk[1]-.075-.02*np.cos(t)*r/.1,nk[2]+.012+np.cos(t)*r] for r in(.082,.05,.001)] for t in ca]);grid(cq,np.full((28,3),.05),12,weights=2)
# harness: a belt round the hips, high at the back
torso=SUIT[0];torso=torso[(np.abs(torso[:,0])<.22)&(torso[:,1]>.95)&(torso[:,1]<1.3)];tc=V([0,0,torso[:,2].mean()])
th=np.linspace(0,2*np.pi,56,endpoint=False);ys=np.linspace(0,1,11);H=np.zeros((56,11,3));E=np.zeros((56,11));UVh=np.zeros((56,11,2))
ang=np.arctan2(torso[:,0],torso[:,2]-tc[2]);rad=np.hypot(torso[:,0],torso[:,2]-tc[2])
for i,t in enumerate(th):
    back=.5-.5*np.cos(t);y0=1.022-.012*back;y1=1.124+.034*back**1.5
    for j,u in enumerate(ys):
        y=y0+(y1-y0)*u;w=np.exp(-((np.angle(np.exp(1j*(ang-t))))/.10)**2-((torso[:,1]-y)/.018)**2);R_=(w*rad).sum()/max(w.sum(),1e-9)
        R_+=.008+.012*np.sin(np.pi*np.clip(u,.0,1))**.35*(.55+.45*back);H[i,j]=[np.sin(t)*R_,y,tc[2]+np.cos(t)*R_];UVh[i,j]=[t/(2*np.pi),u]
grid(H,np.full((56,11),.05),3,UVh)
front=H[0,5];hy=1.09
def tube(line,r,kind,m=8,w=None):
    line=V(line,dtype=float);p=[]
    for i,c in enumerate(line):
        d=unit(line[min(len(line)-1,i+1)]-line[max(0,i-1)]);s=unit(np.cross(d,[.13,.21,.97]));t=np.cross(d,s);rr=r if np.isscalar(r) else r[i];p.append([c+rr*(np.cos(a)*s+np.sin(a)*t) for a in np.linspace(0,2*np.pi,m,endpoint=False)])
    p=V(p).transpose(1,0,2);grid(p,np.full(p.shape[:2],.05),kind,weights=w,flip=True)
z0=front[2]
def ring(y,t):   # the harness' outside at a height and an angle
    j=np.clip((y-H[:,:,1].min(1))/(H[:,:,1].max(1)-H[:,:,1].min(1)),0,1)*10;i=(t/(2*np.pi)*56)%56;i0=int(i)%56;i1=(i0+1)%56;f_=i-int(i);p0=lambda i_:H[i_][int(j[i_])]*(1-j[i_]%1)+H[i_][min(10,int(j[i_])+1)]*(j[i_]%1);return p0(i0)*(1-f_)+p0(i1)*f_
def strap(line,w,kind,th_=.0022,up=(0,1,0),wt=None):   # a flat band along points: uv along and across
    line=V(line,dtype=float);m=[(-1,-1),(-1,1),(1,1),(1,-1)];p=[];uv_=[]
    for i,c in enumerate(line):
        d=unit(line[min(len(line)-1,i+1)]-line[max(0,i-1)]);u=V(up,dtype=float);u=unit(u-d*(u@d));o_=np.cross(d,u);p.append([c+u*w/2*b+o_*th_*a for a,b in m]);uv_.append([[i/(len(line)-1),.5+.5*b] for a,b in m])
    grid(V(p).transpose(1,0,2),np.full((4,len(line)),.05),kind,V(uv_).transpose(1,0,2),weights=wt)
out3=lambda p,d:p+unit(p*V([1,0,1])-tc*V([1,0,1]))*d
# spreader bar: a flat arch of steel, thicker in the middle, on a pad; two straps on either side pull it to the belt
xs=np.linspace(-.150,.150,17);bow=lambda x:z0+.030-1.55*x*x
strap([[x,hy,bow(x)-.012] for x in np.linspace(-.135,.135,13)],.074,3,.007)
for dy in(-.013,.013):tube([[x,hy+dy*(1-.25*(x/.15)**2),bow(x)] for x in xs],.0062,4,8,0)
strap([[x,hy,bow(x)] for x in xs],.030,4,.0032,wt=0)
for g in(1,-1):
    e=V([g*.150,hy,bow(.150)]);tube([e+[0,-.036,.001],e+[g*.004,0,.003],e+[0,.036,.001]],.0070,4,8,0)
    for dy in(-.026,.026):
        pt=[e+[0,dy,.003]]+[out3(ring(hy+dy*1.15,g*t),.004) for t in np.linspace(.95,1.9,9)];strap(pt,.024,11)
        b_=out3(ring(hy+dy*1.15,g*1.20),.007);b2=out3(ring(hy+dy*1.15,g*1.32),.007);strap([b_,(b_+b2)/2,b2],.034,4,.0035)
tube([[0,hy-.012,z0+.028],[0,hy-.010,z0+.050],[0,hy+.004,z0+.070],[0,hy+.026,z0+.074],[0,hy+.044,z0+.064]],[.0085,.0085,.008,.007,.0055],4,9,0)
out['hook']=V([0,hy+.014,z0+.062])
eyeL=P[M['joints']['eye.L____head']].mean(0)
# things that belong to the head come from the same source and are laid on it as the source says: each point hangs on three points of the body
def proxy(file,kind,push=0):
    hm,a=load('proxies/'+file+'.pack');rf=a['refs'].reshape(-1,3).astype(int);sc=V([HS[i]/hm['scale'][i][2] for i in range(3)])
    q=(P[rf]*a['weights'].reshape(-1,3)[:,:,None]).sum(1)+a['offsets'].reshape(-1,3)*sc*k
    f=a['faceVerts'].reshape(-1,4).astype(int);u=a['faceUVs'].reshape(-1,4).astype(int);t=a['uvs'].reshape(-1,2);n=normals(q,f)
    if ((q-V([0,eyeL[1],out['head'][2]]))*n).sum()<0 and kind!=7:n=-n
    q=q+n*push;key=np.stack([f.ravel(),u.ravel()],1);uq,inv=np.unique(key,axis=0,return_inverse=True)
    parts.append((q[uq[:,0]],n[uq[:,0]],t[uq[:,1]],np.tile(np.eye(17,dtype=np.float32)[4],(len(uq),1)),np.full(len(uq),kind),np.full(len(uq),.05),inv.ravel().reshape(-1,4),np.zeros(len(uq))))
proxy('eyes_low-poly',7);proxy('eyebrows_eyebrow001',9,.0006);proxy('hair_short01',8)
# no strand in the face and none under the ears
x=parts[-1];c=x[0][x[6]].mean(1);ey=eyeL[1];x=list(x);x[6]=x[6][~((c[:,1]<ey+.052)&(c[:,2]>.075)|(c[:,1]<ey-.035)&(c[:,2]>-.02))];parts[-1]=tuple(x)
# the drawstring of the shorts: a bow's two ends under the harness
fz_=lambda x,y:max(SUIT[0][(np.abs(SUIT[0][:,0]-x)<.03)&(np.abs(SUIT[0][:,1]-y)<.03)][:,2].max(initial=0),parts[2][0][(np.abs(parts[2][0][:,0]-x)<.03)&(np.abs(parts[2][0][:,1]-y)<.03)][:,2].max(initial=0))
for g in(1,-1):tube([[g*.004,.985,fz_(0,.985)+.003],[g*.014,.962,fz_(.01,.96)+.006],[g*.020,.925,fz_(.02,.93)+.005],[g*.026,.880,fz_(.02,.88)+.005]],.0027,10,5,0)
NAMES={0:'skin',1:'shirt',2:'shorts',3:'belt',4:'metal',7:'eyes',8:'hair',9:'brows',10:'string',11:'webbing',12:'collar'}
PARTS={}
for kind,name_ in NAMES.items():
    x=[t for t in parts if t[4][0]==kind];b=0;q=[]
    for t in x:q.append(t[6]+b);b+=len(t[0])
    PARTS[name_]=dict(p=np.concatenate([t[0] for t in x]),n=np.concatenate([t[1] for t in x]),uv=np.concatenate([t[2] for t in x]),g=np.concatenate([t[3] for t in x]),e=np.concatenate([t[5] for t in x]),q=np.concatenate(q),along=np.concatenate([t[7] for t in x]))
JOINTS={k_:[round(float(x),4) for x in v] for k_,v in out.items()}
if __name__=='__main__':print({n:(len(x['p']),2*len(x['q'])) for n,x in PARTS.items()},JOINTS)
