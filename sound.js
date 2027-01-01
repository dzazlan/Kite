// All the sound, mixed live by the browser's Web Audio: noise, filters, slow waves and gains. It starts at once with noises it makes itself; real recordings (recordings.js) take their place as they come in.
//
//   createKiteAudio()                                   the whole system
//   .start()                                            from a tap (browsers want that), then everything plays, silently
//   .updateAudio(delta, speed, power, kiteAngle, more)  once a picture; everything follows softly
//
// While he rides, eleven layers play all the time (LAYERS). Each is a noise that never ends, through two filters, breathing on slow waves; only loudness, brightness and breath move.
// So nothing starts, stops or clicks. Take-off, landing, crash and every change of the board's angle are soft swells of the same noises.
// On the water the water leads and the wind stays behind it. In the air the water is gone and the wind opens up: that is how a jump is heard.
// The noises are made once at the start. Two are air, dark and soft. Two are water, for water does not hiss, it is bubbles: each rings for a moment like a tiny bell, small ones high, large ones low.

import {PAD,LOOPS,HITS,TERNS,REAL,loadRecordings} from './recordings.js';import {chorus} from './audio/terns.js';import {ALL,QUALITY,START,gains} from './audio/desk.js';import {createSpot,createMotor,slide as fade} from './audio/sources.js';import {carry,heading,doppler,revs} from './audio/places.js';

/**
 * THE MIXING DESK, one line for each layer.
 *   noise   deep (dark air), rush (soft air), stream (small bubbles), gurgle (large bubbles)
 *   volume  how loud it is at full drive
 *   drive   what brings it up. Each value times its input, all added, 0 to 1.2:
 *             always; speed (1 is SPEED.full); plane (the same, but only once the board glides on top of the water); wind (1 is SCALE.wind); blow (the wind that he feels, his own way in it, 1 is SCALE.blow); slack (the bar let out while the kite flies: then its back edge flutters);
 *             slow (a board that still pushes through the water, or floats); drag (a body pulled through it); gust (the wind just changes); power (the bar, 1 pulled in); load (the kite's real pull); edge (the rail dug in deeper than BOARD.rest);
 *             surf, shore (how near the breaking reef or a beach is, seaside() below); turn (the board turns or slides); cross (how fast the kite crosses the wind); lift (a kite that is pulled out of the water)
 *   over    only what is above this counts
 *   low, high  the lowest and the highest notes let through (Hz): [at no drive, at full drive]
 *   breath  slow waves in its loudness: depth 0 to 1, rate in waves a second [at no drive, at full drive]
 *   air     in a jump it is so much louder or softer; 0 is silent.   wet: the same on the water.   moving: needs him to be under way.   peak: above 1 the upper filter sings a little
 *   where   around: to the side the wind comes from, as the camera turns; board: in the middle and close; kite: to the side of the kite, darker, so further away
 *   bus     the group in audio/desk.js whose slider turns it
 *   ease    how slowly it follows (s)
 * With its recording a layer has the values of REAL in recordings.js instead; what brings it up stays as here.
 */
export const LAYERS={
  wind_rumble:{bus:'wind', noise:'deep',  volume:.42,drive:{always:.05,blow:.80,gust:.15,cross:.05},low:[40,60],   high:[190,480],  breath:{depth:.35,rate:[.13,.31]},air:1.3,where:'lee',ease:.40},
  wind_rush:  {bus:'wind', noise:'rush',  volume:.62,drive:{always:.03,blow:.76,cross:.10,gust:.08},low:[200,330],high:[850,4600],breath:{depth:.28,rate:[.17,.42]},air:1.35,where:'around',ease:.32},
  air_rush:   {bus:'wind', noise:'rush',  volume:.30,drive:{always:.62,speed:.30,cross:.15},         low:[420,560], high:[720,1150], breath:{depth:.30,rate:[.5,.9]},  air:1,wet:0,peak:1.5,where:'around',ease:.30},
  water_run:  {bus:'water',noise:'rush',  volume:1.15,drive:{plane:.86,edge:.10,turn:.10},           low:[360,640], high:[1300,6800],breath:{depth:.22,rate:[.9,1.9]}, air:0,moving:true,where:'board',ease:.22},
  spray:      {bus:'water',noise:'rush',  volume:1.35,drive:{edge:.50,turn:.62,speed:.10},over:.10,  low:[1100,1700],high:[3200,8200],breath:{depth:.35,rate:[1.6,3.4]},air:0,moving:true,where:'edge',ease:.12},
  water_drops:{bus:'water',noise:'stream',volume:.34,drive:{always:.04,speed:.50,edge:.34,turn:.30}, low:[420,600], high:[1500,5200],breath:{depth:.40,rate:[.7,2.3]}, air:0,where:'board',ease:.22},
  water_chop: {bus:'water',noise:'gurgle',volume:.46,drive:{always:.12,speed:.42,edge:.30,slow:.16,drag:.45},low:[110,150], high:[480,1500], breath:{depth:.70,rate:[.55,2.7]},air:0,where:'board',ease:.25},
  // a board that does not glide yet pushes the water aside, and one that lies still has small waves slapping under it
  slosh:      {bus:'water',noise:'gurgle',volume:.20,drive:{slow:.75,drag:.55},                      low:[180,230], high:[900,2200], breath:{depth:.65,rate:[.35,.9]}, air:0,where:'board',ease:.40},
  // a kite under full pull only stirs, very softly. It flutters when the bar is let out, when it turns hard or hangs loose
  canopy:     {bus:'kite', noise:'deep',  volume:.37,drive:{slack:.34,load:.24,cross:.75,gust:.12,wind:.08,lift:.75},low:[90,130],high:[380,1300],breath:{depth:.80,rate:[5.5,9.5]},air:1.2,where:'kite',ease:.22},
  // the sea itself, wherever he is: the ocean breaking on the reef, a deep roll in the pace of the swell, and the small waves that run up the beach. Only until the recordings are in: then around() places them where they really are
  reef:       {bus:'env',  noise:'deep',  volume:.95,drive:{surf:1},                                 low:[45,55],   high:[260,1150],  breath:{depth:.45,rate:[.09,.10]},air:1,where:'around',ease:.9,placed:'reef'},
  reef_wash:  {bus:'env',  noise:'rush',  volume:.55,drive:{surf:1},over:.30,                         low:[240,300], high:[900,3000],  breath:{depth:.60,rate:[.09,.10]},air:1,where:'around',ease:.9,placed:'reef'},
  beach:      {bus:'env',  noise:'rush',  volume:.30,drive:{shore:1},                                low:[420,520], high:[1500,3400], breath:{depth:.85,rate:[.20,.27]},air:.6,where:'around',ease:.8,placed:'shore'},
};
/**
 * HOW IT ANSWERS to what he does. These are the values to turn first.
 *   SPEED.from, .full   m/s: below the first there is no riding sound, at the second it is full (13.3 is 48 km/h). bend: above 1 the slow end is quieter and the difference larger
 *   JUMP.from           metres above the water from which he counts as in the air. Smaller: every hop is heard. out, back: how fast the water goes and comes back (s)
 *   LAND.volume         the splash of a landing. small, high: how much of it a soft and a hard landing get. ease: how long it takes to rise (s); under .02 it knocks
 *   BOARD.effect        how much the board's angle changes the spray: 0 not at all, 1 as set, 2 twice
 *   BOARD.rest          the edge while he simply rides along; only what goes beyond it, or below it to a flat board, changes the spray
 *   BOARD.whoosh        the short whoosh when the angle changes: from (how large a change, 0 to 1), volume, up, down and the pause before the next (s)
 */
export const SPEED={from:.6,full:13.3,bend:1.25};
export const JUMP={from:.10,out:.05,back:.13,volume:.8};
export const LAND={volume:1.0,small:.45,high:1,ease:.03};
export const BOARD={effect:1,rest:.55,whoosh:{from:.20,volume:.75,up:.11,down:.45,pause:.8}};
/** what counts as 1 for the rest: wind in m/s (24 kn), the kite's way across the wind in radians a second, its pull, and how fast the board turns (radians a second) */
/** blow: how strong the wind is that he feels at full ride, his own speed in it (m/s) */
export const SCALE={wind:12.3,blow:18,cross:1.0,load:1.25,turn:1.7};
/** over everything. wind, kite and edge: how far to the side they go, 1 is all the way. lee: the rumble of the wind is louder in the ear that is turned away from it, as measured on cyclists; fade: in and out at a pause (s) */
export const MIX={volume:1.0,wind:.30,lee:.28,edge:.38,kite:.55,fade:.45};
/** the recorded splashes. volume: all of them; slap: the small ones of the board on the chop: how loud, how many a second at full speed where the waves are not known, and where they are: from how quickly the water must rise under it (m/s), how much more is a hard one, and the shortest pause between two (s); sweep: the whoosh of a kite that crosses fast, from this many radians a second */
export const HIT={volume:.88,slap:{volume:.20,often:.5,from:.75,hard:1.6,pause:1.3},sweep:{volume:.20,from:1.15,pause:1.1}};
/** how loud a tern is close by */
export const TERN=.85;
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
  let A=null,out,bed,bus={},duck,sea,thin,motor=null,mine={rpm:1250,runs:false},Q=QUALITY.balanced,mixed={...START},spots=[],others=new Map(),bufs={},asked=new Set(),lost=[],tick=0,rough=null,roughAt=0,softAt=0,mean=null,callAt=0,diving=0,under_=null,props=null,vol=.8,B={},M={},last=-1,was={},stir=0,rest=0,back=0,calm=null,cross=0,quiet=0,clock=0,hits=null,before={},chop=.5,swept=0;
  /** the player's own volume, 0 to 1; .8 is as the desk is set. An ear hears steps evenly when they are not even */
  const loud=()=>MIX.volume*(vol/.8)**1.6;
  /** v follows softly: nothing is ever set at once */
  const to=(p,v,s=.12)=>p.setTargetAtTime(v,A.currentTime,s);
  // ---- a layer: noise, two filters, its breath (two slow waves that never fall together), its loudness, its side
  const layer=(q,into)=>{const s=A.createBufferSource(),lo=A.createBiquadFilter(),hi=A.createBiquadFilter(),b=A.createGain(),g=A.createGain(),p=q.where&&q.where!=='board'&&A.createStereoPanner?A.createStereoPanner():null;s.buffer=B[q.noise];s.loop=true;lo.type='highpass';hi.type='lowpass';lo.Q.value=hi.Q.value=.4;if(q.peak)hi.Q.value=20*Math.log10(q.peak);lo.frequency.value=q.low[0];hi.frequency.value=q.high[0];g.gain.value=0;
    b.gain.value=1-q.breath.depth*.5;const depths=[],waves=[[1,.32],[1.618,.18]].map(([k,d])=>{const o=A.createOscillator(),w=A.createGain();depths.push(w.gain);o.frequency.value=q.breath.rate[0]*k;w.gain.value=q.breath.depth*d;o.connect(w).connect(b.gain);o.start(0);return[o.frequency,k]});
    const f=A.createGain();s.connect(f).connect(lo).connect(hi).connect(b).connect(g);if(p)g.connect(p).connect(into);else g.connect(into);s.start(0,Math.random()*SECS);const m={q,g:g.gain,lo:lo.frequency,hi:hi.frequency,waves,pan:p?.pan,
      /** the recording from any moment of itself. Every half minute or so it slips over to another, so that nobody hears it come round */
      take(buffer,r,secs){const t=A.currentTime,n=A.createBufferSource(),k=A.createGain(),L=LOOPS[r.loop];n.buffer=buffer;n.loop=true;n.loopStart=PAD;n.loopEnd=PAD+L;n.playbackRate.value=m.pace||r.rate[0];fade(k.gain,true,t,secs);n.connect(k).connect(lo);n.start(t,PAD+Math.random()*L);m.now={s:n,k};m.rate=n.playbackRate;m.until=t+secs+.2+L*(.55+.75*Math.random());return k},
      /** the recording takes over from the made noise, over two seconds */
      real(buffer,r){const t=A.currentTime;m.take(buffer,r,2);f.gain.setValueAtTime(1,t);f.gain.linearRampToValueAtTime(0,t+2);s.stop(t+2.1);m.again=()=>{const old=m.now,T=A.currentTime;m.take(buffer,r,2.4);fade(old.k.gain,false,T,2.4);old.s.stop(T+2.5)};m.q={...q,...r,breath:{...q.breath,depth:r.breath}};to(b.gain,1-r.breath*.5,.5);to(depths[0],r.breath*.32,.5);to(depths[1],r.breath*.18,.5)}};return m};
  const start=()=>{if(A){A.resume?.();return}A=open();if(!A)return;
    out=A.createGain();out.gain.value=loud();const soft=A.createDynamicsCompressor();soft.threshold.value=-9;soft.knee.value=8;soft.ratio.value=8;soft.attack.value=.01;soft.release.value=.25;bed=A.createGain();bed.gain.value=0;
    // groups, then the pause, then the water over his ears (sea: open until his head goes under), then the player's volume, and last what keeps it from ever being too loud
    sea=A.createBiquadFilter();sea.type='lowpass';sea.frequency.value=20000;sea.Q.value=.3;bed.connect(sea).connect(out);thin=A.createBiquadFilter();thin.type='highpass';thin.frequency.value=18;thin.Q.value=.5;out.connect(thin).connect(soft).connect(A.destination);
    duck=A.createGain();duck.connect(bed);for(const k of ALL){bus[k]=A.createGain();bus[k].connect(k==='ui'||k==='under'?out:k==='env'||k==='life'?duck:bed)}api.mix(mixed);
    for(const[k,[l,r]]of Object.entries(waters())){const b=B[k]=A.createBuffer(2,l.length,RATE);b.getChannelData(0).set(l);b.getChannelData(1).set(r)}
    for(const n in LAYERS)M[n]=layer(LAYERS[n],bus[LAYERS[n].bus]);
    if(load)api.ready=Promise.resolve(fetchThem()).catch(()=>0);
    const wake=()=>{if(A&&A.state!=='running'&&!globalThis.document?.hidden)A.resume?.()};
    // after a call, a lock or another app an iPhone may say that it plays and be silent: asleep and awake again wakes it for sure
    globalThis.document?.addEventListener?.('visibilitychange',()=>{if(document.hidden)A.suspend?.();else Promise.resolve(A.suspend?.()).catch(()=>{}).then(()=>A.resume?.()).catch(()=>{})});globalThis.document?.addEventListener?.('pointerdown',wake,{passive:true})};
  /** reads recordings; without a list those of the start */
  const fetchThem=list=>load(A,(f,b)=>{bufs[f]=b;if(f==='hits')hits=b;else{if(f==='water')M.water_drops.q={...M.water_drops.q,volume:0};for(const n in REAL)if(REAL[n].loop===f)M[n].real(b,REAL[n])}},{...(list?{list}:{}),rate:Q.rate,lost:(f,e)=>{lost.push(f);console.warn('sound',f,e?.message||e)}});
  /** a recording that is not there yet is asked for, once */
  const need=f=>{if(bufs[f])return bufs[f];if(load&&api.ready&&!asked.has(f)){asked.add(f);if(['palms','night','under','terns'].includes(f))api.ready.then(()=>fetchThem([f])).catch(()=>0)}return null};
  // ---- single swells. at: seconds from now; side: -1 left to 1 right. Every one rises over at least .03 s and falls slowly, so that none has a hard edge
  const place=(node,side,to_='water')=>{const into=typeof to_==='string'?bus[to_]:to_;if(side&&A.createStereoPanner){const p=A.createStereoPanner();p.pan.value=clamp(side,-1,1);node.connect(p).connect(into)}else node.connect(into)};
  const swell=(g,t,v,up,down)=>{up=max(.03,up);g.setValueAtTime(0,t);g.linearRampToValueAtTime(v,t+up);g.setTargetAtTime(0,t+up,down/3.5)};
  /** a piece of one of the noises that comes and goes while its filter moves from f0 to f1 */
  const wash=(k,f0,f1,v,up,down,{at=0,side=0,type='lowpass',q=.4,rate=1,bus:b_='water'}={})=>{const t=A.currentTime+at,s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain();s.buffer=B[k];s.loop=true;s.playbackRate.value=rate;e.type=type;e.Q.value=q;e.frequency.setValueAtTime(f0,t);e.frequency.exponentialRampToValueAtTime(f1,t+up+down*.8);swell(g.gain,t,v,up,down);s.connect(e).connect(g);place(g,side,b_);s.start(t,Math.random()*SECS);s.stop(t+up+down*2.2)};
  /** a soft blow: a low note that falls */
  const thud=(f0,f1,v,secs,{at=0,side=0}={})=>{const t=A.currentTime+at,o=A.createOscillator(),g=A.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+secs*.7);swell(g.gain,t,v,.03,secs);o.connect(g);place(g,side);o.start(t);o.stop(t+secs*2.2)};

  /** one of the recorded splashes whose name begins so, never the same twice running. false while there are none: then the made one is played */
  const hit=(kind,v,{at=0,side=0,rate=1,low=0,bus:b_='water',many=.16,ease=0,from:list=HITS,file=hits}={})=>{if(!file)return false;const all=Object.keys(list).filter(k=>k.replace(/\d+$/,'')===kind&&k!==before[kind]),k=before[kind]=all[Math.floor(Math.random()*all.length)],[from,secs]=list[k],t=A.currentTime+at,s=A.createBufferSource(),g=A.createGain(),q=rate*(1-many/2+many*Math.random());
    s.buffer=file;s.playbackRate.value=q;if(ease){g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*HIT.volume,t+ease)}else g.gain.value=v*HIT.volume;if(low){const e=A.createBiquadFilter();e.type='lowpass';e.frequency.value=low;e.Q.value=.4;s.connect(e).connect(g)}else s.connect(g);place(g,side,b_);s.start(t,from-.02,secs+.06);return true};

  const x_=b=>pow(clamp(b/SCALE.blow,0,1.2),1.5);

  const api={start,get context(){return A},get volume(){return vol},set(v){vol=clamp(v);if(A){A.resume?.();to(out.gain,loud(),.08)}},
    /**
     * delta      seconds since the last picture
     * speed      of the rider, m/s
     * power      0 to 1: how far the bar is pulled in
     * kiteAngle  where the kite stands, radians: 0 overhead, 1.57 at the water on the right, -1.57 on the left. How fast it changes is how fast the kite crosses
     * more       wind (m/s); height: metres above the water, 0 on it; edge 0 to 1: how far the rail is dug in; turn: how fast the board turns, radians a second; slide 0 to 1;
     *            load: the kite's pull, 1 is well powered; side -1 or 1: the foot in front; down (the kite is in the water), paused, jet: yes or no; lift 0 to 1: how far its relaunch is;
     *            windSide, kiteSide, edgeSide -1 to 1: where the wind comes from, the kite and the edge that digs in, seen from the camera; blow: the wind he feels, with his own way in it (m/s)
     *            close 0 to 1: how near the listener is to him; dry: he stands on land; drag 0 to 1: his body is pulled through the water; rough: how high the small waves stand under the board just now (m)
     */
    updateAudio(delta,speed=0,power=.6,kiteAngle=0,{wind=0,height=0,edge=BOARD.rest,turn=0,slide=0,load=0,side=0,down=false,paused=false,jet=false,lift=0,windSide=0,kiteSide=0,surf=0,shore=0,blow=Math.hypot(speed,wind),close=1,dry=false,drag=0,edgeSide=0,rough:bump}={}){if(!A)return;const dt=clamp(delta,0,.1);clock+=dt||.001;
      const air=height>JUMP.from,pace=pow(clamp((speed-SPEED.from)/(SPEED.full-SPEED.from),0,1.25),SPEED.bend),v=was.angle===undefined||down||jet||dt<.001?0:min(3,abs(kiteAngle-was.angle)/dt);cross+=(v-cross)*(1-exp(-dt*7));was.angle=kiteAngle;stir=max(0,stir-dt*1.3);rest-=dt;
      // the board: how deep the rail is, how fast it turns, and how far its angle is from what it was a moment ago
      const round=max(clamp(abs(turn)/SCALE.turn),clamp(slide)),deep=edge-BOARD.rest;if(calm===null||air||paused)calm=edge;const swing=max(abs(edge-calm),round*.6);calm+=(edge-calm)*(1-exp(-dt*3));
      if(!paused&&!was.paused){if(air&&!was.air)api.lift(speed);if(!jet&&side&&was.side&&side!==was.side&&!air)api.feet(side,speed);
        const w=BOARD.whoosh;if(!air&&speed>2.5&&swing>w.from&&rest<0){rest=w.pause;const k=w.volume*BOARD.effect*clamp(swing*1.3,.35,1)*clamp(.35+pace)*close;if(hit('slap',k*.5,{side:side*.2,rate:.85}))wash('rush',650,2400,k*.3,w.up,w.down,{type:'bandpass',q:.45,side:side*.2});else wash('rush',650,2900,k,w.up,w.down,{type:'bandpass',q:.45,side:side*.2});wash('stream',3000,1300,k*.45,w.up*1.4,w.down*1.4,{at:.06})}
        // on the chop the board slaps, the more and the harder the faster he goes; a kite that sweeps across whooshes, low, for it is large
        // where the small waves are known he hears the very ones that the board runs into: water that rises under it quickly slaps, harder when it is quicker. Else it is left to chance
        if(hits&&!air&&!jet&&!down&&!dry&&speed>2.5){if(Number.isFinite(bump)){const up=rough===null||dt<.001?0:(bump-rough)/dt;if(up>HIT.slap.from&&clock>roughAt){roughAt=clock+HIT.slap.pause*(.6+1.8*Math.random());const k=clamp((up-HIT.slap.from)/HIT.slap.hard);hit('slap',HIT.slap.volume*(.25+.95*k)*clamp(.35+pace)*close,{side:edgeSide*.25+(Math.random()-.5)*.3,rate:1.06-.3*k,low:900+900*k})}}
          else{chop-=dt*HIT.slap.often*pace*(.5+wind/SCALE.wind*.5);if(chop<0){chop=.3-Math.log(1-Math.random()*.95)*.7;hit('slap',HIT.slap.volume*(.3+.7*Math.random())*clamp(.3+pace)*close,{side:(Math.random()-.5)*.5,rate:.75+.35*Math.random(),low:1500})}}}
        if(hits&&!jet&&cross>HIT.sweep.from&&clock>swept){swept=clock+HIT.sweep.pause;hit('swish',HIT.sweep.volume*clamp(cross/2,.4,1.2)*close,{side:kiteSide*MIX.kite,rate:.42,low:1500,bus:'kite'})}}
      rough=Number.isFinite(bump)&&!air?bump:null;mean=mean===null?wind:mean+(wind-mean)*(1-exp(-dt*.35));
      const turned=air!==was.air||paused!==was.paused;was.air=air;was.paused=paused;was.side=side||was.side;if(!turned&&clock-last<.05)return;last=clock;   // slow things need no more than twenty steps a second
      if(turned&&!air)back=clock+.6;to(bed.gain,paused?0:1,MIX.fade/3);to(duck.gain,1-.42*clamp(x_(blow))*close,.6);
      const x={always:1,surf:clamp(surf),shore:clamp(shore),speed:pace*(jet?.7:1),plane:pace*(jet?.7:1)*clamp((speed-1.6)/3.4),wind:clamp(wind/SCALE.wind,0,1.4),blow:pow(clamp(blow/SCALE.blow,0,1.35),1.35),gust:paused?0:clamp(abs(wind-mean)/3.5),slow:dry||jet&&speed>6?0:clamp(1-(speed-1)/4.5)*(.45+.55*clamp(speed/1.5)),drag:clamp(drag),slack:jet||down?0:clamp((1-power)*1.25-.25)*clamp(wind/SCALE.wind,0,1.2),power:jet||down?0:clamp(power),load:jet||down?0:clamp(load/SCALE.load),edge:clamp(BOARD.effect*(deep>0?deep/(1-BOARD.rest):0),0,1.5),turn:clamp(max(round,stir)*BOARD.effect,0,1.5),cross:clamp(cross/SCALE.cross),lift:down?clamp(lift*1.2):0},
        go=clamp(speed/2.5),flat=1-.35*clamp(-deep/BOARD.rest)*min(1,BOARD.effect);   // a flat board runs quieter
      for(const n in LAYERS){const m=M[n],q=m.q,o=q.over||0,wet=q.where==='board'||q.where==='edge';let d=0;for(const k in q.drive)d+=q.drive[k]*x[k];d=clamp((d-o)/(1-o),0,1.3)*(q.moving?go:1);const s=min(1,d),e=wet&&air?JUMP.out:wet&&clock<back?JUMP.back:q.ease;
        const here=q.placed&&spots.length?0:(wet&&dry?0:1)*(q.bus==='env'?1:q.bus==='wind'?mix(.35,1,close):close);
        to(m.g,q.volume*d*here*(air?q.air:(q.wet??1)*(wet?flat:1)),e);if(!(wet&&air)){to(m.lo,mix(q.low[0],q.low[1],s),e);to(m.hi,mix(q.high[0],q.high[1],s),e)}for(const[f,k]of m.waves)to(f,mix(q.breath.rate[0],q.breath.rate[1],s)*k,e*2);if(m.rate){if(A.currentTime>m.until)m.again();to(m.rate,m.pace=mix(q.rate[0],q.rate[1],s),max(e,.3))}if(m.pan)to(m.pan,clamp(q.where==='kite'?kiteSide*MIX.kite:q.where==='edge'?edgeSide*MIX.edge:q.where==='lee'?-windSide*MIX.lee:windSide*MIX.wind,-1,1),.35)}},
    /** the board leaves the water: a rush that opens upwards, and drops that fall behind */
    lift(speed=6){if(!A)return;const k=JUMP.volume*clamp(speed/10,.35,1);if(hit('out',.75*k)){hit('slap',.22*k,{at:.02,low:2600});return}wash('rush',420,1900,.50*k,.14,.50);wash('stream',2500,1300,.38*k,.12,1.0,{at:.12,rate:1.1})},
    /** back on the water. sink: how hard, m/s; height of the jump in metres */
    land(sink=2,height=1){if(!A)return;const k=mix(LAND.small,LAND.high,clamp((sink-1)*.1+height*.05)),v=LAND.volume*k;stir=max(stir,.5+.5*k);
      // a board that meets the water at speed: water pressed aside under it, then a fan of spray that hisses off behind him. No knock and no boom: those are of things that are dropped. Only a hard landing has some weight under it
      if(hit('land',(.50+.40*k)*v,{rate:1.02-.16*k,low:2200+3600*k,ease:LAND.ease})){hit('out',.42*v,{at:.05,rate:.86,ease:.06});wash('rush',900,3000,.20*v,.07,.55+.5*k,{at:.02,type:'bandpass',q:.4});if(k>.72){hit('fall',.34*v,{at:.03,rate:.9,ease:.05});thud(120,62,.13*v,.22,{at:.01})}return}
      wash('rush',1600,340,.62*v,.05,.60+.3*k);wash('gurgle',1300,480,.50*v,.06,.9,{at:.05});wash('stream',2800,1200,.34*v,.08,1.2,{at:.08})},
    /** he, or something, falls into the water. k about 0.5 to 8 */
    splash(k=1){if(!A)return;const q=clamp(.25+k*.10,.3,1.1)*CRASH;stir=max(stir,.7);
      // a light one is the board or a leg, a heavy one the whole rider: the board slaps first, then he goes in
      if(k<2?hit('land',.85*q,{rate:1.05}):hit('fall',1.1*q,{at:k>3.5?.05:0,rate:1.06-.14*clamp((k-2)/5)})){if(k>3.5)hit('land',.55*q,{rate:.92});thud(78,36,.45*q*clamp(k/3,.4,1),.38);return}thud(88,38,.52*q,.42);wash('rush',2000,250,.72*q,.04,1.1);wash('gurgle',700,380,.62*q,.10,1.7,{at:.10,rate:.8});wash('stream',2800,1000,.36*q,.08,1.6,{at:.12})},
    /** the other foot leads: the water along the board swells and falls back */
    feet(side=1,speed=6){if(!A)return;const k=clamp(speed/8,.4,1);stir=max(stir,.7*k);if(hit('slap',.34*k,{side:-side*.35,rate:.8,low:3200}))return;wash('rush',480,1300,.16*k,.18,.5,{side:-side*.35,type:'bandpass',q:.5})},
    /** gas 0 to 1, speed in m/s; in the air the jet has nothing to push and the motor races. away: how far off it is (m), as with the one that pulls him; side: where, seen from the camera (radians) */
    engine(gas,runs,speed=0,air=false,{away=2,a=0}={}){if(!A)return;const now=A.currentTime;if(runs&&now-quiet<.04||!runs&&!mine.runs)return;const dt=clamp(now-quiet,0,.2);quiet=now;mine.runs=runs;if(!runs){motor?.off();return}
      motor??=createMotor(A,B,{into:bus.motor,ears:!!Q.ears&&mixed.space>1});mine.rpm=revs(mine.rpm,{gas,speed,air},dt);const c=carry(away,13);motor.set({rpm:mine.rpm,gas,speed,air,v:(.10+.11*gas)*c.v,hi:c.hi,a})},
    /** the drone's four propellers: a soft hum of tones that lie close together, with a little air in it. work 0 to 1: how hard they turn */
    props(work,runs,fast=0){if(!A)return;const now=A.currentTime;if(!props){if(!runs)return;const g=A.createGain(),c=A.createBiquadFilter();c.type='lowpass';c.Q.value=.3;c.frequency.value=500;g.gain.value=0;const l=[1,1.013,.984,1.507].map((k,i)=>{const o=A.createOscillator(),v=A.createGain();o.type='triangle';o.frequency.value=150*k;v.gain.value=i===3?.22:.4;o.connect(v).connect(c);o.start();return[o.frequency,k]});c.connect(g).connect(bus.motor);props={g:g.gain,l,e:c.frequency,n:layer({noise:'rush',low:[260,260],high:[1500,1500],breath:{depth:.12,rate:[.7,.7]}},bus.motor),t:-1}}
      if(runs&&now-props.t<.04||!runs&&!props.runs)return;props.t=now;props.runs=runs;const v=runs?1:0;to(props.g,v*(.010+.026*work),.12);for(const[f,k]of props.l)to(f,(105+150*work)*k,.10);to(props.e,330+700*work,.12);to(props.n.g,v*(.02+.07*work+.05*Math.min(1,fast/25)),.14);to(props.n.hi,900+1500*work,.14)},
    /** two soft notes: something was found */
    chime(){if(!A)return;[659,988].forEach((f,i)=>{const o=A.createOscillator(),g=A.createGain(),t=A.currentTime+i*.13;o.frequency.value=f;swell(g.gain,t,.07,.05,.7);o.connect(g).connect(bus.ui);o.start(t);o.stop(t+1.4)})},
    /** the kite's cloth: 'hit' it comes down on the water, 'flap' it shakes loose, 'up' it comes off the water, 'board' his board is torn off */
    gear(kind,{side=0,k=1}={}){if(!A)return;const s=side*MIX.kite;if(kind==='hit'){if(!hit('fall',.42*k,{side:s,rate:.8,low:1900,bus:'kite'}))wash('rush',900,200,.35*k,.04,.8,{side:s,bus:'kite'});hit('flap',.5*k,{at:.07,side:s,low:1500,bus:'kite'})}else if(kind==='board')hit('slap',.4*k,{rate:.9});else{const n=kind==='up'?3:5;for(let i=0;i<n;i++)hit('flap',(.34+.2*Math.random())*k,{at:i*.13+Math.random()*.08,side:s,low:1900,bus:'kite'})}},
    /** he meets a swell or a white wave, or drops behind one. k 0 to 1: how hard */
    wave(k=.3){if(!A)return;stir=max(stir,.15+.7*k);if(k<.3){if(clock<softAt)return;softAt=clock+1.6+1.8*Math.random()}if(hit('land',(.05+.62*k),{rate:1.16-.2*k,low:1500+2600*k}))return;wash('rush',1400,420,.14+.3*k,.05,.5);wash('gurgle',900,420,.2*k,.06,.6)},
    /** his feet: on sand, or through the water. depth in m */
    step(depth=0){if(!A)return;if(depth>.04)hit('wade',.26+.3*clamp(depth/.5),{rate:1.05-.3*clamp(depth/.6)});else hit('step',.20,{rate:.9,low:2600})},
    /** his head goes under, or the camera does, and comes up again */
    under(on){if(!A||on===!!diving)return;diving=on?1:0;const t=mixed.dive;if(!t)return;to(sea.frequency,on?430:20000,on?.05:.16);for(const k of['wind','life'])to(bus[k].gain,gains(mixed)[k]*(on?.12:1),.1);if(on){need('under');hit('bubble',.55,{at:.05,rate:.9,bus:'under'})}else hit('out',.5)},
    get diving(){return!!diving},
    /** the groups, the mix and how much there is at once. quality: a key of QUALITY */
    mix(m,quality){mixed={...m};const was=Q;if(quality&&QUALITY[quality])Q=QUALITY[quality];if(!A)return;const g=gains(m);for(const k of ALL)to(bus[k].gain,g[k],.08);to(thin.frequency,m.small?170:18,.1);const ears=!!Q.ears&&m.space>1;if(was!==Q||ears!==api.ears){api.ears=ears;for(const s of spots)s.off();spots=[];under_?.off();under_=null;for(const o of others.values())o.motor.end();others.clear();motor?.end();motor=null}},
    /**
     * Everything that stands or drives round the listener. at: {X, Y, Z, yaw} of the ears; places: what places.js found there; windTo (heading), ms; swell (m); night 0 to 1; close; motors: [{id, X, Z, kind, speed}]; birds: [{kind, X, Z, away}]
     */
    around(dt,{at,places,windTo=0,ms=0,swell=1.2,night=0,close=1,motors=[],birds=[],paused=false}){if(!A||!places)return;tick+=dt;if(tick<1/Q.steps)return;const d=tick;tick=0;const bear=p=>heading(at.X,at.Z,p.X,p.Z)-at.yaw,off=p=>Math.hypot(p.X-at.X,p.Z-at.Z,at.Y||0),down=p=>Math.cos(heading(p.X,p.Z,at.X,at.Z)-windTo)*clamp(ms/9);
      const want=[];if(!paused){
        places.reef.slice(0,Q.reefs).forEach((p,i)=>{const c=carry(off(p),150,down(p));want.push(['reef'+i,'reef','env',c.v*p.k*clamp(.2+swell/1.9,.2,1.25)*(i?.62:1)*1.05,c.hi,bear(p),[.86,.97][i]])});
        if(places.shore){const p=places.shore,c=carry(off(p),13,down(p));want.push(['shore','shore','env',c.v*clamp(.30+ms/22+swell*.12)*.62,c.hi,bear(p),1])}
        places.palms.slice(0,Q.palms).forEach((p,i)=>{const c=carry(off(p),9);want.push(['palm'+i,'palms','env',c.v*p.n*pow(clamp((ms-1.2)/11),1.25)*.85,c.hi,bear(p),[.96,1.07,.88][i]])});
        for(const p of places.boats){const c=carry(off(p),5);want.push(['boat','lap','env',c.v*.34,c.hi*.7,bear(p),.8])}
        if(night>.3&&Q.night&&places.palms.length){const p=places.palms[0],c=carry(off(p),20);want.push(['night','night','life',c.v*.11*night,c.hi*.6,bear(p),.94])}}
      for(const[id,loop,group,v,hi,a,rate]of want){let s=spots.find(s=>s.id===id);if(!s){if(v<.004)continue;const b=need(loop);if(!b)continue;s=createSpot(A,{buffer:b,loop,into:bus[group],ears:api.ears});s.id=id;spots.push(s)}s.aim(v,hi,a,rate,d);s.seen=true}
      for(const s of spots){if(!s.seen)s.aim(0,800,0,1,d);s.seen=false}
      if(diving&&mixed.dive){const b=need('under');if(b){under_??=createSpot(A,{buffer:b,loop:'under',into:bus.under});under_.aim(.75,15000,0,1,d)}}else under_?.aim(0,800,0,1,d);
      // motors of others: the nearest few, higher as they come and lower as they go
      const near=paused?[]:motors.map(m=>({...m,away:off(m)})).filter(m=>m.away<420).sort((p,q)=>p.away-q.away).slice(0,Q.others);for(const[id,o]of others)if(!near.some(m=>m.id===id)){o.motor.end();others.delete(id)}
      for(const m of near){let o=others.get(m.id);if(!o)others.set(m.id,o={motor:createMotor(A,B,{into:bus.motor,ears:api.ears}),rpm:1250,away:m.away,come:0});o.come+=((o.away-m.away)/d-o.come)*.35;o.away=m.away;const gas=clamp((m.speed||0)/18);o.rpm=revs(o.rpm,{gas,speed:m.speed||0},d);const c=carry(m.away,13,down(m));o.motor.set({rpm:o.rpm,gas,speed:m.speed||0,v:.26*c.v,hi:c.hi,a:bear(m),pitch:doppler(o.come)})}
      // a crow now and then, where one really sits. By day; they are seldom heard over a strong wind
      if(!paused&&(callAt-=d)<0){callAt=7+22*Math.random();const l=night>.4?[]:birds.filter(b=>b.kind==='crow'&&off(b)<130);if(l.length&&hits){const b=l[Math.floor(Math.random()*l.length)],c=carry(off(b),16,down(b)),n=1+Math.floor(Math.random()*3),rate=.94+.14*Math.random();let t=0;for(let i=0;i<n;i++){hit('craw',.62*c.v,{at:t,side:Math.sin(bear(b))*.8,rate,low:c.hi,bus:'life',many:.04});t+=.55+.35*Math.random()}}}
      // the terns: each call comes from a bird that is really there, so the sandbank is louder the nearer he rides, and loudest when they all go up
      if(!paused)for(const{b,d:m,kind}of chorus(birds,off,d,night)){const file=need('terns');if(!file)break;const c=carry(m,16,down(b));hit(kind,TERN*c.v,{at:Math.random()*d,side:Math.sin(bear(b))*.8,rate:.97+.06*(b.tone??.5),low:c.hi,bus:'life',many:.03,from:TERNS,file})}},
    /** lets the player hear what a slider turns, also while the game waits */
    taste(k){if(!A)return;if(k==='ui')return api.chime();const one={water:['land',.8],kite:['flap',.9],life:['craw',.5]}[k],loop={env:'reef',wind:'wind'}[k];if(one){const g=A.createGain();g.gain.value=gains(mixed)[k];g.connect(out);hit(one[0],one[1],{bus:g,...(k==='kite'?{low:2200}:{})})}
      else if(loop&&bufs[loop]){const s=A.createBufferSource(),g=A.createGain(),t=A.currentTime;s.buffer=bufs[loop];swell(g.gain,t,.9*gains(mixed)[k],.25,1.1);s.connect(g).connect(out);s.start(t,1+Math.random()*6);s.stop(t+2.6)}
      else if(k==='motor'){const g=A.createGain(),m=createMotor(A,B,{into:g});g.gain.value=gains(mixed).motor;g.connect(out);m.set({rpm:5200,gas:.6,speed:10,v:.25});setTimeout(()=>m.end(),900)}},
    /** for whoever tests it (audio/meter.js) */
    look(){const room=b=>b.length*b.numberOfChannels*4/1048576;return{state:A?.state,rate:A?.sampleRate,late:(A?.baseLatency||0)+(A?.outputLatency||0),files:Object.keys(bufs),MB:Object.values(bufs).reduce((a,b)=>a+room(b),0)+(A?4*2*RATE*SECS*4/1048576:0),lost:[...lost],layers:Object.entries(M).map(([n,m])=>[n,m.g.value]),places:spots.filter(s=>s.on).map(s=>s.id),motors:others.size+(mine.runs?1:0),voices:Object.keys(M).length+spots.filter(s=>s.on).length+(under_?.on?1:0)+(others.size+(mine.runs?1:0))*4,quality:Object.keys(QUALITY).find(k=>QUALITY[k]===Q),bus,out}},play:(kind,v=.7)=>hit(kind,v,{bus:out})};
  return api}
