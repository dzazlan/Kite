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
def foam(at,secs):
    """the rush of white water, from where the waves break, always equally strong"""
    l=[];x=band(read('b_waves.ogg',2),300);e=N.uniform_filter1d((x**2).mean(1),R//4);top=np.percentile(e,80);w=x[e>top];n=int((secs+1.5)*R);i=int(at*R);w=w[i:i+n]
    return even(w,.25,.85)/np.sqrt((w**2).mean())
def loop(x,at,secs,fade=1.0):
    a,n,f=int(at*R),int(secs*R),int(fade*R);o=x[a:a+n].copy();t=np.linspace(0,1,f)[:,None]
    # the piece just before the start fades in under the end, so that the end runs into the start
    o[-f:]=o[-f:]*np.sqrt(1-t)+x[a-f:a]*np.sqrt(t);return o
def save(name,x,rate):
    p=int(PAD*R);write(name+'.mp3',np.concatenate([x[-p:],x,x[:p]]),rate);print(name,round(len(x)/R,4),'s')
if __name__=='__main__':
    hull=calm(even(band(read('b_boat.ogg',2),70),1.2,.2))[int(5*R):int(24.5*R)];hull=hull/np.sqrt((hull**2).mean());f=foam(1,18);m=min(len(f),len(hull));swell=np.sqrt(N.uniform_filter1d((hull**2).mean(1),R//8))[:m,None]
    save('hull',soft(loop(hull[:m]+.75*f[:m]*(.4+.6*swell),1,18)),'96k')   # the boat's water with the rush of foam over it, for a board is faster than a boat; both swell together
    save('stream',soft(loop(calm(even(band(read('b_stream.ogg'),350),.8,.6)[int(18*R):int(34*R)]),2,11)),'64k')
    save('wind',soft(loop(calm(even(band(read('b_wind.ogg'),35,5000),3,.15)),1.2,13.2)),'64k')
    save('waves',soft(loop(band(read('b_waves.ogg'),40),8,30,2)),'64k')
    save('spray',soft(loop(foam(4,6.2).mean(1,keepdims=True),.8,6.2,.6)),'64k')
    save('chop',soft(loop(calm(band(read('l2_03.ogg'),70)),.7,8.8,.7)),'64k')
    # the canopy: real cloth, shaken again and again, each time a little different
    cl=[];
    for f in[SRC/('c_'+k) for k in('k2.ogg','m01.wav','m02.wav','m03.wav','m04.wav')]:   # those that flap; the others rub and creak
        x=calm(band(read(f.name),130,2600))[:,0];i=abs(x).argmax();x=x[max(0,i-900):i+int(.16*R)].copy();x*=np.exp(-np.arange(len(x))/(.05*R));x[:200]*=np.linspace(0,1,200);cl.append(x/np.sqrt((x**2).mean())*.1)
    n=int(8*R);o=np.zeros(n);t=0
    while t<7.95:
        x=cl[rnd.integers(len(cl))];q=rnd.uniform(.72,1.15);x=np.interp(np.arange(0,len(x)-1,q),np.arange(len(x)),x);o[(int(t*R)+np.arange(len(x)))%n]+=x*rnd.uniform(.35,1);t+=rnd.uniform(.075,.15)
    save('canopy',soft(o[:,None],.10),'64k')
    # the short ones, one after the other in one file, with silence between
    hits=[('fall1','s_04.ogg',1.0),('fall2','w_water_in.ogg',1.1),('fall3','s_07.ogg',1.3),('land1','s_01.ogg',1.2),('land2','s_05.ogg',1.1),('land3','s_08.ogg',.7),('land4','s_11.ogg',1.1),
          ('slap1','s_02.ogg',.6),('slap2','s_13.ogg',.7),('slap3','s_14.ogg',.55),('out1','w_water_out.ogg',.7),('out2','s_03.ogg',.75),('swish1','sw_1.wav',.4),('swish2','sw_3.wav',.55),('swish3','sw_6.wav',.6)]
    gap=np.zeros(int(.2*R));l=[gap];at=.2;print('HITS={',end='')
    for k,f,secs in hits:
        x=calm(band(read(f),45),6)[:,0];w=np.where(abs(x)>.02*abs(x).max())[0];x=x[max(0,w[0]-200):][:int(secs*R)].copy();m=min(len(x)//3,int(.12*R));x[-m:]*=np.linspace(1,0,m)**2;x[:150]*=np.linspace(0,1,150)
        x*=.14/np.sqrt((x[:int(.35*R)]**2).mean());x=np.tanh(x/.8)*.8
        print(f"{k}:[{at:.3f},{len(x)/R:.3f}],",end='');l+=[x,gap];at+=(len(x)+len(gap))/R
    print('}');write('hits.mp3',np.concatenate(l)[:,None],'80k')
