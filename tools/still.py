"""Still water is water with land nearly all round it. The mark of ponds and shut lagoons on the drawing of Funadhoo and Farukolhu (data/home/mask.png, green) was painted by hand and ran out round
Farukolhu's mangroves into the open lagoon and to the ocean side. Here every dot is asked: in how many of 64 directions does land stand within 1100 m? Under 60% it is open water, over 80% it is shut in.
Funadhoo's harbour stays as it was: its walls are not land on this map. Run once:  python3 tools/still.py"""
import pathlib,numpy as np
from PIL import Image
from scipy import ndimage as nd
D=pathlib.Path(__file__).resolve().parents[1]/'world/data/home';STEP=5
def closed(land,far=1100,n=64):
    H,W=land.shape;hit=np.zeros((H,W),np.float32)
    for k in range(n):
        a=2*np.pi*k/n;seen=np.zeros((H,W),bool);s=1.
        while s*STEP<=far:
            dx,dy=int(round(np.cos(a)*s)),int(round(np.sin(a)*s));y0,y1,x0,x1=max(0,-dy),min(H,H-dy),max(0,-dx),min(W,W-dx)
            if y1>y0 and x1>x0:seen[y0:y1,x0:x1]|=land[y0+dy:y1+dy,x0+dx:x1+dx]
            s+=1. if s<40 else 2.
        hit+=seen
    return hit/n
if __name__=='__main__':
    sd=np.array(Image.open(D/'shape.png').convert('RGB'))[...,2].astype(int)-128;m=np.array(Image.open(D/'mask.png').convert('RGB'));land=sd>0;was=m[...,1].astype(float)
    x=np.clip((nd.gaussian_filter(closed(land),2)-.60)/.20,0,1);now=was*x*x*(3-2*x)
    X,Z=-28700+np.arange(land.shape[1])*STEP,-223150+np.arange(land.shape[0])*STEP;port=(abs(X[None,:]+26890)<260)&(abs(Z[:,None]+216507)<330);now=np.where(port,was,now)
    # land takes the mark of the water next to it, for between two dots the picture is mixed
    i=nd.distance_transform_edt(land,return_distances=False,return_indices=True);d=nd.distance_transform_edt(land);now=np.where(land&(d<12),now[i[0],i[1]],now)
    print('water marked still: before',int(((was>25)&~land).sum()*25),'m2, now',int(((now>25)&~land).sum()*25));m[...,1]=np.uint8(np.round(now));Image.fromarray(m).save(D/'mask.png',optimize=True)
