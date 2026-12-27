# Traces Shaviyani from the reference map: island shapes, depth, plants, dark patches on the sand, reef edges. Colours are not taken over.
import numpy as np, os, json, sys
from PIL import Image
from scipy import ndimage as nd
K='kite/world/data/t/'
I0,I1,J0,J1=-8,-1,-25,-19   # reference tiles of 10.24 km
W,Hh=(I1-I0)*1024,(J1-J0)*1024
sd=np.full((Hh,W),-102.,np.float32);dep=np.full((Hh,W),40.,np.float32);veg=np.zeros((Hh,W),np.uint8);lum=np.zeros((Hh,W),np.float32)
for j in range(J0,J1):
    for i in range(I0,I1):
        f=f'{K}{i}_{j}.webp'
        if not os.path.exists(f):continue
        a=Image.open(f);g=np.array(a.convert('L'));c=np.array(a)[:1024].astype(np.float32)
        s=np.s_[(j-J0)*1024:(j-J0+1)*1024,(i-I0)*1024:(i-I0+1)*1024]
        sd[s]=(g[1024:2048].astype(np.float32)-128)*.8;dep[s]=(g[2048:3072]/255.)**2*40;veg[s]=g[3072:];lum[s]=c[...,1]*.6+c[...,2]*.4
land=sd>0
lab,n=nd.label(land);area=nd.sum(land,lab,range(n+1))*1e-4  # km2
print('islands',n,'over 1 ha',(area>.01).sum(),'land km2',area.sum(),'veg',(land&(veg>128)).sum()*1e-4)
# still water: not joined to the sea
wet=~land;wl,wn=nd.label(wet);big=np.bincount(wl.ravel());big[0]=0;sea=wl==big.argmax();still=wet&~sea
print('ponds',wn-1,still.sum()*100,'m2')
# reefs: shallow water and what stands in it
shal=land|(dep<5.0);shal=nd.binary_closing(np.pad(shal,20),iterations=4)[20:-20,20:-20];shal=nd.binary_fill_holes(shal) if False else shal
rl,rn=nd.label(shal);ra=np.bincount(rl.ravel());ra[0]=0;keep=ra>150;shal=keep[rl]
# small pools inside the flats belong to the flat; deep lagoons over 1 km2 do not
hl,hn=nd.label(~shal);ha=np.bincount(hl.ravel());ha[0]=1<<30;shal|=ha[hl]<10000
print('reefs',keep.sum(),'reef km2',shal.sum()*1e-4)
e=(nd.distance_transform_edt(shal)-nd.distance_transform_edt(~shal))*10;e=nd.gaussian_filter(e.astype(np.float32),2.5)
# the open ocean: outside of the atoll's ring
low=nd.zoom(shal.astype(np.float32),.1,order=1)>.2;P=80;pad=np.pad(low,P)
r=45;d1=nd.distance_transform_edt(~pad)<=r;hull=(nd.distance_transform_edt(d1)>r);hl,hn=nd.label(hull);hull=nd.binary_fill_holes(hull)[P:-P,P:-P]
ins=(nd.distance_transform_edt(hull)-nd.distance_transform_edt(~hull))*100
ocean=nd.zoom(nd.gaussian_filter(ins.astype(np.float32),2),(Hh/ins.shape[0],W/ins.shape[1]),order=1)
# dark patches on shallow sand: darker than the water of that depth round about
q=(dep<6)&~land&(e>60);bins=np.clip((dep*8).astype(int),0,50);med=np.array([np.median(lum[q&(bins==b)]) if (q&(bins==b)).sum()>50 else 150 for b in range(51)])
rel=lum/med[bins];loc=nd.gaussian_filter(np.where(q,rel,0),25)/np.maximum(nd.gaussian_filter(q.astype(np.float32),25),.05)
dark=np.clip((np.minimum(1,loc)-rel-.10)/.28,0,1)*q*(sd<-15);dl,dn=nd.label(dark>.15);da=np.bincount(dl.ravel());da[0]=0;dark*=(da>12)[dl];dark=nd.gaussian_filter(dark,.6)
print('dark share of flats',(dark>.2).sum()/q.sum())
np.savez('trace.npz',sd=sd,dep=dep,veg=veg,still=still,e=e,ocean=ocean,dark=dark.astype(np.float32))
v=np.zeros((Hh//4,W//4,3),np.uint8);S=np.s_[::4,::4];v[...,0]=np.where(land[S],220,0);v[...,1]=np.clip(e[S]/2+100,0,255)*.8;v[...,2]=np.clip(ocean[S]/20+128,0,255);v[dark[S]>.3]=[255,0,255];v[still[S]]=[255,255,0]
Image.fromarray(v).save('trace.png')
