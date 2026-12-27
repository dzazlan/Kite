import numpy as np, io, json, os, shutil
from PIL import Image, ImageDraw
from scipy import ndimage as nd
T=np.load('trace.npz');sd,dep,veg,still,e,dark=[T[k] for k in('sd','dep','veg','still','e','dark')]
Hh,W=sd.shape;I0,J0=-8,-25
P=[(185,75),(240,30),(760,140),(1165,420),(1230,480),(1290,620),(1340,740),(1420,840),(1400,1020),(1390,1120),(1385,1230),(1385,1300),(1420,1370),(1490,1440),(1560,1470),(1530,1500),(1180,1445),(925,1500),(880,1480),(850,1400),(720,1290),(650,1160),(630,1040),(545,910),(550,790),(545,620),(445,480),(280,290),(215,210)]
im=Image.new('L',(W//8,Hh//8));ImageDraw.Draw(im).polygon([(x/2,y/2) for x,y in P],fill=1);hull=np.array(im)>0
hull|=nd.zoom((e>0).astype(np.float32),.125,order=1)>.5;hull=nd.binary_opening(nd.binary_closing(hull,iterations=6),iterations=2)|hull
ins=(nd.distance_transform_edt(hull)-nd.distance_transform_edt(~hull))*80;ins=nd.gaussian_filter(ins.astype(np.float32),2)
land=sd>0;dark=dark*np.clip((e-90)/60,0,1);plant=np.where(land,veg,np.clip(dark*255,0,255)).astype(np.uint8)
st=nd.gaussian_filter(nd.binary_dilation(still,iterations=3).astype(np.float32),1)
u=lambda a:np.clip(np.round(a),0,255).astype(np.uint8)
def pack(S,s2):   # S: planes at full size; the smooth ones at half
    a=u(sd[S]/.8+128);b=u(np.sqrt(np.clip(dep[S],0,40)/40)*255);return a,b,plant[S]
half=lambda a:a.reshape(a.shape[0]//2,2,a.shape[1]//2,2).mean((1,3))
out='atoll/data/t';shutil.rmtree(out,ignore_errors=True);os.makedirs(out)
N=512;idx=[];tot=[0,0]
for j in range(Hh//N):
    for i in range(W//N):
        S=np.s_[j*N:(j+1)*N,i*N:(i+1)*N]
        if not((e[S]>-195).any() or (dep[S]<30).any()):continue
        a,b,c=pack(S,0);d=np.hstack([u(half(e[S])/2+100),u(half(st[S])*255)])
        g=np.vstack([a,b,c,d]);im=Image.fromarray(g).convert('RGB');x,z=I0*2+i,J0*2+j
        q=io.BytesIO();r=io.BytesIO();im.save(r,'webp',quality=82,method=6);tot[0]+=q.tell();tot[1]+=r.tell()
        open(f'{out}/{x}_{z}.webp','wb').write(r.getvalue());idx.append(f'{x}_{z}')
m8=lambda a:a.reshape(Hh//8,8,W//8,8).mean((1,3))
g=np.vstack([u(m8(sd)/.8+128),u(np.sqrt(np.clip(m8(dep),0,40)/40)*255),u(m8(plant.astype(np.float32))),u(m8(e)/2+100),u(ins/40+128),u(m8(st)*255)])
Image.fromarray(g).convert('RGB').save('atoll/data/atoll.webp',quality=88,method=6)
json.dump({'tile':5120,'mpp':10,'n':N,'tiles':idx,'over':{'X0':I0*10240,'Z0':J0*10240,'nx':W//8,'nz':Hh//8,'mpp':80}},open('atoll/data/atoll.json','w'),separators=(',',':'))
print(len(idx),'lossless',tot[0],'lossy',tot[1],'overview',os.path.getsize('atoll/data/atoll.webp'))
# islands for the list: middle and size
lab,n=nd.label(nd.binary_closing(land,iterations=3));o=nd.find_objects(lab);A=np.bincount(lab.ravel())
for k in np.argsort(-A[1:])[:45]+1:
    cy,cx=nd.center_of_mass(lab[o[k-1]]==k);x=(o[k-1][1].start+cx)*10+I0*10240;z=(o[k-1][0].start+cy)*10+J0*10240;print(k,int(x),int(z),round(A[k]/1e4,2),end=' | ')
