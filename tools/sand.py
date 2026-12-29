# Writes world/data/sand.webp: one seamless 4 m square of coral sand. R, G: the slope of its surface, B: its shade, A: its roughness.
import numpy as np, pathlib
from PIL import Image
N=512; rng=np.random.default_rng(7)
def noise(lo,hi):
    f=np.fft.fftfreq(N)*N; r=np.hypot(f[None,:],f[:,None]); band=np.exp(-((r-(lo+hi)/2)/((hi-lo)/2))**2)
    n=np.real(np.fft.ifft2(np.fft.fft2(rng.standard_normal((N,N)))*band)); return n/n.std()
y,x=np.mgrid[0:N,0:N]/N
ripple=np.sin(2*np.pi*(11*x+3*y)+noise(1,4)*1.5+noise(6,12)*.35); ripple=np.sign(ripple)*np.abs(ripple)**.8
grain=noise(70,190); lump=noise(5,22); fleck=noise(40,90)
h=ripple*1.0+lump*.55+grain*.16
dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.5; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.5
s=max(np.abs(dx).max(),np.abs(dy).max())*.55
alb=.5+grain*.085+noise(2,9)*.05+ripple*.045+np.where(fleck>2.3,.22,0)-np.where(fleck<-2.5,.20,0)
rough=.82+grain*.07-np.where(fleck>2.3,.35,0)
img=np.stack([.5+dx/s*.5,.5+dy/s*.5,alb,rough],-1)
out=pathlib.Path(__file__).resolve().parent.parent/'world/data/sand.webp'
Image.fromarray((np.clip(img,0,1)*255+.5).astype(np.uint8),'RGBA').save(out,quality=90,alpha_quality=90,method=6,exact=True)
print(out.stat().st_size)
