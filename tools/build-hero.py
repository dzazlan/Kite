"""Builds world/data/hero.bin/.json: the player's body, from MakeHuman's CC0 base mesh (npm ara3d-data 1.4.0). Usage: build-hero.py <ara3d-data/assets> <out dir>"""
import gzip,json,struct,sys,numpy as np
from scipy.spatial import cKDTree
from PIL import Image,ImageFilter
A,OUT=sys.argv[1],sys.argv[2]
TY={'Uint32Array':np.uint32,'Float32Array':np.float32,'Uint8Array':np.uint8,'Uint16Array':np.uint16}
def load(p):
    b=gzip.open(A+'/'+p).read();n=struct.unpack('<I',b[4:8])[0];h=json.loads(b[8:8+n]);sz=max(a['offset']+a['length']*np.dtype(TY[a['type']]).itemsize for a in h['arrays']);s=len(b)-sz
    while s%4 or s<8+n:s-=1
    s=(8+n+3)//4*4
    return h['meta'],{a['name']:np.frombuffer(b,TY[a['type']],a['length'],s+a['offset']) for a in h['arrays']}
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
HS=[abs(P[a][i]-P[b][i])*1. for i,(a,b) in enumerate(((5399,11998),(791,881),(962,5320)))]   # what hair is scaled by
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
LU=np.linalg.norm(out['faL']-out['uaL']);HEM=.945;SL=LU*.74   # a T-shirt: to the hips, sleeves to a hand above the elbow
eR=np.where(isarm,SL-along,P[:,1]-HEM);eR=np.where(isarm,eR,np.minimum(eR,.016-((P-nk)@nd)+.022*np.clip(np.abs(P[:,0])/.07,0,1)-.020*np.clip((P[:,2]-nk[2])/.06,0,1)));eR=np.where(isarm,eR,np.minimum(eR,(.4-G[:,4])*.15))
hem=out['shL'][1]+.050;eS=np.where(isarm|(P[:,1]>1.2),-1,np.minimum(P[:,1]-hem,1.045-P[:,1]))   # board shorts: from under the shirt to above the knee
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
N1=normals(R0,F);dn=np.clip((1.36-P[:,1])/.12,0,1)*(1-ar_);bl=np.exp(-((P[:,1]-1.245)/.055)**2)*(1-ar_);hm=np.clip((1.03-P[:,1])/.09,0,1)*(1-ar_);slv=np.clip(along/SL,0,1.1)*ar_
th_a=np.arctan2(P[:,0],P[:,2]);fold=np.sin(th_a*7+3*np.sin(P[:,1]*9))*.0022*np.clip(dn+hm,0,1)+np.sin(P[:,1]*70+2.5*np.sin(th_a*3))*.0028*bl+np.sin(along*75+th_a*4)*.0016*slv
R0+=N1*(.003+.006*dn+.012*bl+.016*hm+.013*slv**1.5+fold)[:,None];R0[:,1]-=.007*slv**2
corner(F[f],U[f],R0,normals(R0,F),eR,1);SUIT=parts[-1]
# the shorts: wide at the hem, a few long folds
f=(eS[F]>0).any(1)&(eS[F]>-.09).all(1);k_=np.clip((1.0-P[:,1])/(1.0-hem),0,1);wr2=np.sin(P[:,1]*30+2.2*np.sin(P[:,0]*17+P[:,2]*13))*np.sin(np.arctan2(P[:,2],P[:,0]-np.sign(P[:,0])*.1)*5+P[:,1]*9)
S_=P+N*(.0055+.021*k_**1.1+.0042*wr2*np.clip(k_*2,.0,1))[:,None];corner(F[f],U[f],S_,normals(S_,F),eS,2)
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
ca=np.linspace(0,2*np.pi,28,endpoint=False);cq=V([[[np.sin(t)*r,nk[1]-.075-.02*np.cos(t)*r/.1,nk[2]+.012+np.cos(t)*r] for r in(.112,.06,.001)] for t in ca]);grid(cq,np.full((28,3),.05),12,weights=2)
# harness: a belt round the hips, high at the back
torso=SUIT[0];torso=torso[(np.abs(torso[:,0])<.22)&(torso[:,1]>.95)&(torso[:,1]<1.3)];tc=V([0,0,torso[:,2].mean()])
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
# a handle at the back to be pulled out of the water by, and a small knife-pocket sized tab
hb=[out3(ring(1.115,np.pi+t),d) for t,d in((-.42,.003),(-.36,.020),(-.18,.028),(0,.029),(.18,.028),(.36,.020),(.42,.003))];strap(hb,.022,11,.004)
tube([[0,hy-.012,z0+.028],[0,hy-.010,z0+.050],[0,hy+.004,z0+.070],[0,hy+.026,z0+.074],[0,hy+.044,z0+.064]],[.0085,.0085,.008,.007,.0055],4,9,0)
out['hook']=V([0,hy+.014,z0+.062])
eyeL=P[M['joints']['eye.L____head']].mean(0)
# sunglasses: two lenses on a bend round the face, and their arms
fz=P[used][(np.abs(P[used][:,0])<.05)&(np.abs(P[used][:,1]-eyeL[1])<.012)][:,2].max();nu,nv=33,9;gp=np.zeros((nu,nv,3));ge=np.zeros((nu,nv))
for i,x in enumerate(np.linspace(-1,1,nu)):
    for j,y in enumerate(np.linspace(-1,1,nv)):
        X=x*.069;gp[i,j]=[X,eyeL[1]+.001+y*.024,fz+.010-5.2*X*X-.004*y*y];lx=(abs(X)-.034)/.033;ly=(y*.024-(.002))/.021;l=1-(abs(lx)**2.6+abs(ly)**2.6)**(1/2.6);br=min(1-abs(X)/.012,1-abs(y*.024-.010)/.0045);ge[i,j]=max(l*.02,br*.004)
grid(gp,ge,6,weights=4,closed=False)
for g in(1,-1):tube([[g*.066,eyeL[1]+.010,fz-.014],[g*.076,eyeL[1]+.010,fz-.045],[g*.078,eyeL[1]+.008,fz-.10]],.0025,6,5,4)
for g,k_ in((1,'eye.L____head'),(-1,'eye.R____head')):
    q=P[M['joints'][k_]].mean(0);a=np.linspace(0,2*np.pi,10,endpoint=False);e=np.linspace(-np.pi/2,np.pi/2,7);p=V([[q+.0125*V([np.cos(y)*np.cos(t),np.sin(y),np.cos(y)*np.sin(t)]) for y in e] for t in a]);grid(p,np.full((10,7),.05),7,weights=4,flip=True)
# hair: short, from the same source, its strands cut out by a picture (hair.webp)
hm,ha_=load('proxies/hair_short02.pack');rf=ha_['refs'].reshape(-1,3).astype(int);sc_=V([HS[i]/hm['scale'][i][2] for i in range(3)]);hq=(P[rf]*ha_['weights'].reshape(-1,3)[:,:,None]).sum(1)+ha_['offsets'].reshape(-1,3)*sc_*k
hf=ha_['faceVerts'].reshape(-1,4).astype(int);hu=ha_['faceUVs'].reshape(-1,4).astype(int);huv=ha_['uvs'].reshape(-1,2);key=np.stack([hf.ravel(),hu.ravel()],1);uq,inv=np.unique(key,axis=0,return_inverse=True);hn=normals(hq,hf)
if ((hq-V([0,eyeL[1]+.03,out['head'][2]]))*hn).sum()<0:hn=-hn
parts.append((hq[uq[:,0]],hn[uq[:,0]],huv[uq[:,1]],np.tile(np.eye(17,dtype=np.float32)[4],(len(uq),1)),np.full(len(uq),8),np.full(len(uq),.05),inv.ravel().reshape(-1,4),np.zeros(len(uq))))
# a watch on the left wrist, band, case, glass
fa_,wr_=out['faL'],out['haL'];wd=unit(wr_-fa_);wn=-PALM['L'][0];wn=unit(wn-wd*(wn@wd));ws=np.cross(wd,wn);wc=wr_-wd*.030;q=np.concatenate([P[used],SUIT[0]]);q=q[np.abs((q-wc)@wd)<.012];q=q[np.linalg.norm(q-wc,axis=1)<.07];wa_=np.arctan2((q-wc)@ws,(q-wc)@wn);wr0=np.hypot((q-wc)@ws,(q-wc)@wn);bp=np.zeros((36,6,3));bu=np.zeros((36,6,2))
for i,t in enumerate(np.linspace(0,2*np.pi,36,endpoint=False)):
    c_=np.exp(-(np.angle(np.exp(1j*(wa_-t)))/.35)**2);R_=(c_*wr0).sum()/c_.sum();R_=max(R_,wr0[np.abs(np.angle(np.exp(1j*(wa_-t))))<.3].max())+.0008
    for j,(x,h) in enumerate(((-.0115,-.001),(-.0110,.0026),(-.004,.0034),(.004,.0034),(.0110,.0026),(.0115,-.001))):bp[i,j]=wc+wd*x+(wn*np.cos(t)+ws*np.sin(t))*(R_+h);bu[i,j]=[t/(2*np.pi),j/5]
grid(bp,np.full((36,6),.05),9,bu);top_=((bp[0,2]-wc)@wn);cp=[];cu=[]
for r_,h in((.0195,-.004),(.0200,.003),(.0185,.0062),(.0158,.0066),(.0150,.0060),(.0005,.0062)):
    row=[]
    for t in np.linspace(0,2*np.pi,28,endpoint=False):
        x,y=np.cos(t),np.sin(t);z=(abs(x)**5+abs(y)**5)**(-1/5);row.append((x*z*r_,y*z*r_*.94,h))
    cp.append([wc+ws*a+wd*b_+wn*(top_+c_) for a,b_,c_ in row]);cu.append([[.5+a/.05,.5+b_/.05] for a,b_,c_ in row])
grid(V(cp).transpose(1,0,2),np.full((28,6),.05),10,V(cu).transpose(1,0,2))
# ---- together
p=np.concatenate([x[0] for x in parts]);n=np.concatenate([x[1] for x in parts]);t=np.concatenate([x[2] for x in parts]);g=np.concatenate([x[3] for x in parts]);kind=np.concatenate([x[4] for x in parts]);e=np.concatenate([x[5] for x in parts]);al=np.concatenate([x[7] for x in parts]);q=[];b=0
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
sc=float(np.abs(p).max()*1.0001);bufs=[('p',np.round(p/sc*32767).astype('<i2')),('nr',np.round(n*127).astype('i1')),('uv',np.round(np.clip(t,0,1)*65535).astype('<u2')),('b',o4.astype('u1')),('w',w8.astype('u1')),('k',np.stack([kind,np.round(ao*255),np.round(np.clip(e/.06*127+128,0,255)),np.round(al*255)],1).astype('u1')),('x',tri.astype('<u2'))]
assert len(p)<65536
blob=b'';H={'n':len(p),'i':int(tri.size),'s':sc}
for k_,a in bufs:
    while len(blob)%4:blob+=b'\0'
    H[k_]=len(blob);blob+=a.tobytes()
H['joints']={k_:[round(float(x),4) for x in v] for k_,v in out.items()}
open(OUT+'/hero.bin','wb').write(blob);json.dump(H,open(OUT+'/hero.json','w'),separators=(',',':'))
print('points',len(p),'triangles',len(tri),'bytes',len(blob),'gz',len(gzip.compress(blob)),'bad',bad.mean(),{int(k):int((kind==k).sum()) for k in np.unique(kind)})
# ---- pictures: skin between two of the source's own, the scalp left dark under the hair; and the strands
def pic(n,z):return np.asarray(Image.open(A+'/textures/'+n).convert('RGB').resize((z,z),Image.LANCZOS)).astype(np.float32)
Z=1536;a1=pic('skin_young_asian_male_bare.jpg',Z);b1=pic('skin_young_african_male_bare.jpg',Z);b2=pic('skin_young_african_male.jpg',Z);t_=a1*.52+b1*.48;dk=np.clip((b1.mean(2)-b2.mean(2)-6)/26,0,1)[:,:,None];yy,xx=np.mgrid[0:Z,0:Z]/Z;dk=np.asarray(Image.fromarray((dk[:,:,0]*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32)[:,:,None]/255;dk=dk*((xx>.62)&(yy<.87))[:,:,None]
t_=t_*(1-dk)+np.minimum(b2*.6+4,26)*dk;body=((xx<.60)&(yy<.60)&(xx>.06)&(yy>.30))[:,:,None];t_=np.where(body,t_[int(Z*.4),int(Z*.35)],t_)
Image.fromarray(t_.clip(0,255).astype(np.uint8)).save(OUT+'/skin.webp',quality=82,method=6)
h=Image.open(A+'/textures/hair_short02.png').convert('RGBA').resize((768,768),Image.LANCZOS);h=np.asarray(h).astype(np.float32);l_=h[:,:,:3].mean(2);l_=l_/max(l_[h[:,:,3]>200].mean(),1)*.42;Image.fromarray(np.stack([(l_*255).clip(0,255),h[:,:,3],l_*0],2).astype(np.uint8)).save(OUT+'/hair.webp',quality=80,method=6)
