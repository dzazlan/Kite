"""Makes world/data/crab.bin: the ghost crab of the beaches, in the same form as birds.bin (see build_birds.py).

    python3 tools/blender/build_crab.py <folder with crab.glb> world/data/crab.bin

Source: "Crab" by vinish.dev, https://vinish.dev/free-3d-models/, CC BY 4.0. Changed: lighter, the pale colours of a ghost crab, its movements kept as poses.
"""
import sys,os,json,struct
import numpy as np
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import build_birds as B
import glob,bpy
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True);g=B.Glb(glob.glob(os.path.join(sys.argv[1],'*crab.glb'))[0]);j=g.j;N=j['nodes'];par={c:k for k,n in enumerate(N) for c in n.get('children',[])}
    def matrices(clip=None,t=0):
        R=[[np.array(n.get('translation',[0,0,0]),float),np.array(n.get('rotation',[0,0,0,1]),float),np.array(n.get('scale',[1,1,1]),float)] for n in N]
        if clip:
            a=next(a for a in j['animations'] if a['name']==clip);end=max(g.acc(s['input'])[-1,0] for s in a['samplers'])
            for c in a['channels']:
                s=a['samplers'][c['sampler']];T=g.acc(s['input'])[:,0];V=g.acc(s['output']).astype(float);x=t*end;i=min(max(np.searchsorted(T,x)-1,0),max(len(T)-2,0));k=min(i+1,len(T)-1);f=np.clip((x-T[i])/max(T[k]-T[i],1e-9),0,1);w={'translation':0,'rotation':1,'scale':2}[c['target']['path']];R[c['target']['node']][w]=B.slerp(V[i],V[k],f) if w==1 else V[i]+(V[k]-V[i])*f
        W={}
        def go(k):
            if k not in W:M=np.eye(4);M[:3,:3]=B.quat(R[k][1])*R[k][2];M[:3,3]=R[k][0];W[k]=go(par[k])@M if k in par else M
            return W[k]
        return np.array([go(k) for k in range(len(N))])
    tint={'Crab_Red':[.60,.53,.40],'Crab_Cream':[.74,.71,.62],'Crab_Dark':[.34,.26,.17],'Eye':[.006,.006,.006]}
    parts=[]
    for k,n in enumerate(N):
        if 'mesh' not in n:continue
        for q in j['meshes'][n['mesh']]['primitives']:
            A=q['attributes'];m=j['materials'][q['material']];P=g.acc(A['POSITION']).astype(float);c=np.tile(np.array(tint[m['name']],float),(len(P),1))
            if 'baseColorTexture' in m['pbrMetallicRoughness']:
                im=g.img(m['pbrMetallicRoughness']['baseColorTexture']['index']).mean(2);uv=g.acc(A['TEXCOORD_0'])%1;l=im[np.minimum((uv[:,1]*im.shape[0]).astype(int),im.shape[0]-1),np.minimum((uv[:,0]*im.shape[1]).astype(int),im.shape[1]-1)];c*=np.clip(l/im.mean(),.55,1.25)[:,None]
            if n['name'].startswith(('Claw','Pincer')) and m['name']!='Crab_Dark':c=np.maximum(c,[.66,.63,.55])
            parts.append((k,P,g.acc(A['NORMAL']).astype(float),c,g.acc(q['indices']).reshape(-1,3).astype(int)))
    F=[];at={}
    for name,clip,n in(('idle','Idle',7),('walk','Walk',11)):at[name]=[len(F),n];F+=[matrices(clip,i/(n-1))[:,:3] for i in range(n)]
    M=np.array(F);data=b'';h={'size':.24,'hip':0,'clips':at,'bones':len(N),'frames':len(F),'lod':[]}
    def put(a):
        global data
        while len(data)%4:data+=b'\0'
        o=len(data);data+=a.tobytes();return o
    for share in(.30,.07):
        V,I,n=[],[],0
        for k,P,nn,c,i in parts:
            want=len(i)*share
            if want<5 and share<.2 and len(i)<60:continue
            p,i2=B.decimate(P,i,max(want,10));t=B.cKDTree(P).query(p,k=3)[1];q=nn[t].mean(1);q/=np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9);V.append(np.c_[p,q,c[t].mean(1),np.full((len(p),2),k),np.ones(len(p)),np.zeros(len(p))]);I.append(i2+n);n+=len(p)
        V,I=np.concatenate(V),np.concatenate(I);m=abs(V[:,:3]).max();h['lod'].append({'n':n,'i':len(I)*3,'scale':m,'p':put(np.c_[np.round(V[:,:3]/m*32767),V[:,11]*32767].astype('<i2')),'q':put(np.c_[np.round(V[:,3:6]*127),np.zeros(n)].astype('i1')),'c':put(np.c_[np.round(np.sqrt(np.clip(V[:,6:9],0,1))*255),V[:,12]*255].astype('u1')),'j':put(V[:,9:11].astype('u1')),'x':put(I.astype('<u2').ravel())});print('crab',len(I),'triangles',n,'points')
    h['m']=put(M.transpose(1,2,0,3).astype('<f2'));H=json.dumps({'crab':h},separators=(',',':')).encode();H+=b' '*(-len(H)%4);open(sys.argv[2],'wb').write(struct.pack('<I',len(H))+H+data);print(len(H)+len(data)+4,'bytes')
