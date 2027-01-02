// ONE HAND. The player says where to, when to jump, and which trick. The kite, the power, the edge, take-off and landing are done for him. Pure: no screen in it. Test: node --test tests/onehand.test.mjs
import {pullOf} from './rider.js';
const {sin,cos,abs,sign,min,max,hypot,atan2,asin}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,wrap=a=>atan2(sin(a),cos(a)),sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
/** pumping in light wind: below this pull with the bar right in (own weights) he works the kite, all the way at the lower one, between these two places on its ring (rad from overhead). slow: also so long as he is slower than this (m/s) in no more than the third pull: to get going */
export const WAVES={none:1.12,all:.80,high:.34,low:1.16,slow:6.2,start:1.6};
export const ONE={anew:.45,dead:.25,swap:.25,pull:1.05,load:1.3,down:.6};   // by how much the thumb has to move to mean a new direction; how far the stick has to go; how clearly to the other side before he turns round; the pull it keeps, and has for a jump, in his own weights; how far off the wind he goes at most (rider.js turns him round beyond that)
/** the bar that gives so much pull in this wind */
export const barFor=(wind,size,want)=>{let a=.45,b=.9;for(let i=0;i<12;i++){const m=(a+b)/2;pullOf(wind,size,m)<want?a=m:b=m}return(a+b)/2};
export class OneHand{
  constructor(){this.reset()}
  reset(){this.dir=null;this.at=0;this.going=false;this.side=0;this.wave=0;this.up=false;this.need=0;this.y=.1;this.x=0;this.pow=.6;this.jump=false;this.walk=[0,0]}
  /** s: {x, y} the stick, right and down; jump: held; yaw: where the camera looks. m: the rider; to, wind: where the wind blows to and how fast; depth: of the water where he stands */
  step(dt,s,jump,yaw,m,to,wind,depth=9){
    const l=hypot(s.x,s.y),a=atan2(s.x,-s.y),push=l>ONE.dead;
    // The direction is meant as it looks when the thumb goes there, and stays that direction in the world while the camera swings round after him. A thumb that moves a little corrects it; moved clearly, it means what is seen now
    if(push){if(this.dir===null||abs(wrap(a-this.at))>ONE.anew){this.base=yaw+a;this.at=a}this.dir=this.base+wrap(a-this.at);this.going=true}else this.dir=null;
    if(jump)this.going=true;const sn=sin(yaw),cs=cos(yaw);this.walk=push?[cs*s.x-sn*s.y,sn*s.x+cs*s.y]:[0,0];
    if(!this.side||!this.going)this.side=m.side||1;
    if(push){const across=sin(this.dir-to),up=-cos(this.dir-to),want=across*this.side<-ONE.swap?sign(across):this.side;this.side=want;const o=asin(clamp(up,-1,1));this.y=clamp(o>0?o/.50:o/1.3,-ONE.down,1)}
    // let go, he keeps his way. Forced round by a beach, that is his way now
    else if(m.force)this.side=m.force;
    const mode=m.mode,turning=mode==='ride'&&m.side!==this.side,far=mix(.95,.72,sst(9,15,wind)),ka=m.ka||0;let x=0,y=this.y,goal=null;
    if(mode==='walk'){if(m.aid)x=m.aid.me==='ready'||m.aid.me==='fly'?-m.aid.s*.5:0;else if(depth>.2&&push)x=abs(sin(this.dir-to))>.2?sign(sin(this.dir-to)):sign(ka)||1}
    else if(mode==='air'||mode==='load'||mode==='wipe'||m.kd||m.released||m.snag)x=0;        // help flies it: overhead, forward before he lands, and up out of the water
    else if(this.going)goal=this.side*far;else goal=0;
    // LIGHT WIND. He does not park it: down through the wind, up again, and down, smaller waves the more wind there is, until he planes without them
    const most=pullOf(wind,m.size||12,.9),v=m.speed||0,want_=(mode==='ride'||mode==='off')&&this.going&&!turning&&ka*this.side>.1?max(1-sst(WAVES.all,WAVES.none,most),most<WAVES.start?1-sst(WAVES.slow*.75,WAVES.slow,v):0):0;
    this.need+=clamp(want_-this.need,-dt*.8,dt*2.5);if(goal!==null&&this.need>.15&&!turning&&ka*this.side>.1){const k=sst(0,.7,this.need),lo=mix(.80,WAVES.high,k),hi=mix(1.02,WAVES.low,k),h=ka*this.side+(m.kr||0)*this.side*.16;
      if(this.up?h<lo:h>hi)this.up=!this.up;x=this.side*(this.up?-1:1)*mix(.45,1,k);goal=null}
    if(goal!==null){x=clamp((goal-ka)*2.4-(m.kr||0)*.45,-1,1);if(abs(goal-ka)<.05)x=0}
    if(turning&&(m.speed||0)>4.4)y=-.85;                                                      // he carves round at speed
    const load=mode==='load'||jump&&mode==='ride',p=barFor(wind,m.size||12,load?ONE.load:ONE.pull);this.pow+=(p-this.pow)*min(1,dt*(load?5:2));
    this.x=x;this.in={x,y,pow:this.pow,lean:0,jump:mode==='air'?!!m.cue:jump,one:true,real:false};return this.in}
}
// ---------- WHICH TRICK. top: how high this jump gets (m), left: seconds to the water, done: what he has done in it
const ROLL=1.27,HANDS=['grab','indy','melon','mute','stale','tail','nose','one','onefoot','board'];
/** what FLIP does now: {k, name} or null. lean: the stick, -1 away, 1 towards him: it can ask for a front or a back roll */
export function flipNow({top,left,done=[],lean=0,round=0}){const n=done.filter(k=>k==='back'||k==='front').length,last=done.findLast?.(k=>k==='back'||k==='front');if(top<2||left<ROLL+round||n>2)return null;
  if(n)return top>=7||left>ROLL+round+.2?{k:last,name:n===1?'DOUBLE':'TRIPLE'}:null;
  const k=lean<-.45?'front':lean>.45?'back':top<4?'front':'back';return{k,name:k==='front'?'FRONT':'BACK'}}
/** whether BLIND can be done */
export const blindNow=({left,done=[]})=>left>.75&&!done.includes('blind');
/** the small buttons that come up in a jump, three at most: {k, name, all: [tricks]} */
export function chipsNow({top,left,done=[],busy=false,n=0}){const out=[],hands=done.some(k=>HANDS.includes(k)),loop=done.includes('loop'),roll=done.includes('back')||done.includes('front');
  if(top>=10&&!done.length&&left>2.6)out.push({k:'combo',name:'ROLL + LOOP',all:['back','loop']});
  if(top>=10&&!hands&&!loop&&left>2.1)out.push({k:'board',name:'BOARD OFF',all:['board']});
  if(top>=7&&!loop&&!hands&&left>2.4)out.push({k:'loop',name:'KITELOOP',all:['loop']});
  if(top>=4&&!hands&&left>.95){const g=[['indy','INDY GRAB'],['melon','MELON GRAB'],['tail','TAIL GRAB'],['mute','MUTE GRAB'],['nose','NOSE GRAB'],['stale','STALEFISH']][n%6];out.push({k:g[0],name:g[1],all:[g[0]]})}
  return out.slice(-3)}
/** the one thing worth saying after a jump */
export const tipOne=e=>e.take?.speed<5.5?'Ride faster before you jump to go higher':e.height<1.2&&e.take&&!e.tricks.length?'Hold JUMP until the ring is full, then let go':e.height>3&&!e.tricks.length?'That was high enough for a trick: press FLIP in the air':'';
