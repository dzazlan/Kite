"""Cuts the free recordings of README.md ("Sounds") into the files of world/data/sound/.
  python3 tools/sound/build.py <folder with the recordings>
A loop is written with a little of its own end before it and a little of its own start behind it (PAD): an mp3 may begin some hundredths of a
second late, and then it still runs round without a gap, for sound.js turns from PAD to PAD + its length."""
import subprocess,sys,pathlib,numpy as np
from scipy import signal as S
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
def loop(x,at,secs,fade=1.0):
    a,n,f=int(at*R),int(secs*R),int(fade*R);o=x[a:a+n].copy();t=np.linspace(0,1,f)[:,None]
    # the piece just before the start fades in under the end, so that the end runs into the start
    o[-f:]=o[-f:]*np.sqrt(1-t)+x[a-f:a]*np.sqrt(t);return o
def save(name,x,rate):
    p=int(PAD*R);write(name+'.mp3',np.concatenate([x[-p:],x,x[:p]]),rate);print(name,round(len(x)/R,4),'s')
if __name__=='__main__':
    save('hull',soft(loop(even(band(read('b_boat.ogg',2),70),1.2,.2),6,18)),'96k')
    save('stream',soft(loop(even(band(read('b_stream.ogg'),350),.8,.6),20,11)),'64k')
    save('wind',soft(loop(even(band(read('b_wind.ogg'),35),3,.15),1.2,13.2)),'64k')
    save('waves',soft(loop(band(read('b_waves.ogg'),40),8,30,2)),'64k')
    save('spray',soft(loop(band(read('lw_02.ogg'),250),.6,6.2,.6)),'64k')
    save('chop',soft(loop(band(read('l2_03.ogg'),70),.7,8.8,.7)),'64k')
    # the canopy: real cloth, shaken again and again, each time a little different
    cl=[];
    for f in sorted(SRC.glob('c_*')):
        x=band(read(f.name),130)[:,0];i=abs(x).argmax();x=x[max(0,i-900):i+int(.16*R)].copy();x*=np.exp(-np.arange(len(x))/(.05*R));x[:200]*=np.linspace(0,1,200);cl.append(x/np.sqrt((x**2).mean())*.1)
    n=int(8*R);o=np.zeros(n);t=0
    while t<7.95:
        x=cl[rnd.integers(len(cl))];q=rnd.uniform(.72,1.15);x=np.interp(np.arange(0,len(x)-1,q),np.arange(len(x)),x);o[(int(t*R)+np.arange(len(x)))%n]+=x*rnd.uniform(.35,1);t+=rnd.uniform(.075,.15)
    save('canopy',soft(o[:,None],.10),'64k')
    # the short ones, one after the other in one file, with silence between
    hits=[('fall1','s_04.ogg',1.0),('fall2','w_water_in.ogg',1.1),('fall3','s_07.ogg',1.3),('land1','s_01.ogg',1.2),('land2','s_05.ogg',1.1),('land3','s_08.ogg',.7),('land4','s_11.ogg',1.1),
          ('slap1','s_02.ogg',.6),('slap2','s_13.ogg',.7),('slap3','s_14.ogg',.55),('out1','w_water_out.ogg',.7),('out2','s_03.ogg',.75),('swish1','sw_1.wav',.4),('swish2','sw_3.wav',.55),('swish3','sw_6.wav',.6)]
    gap=np.zeros(int(.2*R));l=[gap];at=.2;print('HITS={',end='')
    for k,f,secs in hits:
        x=band(read(f),45)[:,0];w=np.where(abs(x)>.02*abs(x).max())[0];x=x[max(0,w[0]-200):][:int(secs*R)].copy();m=min(len(x)//3,int(.12*R));x[-m:]*=np.linspace(1,0,m)**2;x[:150]*=np.linspace(0,1,150)
        x*=.14/np.sqrt((x[:int(.35*R)]**2).mean());x=np.tanh(x/.8)*.8
        print(f"{k}:[{at:.3f},{len(x)/R:.3f}],",end='');l+=[x,gap];at+=(len(x)+len(gap))/R
    print('}');write('hits.mp3',np.concatenate(l)[:,None],'80k')
