import {cleanPoints} from './board.js';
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
// ---------- the jet ski, the wakeboarder with the ski that tows him, and the drone: other numbers, more of them, the same way. In dy the drone tells its height over the sea
const C=[['on',0,2,'s'],['X',-9e4,0],['Z',-2.7e5,0],['dy',-5,600],['h',-1e3,1e3,'a'],['pitch',-1,1],['roll',-1,1],['u',-45,45],['slip',-45,45],['steer',-1,1],['gas',0,1],['turn',-6,6],['air',0,9],
  ['f0',-1,1],['f1',-1,1],['f2',-1,1],['u0',-1,1],['u1',-1,1],['u2',-1,1],
  ['rX',-9e4,0],['rZ',-2.7e5,0],['ry',-3,30],['rh',-1e3,1e3,'a'],['side',-1,1,'s'],['lean',-1.5,1.5],['knees',-.1,1.1],['sq',0,1],['fx',-60,60,'j'],['fy',-60,60,'j'],['axis',0,1,'s'],['act',0,5,'s'],['grab',0,1],['pull',0,20],['hold',0,1,'s'],['rise',0,1],['along',-2,2],['wy',-12,12],['vy',-15,15]];
const CRAFTS=['ski','tow','drone'],ACTS=['ready','start','ride','air','fall','swim'],BASE={X:-26000,rX:-26000,Z:-217000,rZ:-217000};
const MODES=['ride','turn','off','load','air','sit','wipe','walk'],GRABS=['tail','indy','melon','mute','stale','nose'],num=v=>Number.isFinite(v)?v:0,write=(S,o,t)=>{const a=new Float32Array(S.length+1);a[0]=t%86400;S.forEach(([n],i)=>a[i+1]=num(o[n]-(BASE[n]||0)));return a};
/** r: the player's rider, head: which way his board points, sea: height of the water under him */
export function pack(r,{head,sea,t,paused=false}){const D=r.D||[0,1,0],k=r.kf||[0,0,-1];
  const o={X:r.X,Z:r.Z,dy:r.y-sea,head,u:r.u,D0:D[0],D1:D[1],D2:D[2],f0:k[0],f1:k[1],f2:k[2],lean:r.lean,hp:r.hp,edge:r.edge,face:r.face,look:r.look,steer:r.steer,free:r.free,grab:r.grab,pitch:r.pitch,roll:r.roll,rx:r.rx,ry:r.ry,squat:r.squat,th:r.th,bo:r.bo,
    size:r.size||9,side:r.side,mode:Math.max(0,MODES.indexOf(r.mode)),flags:(r.air?1:0)|(r.kd||r.released?2:0)|(r.lost?4:0)|(paused?8:0),gk:Math.max(0,GRABS.indexOf(r.gk))};
  // in the water without his board: four numbers mean something else, and flag 16 says so. How far he is pulled out, how flat he lies, whether he is on his side; and he goes where the kite drags him, not where a board points
  if(r.lost&&r.mode==='sit'){const v=Math.hypot(r.dx||0,r.dz||0);Object.assign(o,{grab:r.hoist||0,free:r.swim||0,edge:r.fin||0,u:v,flags:o.flags|16});if(v>.2)o.head=Math.atan2(r.dx,-r.dz)}
  return write(F,o,t)}
/** on: 'ski', 'tow' or 'drone'. m: the ski, the wakeboarder or the drone as the game moves it, sea: height of the water under the ski */
export function packCraft(on,m,{sea=0,t}){const k={on:CRAFTS.indexOf(on)};if(on==='drone'){const s=Math.sin(m.h),c=Math.cos(m.h);return write(C,{...k,X:m.X,Z:m.Z,dy:m.Y,h:m.h,u:s*m.vx-c*m.vz,slip:c*m.vx+s*m.vz,f0:m.f[0],f1:m.f[1],f2:m.f[2],u0:m.u[0],u1:m.u[1],u2:m.u[2],rX:m.X,rZ:m.Z},t)}
  const s=on==='tow'?m.ski:m;Object.assign(k,{X:s.X,Z:s.Z,dy:s.y-sea,h:s.h,pitch:s.pitch,roll:s.roll,u:s.u,slip:s.slip,steer:s.steer,gas:s.gas,turn:s.turn,air:s.air,rX:s.X,rZ:s.Z});
  return write(C,on==='tow'?{...k,rX:m.X,rZ:m.Z,ry:m.y,rh:m.h,side:m.side,lean:m.lean,knees:m.knees,sq:m.sq||0,fx:m.rx,fy:m.ry,axis:m.flip?.axis==='along'?1:0,act:Math.max(0,ACTS.indexOf(m.mode)),grab:m.grab,pull:m.pull,hold:m.hold?1:0,rise:m.rise,along:m.along||0,wy:m.wy,vy:m.vy}:k,t)}
/** the numbers back, or null if they are not a rider */
export function unpack(b){const S=b instanceof Uint8Array&&[F,C].find(S=>b.byteLength===(S.length+1)*4);if(!S)return null;const a=new Float32Array(b.slice().buffer),o={t:a[0]};if(!a.every(Number.isFinite))return null;
  S.forEach(([n,lo,hi],i)=>{o[n]=Math.min(hi,Math.max(lo,a[i+1]+(BASE[n]||0)))});o.S=S;return o}
const unit=(x,y,z)=>{const l=Math.hypot(x,y,z);return l>1e-4?[x/l,y/l,z/l]:[0,1,0]},turn=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;
/** between two of them, f from 0 to 1 */
export function between(a,b,f){const o={S:a.S};for(const[n,,,k]of a.S||F){const p=a[n],q=b[n];o[n]=k==='s'?(f<.5?p:q):k==='a'?turn(p,q,f):k==='j'&&Math.abs(q-p)>PI?q:p+(q-p)*f}return o}
/** as world/kitesurfers.js wants it */
export const shape=o=>{if(o.S===C)return craftOf(o);const s=kiter(o);if(o.flags&16&&s.mode==='sit'){s.adrift={hoist:o.grab,swim:o.free,fin:Math.min(1,Math.max(0,o.edge))};s.grab=s.free=s.edge=0}else s.adrift=null;return s};
const kiter=o=>({on:'kite',X:o.X,Z:o.Z,dy:o.dy,head:o.head,u:o.u,D:unit(o.D0,o.D1,o.D2),kf:unit(o.f0,o.f1,o.f2),lean:o.lean,hp:o.hp,edge:o.edge,face:o.face,look:o.look,steer:o.steer,free:o.free,grab:o.grab,pitch:o.pitch,roll:o.roll,rx:o.rx,ry:o.ry,squat:o.squat,th:o.th,bo:o.bo,size:o.size,side:o.side<0?-1:1,
  mode:MODES[Math.round(o.mode)]||'ride',gk:GRABS[Math.round(o.gk)]||'tail',air:o.flags&1?1:0,kd:!!(o.flags&2),lost:!!(o.flags&4),paused:!!(o.flags&8)});

const craftOf=o=>{const s=Math.sin(o.h),c=Math.cos(o.h),vx=s*o.u+c*o.slip,vz=-c*o.u+s*o.slip,on=CRAFTS[Math.round(o.on)];return{on,X:o.X,Z:o.Z,dy:o.dy,h:o.h,vx,vz,speed:Math.hypot(vx,vz),pitch:o.pitch,roll:o.roll,u:o.u,slip:o.slip,steer:o.steer,gas:o.gas,turn:o.turn,air:o.air,f:unit(o.f0,o.f1,o.f2),up:unit(o.u0,o.u1,o.u2),
  rider:on==='tow'?{X:o.rX,Z:o.rZ,y:o.ry,h:o.rh,side:o.side<0?-1:1,lean:o.lean,knees:o.knees,sq:o.sq,rx:o.fx,ry:o.fy,flip:{axis:o.axis?'along':'across'},mode:ACTS[Math.round(o.act)],grab:o.grab,pull:o.pull,hold:o.hold>=.5,rise:o.rise,along:o.along,wy:o.wy,vy:o.vy,vx,vz,speed:Math.hypot(vx,vz)}:null}};

/** What came from one friend. The net is uneven, so he is shown a moment late, between the last two that are there. Clocks differ: the quickest one that came says by how much */
export function createTrack(){let list=[],lag=null,last=-1e9;return{
  push(o,now){const e=list[list.length-1];if(e&&(e.S!==o.S||e.on!==o.on)){list=[];lag=null}   // he changed from one thing to another
    if(list.length&&o.t<=list[list.length-1].t){if(o.t>list[list.length-1].t-60)return;list=[];lag=null}   // older than the last: late. Much older: his clock went round at midnight, or he started again
    const d=now-o.t;lag=lag===null||Math.abs(d-lag)>3?d:Math.min(d,lag+.0005);list.push(o);if(list.length>40)list.shift();last=now},
  /** seconds since he was last heard of */
  age:now=>now-last,
  at(now){if(!list.length)return null;const t=now-lag-DELAY;let i=list.length-1;while(i>0&&list[i].t>t)i--;const a=list[i],b=list[i+1];if(i>4)list.splice(0,i-2);
    if(b)return shape(between(a,b,Math.min(1,Math.max(0,(t-a.t)/(b.t-a.t)))));
    // nothing newer: he goes on the same way for a third of a second, then he waits
    const e=Math.min(.35,Math.max(0,t-a.t)),s=shape(a),go=s.paused?0:e;if(s.on!=='kite'){for(const q of[s,s.rider])if(q){q.X+=s.vx*go;q.Z+=s.vz*go}return s}s.X+=Math.sin(s.head)*s.u*go;s.Z-=Math.cos(s.head)*s.u*go;return s}}}

// ---------- who is there
/** what somebody told of himself, or null */
export function cleanWho(m,b){if(!m||typeof m!=='object'||m.v!==PROTOCOL)return null;const n=cleanName(m.n),ok=(v,a,c)=>typeof v==='number'&&v>=a&&v<=c;if(!n||!KINDS.includes(m.k)||!ok(m.X,b.X0,b.X1)||!ok(m.Z,b.Z0,b.Z1)||!ok(m.h,-1e3,1e3))return null;return{name:n,kind:m.k,X:m.X,Z:m.Z,h:m.h,voice:m.s===1||m.s===2?m.s:0,points:cleanPoints(m.p),help:m.e===1,tie:typeof m.t==='number'&&m.t>=0&&m.t<1?m.t:0}}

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
  return{name,lagoon,room,get count(){return shown().length},
    /** one picture. at: {k: what he does, X, Z, h, s: 0 no voice, 1 with those who are near, 2 with everybody, p: his points in the ranking (board.js), e: 1 with Kite assist}. me: his rider while he kites, or with craft ('ski', 'tow', 'drone') what he is on */
    step(dt,at,me,{head=0,sea=0,paused=false,craft=''}={}){const was=mine;mine=at;if((told-=dt)<=0||was?.k!==at.k||was?.s!==at.s||was?.p!==at.p){told=TELL;tell()}
      if((wait-=dt)>0||!me)return;const near=[...all].filter(([,p])=>p.name&&Math.hypot(p.X-at.X,p.Z-at.Z)<NEAR).map(([id])=>id);if(!near.length)return;wait=Math.max(0,wait+(paused?.5:RATE));move.send(craft?packCraft(craft,me,{sea,t:clock()+1}):pack(me,{head,sea,t:clock()+1,paused}),{target:near}).catch(()=>{})},
    /** everybody, nearest to (X,Z) first: {id, name, kind, X, Z, h, away, body}. body: how he and what he rides stand just now, when he is near. voice: as s above */
    people(X,Z){const now=clock();return shown().map(([id,p])=>{const b=p.track.age(now)<8?p.track.at(now):null,body=b?.on===p.kind?b:null,x=body?body.X:p.X,z=body?body.Z:p.Z;return{id,name:p.name,kind:p.kind,voice:p.voice,points:p.points,help:p.help,tie:p.tie,X:x,Z:z,h:p.h,body,away:Math.hypot(x-X,z-Z)}}).sort((a,b)=>a.away-b.away)},
    hide(id){hidden.add(id);on.people()},
    leave(){shut=true;all.clear();return room.leave()?.catch?.(()=>{})}}}
