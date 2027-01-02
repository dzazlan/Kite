// Sounds that stand somewhere (a reef, a palm, a boat) and motors that drive about. Each knows only loudness, brightness and direction; where things are is places.js's business.
import {PAD,LOOPS} from '../recordings.js';
const {sin,cos,min,max,abs,PI,sqrt}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),N=24,UP=Float32Array.from({length:N},(_,i)=>sin(i/(N-1)*PI/2)),DOWN=UP.slice().reverse();
/** a loudness goes up or down in secs so that two at once stay equally loud together */
export const slide=(p,up,t,secs,top=1)=>{if(p.setValueCurveAtTime&&top===1)p.setValueCurveAtTime(up?UP:DOWN,t,secs);else{p.setValueAtTime(up?0:top,t);p.linearRampToValueAtTime(up?top:0,t+secs)}};
/** says from where: by left and right, or with ears as two ears hear it */
function direction(A,ears){if(ears&&A.createPanner){const p=A.createPanner();p.panningModel='HRTF';p.distanceModel='linear';p.rolloffFactor=0;return{node:p,turn(a,s){const T=A.currentTime,x=sin(a),z=-cos(a);if(p.positionX){p.positionX.setTargetAtTime(x,T,s);p.positionZ.setTargetAtTime(z,T,s)}else p.setPosition(x,0,z)}}}
  if(A.createStereoPanner){const p=A.createStereoPanner();return{node:p,turn(a,s){p.pan.setTargetAtTime(clamp(sin(a)*.82,-1,1),A.currentTime,s)}}}return null}
/**
 * One place with a recording that never ends. Nobody shall hear it come round: every half minute or so it slips over to another moment of itself. When nothing is heard of it for a while it stops altogether.
 * aim(loudness, highest note in Hz, direction in radians from straight ahead, speed)
 */
export function createSpot(A,{buffer,loop,into,ears=false,rest=5,rnd=Math.random}){const lp=A.createBiquadFilter(),g=A.createGain(),d=direction(A,ears);lp.type='lowpass';lp.Q.value=.3;lp.frequency.value=800;g.gain.value=0;lp.connect(g);if(d)g.connect(d.node).connect(into);else g.connect(into);
  let now=null,hop=0,idle=0,rate=1;const secs=LOOPS[loop];
  const begin=up=>{const s=A.createBufferSource(),k=A.createGain(),t=A.currentTime;s.buffer=buffer;s.loop=true;s.loopStart=PAD;s.loopEnd=PAD+secs;s.playbackRate.value=rate;slide(k.gain,true,t,up);s.connect(k).connect(lp);s.start(t,PAD+rnd()*secs);hop=t+secs*(.9+.8*rnd())+up;return{s,k}},end=(q,down)=>{const t=A.currentTime;slide(q.k.gain,false,t,down);q.s.stop(t+down+.05)};
  return{loop,get on(){return!!now},aim(v,hi,a,r=1,dt=.06){rate=r;if(v>.0025){idle=0;if(!now)now=begin(.5);else if(A.currentTime>hop){const old=now;now=begin(2.6);end(old,2.6)}}else if(now&&(idle+=dt)>rest){end(now,.3);now=null;idle=0}
      const t=A.currentTime;g.gain.setTargetAtTime(max(0,v),t,.45);lp.frequency.setTargetAtTime(clamp(hi*(cos(a)<0?.72:1),120,16000),t,.5);d?.turn(a,.25);now?.s.playbackRate.setTargetAtTime(r,t,.6)},
    off(){if(now){end(now,.4);now=null}g.gain.setTargetAtTime(0,A.currentTime,.1)}}}
/**
 * A jet ski's motor. Three cylinders, four strokes: one and a half bangs a turn, never quite alike, so it growls and does not sing. Over it the hiss of the intake and the water of the jet.
 * B: the noises that sound.js makes (rush, deep). set({rpm, gas, speed, air, v, hi, a, pitch})
 */
export function createMotor(A,B,{into,ears=false}){const f=A.createGain(),body=A.createBiquadFilter(),box=A.createBiquadFilter(),g=A.createGain(),d=direction(A,ears),far=A.createBiquadFilter(),o=A.createOscillator(),parts=[o];
  // one round is two turns of the crank with its three bangs; the small odd parts are what makes it rough
  const H=[0,.10,.07,1,.16,.10,.62,.10,.07,.40,.07,.05,.26,.05,.04,.17,.03,.03,.11,0,0,.07];if(A.createPeriodicWave){const im=Float32Array.from(H),re=Float32Array.from(H,(v,i)=>v*sin(i*2.4)*.6);o.setPeriodicWave(A.createPeriodicWave(re,im))}else o.type='sawtooth';
  o.frequency.value=11;f.gain.value=.5;body.type='lowpass';body.Q.value=.7;body.frequency.value=240;box.type='peaking';box.frequency.value=150;box.Q.value=.9;box.gain.value=5;g.gain.value=0;far.type='lowpass';far.Q.value=.3;far.frequency.value=6000;
  const noise=(k,type,hz,q)=>{const s=A.createBufferSource(),e=A.createBiquadFilter(),v=A.createGain();s.buffer=B[k];s.loop=true;e.type=type;e.frequency.value=hz;e.Q.value=q;v.gain.value=0;s.connect(e).connect(v);s.start(0,Math.random()*3);parts.push(s);return{v,e,s}};
  // its pace is never quite even
  const shake=noise('deep','lowpass',18,.5);shake.v.gain.value=160;shake.v.connect(o.detune);
  const air=noise('rush','bandpass',420,.6),jet=noise('rush','highpass',500,.4),burble=noise('deep','lowpass',260,.5);
  o.connect(f).connect(body).connect(box).connect(far);air.v.connect(far);jet.v.connect(far);burble.v.connect(far);far.connect(g);if(d)g.connect(d.node).connect(into);else g.connect(into);o.start();
  return{set({rpm=1250,gas=0,speed=0,air:up=false,v=1,hi=9000,a=0,pitch=1}){const t=A.currentTime,s=(p,x,q=.09)=>p.setTargetAtTime(x,t,q),k=clamp((rpm-1250)/6400);s(o.frequency,rpm/120*pitch,.05);s(body.frequency,210+k*900+gas*520);s(f.gain,.42+.25*gas);s(box.frequency,115+k*120);s(air.v.gain,.05+.42*k*(.4+.6*gas));s(air.e.frequency,300+k*650);s(jet.v.gain,up?0:.05+.50*clamp(speed/20)*(.35+.65*gas));s(burble.v.gain,up?.1:.75*(1-k)+.2);s(shake.v.gain,70+190*(1-k));s(far.frequency,clamp(hi,200,16000),.2);s(g.gain,max(0,v),.12);d?.turn(a,.12)},
    off(){g.gain.setTargetAtTime(0,A.currentTime,.12)},end(){const t=A.currentTime;g.gain.setTargetAtTime(0,t,.1);for(const p of parts)p.stop(t+.7)}}}
