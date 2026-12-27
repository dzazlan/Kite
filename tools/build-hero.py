"""Builds world/data/hero.bin/.json: the player's body, from MakeHuman's CC0 base mesh (npm ara3d-data 1.4.0). Usage: build-hero.py <ara3d-data/assets> <out dir>"""
import gzip,json,struct,sys,numpy as np
from scipy.spatial import cKDTree
A,OUT=sys.argv[1],sys.argv[2]
T={'Uint32Array':np.uint32,'Float32Array':np.float32,'Uint8Array':np.uint8,'Uint16Array':np.uint16}
def load(p):
    b=gzip.open(A+'/'+p).read();n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);sz=max(a['offset']+a['length']*np.dtype(T[a['type']]).itemsize for a in h['arrays']);s=len(b)-sz
    while s%4 or s<8+n:s-=1
    s=(8+n+3)//4*4
    return h['meta'],{a['name']:np.frombuffer(b,T[a['type']],a['length'],s+a['offset']) for a in h['arrays']}
M,B=load('base.pack');TM,TB=load('targets.pack')
P=B['positions'].reshape(-1,3).astype(float).copy()
def target(k,w):
    o,n,s=TM['targets'][k];i=TB['idx'][o:o+n].astype(int)
    v=np.stack([(TB[c+'lo'][o:o+n].astype(np.uint16)|(TB[c+'hi'][o:o+n].astype(np.uint16)<<8)).astype(np.int16) for c in 'xyz'],1)*s
    if not n:return
    assert i.max()<len(P),(k,i.max());np.add.at(P,i,v*w)
W={'macrodetails/asian-male-young':.55,'macrodetails/caucasian-male-young':.25,'macrodetails/african-male-young':.20,
 'macrodetails/universal-male-young-maxmuscle-averageweight':.34,'macrodetails/universal-male-young-maxmuscle-minweight':.30}
for k,w in W.items():target(k,w)
J=lambda n:P[M['joints'][n]].mean(0)
F=B['faceVerts'].reshape(-1,4);U=B['faceUVs'].reshape(-1,4);uv=B['uvs'].reshape(-1,2)
used=np.unique(F);lo=P[used].min(0);hi=P[used].max(0);k=1.78/(hi[1]-lo[1]);off=np.array([0,lo[1],0.])
P=(P-off)*k
if __name__=='__main__' and len(sys.argv)>3:print('range',lo,hi,'faces',len(F),'used',len(used),used.max(),np.unique(B['regions'],return_counts=True));print([b['name'] for b in M['bones'] if not any(x in b['name'] for x in('special','levator','oculi','orbic','risorius','temporalis','tongue','finger','toe','metac'))]);print({n:J(n).round(3).tolist() for n in('spine05____head','spine03____head','spine01____head','neck01____head','head____head','head____tail','upperarm01.L____head','lowerarm01.L____head','wrist.L____head','finger2-1.L____head','finger5-1.L____head','finger3-1.L____head','finger1-1.L____head','upperleg01.L____head','lowerleg01.L____head','foot.L____head')})
V=np.array
unit=lambda v:v/np.linalg.norm(v)
def rotm(a,t):
    a=unit(a);K=V([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+np.sin(t)*K+(1-np.cos(t))*K@K
bones=M['bones'];name={b['name']:i for i,b in enumerate(bones)}
wo,wb,wv=B['wOff'],B['wBone'],B['wVal'];nV=len(P)
Wf=np.zeros((nV,len(bones)),np.float32);r=np.repeat(np.arange(nV),np.diff(wo));Wf[r,wb]=wv
jt={k:P[v].mean(0) for k,v in M['joints'].items()}
head=lambda b:jt[bones[name[b]]['head']];tail=lambda b:jt[bones[name[b]]['tail']]
out={}
for s,g in(('L',1),('R',-1)):
    mcp=[head(f'finger{i}-1.{s}') for i in range(1,6)];wr=head(f'wrist.{s}')
    ax=unit(mcp[4]-mcp[1]);fw=unit(mcp[2]-wr);n=unit(np.cross(ax,fw));n=n if n@V([-.75*g,-.66,0])>0 else -n;fw0=fw;fw=unit(fw-ax*(ax@fw))   # n: out of the palm
    ax=unit(ax-n*(ax@n))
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
    if len(sys.argv)>3:print(s,'radius',np.linalg.norm(Q[0]-C).round(4),'grip-wrist',(grip-wr).round(3),'ax',ax.round(3),'n',n.round(3),'thumb',ang.round(1))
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
eR=np.minimum(P[:,1]-.90,np.where(isarm,LA-.045-along,.5));eR=np.where(isarm,eR,np.minimum(eR,.012+.10*0-((P-nk)@nd)+.022*np.clip(np.abs(P[:,0])/.07,0,1)-.020*np.clip((P[:,2]-nk[2])/.06,0,1)));eR=np.where((G[:,4]>.4),-1,eR)
KN=out['shL'][1];hem=KN+.045
eS=np.where(isarm|(P[:,1]>1.2),-1,np.minimum(P[:,1]-hem,1.035-P[:,1]))
parts=[]   # p,n,uv,G,kind,e,quads
def corner(faces,uvf,p,n,e,kind,g=G):
    key=np.stack([faces.ravel(),uvf.ravel()],1);uq,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel();v=uq[:,0]
    parts.append((p[v],n[v],uv[uq[:,1]],g[v],np.full(len(v),kind),e[v],inv.reshape(-1,4)))
cover=(eR>.02)|(eS>.03)
skin=~cover[F].all(1)
# nothing inside the mouth or behind the eyes is ever seen
corner(F[skin],U[skin],P,N,np.full(nV,.05),0)
f=(eR[F]>0).any(1)&(eR[F]>-.06).all(1);rng=np.random.default_rng(3)
wr1=np.sin(P[:,1]*62+3*np.sin(P[:,0]*21))*np.sin(P[:,0]*35+P[:,2]*30)
R0=P+N*(.0045+.0012*wr1)[:,None]
# cloth does not follow the chest into every hollow: drawn tight from side to side
sm=np.exp(-((P[:,1]-1.27)/.12)**4)*np.clip((P[:,2]-.0)/.05,0,1)*(wa<.4)
ar=np.zeros(nV);fa_=np.linalg.norm(np.cross(P[F[:,2]]-P[F[:,0]],P[F[:,3]]-P[F[:,1]]),axis=1)/8
for c_ in range(4):np.add.at(ar,F[:,c_],fa_)
Z0=R0[:,2].copy();fr=np.where((N[:,2]>.15)&(wa<.4)&(P[:,1]>1.0)&(P[:,1]<1.5))[0]
for v in np.where(sm>.01)[0]:
    w=ar[fr]*np.exp(-((P[fr,0]-P[v,0])**2+(P[fr,1]-P[v,1])**2)/(2*.032**2));R0[v,2]+=((w*Z0[fr]).sum()/w.sum()-R0[v,2])*sm[v]*.95
R0[:,2]+=sm*.008
corner(F[f],U[f],R0,normals(R0,F),eR,1)
f=(eS[F]>0).any(1)&(eS[F]>-.09).all(1);k_=np.clip((1.0-P[:,1])/(1.0-hem),0,1);out_=P*V([1,0,1])-np.stack([np.sign(P[:,0])*out['thL'][0]*np.clip(k_*1.5,0,1),0*k_,0*k_],1);wr2=np.sin(P[:,1]*38+2.2*np.sin(P[:,0]*17+P[:,2]*13))*np.sin(np.arctan2(P[:,2],P[:,0]-np.sign(P[:,0])*.1)*5+P[:,1]*9)
S_=P+N*(.006+.020*k_**1.1+.0045*wr2*np.clip(k_*2,.2,1))[:,None];corner(F[f],U[f],S_,normals(S_,F),eS,2)
# ---- things he wears, made of rings: a grid of points, i round and j up
tree=cKDTree(P[used])
def grid(p,e,kind,uvs=None,weights=None,closed=True,flip=False):
    a,b=p.shape[:2];q=[]
    for i in range(a if closed else a-1):
        for j in range(b-1):
            c=[i*b+j,((i+1)%a)*b+j,((i+1)%a)*b+j+1,i*b+j+1];q.append(c[::-1] if flip else c)
    p=p.reshape(-1,3);q=V(q);g=G[used[tree.query(p)[1]]] if weights is None else np.tile(np.eye(17,dtype=np.float32)[weights],(len(p),1))
    parts.append((p,normals(p,q),np.zeros((len(p),2)) if uvs is None else uvs.reshape(-1,2),g,np.full(len(p),kind),e.reshape(-1),q))
# harness: a belt round the hips, high at the back
torso=P[used][(wa[used]<.15)&(P[used][:,1]>.9)&(P[used][:,1]<1.3)];tc=V([0,0,torso[:,2].mean()])
th=np.linspace(0,2*np.pi,56,endpoint=False);ys=np.linspace(0,1,11);H=np.zeros((56,11,3));E=np.zeros((56,11));UVh=np.zeros((56,11,2))
ang=np.arctan2(torso[:,0],torso[:,2]-tc[2]);rad=np.hypot(torso[:,0],torso[:,2]-tc[2])
for i,t in enumerate(th):
    back=.5-.5*np.cos(t);y0=1.005-.03*back;y1=1.115+.095*back**1.5
    for j,u in enumerate(ys):
        y=y0+(y1-y0)*u;w=np.exp(-((np.angle(np.exp(1j*(ang-t))))/.10)**2-((torso[:,1]-y)/.018)**2);R_=(w*rad).sum()/max(w.sum(),1e-9)
        R_+=.010+.017*np.sin(np.pi*np.clip(u,.0,1))**.35*(.55+.45*back);H[i,j]=[np.sin(t)*R_,y,tc[2]+np.cos(t)*R_];UVh[i,j]=[t/(2*np.pi),u]
grid(H,np.full((56,11),.05),3,UVh)
front=H[0,5];hy=1.09
def tube(line,r,kind,m=8,w=None):
    line=V(line,dtype=float);p=[]
    for i,c in enumerate(line):
        d=unit(line[min(len(line)-1,i+1)]-line[max(0,i-1)]);s=unit(np.cross(d,[.13,.21,.97]));t=np.cross(d,s);rr=r if np.isscalar(r) else r[i];p.append([c+rr*(np.cos(a)*s+np.sin(a)*t) for a in np.linspace(0,2*np.pi,m,endpoint=False)])
    p=V(p).transpose(1,0,2);grid(p,np.full(p.shape[:2],.05),kind,weights=w,flip=True)
z0=front[2]
xs=np.linspace(-.125,.125,13);tube([[x,hy+.004-.25*x*x*0,z0+.030-1.5*x*x] for x in xs],.0085,4,8,0)
for g in(1,-1):tube([[g*.118,hy-.022,z0+.006],[g*.121,hy,z0+.010],[g*.118,hy+.024,z0+.006]],.011,4,7,0);tube([[g*.12,hy,z0+.008],[g*.155,hy+.004,z0-.018],[g*.175,hy+.01,z0-.055]],.013,3,7,0)
hook=[0,hy-.004,z0+.036];tube([[0,hy+.010,z0+.030],[0,hy+.004,z0+.058],[0,hy+.020,z0+.075],[0,hy+.045,z0+.068]],[.007,.007,.006,.005],4,7,0)
out['hook']=V([0,hy+.014,z0+.062])
# helmet: round the skull, open at the face, down over the ears and to the neck
hd=P[used][(G[used,4]>.9)&(P[used][:,1]>out['head'][1]+.05)];lo_,hi_=hd.min(0),hd.max(0);brow=out['head'][1]
eyeL=P[M['joints']['eye.L____head']].mean(0);c=V([0,eyeL[1]+.012,(lo_[2]+hi_[2])/2-.004]);rr=V([(hi_[0]-lo_[0])/2+.017,hi_[1]-c[1]+.024,(hi_[2]-lo_[2])/2+.028])
nu,nv=40,18;hp=np.zeros((nu,nv,3));he=np.zeros((nu,nv))
for i,t in enumerate(np.linspace(0,2*np.pi,nu,endpoint=False)):
    for j,v in enumerate(np.linspace(-.62,np.pi/2-.001,nv)):
        d=V([np.sin(t)*np.cos(v),np.sin(v),np.cos(t)*np.cos(v)]);q=np.sign(d)*np.abs(d)**.94;hp[i,j]=c+rr*q;f_=np.cos(t);rim=c[1]+(.045 if f_>.45 else .045-.115*np.clip((.45-f_)/.55,0,1)**.8);he[i,j]=hp[i,j,1]-rim
grid(hp,he,5,weights=4)
# sunglasses: two lenses on a bend round the face, and their arms
fz=P[used][(np.abs(P[used][:,0])<.05)&(np.abs(P[used][:,1]-eyeL[1])<.012)][:,2].max();nu,nv=33,9;gp=np.zeros((nu,nv,3));ge=np.zeros((nu,nv))
for i,x in enumerate(np.linspace(-1,1,nu)):
    for j,y in enumerate(np.linspace(-1,1,nv)):
        X=x*.069;gp[i,j]=[X,eyeL[1]+.001+y*.024,fz+.010-5.2*X*X-.004*y*y];lx=(abs(X)-.034)/.033;ly=(y*.024-(.002))/.021;l=1-(abs(lx)**2.6+abs(ly)**2.6)**(1/2.6);br=min(1-abs(X)/.012,1-abs(y*.024-.010)/.0045);ge[i,j]=max(l*.02,br*.004)
grid(gp,ge,6,weights=4,closed=False)
for g in(1,-1):tube([[g*.066,eyeL[1]+.010,fz-.014],[g*.076,eyeL[1]+.010,fz-.045],[g*.078,eyeL[1]+.008,fz-.10]],.0025,6,5,4)
for g,k_ in((1,'eye.L____head'),(-1,'eye.R____head')):
    q=P[M['joints'][k_]].mean(0);a=np.linspace(0,2*np.pi,10,endpoint=False);e=np.linspace(-np.pi/2,np.pi/2,7);p=V([[q+.0125*V([np.cos(y)*np.cos(t),np.sin(y),np.cos(y)*np.sin(t)]) for y in e] for t in a]);grid(p,np.full((10,7),.05),7,weights=4,flip=True)
# ---- together
p=np.concatenate([x[0] for x in parts]);n=np.concatenate([x[1] for x in parts]);t=np.concatenate([x[2] for x in parts]);g=np.concatenate([x[3] for x in parts]);kind=np.concatenate([x[4] for x in parts]);e=np.concatenate([x[5] for x in parts]);q=[];b=0
for x in parts:q.append(x[6]+b);b+=len(x[0])
q=np.concatenate(q);tri=np.concatenate([q[:,[0,1,2]],q[:,[0,2,3]]]);a=np.linalg.norm(np.cross(p[tri[:,1]]-p[tri[:,0]],p[tri[:,2]]-p[tri[:,0]]),axis=1);tri=tri[a>1e-9]
# outside is where normals point: turn what is wound the wrong way
fn=np.cross(p[tri[:,1]]-p[tri[:,0]],p[tri[:,2]]-p[tri[:,0]]);bad=(fn*n[tri].sum(1)).sum(1)<0;assert bad.mean()<.02,bad.mean()
# how much sky each point sees, from the bodies round it
area=np.zeros(len(p));fa=np.linalg.norm(fn,axis=1)/6
for c_ in range(3):np.add.at(area,tri[:,c_],fa)
kd=cKDTree(p);occ=np.zeros(len(p))
for i,nb in enumerate(kd.query_ball_point(p,.13)):
    nb=V(nb);d=p[nb]-p[i];l=np.linalg.norm(d,axis=1);m=l>.012;d=d[m]/l[m,None];cs=np.clip(d@n[i],0,1);fc=np.clip(-(n[nb[m]]*d).sum(1),0,1);occ[i]=(area[nb[m]]*cs*fc/(np.pi*l[m]**2+area[nb[m]])).sum()
ao=np.clip(1-occ*.9,.25,1)
o4=np.argsort(-g,1)[:,:4];w4=np.take_along_axis(g,o4,1);w4/=w4.sum(1,keepdims=True);w8=np.floor(w4*255+.5).astype(int);w8[:,0]+=255-w8.sum(1)
sc=float(np.abs(p).max()*1.0001);bufs=[('p',np.round(p/sc*32767).astype('<i2')),('nr',np.round(n*127).astype('i1')),('uv',np.round(np.clip(t,0,1)*65535).astype('<u2')),('b',o4.astype('u1')),('w',w8.astype('u1')),('k',np.stack([kind,np.round(ao*255),np.round(np.clip(e/.06*127+128,0,255)),kind*0],1).astype('u1')),('x',tri.astype('<u2'))]
assert len(p)<65536
blob=b'';H={'n':len(p),'i':int(tri.size),'s':sc}
for k_,a in bufs:
    while len(blob)%4:blob+=b'\0'
    H[k_]=len(blob);blob+=a.tobytes()
H['joints']={k_:[round(float(x),4) for x in v] for k_,v in out.items()}
open(OUT+'/hero.bin','wb').write(blob);json.dump(H,open(OUT+'/hero.json','w'),separators=(',',':'))
print('points',len(p),'triangles',len(tri),'bytes',len(blob),'gz',len(gzip.compress(blob)),'bad',bad.mean(),{int(k):int((kind==k).sum()) for k in np.unique(kind)})
