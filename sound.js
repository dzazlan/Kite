// All the sound. While he rides, eight soft loops play all the time (LAYERS: wind, water, kite, lines), and only their loudness, pitch and brightness move, slowly. So nothing starts, stops or clicks.
// Jump, landing, crash and relaunch are the only single sounds (SINGLE). The files are in sounds/, made by tools/make_sounds.py from recorded water and made wind.
// Until they are loaded, or if they cannot be, and under the jet ski, the water made further down is heard instead.
// Water does not hiss, it is bubbles: each rings for a moment like a tiny bell, small ones high, large ones low, and its tone rises as it nears the surface.
// So the water under the board is thousands of bubbles over a soft, dark rush, and only the spray of a dug-in edge has some air in it.

// ---- to be tuned: how loud each part is
export const LEVEL={
  all:.9,
  // from here on: the water made here
  rush:.40,     // the soft rush under the board, grows with speed
  stream:.62,   // small bubbles along the rail
  gurgle:.30,   // large bubbles: lapping when he stands, rolling under the board when he rides
  spray:.42,    // the edge that is dug in, and slides
  chop:.17,     // the board patting over small waves
  wind:.30,     // wind in the ears
  lines:.010,   // the four lines, that sing softly under pull
};
/**
 * THE MIXING DESK. One line for each layer; all of them play all the time.
 *   volume  how loud it is at full drive
 *   drive   what brings it up. Each value times its input, all added, 0 to 1.2:
 *             always; speed (1 is 32 km/h); wind (1 is 24 kn); power (the bar, 1 pulled in); load (the kite's real pull); edge (the rail dug in); turn (a slide, a turn, a change of feet); cross (how fast the kite crosses the wind)
 *   over    only what is above this counts
 *   pitch   how fast the loop runs: at rest, and what speed, load and cross add. 1.06 is a half tone up
 *   tone    how bright it is: the highest notes let through (Hz), at no drive and at full drive
 *   air     in a jump it is so much louder or softer; 0 is silent
 *   moving  needs him to be under way
 *   where   around: moves a little to the side the wind comes from as the camera turns; board: in the middle and close; kite: on the side the kite is, softer in the highs, so further away
 *   ease    how slowly it follows (s)
 */
export const LAYERS={
  wind_rumble:   {volume:.31,drive:{always:.10,speed:.40,wind:.45,cross:.05},pitch:{rest:.90,speed:.12,cross:.05},tone:[200,440],air:1.25,where:'around',ease:.45},
  wind_rush:     {volume:.56,drive:{always:.06,speed:.50,wind:.38,cross:.10},pitch:{rest:.88,speed:.14,cross:.07},tone:[1300,9000],air:1.30,where:'around',ease:.40},
  water_run:     {volume:.60,drive:{speed:.85,power:.08,edge:.14},pitch:{rest:.86,speed:.15},tone:[1500,8000],air:0,moving:true,where:'board',ease:.28},
  water_chop:    {volume:.62,drive:{always:.14,speed:.42,edge:.45,power:.06},pitch:{rest:.80,speed:.24},tone:[700,3600],air:0,where:'board',ease:.30},
  white_water:   {volume:.52,drive:{turn:.85,edge:.30,speed:.10},pitch:{rest:.88,speed:.12},tone:[1000,5200],air:0,over:.10,moving:true,where:'board',ease:.22},
  canopy_flutter:{volume:.17,drive:{power:.20,load:.45,cross:.50,wind:.08},pitch:{rest:.84,load:.14,cross:.14},tone:[420,1300],air:1.2,where:'kite',ease:.30},
  canopy_rush:   {volume:.19,drive:{load:.18,cross:.90},pitch:{rest:.85,cross:.26},tone:[600,2400],air:1.2,where:'kite',ease:.26},
  line_tone:     {volume:.032,drive:{load:.95,power:.10},over:.55,pitch:{rest:.94,load:.08},tone:[900,2600],air:1.3,where:'kite',ease:.70},
};
/** over all layers. highs: everything above 4500 Hz is raised or, below 0, softened by so many dB; wind and kite: how far to the side they go, 1 is all the way; fade: in and out at a pause (s) */
export const MIX={volume:.95,highs:1.5,wind:.30,kite:.55,fade:.45};
/** the single sounds. loud: how loud; bright: highest notes let through (Hz); at: its loudest moment in the file (s) */
export const SINGLE={jump_takeoff_1:{loud:.42,bright:4200},jump_takeoff_2:{loud:.42,bright:4200},landing_1:{loud:.55,bright:4500},landing_2:{loud:.55,bright:4500},crash_board:{loud:.68,bright:5000},crash_kite:{loud:.58,bright:4200},kite_relaunch:{loud:.42,bright:4500,at:4.55}};
export const FILES=[...Object.keys(LAYERS),...Object.keys(SINGLE)];
const PAD=.25;   // the loops have so much more at both ends (s)
const RATE=24000,SECS=6,{sin,PI,exp,min,max,abs,pow}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v));

/** One round of each water, as plain numbers from -1 to 1; the end runs into the beginning without a click */
export function waters(rnd=Math.random,secs=SECS,rate=RATE){const n=Math.floor(rate*secs);
  const bubbles=(each,lo,hi)=>{const o=new Float32Array(n);for(let k=0;k<each*secs;k++){
    // many small ones and few large ones; the large ones are louder and ring longer
    const f=lo*pow(hi/lo,rnd()),a=pow(lo/f,.55)*(.25+.75*rnd()**2),d=.043*f+.0014*f**1.5,rise=d*.11*rnd(),at=Math.floor(rnd()*n),m=Math.floor(min(.4,5/d)*rate);
    for(let i=0;i<m;i++){const t=i/rate;o[(at+i)%n]+=a*min(1,t*900)*exp(-d*t)*sin(2*PI*f*t*(1+rise*t))}}return o};
  // noise that gets softer towards the high notes: 1 halfway (a rush), 2 strongly (a rumble)
  const noise=order=>{const x=Math.floor(rate*.5),q=new Float32Array(n+x);let a=0,b=0,c=0;for(let i=0;i<n+x;i++){const w=rnd()*2-1;if(order===2){a=a*.985+w*.06;q[i]=a}else{a=.997*a+w*.03;b=.96*b+w*.085;c=.62*c+w*.16;q[i]=a+b+c}}
    const o=q.slice(0,n);for(let i=0;i<x;i++){const t=i/x;o[i]=q[i]*Math.sqrt(t)+q[n+i]*Math.sqrt(1-t)}return o};
  const even=o=>{let m=0,s=0;for(const v of o)m+=v;m/=n;for(let i=0;i<n;i++){o[i]-=m;s+=o[i]**2}const k=.16/Math.sqrt(s/n);for(let i=0;i<n;i++)o[i]=clamp(o[i]*k,-1,1);return o};
  const two=f=>[even(f()),even(f())];   // left and right are different: the water is all round him
  return{stream:two(()=>bubbles(260,700,3800)),gurgle:two(()=>bubbles(34,170,640)),rush:two(()=>noise(1)),deep:two(()=>noise(2))}}

export function createSound(open=()=>{const C=globalThis.AudioContext||globalThis.webkitAudioContext;return C&&new C()},load=n=>fetch(new URL(`sounds/${n}.mp3`,import.meta.url)).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer()})){
  let A=null,out,bed,W,L,motor,on=true,B={},last=-1,was={up:0,cross:0},pat=0,quiet=0,P={},M=null,turn={},rise=null,stir=0;
  const to=(p,v,s=.12)=>p.setTargetAtTime(v,A.currentTime,s);
  const start=()=>{if(A){A.resume?.();return}A=open();if(!A)return;
    out=A.createGain();out.gain.value=on?LEVEL.all:0;const soft=A.createDynamicsCompressor();soft.threshold.value=-16;soft.ratio.value=4;soft.attack.value=.004;soft.release.value=.22;out.connect(soft).connect(A.destination);bed=A.createGain();bed.gain.value=0;bed.connect(out);
    for(const[k,[l,r]]of Object.entries(waters())){const b=B[k]=A.createBuffer(2,l.length,RATE);b.getChannelData(0).set(l);b.getChannelData(1).set(r)}
    /** a round that plays for ever, through a filter */
    const layer=(k,type,f,q,into=bed)=>{const s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain();s.buffer=B[k];s.loop=true;e.type=type;e.frequency.value=f;e.Q.value=q;g.gain.value=0;s.connect(e).connect(g).connect(into);s.start(0,Math.random()*SECS);return{f:e.frequency,g:g.gain,rate:s.playbackRate}};
    L={rush:layer('rush','lowpass',500,.3),stream:layer('stream','lowpass',2600,.3),gurgle:layer('gurgle','lowpass',1200,.3),spray:layer('rush','bandpass',1700,.5),wind:layer('deep','bandpass',300,.7),gust:layer('rush','bandpass',620,2.2)};
    // the lines under pull: a low note and its fifth, each with a second one a hair beside it, so that they breathe
    const h=A.createGain(),e=A.createBiquadFilter();h.gain.value=0;e.type='lowpass';e.frequency.value=700;e.connect(h).connect(bed);L.lines={g:h.gain,o:[196,196.7,294,294.9].map(f=>{const o=A.createOscillator();o.type='triangle';o.frequency.value=f;o.connect(e);o.start();return[o.frequency,f]})};
    // the jet ski's motor: two rough tones through a filter that opens with the gas, and its exhaust in the water
    const g=A.createGain(),c=A.createBiquadFilter(),l=[['sawtooth',1],['square',.5]].map(([t,k])=>{const o=A.createOscillator();o.type=t;o.frequency.value=40*k;o.connect(c);o.start();return[o.frequency,k]});c.type='lowpass';c.frequency.value=200;c.Q.value=1.2;g.gain.value=0;c.connect(g).connect(out);motor={g:g.gain,l,e:c.frequency,n:layer('rush','bandpass',240,.8,out)};
    // desk: all layers, through the last touch of the highs, then into the same way out as everything else
    api.ready=Promise.all(FILES.map(async n=>{P[n]=await A.decodeAudioData(await load(n))})).then(()=>{const e=A.createBiquadFilter(),g=A.createGain();e.type='highshelf';e.frequency.value=4500;e.gain.value=MIX.highs;g.gain.value=MIX.volume;g.connect(e).connect(bed);M={};for(const n in LAYERS)M[n]=round(n,LAYERS[n],g)}).catch(()=>{P={}});
    globalThis.document?.addEventListener?.('visibilitychange',()=>document.hidden?A.suspend?.():A.resume?.())};
  // ---- the files
  /** a layer: its file plays for ever, without a gap, through a filter and to its side */
  const round=(n,q,into)=>{const s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain(),p=q.where!=='board'&&A.createStereoPanner?A.createStereoPanner():null;s.buffer=P[n];s.loop=true;s.loopStart=PAD;s.loopEnd=P[n].duration-PAD;s.playbackRate.value=q.pitch.rest;e.type='lowpass';e.frequency.value=q.tone[0];e.Q.value=.3;g.gain.value=0;s.connect(e).connect(g);
    if(p)g.connect(p).connect(into);else g.connect(into);s.start(0,PAD+Math.random()*(P[n].duration-PAD*2));return{f:e.frequency,g:g.gain,rate:s.playbackRate,pan:p?.pan}};
  /** a single sound, one of name_1, name_2 ... in turn and never quite the same. It swells in within a moment, so that it has no hard edge. from: where in the file it starts (s) */
  const shot=(name,v=1,{side=0,from=0,rate=1}={})=>{const all=P[name]?[name]:Object.keys(P).filter(n=>n.startsWith(name+'_'));if(!M||!all.length)return null;const n=all[turn[name]=((turn[name]??Math.floor(Math.random()*all.length))+1)%all.length],s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain(),t=A.currentTime,k=rate*(.96+Math.random()*.08);
    s.buffer=P[n];s.playbackRate.value=k;e.type='lowpass';e.Q.value=.3;e.frequency.value=SINGLE[n].bright;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v*SINGLE[n].loud,t+(from?.35:.028));s.connect(e).connect(g);place(g,side);s.start(t,from);return{end(secs=.7){g.gain.setTargetAtTime(0,A.currentTime,secs/3);s.stop(A.currentTime+secs*2)}}};
  // ---- single sounds. at: seconds from now; side: -1 left to 1 right
  const place=(node,side)=>{if(side&&A.createStereoPanner){const p=A.createStereoPanner();p.pan.value=clamp(side,-1,1);node.connect(p).connect(out)}else node.connect(out)};
  const swell=(g,t,v,up,down)=>{g.setValueAtTime(0,t);g.linearRampToValueAtTime(v,t+up);g.setTargetAtTime(0,t+up,down/3.5)};
  /** a piece of one of the waters that comes and goes while its filter moves from f0 to f1 */
  const wash=(k,f0,f1,v,up,down,{at=0,side=0,type='lowpass',q=.4,rate=1}={})=>{const t=A.currentTime+at,s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain();s.buffer=B[k];s.loop=true;s.playbackRate.value=rate;e.type=type;e.Q.value=q;e.frequency.setValueAtTime(f0,t);e.frequency.exponentialRampToValueAtTime(f1,t+up+down*.8);swell(g.gain,t,v,up,down);s.connect(e).connect(g);place(g,side);s.start(t,Math.random()*SECS);s.stop(t+up+down*1.7)};
  /** a soft blow: a low note that falls */
  const thud=(f0,f1,v,secs,{at=0,side=0}={})=>{const t=A.currentTime+at,o=A.createOscillator(),g=A.createGain();o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+secs*.7);swell(g.gain,t,v,.006,secs);o.connect(g);place(g,side);o.start(t);o.stop(t+secs*1.7)};
  /** all layers, from what he and the kite do just now */
  const mix=({speed,wind,edge,slide,pull,power,cross,air,windSide,kiteSide})=>{const x={always:1,speed:clamp(speed/9,0,1.4),wind:clamp(wind/12.3,0,1.4),power:clamp(power),load:clamp(pull/1.25),edge:clamp(edge),turn:max(clamp(slide),stir),cross:clamp(abs(cross)/1.4)},go=clamp(speed/2.5);
    for(const n in LAYERS){const q=LAYERS[n],m=M[n],o=q.over||0;let d=0;for(const k in q.drive)d+=q.drive[k]*x[k];d=clamp((d-o)/(1-o),0,1.2)*(q.moving?go:1);let rate=q.pitch.rest;for(const k in q.pitch)if(k!=='rest')rate+=q.pitch[k]*x[k];
      to(m.g,q.volume*d*(air?q.air:1),air&&!q.air?.09:q.ease);to(m.rate,rate,q.ease*1.3);to(m.f,q.tone[0]+(q.tone[1]-q.tone[0])*min(1,d),q.ease);if(m.pan)to(m.pan,clamp(q.where==='kite'?kiteSide*MIX.kite:windSide*MIX.wind,-1,1),.35)}};
  /** the kite that is pulled out of the water: heard once it comes round, and it fades when he lets go */
  const relaunch=up=>{const grows=up>was.up;was.up=up;if(up>.22&&grows&&!rise)rise={s:shot('kite_relaunch',1,{from:SINGLE.kite_relaunch.at-3.4}),top:up};else if(rise){if(up>rise.top)rise.top=up;else if(up<rise.top-.08||!up){if(up||rise.top<.9)rise.s.end();rise=null}}};
  const api={start,get on(){return on},set(v){on=v;if(A){A.resume?.();to(out.gain,on?LEVEL.all:0,.05)}},
    /**
     * Once a picture. speed and wind in m/s; edge 0 to 1: how far the rail is dug in; slide 0 to 1: a hard turn; pull 0 to 1; climb in m/s, up is more; side -1 or 1: the foot in front; air, paused, jet: yes or no.
     * power 0 to 1: how far the bar is pulled in; cross: how fast the kite crosses the wind, radians a second; windSide, kiteSide -1 to 1: where wind and kite are, seen from the camera; up 0 to 1: how far the relaunch of a kite in the water is.
     * Leaving the water and changing feet are heard from here; landings are told by land().
     */
    step({speed=0,wind=0,edge=0,slide=0,pull=0,climb=0,side=0,air=false,paused=false,jet=false,power=.6,cross=0,windSide=0,kiteSide=0,up=0}){if(!A)return;const now=A.currentTime,dt=clamp(now-(was.t??now),0,.1);was.t=now;
      if(!paused&&!was.paused){if(air&&!was.air)api.lift(speed);if(!jet&&side&&was.side&&side!==was.side&&!air)api.feet(side,speed)}
      const turned=air!==was.air||paused!==was.paused;was.air=air;was.paused=paused;was.side=side||was.side;
      // the board pats over the small waves, more often the faster he is, and less when the edge holds it down
      const real=M&&!jet;if(real&&!paused)relaunch(up);else if(rise){rise.s.end();rise=null}stir=max(0,stir-dt*1.1);
      if(!real&&!paused&&!air&&speed>2.5&&(pat-=dt)<0){pat=(.16+Math.random()*.42)*(9/(speed+4));const v=LEVEL.chop*(.25+.75*Math.random()**2)*clamp((speed-2)/7)*(1-.55*edge);wash('gurgle',900,340,v*1.5,.012,.13,{side:Math.random()-.5,rate:1.1+Math.random()*.5});thud(105+Math.random()*50,62,v*.8,.09)}
      if(!turned&&now-last<.05)return;last=now;   // slow things need no more than twenty steps a second
      const v=clamp(speed/11,0,1.5),made=real?0:1,wet=(air?0:1)*made,q=air?.045:.14,far=1+.35*(jet?1:0);to(bed.gain,paused?0:1,M?MIX.fade/3:.12);
      to(L.rush.g,wet*LEVEL.rush*far*(.03+.80*v**1.25+.25*slide),q);to(L.rush.f,240+620*v+500*slide,.16);
      to(L.stream.g,wet*LEVEL.stream*(.05+.62*v+.30*edge*v-.25*slide*v),q);to(L.stream.rate,.80+.30*v+.10*slide,.2);to(L.stream.f,1700+2600*v,.2);
      to(L.gurgle.g,(air?0:1)*made*LEVEL.gurgle*(.34+.30*min(1,v)-.12*edge*min(1,v)),q);to(L.gurgle.rate,.78+.42*v,.25);
      to(L.spray.g,wet*LEVEL.spray*far*min(1.3,v)*(.06+.60*edge**2+1.1*slide),air?q:.09);to(L.spray.f,1500+500*v+900*slide,.12);
      // wind: what blows and what he rides into, in slow breaths; in the air there is nothing else, so it comes forward
      const blow=clamp((wind*.65+speed*.55+abs(climb)*.9)/16,0,1.5),breath=.80+.20*sin(now*.43)+.13*sin(now*1.13+2);
      to(L.wind.g,made*LEVEL.wind*blow*breath*(air?1.5:.75),.22);to(L.wind.f,210+190*blow+(air?climb*9:0),.25);to(L.gust.g,made*LEVEL.wind*.22*blow**1.6*(.6+.5*sin(now*.71+1))*(air?1.6:1),.3);to(L.gust.f,520+260*blow+60*sin(now*.37),.4);
      if(M){if(real)mix({speed,wind,edge,slide,pull,power,cross,air,windSide,kiteSide});else for(const n in M)to(M[n].g,0,.3)}
      to(L.lines.g,jet||real?0:LEVEL.lines*clamp(pull,0,1.3)*(air?1.5:1),.2);for(const[f,b]of L.lines.o)to(f,b*(1+.10*clamp(pull,0,1.3)),.3)},
    /** the board leaves the water: a rush that opens upwards, and drops that fall behind */
    lift(speed=6){if(!A)return;const k=clamp(speed/10,.35,1);if(shot('jump_takeoff',k))return;wash('rush',380,2100,.34*k,.10,.42);wash('stream',2600,1500,.26*k,.10,1.1,{at:.12,rate:1.15})},
    /** back on the water. sink: how hard, m/s; height of the jump in metres */
    land(sink=2,height=1){if(!A)return;const k=clamp(.25+sink*.07+height*.03,.3,1);stir=max(stir,.4+.5*k);if(shot('landing',.25+.75*k,{rate:1.12-.2*k}))return;thud(120,46,.55*k,.30);wash('rush',1700,320,.50*k,.012,.55+.3*k);wash('gurgle',1500,500,.42*k,.04,.9,{at:.05});wash('stream',3000,1300,.30*k,.05,1.2,{at:.10})},
    /** he, or something, falls into the water. k about 0.5 to 8; what: board or kite */
    splash(k=1,what='board'){if(!A)return;const q=clamp(.25+k*.10,.3,1.1);if(shot('crash_'+what,what==='kite'?1:min(1,q+.1),{rate:what==='kite'?1:1.12-.15*q}))return;thud(95,38,.50*q,.40);wash('rush',2300,240,.62*q,.015,1.0);wash('gurgle',700,380,.62*q,.08,1.7,{at:.10,rate:.8});wash('stream',3000,1100,.34*q,.05,1.6,{at:.14})},
    /** he turns round and the other foot leads: two soft steps on the deck, and the board's sweep from one side to the other */
    feet(side=1,speed=6){if(!A)return;const k=clamp(speed/8,.4,1);if(M){stir=max(stir,.8*k);return}   // with the layers: the white water swells and falls back
      thud(190,120,.20,.09,{side:-side*.35});thud(215,130,.24,.10,{at:.15,side:side*.35});wash('rush',520,1500,.24*k,.16,.40,{side:-side*.5,type:'bandpass',q:.6});wash('rush',1400,480,.20*k,.14,.45,{at:.20,side:side*.5,type:'bandpass',q:.6})},
    /** gas 0 to 1, speed in m/s; in the air the jet has nothing to push and the motor races */
    engine(gas,runs,speed=0,air=false){if(!A)return;const now=A.currentTime;if(runs&&now-quiet<.04||!runs&&!motor.runs)return;quiet=now;motor.runs=runs;const v=runs?1:0,r=42+min(1,gas*.62+speed/28*.38+(air?.25*gas:0))*92;to(motor.g,v*(.028+.050*gas),.08);for(const[f,k]of motor.l)to(f,r*k,.09);to(motor.e,170+gas*620+speed*9,.09);to(motor.n.g,v*(.03+.12*gas),.1);to(motor.n.f,180+gas*320)},
    /** two soft notes: something was found */
    chime(){if(!A)return;[659,988].forEach((f,i)=>{const o=A.createOscillator(),g=A.createGain(),t=A.currentTime+i*.13;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+.02);g.gain.exponentialRampToValueAtTime(.0006,t+.8);o.connect(g).connect(out);o.start(t);o.stop(t+.85)})}};
  return api}
