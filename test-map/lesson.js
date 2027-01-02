// The first lesson: from flying the kite to riding both ways, up the wind and turned round. Every step says one thing, watches what the pupil does and only goes on when it is done.
// The order is the one of kite schools: the wind and its clock, power, safety, the kite out of the water, body dragging to the board, water start, stopping, the other way, upwind.
// Knows nothing of the screen. A hint: text, and what the hands should do, for the small picture of the bar: steer -1 left end, 1 right end; pow 0 to 1; up 1: the free arm or the edge up the wind; lean 1: over the heels; release
// Test: node --test tests/lesson.test.mjs
const {abs,sign,sin,cos,min,max,round}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x));
const END=s=>s>0?'right':'left',HOUR=s=>s>0?"2 o'clock":"10 o'clock",SIDE=1.02;   // where the kite stands at 10 and 2, as an angle from straight up
/** how far the board lies to the right and up the wind (m), looking down the wind */
export const boardAt=(m,w)=>{const x=m.lost.X-m.X,z=m.lost.Z-m.Z;return{right:x*cos(w)+z*sin(w),up:-(x*sin(w)-z*cos(w))}};
/** flies the kite to one place on its clock: null when it is there */
const fly=(m,to,why='')=>{const d=to-m.ka;if(abs(d)<.2)return null;const s=sign(d),where=abs(to)<.2?"12 o'clock, over your head":HOUR(to);return{steer:s*clamp(abs(d)*1.6,.45),text:`Pull the ${END(s)} end nearer: fly the kite to ${where}.${why?' '+why:''}`}};
export const relaunchHint=m=>{if((m.tip||m.kdp>=.84)&&m.kds)return{title:m.mode==='walk'?'Kite on the ground':'Kite in the water',steer:-m.kds,text:`The kite stands on its tip at the edge of the wind. Now pull the ${END(-m.kds).toUpperCase()} end, the upper tip: it climbs.`,p:.8};
  if(m.kds&&m.kdp>.05)return{title:m.mode==='walk'?'Kite on the ground':'Kite in the water',steer:m.kds,text:`Keep holding the ${END(m.kds)} end. The kite turns on its tip and slides to the ${END(m.kds)}.`,p:clamp(m.kdp)*.8};
  return{title:m.mode==='walk'?'Kite on the ground':'Kite in the water',steer:m.side||1,text:`Pull the ${END(m.side||1)} end and hold it. The kite goes to the side you pull.`,p:0}};
/** the launch with a helper (landlaunch.js): first the lines, then the bar. null while nothing is to be done */
export const launchHint=m=>{const a=m.aid;if(a.me==='back')return{title:'Tighten the lines',steer:0,pow:.5,text:'Your helper holds the kite. Pull the board stick down and walk back until the lines are tight.',p:a.b};
  if(a.me==='ready'||a.me==='fly')return{title:'Fly it up',steer:-a.s*.5,text:`Pull the ${END(-a.s).toUpperCase()} end of the bar gently. The kite climbs to ${HOUR(a.s)}.`,p:a.up};return null};
/** body drag to the board: which way now, and what the arm does. m.tack remembers the way he goes */
export const dragHint=(m,w)=>{const title='Get your board',{right,up}=boardAt(m,w),far=round(m.lost.gap||0);if(!m.tack)m.tack=sign(m.ka)||m.side||1;
  // on past the board, further the more there is to gain, then back on the other tack
  const past=up>1.5?clamp(up*1.1,5,20):2.5;if(right*m.tack<-past)m.tack*=-1;const s=m.tack,turn=m.ka*s<.35;
  const steer=turn?s:m.ka*s<SIDE-.22?s*.5:m.ka*s>SIDE+.14?-s*.5:0,arm=up>1?1:up<-3?-1:0;
  if(turn)return{title,steer:s,up:0,text:m.ka*s<-.35?`Now bring the kite over your head to ${HOUR(s)}: it drags you back the other way, further up the wind.`:`Pull the ${END(s)} end: fly the kite down to ${HOUR(s)}. It drags you through the water to that side.`};
  if(steer)return{title,steer,up:arm,text:m.ka*s>SIDE?`The kite is too low and drags you down the wind. Pull the ${END(-s)} end: back up to ${HOUR(s)}.`:`Pull the ${END(s)} end: the kite to ${HOUR(s)}, and hold it still there.`};
  const bar=m.in?.pow;if(bar>.86&&up>1)return{title,steer:0,up:arm,pow:.5,text:'The bar is too far in: the kite drags you down the wind. Let the bar out to the middle.'};
  if(bar<.16)return{title,steer:0,up:arm,pow:.55,text:'The bar is right out, so the kite does not pull. Bring the bar in to the middle.'};
  if(arm<0)return{title,steer:0,up:-1,text:`The board is down the wind, ${far} m. Keep the kite there and let yourself drift to it.`};
  if(right*s<0&&up>1.5)return{title,steer:0,up:1,text:`Go on past the board: you need ${round(up)} m more up the wind. Then the kite goes to the other side.`};
  return{title,steer:0,up:arm,text:up>1.5?`Kite still. Hold the stick down: your free arm out ahead, body on its side like a blade. It cuts up the wind. ${far} m to the board.`:`Straight at the board now, ${far} m. Keep the kite still.`}};
const hold=(q,dt,ok,secs)=>{q.t=ok?(q.t||0)+dt:max(0,(q.t||0)-dt*2);return q.t>=secs},riding=(m,s)=>m.mode==='ride'&&m.side===s&&m.speed>5;
const start=(m,s)=>{if(m.mode==='ride'||m.mode==='off'||m.mode==='turn')return{steer:m.ka*s<.75?s*.6:0,pow:.7,text:'You are up! Let the board run, then lean back over your heels.'};return{steer:s,pow:.75,text:`Board on, knees bent. Dive the kite from 12 down to ${HOUR(s)}: the pull stands you up.`}};
/** tick(m, q, dt, w): the hint, or true when it is done. q is the step's own memory */
export const STEPS=[
  {id:'twelve',title:'The wind and its clock',float:true,tick(m,q,dt){if(hold(q,dt,abs(m.ka)<.25,1.6))return true;return fly(m,0)||{steer:0,p:q.t/1.6,text:"The wind blows from behind you. Before you stands a clock: 12 is over your head. There the kite hardly pulls. Hold it still."}},},
  {id:'two',title:'Fly it to the right',float:true,tick(m,q,dt){if(hold(q,dt,abs(m.ka-SIDE)<.3,1.4))return true;return fly(m,SIDE,'Then level the bar and it stays there.')||{steer:0,p:q.t/1.4,text:'Level the bar. The kite stays where you leave it.'}}},
  {id:'ten',title:'And to the left',float:true,tick(m,q,dt){if(hold(q,dt,abs(m.ka+SIDE)<.3,1.4))return true;return fly(m,-SIDE,'Feel how it pulls hardest on its way through the middle.')||{steer:0,p:q.t/1.4,text:'Level the bar again.'}}},
  {id:'power',title:'Power is in the bar',float:true,tick(m,q,dt){const p=m.in.pow;if(!q.full){if(hold(q,dt,p>.8,.7)){q.full=true;q.t=0}return{steer:0,pow:1,p:.1,text:'Pull both ends to you: full power.'}}if(hold(q,dt,p<.25,.7))return true;return{steer:0,pow:0,p:.5,text:'Now push both ends away: the power goes. Whenever it pulls too hard, do this first.'}}},
  {id:'release',title:'The safety release',float:true,tick(m){if(m.released)return true;return{steer:0,release:true,text:'If letting the bar out is not enough: push the orange RELEASE handle at the bottom of the bar up. The kite drops. Try it now.'}}},
  {id:'relaunch',title:'Out of the water',float:true,tick(m,q){if(m.released)return{release:false,text:'The kite lies in the water without power. Press CONNECT to hook it in again.'};if(m.kd){q.was=true;return relaunchHint(m)}return q.was||!m.kd}},
  {id:'drag',title:'Body drag to your board',float:true,begin(m,w,R){for(const up of[14,10,6]){const X=m.X-sin(w)*up+cos(w)*5,Z=m.Z+cos(w)*up+sin(w)*5;if(R.room(X,Z)||up===6){m.tack=0;R.layBoard(m,X,Z);break}}},tick(m,q,dt,w){if(!m.lost)return true;return dragHint(m,w)}},
  {id:'start',title:'Water start',begin(m,w,R,q){q.s=1},tick(m,q,dt){if(hold(q,dt,riding(m,1),2.5))return true;return m.mode==='sit'&&m.ka>.6?(fly(m,.1,'Then dive it to the right.')):start(m,1)}},
  {id:'stop',title:'Stop',tick(m,q,dt){if(hold(q,dt,m.speed<1.6,.4))return true;return{...fly(m,0)||{steer:0},pow:0,text:'To stop: the kite up to 12, and push the bar away. You slow down and sink in.'}}},
  {id:'other',title:'The other way',tick(m,q,dt){if(hold(q,dt,riding(m,-1),2.5))return true;return m.mode==='sit'&&m.ka<-.6?fly(m,-.1,'Then dive it to the left.'):start(m,-1)}},
  {id:'upwind',title:'Ride up the wind',tick(m,q,dt,w){const s=m.side,up=-(m.X*sin(w)-m.Z*cos(w));if(m.mode!=='ride'){q.from=undefined;return start(m,m.mode==='sit'?-1:s)}q.from??=up;q.from=min(q.from,up);const p=(up-q.from)/8;if(p>=1)return true;const f=m.speed>5?null:{steer:0};return{steer:f?0:m.ka*s<.75?s*.5:m.ka*s>1.2?-s*.4:0,up:f?0:.8,lean:.5,pow:.7,p,text:`Kite still at ${HOUR(s)}. Stick down and a little to the ${END(s)}: heels in, look where you want to go. ${round(up-q.from)} of 8 m up the wind.`}}},
  {id:'carve',title:'Turn round at speed',tick(m,q){if(m.mode==='carve'){q.seen=true;return{steer:0,up:-1,p:.4,text:'Hold it: the board carves round and the kite flies over by itself.'}}if(q.seen&&m.th)return{steer:0,p:.8,text:'Now you ride turned round, on your toes. Let the stick go: the board swings back under you.'};if(q.seen&&m.mode==='ride')return true;if(m.mode!=='ride')return start(m,m.side);return{steer:m.ka*m.side<.75?m.side*.5:0,up:m.speed>5?-1:0,pow:.7,text:`Push the stick all the way to the ${END(-m.side)} and hold it.`}}},
];
export class Lesson{
  constructor(at=0){this.at=at>=0&&at<STEPS.length?at|0:0;this.q=null;this.hint={text:'',steer:0};this.done=null}
  get over(){return this.at>=STEPS.length}
  get now(){return STEPS[this.at]}
  begin(m){m.school={stay:true}}
  skip(){this.at=min(STEPS.length,this.at+1);this.q=null}
  /** the title of the step just done, once */
  take(){const d=this.done;this.done=null;return d}
  step(dt,m,w,R){if(this.over)return null;const s=this.now;m.school.stay=!!s.float;
    if(!this.q){this.q={};if(!s.float&&m.lost)m.lost=null;s.begin?.(m,w,R,this.q)}
    // whatever goes wrong on the way is put right first
    const id=s.id;let h=null;if(m.mode==='wipe')h={text:'Everybody crashes. Come up first.',steer:0};else if(m.released&&id!=='relaunch'&&id!=='release')h={release:false,text:'Press CONNECT to hook the kite in again.'};else if(m.kd&&!m.released&&id!=='relaunch')h=relaunchHint(m);else if(m.lost&&id!=='drag')h=dragHint(m,w);
    if(!h){h=s.tick(m,this.q,dt,w);if(h===true||!h){if(h===true){this.done=s.title;this.skip()}return this.hint}}
    return this.hint={title:s.title,...h}}}
