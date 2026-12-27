// How the wing hangs on its four lines, from one picture to the next. No drawing in here, only numbers, so that tests can fly it.
// rider.js says where in the wind window the kite is and where its nose points. This file makes a body of it that has weight: it rolls into turns, pitches as the bar slides, sinks deeper under power,
// falls, hits the water, goes limp, is dragged round on to its tip and fills again. And it says how tight each of the four lines is.

// ---- to be tuned. Angles in radians (.1 is about 6 degrees), lengths in metres
export const FLIGHT={
  depth:.15,            // POWER ZONE: how much deeper into the wind the bar pulled in brings the kite; let out it goes the same way back to the edge
  bank:{steer:.34,turn:.13,most:.62},     // TILT IN TURNS: from the bar, and from how fast it really turns; never more than most
  pitch:{trim:-.09,bar:.52,low:-.27,high:.12},   // nose away from the rider is more power. bar: radians for each metre the bar slides
  weight:{bank:8.5,pitch:10,depth:3.2},   // how quickly it follows; smaller is a heavier kite
  damping:.78,          // below 1 it swings a little past and comes back
  tight:{none:.06,full:.30},              // TENSION: under none a line hangs, over full it is dead straight (1 is the pull of a well powered kite)
  sag:{depower:.16,down:1.7,part:.55,flown:0},  // how far the lines hang: bar right out; kite on the water; on the water with some pull; in normal flight
  limp:{hit:1,float:.42,drag:.24,tip:.10},      // how far the cloth has given way: at the splash, lying there, dragged by one line, standing on its tip
  relaunch:3.8,         // RELAUNCH SPEED: seconds of correct pulling in a good wind from lying flat to flying (used by rider.js)
  roll:2.2,             // how fast the wing can roll over on the water (radians a second): it is heavy and wet
  draught:.10,          // how deep the front tube lies in the water
  rock:.055,            // how much the lying kite rolls in the chop
};
const {sin,cos,min,max,abs,exp,acos}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],unit=v=>{const l=Math.hypot(...v)||1;return[v[0]/l,v[1]/l,v[2]/l]},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/** a weight on a spring: v follows to */
const spring=k0=>{const s={x:0,v:0,go(to,dt,k=k0,d=FLIGHT.damping){for(let n=Math.ceil(dt*120),h=dt/n;n-->0;){s.v+=(k*k*(to-s.x)-2*d*k*s.v)*h;s.x+=s.v*h}return s.x},set(x){s.x=x;s.v=0}};return s};
const ease=(a,b,rate,dt)=>a+(b-a)*(1-exp(-rate*dt));

/**
 * feet: places on the wing that may touch the water, in its own frame (from createKite).
 * step(dt, now) with now = {
 *   D: from the hook to the kite; nose: where it flies; wind: where to it blows, all of length 1; hook, bar: places; line: length of the lines; size: scale of the wing;
 *   steer: -1 to 1; cross: 1, or -1 when the lines are crossed; pull: its power, 1 is well powered; sheet: 0 bar out, 1 in; water(x,z): height of the water there;
 *   down: lies or falls; side: -1 or 1, the end that was pulled first; pulled: -1, 0 or 1, the end being pulled now; tip: stands on its wing tip; part: 0 to 1, how far the relaunch is; free: let go by the safety release }
 */
export function createFlight(feet=[[0,0,0]]){
  const bank=spring(FLIGHT.weight.bank),pitch=spring(FLIGHT.weight.pitch),depth=spring(FLIGHT.weight.depth),S={state:'fly',F:[[1,0,0],[0,1,0],[0,0,1]],p:[0,0,0],limp:0,luff:0,twist:0,turn:0,front:0,back:[0,0],hit:false,wet:false};let was=null,D0=null,since=0,clock=0;
  S.reset=()=>{was=D0=null;bank.set(0);pitch.set(0);depth.set(0);S.limp=S.luff=S.twist=S.turn=S.front=0;S.back=[0,0];S.wet=false;S.state='fly'};
  S.step=(dt,q)=>{const C=FLIGHT;if(D0&&dot(D0,q.D)<.80)S.reset();D0=q.D;S.hit=false;clock+=dt;since+=dt;const fly=!q.down&&!q.free;
    // ---- where: on the end of the lines, a little deeper in the wind the more the bar is in
    depth.go(fly?C.depth*(clamp(q.sheet*.6+min(1.2,q.pull)*.4)-.5)*2*sst(.08,.35,q.D[1]):0,dt);
    let D=q.D;{const c=clamp(dot(D,q.wind),-1,1),a=acos(c),n=add(q.wind,D,-c),l=Math.hypot(...n);if(l>.05){const t=clamp(depth.x,-(1.52-a),a-.35);if(a<1.52)D=unit(add(D.map(v=>v*cos(t)),n,sin(t)/l))}}
    // ---- how it stands: square to its lines, the nose where it flies, rolled and pitched by what the bar does
    let nose=unit(add(q.nose,D,-dot(q.nose,D)));if(q.down&&was){const o=unit(add(was,D,-dot(was,D))),a=acos(clamp(dot(o,nose),-1,1)),m=C.roll*dt;if(a>m){const s=dot(cross(D,o),nose)<0?-1:1,X=cross(D,o);nose=unit(add(o.map(v=>v*cos(m)),X,s*sin(m)))}}
    const X0=cross(D,nose);if(was&&dt>1e-4)S.turn=ease(S.turn,clamp(dot(add(nose,was,-1),X0)/dt,-4,4),7,dt);was=nose;
    const out=dot(add(q.bar,q.hook,-1),D),rock=S.wet?C.rock*(sin(clock*1.7)+.6*sin(clock*2.9+1))*(1-.6*sst(.3,.9,q.part)):0;
    const b=bank.go(fly?clamp((C.bank.steer*q.steer*q.cross+C.bank.turn*S.turn)*sst(0,.3,q.D[1]+.1),-C.bank.most,C.bank.most):rock,dt,S.wet?4:C.weight.bank);
    const a=pitch.go(fly?clamp(C.pitch.trim+C.pitch.bar*(.32-out),C.pitch.low,C.pitch.high):S.wet?rock*.7:-.25,dt);
    let y=add(D.map(v=>v*cos(b)),X0,sin(b)),X=add(X0.map(v=>v*cos(b)),D,-sin(b)),f=add(nose.map(v=>v*cos(a)),y,sin(a));y=cross(f,X);S.F=[X,y,f];
    let p=add(q.hook,D,q.line);
    // ---- the water: it can lie on it, but never in it or over it
    let low=9;for(const t of feet)low=min(low,(X[1]*t[0]+y[1]*t[1]+f[1]*t[2])*q.size);const sea=q.water(p[0],p[2]),lie=sea-low-C.draught;
    if(q.down){if(!S.wet&&p[1]<=lie+.05){S.wet=S.hit=true;since=0}if(S.wet){const lift=sst(.90,1,q.part);p=[p[0],lift?max(lie,mix(lie,p[1],lift)):lie,p[2]]}}else{if(S.wet)since=0;S.wet=false;if(p[1]<lie)p[1]=lie}S.p=p;
    S.state=fly?q.sheet<.12?'depower':q.pull>.95&&q.sheet>.6?'power':since<1.6&&S.limp>.03?'climb':'fly':!S.wet?'fall':q.part>.88?'lift':q.tip?'tip':q.part>.04&&q.pulled?'drag':'float';
    // ---- the cloth: full in flight, limp on the water, and it fills again while it is dragged and lifted
    const L=C.limp,goal={fall:.35,float:since<.7?L.hit:L.float,drag:L.drag,tip:L.tip,lift:0}[S.state]||0;S.limp=ease(S.limp,goal,goal>S.limp?9:2.4,dt);
    S.luff=ease(S.luff,S.state==='fall'?1:S.state==='lift'?.6:S.wet?.12:.55*sst(.16,.0,q.sheet)+(S.limp>.05?.4:0),5,dt);S.twist=ease(S.twist,clamp(q.steer*q.cross,-1,1),9,dt);
    // ---- the lines: front first, then the left and the right end of the bar
    const G=C.sag,loose=1-sst(C.tight.none,C.tight.full,q.pull);let front=G.flown,L_=G.flown,R_=G.flown;
    if(fly){front=G.depower*.5*loose;const bar=G.depower*max(loose,sst(.30,.0,q.sheet));L_=R_=bar;if(q.steer>.25)R_=0;if(q.steer<-.25)L_=0}   // the end that is pulled is tight, also with the bar out
    else{front=S.state==='float'||S.state==='fall'?G.down:G.part;L_=R_=S.state==='tip'||S.state==='lift'?G.part:G.down;const e=q.pulled;if(e>0)R_=0;if(e<0)L_=0;if(S.state==='lift')front=G.part*.3;if(S.state==='tip'&&!e){if(q.side>0)R_=.12;else L_=.12}if(q.free)front=L_=R_=G.down}
    const go=(v,to)=>ease(v,to,to<v?9:4,dt);S.front=go(S.front,front);S.back=[go(S.back[0],L_),go(S.back[1],R_)];return S};
  return S}
