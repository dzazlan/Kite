// THE ASSISTED LAUNCH. A kite that has come down on land does not get up by itself as it does in the water: a helper stands it up and holds it, and the rider launches it from the edge of the wind.
// The steps are those of a real beach. He is not shown how the kite is fetched: a moment after it came down the helper stands there and holds it on its side by the middle of its front tube, one tip straight up, the nose
// into the wind; the rider stands before him with slack lines, his board on the sand beside him. The rest is the player's: with the board's stick he walks back up the wind until the lines are tight. Then he gives a thumbs
// up by himself; and with the upper end of the bar the player flies the kite up out of the helper's hands, as slowly as he likes,
// along the edge to about 10 or 2 o'clock. No drawing in here. Test: node --test tests/landlaunch.test.mjs
import {out,lead,WING_R} from './world/player/shape.js';
const {sin,cos,abs,min,max,sign,hypot,atan2,PI,exp}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)},wrap=a=>atan2(sin(a),cos(a)),dir=h=>[sin(h),0,-cos(h)];
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=v=>{const l=hypot(...v)||1;return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// ---- to be tuned
export const AID={
  edge:1.38,             // where the kite is held: so far round from straight down the wind (1.57 is a right angle). It is where a kite hangs at the edge of the window
  back:1.7,step:1.0,     // m he has to walk back until the lines are tight, and how quickly (m/s)
  look:.3,thumb:1.15,    // s he looks along the lines, and holds his thumb up
  climb:.62,to:1.0,      // rad/s the kite climbs with the bar pulled all the way, and where it is his again: 1.05 is 10 or 2 o'clock
  lay:1.15,away:1.3,     // s to take the board up again; m/s the helper steps back
  walk:3.6,carry:1.5,    // m/s, for choosing a place that is near
  reach:[1.28,1.66],     // how high the helper's two hands hold the front tube (m)
  stand:.47,             // how far up the wind of the tube he stands (m)
};
/** the kite's size: how many times larger it is than the shape in kite.js */
export const scaleOf=size=>1.3*Math.sqrt((size||9)/9);
/** three columns to the way one is turned to the other, as a turn about one axis; t of it */
export function turned(A,B,t){if(t<=0)return A;if(t>=1)return B;const R=[0,1,2].map(r=>[0,1,2].map(c=>A[0][r]*B[0][c]+A[1][r]*B[1][c]+A[2][r]*B[2][c])),tr=R[0][0]+R[1][1]+R[2][2],a=Math.acos(clamp((tr-1)/2,-1,1));   // B = R^T * A
  if(a<1e-4)return B;let u=[R[1][2]-R[2][1],R[2][0]-R[0][2],R[0][1]-R[1][0]];if(hypot(...u)<1e-3){u=[R[0][0],R[1][1],R[2][2]].map(d=>Math.sqrt(max(0,(d+1)/2)));const k=u.indexOf(max(...u));u=u.map((v,i)=>i===k?v:v*(sign(R[k][i]+R[i][k])||1))}u=unit(u);
  const c=cos(a*t),s=sin(a*t),spin=v=>{const d=dot(u,v)*(1-c),x=cross(u,v);return[0,1,2].map(i=>v[i]*c+x[i]*s+u[i]*d)};return A.map(spin)}
/** how the kite is held: to: the wind, s: 1 or -1, the rider has it on his right or left. Columns: across (straight up and down), away from the rider, nose (up the wind) */
export function heldFrame(to,s){const D=add(dir(to).map(v=>v*cos(AID.edge)),dir(to+PI/2),s*sin(AID.edge)),n=unit(add(dir(to).map(v=>-v),D,dot(dir(to),D)));return[cross(D,n),D,n]}
/** a place on the front tube of a kite in frame F at p. a: from tip (-1) to tip (1) */
export const onTube=(F,p,k,a)=>{const q=out(a),x=q[0]*WING_R,y=q[1]*WING_R-WING_R,z=lead(a);return add(add(add(p,F[0],x*k),F[1],y*k),F[2],z*k)};
/** which place on the tube is so high over the ground (from the middle down) */
export const tubeAt=(F,p,k,high)=>{const low=F[0][1]>0?-1:1;let a=0;for(let i=0;i<40;i++){if(onTube(F,p,k,a*low)[1]<=high)break;a+=.02}return a*low};
/** how high the middle of a kite on its side is: the lower tip stands on the sand */
export const middle=k=>WING_R*k+.06;

export function createAssist(t,say=()=>{}){
  const solid=(X,Y,Z)=>(t.solid||t.hit)(X,Y,Z);   // trees and houses too, where the game knows them
  /** the trees round a place, each with how far its leaves reach; asked for once and kept while one looks about there */
  let wood={X:1e9,Z:0,R:0,list:[]};const trees=(X,Z,R=70)=>{if(hypot(X-wood.X,Z-wood.Z)>1||wood.R<R||!wood.list.length)wood={X,Z,R,list:t.plants?t.plants(X,Z,R).map(p=>({x:p.x,z:p.z,r:2.3*p.size})).concat((t.stones?.(X,Z,R)||[]).map(p=>({x:p.x,z:p.z,r:p.size*1.1,stone:1}))):[]};return wood.list};
  /** how deep a place is under trees: 0 in the open, 1 beside a stem. room: as much free sand one would like round it (m) */
  const under=(X,Z,room=2,list=trees(X,Z,24))=>{let u=0;for(const p of list){const d=hypot(p.x-X,p.z-Z)-p.r;if(d<room)u=max(u,1-max(0,d)/room)}return u};
  /** 1 when a stone lies on the straight way */
  const stony=(list,a,b)=>{const x=b[0]-a[0],z=b[1]-a[1],l=x*x+z*z||1;return list.some(p=>{if(!p.stone)return false;const u=clamp(((p.x-a[0])*x+(p.z-a[1])*z)/l);return hypot(p.x-a[0]-x*u,p.z-a[1]-z*u)<p.r+.4})?1:0};
  const G=(X,Z)=>{const q=t.at(X,Z);return{y:max(q.y??0,-1),sd:q.sd,depth:q.depth||0,veg:q.veg||0,calm:q.calm!==false}};
  const stands=(X,Z,deep)=>{const q=G(X,Z);return q.calm&&q.depth<deep&&!(q.veg>.4)&&!solid(X,q.y+1,Z)?q:null};
  const free=(a,b,ya,yb,n=12)=>{for(let i=1;i<n;i++){const k=i/n,X=mix(a[0],b[0],k),Z=mix(a[1],b[1],k),y=mix(ya,yb,k);if(solid(X,y,Z)||G(X,Z).y>y-.25)return false}return true};
  // nothing in the way round a place in the air, r metres to every side
  const clear=(X,Y,Z,r)=>{for(const[x,y,z]of[[0,0,0],[r,0,0],[-r,0,0],[0,0,r],[0,0,-r],[0,r,0],[0,-r*.7,0]])if(solid(X+x,Y+y,Z+z))return false;return true};
  /** where the kite is launched from, given where it lies. {s, K, A}: the side, and the places of kite and rider, or null where there is no room for it */
  function plan(r,lies){const[to]=t.wind(),L=r.line||22,k=scaleOf(r.size),near=trees(lies[0],lies[1]),all=[];
    for(const s of[1,-1]){const F=heldFrame(to,s),D=F[1];for(const d of[0,3.5,7,10.5,14,18])for(let i=0;i<(d?10:1);i++){const a=i/10*PI*2,K=[lies[0]+sin(a)*d,lies[1]-cos(a)*d],A=[K[0]-D[0]*L,K[1]-D[2]*L];all.push({s,K,A,F,cost:hypot(A[0]-r.X,A[1]-r.Z)/AID.walk+(d/AID.carry+3.5)*.9+14*under(K[0],K[1],3.5,near)+8*under(A[0],A[1],2,near)+4*under((K[0]+A[0])/2,(K[1]+A[1])/2,1,near)+9*stony(near,K,A)+6*stony(near,[r.X,r.Z],A)})}}
    for(const c of all)c.cost+=14*clamp(G(...c.A).depth/.5)+5*clamp(G(...c.K).depth/.4);   // rather on dry sand than in the water
    all.sort((a,b)=>a.cost-b.cost);
    let tried=0;for(const c of all){const q=stands(c.K[0],c.K[1],.45),p=q&&stands(c.A[0],c.A[1],.55);if(!p)continue;const y=q.y+middle(k),up=(a,h)=>{const e=c.F[1];return[c.A[0]+e[0]*L*sin(a),p.y+1.1+L*cos(a),c.A[1]+e[2]*L*sin(a)]};
      if(abs(q.y-p.y)>2.5||++tried>90||!clear(c.K[0],y,c.K[1],1.5*k)||!free(c.K,c.A,y-.2,p.y+1.1))continue;
      let ok=true;for(const a of[1.38,1.22,AID.to,.7]){const[X,Y,Z]=up(a);if(ok&&!clear(X,Y,Z,1.9*k))ok=false}
      for(const n of[[1,0],[-1,0],[0,1],[0,-1]])if(G(c.K[0]+n[0]*1.6,c.K[1]+n[1]*1.6).veg>.4)ok=false;
      if(ok)return c}
    return null}
  // a body turns no faster than it can
  const toward=(d,k,dt)=>clamp(wrap(d)*k,-4,4)*min(dt,.05);
  const body=(X,Z,h)=>({X,Z,y:G(X,Z).y,h,gait:0,speed:0,hands:[null,null],grip:0,bend:0,look:null,on:1});
  /** one step towards a place; true when there. back: he goes backwards */
  const go=(b,to,v,dt,{near=.06,back=false,face=null}={})=>{const x=to[0]-b.X,z=to[1]-b.Z,d=hypot(x,z);if(d<=near||d<v*dt){b.speed+=(0-b.speed)*min(1,dt*9);if(face!==null)b.h+=toward(face-b.h,6,dt);return true}
    const u=min(v,d*2.6+.35),q=b.speed+=(u-b.speed)*min(1,dt*5),s=min(d,q*dt);b.X+=x/d*s;b.Z+=z/d*s;const h=atan2(x,-z)+(back?PI:0);b.h+=toward((face!==null&&(back||d<1)?face:h)-b.h,7,dt);b.gait+=(back?-1:1)*dt*(2.6+1.9*min(q,3.4));return false};
  const heldAt=(a,X,Z)=>({F:a.F,p:[X,G(X,Z).y+middle(a.k),Z]});
  // where the helper stands for a kite at p: up the wind of the tube, a little to its outer side, so that he sees past it to the rider
  const post=(a,P)=>{const g=onTube(P.F,P.p,a.k,tubeAt(P.F,P.p,a.k,P.p[1]-middle(a.k)+1.45)),n=dir(a.to);return[g[0]-n[0]*AID.stand+a.F[1][0]*.10,g[2]-n[2]*AID.stand+a.F[1][2]*.10]};
  const grab=(a,P)=>{const y=P.p[1]-middle(a.k);return AID.reach.map(h=>{const s=tubeAt(P.F,P.p,a.k,y+h),g=onTube(P.F,P.p,a.k,s),r_=.16*a.k/1.3;return add(add(g,P.F[1],-.09*a.k),P.F[2],r_*.55)})};
  const where=r=>{const D=unit([r.D?.[0]||0,0,r.D?.[2]||-1]),L=r.line||22;return[r.X+D[0]*L,r.Z+D[2]*L]};
  // his place, by how far he has gone back: 0 with slack lines, 1 with tight ones
  const spot=(a,b)=>[a.A[0]-a.away[0]*AID.back*(1-b),a.A[1]-a.away[2]*AID.back*(1-b)];

  /** the kite lies on land: gives the launch that begins, everybody in his place, or null when there is no room for one. c: the plan, if it is made already */
  function begin(r,c=plan(r,where(r))){if(!c)return null;const[to]=t.wind(),k=scaleOf(r.size),face=atan2(c.K[0]-c.A[0],-(c.K[1]-c.A[1])),f=dir(face),W=dir(to),
      a={...c,to,W,k,face,away:unit([-f[0]-W[0]*.35,0,-f[2]-W[2]*.35]),b:0,t:0,age:0,help:'hold',ht:0,me:'back',mt:0,lies:c.K,up:0,hold:1,limp:.06,luff:.85,slack:1,bend:0,down:r.lost?0:1,thumb:0,loop:0,board:!r.lost,free:false};
    a.pose=heldAt(a,c.K[0],c.K[1]);a.last=a.pose;const q=post(a,a.pose),p=spot(a,0);a.helper={X:q[0],Z:q[1],y:G(...q).y,h:to,gait:0,speed:0,hands:grab(a,a.pose),grip:1,bend:0,look:[p[0],1.6,p[1]]};
    a.me_={X:p[0],Z:p[1],h:face,gait:0,speed:0};if(a.board)a.laid=lay({...a.me_,X:a.A[0],Z:a.A[1]});r.X=p[0];r.Z=p[1];r.walkH=face;r.gy=G(...p).y;r.y=r.gy;r.speed=0;r.aid=a;say(r,'aid',{step:'back',side:a.s});return a}

  /** moves everybody on. Gives what the kite does now: 'held', 'climb', 'fly' (it is his again, he only takes up his board) or 'done' */
  function step(r,dt){const a=r.aid,H=a.helper,M=a.me_,I=r.in||{};a.age+=dt;a.ht+=dt;a.mt+=dt;if(a.free)a.t+=dt;const next=(who,s)=>{if(who==='h'){a.help=s;a.ht=0}else{a.me=s;a.mt=0}};
    // ---- the helper
    if(a.help==='hold'){a.pose=heldAt(a,a.K[0],a.K[1]);H.h+=toward(a.to-H.h,6,dt);H.speed=0;
      // the cloth flaps while the lines are slack, and fills as they come tight
      const right=sst(.55,1,a.b);a.luff+=(mix(.85,.12,right)-a.luff)*min(1,dt*3);a.limp+=(mix(.07,0,right)-a.limp)*min(1,dt*3);a.pose.p=add(a.pose.p,a.F[1],.018*sin(a.age*2.1)+.010*sin(a.age*5.3));a.last=a.pose}
    else if(a.help==='open'){H.grip=max(0,H.grip-dt*4);if(a.ht>.3){next('h','away');const n=dir(a.to);H.to=[H.X-n[0]*2.1+a.F[1][0]*.5,H.Z-n[2]*2.1+a.F[1][2]*.5];H.face=a.to+a.s*.5}}
    else if(a.help==='away'){if(go(H,H.to,AID.away,dt,{back:true,face:H.face}))next('h','watch')}
    else H.speed*=.85;
    H.look=a.free&&a.kite?a.kite:[r.X,(r.gy||0)+1.5,r.Z];H.hands=H.grip>0?grab(a,a.last):[null,null];H.y=G(H.X,H.Z).y;
    // ---- the rider
    if(a.me==='back'){const W=I.walk||[0,0],v=clamp(W[0]*a.away[0]+W[1]*a.away[2],-.7,1),b=clamp(a.b+(abs(v)<.15?0:v)*AID.step/AID.back*dt),moved=b-a.b;a.b=b;[M.X,M.Z]=spot(a,b);M.speed+=(abs(moved)*AID.back/max(dt,1e-3)-M.speed)*min(1,dt*9);if(moved)M.gait-=sign(moved)*dt*(2.6+1.9*M.speed);a.slack=1-sst(0,1,b);
      if(b>=.995){a.b=1;a.slack=0;next('m','look')}}
    else if(a.me==='look'){if(a.mt>AID.look){next('m','thumb');say(r,'aid',{step:'thumb',side:a.s})}}
    else if(a.me==='thumb'){a.thumb=sst(0,.3,a.mt/AID.thumb)*(1-sst(.85,1.1,a.mt/AID.thumb));if(a.mt>AID.thumb*1.1){a.thumb=0;next('m','ready');say(r,'aid',{step:'ready',side:a.s})}}
    else if(a.me==='take'){const k=a.mt/AID.lay;a.bend=sst(0,.45,k)*(1-sst(.55,1,k));a.down=1-sst(.42,.92,k);if(k>=1){a.down=0;a.bend=0;next('m','end')}}
    // the bar. Its upper end lifts the kite out of the helper's hands; let go, it stays where it is
    const x=clamp(-(I.x||0)*a.s,-.6,1),pull=abs(x)<.1?0:x;
    if(a.me==='ready'||a.me==='fly'){if(!a.free&&pull>0){a.free=true;a.t=0;next('m','fly');next('h','open');say(r,'aid',{step:'go',side:a.s})}
      if(a.free){a.rate=(a.rate||0)+(pull*AID.climb/(1.5-AID.to)-(a.rate||0))*min(1,dt*3.5);a.up=clamp(a.up+a.rate*dt);if(a.up>=1){say(r,'aid',{step:'done',side:a.s});next('m',a.board?'take':'end')}}}
    M.h+=toward(a.face-M.h,5,dt);if(a.me!=='back')M.speed*=.8;
    r.X=M.X;r.Z=M.Z;r.walkH=M.h;r.gait=M.gait;r.speed=abs(M.speed);r.gy=G(r.X,r.Z).y;r.vx=r.vz=0;
    if(!a.free)return'held';
    a.hold=1-sst(.05,.85,a.t);return a.me==='end'?'done':a.me==='take'?'fly':'climb'}
  const lay=M=>{const l=dir(M.h-PI/2),f=dir(M.h),X=M.X+l[0]*.62+f[0]*.30,Z=M.Z+l[2]*.62+f[2]*.30;return{X,Z,y:G(X,Z).y+.055,h:M.h}};
  /** puts an end to it: the kite flies, and everybody is where he would be then */
  const skip=r=>{const a=r.aid;if(!a)return;[r.X,r.Z]=a.A;const H=a.helper;if(!a.free){H.X-=a.W[0]*2;H.Z-=a.W[2]*2;H.y=G(H.X,H.Z).y}H.grip=0;H.hands=[null,null];H.speed=0;a.help='watch';a.me='end';a.free=true;a.up=1;a.hold=0;a.bend=a.down=a.thumb=a.slack=0;a.t=99;r.gy=G(r.X,r.Z).y};
  /** he who has helped stays on the beach and looks after the kite, until the rider is far away */
  const idle=(r,dt)=>{const m=r.mate;if(!m)return;const far=hypot(m.X-r.X,m.Z-r.Z);if(far>70){r.mate=null;return}m.speed*=.85;m.grip=0;m.hands=[null,null];m.look=r.D?[r.X+r.D[0]*(r.line||22),(r.y||0)+r.D[1]*(r.line||22),r.Z+r.D[2]*(r.line||22)]:null;const h=atan2(r.X-m.X,-(r.Z-m.Z));if(abs(wrap(h-m.h))>.5)m.h+=wrap(h-m.h)*min(1,dt*1.2)};
  return{plan,where,begin,clear,under,rocky:(a,b)=>stony(trees(a[0],a[1]),a,b),step,skip,idle}}
