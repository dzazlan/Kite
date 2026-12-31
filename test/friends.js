// Riding together: a private room with a code, and what goes from one game to the other. No drawing in it; world/kitesurfers.js draws the friends.
// The games talk directly to each other (WebRTC, lib/trystero.min.js). Public relays only bring them together. Nothing that comes in is trusted: every number is checked.
export const PROTOCOL=1,MOST=4,RATE=1/15,DELAY=.14;
const SIGNS='ABCDEFGHJKMNPQRSTUVWXYZ23456789',LONG=6,PI=Math.PI;
export const makeCode=(rnd=n=>crypto.getRandomValues(new Uint32Array(n)))=>Array.from(rnd(LONG),v=>SIGNS[v%SIGNS.length]).join('');
/** what somebody typed, or null if it cannot be a code */
export const cleanCode=t=>{const c=String(t??'').toUpperCase().replace(/[\s-]/g,'');return c.length===LONG&&[...c].every(x=>SIGNS.includes(x))?c:null};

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

// ---------- the wind, the sea and the place, so that both ride in the same day
const between_=(v,lo,hi)=>typeof v==='number'&&v>=lo&&v<=hi;
/** the day as somebody sent it, or null */
export function cleanDay(m,bounds){if(!m||typeof m!=='object'||m.v!==PROTOCOL)return null;const d=m.day,p=m.at;if(!d||!p||!between_(p.X,bounds.X0,bounds.X1)||!between_(p.Z,bounds.Z0,bounds.Z1))return null;
  if(!between_(d.from,-360,720)||!between_(d.knots,5,40)||!between_(d.hour,0,24)||!between_(d.swell,0,6)||!between_(d.swellFrom,-360,720)||!between_(d.period,3,25)||!Number.isInteger(d.month)||!between_(d.month,0,11))return null;
  if(!['steep','gradual','channel'].includes(d.reef)||!['auto','low','mid','high'].includes(d.tide))return null;
  return{at:{X:p.X,Z:p.Z},day:{from:d.from,knots:d.knots,hour:d.hour,swell:d.swell,swellFrom:d.swellFrom,period:d.period,month:d.month,reef:d.reef,tide:d.tide,gusts:d.gusts?1:0}}}

/** The room. join: joinRoom of Trystero. on: {people(n), day(day, at), trouble(text)}. host: whose day it is */
export function createRoom({join,code,host,bounds,relays,on,clock=()=>performance.now()/1000}){
  const room=join({appId:'dzazlan.github.io/Kite/together',password:'kite-'+code,identity:'none',maxUsers:MOST,relayConfig:{warnOnRelayFailure:false,...relays&&{urls:relays}}},'ride-'+code);
  const move=room.makeAction('move'),say=room.makeAction('day'),tracks=new Map();let wait=0,mine=null,leader=null,shut=false;
  const people=()=>on.people(tracks.size),give=target=>{if(host&&mine)say.send({v:PROTOCOL,...mine},target&&{target}).catch(()=>{})};
  room.onPeerJoin(({peerId})=>{if(shut)return;tracks.set(peerId,createTrack());people();give(peerId)});
  room.onPeerLeave(({peerId})=>{if(shut)return;tracks.delete(peerId);if(leader===peerId)leader=null;people()});
  room.onError(e=>{if(shut)return;if(e.code==='room-full'&&!tracks.size)on.trouble('That ride is full.');else if(e.code==='peer-connect-failed')on.trouble('Your friend was found, but the network blocks the way between you. Try the same Wi-Fi.');else if(e.code==='relay-failed')on.trouble('No connection to the internet meeting point. Try again.')});
  move.onMessage((b,{peerId})=>{const o=unpack(b);if(o)tracks.get(peerId)?.push(o,clock())});
  // the day is the host's: the first who gives one stays the one who may
  say.onMessage((m,{peerId})=>{if(host||leader&&leader!==peerId)return;const d=cleanDay(m,bounds);if(!d){if(m&&m.v!==PROTOCOL)on.trouble('One of you has an older version. Both load the page again.');return}leader=peerId;on.day(d.day,d.at)});
  return{code,host,get count(){return tracks.size},
    /** the host's day and place; goes to everybody who is there and who comes */
    share(day,at){mine={day,at};give()},
    /** one picture. me: his rider, or null while he does something else */
    step(dt,me,{head=0,sea=0,paused=false}={}){if((wait-=dt)>0||!me||!tracks.size)return;wait=Math.max(0,wait+(paused?.5:RATE));move.send(pack(me,{head,sea,t:clock()+1,paused})).catch(()=>{})},
    /** where the friends are now: [{id, away, at}] */
    friends(){const now=clock();return[...tracks].map(([id,t])=>({id,age:t.age(now),at:t.age(now)<20?t.at(now):null}))},
    leave(){shut=true;tracks.clear();return room.leave()?.catch?.(()=>{})}}}
