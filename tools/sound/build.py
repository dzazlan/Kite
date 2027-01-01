"""Cuts the free recordings of README.md ("Sounds") into the files of world/data/sound/.
  python3 tools/sound/build.py <folder with the recordings>
A loop is written with a little of its own end before it and a little of its own start behind it (PAD): an mp3 may begin some hundredths of a
second late, and then it still runs round without a gap, for sound.js turns from PAD to PAD + its length."""
import subprocess,sys,pathlib,numpy as np
from scipy import signal as S,ndimage as N
SRC=pathlib.Path(sys.argv[1]);OUT=pathlib.Path(__file__).resolve().parents[2]/'world/data/sound';R=44100;PAD=.25;rnd=np.random.default_rng(5)
def read(f,ch=1):
    r=subprocess.run(['ffmpeg','-v','error','-i',str(SRC/f),'-ac',str(ch),'-ar',str(R),'-f','f32le','-'],capture_output=True,check=True);return np.frombuffer(r.stdout,'<f4').reshape(-1,ch).astype(float)
def write(f,x,rate):
    subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac',str(x.shape[1]),'-i','-','-c:a','libmp3lame','-b:a',rate,'-map_metadata','-1',str(OUT/f)],input=x.astype('<f4').tobytes(),check=True)
def band(x,lo=None,hi=None):
    if lo:x=S.sosfiltfilt(S.butter(2,lo,'high',fs=R,output='sos'),x,axis=0)
    if hi:x=S.sosfiltfilt(S.butter(2,hi,'low',fs=R,output='sos'),x,axis=0)
    return x
def even(x,win,k):
    """slow differences in loudness made smaller: k 0 leaves them, 1 takes them all away"""
    n=int(win*R)|1;e=np.sqrt(S.fftconvolve((x**2).mean(1),np.hanning(n)/np.hanning(n).sum(),'same').clip(1e-10));return x*((np.sqrt((x**2).mean())/e)**k)[:,None]
def soft(x,rms=.11,top=.9):
    for _ in range(6):x=x*rms/np.sqrt((x**2).mean());x=np.where(abs(x)>.45,np.sign(x)*(.45+(top-.45)*np.tanh((abs(x)-.45)/(top-.45))),x)
    return x
def calm(x,over=4,lo=280,times=2):
    """takes out squeaks, creaks and chirps: whatever sings on one note for a moment, far over the rush around it, is brought down to that rush"""
    for _ in range(times):
        o=[]
        for c in x.T:
            F,T,Z=S.stft(c,R,nperseg=2048,noverlap=1536);P=20*np.log10(abs(Z)+1e-7);Q=N.uniform_filter1d(P,5,axis=1);M=N.median_filter(Q,(45,1));D=N.maximum_filter(np.maximum(0,Q-M-over),(3,3));D[F<lo]=0
            o.append(S.istft(Z*10**(-D*1.25/20),R,nperseg=2048,noverlap=1536)[1][:len(c)])
        x=np.stack(o,1)
    return x
FOAM=None
def foam(secs,lo=120,hi=None,ch=2,lumps=0,grain=.9,thick=18):
    """the rush of white water for as long as one likes: pieces from where the waves break, laid softly over each other. lumps: how unevenly it runs, slowly, like a swell (dB); quick lumps sound like scratching. thick: how many pieces lie over each other, more is smoother"""
    global FOAM
    if FOAM is None:
        x=band(read('b_waves.ogg',2),90);e=N.uniform_filter1d((x**2).mean(1),R//4);FOAM=(x,np.flatnonzero(N.minimum_filter1d(e,int(.5*R))>np.percentile(e,74)))
    x,at=FOAM;n=int(secs*R);g=int(grain*R);o=np.zeros((n+2*g,2));w=np.sin(np.linspace(0,np.pi,g))[:,None]
    for i in range(0,n+g,g//thick):
        a=min(rnd.choice(at),len(x)-g);p=x[a:a+g];p=p/np.sqrt((p**2).mean());o[i:i+g]+=p[:,::rnd.choice([-1,1])]*w
    o=band(o[g:g+n],lo,hi)
    if lumps:
        q=sum(k*(v:=S.sosfiltfilt(S.butter(2,f,'band',fs=100,output='sos'),rnd.normal(size=int(secs*100)+1)))/v.std() for f,k in(((.12,.5),.8),((.5,1.1),.4)));o*=10**(lumps*np.interp(np.arange(n)/R*100,np.arange(len(q)),q).clip(-2.2,2.2)/20)[:,None]
    return o if ch==2 else o.mean(1,keepdims=True)
def slap(secs):
    """the flat board on a small wave: a short burst of the same foam, dull and hard at first, then a light shower"""
    n=int(secs*R);t=np.arange(n)/R;a,b=rnd.uniform(.035,.06),secs*rnd.uniform(.2,.3);return(2.2*foam(secs,80,rnd.uniform(500,850),1)[:,0]*np.exp(-t/a)+.12*foam(secs,500,2600,1)[:,0]*np.exp(-t/b)*(1-np.exp(-t/.05)))*(1-np.exp(-t/.012))
def crashes(n,secs):
    """the moments in five minutes of Pacific surf at which a heavy wave comes down: the steepest rises from quiet to loud, each from just before it lands"""
    x=band(read('o_waves.ogg'),45)[:,0];e=10*np.log10(N.uniform_filter1d(x**2,int(.03*R))[::R//100]+1e-9);up=N.maximum_filter1d(e,12)-N.uniform_filter1d(e,60);up+=.5*(e-np.median(e));l=[]
    for i in np.argsort(-up):
        if 80<i<len(e)-secs*100-20 and all(abs(i-j)>250 for j in l):l.append(i)
        if len(l)==n:break
    return[x[int((i/100-.06)*R):int((i/100-.06+secs)*R)] for i in l]
def slower(x,q):return np.interp(np.arange(0,len(x)-1,q),np.arange(len(x)),x)   # as something 1/q times as large would sound
HEAVY=None
def splash(secs,size,k):
    """A board or a body comes down on the water. size 0 (the board alone, flat) to 1 (the whole rider). First the hard slap, under it the thump of the water that is pushed aside,
    then the sheet of spray that flies up, and last all that falls back. Made of heavy surf and white water; the small splashes one finds as recordings are stones and hands, and sound so"""
    global HEAVY
    if HEAVY is None:HEAVY=crashes(8,3.2)
    n=int(secs*R);t=np.arange(n)/R;u=lambda x:x/np.sqrt((x**2).mean());F=lambda lo,hi:u(foam(secs,lo,hi,1)[:,0])
    hit=F(130,2600-900*size)*np.exp(-t/(.040+.035*size))*(1-np.exp(-t/.0025))*(7.5-1.5*size)
    push=F(45,330)*np.exp(-t/(.13+.14*size))*(1-np.exp(-t/.012))*(2.4+3.0*size)
    w=slower(HEAVY[k%len(HEAVY)],.72-.12*size);w=np.pad(w,(0,max(0,n-len(w))))[:n];mass=u(band(w[:,None],70,5200)[:,0])*np.exp(-t/(.36+.55*size))*(1-np.exp(-t/.02))*(1.4+1.0*size)
    up=.05+.05*size;sheet=F(420,4600)*(1-np.exp(-t/up))*np.exp(-t/(.28+.40*size))*(1.0+.7*size)
    at=.42+.48*size;wide=.20+.26*size;back=F(260,3600)*np.exp(-((t-at)/wide)**2)*(.45+.75*size)
    return hit+push+mass+sheet+back
def loop(x,at,secs,fade=1.0):
    a,n,f=int(at*R),int(secs*R),int(fade*R);o=x[a:a+n].copy();t=np.linspace(0,1,f)[:,None]
    # the piece just before the start fades in under the end, so that the end runs into the start
    o[-f:]=o[-f:]*np.sqrt(1-t)+x[a-f:a]*np.sqrt(t);return o
def save(name,x,rate):
    p=int(PAD*R);write(name+'.mp3',np.concatenate([x[-p:],x,x[:p]]),rate);print(name,round(len(x)/R,4),'s')
def liveliest(x,secs,lo=.5,step=1.0):
    """where in a long recording the loudness moves most within secs, without one moment that sticks out"""
    e=10*np.log10(N.uniform_filter1d((x**2).mean(1),int(.4*R))[::R//10]+1e-9);n=int(secs*10);best=(-1e9,0)
    for i in range(int(25),len(e)-n-15,int(step*10)):
        w=e[i:i+n];v=np.percentile(w,90)-np.percentile(w,10)-2.0*max(0,w.max()-np.percentile(w,90)-3)-.5*abs(w[0]-w[-1]);best=max(best,(v,i/10))
    return best[1]
def calls(x,thr=.18,join=.12,least=.18):
    """the single calls in a recording, one by one"""
    e=np.sqrt(N.uniform_filter1d(x**2,int(.02*R)));on=N.binary_closing(e>thr*e.max(),np.ones(int(join*R)));l,n=N.label(on);return[x[max(0,q[0].start-600):q[0].stop+1500] for q in N.find_objects(l) if q[0].stop-q[0].start>least*R]
if __name__=='__main__':
    # ---- what never ends
    save('water',soft(loop(foam(20,lumps=1.6),1,18)),'96k')      # under the board: nothing but breaking sea. A boat's recording creaks, and bubbles chirp
    save('spray',soft(loop(foam(8.5,500,ch=1,lumps=1),1,7,.6)),'64k')
    save('chop',soft(loop(foam(11.5,90,750,ch=1,lumps=3.5,grain=.5,thick=8),1,9.5,.7)),'48k')
    w=read('o_wind.ogg');b=band(w,40,5000);a=liveliest(b,41);save('wind',soft(even(loop(b,a,41,2),4,.35)),'64k')          # wind over open ground with low bushes, its own gusts in it
    q=band(w,900);a=liveliest(q,15);save('palms',soft(even(loop(q,a,15,1.5),3,.25)),'64k')                                   # its leaves alone
    b=band(read('o_waves.ogg'),35);a=liveliest(b,31);print('reef from',a);save('reef',soft(loop(b,a,31,2.5),top=.95),'64k')
    b=band(read('m_fiji_beach.ogg'),90);save('shore',soft(loop(b,3,24,2)),'56k')
    save('lap',soft(loop(foam(12.5,110,1500,ch=1,lumps=5.5,grain=.7),1,10.5,1),.10),'56k')   # water that sloshes about a board that lies still. A lake's ripples drip, and a drip is a small thing
    b=band(read('r_1.wav'),70);hi=band(b,1400);lo=band(b,90,900);save('under',soft(loop(np.tanh(hi/np.percentile(abs(hi),99.93))*.5+.35*even(lo,1,.8)/np.sqrt((lo**2).mean())*np.sqrt((hi**2).mean())/np.percentile(abs(hi),99.93),4,20,1.5),.07,.95),'64k')   # a coral reef through a hydrophone: shrimps that snap, and the sea far off
    save('night',soft(loop(even(band(read('o_crickets.ogg'),1500,6500),1,.5)[int(40*R):int(60*R)],2,11,1),.09),'56k')
    # ---- the short ones, one after the other in one file, with silence between
    craw=sorted(calls(calm(band(read('m_craw.ogg'),650,7000),60)[:,0]),key=len)[-4:];print('calls',[round(len(c)/R,2) for c in craw])
    hits=[(f'fall{i+1}',lambda secs,i=i:splash(secs,(1,.85,.95,.75)[i],i),(2.5,2.3,2.4,2.1)[i]) for i in range(4)]+[(f'land{i+1}',lambda secs,i=i:splash(secs,(.25,.1,.4,.15,.3)[i],i+3),(1.5,1.3,1.6,1.35,1.5)[i]) for i in range(5)]+[(f'slap{i+1}',slap,l) for i,l in enumerate((.55,.7,.6,.5,.65))]
    # the board leaves the water: a sheet of spray that is torn off, no plop
    hits+=[(f'out{i+1}',lambda secs,i=i:(lambda t:foam(secs,300,3800,1)[:,0]*(1-np.exp(-t/.035))*np.exp(-t/(.17+.05*i)))(np.arange(int(secs*R))/R),.9) for i in range(3)]+[('swish1','sw_1.wav',.4),('swish2','sw_3.wav',.55),('swish3','sw_6.wav',.6)]
    hits+=[(f'step{i+1}',f'fs_{i}.ogg',.35) for i in range(5)]+[(f'wade{i}',f'fw_0{i}.ogg',.4) for i in(1,2,3)]+[(f'flap{i+1}',f,.45) for i,f in enumerate(('c_m01.wav','c_m02.wav','c_m03.wav','c_m04.wav','c_k2.ogg'))]+[(f'craw{i+1}',c,1) for i,c in enumerate(craw)]+[('bubble1','m_scuba1interestingbubbles.ogg',2.2),('bubble2','m_scuba1tubulentbubbles.ogg',2.2)]
    gap=np.zeros(int(.2*R));l=[gap];at=.2;print('HITS={',end='')
    for k,f,secs in hits:
        if k.startswith('step'):x=band(read(f),120,3400)[:,0]
        elif k.startswith('flap'):x=calm(band(read(f),110,3200))[:,0]
        elif k.startswith('bubble'):x=band(read(f),130,4000)[:,0][int(1.5*R):]
        elif isinstance(f,str):x=calm(band(read(f),45),6)[:,0]
        elif callable(f):x=f(secs)
        else:x=f.copy()
        w=np.where(abs(x)>.02*abs(x).max())[0];x=x[max(0,w[0]-200):][:int(secs*R)].copy();m=min(len(x)//3,int(.12*R));x[-m:]*=np.linspace(1,0,m)**2;x[:150]*=np.linspace(0,1,150)
        x*=.14/np.sqrt((x[:int(.35*R)]**2).mean());x=np.tanh(x/.8)*.8
        print(f"{k}:[{at:.3f},{len(x)/R:.3f}],",end='');l+=[x,gap];at+=(len(x)+len(gap))/R
    print('}');write('hits.mp3',np.concatenate(l)[:,None],'64k')
