"""Kitesurfing sound effects, 48 kHz, 24 bit, stereo.
Water, splashes and spray are built from real recordings (CC0, npm package game-sound-effects 0.2.6: OpenGameArt and Kenney). Moving air, blows and line creaks are made here.
python3 -I make_sounds.py <folder public/sounds of that package> <folder for the wav files> [names...]"""
import sys,subprocess,wave,numpy as np
from scipy.signal import butter,sosfilt,sosfiltfilt,resample_poly
SR=48000;SRC,OUT=sys.argv[1:3];ONLY=sys.argv[3:]
R=np.random.default_rng(1);sec=lambda s:int(round(s*SR));db=lambda v:10**(v/20);T=lambda n:np.arange(n)/SR
_c={}
def rec(name,speed=1.0):
    """a recording, mono, trimmed of rumble; speed .5 is an octave lower"""
    if name not in _c:
        b=subprocess.run(['ffmpeg','-v','error','-i',f'{SRC}/{name}.mp3','-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True,check=True).stdout
        x=np.frombuffer(b,np.float32).astype(float);x=sosfiltfilt(butter(2,35,'high',fs=SR,output='sos'),x);_c[name]=x/np.sqrt((x**2).mean())*.1
    x=_c[name]
    if speed!=1:x=np.interp(np.arange(0,len(x)-1,speed),np.arange(len(x)),x)
    return x.copy()
def filt(x,lo=None,hi=None,o=2):
    if lo:x=sosfiltfilt(butter(o,lo,'high',fs=SR,output='sos'),x,axis=0)
    if hi:x=sosfiltfilt(butter(o,hi,'low',fs=SR,output='sos'),x,axis=0)
    return x
def ring(f):
    """run a filter on a loop: three rounds, the middle one is kept, so that the seam cannot be heard"""
    return lambda x,*a,**k:f(np.concatenate([x,x,x]),*a,**k)[len(x):2*len(x)]
def wander(n,rate,loop=False):
    """a slow, irregular wave, mean 0, about -1 to 1; rate: changes a second"""
    k=max(4,int(round(n/SR*rate)));p=R.normal(size=k);
    if loop:p=np.concatenate([p[-2:],p,p[:3]]);x=np.arange(n)/n*k+2
    else:p=np.concatenate([p,R.normal(size=6)]);x=np.arange(n)/n*k+2
    i=x.astype(int);f=x-i;a,b,c,d=p[i-1],p[i],p[i+1],p[i+2];return np.clip(((-.5*a+1.5*b-1.5*c+.5*d)*f**3+(a-2.5*b+2*c-.5*d)*f**2+(.5*c-.5*a)*f+b)*.6,-1.4,1.4)
def air(n,fc,low=.8,tilt=1.5,loop=False,grain=.25):
    """moving air: turbulent noise whose tone follows fc (Hz, for each sample). low: how fast it falls below fc, tilt: above it (powers of the frequency)"""
    N=2048;H=512;pad=0 if loop else N;m=n+2*pad;K=int(np.ceil(m/H));w=np.hanning(N+1)[:N];o=np.zeros(K*H if loop else K*H+N);L=len(o);noise=R.normal(size=L);fr=np.fft.rfftfreq(N,1/SR)+20
    if loop:assert n%H==0
    # every band swells and fades by itself, as eddies do
    B=14;G=np.stack([wander(max(K,8)*H,3+b*.8,loop)[::H][:K] for b in range(B)]);pos=np.clip(np.log2(fr/60)/8.2*(B-1),0,B-1.001);pi=pos.astype(int);pf=pos-pi
    for k in range(K):
        c=fc[min(n-1,max(0,(k*H+N//2-pad)%n if loop else k*H+N//2-pad))];r=fr/c;g=np.where(r<1,r**low,r**-tilt)*10**((G[pi,k]*(1-pf)+G[pi+1,k]*pf)*grain)
        i=np.arange(k*H,k*H+N)%L;o[i]+=np.fft.irfft(np.fft.rfft(noise[i]*w)*g,N)*w
    o=o[pad:pad+n];return o/np.sqrt((o**2).mean())*.1
def grains(names,n,size=(.5,1.3),speed=(.9,1.1),loop=False):
    """a texture without an audible repeat: pieces of the recordings, laid over each other in equal power"""
    o=np.zeros(n+sec(3));e=np.zeros_like(o);t=-sec(size[1]) if not loop else 0
    while t<n:
        g=sec(R.uniform(*size));x=rec(names[R.integers(len(names))],R.uniform(*speed));g=min(g,len(x)-10);a=R.integers(0,len(x)-g);w=np.sin(np.linspace(0,np.pi,g));y=x[a:a+g]*w;y/=np.sqrt((y**2).mean())/.07
        s=max(0,t);y=y[s-t:];o[s:s+len(y)]+=y;t+=g//2
    if loop:o[:sec(3)]+=o[n:n+sec(3)]*1;
    return o[:n]
def st(a,b=None,width=1.0):
    """two sides from two different takes; the low notes stay in the middle"""
    if b is None:return np.stack([a,a],1)
    m=(a+b)*.7071;return np.stack([m*(1-width)+a*width,m*(1-width)+b*width],1)
def pan(x,p):
    p=np.broadcast_to(p,x.shape[:1]);a=(np.clip(p,-1,1)+1)*np.pi/4;return np.stack([x*np.cos(a),x*np.sin(a)],1)*1.2
def env(n,*pts):
    """level by time: (seconds, level) ..., joined softly"""
    t=T(n);x=[p[0] for p in pts];y=[p[1] for p in pts];i=np.clip(np.searchsorted(x,t,'right')-1,0,len(x)-2);x=np.array(x);y=np.array(y);f=np.clip((t-x[i])/(x[i+1]-x[i]),0,1);f=f*f*(3-2*f);return y[i]+(y[i+1]-y[i])*f
def put(o,x,at,v=1.0,p=0.0):
    x=pan(x,p) if x.ndim==1 else x;i=sec(at) if at>=0 else 0;m=min(len(x),len(o)-i)
    if m>0:o[i:i+m]+=x[:m]*v
def blow(f0,f1,secs,click=.004):
    """a soft, low hit: the body of water that gives way"""
    n=sec(secs);t=T(n);f=f1+(f0-f1)*np.exp(-t*9/secs*.6);return np.sin(2*np.pi*np.cumsum(f)/SR)*np.minimum(1,t/click)*np.exp(-t*5/secs)*.5
def cut(name,speed=1,fade=.05,start=0.,length=None):
    x=rec(name,speed)[sec(start):];x=x[:sec(length)] if length else x;f=min(sec(fade),len(x)//2);x[-f:]*=np.linspace(1,0,f)**2;x[:48]*=np.linspace(0,1,48);return x
def drops(o,t0,t1,count,v,wide=.9,fall=1.5):
    """single drops that fall back into the sea, fewer and softer"""
    for _ in range(count):
        u=R.random()**fall;k=['opengameart/splash-1','opengameart/splash-2','opengameart/splash-5','opengameart/ocean_wave-3'][R.integers(4)];x=rec(k,R.uniform(.8,1.5));x=x[R.integers(0,max(1,len(x)-sec(.2))):][:sec(R.uniform(.05,.16))];x*=np.minimum(1,T(len(x))*400)*np.exp(-T(len(x))*30);x*=.16/(np.abs(x).max()+1e-9);put(o,filt(x,350,5500),t0+(t1-t0)*u,v*R.uniform(.25,1)*(1-.7*u),R.uniform(-wide,wide))
WATER=['opengameart/water_flow-1','opengameart/water_flow-3','opengameart/water_flow-2'];SEA=['opengameart/ocean_wave-2','opengameart/ocean_wave-3','opengameart/ocean_wave-4']
W=lambda n:np.zeros((n,2));S={}
def sound(f):S[f.__name__]=f;return f

# ---- 1
@sound
def wind_ambient_loop():
    n=512*1688;g=wander(n,.55,True);h=wander(n,1.7,True);f=330*2**(g*.55+h*.18);a=db(g*2.6+h*1.1)
    side=lambda:air(n,f*2**(wander(n,.8,True)*.12),.55,1.75,True)*a
    o=st(side(),side(),.75);rf=ring(filt)
    gust=st(air(n,780*2**(g*.5),1.6,2.1,True)*db(g*6),air(n,820*2**(g*.5),1.6,2.1,True)*db(g*6),.9)          # the lighter breath of a gust
    buf=rf(R.normal(size=n),28,95);buf*=.1/np.sqrt((buf**2).mean())*np.clip(.45+h*.7+wander(n,5,True)*.5,0,2)         # the wind that presses on the ears
    return o+gust*.30+st(buf)*.42
# ---- 2
@sound
def board_planing_loop():
    n=512*1313;rf=ring(filt);sl=wander(n,.7,True);mv=wander(n,3.2,True);a=db(sl*1.6+mv*1.1)
    body=st(rf(grains(WATER+SEA,n,loop=True),110,3200),rf(grains(WATER+SEA,n,loop=True),110,3200),.85)*a[:,None]            # the water that runs along the board
    rush=st(air(n,360*2**(sl*.3),1.0,1.45,True),air(n,380*2**(sl*.3),1.0,1.45,True),.7)*a[:,None]
    hiss=st(rf(grains(['opengameart/rain-2','opengameart/ocean_wave-2'],n,loop=True),1400,6800),rf(grains(['opengameart/rain-2','opengameart/ocean_wave-4'],n,loop=True),1400,6800),1)*db(sl*3+mv*2)[:,None]
    o=body*.95+rush*.42+hiss*.42;L=np.zeros((n+sec(2),2));t=.1                                                        # chop: the hull pats over small waves
    while t<n/SR-.02:
        v=R.uniform(.35,1);p=R.uniform(-.25,.25);put(L,blow(R.uniform(150,190),R.uniform(70,90),R.uniform(.09,.15)),t,.24*v,p);x=cut(SEA[R.integers(3)],R.uniform(.9,1.3),.12,R.uniform(.2,.9),R.uniform(.12,.26));x*=np.hanning(len(x)*2)[len(x):]**.7;put(L,filt(x,180,4200),t,.34*v,p*2)
        if R.random()<.35:put(L,filt(cut('opengameart/splash-1',R.uniform(.7,1.1),.1,length=.3),300,5200),t+.03,.40*v,R.uniform(-.8,.8))
        t+=R.uniform(.17,.46)
    L[:sec(2)]+=L[n:];return o+L[:n]
# ---- 3
def whoosh(secs,top,f0,f1,f2,p0,p1,flut,power):
    n=sec(secs);t=T(n);e=env(n,(0,0),(top*.55,.22),(top,1),(top+(secs-top)*.35,.42),(secs,0))**1.15;f=np.exp(env(n,(0,np.log(f0)),(top,np.log(f1)),(secs,np.log(f2))));p=env(n,(0,p0),(top*.6,p0*.6),(top+.35,p1*.7),(secs,p1))
    r=np.cumsum(9+13*e+wander(n,3)*2)/SR;fl=1+flut*e*(.6*np.sin(2*np.pi*r)+.4*np.sin(2*np.pi*r*2.3+1))*(.6+.4*wander(n,4))                    # the cloth trembles a little in the middle of the rush
    a=air(n,f,1.1,1.55,grain=.3)*fl;b=air(n,f*2.6,1.7,2.0,grain=.35);c=filt(R.normal(size=n),40,130);c*=.1/np.sqrt((c**2).mean())
    o=pan(a*e+b*e**2.2*.34,p)+pan(c*e**1.6*power,p*.4);w=st(air(n,f*.8,1,1.7),air(n,f*.85,1,1.7),1)*(e**1.2)[:,None]*.35
    k=cut('opengameart/whoosh-3',.62,.4);k=filt(k,90,3000);m=min(len(k),n);x=np.zeros(n);x[:m]=k[:m];return o+w+pan(x*e,p)*.30
@sound
def kite_whoosh_1():return whoosh(3.4,1.35,190,620,230,-.85,.85,.30,.30)      # across the window, left to right
@sound
def kite_whoosh_2():return whoosh(4.2,1.9,170,520,200,.85,-.85,.38,.40)       # right to left, slower and larger
@sound
def kite_whoosh_3():return whoosh(4.8,2.5,150,820,180,-.35,.25,.34,.62)       # a dive through the power zone, close
@sound
def kite_whoosh_4():return whoosh(3.0,.95,260,760,300,.5,-.7,.24,.22)         # a quick, light turn
# ---- 4
def tension(secs,base,glide,sing,takes):
    n=sec(secs);o=np.zeros(n);t=T(n)
    for at,length,v in takes:                                                                                       # a line that slips on itself: tiny jerks, that make it ring
        m=sec(length);r=np.cumsum((base*glide**(np.linspace(0,1,m)))*(1+.10*wander(m,14)))/SR;hit=np.diff(np.floor(r),prepend=0)>0;x=np.zeros(m);x[hit]=R.uniform(.3,1,hit.sum());x*=np.sin(np.linspace(0,np.pi,m))**.8*(.65+.35*wander(m,9))
        y=sum(sosfilt(butter(1,[f*.95,f*1.05],'band',fs=SR,output='sos'),x)*g for f,g in((base*13,1),(base*21.3,.8),(base*33.7,.5),(base*47,.25)));i=sec(at);k=min(m,n-i);o[i:i+k]+=y[:k]/(np.abs(y).max()+1e-9)*v
    e=env(n,(0,0),(secs*.3,1),(secs*.6,.7),(secs,0));s=sum(sosfilt(butter(2,[f*.90,f*1.10],'band',fs=SR,output='sos'),R.normal(size=n))*g for f,g in((sing,1),(sing*1.503,.5),(sing*2.01,.3)));s*=.1/np.sqrt((s**2).mean())
    c=cut(f'rpg-audio/creak{1+int(base)%3}',1.9,.1);c=filt(c,900,6000);z=np.zeros(n);m=min(len(c),n);z[:m]=c[:m];w=air(n,np.full(n,900.),2,2)*e
    return pan(o*.34+z*.55*e,.1)+pan(s*e,.4)*.10+st(w,None)*.14
@sound
def line_tension_1():return tension(1.5,62,1.25,740,[(.12,.5,.8),(.78,.35,.5)])
@sound
def line_tension_2():return tension(1.2,78,.8,880,[(.15,.6,.8)])
@sound
def line_tension_3():return tension(1.9,54,1.4,660,[(.10,.35,.5),(.6,.7,.9),(1.4,.25,.35)])
@sound
def line_tension_4():return tension(1.0,90,1.12,990,[(.1,.3,.6),(.5,.3,.6)])
# ---- 5
def crash(secs,low,size,slap,sp):
    n=sec(secs);o=W(n);put(o,blow(low*2.1,low,.55),.012,1.5*size);put(o,blow(low*3.6,low*1.7,.22),.006,.9)
    m=sec(.30);x=air(m,np.exp(env(m,(0,np.log(1500)),(.3,np.log(380)))),.6,1.6)*env(m,(0,0),(.006,1),(.05,.6),(.3,0));put(o,x,.0,slap)                                         # the flat slap on the surface
    for i,(k,at,v,p) in enumerate((('opengameart/ocean_wave-2',.0,1.1,-.35),('opengameart/ocean_wave-4',.03,1.0,.4),('opengameart/splash-3',.05,.8,0),('opengameart/ocean_wave-3',.16,.7,.1))):
        x=cut(k,sp*(1+.06*i),.5);a=np.abs(x);pk=np.argmax(np.convolve(a,np.ones(960)/960,'same'));x=x[max(0,pk-sec(.06)):];x[:240]*=np.linspace(0,1,240);x*=np.exp(-T(len(x))*1.15/size);put(o,filt(x,60,7000),at,v,p)
    m=sec(secs-.25);tail=st(filt(grains(['opengameart/ocean_wave-2','opengameart/rain-2'],m),500,5200),filt(grains(['opengameart/ocean_wave-4','opengameart/rain-2'],m),500,5200),1)*(env(m,(0,0),(.25,1),(secs-.25,0))**1.7)[:,None];put(o,tail,.2,.55)       # spray that rains down
    m=sec(1.6);b=rec('opengameart/bubbles-1',.7)[:m];b=b*np.minimum(1,T(len(b))*4)*np.exp(-T(len(b))*2);put(o,filt(b,120,1500),.35,.45);drops(o,.5,secs-.4,int(26*size),.55);return o
@sound
def crash_kite():return crash(3.9,44,1.25,1.5,.72)
@sound
def crash_board():return crash(2.9,62,.85,1.0,.92)
# ---- 6
@sound
def kite_relaunch():
    n=sec(5.8);o=W(n);t=T(n)
    f=np.exp(env(n,(0,np.log(170)),(2.2,np.log(230)),(4.5,np.log(700)),(5.8,np.log(330))));rise=env(n,(0,.05),(1.6,.14),(3.2,.42),(4.55,1),(5.8,0))
    rate=np.cumsum(env(n,(0,3.0),(2,4.5),(3.6,11),(4.4,17),(5.8,19))*(1+.25*wander(n,4)))/SR;ph=rate%1;amount=env(n,(0,.5),(1.6,.95),(3.2,.8),(4.4,.22),(5.8,.08));beat=np.exp(-ph*4.5)*np.minimum(1,ph*30)                 # the cloth beats, slow and heavy, then quicker, until it stands
    a=air(n,f,1.0,1.55);b=air(n,f*1.08,1.0,1.55);o+=st(a,b,.8)*rise[:,None];c=air(n,np.full(n,300.),1.3,1.35);d=air(n,np.full(n,340.),1.3,1.35);o+=st(c,d,.5)*(beat*amount*env(n,(0,.3),(.8,1),(4.6,.7),(5.8,0)))[:,None]*1.25
    run=st(filt(grains(['opengameart/water_flow-1','opengameart/pour-1','opengameart/pour-2'],n),250,5000),filt(grains(['opengameart/water_flow-1','opengameart/water_flow-3'],n),250,5000),1)*(env(n,(0,0),(.35,.8),(1.7,1),(3.4,.35),(4.8,0)))[:,None];o+=run*.62    # water runs off the wing
    x=cut('opengameart/ocean_wave-3',.8,.5);put(o,filt(x,90,4500)*np.exp(-T(len(x))*1.2),.05,.45,-.2);drops(o,.5,5.0,46,.65,.9,1.0);lift=filt(R.normal(size=n),38,110);lift*=.1/np.sqrt((lift**2).mean());return o+st(lift*rise**1.8)*.5
# ---- 7
def takeoff(secs,k,sp):
    n=sec(secs);o=W(n);f=np.exp(env(n,(0,np.log(260)),(.34,np.log(1050)),(secs,np.log(300))));e=env(n,(0,.1),(.30,1),(.62,.42),(secs,0));o+=st(air(n,f,1.1,1.6),air(n,f*1.06,1.1,1.6),.8)*(e**1.2)[:,None]*1.0
    x=cut(k,sp,.25);pk=np.argmax(np.convolve(np.abs(x),np.ones(960)/960,'same'));x=x[max(0,pk-sec(.10)):];x*=np.exp(-T(len(x))*4.2);x[:480]*=np.linspace(0,1,480);put(o,filt(x,130,6000),.10,1.35,-.1)
    put(o,blow(95,170,.16),.17,.75);y=cut('opengameart/splash-1',.75,.12,length=.5);put(o,filt(y,250,5600),.21,.9,.2);drops(o,.38,secs-.25,11,.6);return o                                                      # the tail lets go of the water
@sound
def jump_takeoff_1():return takeoff(1.6,'opengameart/ocean_wave-3',1.15)
@sound
def jump_takeoff_2():return takeoff(1.4,'opengameart/ocean_wave-4',1.3)
# ---- 8
def landing(secs,sp,low,ks):
    n=sec(secs);o=W(n);put(o,blow(low*2,low,.30),.008,1.05);m=sec(.16);put(o,air(m,np.full(m,700.),.8,1.7)*env(m,(0,0),(.005,1),(.16,0)),0,.75)
    for i,k in enumerate(ks):
        x=cut(k,sp*(1+.08*i),.25);pk=np.argmax(np.convolve(np.abs(x),np.ones(960)/960,'same'));x=x[max(0,pk-sec(.04)):];x[:200]*=np.linspace(0,1,200);x*=np.exp(-T(len(x))*2.6);put(o,filt(x,90,6200),.012+.03*i,.95,(-.4,.4,0)[i])
    m=sec(secs-.12);g=st(filt(grains(WATER,m),200,4500),filt(grains(WATER,m),200,4500),1)*(env(m,(0,0),(.12,1),(secs-.12,0))**1.4)[:,None];put(o,g,.1,.55);drops(o,.3,secs-.25,9,.45);return o                          # and the board runs on
@sound
def landing_1():return landing(1.8,1.05,68,('opengameart/ocean_wave-4','opengameart/ocean_wave-2'))
@sound
def landing_2():return landing(1.6,1.2,78,('opengameart/ocean_wave-3','opengameart/splash-3'))
# ---- 9
def spray(secs,hard,ks):
    n=sec(secs);o=W(n);m=sec(secs);e=env(m,(0,0),(secs*.16,1),(secs*.45,.45),(secs,0))
    g=st(filt(grains(ks,m,(.12,.4)),350,6200),filt(grains(ks,m,(.12,.4)),350,6200),1)*(e**1.3)[:,None];o+=g*.9;f=filt(grains(['opengameart/spray-2'],m,(.2,.5),(.55,.7)),900,7500);o+=st(f,None)*(e**2)[:,None]*.20*hard
    x=cut('opengameart/splash-1',R.uniform(.7,1),.1,length=.4);put(o,filt(x,250,6000),secs*.08,.7*hard,R.uniform(-.5,.5));drops(o,secs*.25,secs*.9,int(9*secs),.5);k=sec(.06);o[-k:]*=np.linspace(1,0,k)[:,None];return o
@sound
def light_spray_1():return spray(.8,1,SEA)
@sound
def light_spray_2():return spray(1.1,.8,SEA+WATER[:1])
@sound
def light_spray_3():return spray(.6,.9,SEA)
@sound
def light_spray_4():return spray(1.3,1.1,SEA+WATER[:2])
@sound
def light_spray_5():return spray(.45,.6,WATER[:1])

# ---- the game's layers: loops that never start or stop, each of another length, so that together they do not repeat. No hits, no clicks: everything swells
def slow(x,v=1.0):return db(v*x)
@sound
def layer_wind_rumble_loop():
    n=512*1593;f=lambda:105*2**(wander(n,.5,True)*.35);a=slow(wander(n,.45,True),2.2)*slow(wander(n,1.6,True),.8);return ring(filt)(st(air(n,f(),.5,1.9,True),air(n,f(),.5,1.9,True),.6)*a[:,None],34,420)
@sound
def layer_wind_rush_loop():
    n=512*1781;g=wander(n,.4,True);a=slow(g,2.0)*slow(wander(n,1.2,True),.8);f=lambda:470*2**(g*.35+wander(n,.8,True)*.12);return ring(filt)(st(air(n,f(),.7,1.08,True,.18),air(n,f(),.7,1.08,True,.18),.9)*a[:,None],140,7500,1)
@sound
def layer_water_run_loop():
    n=512*1313;rf=ring(filt);a=slow(wander(n,.8,True),1.2);w=lambda:rf(grains(WATER+SEA,n,(1.0,2.2),loop=True),160,3400);h=lambda:rf(grains(['opengameart/rain-2','opengameart/ocean_wave-2','opengameart/ocean_wave-4'],n,(.9,2.0),(.8,1.0),loop=True),900,6000,1)
    return(st(w(),w(),.85)+st(h(),h(),1)*.55+st(air(n,np.full(n,520.),.9,1.3,True),air(n,np.full(n,560.),.9,1.3,True),.8)*.55)*a[:,None]
@sound
def layer_water_chop_loop():
    n=512*1217;rf=ring(filt);o=np.zeros((n,2));t=0.;e=[np.full(n,.12) for _ in(0,1)]                                    # the board meets one small wave after the other: the same water, but it swells and falls back
    while t<n/SR-.2:
        m=sec(R.uniform(.22,.42));v=R.uniform(.35,1);p=R.uniform(.25,.75);w=np.sin(np.pi*np.linspace(0,1,m)**.62)**2;i=(sec(t)+np.arange(m))%n
        for c in(0,1):e[c][i]+=w*v*(p if c else 1-p)*1.6
        t+=R.uniform(.24,.62)
    for c in(0,1):o[:,c]=(rf(grains(SEA+WATER[:2],n,(.7,1.6),(.75,1.0),loop=True),140,2600)+air(n,np.full(n,260.),1,1.5,True)*.7)*e[c]
    return o
@sound
def layer_white_water_loop():
    n=512*1423;rf=ring(filt);a=slow(wander(n,1.4,True),1.4);w=lambda:rf(grains(SEA+['opengameart/rain-2'],n,(.9,1.9),(.7,.95),loop=True),240,5200);return(st(w(),w(),.95)+st(air(n,np.full(n,900.),.9,1.3,True),air(n,np.full(n,950.),.9,1.3,True),.9)*.45)*a[:,None]
@sound
def layer_canopy_flutter_loop():
    n=512*1129;t=T(n);r=9*(1+.0*t);k=round(n/SR*8.5);ph=(np.arange(n)/n*k+wander(n,1.3,True)*.55)*2*np.pi;b=(.5+.5*np.sin(ph))**2.2*np.clip(.65+.45*wander(n,2.1,True),.1,1.3);q=(.5+.5*np.sin(ph*2+wander(n,1.7,True)))**2*np.clip(.4+.4*wander(n,1.5,True),0,1)   # the cloth beats softly eight or nine times a second, now more, now less
    rf=ring(filt);low=lambda:rf(air(n,np.full(n,170.),1,1.8,True),60,520);rip=lambda:rf(air(n,np.full(n,620.),1.2,1.6,True),300,1900);return st(low(),low(),.4)*(.16+b)[:,None]*1.5+st(rip(),rip(),.6)*(.10+q+.35*b)[:,None]*.42
@sound
def layer_canopy_rush_loop():
    n=512*1511;g=wander(n,.7,True);f=360*2**(g*.3);return ring(filt)(st(air(n,f,1.2,1.7,True,.2),air(n,f*1.05,1.2,1.7,True,.2),.7)*slow(g,1.5)[:,None],110,2800)
@sound
def layer_line_tone_loop():
    n=512*1657;o=np.zeros(n);N=np.fft.rfftfreq(n,1/SR)                                                                   # wind on a thin line: a breath with a soft note in it, never a whistle
    for f,g in((880,1),(1320,.45),(1174,.35)):
        W_=np.fft.rfft(R.normal(size=n))*np.exp(-((N-f)/(f*.016))**2/2);x=np.fft.irfft(W_,n);x/=np.sqrt((x**2).mean());o+=x*g*np.clip(.55+.55*wander(n,.5,True),0,1.3)
    a=air(n,np.full(n,1000.),2,1.9,True);return st(o*.05+a*.35,None)

LOOPS=-20;PEAK=-1.5   # loops: RMS level in dB; single sounds: highest point in dB, the soft ones lower
SOFT=dict(line_tension=-12,light_spray=-7,kite_whoosh=-4,jump_takeoff=-3,landing=-3)
if __name__=='__main__':
    for i,(name,f) in enumerate(S.items()):
        if ONLY and not any(name.startswith(o) for o in ONLY):continue
        R=np.random.default_rng(100+i);x=f();loop=name.endswith('_loop');x=x-x.mean(0)
        if not loop:x=np.stack([sosfilt(butter(2,28,'high',fs=SR,output='sos'),x[:,c]) for c in(0,1)],1);k=sec(.12);x[-k:]*=(np.cos(np.linspace(0,np.pi/1,k))*.5+.5)[:,None];x[:96]*=np.linspace(0,1,96)[:,None]
        pk=np.abs(resample_poly(x,4,1,axis=0)).max()
        if loop:v=min(db(LOOPS)/np.sqrt((x**2).mean()),db(PEAK)/pk)
        else:v=db(next((d for k,d in SOFT.items() if name.startswith(k)),PEAK))/pk
        q=np.round(np.clip(x*v+(R.random(x.shape)-R.random(x.shape))/8388608,-1,1)*8388607).astype('<i4')
        with wave.open(f'{OUT}/{name}.wav','wb') as w:w.setnchannels(2);w.setsampwidth(3);w.setframerate(SR);w.writeframes(q.reshape(-1,1).view(np.uint8).reshape(-1,4)[:,:3].tobytes())
        print(name,f'{len(x)/SR:.2f}s',flush=True)
