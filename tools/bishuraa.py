# Bis Huraa: the small rocky island on the reef flat east of Funadhoo. The satellite's picture was too coarse for it, and it had been read as dark coral.
# Raised here from the owner's photos and the map: some 50 x 34 m, a dome of dense bushes down to a rim of broken reef rock. Writes shape, mask, kind, trees and rocks of world/data/home.
# Once is enough: python3 tools/bishuraa.py (it says so when the island is already there).
import numpy as np, os, sys
from PIL import Image
H=os.path.join(os.path.dirname(__file__),'../world/data/home/');X0,Z0=-28700,-223150
CX,CZ,A,B=-26256.,-217108.,25.,17.   # middle, half its length (west to east), half its width
rgb=lambda f:np.array(Image.open(H+f).convert('RGB'))
def save(a,f):Image.fromarray(a.astype(np.uint8)).save(H+f,optimize=True)
def shore(x,z):
    """metres in from the water's edge, below 0 outside. Blunt towards the reef, drawn out towards the lagoon"""
    u,v=(x-CX)/A,(z-CZ)/B;t=np.arctan2(v,u);w=1-.16*np.clip(-u,0,1.2)**2*np.abs(np.sin(t))+.05*np.sin(3*t+.7)+.045*np.sin(5*t+2.1)+.03*np.sin(9*t)
    r=np.hypot(u,v);R=A*B/np.hypot(B*np.cos(t),A*np.sin(t))   # as far as the edge lies in this direction
    real=np.hypot(x-CX,z-CZ);return w*np.hypot(A*u/np.maximum(r,1e-6),B*v/np.maximum(r,1e-6))-real
s,m,k=rgb('shape.png').astype(int),rgb('mask.png'),rgb('kind.png')
nz,nx=s.shape[:2];x=X0+(np.arange(nx)+.5)*5;z=Z0+(np.arange(nz)+.5)*5;x,z=np.meshgrid(x,z);d=shore(x,z);y=(s[...,0]*256+s[...,1])/65535*70-60
if y[(d>5)].min()>.3:sys.exit('Bis Huraa is there already')
land=d>0;near=d>-14
top=np.where(land,.12+1.35*(1-np.exp(-np.maximum(d,0)/4.5)),-.05+d*.045)
y=np.where(land,top,np.where(near,np.maximum(y,top),y));n=np.clip(np.round((y+60)/70*65535),0,65535).astype(int)
s[...,0]=np.where(near,n>>8,s[...,0]);s[...,1]=np.where(near,n&255,s[...,1]);s[...,2]=np.maximum(s[...,2],np.where(d>-127,np.clip(np.round(d),-127,127)+128,0))
save(s,'shape.png');m[land,2]=0;save(m,'mask.png')
k[...,0]=np.where(land,np.clip(d*30,0,235),k[...,0]);save(k,'kind.png')
# ---------- plants and rocks: x, z (16 bit over the whole drawing), kind, size, turn, tint
r=np.random.default_rng(1908);w,h=nx*5,nz*5
def more(f,rows,unit):
    a=rgb(f);b=a.tobytes();c=int.from_bytes(b[:4],'little');o=np.zeros((len(rows),8),np.uint8)
    for i,(px,pz,kind,size,tint) in enumerate(rows):
        o[i,:2]=np.frombuffer(np.uint16(round((px-X0)/w*65535)).tobytes(),np.uint8);o[i,2:4]=np.frombuffer(np.uint16(round((pz-Z0)/h*65535)).tobytes(),np.uint8);o[i,4:]=[kind,min(255,round(size*unit)),r.integers(256),round(tint*255)]
    b=(c+len(rows)).to_bytes(4,'little')+b[4:4+c*8]+o.tobytes();row=a.shape[1]*3;b+=bytes(-len(b)%row);save(np.frombuffer(b,np.uint8).reshape(-1,a.shape[1],3),f);print(f,len(rows),'more')
def spread(n,gap,ok):
    out=[];t=0
    while len(out)<n and t<60000:
        t+=1;px,pz=CX+r.uniform(-A-14,A+14),CZ+r.uniform(-B-14,B+14);e=float(shore(px,pz))
        if ok(e,px) and all((px-q[0])**2+(pz-q[1])**2>gap*gap for q in out):out.append((px,pz,e))
    return out
P=[(a,b,3,1.02+.045*min(e-3,13)+.10*r.random(),.25+.4*r.random()) for a,b,e in spread(95,2.7,lambda e,_:e>3.2)]   # magoo, higher towards the middle: one round dome, as the wind has cut it
P+=[(a,b,4,.62+.055*min(e,6)+.18*r.random(),.2+.6*r.random()) for a,b,e in spread(110,1.9,lambda e,_:1.0<e<5.0)]      # kuredhi down to the rocks
more('trees.png',P,150)
S=[(a,b,1,.55+.6*r.random(),r.random()) for a,b,e in spread(70,1.9,lambda e,_:-1.6<e<1.4)]                          # the ledge the waves have cut
S+=[(a,b,0,.35+.75*r.random()**2,r.random()) for a,b,e in spread(60,1.5,lambda e,_:-3.5<e<1.8)]                      # boulders
S+=[(a,b,2,.15+.25*r.random(),r.random()) for a,b,e in spread(130,.9,lambda e,px:-7-5*(px>CX)<e<1.5)]                # rubble, further out towards the reef
more('rocks.png',S,80)
