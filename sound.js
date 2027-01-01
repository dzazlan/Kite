// All the sound, mixed live by the browser's Web Audio: noise, filters, slow waves and gains. It starts at once with noises it makes itself; real recordings (recordings.js) take their place as they come in.
//
//   createKiteAudio()                                   the whole system
//   .start()                                            from a tap (browsers want that), then everything plays, silently
//   .updateAudio(delta, speed, power, kiteAngle, more)  once a picture; everything follows softly
//
// While he rides, nine layers play all the time (LAYERS). Each is a noise that never ends, through two filters, breathing on slow waves; only loudness, brightness and breath move.
// So nothing starts, stops or clicks. Take-off, landing, crash and every change of the board's angle are soft swells of the same noises.
// On the water the water leads and the wind stays behind it. In the air the water is gone and the wind opens up: that is how a jump is heard.
// The noises are made once at the start. Two are air, dark and soft. Two are water, for water does not hiss, it is bubbles: each rings for a moment like a tiny bell, small ones high, large ones low.

import {PAD,LOOPS,HITS,REAL,loadRecordings} from './recordings.js';

/**
 * THE MIXING DESK, one line for each layer.
 *   noise   deep (dark air), rush (soft air), stream (small bubbles), gurgle (large bubbles)
 *   volume  how loud it is at full drive
 *   drive   what brings it up. Each value times its input, all added, 0 to 1.2:
 *             always; speed (1 is SPEED.full); wind (1 is SCALE.wind); power (the bar, 1 pulled in); load (the kite's real pull); edge (the rail dug in deeper than BOARD.rest);
 *             surf, shore (how near the breaking reef or a beach is, seaside() below); turn (the board turns or slides); cross (how fast the kite crosses the wind); lift (a kite that is pulled out of the water)
 *   over    only what is above this counts
 *   low, high  the lowest and the highest notes let through (Hz): [at no drive, at full drive]
 *   breath  slow waves in its loudness: depth 0 to 1, rate in waves a second [at no drive, at full drive]
 *   air     in a jump it is so much louder or softer; 0 is silent.   wet: the same on the water.   moving: needs him to be under way.   peak: above 1 the upper filter sings a little
 *   where   around: to the side the wind comes from, as the camera turns; board: in the middle and close; kite: to the side of the kite, darker, so further away
 *   ease    how slowly it follows (s)
 * With its recording a layer has the values of REAL in recordings.js instead; what brings it up stays as here.
 */
export const LAYERS={
  wind_rumble:{noise:'deep',  volume:.42,drive:{always:.10,speed:.42,wind:.40,cross:.06},low:[40,60],   high:[190,480],  breath:{depth:.35,rate:[.13,.31]},air:1.3,where:'around',ease:.40},
  wind_rush:  {noise:'rush',  volume:.62,drive:{always:.05,speed:.58,wind:.24,cross:.14,power:.06},low:[200,330],high:[850,4600],breath:{depth:.28,rate:[.17,.42]},air:1.45,where:'around',ease:.32},
  air_rush:   {noise:'rush',  volume:.52,drive:{always:.62,speed:.30,cross:.15},         low:[420,560], high:[720,1150], breath:{depth:.30,rate:[.5,.9]},  air:1,wet:0,peak:2.2,where:'around',ease:.30},
  water_run:  {noise:'rush',  volume:1.15,drive:{speed:.86,edge:.10,turn:.10},           low:[360,640], high:[1300,6800],breath:{depth:.22,rate:[.9,1.9]}, air:0,moving:true,where:'board',ease:.22},
  spray:      {noise:'rush',  volume:1.35,drive:{edge:.50,turn:.62,speed:.10},over:.10,  low:[1100,1700],high:[3200,8200],breath:{depth:.35,rate:[1.6,3.4]},air:0,moving:true,where:'board',ease:.12},
  water_drops:{noise:'stream',volume:.34,drive:{always:.04,speed:.50,edge:.34,turn:.30}, low:[420,600], high:[1500,5200],breath:{depth:.40,rate:[.7,2.3]}, air:0,where:'board',ease:.22},
  water_chop: {noise:'gurgle',volume:.46,drive:{always:.20,speed:.42,edge:.36},          low:[110,150], high:[480,1500], breath:{depth:.70,rate:[.55,2.7]},air:0,where:'board',ease:.25},
  canopy:     {noise:'deep',  volume:.36,drive:{power:.10,load:.30,cross:.80,wind:.06,lift:.75},low:[90,130],high:[380,1300],breath:{depth:.80,rate:[5.5,9.5]},air:1.2,where:'kite',ease:.22},
  // the sea itself, wherever he is: the ocean breaking on the reef, a deep roll in the pace of the swell, and the small waves that run up the beach
  reef:       {noise:'deep',  volume:.95,drive:{surf:1},                                 low:[45,55],   high:[260,1150],  breath:{depth:.45,rate:[.09,.10]},air:1,where:'around',ease:.9},
  reef_wash:  {noise:'rush',  volume:.55,drive:{surf:1},over:.30,                         low:[240,300], high:[900,3000],  breath:{depth:.60,rate:[.09,.10]},air:1,where:'around',ease:.9},
  beach:      {noise:'rush',  volume:.30,drive:{shore:1},                                low:[420,520], high:[1500,3400], breath:{depth:.85,rate:[.20,.27]},air:.6,where:'around',ease:.8},
  lines:      {noise:'rush',  volume:.075,drive:{load:.95,power:.10},over:.55,           low:[2100,2500],high:[3400,4600],breath:{depth:.45,rate:[.4,.8]},air:1.3,where:'kite',ease:.70},
};
/**
 * HOW IT ANSWERS to what he does. These are the values to turn first.
 *   SPEED.from, .full   m/s: below the first there is no riding sound, at the second it is full (13.3 is 48 km/h). bend: above 1 the slow end is quieter and the difference larger
 *   JUMP.from           metres above the water from which he counts as in the air. Smaller: every hop is heard. out, back: how fast the water goes and comes back (s)
 *   LAND.volume         the splash of a landing. small, high: how much of it a soft and a hard landing get
 *   BOARD.effect        how much the board's angle changes the spray: 0 not at all, 1 as set, 2 twice
 *   BOARD.rest          the edge while he simply rides along; only what goes beyond it, or below it to a flat board, changes the spray
 *   BOARD.whoosh        the short whoosh when the angle changes: from (how large a change, 0 to 1), volume, up, down and the pause before the next (s)
 */
export const SPEED={from:.6,full:13.3,bend:1.25};
export const JUMP={from:.10,out:.05,back:.13,volume:.8};
export const LAND={volume:1.0,small:.45,high:1};
export const BOARD={effect:1,rest:.55,whoosh:{from:.20,volume:.75,up:.11,down:.45,pause:.8}};
/** what counts as 1 for the rest: wind in m/s (24 kn), the kite's way across the wind in radians a second, its pull, and how fast the board turns (radians a second) */
export const SCALE={wind:12.3,cross:1.0,load:1.25,turn:1.7};
/** over everything. wind and kite: how far to the side they go, 1 is all the way; fade: in and out at a pause (s) */
export const MIX={volume:1.0,wind:.30,kite:.55,fade:.45};
/** the recorded splashes. volume: all of them; slap: the small ones of the board on the chop, how loud and how many a second at full speed; sweep: the whoosh of a kite that crosses fast, from this many radians a second */
export const HIT={volume:1,slap:{volume:.22,often:1.5},sweep:{volume:.20,from:1.15,pause:1.1}};
/** how loud a crash is */
export const CRASH=.95;

const RATE=24000,SECS=6,{sin,PI,exp,min,max,abs,pow}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t;
/** One round of each water, as plain numbers from -1 to 1; the end runs into the beginning without a click */
export function waters(rnd=Math.random,secs=SECS,rate=RATE){const n=Math.floor(rate*secs);
  const bubbles=(each,lo,hi,soft)=>{const o=new Float32Array(n);for(let k=0;k<each*secs;k++){
    // many small ones and few large ones; the large ones are louder and ring longer. soft: how gently each begins, higher is quicker
    const f=lo*pow(hi/lo,rnd()),a=pow(lo/f,.55)*(.25+.75*rnd()**2),d=.043*f+.0014*f**1.5,rise=d*.11*rnd(),at=Math.floor(rnd()*n),m=Math.floor(min(.4,5/d)*rate);
    for(let i=0;i<m;i++){const t=i/rate;o[(at+i)%n]+=a*min(1,t*soft)*exp(-d*t)*sin(2*PI*f*t*(1+rise*t))}}return o};
  // noise that gets softer towards the high notes: 1 halfway (a rush), 2 strongly (a rumble)
  const noise=order=>{const x=Math.floor(rate*.5),q=new Float32Array(n+x);let a=0,b=0,c=0;for(let i=0;i<n+x;i++){const w=rnd()*2-1;if(order===2){a=a*.985+w*.06;q[i]=a}else{a=.997*a+w*.03;b=.96*b+w*.085;c=.62*c+w*.16;q[i]=a+b+c}}
    const o=q.slice(0,n);for(let i=0;i<x;i++){const t=i/x;o[i]=q[i]*Math.sqrt(t)+q[n+i]*Math.sqrt(1-t)}return o};
  const even=o=>{let m=0,s=0;for(const v of o)m+=v;m/=n;for(let i=0;i<n;i++){o[i]-=m;s+=o[i]**2}const k=.16/Math.sqrt(s/n);for(let i=0;i<n;i++)o[i]=clamp(o[i]*k,-1,1);return o};
  const two=f=>[even(f()),even(f())];   // left and right are different: the water is all round him
  return{stream:two(()=>bubbles(260,700,3800,600)),gurgle:two(()=>bubbles(34,170,640,220)),rush:two(()=>noise(1)),deep:two(()=>noise(2))}}

/** How loud the sea is at a place, 0 to 1. g: as world.at() gives it (e: metres in from the reef's edge, sd: under 0 metres off the land, open: 1 on the ocean side); swell: its height in m; wind in m/s; high: metres over the sea of whoever listens */
export function seaside(g,{swell=1.2,wind=8,high=0}={}){const e=abs((g.e??1e4)-15),near=exp(-Math.hypot(e,high)/260);return{surf:clamp(near*clamp(swell/1.8)*mix(.25,1,clamp((g.open??0)*1.6))),shore:exp(-Math.hypot(max(0,-g.sd-2),max(0,g.sd)*.8,high)/16)*clamp(.35+wind/16)}}

export function createKiteAudio(open=()=>{const C=globalThis.AudioContext||globalThis.webkitAudioContext;return C&&new C()},load=loadRecordings){
  let A=null,out,bed,motor,props=null,vol=.8,B={},M={},last=-1,was={},stir=0,rest=0,back=0,calm=null,cross=0,quiet=0,clock=0,hits=null,before={},chop=.5,swept=0;
  /** the player's own volume, 0 to 1; .8 is as the desk is set. An ear hears steps evenly when they are not even */
  const loud=()=>MIX.volume*(vol/.8)**1.6;
  /** v follows softly: nothing is ever set at once */
  const to=(p,v,s=.12)=>p.setTargetAtTime(v,A.currentTime,s);
  // ---- a layer: noise, two filters, its breath (two slow waves that never fall together), its loudness, its side
  const layer=(q,into)=>{const s=A.createBufferSource(),lo=A.createBiquadFilter(),hi=A.createBiquadFilter(),b=A.createGain(),g=A.createGain(),p=q.where&&q.where!=='board'&&A.createStereoPanner?A.createStereoPanner():null;s.buffer=B[q.noise];s.loop=true;lo.type='highpass';hi.type='lowpass';lo.Q.value=hi.Q.value=.4;if(q.peak)hi.Q.value=20*Math.log10(q.peak);lo.frequency.value=q.low[0];hi.frequency.value=q.high[0];g.gain.value=0;
    b.gain.value=1-q.breath.depth*.5;const depths=[],waves=[[1,.32],[1.618,.18]].map(([k,d])=>{const o=A.createOscillator(),w=A.createGain();depths.push(w.gain);o.frequency.value=q.breath.rate[0]*k;w.gain.value=q.breath.depth*d;o.connect(w).connect(b.gain);o.start(0);return[o.frequency,k]});
    const f=A.createGain();s.connect(f).connect(lo).connect(hi).connect(b).connect(g);if(p)g.connect(p).connect(into);else g.connect(into);s.start(0,Math.random()*SECS);const m={q,g:g.gain,lo:lo.frequency,hi:hi.frequency,waves,pan:p?.pan,
      /** the recording takes over from the made noise, over two seconds */
      real(buffer,r){const t=A.currentTime,n=A.createBufferSource(),k=A.createGain();n.buffer=buffer;n.loop=true;n.loopStart=PAD;n.loopEnd=PAD+LOOPS[r.loop];n.playbackRate.value=r.rate[0];k.gain.setValueAtTime(0,t);k.gain.linearRampToValueAtTime(1,t+2);n.connect(k).connect(lo);n.start(t,PAD+Math.random()*LOOPS[r.loop]);
        f.gain.setValueAtTime(1,t);f.gain.linearRampToValueAtTime(0,t+2);s.stop(t+2.1);m.q={...q,...r,breath:{...q.breath,depth:r.breath}};m.rate=n.playbackRate;to(b.gain,1-r.breath*.5,.5);to(depths[0],r.breath*.32,.5);to(depths[1],r.breath*.18,.5)}};return m};
  const start=()=>{if(A){A.resume?.();return}A=open();if(!A)return;
    out=A.createGain();out.gain.value=loud();const soft=A.createDynamicsCompressor();soft.threshold.value=-9;soft.knee.value=8;soft.ratio.value=8;soft.attack.value=.01;soft.release.value=.25;out.connect(soft).connect(A.destination);bed=A.createGain();bed.gain.value=0;bed.connect(out);
    for(const[k,[l,r]]of Object.entries(waters())){const b=B[k]=A.createBuffer(2,l.length,RATE);b.getChannelData(0).set(l);b.getChannelData(1).set(r)}
    for(const n in LAYERS)M[n]=layer(LAYERS[n],bed);
    // the jet ski's motor: two rough tones through a filter that opens with the gas, and its exhaust in the water
    const g=A.createGain(),c=A.createBiquadFilter(),l=[['sawtooth',1],['square',.5]].map(([t,k])=>{const o=A.createOscillator();o.type=t;o.frequency.value=40*k;o.connect(c);o.start();return[o.frequency,k]});c.type='lowpass';c.frequency.value=200;c.Q.value=1.2;g.gain.value=0;c.connect(g).connect(out);motor={g:g.gain,l,e:c.frequency,n:layer({noise:'rush',low:[60,60],high:[340,340],breath:{depth:.1,rate:[1,1]}},out)};
    if(load)api.ready=Promise.resolve(load(A,(f,b)=>{if(f==='hits')hits=b;else for(const n in REAL)if(REAL[n].loop===f)M[n].real(b,REAL[n])})).catch(()=>0);
    globalThis.document?.addEventListener?.('visibilitychange',()=>document.hidden?A.suspend?.():A.resume?.())};
  // ---- single swells. at: seconds from now; side: -1 left to 1 right. Every one rises over at least .03 s and falls slowly, so that none has a hard edge
  const place=(node,side)=>{if(side&&A.createStereoPanner){const p=A.createStereoPanner();p.pan.value=clamp(side,-1,1);node.connect(p).connect(out)}else node.connect(out)};
  const swell=(g,t,v,up,down)=>{up=max(.03,up);g.setValueAtTime(0,t);g.linearRampToValueAtTime(v,t+up);g.setTargetAtTime(0,t+up,down/3.5)};
  /** a piece of one of the noises that comes and goes while its filter moves from f0 to f1 */
  const wash=(k,f0,f1,v,up,down,{at=0,side=0,type='lowpass',q=.4,rate=1}={})=>{const t=A.currentTime+at,s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain();s.buffer=B[k];s.loop=true;s.playbackRate.value=rate;e.type=type;e.Q.value=q;e.frequency.setValueAtTime(f0,t);e.frequency.exponentialRampToValueAtTime(f1,t+up+down*.8);swell(g.gain,t,v,up,down);s.connect(e).connect(g);place(g,side);s.start(t,Math.random()*SECS);s.stop(t+up+down*2.2)};
  /** a soft blow: a low note that falls */
  const thud=(f0,f1,v,secs,{at=0,side=0}={})=>{const t=A.currentTime+at,o=A.createOscillator(),g=A.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+secs*.7);swell(g.gain,t,v,.03,secs);o.connect(g);place(g,side);o.start(t);o.stop(t+secs*2.2)};

  /** one of the recorded splashes whose name begins so, never the same twice running. false while there are none: then the made one is played */
  const hit=(kind,v,{at=0,side=0,rate=1,low=0}={})=>{if(!hits)return false;const all=Object.keys(HITS).filter(k=>k.startsWith(kind)&&k!==before[kind]),k=before[kind]=all[Math.floor(Math.random()*all.length)],[from,secs]=HITS[k],t=A.currentTime+at,s=A.createBufferSource(),g=A.createGain(),q=rate*(.92+.16*Math.random());
    s.buffer=hits;s.playbackRate.value=q;g.gain.value=v*HIT.volume;if(low){const e=A.createBiquadFilter();e.type='lowpass';e.frequency.value=low;e.Q.value=.4;s.connect(e).connect(g)}else s.connect(g);place(g,side);s.start(t,from-.02,secs+.06);return true};

  const api={start,get context(){return A},get volume(){return vol},set(v){vol=clamp(v);if(A){A.resume?.();to(out.gain,loud(),.08)}},
    /**
     * delta      seconds since the last picture
     * speed      of the rider, m/s
     * power      0 to 1: how far the bar is pulled in
     * kiteAngle  where the kite stands, radians: 0 overhead, 1.57 at the water on the right, -1.57 on the left. How fast it changes is how fast the kite crosses
     * more       wind (m/s); height: metres above the water, 0 on it; edge 0 to 1: how far the rail is dug in; turn: how fast the board turns, radians a second; slide 0 to 1;
     *            load: the kite's pull, 1 is well powered; side -1 or 1: the foot in front; down (the kite is in the water), paused, jet: yes or no; lift 0 to 1: how far its relaunch is;
     *            windSide, kiteSide -1 to 1: where they are, seen from the camera
     */
    updateAudio(delta,speed=0,power=.6,kiteAngle=0,{wind=0,height=0,edge=BOARD.rest,turn=0,slide=0,load=0,side=0,down=false,paused=false,jet=false,lift=0,windSide=0,kiteSide=0,surf=0,shore=0}={}){if(!A)return;const dt=clamp(delta,0,.1);clock+=dt||.001;
      const air=height>JUMP.from,pace=pow(clamp((speed-SPEED.from)/(SPEED.full-SPEED.from),0,1.25),SPEED.bend),v=was.angle===undefined||down||jet||dt<.001?0:min(3,abs(kiteAngle-was.angle)/dt);cross+=(v-cross)*(1-exp(-dt*7));was.angle=kiteAngle;stir=max(0,stir-dt*1.3);rest-=dt;
      // the board: how deep the rail is, how fast it turns, and how far its angle is from what it was a moment ago
      const round=max(clamp(abs(turn)/SCALE.turn),clamp(slide)),deep=edge-BOARD.rest;if(calm===null||air||paused)calm=edge;const swing=max(abs(edge-calm),round*.6);calm+=(edge-calm)*(1-exp(-dt*3));
      if(!paused&&!was.paused){if(air&&!was.air)api.lift(speed);if(!jet&&side&&was.side&&side!==was.side&&!air)api.feet(side,speed);
        const w=BOARD.whoosh;if(!air&&speed>2.5&&swing>w.from&&rest<0){rest=w.pause;const k=w.volume*BOARD.effect*clamp(swing*1.3,.35,1)*clamp(.35+pace);if(hit('slap',k*.5,{side:side*.2,rate:.85}))wash('rush',650,2400,k*.3,w.up,w.down,{type:'bandpass',q:.45,side:side*.2});else wash('rush',650,2900,k,w.up,w.down,{type:'bandpass',q:.45,side:side*.2});wash('stream',3000,1300,k*.45,w.up*1.4,w.down*1.4,{at:.06})}
        // on the chop the board slaps, the more and the harder the faster he goes; a kite that sweeps across whooshes, low, for it is large
        if(hits&&!air&&!jet&&!down&&speed>2.5){chop-=dt*HIT.slap.often*pace*(.5+wind/SCALE.wind*.5);if(chop<0){chop=.3-Math.log(1-Math.random()*.95)*.7;hit('slap',HIT.slap.volume*(.3+.7*Math.random())*clamp(.3+pace),{side:(Math.random()-.5)*.5,rate:.75+.35*Math.random(),low:3800})}}
        if(hits&&!jet&&cross>HIT.sweep.from&&clock>swept){swept=clock+HIT.sweep.pause;hit('swish',HIT.sweep.volume*clamp(cross/2,.4,1.2),{side:kiteSide*MIX.kite,rate:.42,low:1500})}}
      const turned=air!==was.air||paused!==was.paused;was.air=air;was.paused=paused;was.side=side||was.side;if(!turned&&clock-last<.05)return;last=clock;   // slow things need no more than twenty steps a second
      if(turned&&!air)back=clock+.6;to(bed.gain,paused?0:1,MIX.fade/3);
      const x={always:1,surf:clamp(surf),shore:clamp(shore),speed:pace*(jet?.7:1),wind:clamp(wind/SCALE.wind,0,1.4),power:jet||down?0:clamp(power),load:jet||down?0:clamp(load/SCALE.load),edge:clamp(BOARD.effect*(deep>0?deep/(1-BOARD.rest):0),0,1.5),turn:clamp(max(round,stir)*BOARD.effect,0,1.5),cross:clamp(cross/SCALE.cross),lift:down?clamp(lift*1.2):0},
        go=clamp(speed/2.5),flat=1-.35*clamp(-deep/BOARD.rest)*min(1,BOARD.effect);   // a flat board runs quieter
      for(const n in LAYERS){const m=M[n],q=m.q,o=q.over||0,wet=q.where==='board';let d=0;for(const k in q.drive)d+=q.drive[k]*x[k];d=clamp((d-o)/(1-o),0,1.3)*(q.moving?go:1);const s=min(1,d),e=wet&&air?JUMP.out:wet&&clock<back?JUMP.back:q.ease;
        to(m.g,q.volume*d*(air?q.air:(q.wet??1)*(wet?flat:1)),e);if(!(wet&&air)){to(m.lo,mix(q.low[0],q.low[1],s),e);to(m.hi,mix(q.high[0],q.high[1],s),e)}for(const[f,k]of m.waves)to(f,mix(q.breath.rate[0],q.breath.rate[1],s)*k,e*2);if(m.rate)to(m.rate,mix(q.rate[0],q.rate[1],s),max(e,.3));if(m.pan)to(m.pan,clamp(q.where==='kite'?kiteSide*MIX.kite:windSide*MIX.wind,-1,1),.35)}},
    /** the board leaves the water: a rush that opens upwards, and drops that fall behind */
    lift(speed=6){if(!A)return;const k=JUMP.volume*clamp(speed/10,.35,1);if(hit('out',.75*k)){hit('swish',.28*k,{at:.05,rate:.6});return}wash('rush',420,1900,.50*k,.14,.50);wash('stream',2500,1300,.38*k,.12,1.0,{at:.12,rate:1.1})},
    /** back on the water. sink: how hard, m/s; height of the jump in metres */
    land(sink=2,height=1){if(!A)return;const k=mix(LAND.small,LAND.high,clamp((sink-1)*.1+height*.05)),v=LAND.volume*k;stir=max(stir,.5+.5*k);if(hit('land',.95*v,{rate:1.12-.3*k})){if(k>.6)hit('fall',.45*v,{at:.03,rate:.95});thud(95,46,.30*v,.25);return}thud(105,46,.50*v,.32);wash('rush',1600,340,.62*v,.035,.60+.3*k);wash('gurgle',1300,480,.50*v,.06,.9,{at:.05});wash('stream',2800,1200,.34*v,.08,1.2,{at:.08})},
    /** he, or something, falls into the water. k about 0.5 to 8 */
    splash(k=1){if(!A)return;const q=clamp(.25+k*.10,.3,1.1)*CRASH;stir=max(stir,.7);if(hit('fall',1.15*q,{rate:1.1-.25*min(1,q)})){hit('land',.7*q,{at:.06,rate:.85});hit('out',.3*q,{at:.55,rate:.9});thud(80,38,.34*q,.35);return}thud(88,38,.52*q,.42);wash('rush',2000,250,.72*q,.04,1.1);wash('gurgle',700,380,.62*q,.10,1.7,{at:.10,rate:.8});wash('stream',2800,1000,.36*q,.08,1.6,{at:.12})},
    /** the other foot leads: the water along the board swells and falls back */
    feet(side=1,speed=6){if(!A)return;const k=clamp(speed/8,.4,1);stir=max(stir,.7*k);if(hit('slap',.34*k,{side:-side*.35,rate:.8,low:3200}))return;wash('rush',480,1300,.16*k,.18,.5,{side:-side*.35,type:'bandpass',q:.5})},
    /** gas 0 to 1, speed in m/s; in the air the jet has nothing to push and the motor races */
    engine(gas,runs,speed=0,air=false){if(!A)return;const now=A.currentTime;if(runs&&now-quiet<.04||!runs&&!motor.runs)return;quiet=now;motor.runs=runs;const v=runs?1:0,r=42+min(1,gas*.62+speed/28*.38+(air?.25*gas:0))*92;to(motor.g,v*(.028+.050*gas),.08);for(const[f,k]of motor.l)to(f,r*k,.09);to(motor.e,170+gas*620+speed*9,.09);to(motor.n.g,v*(.03+.12*gas),.1);to(motor.n.hi,340+gas*320)},
    /** the drone's four propellers: a soft hum of tones that lie close together, with a little air in it. work 0 to 1: how hard they turn */
    props(work,runs,fast=0){if(!A)return;const now=A.currentTime;if(!props){if(!runs)return;const g=A.createGain(),c=A.createBiquadFilter();c.type='lowpass';c.Q.value=.3;c.frequency.value=500;g.gain.value=0;const l=[1,1.013,.984,1.507].map((k,i)=>{const o=A.createOscillator(),v=A.createGain();o.type='triangle';o.frequency.value=150*k;v.gain.value=i===3?.22:.4;o.connect(v).connect(c);o.start();return[o.frequency,k]});c.connect(g).connect(out);props={g:g.gain,l,e:c.frequency,n:layer({noise:'rush',low:[260,260],high:[1500,1500],breath:{depth:.12,rate:[.7,.7]}},out),t:-1}}
      if(runs&&now-props.t<.04||!runs&&!props.runs)return;props.t=now;props.runs=runs;const v=runs?1:0;to(props.g,v*(.010+.026*work),.12);for(const[f,k]of props.l)to(f,(105+150*work)*k,.10);to(props.e,330+700*work,.12);to(props.n.g,v*(.02+.07*work+.05*Math.min(1,fast/25)),.14);to(props.n.hi,900+1500*work,.14)},
    /** two soft notes: something was found */
    chime(){if(!A)return;[659,988].forEach((f,i)=>{const o=A.createOscillator(),g=A.createGain(),t=A.currentTime+i*.13;o.frequency.value=f;swell(g.gain,t,.07,.05,.7);o.connect(g).connect(out);o.start(t);o.stop(t+1.4)})}};
  return api}
