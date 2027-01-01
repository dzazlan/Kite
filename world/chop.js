// What the board feels of the water: the lagoon's short waves, exactly those the picture shows, and the waves that boats, jet skis and other kiters leave behind. No drawing in it. Test: node --test tests/chop.test.mjs
// The ocean's swell is height() in world.js; a board feels both added up.

// ---- to be tuned
export const SKIM={
  half:.62,rail:.19,       // where the water is felt: at the nose and tail, and at the two edges (metres from the board's middle)
  lift:2.0,tilt:1.55,      // how much of the waves the board follows, up and down and in its angle. 0 still, 1 as the water is drawn; a little more reads better from behind
  stiff:30,damp:.55,       // how quickly it follows, and how soon it is quiet again (1: no swing after a wave)
  most:.30,                // it never tilts more than this (radians)
  smooth:[4,13,.72],       // between these speeds (m/s) a board begins to run over the tops: this much of the up and down is left
  slap:.78,                // it meets a wave harder than this (m/s): drops fly from the nose and his knees give way
};
export const WASH={speed:3.4,   // metres a second a wake spreads: the same as WAKE in shaders.js
  secs:11,fade:4.5,wide:.62,height:.36,most:.24};
const {sin,cos,min,max,abs,sqrt,exp,floor,hypot}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),sst=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t;

/** The short waves of SEA in shaders.js. rgba: waves.webp, n dots wide; its third colour is the height. Returns chop(x, z, time, wind, [wx, wz]) in metres; x and z as the shader counts them */
export function createChop(rgba,n){const m=n/4,A=new Float32Array(m*m);for(let y=0;y<n;y++)for(let x=0;x<n;x++)A[(y>>2)*m+(x>>2)]+=rgba[(y*n+x)*4+2]/4080;
  const tex=(u,v)=>{u=(u-floor(u))*m-.5;v=(v-floor(v))*m-.5;const i=floor(u),j=floor(v),a=u-i,b=v-j,q=(x,y)=>A[(y+m)%m*m+(x+m)%m];return mix(mix(q(i,j),q(i+1,j),a),mix(q(i,j+1),q(i+1,j+1),a),b)};
  return(x,z,t,wind,[wx,wz])=>{const a=Math.atan2(wz,wx),turn=f=>[cos(f)*x-sin(f)*z,sin(f)*x+cos(f)*z],p=turn(-a),q=turn(-a+.5);return(.001+.0072*wind)*((tex((p[0]-t*1.75)/13.7,p[1]/13.7)-.5)*1.5+(tex((q[0]-t*2.6)/41,q[1]/41)-.5)*2.4)}}

/** The wakes: every mover leaves points behind, and from each a ring runs out; together they are the V behind a boat. */
export function createWash(){const trails=new Map();
  return{trails,
    /** one mover, each step: who (anything that stays the same), where, how fast (m/s), how hard it pushes the water (as for the picture's wakes) */
    leave(who,X,Z,speed,push,t){let l=trails.get(who);if(!l)trails.set(who,l=[]);const e=l[l.length-1];if(speed>1.2&&(!e||hypot(X-e.X,Z-e.Z)>1.1))l.push({X,Z,t,p:min(WASH.most,WASH.height*push*min(speed/6,1.6))});while(l.length&&(t-l[0].t>WASH.secs||l.length>140))l.shift();if(!l.length)trails.delete(who)},
    /** metres up or down at a place. me: whose own wake counts only once he has come back to it */
    at(X,Z,t,me){let y=0;for(const[who,l]of trails){let up=0,down=0;const young=who===me?1.7:.12;for(const q of l){const a=t-q.t;if(a<young)continue;const R=WASH.speed*a,dx=abs(X-q.X),dz=abs(Z-q.Z);if(dx>R+2||dz>R+2)continue;const d=(sqrt(dx*dx+dz*dz)-R)/WASH.wide;if(d>3||d<-4.5)continue;const h=q.p*exp(-a/WASH.fade);up=max(up,h*exp(-d*d));down=max(down,.7*h*exp(-(d+1.8)*(d+1.8)))}y+=up-down}return y},
    clear(){trails.clear()}}}

/** The board on it: a light thing on a spring. y: how high it is above still water, gx and gz: the water's slope under it to the east and south, hit: how hard it has just met a wave (0 to 1) */
export function createSkim(){const s={y:0,v:0,gx:0,gz:0,ux:0,uz:0,hit:0,was:null};
  /** feel(X, Z): metres above still water. h: heading of the board's one end; speed: m/s; on: 1 on the water, 0 in the air */
  s.step=(dt,{X,Z,h,speed,on=1,feel})=>{const K=SKIM;s.hit=0;if(dt<=0)return s;const fx=sin(h),fz=-cos(h);let to=0,gx=0,gz=0;
    if(on){const a=feel(X+fx*K.half,Z+fz*K.half),b=feel(X-fx*K.half,Z-fz*K.half),c=feel(X-fz*K.rail,Z+fx*K.rail),d=feel(X+fz*K.rail,Z-fx*K.rail),along=(a-b)/(2*K.half),over=(c-d)/(2*K.rail);
      to=(a+b+c+d)/4*K.lift*mix(1,K.smooth[2],sst(K.smooth[0],K.smooth[1],speed));gx=(along*fx-over*fz)*K.tilt;gz=(along*fz+over*fx)*K.tilt;
      const rise=s.was===null?0:(to-s.was)/dt-s.v;s.was=to;if(rise>K.slap&&speed>3)s.hit=clamp((rise-K.slap)/1.2,.15,1)}else s.was=null;
    for(let n=Math.ceil(dt*120),q=dt/n;n-->0;){const k=K.stiff,D=2*K.damp*k;
      // it can be pushed up hard, but it only falls
      s.v+=max(-9.81,k*k*(to-s.y)-D*s.v)*q;s.y+=s.v*q;s.ux+=(k*k*(gx-s.gx)-D*s.ux)*q;s.gx+=s.ux*q;s.uz+=(k*k*(gz-s.gz)-D*s.uz)*q;s.gz+=s.uz*q}
    const g=hypot(s.gx,s.gz);if(g>K.most){s.gx*=K.most/g;s.gz*=K.most/g}s.y=clamp(s.y,-.35,.45);return s};
  return s}

// ---- to be tuned: how he rides over swells and the white waves that run over a reef flat
export const HEAVE={
  stiff:17,damp:.62,       // how tightly the board sits on the water, and how soon it is quiet again. Softer: he comes up later and floats longer over the top
  hit:.55,hard:2.4,        // a wave that lifts him, or water he drops on, faster than this (m/s) is felt in the knees and throws spray; this much more is a hard one
  pause:.28,               // and not again for so long (s)
  leap:.40,                // further out of the water than this behind a wave he is really in the air, and the rules of a jump take over (m)
  settle:.8,               // but not so soon after a landing: first he rides again (s)
  top:.20};                // over a swell that lifted him faster than this (m/s) a little spray comes off the board
/** His height over the swell. The water pushes him up as hard as it must, but down he only falls: over a crest he gets light, behind a steep front he drops.
 *  step(dt, want): want is how high he would lie on the water just now. y: how high he is, v: how fast he rises (m/s), up: how far he is out of the water, hit: 0 to 1, how hard he has just met it; top: 0 to 1, he is just over a swell, and how quickly it lifted him; a: what his knees feel (m/s²) */
export function createHeave(){const s={y:0,v:0,up:0,hit:0,top:0,a:0,climb:0,was:null,rest:0,
  start(y,v=0){s.y=y;s.v=v;s.was=null;s.up=s.hit=s.top=s.a=s.climb=0;s.rest=.3},
  step(dt,want){const K=HEAVE,v0=s.v;s.hit=s.top=0;if(dt<=0)return s;s.rest-=dt;const w=s.was===null||Math.abs(want-s.was)>1.5?0:(want-s.was)/dt;if(s.was===null||Math.abs(want-s.was)>1.5)s.y=want;s.was=want;const meets=w-s.v,near=s.y-want<.03;
    if(near&&meets>K.hit&&s.rest<0){s.hit=clamp((meets-K.hit)/K.hard,.05,1);s.rest=K.pause}
    for(let n=Math.ceil(dt*120),q=dt/n;n-->0;){s.v+=max(-9.81,K.stiff*K.stiff*(want-s.y)+2*K.damp*K.stiff*(w-s.v))*q;s.y+=s.v*q}
    // never under the water by more than a board sinks in, and never thrown higher than a wave can
    if(s.y<want-.14){s.y=want-.14;s.v=max(s.v,w*.7)}s.v=min(s.v,3.2);s.up=max(0,s.y-want);s.a=clamp((s.v-v0)/dt,-9.81,25);
    s.climb=max(s.climb,s.v);if(s.v<=0){if(s.climb>K.top&&s.rest<0){s.top=clamp((s.climb-K.top)/1.3,.12,1);s.rest=K.pause}s.climb=0}return s}};
  return s}
