# Black-naped terns (Kiru dhooni), made from how they are described: short, high, sharp notes. A note is a quick bend of pitch with overtones, a little rough and breathy, never twice alike
import numpy as np,subprocess,pathlib
from scipy import signal as S
from scipy.io import wavfile
R=44100;rnd=np.random.default_rng(11)
def band(x,lo,hi):return S.sosfiltfilt(S.butter(2,(lo,hi),'band',fs=R,output='sos'),x)
def note(pts,dur,rough=.25,rate=110,breath=.22,harm=(1,.42,.20,.08)):
    n=int(dur*R);t=np.linspace(0,1,n);f=np.interp(t,np.linspace(0,1,len(pts)),pts);k=max(3,int(.004*R));f=np.convolve(np.pad(f,k,'edge'),np.hanning(2*k+1)/np.hanning(2*k+1).sum(),'same')[k:-k]
    f=f*(1+.016*np.convolve(rnd.normal(size=n),np.ones(40)/6.3,'same')+.035*rough*np.sin(2*np.pi*rate*1.9*np.arange(n)/R+rnd.uniform(0,6)));ph=2*np.pi*np.cumsum(f)/R;x=sum(a*np.sin((i+1)*ph+rnd.uniform(0,6)) for i,a in enumerate(harm))
    am=1-rough*(.5+.5*np.sin(2*np.pi*np.cumsum(np.full(n,rate)*(1+.1*rnd.normal()))/R));nz=band(rnd.normal(size=n+2000),f.mean()*.75,min(f.mean()*1.9,15000))[1000:1000+n];nz/=nz.std()
    env=np.minimum(1,t*dur/.004)*(1-t**2.2)**1.1;return (x*am+breath*nz)*env
def call(kind,bird):
    p=bird['p'];v=lambda a:1+a*rnd.normal();N=lambda pts,d,**k:note([q*p*v(.012) for q in pts],d*v(.08),rough=bird['r'],breath=bird['b'],**k)
    L={'chit':[(N([3300,4700,4100,2900],.062),0)],'tsip':[(N([5200,4600,3600],.048),0)],
       'chrrut':[(N([3600,4200,3900,3100],.15,rate=62),0)],
       'song':[(N([4300,5100,5000,4600],.105),0),(N([3400,4500,3900],.095),.055),(N([3500,4600,3500],.055),.05),(N([3200,4400,2900],.065),.045)],
       'alarm':sum([[(N([3400,4600,3900,3000],.055),.055)] for _ in range(rnd.integers(3,5))],[])+[(N([3900,4200,3800,3200,2900],.17,rate=58),.045)]}[kind]
    o=[];
    for x,gap in L:o+=[np.zeros(int(gap*v(.1)*R)),x*v(.1)]
    return np.concatenate(o)
def bird():return{'p':rnd.normal(1,.055),'r':rnd.uniform(.45,.8),'b':rnd.uniform(.30,.55)}
# every call by a bird of its own, one after the other in one file, with silence between. Prints the table for recordings.js
o=[np.zeros(int(.2*R))];at=.2;print('TERNS={',end='')
for k,n in(('chit',6),('tsip',4),('chrrut',4),('song',5),('alarm',5)):
    for i in range(n):
        x=call(k,bird());e=rnd.normal(size=4000)*np.exp(-np.arange(4000)/900.)*np.minimum(1,np.arange(4000)/500.);y=np.pad(x,(0,3500));y=y+.010*np.convolve(y,e)[:len(y)];y*=.14/np.sqrt((x**2).mean());y=np.tanh(y/.8)*.8
        print(f"{k}{i+1}:[{at:.3f},{len(y)/R:.3f}],",end='');o+=[y,np.zeros(int(.12*R))];at+=(len(o[-2])+len(o[-1]))/R
print('}');x=np.concatenate(o);OUT=pathlib.Path(__file__).resolve().parents[2]/'world/data/sound/terns.mp3'
subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','1','-i','-','-c:a','libmp3lame','-b:a','80k','-map_metadata','-1',str(OUT)],input=x.astype('<f4').tobytes(),check=True)
