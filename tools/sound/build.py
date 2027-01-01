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
def foam(secs,lo=120,hi=None,ch=2,lumps=0,grain=.9):
    """the rush of white water for as long as one likes: pieces from where the waves break, laid softly over each other. lumps: how unevenly it runs, as water under a board does (dB)"""
    global FOAM
    if FOAM is None:
        x=band(read('b_waves.ogg',2),90);e=N.uniform_filter1d((x**2).mean(1),R//4);FOAM=(x,np.flatnonzero(N.minimum_filter1d(e,int(.5*R))>np.percentile(e,74)))
    x,at=FOAM;n=int(secs*R);g=int(grain*R);o=np.zeros((n+2*g,2));w=np.sin(np.linspace(0,np.pi,g))[:,None]
    for i in range(0,n+g,g//4):
        a=min(rnd.choice(at),len(x)-g);p=x[a:a+g];p=p/np.sqrt((p**2).mean());o[i:i+g]+=p[:,::rnd.choice([-1,1])]*w
    o=band(o[g:g+n],lo,hi)
    if lumps:
        q=sum(k*(v:=S.sosfiltfilt(S.butter(2,f,'band',fs=100,output='sos'),rnd.normal(size=int(secs*100)+1)))/v.std() for f,k in(((.25,1),.6),((1,3.2),.65),((3.5,8),.45)));o*=10**(lumps*np.interp(np.arange(n)/R*100,np.arange(len(q)),q).clip(-2.2,2.2)/20)[:,None]
    return o if ch==2 else o.mean(1,keepdims=True)
def slap(secs):
    """the flat board on a small wave: a short burst of the same foam, dull and hard at first, then a light shower"""
    n=int(secs*R);t=np.arange(n)/R;a,b=rnd.uniform(.035,.06),secs*rnd.uniform(.2,.3);return(2.2*foam(secs,90,rnd.uniform(1100,1900),1)[:,0]*np.exp(-t/a)+.5*foam(secs,900,7000,1)[:,0]*np.exp(-t/b)*(1-np.exp(-t/.03)))*(1-np.exp(-t/.004))
def loop(x,at,secs,fade=1.0):
    a,n,f=int(at*R),int(secs*R),int(fade*R);o=x[a:a+n].copy();t=np.linspace(0,1,f)[:,None]
    # the piece just before the start fades in under the end, so that the end runs into the start
    o[-f:]=o[-f:]*np.sqrt(1-t)+x[a-f:a]*np.sqrt(t);return o
def save(name,x,rate):
    p=int(PAD*R);write(name+'.mp3',np.concatenate([x[-p:],x,x[:p]]),rate);print(name,round(len(x)/R,4),'s')
if __name__=='__main__':
    # the water under the board: nothing but breaking sea. A boat's recording creaks, and bubbles chirp
    save('water',soft(loop(foam(20,lumps=3.2),1,18)),'96k')
    save('wind',soft(loop(calm(even(band(read('b_wind.ogg'),35,5000),3,.15)),1.2,13.2)),'64k')
    save('waves',soft(loop(band(read('b_waves.ogg'),40),8,30,2)),'64k')
    save('spray',soft(loop(foam(8.5,500,ch=1,lumps=2.5),1,7,.6)),'64k')
    save('chop',soft(loop(foam(11.5,90,750,ch=1,lumps=6.5,grain=.5),1,9.5,.7)),'64k')
    # the short ones, one after the other in one file, with silence between
    hits=[('fall1','s_04.ogg',1.0),('fall2','w_water_in.ogg',1.1),('fall3','s_07.ogg',1.3),('land1','s_01.ogg',1.2),('land2','s_05.ogg',1.1),('land3','s_08.ogg',.7),('land4','s_11.ogg',1.1),
          ('slap1',None,.55),('slap2',None,.7),('slap3',None,.6),('slap4',None,.5),('out1','w_water_out.ogg',.7),('out2','s_12.ogg',.8),('swish1','sw_1.wav',.4),('swish2','sw_3.wav',.55),('swish3','sw_6.wav',.6)]
    gap=np.zeros(int(.2*R));l=[gap];at=.2;print('HITS={',end='')
    for k,f,secs in hits:
        x=calm(band(read(f),45),6)[:,0] if f else slap(secs);w=np.where(abs(x)>.02*abs(x).max())[0];x=x[max(0,w[0]-200):][:int(secs*R)].copy();m=min(len(x)//3,int(.12*R));x[-m:]*=np.linspace(1,0,m)**2;x[:150]*=np.linspace(0,1,150)
        x*=.14/np.sqrt((x[:int(.35*R)]**2).mean());x=np.tanh(x/.8)*.8
        print(f"{k}:[{at:.3f},{len(x)/R:.3f}],",end='');l+=[x,gap];at+=(len(x)+len(gap))/R
    print('}');write('hits.mp3',np.concatenate(l)[:,None],'80k')
