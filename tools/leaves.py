"""Paints three of the four bunches of leaves in world/data/leaves.webp: twigs that grow upwards in the picture, with gaps and a ragged edge, never a round ball.
Cell 0: mixed forest trees (broad leaves). Cell 1: magoo (rosettes of long, bright, paddle-shaped leaves at the ends of the twigs). Cell 2: kuredhi (very many tiny grey-green leaves on fine upright twigs).
The palm frond, the pandanus blade, the mangrove bunch (cell 3) and the barks stay as they are.
python3 tools/leaves.py world/data/leaves.webp out.webp"""
import sys,math,random
from PIL import Image,ImageDraw,ImageFilter
S=2;N=512*S   # painted twice as large
def mix(a,b,t):return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
def col(c,k=1):return tuple(max(0,min(255,int(v*k))) for v in c)+(255,)
def leaf(d,x,y,a,L,W,c,wide=.45,light=1.):
    """one leaf from (x,y) along angle a: two halves, one in the light, and a pale rib. wide: where it is broadest"""
    ca,sa=math.cos(a),math.sin(a);up=[];dn=[]
    for i in range(9):
        t=i/8;w=W*.5*(math.sin(math.pi*t**(math.log(.5)/math.log(wide)))**.8 if 0<t<1 else 0);px,py=x+ca*L*t,y+sa*L*t;up.append((px-sa*w,py+ca*w));dn.append((px+sa*w,py-ca*w))
    mid=[(x+ca*L*i/8,y+sa*L*i/8) for i in range(9)];b=.86 if ca>0 else 1.12
    d.polygon(up+mid[::-1],fill=col(c,light*b));d.polygon(dn+mid[::-1],fill=col(c,light*(1.98-b)));d.line([mid[0],mid[7]],fill=col(mix(c,(190,200,120),.35),light),width=max(1,int(W*.06)))
def twigs(rnd,x,y,a,L,n,spread,out,lvl=0,bend=.22):
    """a branching twig as a list of (x,y,angle,level,t) and its lines"""
    pts=[(x,y)];steps=7
    for i in range(steps):
        a+=rnd.uniform(-bend,bend)+(-math.pi/2-a)*.05;x+=math.cos(a)*L/steps;y+=math.sin(a)*L/steps;pts.append((x,y));out[0].append((x,y,a,lvl,(i+1)/steps))
        if lvl<n and i>=1 and i<steps-1:
            s=1 if i%2 else -1;twigs(rnd,x,y,a+s*rnd.uniform(.55,1.)*spread,L*rnd.uniform(.42,.62)*(1-.35*i/steps),n,spread,out,lvl+1,bend)
    out[1].append((pts,lvl))
def paint(seed,kind):
    rnd=random.Random(seed);im=Image.new('RGBA',(N,N),(0,0,0,0));d=ImageDraw.Draw(im);m=N-16*S;ok=lambda x,y,L=0:16*S+L<x<m-L and 14*S+L<y<m
    if kind=='broad':
        out=([],[]);twigs(rnd,N*.5,N*.97,-math.pi/2,N*.72,2,1.0,out);wood=(92,78,58);dark,lit=(30,58,20),(104,132,44)
        at=[p for p in out[0] if p[3]>0 or p[4]>.3];todo=[]
        for x,y,a,l,t in at:
            for k in range(3 if l else 2):
                s=1 if k%2 else -1;todo.append((rnd.random()*.6+.4*(1-y/N),x,y,a+s*rnd.uniform(.35,1.25)+(0 if k<2 else rnd.uniform(-.4,.4)),rnd.uniform(36,58)*S))
        todo.sort()
        for n,(z,x,y,a,L) in enumerate(todo):
            if n==len(todo)//2:
                for pts,l in out[1]:d.line(pts,fill=col(wood,.8),width=int((5-l*1.5)*S))
            if ok(x+math.cos(a)*L,y+math.sin(a)*L,4*S):t=n/len(todo);c=mix(dark,lit,.08+.86*t*rnd.uniform(.6,1.1));leaf(d,x,y,a,L,L*rnd.uniform(.48,.62),mix(c,(150,140,40),.55) if rnd.random()<.03 else c,.36)
    if kind=='magoo':
        out=([],[]);twigs(rnd,N*.5,N*.98,-math.pi/2,N*.66,1,1.25,out,bend=.16)
        for pts,l in out[1]:d.line(pts,fill=col((128,120,84),.9),width=int((9-l*3)*S))
        ends=[pts[-1] for pts,l in out[1]]+[(N*.30,N*.62),(N*.70,N*.66),(N*.50,N*.50),(N*.22,N*.40),(N*.80,N*.42)];ends.sort(key=lambda e:-e[1]);n=len(ends)
        for i,(x,y) in enumerate(ends):
            R=rnd.uniform(66,92)*S;x=min(max(x,R*1.02+10*S),N-R*1.02-10*S);y=min(max(y,R*1.02+8*S),N-R*.9);b=.55+.45*(i+1)/n
            for ring,(cnt,len_,li) in enumerate(((13,1.,.60),(11,.80,.86),(8,.55,1.12))):
                off=rnd.random()*6.28
                for j in range(cnt):
                    a=off+j/cnt*6.283+rnd.uniform(-.16,.16);L=R*len_*rnd.uniform(.88,1.08);c=mix((58,92,22),(150,182,62),min(1,max(0,.15+.42*ring+rnd.uniform(-.1,.15)-.18*math.sin(a))))
                    leaf(d,x+math.cos(a)*R*.05,y+math.sin(a)*R*.05,a,L,L*.36,mix(c,(196,170,60),.6) if ring==0 and rnd.random()<.06 else c,.66,b*li)
            d.ellipse((x-4*S,y-4*S,x+4*S,y+4*S),fill=col((170,190,96),b))
    if kind=='kuredhi':
        todo=[]
        for q in range(9):
            out=([],[]);x0=N*(.5+(q-4)*.06);twigs(rnd,x0,N*.98,-math.pi/2+(q-4)*.085+rnd.uniform(-.06,.06),N*rnd.uniform(.60,.90)*(1-.045*abs(q-4)),2,.5,out,bend=.11)
            for pts,l in out[1]:todo.append((rnd.random()*.5,'w',pts,l))
            for x,y,a,l,t in out[0]:
                if l==0 and t<.3:continue
                for k in range(5):
                    s=1 if k%2 else -1;o=rnd.uniform(-9,9)*S;todo.append((rnd.random()*.7+.3*(1-y/N),'l',x+math.cos(a)*o,y+math.sin(a)*o,a+s*rnd.uniform(.25,1.05),rnd.uniform(12,19)*S))
        todo.sort(key=lambda t:t[0]);n=len(todo)
        for i,t in enumerate(todo):
            if t[1]=='w':d.line(t[2],fill=col((120,112,98),.62+.3*t[0]),width=int((4-t[3])*S))
            elif ok(t[2],t[3],16*S):leaf(d,t[2],t[3],t[4],t[5],t[5]*.40,mix((42,60,34),(134,150,92),.06+.9*(i/n)**1.3*rnd.uniform(.65,1.1)),.5)
    return im.resize((512,512),Image.LANCZOS)
def bleed(im):
    """the colour of the leaves runs on into the gaps, so that no dark rim shows when the picture gets small"""
    a=im.getchannel('A');base=Image.new('RGB',im.size);base.paste(im.convert('RGB'),mask=a);out=im.convert('RGB');m=a.point(lambda v:255 if v>200 else 0);q=list(im.resize((32,32)).get_flattened_data());n=max(1,sum(p[3] for p in q));acc=Image.new('RGB',im.size,tuple(sum(p[i]*p[3] for p in q)//n for i in range(3)))
    for r in(24,12,6,3):
        w=m.filter(ImageFilter.GaussianBlur(r));c=Image.composite(im.convert('RGB'),Image.new('RGB',im.size),m).filter(ImageFilter.GaussianBlur(r));px,wp=c.load(),w.load();ap=acc.load()
        for y in range(im.size[1]):
            for x in range(im.size[0]):
                k=wp[x,y]
                if k>14:ap[x,y]=tuple(min(255,int(px[x,y][i]*255/k)) for i in range(3))
    acc.paste(out,mask=m);acc.putalpha(a);return acc
if __name__=='__main__':
    sheet=Image.open(sys.argv[1]).convert('RGBA')
    for c,(seed,kind) in enumerate(((5,'broad'),(11,'magoo'),(8,'kuredhi'))):
        im=bleed(paint(seed,kind))
        if kind=='magoo':a=im.getchannel('A');im=Image.blend(im.convert('RGB'),Image.new('RGB',im.size,(112,132,44)),.32);im.putalpha(a)   # softer light and dark inside the rosettes
        sheet.paste(im,(c*512,256))
    sheet.save(sys.argv[2],'WEBP',quality=82,alpha_quality=80,method=6,exact=True)
