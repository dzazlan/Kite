// Everybody who is online, in one open lagoon: names, places, and what goes from one game to the other. No drawing in it; world/kitesurfers.js draws those who are near.
// The games talk directly to each other (WebRTC, lib/trystero.min.js). Public relays only bring them together. Nothing that comes in is trusted: every number and every name is checked.
export const PROTOCOL=2,MOST=16,RATE=1/15,DELAY=.14,NEAR=900,TELL=1.5,GONE=60;
const PI=Math.PI,KINDS=['kite','ski','tow','drone','menu'];
/** a name as it may be shown: letters and numbers of any script, at most 14 signs; null if nothing is left */
export const cleanName=t=>{const n=String(t??'').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._-]/gu,'').replace(/\s+/g,' ').trim();const c=[...n].slice(0,14).join('').trim();return /[\p{L}\p{N}]/u.test(c)?c:null};
/** the same chance for everybody on the same day, so that all ride in one wind */
export const dice=day=>{let s=(day*48271+11)%2147483647;return()=>(s=s*48271%2147483647)/2147483647};

// ---------- one rider as numbers: [name, least, most, kind]. kind: undefined flows from one to the next, 'a' an angle, 'j' flows but may jump back by whole turns, 's' only switches
const F=[['X',-9e4,0],['Z',-2.7e5,0],['dy',-5,60],['head',-1e3,1e3,'a'],['u',-30,30],['D0',-1,1],['D1',-1,1],['D2',-1,1],['f0',-1,1],['f1',-1,1],['f2',-1,1],
  ['lean',-2,2],['hp',0,1.2],['edge',-2,2],['face',-4,4],['look',-4,4],['steer',-1.5,1.5],['free',0,1],['grab',0,1],['pitch',-2,2],['roll',-2,2],['rx',-60,60,'j'],['ry',-60,60,'j'],['squat',-2,2],['th',-1,1],['bo',0,1],
  ['size',5,20,'s'],['side',-1,1,'s'],['mode',0,8,'s'],['flags',0,63,'s'],['gk',0,5,'s']];
const MODES=['ride','turn','off','load','air','sit','wipe','walk'],GRABS=['tail','indy','melon','mute','stale','nose'],X0=-26000,Z0=-217000,num=v=>Number.isFinite(v)?v:0;
/** r: the player's rider, head: which way his board points, sea: height of the water under him */
export function pack(r,{head,sea,t,paused=false}){const D=r.D||[0,1,0],k=r.kf||[0,0,-1];
  const o={X:r.X,Z:r.Z,dy:r.y-sea,head,u:r.u,D0:D[0],D1:D[1],D2:D[2],f0:k[0],f1:k[1],f2:k[2],lean:r.lean,hp:r.hp,edge:r.edge,face:r.face,look:r.look,steer:r.steer,free:r.free,grab:r.grab,pitch:r.pitch,roll:r.roll,rx:r.rx,ry:r.ry,squat:r.squat,th:r.th,bo:r.bo,
    size:r.size||9,side:r.side,mode:Math.max(0,MODES.indexOf(r.mode)),flags:(r.air?1:0)|(r.kd||r.released?2:0)|(r.lost?4:0)|(paused?8:0),gk:Math.max(0,GRABS.indexOf(r.gk))};
  const a=new Float32Array(F.length+1);a[0]=t%86400;F.forEach(([n],i)=>a[i+1]=n==='X'?o.X-X0:n==='Z'?o.Z-Z0:num(o[n]));return a}
/** the numbers back, or null if they are not a rider */
export function unpack(b){if(!(b instanceof Uint8Array)||b.byteLength!==(F.length+1)*4)return null;const a=new Float32Array(b.slice().buffer),o={t:a[0]};if(!a.every(Number.isFinite))return null;
  F.forEach(([n,lo,hi],i)=>{const v=a[i+1]+(n==='X'?X0:n==='Z'?Z0:0);o[n]=Math.min(hi,Math.max(lo,v))});return o}
const unit=(x,y,z)=>{const l=Math.hypot(x,y,z);return l>1e-4?[x/l,y/l,z/l]:[0,1,0]},turn=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;
/** between two of them, f from 0 to 1 */
export function between(a,b,f){const o={};for(const[n,,,k]of F){const p=a[n],q=b[n];o[n]=k==='s'?(f<.5?p:q):k==='a'?turn(p,q,f):k==='j'&&Math.abs(q-p)>PI?q:p+(q-p)*f}return o}
/** as world/kitesurfers.js wants it */
export const shape=o=>({X:o.X,Z:o.Z,dy:o.dy,head:o.head,u:o.u,D:unit(o.D0,o.D1,o.D2),kf:unit(o.f0,o.f1,o.f2),lean:o.lean,hp:o.hp,edge:o.edge,face:o.face,look:o.look,steer:o.steer,free:o.free,grab:o.grab,pitch:o.pitch,roll:o.roll,rx:o.rx,ry:o.ry,squat:o.squat,th:o.th,bo:o.bo,size:o.size,side:o.side<0?-1:1,
  mode:MODES[Math.round(o.mode)]||'ride',gk:GRABS[Math.round(o.gk)]||'tail',air:o.flags&1?1:0,kd:!!(o.flags&2),lost:!!(o.flags&4),paused:!!(o.flags&8)});

/** What came from one friend. The net is uneven, so he is shown a moment late, between the last two that are there. Clocks differ: the quickest one that came says by how much */
export function createTrack(){let list=[],lag=null,last=-1e9;return{
  push(o,now){if(list.length&&o.t<=list[list.length-1].t){if(o.t>list[list.length-1].t-60)return;list=[];lag=null}   // older than the last: late. Much older: his clock went round at midnight, or he started again
    const d=now-o.t;lag=lag===null||Math.abs(d-lag)>3?d:Math.min(d,lag+.0005);list.push(o);if(list.length>40)list.shift();last=now},
  /** seconds since he was last heard of */
  age:now=>now-last,
  at(now){if(!list.length)return null;const t=now-lag-DELAY;let i=list.length-1;while(i>0&&list[i].t>t)i--;const a=list[i],b=list[i+1];if(i>4)list.splice(0,i-2);
    if(b)return shape(between(a,b,Math.min(1,Math.max(0,(t-a.t)/(b.t-a.t)))));
    // nothing newer: he goes on the same way for a third of a second, then he waits
    const e=Math.min(.35,Math.max(0,t-a.t)),s=shape(a),go=s.paused?0:e;s.X+=Math.sin(s.head)*s.u*go;s.Z-=Math.cos(s.head)*s.u*go;return s}}}

// ---------- who is there
/** what somebody told of himself, or null */
export function cleanWho(m,b){if(!m||typeof m!=='object'||m.v!==PROTOCOL)return null;const n=cleanName(m.n),ok=(v,a,c)=>typeof v==='number'&&v>=a&&v<=c;if(!n||!KINDS.includes(m.k)||!ok(m.X,b.X0,b.X1)||!ok(m.Z,b.Z0,b.Z1)||!ok(m.h,-1e3,1e3))return null;return{name:n,kind:m.k,X:m.X,Z:m.Z,h:m.h}}

/** join: joinRoom of Trystero. lagoon: 1, or the next one when that is full. on: {people(), came(name), left(name), full(), trouble(text)} */
export function createOnline({join,name,bounds,relays,on,lagoon=1,clock=()=>performance.now()/1000}){
  const room=join({appId:'dzazlan.github.io/Kite/online',identity:'none',maxUsers:MOST,relayConfig:{warnOnRelayFailure:false,...relays&&{urls:relays}}},'lagoon-'+lagoon);
  const move=room.makeAction('move'),say=room.makeAction('who'),all=new Map(),hidden=new Set();let wait=0,told=0,mine=null,shut=false;
  const tell=target=>{if(mine)say.send({v:PROTOCOL,n:name,...mine},target&&{target}).catch(()=>{})},shown=()=>[...all].filter(([id,p])=>p.name&&!hidden.has(id)&&clock()-p.heard<GONE);
  room.onPeerJoin(({peerId})=>{if(shut)return;all.set(peerId,{track:createTrack(),heard:clock()});tell(peerId)});
  room.onPeerLeave(({peerId})=>{if(shut)return;const p=all.get(peerId);all.delete(peerId);if(p?.name&&!hidden.has(peerId))on.left(p.name);on.people()});
  room.onError(e=>{if(shut)return;if(e.code==='room-full'&&!all.size)on.full();else if(e.code==='relay-failed')on.trouble('No connection to the meeting point. Check the internet and try again.')});
  move.onMessage((b,{peerId})=>{const o=unpack(b);if(o)all.get(peerId)?.track.push(o,clock())});
  say.onMessage((m,{peerId})=>{const p=all.get(peerId),w=cleanWho(m,bounds);if(!p||!w)return;const first=!p.name;Object.assign(p,w,first?{}:{name:p.name},{heard:clock()});if(first&&!hidden.has(peerId))on.came(p.name);on.people()});
  return{name,lagoon,get count(){return shown().length},
    /** one picture. at: {k: what he does, X, Z, h}. me: his rider while he kites */
    step(dt,at,me,{head=0,sea=0,paused=false}={}){const was=mine;mine=at;if((told-=dt)<=0||was?.k!==at.k){told=TELL;tell()}
      if((wait-=dt)>0||!me)return;const near=[...all].filter(([,p])=>p.name&&Math.hypot(p.X-at.X,p.Z-at.Z)<NEAR).map(([id])=>id);if(!near.length)return;wait=Math.max(0,wait+(paused?.5:RATE));move.send(pack(me,{head,sea,t:clock()+1,paused}),{target:near}).catch(()=>{})},
    /** everybody, nearest to (X,Z) first: {id, name, kind, X, Z, h, away, body}. body: how he stands just now, when he kites near by */
    people(X,Z){const now=clock();return shown().map(([id,p])=>{const body=p.kind==='kite'&&p.track.age(now)<8?p.track.at(now):null,x=body?body.X:p.X,z=body?body.Z:p.Z;return{id,name:p.name,kind:p.kind,X:x,Z:z,h:p.h,body,away:Math.hypot(x-X,z-Z)}}).sort((a,b)=>a.away-b.away)},
    hide(id){hidden.add(id);on.people()},
    leave(){shut=true;all.clear();return room.leave()?.catch?.(()=>{})}}}
