// The four flying lines: how tight each one is, how it hangs, and how it is drawn. updateLines() does it all, once a picture.
//
//   TENSION, 0 fully slack to 1 fully tight, for the front pair and for each steering line by itself:
//       its rest value + bar pulled in + kite deep in the wind + strong wind + a gust + this end of the bar pulled
//     A kite on the water has none, and gets it back step by step in the relaunch: front lines first, then the steering lines.
//     It follows its goal softly (TENSION_SMOOTHING), so nothing snaps.
//   SAG in metres, how far the middle of a line hangs under the straight way between its ends:
//       sag = MAX_SAG * (1 - tension), and nothing at all once the tension is over STRAIGHT
//     A point at the share t of the line hangs  4 * sag * t * (1 - t)  lower: a parabola, which for so flat a curve is the same as the true catenary.
//     The wind takes the hanging part along (DRIFT). A line that hangs into the sea lies on it.
//
// Nothing here changes how the kite flies: it is told, and only the lines answer.
import * as THREE from '../lib/three.module.min.js';

// ---- to be tuned
export const LINE_LENGTH=22;                 // metres, when the player has not chosen in Settings (18, 22, 24, 27)
export const LINE_RADIUS=.0012;              // metres. A real line is 2 mm thick; this is a little more, for the eyes' sake
export const LINE_PIXELS=.7;               // but never thinner on the screen than so many dots, or it would break up against sky and sea
export const LINE_COLOR='#e5ebf0',LINE_LEFT='#f23b2a',LINE_RIGHT='#1463d8',TINT=.72;   // off-white; the steering lines a little red (left hand) and blue (right hand), as on real bars. TINT 0: all the same
export const LINE_POINTS=14;                 // pieces a hanging line is made of; a straight one needs a single piece
export const MAX_SAG={front:.85,steer:1.75,crash:2.7};   // metres at no tension: in the air, and with the kite on the water. For lines of 22 m; longer ones hang more
export const TAIL=.40;                        // metres of orange leader above each float of the bar: rope like the line, so it bends with it
export const STRAIGHT=.85;                   // over this tension a line is dead straight
export const TENSION_SMOOTHING={tighten:6,loosen:2,crash:7,climb:1.8};   // how quickly the tension follows, shares a second; climb: the first moments after a relaunch
export const DRIFT=.42;                      // how far the wind carries the hanging part along, as a share of the sag
export const TENSION={
  front:{rest:.56,sheet:.42},                // the front lines carry the kite: some pull is always on them
  steer:{rest:.20,sheet:1.00,turn:.50},       // the steering lines are only as tight as the bar is pulled in; turn: more at the end that is pulled, less at the other
  window:.30,                                // kite deep in the wind against the edge of the window
  wind:.24,calm:4,strong:12,                 // stronger wind tightens everything. m/s
  gust:.16,                                  // a gust, for as long as it lasts
  over:.25,                                  // more pull than he needs: everything is tight
};
const {min,max,abs,sin,exp,PI}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};

/** how far a line hangs (m). most: the sag at no tension; length: of the line */
export const sagOf=(tension,most,length=LINE_LENGTH)=>tension>=STRAIGHT?0:most*length/22*(1-tension)*(1-sst(STRAIGHT-.20,STRAIGHT,tension));

/** the tension each line is heading for: [front pair, left hand, right hand]
 * power 0 to 1: the bar, 1 pulled in; load: the kite's pull, 1 is well powered; deep 0 to 1: 0 at the edge of the wind window; steer -1 to 1, right is more than 0; gust 0 to 1;
 * climb 0 to 1: how far the relaunch of a kite in the water is; pulled -1, 0 or 1: which end is being pulled there; free: let go by the safety release */
export function tensionGoal({power=.6,depowered=false,wind=8,crashed=false,load=1,deep=.5,steer=0,gust=0,climb=0,pulled=0,free=false,slack=0}){
  if(crashed){if(free)return[0,0,0];
    const front=.92*sst(.12,.72,climb),steering=.80*sst(.62,1,climb),hand=s=>max(steering,pulled===s?.93*sst(.0,.12,climb+.06):0);   // the line he pulls is tight: with it he drags the kite round
    return[front,hand(-1),hand(1)]}
  const T=TENSION,p=depowered?min(power,.10):power,all=T.window*(clamp(deep)-.45)+T.wind*(clamp((wind-T.calm)/(T.strong-T.calm))-.5)+T.gust*clamp(gust)+T.over*max(0,load-1.05)*sst(.2,.5,p),
    side=s=>clamp(T.steer.rest+T.steer.sheet*p+all+T.steer.turn*(s*steer>0?s*steer:.45*s*steer));
  const held=1-.9*clamp(slack);   // riding at the kite
  return[clamp(T.front.rest+T.front.sheet*p+all),side(-1),side(1)].map(t=>t*held)}

/** remembers how tight the lines are, from one picture to the next */
export function createTension(){let mean=null,since=9,was=false;const S={now:[1,1,1],sag:[0,0,0],gust:0,crash:0,
  reset(){S.now=[1,1,1];S.sag=[0,0,0];S.gust=S.crash=0;mean=null;since=9;was=false},
  step(dt,q){const wind=q.wind??8,K=TENSION_SMOOTHING;mean=mean===null?wind:mean+(wind-mean)*(1-exp(-dt/5));S.gust+=(clamp((wind-mean)/(.18*mean+.3))-S.gust)*(1-exp(-dt*2.5));   // a gust is wind above the mean of the last seconds
    if(was&&!q.crashed)since=0;was=!!q.crashed;since+=dt;S.crash+=((q.crashed?1-sst(.45,1,q.climb||0):0)-S.crash)*(1-exp(-dt*(q.crashed?6:1.6)));
    const goal=tensionGoal({...q,wind,gust:S.gust});if(since<1.8)for(const i of[1,2])goal[i]=min(goal[i],.45+.55*since/1.8);                                                    // after the relaunch the steering lines come last
    for(let i=0;i<3;i++){const up=goal[i]>S.now[i],rate=up?(since<1.8&&i?K.climb*2:K.tighten):q.crashed?K.crash:K.loosen;S.now[i]+=(goal[i]-S.now[i])*(1-exp(-rate*dt));
      S.sag[i]=sagOf(S.now[i],mix(i?MAX_SAG.steer:MAX_SAG.front,MAX_SAG.crash,S.crash),q.length)}
    return S}};return S}

/** TWISTED: how the four lines lie when the steering lines are wound round the front ones (twist.js). Pulled tight they all meet where the way from the narrow bar to the wide kite is shortest, near him, wind round each other there and part again */
export const COIL={radius:.016,pitch:.17,from:.5,full:.64,near:1.25,most:2.5,bits:10,slack:.15};   // metres, metres for each turn; slack: wound lines hold each other, so that little of it is left; up to half a turn the lines only cross; near: never closer to the bar
/** a: the two ends of the bar, k: the four knots at the kite, t: turns. null when they only cross; else the middle of it, the way to the kite u with its two sides x y, how long it is, how many turns are wound, and how far it has come to be (0 to 1) */
export function coilOf(a,k,t){const n=Math.abs(t);if(!(n>COIL.from))return null;const m=[0,1,2].map(i=>(a[0][i]+a[1][i])/2),q=[0,1,2].map(i=>k.reduce((s,p)=>s+p[i],0)/k.length),d=q.map((v,i)=>v-m[i]),l=Math.hypot(...d)||1,u=d.map(v=>v/l),
    r=Math.hypot(...a[0].map((v,i)=>v-a[1][i]))/2,R=Math.hypot(...k.at(-1).map((v,i)=>v-k.at(-2)[i]))/2,turns=min(COIL.most,n)-COIL.from,long=.03+COIL.pitch*turns,at=clamp(l*r/(r+R),COIL.near,l*.4)+long/2;
  let x=[u[1],-u[0],0];if(Math.hypot(...x)<.2)x=[0,u[2],-u[1]];const h=Math.hypot(...x);x=x.map(v=>v/h);return{C:m.map((v,i)=>v+u[i]*at),u,x,y:[u[1]*x[2]-u[2]*x[1],u[2]*x[0]-u[0]*x[2],u[0]*x[1]-u[1]*x[0]],long,turns:turns*sign_(t),k:sst(COIL.from,COIL.full,n)}}
const sign_=v=>v<0?-1:1;
/** the points of one line through it, from the bar's side to the kite's. a: where the line begins, b: its knot */
export function through(W,a,b,bits=COIL.bits){const d=b.map((v,i)=>v-W.C[i]),on=v=>v[0]*d[0]+v[1]*d[1]+v[2]*d[2],end=Math.atan2(on(W.y),on(W.x)),n=max(2,Math.ceil(bits*Math.abs(W.turns)/(COIL.most-COIL.from))),l=Math.hypot(...b.map((v,i)=>v-a[i]))||1,out=[];
  for(let i=0;i<=n;i++){const s=i/n-.5,g=end-W.turns*2*PI*(.5-s),c=Math.cos(g)*COIL.radius,q=sin(g)*COIL.radius,p=W.C.map((v,j)=>v+W.u[j]*W.long*s+W.x[j]*c+W.y[j]*q);
    if(W.k<1){const f=clamp(p.reduce((z,v,j)=>z+(v-a[j])*(b[j]-a[j]),0)/l/l);for(let j=0;j<3;j++)p[j]=mix(a[j]+(b[j]-a[j])*f,p[j],W.k)}out.push(p)}return out}

const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
/** the points of one line from a to b into out (3 numbers each); gives back how many pieces there are.
 * sag in metres; wind: where to it blows, length 1; loop 0 to 1: the soft bends a slack line gets near kite and bar; sea(x,z): height of the water there, on which it comes to lie; time, phase: it sways slowly */
export function hang(out,a,b,sag,{wind=[0,0,0],loop=0,sea=null,time=0,phase=0,low=1.2}={}){if(sag<.004){for(let k=0;k<3;k++){out[k]=a[k];out[3+k]=b[k]}return 1}
  const n=loop>.05?LINE_POINTS*2:LINE_POINTS,sway=1+.10*sin(time*1.15+phase)+.05*sin(time*2.3+phase*2);
  const hung=(y,top,x,z)=>y<low&&sea?max(y,min(sea(x,z),top)):y;                                                                  // on the water it lies on the waves
  for(let i=0;i<=n;i++){const t=i/n,h=4*t*(1-t),w=loop*sag*.20*sin(4*PI*t+phase)*h,s=sag*h;                                         // h: the parabola, 1 in the middle, 0 at both ends
    const x=a[0]+(b[0]-a[0])*t+wind[0]*s*DRIFT*sway-wind[2]*w,z=a[2]+(b[2]-a[2])*t+wind[2]*s*DRIFT*sway+wind[0]*w,straight=a[1]+(b[1]-a[1])*t;
    out[i*3]=x;out[i*3+1]=i===0||i===n?straight:hung(straight-s*(1+.25*loop*sin(2*PI*t+phase)*h),straight,x,z);out[i*3+2]=z}
  return n}

/** A line with weight: a chain of points that falls, swings, is carried by the wind and is pulled straight again. Its two ends are held. A few numbers for each line and nothing new each picture,
 * so it costs a phone next to nothing. sag (m) says how much longer it is than the way between its ends, so that it comes to hang about that far */
export const ROPE={pieces:14,fall:7,air:2.2,wind:2,rounds:10,even:.25};   // fall: m/s2 (a light line in moving air); air: how quickly its swinging dies away; wind: how hard it is blown along
export function createRope(){const N=ROPE.pieces,P=new Float32Array((N+1)*3),O=new Float32Array((N+1)*3);let live=false,left=0;
  const lay=(a,b)=>{for(let i=0;i<=N;i++)for(let k=0;k<3;k++)P[i*3+k]=O[i*3+k]=a[k]+(b[k]-a[k])*i/N;live=true;left=0},ends=(a,b)=>{const da=[0,1,2].map(k=>a[k]-P[k]),db=[0,1,2].map(k=>b[k]-P[N*3+k]);for(let i=1;i<N;i++)for(let k=0;k<3;k++){const j=i*3+k,m=da[k]+(db[k]-da[k])*i/N;P[j]+=m;O[j]+=m}   // riding along, the whole line goes with its ends
    for(let k=0;k<3;k++){P[k]=O[k]=a[k];P[N*3+k]=O[N*3+k]=b[k]}};
  return{points:P,reset(){live=false},step(dt,a,b,sag,{wind=null,sea=null,time=0,phase=0,low=1.2}={}){
    if(!live||Math.hypot(a[0]-P[0],a[1]-P[1],a[2]-P[2])>3||Math.hypot(b[0]-P[N*3],b[1]-P[N*3+1],b[2]-P[N*3+2])>9)lay(a,b);   // the rider was set somewhere else
    const d=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),piece=(d+8*sag*sag/(3*Math.max(d,1)))/N,H=1/60;left=min(left+dt,3*H);ends(a,b);   // every picture, also one too short for a step of its own
    // only the wind across the line bends it: the part along it would shove the line up into a heap at the kite
    let across=null;if(wind){const u=[0,1,2].map(k=>(b[k]-a[k])/Math.max(d,1e-6)),al=wind[0]*u[0]+wind[1]*u[1]+wind[2]*u[2];across=[0,1,2].map(k=>wind[k]-u[k]*al)}
    for(;left>=H-1e-6;left-=H){const keep=exp(-ROPE.air*H),loose=clamp(sag);
      for(let i=1;i<N;i++){const h=4*i/N*(1-i/N),push=ROPE.wind*loose*h*(1+.35*sin(time*2.3+phase+i*.5));
        for(let k=0;k<3;k++){const j=i*3+k,x=P[j],f=(k===1?-ROPE.fall*loose:0)+(across?across[k]*push:0);P[j]+=(x-O[j])*keep+f*H*H;O[j]=x}}
      for(let n=0;n<ROPE.rounds;n++)for(let q=0;q<N;q++){const i=n&1?N-1-q:q,u=i*3,v=u+3,x=P[v]-P[u],y=P[v+1]-P[u+1],z=P[v+2]-P[u+2],l=Math.hypot(x,y,z)||1e-6;if(l<=piece)continue;   // a line pulls, it never pushes
          const wa=i?1:0,wb=i<N-1?1:0,c=(l-piece)/l/(wa+wb||1);P[u]+=x*c*wa;P[u+1]+=y*c*wa;P[u+2]+=z*c*wa;P[v]-=x*c*wb;P[v+1]-=y*c*wb;P[v+2]-=z*c*wb}
      // a flying line does not crumple: each point is drawn a little to the middle of its two neighbours
      for(let i=1;i<N;i++)for(let k=0;k<3;k++){const j=i*3+k,m=((P[j-3]+P[j+3])/2-P[j])*ROPE.even;P[j]+=m;O[j]+=m}
      if(sea)for(let i=1;i<N;i++){const j=i*3;if(P[j+1]<low){const w=sea(P[j],P[j+2]);if(P[j+1]<w){P[j+1]=w;O[j]+=(P[j]-O[j])*.5;O[j+2]+=(P[j+2]-O[j+2])*.5}}}}
    // once pulled tight it is straight: what is left of the chain's own give is taken out
    if(sag<.02){const s=1-exp(-dt*14);for(let i=1;i<N;i++)for(let k=0;k<3;k++){const j=i*3+k,m=(a[k]+(b[k]-a[k])*i/N-P[j])*s;P[j]+=m;O[j]+=m}}
    // never further out of the straight way than its sag allows, however hard it was swung
    for(let i=1;i<N;i++){const j=i*3,t=i/N,most=sag*5*t*(1-t)+.02;let x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;const dx=P[j]-x,dy=P[j+1]-y,dz=P[j+2]-z,l=Math.hypot(dx,dy,dz);if(l>most){const f=most/l;P[j]=x+dx*f;P[j+1]=y+dy*f;P[j+2]=z+dz*f}}
    return P}}}

/** the most pieces all lines together ever need */
export const LINES_MOST=4*LINE_POINTS+48+4*(COIL.bits+2);
/** All lines in one draw call: ribbons two triangles wide that always turn to the eye. No tubes, so no facets and very few triangles. */
export function createLines(ctx){const MOST=LINES_MOST,g=new THREE.InstancedBufferGeometry(),ia=k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(MOST*3),3);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a},A=ia('iA'),B=ia('iB'),C=ia('iC'),uDot={value:.001},tension=createTension();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));g.setIndex([0,1,2,0,2,3]);
  const ropes=Array.from({length:4},createRope),white=new THREE.Color(LINE_COLOR),tint=c=>white.clone().lerp(new THREE.Color(c),TINT).toArray(),WHITE=white.toArray(),LEAD=new THREE.Color(LINE_LEFT).toArray(),SIDE=[tint(LINE_LEFT),tint(LINE_RIGHT)],pts=new Float32Array((LINE_POINTS*2+1)*3);let n=0,time=0;
  // the ribbon is one dot wider than the line, and that dot fades out: a clean, thin edge without steps
  const mesh=new THREE.Mesh(g,ctx.mat({uniforms:{uDot},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vs:`attribute vec3 iA,iB,iC;uniform float uDot;varying vec3 vP,vC;varying vec2 vA;void main(){vec3 w=mix(iA,iB,position.x),d=normalize(iB-iA),e=uCam-w;float dot_=max(1e-6,length(e)*uDot),h=clamp(${LINE_RADIUS.toFixed(5)}/dot_,${(LINE_PIXELS/2).toFixed(3)},.8);vC=iC;vA=vec2(position.y*(h+.45),h);vP=w+normalize(cross(d,e))*(h+.45)*dot_*position.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fs:`varying vec3 vP,vC;varying vec2 vA;void main(){vec3 light=uSunC*max(uSun.y,.25)*.85+uAmb;gl_FragColor=vec4(finish(haze(vC*light,vP)),.97*(1.-smoothstep(vA.y-.45,vA.y+.45,abs(vA.x))));}`}));
  mesh.name='Kite_lines_own';mesh.frustumCulled=false;mesh.renderOrder=4;mesh.visible=false;ctx.scene.add(mesh);
  const put=(a,ai,b,bi,c)=>{if(n>=MOST)return;for(let k=0;k<3;k++)if(!Number.isFinite(a[ai+k]+b[bi+k]))return;for(let k=0;k<3;k++){A.array[n*3+k]=a[ai+k];B.array[n*3+k]=b[bi+k];C.array[n*3+k]=c[k]}n++},
    // the first metres of a steering line, from the bar, in the leader's own colour
    led=(p,i,q,j,c,head)=>{if(!head)return put(p,i,q,j,c);const d=Math.hypot(q[j]-p[i],q[j+1]-p[i+1],q[j+2]-p[i+2]),t=min(1,TAIL/max(d,1e-6)),m=[0,1,2].map(k=>p[i+k]+(q[j+k]-p[i+k])*t);put(p,i,m,0,head);put(m,0,q,j,c)},
    line=(j,a,b,sag,o,c,dt,head)=>{const p=ropes[j].step(dt,a,b,sag,o);let loose=sag>=.02;const N=ROPE.pieces;if(!loose){const i=N/2*3;loose=Math.hypot(p[i]-(a[0]+b[0])/2,p[i+1]-(a[1]+b[1])/2,p[i+2]-(a[2]+b[2])/2)>.03}
      if(loose)for(let i=0;i<N;i++)led(p,i*3,p,i*3+3,c,i?null:head);else led(a,0,b,0,c,head)};
  const leg=(a,b,sag,c)=>{if(sag<.05)return put(a,0,b,0,c);const drop=min(.6,sag*.35)*min(1,Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])/.8);let p=a;
    for(let i=1;i<=4;i++){const t=i/4,q=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-drop*4*t*(1-t),a[2]+(b[2]-a[2])*t];put(p,0,q,0,c);p=q}};
  return{mesh,tension,get pieces(){return n},set dot(v){uDot.value=v},
    /**
     * delta       seconds since the last picture
     * kite        {front:[{knot,ends}, ...],back:[...]}: the bridles where they are now, so the lines go along when the kite tilts. back[0] is the one of his left hand
     * bar         {split:[top,middle],ends:[left,right]}: where the lines begin
     * powerFactor 0 to 1: how far the bar is pulled in     isDepowered  the bar is right out
     * windStrength  m/s                                     isCrashed    the kite falls, lies in the water, or was let go
     * more        load, deep, steer, climb, pulled, free (tensionGoal), blow: where to the wind goes, length: of the lines, sea(x,z): height of the water
     */
    updateLines(delta,kite,bar,powerFactor,isDepowered,windStrength,isCrashed,more={}){n=0;time=(time+delta)%1000;
      const S=tension.step(delta,{...more,power:powerFactor,depowered:isDepowered,wind:windStrength,crashed:isCrashed}),o={wind:more.blow,sea:more.sea,time,low:more.low||1.2},bulge=1+3*clamp(more.slack||0);   // really slack it hangs in long loops
      put(bar.split[0],0,bar.split[1],0,WHITE);
      // wound round each other: each line first goes to that place, round the others, and from there hangs to the kite as it always does
      const W=coilOf(bar.ends,[...kite.front,...kite.back].map(b=>b.knot),more.coil||0),held=mix(1,COIL.slack,sst(.15,COIL.from,Math.abs(more.coil||0))),from=(a,b,c,head)=>{if(!W)return a;const q=through(W,a,b);led(a,0,q[0],0,c,head);for(let i=1;i<q.length;i++)put(q[i-1],0,q[i],0,c);return q.at(-1)};
      kite.front.forEach((f,i)=>{line(i,from(bar.split[1],f.knot,WHITE),f.knot,S.sag[0]*bulge*held,{...o,phase:i*1.7},WHITE,delta);for(const e of f.ends)leg(f.knot,e,S.sag[0],WHITE)});
      kite.back.forEach((b,i)=>{line(2+i,from(bar.ends[i],b.knot,SIDE[i],LEAD),b.knot,S.sag[1+i]*bulge*held,{...o,phase:3+i*2.1},SIDE[i],delta,W?null:LEAD);for(const e of b.ends)leg(b.knot,e,S.sag[1+i],SIDE[i])});
      g.instanceCount=n;for(const a of[A,B,C]){a.clearUpdateRanges();a.addUpdateRange(0,n*3);a.needsUpdate=true}return S}}}
