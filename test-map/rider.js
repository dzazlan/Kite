// The player's rules: what wind, kite, edge and gravity allow, and what goes wrong. Grown out of the riding in Lyzal Air 10.22.0 (pilot, touch and trick in world/kitesurfers.js),
// which still moves and draws the body: this file only says what he wants to do. Nothing here knows of the screen. Test: node --test tests/rider.test.mjs
// Metres, seconds, radians. side 1 rides to the right as one looks downwind, -1 to the left.
// The bar flies the kite (r.ka: 0 overhead, 1.57 on the water to the right, -1.57 to the left) and the kite pulls the rider: to its own side, harder the lower it stands. r is the rider, r.in the controls, r.ev what happened (see main.js).
import {untwist,counted,rolled,clear} from './twist.js';
import {createAssist,AID} from './landlaunch.js';import {createObstacles,SNAG} from './snag.js';
import {FLIGHT} from './world/player/flight.js';
const {sin,cos,min,max,abs,PI,hypot,atan2,sqrt,sign}=Math,TAU=PI*2,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)},wrap=a=>atan2(sin(a),cos(a));
export const KNOT=.514444,SIZES=[7,9,12,15,17];
/** the wind in knots a kite is made for, with a rider of some 80 kg: 12 m2 wants 18, 9 m2 wants 24 */
export const idealFor=size=>215/size;
export const kiteFor=knots=>SIZES.reduce((a,s)=>abs(idealFor(s)-knots)<abs(idealFor(a)-knots)?s:a);
/** How hard the kite pulls, 1 is just right: with the square of the wind, by its size, and by the bar (pow 0 let out, .6 normal, 1 pulled in) */
export const pullOf=(ms,size,pow)=>(ms/KNOT/idealFor(size))**2*(.4+pow);
// WHERE HE SITS IN THE WATER, as the height of his feet under the surface (m). prop: how much the kite holds him up (0 to 1). With its pull he sits high; without it he settles to the chest in deep water, and where he
// can reach the bottom he stands on it. He never goes through the sand. swim: body dragging, laid out on the surface
export const STAND=.95;
/** THE BEACH UNDER THE BOARD. wet: so far above the water (m) the waves have wetted the sand; that far a board slides on. fast: past it, on dry sand, he falls if he comes faster than this (m/s; 25 km/h), else he steps off.
 *  fins: in less water than this they feel the bottom (m). slow, sand: what shallow water and wet sand take of his speed in a second. step: slower than this on the sand he steps off (m/s) */
export const SHORE={wet:.40,fast:25/3.6,fins:.14,slow:.22,sand:.75,step:1.7};
/** how far a place stands above the water (m), 0 in it. q: as at() gives it */
export const above=q=>q.depth>0?0:q.over??Math.max(0,q.y??9);
/** the kite's pull on somebody in the water, in his own weights at a pull of 1 (pullOf). still: parked; swing: moving across; dive: through the middle of the wind. carry: how much of it moves him along in the air;
 *  thin: how the lift goes with height; fast: the most he rises (m/s); far: the most he flies along (m/s) */
export const LIFT={still:.68,swing:.46,dive:.76,carry:.40,thin:.23,fast:5.0,far:9.5};
export const afloat=(prop,depth,swim=0)=>{const limp=(1-prop)*(1-swim),rest=-.40-.35*limp-.36*swim,y=depth<STAND?rest+(-depth-rest)*limp:rest;return Math.max(y,-depth)};

/** HANGING FROM THE KITE. In the air nothing but the lines holds him: they pull him to where the kite stands, so the kite overhead carries him and the kite in front draws him along. All pulls in his own weight.
 *  hang: the kite overhead and still, the bar in (at .52 he falls with 4.7 m/s2); limp: the bar out or a lull; more: what more pull adds, at most; swing: a kite that flies fast pulls harder, so much more at full speed (that is what makes a redirect soft);
 *  swingAt: its speed for that (rad/s), feel: how long it takes until he feels it (s); behind: how much of its pull counts while it stands behind him, sent back for the jump, and back: how much from half a second on, to stop him and take him the other way; drag: the air against him, a share of his speed in a second; away: the lowest and highest the pull gets as he runs with the wind or the wind meets him;
 *  top: the fastest he flies along (m/s); turn: how fast the board turns to where he flies (rad/s); lean: where the kite goes by itself for the landing if nobody steers; from: so long before the water (s);
 *  low: no lower to the side does it fly while he hangs from it (rad from overhead), so that holding the bar over does not drop him; hand: sent forward by hand this long before the water it still counts as a dive in time (s); slow: it brakes his fall to this at the least, it does not throw him up again (m/s);
 *  keep: the share of his speed a landing leaves him, from as soft as soft to as hard as hard (m/s) */
/** PUMPING (one-handed only, in.one). Too little wind to plane: the kite is worked down and up in waves and makes its own wind, which pulls with the square of its speed. from, to: how fast it has to fly for none and all of it (rad/s); gain: so much more pull; up: what the way up is worth against the way down; top: no more than this by it */
export const PUMP={from:.25,to:1.0,gain:.95,up:.55,top:1.2};
export const AIR={hang:.60,limp:.30,more:.08,swing:1.35,swingAt:1.9,feel:.16,behind:.5,back:1.25,drag:.058,away:[.45,1.15],top:16,turn:2.6,lean:.55,from:.9,low:.84,hand:1.5,slow:1.8,keep:[.97,.74],soft:3.6,hard:8.2};
/** the pull on him in m/s2: [along his way across the wind, up, down the wind]. D: where the kite stands from him, in those three; E: pullOf; kr: how fast it flies over (rad/s); w: how fast he goes down the wind; wind: m/s; side: his way, 1 or -1 */
export function linePull({D,E,kr=0,w=0,wind=8,side=1,lift=1,t=0,up=false}){const A=AIR,P=(mix(A.limp,A.hang,clamp(E/.75))+A.more*clamp((E-.9)/.9))*(1+(up?.15:1)*A.swing*sst(.3,A.swingAt,abs(kr)))*clamp(1.12-.9*w/max(4,wind),...A.away)*lift*9.8,back=D[0]*side<0?mix(A.behind,A.back,sst(.4,.9,t)):1;return[P*D[0]*back,P*D[1],P*D[2]]}
/** LANDINGS THAT ARE NOT CLEAN. Nobody always comes down straight. He saves what can be saved: the board across, it skids round under him; down blind, he rides it like that and swings back; tipped over, he goes deep, a hand on the water,
 *  and stands up again. Angles in radians from a clean landing, speeds in m/s. clean: nobody sees it; tip: tipped over further than this he falls, less at speed (each m/s over calm takes tipFast off); across: board square to the way, he catches an edge only above this speed;
 *  blind: turned further than this he rides on turned round; hard: coming down faster than this his legs give way; time: how long it takes him (s), least and most; cost: how much speed the worst costs */
/** feel: so long before the water he feels that a turn will not come round (s) and brings himself upright, forward if that is quick enough and else back; quick: how much faster he turns for it */
export const SAVE={clean:.16,tip:1.75,tipFast:.045,calm:8,across:14.6,square:.85,blind:2.15,hard:8.5,feel:.72,quick:1.4,time:[.45,1.15],cost:.45};
/** hand: takes a hand off the bar. rx, ry: turns him forward or back, or about himself */
export const TRICKS={front:{name:'Front roll',pts:120,rx:1},back:{name:'Back roll',pts:120,rx:-1},spin:{name:'Spin',pts:90,ry:1},blind:{name:'Pop to blind',pts:110,ry:.5},indy:{name:'Indy grab',pts:60,hand:1,grab:1},melon:{name:'Melon grab',pts:70,hand:1,grab:1},mute:{name:'Mute grab',pts:75,hand:1,grab:1},tail:{name:'Tail grab',pts:80,hand:1,grab:1},stale:{name:'Stalefish',pts:90,hand:1,grab:1},nose:{name:'Nose grab',pts:100,hand:1,grab:1},onefoot:{name:'One-footer',pts:130,hand:1},grab:{name:'Indy grab',pts:60,hand:1},one:{name:'One hand off',pts:40,hand:1},board:{name:'Board off',pts:200,hand:1},loop:{name:'Kite loop',pts:240}};
const G=3.8,TURN=5.6,BOARD=1.7,DIVE=[.3,.95];   // fall under a kite overhead (m/s2), how fast a body goes round (rad/s), seconds for a kite loop and for board off and on again, seconds before the water in which a dive is right

/** seconds a kite takes for a loop: a small one whips round, a big one takes a wide, slow turn */
export const loopFor=size=>1.5*sqrt((size||12)/9);
/** THE WIND THE KITE FEELS. It is not the wind of the forecast. grow: higher up there is more of it (share for each time as high; 1 is at the height ref, m); with: riding with it he takes that much of it away, against it he adds to it; least, most: what becomes of the pull by that */
export const FELT={grow:.11,ref:15,with:.22,least:.6,most:1.22};
/** high: metres the kite is up; down: how fast he rides down the wind (m/s, less than 0 up it). What the pull is multiplied with: it goes with the square of the wind */
export const felt=(high,down,wind)=>clamp((max(2,high)/FELT.ref)**FELT.grow*(1-FELT.with*down/max(3,wind)),FELT.least**.5,FELT.most**.5)**2;
/** ON LAND nothing floats him and the board does not hold him: only his feet in the sand. out: so far he lets the bar out by himself when he stands there; hold: what his heels hold, in the weight the kite leaves on them; fast: the fastest it drags him (m/s);
 *  lift: so much of his weight up and he is off his feet; top: the most it throws him up (m/s) */
export const LAND={out:.42,hold:.72,fast:4.5,lift:1.04,top:3.2};
/** what the tricks of one jump are called. n: {trick: how often}, top: how high (m) */
export function comboNames(n,top){
  n={...n};const out=[],take=(...k)=>k.forEach(q=>n[q]--),has=k=>n[k]>0;
  if(has('blind')&&top<2&&Object.values(n).reduce((a,b)=>a+b)===1)return['Surface 180'];
  if(has('loop')&&has('back')){take('loop','back');out.push('Back roll kiteloop (F16)')}
  if(has('loop')&&has('front')){take('loop','front');out.push('Front roll kiteloop (Boogie)')}
  if(has('loop')&&top>=8){take('loop');out.push('Megaloop')}
  for(const k of['back','front']){const g=Object.keys(n).find(q=>TRICKS[q].grab&&n[q]>0);if(has(k)&&g){take(k,g);out.push(TRICKS[k].name+' with '+TRICKS[g].name.toLowerCase())}}
  for(const k in n)if(n[k]>0)out.push((n[k]>1?n[k]+'× ':'')+TRICKS[k].name);
  return out}
/** t: {wind() [where to, m/s], axis(r, off), wet(X,Z), pfit(X,Z), burst(p,n,k,v), hit(X,Y,Z), riders()} */
export function createRules(t){
  const say=(r,k,o={})=>r.ev.push({k,...o}),dir=h=>[sin(h),0,-cos(h)];
  const fresh=r=>{if(r.rules)return;Object.assign(r,{rules:true,E:1,load:0,heldLong:0,bo:0,boT:0,lp:null,kd:0,kdp:0,ka:0,kr:0,over:0,calm:0,stuck:0,safe:[r.X,r.Z],look0:0,redirect:0,sinkG:G,wipeT:1.7,drop:false,size:r.size||12,check:0,kq:1.38,vq:0,wm:0,kp:0,kw:0,rise:0,dash:0,bear:0,edg:0,ten:0,tenT:0,pop:0,lb:0,stall:0,loopT:0,stage:'float',th:0,tb:0,turnTo:null,cs:0,tt:0,deep:0,school:r.school||null})};
  /** seconds left in the air */
  const left=r=>{const h=max(0,r.y),g=r.g||G;return(r.vy+sqrt(max(0,r.vy*r.vy+2*g*h)))/g};
  const wipe=(r,why,hurt)=>{const secs=r.mode==='air'?r.t:0;r.mode='wipe';r.t=0;r.ch=0;r.load=0;r.lp=null;r.kv=0;r.wipeT=1.5+min(1.6,hurt*.17);r.drop=hurt>6.2;r.boT=r.footT=0;r.grabT=r.oneT=0;r.force=0;r.over=0;r.sent=null;r.ready=false;say(r,'wipe',{why,sink:hurt,secs});if(r.lose&&!r.lost&&why!=='beach'&&(why==='board'||hurt>5))loseBoard(r)};
  /** off the water. c: how well the edge was loaded, k: how well the kite stood overhead, late: what is left of the tension */
  const launch=(r,{c,k,late,when,hop,snap},vh,vel,E,wind)=>{r.perfect=when==='green'&&k>.8;const hh=(r.leap?1:r.board?.pop||1)*(hop||r.leap||(1+.75*r.ten)*clamp(.68*(.35+4.8*c**1.2*k*late)*clamp(vh/9,.3,1.25)*clamp(E,.3,1.6)**.7*clamp(wind/8.2,.6,1.8)**1.4*(r.perfect?1.12:1),.2,22));r.kv=0;r.ready=false;r.sent=null;r.pop=r.ten=r.tenT=r.loopT=0;r.hop1=!!hop;
    Object.assign(r,{mode:'air',side0:r.side,t:0,g:G,vy:sqrt(2*G*hh),air:.001,tw:0,rx:0,ry:0,gx:0,gy:0,wx:0,wy:0,done:[],grabT:0,oneT:0,boT:0,lp:null,top:0,long:0,redirect:0,dive:'',cue:false,load:0,push:null,diveTo:0,nx:0,ny:0,asked:0,as:undefined,sw:0,feel_:null,wind0:wind,take:{when,speed:vh,pull:E}});say(r,'off',{h:hh,perfect:r.perfect,pop:snap});if(snap>.8)t.burst([r.X,0,r.Z],30*snap|0,.55*snap,dir(vel).map(v=>v*vh*.3));   // the tail throws water
    if(!r.leap)t.burst([r.X,0,r.Z],24+(hh*8|0),.6+.10*min(8,hh),dir(vel).map(v=>v*vh))};
  // JUMPING WITH THE BAR ALONE. The kite is sent up from its side quickly, and pulled in when it is overhead. Sent but not pulled he only turns; pulled too low it is a hop
  const sending=(r,dt,vh,vel,E,wind)=>{const I=r.in,h=r.ka*r.side;let s=r.sent;
    if(!s){if(r.kr*r.side<-.42&&h>.34&&vh>3.4&&E>.3)r.sent={t:0,low:I.pow};return}
    s.t+=dt;s.low=min(s.low,I.pow);r.ready=h<.38&&h>-.16;if(h<-.18||s.t>1.7||h>.5&&r.kr*r.side>.1){r.sent=null;r.ready=false;return}
    if(I.pow>.62&&I.pow>s.low+.18)launch(r,{c:clamp(s.t/.45,.7,1),k:h>.38?.12*sst(.75,.38,h):sst(.62,.30,abs(h-.06)),late:s.t>1.3?.6:1,when:h>.38?'early':s.t>1.3?'late':'green'},vh,vel,E,wind)};
  // THE EDGE. Leaning back over the heels (in.lean 1) holds him against the kite: more of its pull becomes speed, and the lines load up. He can ride like that as long as he likes, and stand up again
  // without leaving the water. Stood up from a loaded edge with the kite sent up, he jumps; thrown forward from it (in.lean below 0) without the kite, the board pops:
  // the sharper he lets the edge go the higher, as a loaded spring does, and let go slowly it hardly clears the water
  const edging=(r,dt,vh,vel,E,wind)=>{const l=r.in.lean||0;if(l>.5&&vh>3.2&&E>.3){r.tenT+=dt;r.ten=min(1,r.ten+dt/.85);r.pop=0;return}
    if(r.ten>.55&&r.tenT){r.pop=.3}r.tenT=0;if(r.pop>0){r.pop-=dt;const h=r.ka*r.side;
      if((r.sent||r.kr*r.side<-.2)&&h<.42&&h>-.2)launch(r,{c:1,k:sst(.62,.30,abs(h-.06)),late:1,when:'green'},vh,vel,E,wind);
      else if(l<-.3&&!r.sent){const snap=mix(1.4,.45,sst(.05,.22,.3-r.pop));launch(r,{c:1,k:0,late:1,when:'pop',snap,hop:(.35+.75*r.ten)*clamp(vh/9,.5,1.2)*snap},vh,vel,E,wind)}}
    else r.ten=max(0,r.ten-dt*2)};
  // THE BOARD COMES OFF. It keeps his speed, skips and turns, and then lies there, drifting with the wind a little less than he does
  const loseBoard=r=>{r.tack=0;const v=hypot(r.vx,r.vz)||1,q=1.05+.35*sin(r.X*7.3+r.Z*3.1),a=.35*sin(r.X*3.7+r.Z);r.lost={X:r.X,Z:r.Z,y:max(0,r.y)+.3,vx:(r.vx*cos(a)-r.vz*sin(a))*q,vz:(r.vz*cos(a)+r.vx*sin(a))*q,vy:2.1+v*.12,a:r.X%6,w:3+v*.5,flip:0,t:0};say(r,'lost')};
  /** the first lesson lays the board on the water at a place */
  const layBoard=(r,X,Z)=>{r.tack=0;r.lost={X,Z,y:0,vx:0,vz:0,vy:0,a:r.X%6,w:0,flip:0,t:2,gap:hypot(X-r.X,Z-r.Z)}};
  const floatBoard=(r,dt,to,wind)=>{const b=r.lost;b.t+=dt;b.vy-=9.8*dt;b.y+=b.vy*dt;const down=b.y<=0;if(down){b.y=0;if(b.vy<-1.2&&hypot(b.vx,b.vz)>2.5){b.vy*=-.42;t.burst([b.X,0,b.Z],10,.4,[b.vx*.3,0,b.vz*.3])}else b.vy=0}
    const f=Math.exp(-dt*(down?.95:.12)),d=wind*.018;b.vx=b.vx*f+sin(to)*d*(1-f);b.vz=b.vz*f-cos(to)*d*(1-f);b.w*=f;b.a+=b.w*dt;b.flip+=((down?0:.5*sin(b.t*9))-b.flip)*min(1,dt*6);
    const X=b.X+(b.vx)*dt,Z=b.Z+(b.vz)*dt;if(t.wet(X,Z)){b.X=X;b.Z=Z}else b.vx=b.vz=0;
    const gap=hypot(b.X-r.X,b.Z-r.Z);b.gap=gap;if(b.t>1.6&&gap<1.7&&r.mode==='sit'){r.lost=null;r.t=-.55;say(r,'board')}
    else if(r.easy&&b.t>75||gap>160||gap>12&&r.boat){r.boat=false;b.X=r.X+sin(to)*1.2;b.Z=r.Z-cos(to)*1.2;b.vx=b.vz=0;say(r,'boardback')}};
  /** the depower trim over the bar (in.trim, 0 let out to 1 pulled down): shorter front lines, so at every place of the bar the kite lies flatter in the wind */
  const trimmed=r=>1-.5*clamp(r.in.trim||0);
  /** what is left of the pull with the bar pushed out: the lines at the ends go slack, the kite lies flat in the wind and only flutters. From about a third of the way in it has all of it */
  const bite=pow=>mix(.40,1,sst(0,.32,pow));
  // LIFTED. The kite pulls along its lines with P times his weight; what of it goes up, L, stands against that weight. In the water he floats, so already half of it brings him out to the waist and nearly all of it to
  // the knees. More than his weight takes him off the water: straight up with the kite overhead (tea-bagged: up, down, up again), and forward with it when it is dived through the wind. How hard it pulls:
  // the bar and the wind (F), twice and more when it is swung or dived, for then it makes its own wind (dash, kr). The bar let out ends it: he drops. hoist: how far he is out, 0 to 1. hopY: how high he hangs (m)
  const lifted=(r,dt,o,wind)=>{const pow=clamp(r.in.pow??.6),F=r.kd||r.released?0:min(3,pullOf(wind,r.size,pow))*trimmed(r)*bite(pow)*mix(.35,1,sst(.2,.55,pow)),up=r.hopY||0,air=up>0,held=!r.lost,
      // carried off down the wind he feels less of it, and rising he gives the lines slack: so nobody hangs up there for long
      fled=air?clamp(1-.55*max(0,(r.dx||0)*sin(t.wind()[0])-(r.dz||0)*cos(t.wind()[0]))/max(wind,3))**2*(1-.06*clamp(r.hopV||0,0,6))*mix(1,.62,sst(.6,1.7,r.hopT||0)*(1-.55*(r.dash||0))):1,
      P=r.P=min(3.2,fled*F*(LIFT.still+LIFT.dive*(r.dash||0)+LIFT.swing*min(1,abs(r.kr)/1.3))),L=(r.school?min(.9,P):P)*max(0,r.D?mix(cos(r.ka),r.D[1],.5):cos(r.ka)),bed=t.at(r.X,r.Z).depth;
    r.prop=(r.prop??1)+(clamp(F/.8)-(r.prop??1))*min(1,dt*1.6);r.bed=bed;r.hoist=(r.hoist||0)+(sst(.62,1.04,L)-(r.hoist||0))*min(1,dt*(L>.6?4.5:4));
    const v=hypot(r.dx||0,r.dz||0),need=held?1.13:1.02;   // the board on his feet lies flat on the water and has to be torn off it
    // so fast on his chest that he skips from one top to the next
    r.skipT=(r.skipT||0)-dt;const skip=!air&&!held&&!r.school&&v>4.1&&pow>.7&&P>1&&(r.swim||0)>.5&&r.skipT<0;if(skip){r.skipT=.55+.35*abs(sin(r.ph*7));r.hopV=min(2.4,.55+(v-3.4)*.32);r.hopY=.02}
    if(air||skip||L>need&&r.hoist>.8){if(!air){r.hopT=0;r.hopTop=0;if(!skip){r.hopV=max(r.hopV||0,.35);say(r,'lift');t.burst([r.X,0,r.Z],26,.7,[(r.dx||0)*.6,0,(r.dz||0)*.6])}}
      // higher up the kite has shorter lines to the wind's edge and less to pull on; and nobody goes up faster than so
      r.hopV=min(LIFT.fast,(r.hopV||0)+(L*Math.exp(-up*LIFT.thin)-1)*9.8*dt-(r.hopV||0)*.16*dt);r.hopY=max(up,.001)+r.hopV*dt;r.hopT=(r.hopT||0)+dt;r.hopTop=max(r.hopTop||0,r.hopY);
      // in the air nothing holds him back: the kite carries him along, towards itself
      const D=r.D||[0,1,0],k=P*9.8*LIFT.carry*dt;if(up>.06){r.dx=((r.dx||0)+D[0]*k)*(1-.30*dt);r.dz=((r.dz||0)+D[2]*k)*(1-.30*dt);const q=hypot(r.dx,r.dz);if(q>LIFT.far){r.dx*=LIFT.far/q;r.dz*=LIFT.far/q}if(held){const X=r.X+r.dx*dt,Z=r.Z+r.dz*dt;if(t.wet(X,Z)){r.X=X;r.Z=Z}r.speed=hypot(r.dx,r.dz)}}
      if(r.hopY<=0){const w=-r.hopV,big=r.hopTop>.55;r.hopY=r.hopV=0;if(w>.9){r.sq-=min(1.2,w*.25);if(big)r.hoist=0;t.burst([r.X,0,r.Z],14+w*10|0,min(1.25,.35+w*.14),[(r.dx||0)*.6,0,(r.dz||0)*.6]);say(r,'plop',{sink:w,height:r.hopTop,secs:r.hopT})}}}else r.hopY=r.hopV=0;
    if(held&&!air&&(r.dx||r.dz)){r.dx*=1-min(1,dt*3);r.dz*=1-min(1,dt*3)}
    const h=r.hoist;o.lean=mix(o.lean,.30,h);o.hp=mix(o.hp,.74,h);o.edge=mix(o.edge,.35,h)};
  // BODY DRAG. On his belly, one arm on the bar. The kite pulls him to its side and down the wind; with the other arm stretched out as a fin he works up it
  const drag=(r,dt,o,to,E)=>{const h=abs(r.ka),s=sst(.15,.7,h)*sign(r.ka),bar=clamp(r.in.pow??.6),dash=r.dash||0,much=sst(.72,1,bar),v=2.5*clamp(E,0,1.9)**.7*mix(.42,1,sst(.05,.35,bar))*(1+.7*dash),up=clamp((r.in.y||0)+max(0,r.in.lean||0),-1,1),
      // it only works with the kite held still at about 10 or 2 o'clock: higher it does not pull him along, lower or on the move it drags him down the wind
      low=sst(.15,.55,h)*(1-.6*sst(1.12,1.4,h))*(1-.7*sst(.25,.9,abs(r.kr)));r.fin=up>.2?min(1,(r.fin||0)+dt*2.5):max(0,(r.fin||0)-dt*2.5);
    const side=s*v*(1-.18*max(0,up)),down=.55*clamp(E,.2,1.2)+E*dash*(1.3+2.6*bar)+.75*much*sst(.2,.8,h)-(up>0?up*low*1.75*sst(.08,.38,bar)*(1-.35*much):up*.9),a=to+PI/2;
    const rx=sin(a),rz=-cos(a),vx=rx*side+sin(to)*down,vz=rz*side-cos(to)*down;const g_=r.hopY>.06?0:min(1,dt*(hypot(vx,vz)<hypot(r.dx||0,r.dz||0)?1.1:1.8));r.dx=(r.dx||0)+(vx-(r.dx||0))*g_;r.dz=(r.dz||0)+(vz-(r.dz||0))*g_;
    const X=r.X+r.dx*dt,Z=r.Z+r.dz*dt;if(t.wet(X,Z)){r.X=X;r.Z=Z}r.speed=hypot(r.dx,r.dz);const w=r.swim||0;o.lean=mix(o.lean,-.86,w);o.hp=mix(o.hp,.80,w);o.edge=mix(o.edge,0,w);o.look=sign(r.ka)*.5;o.free=max(o.free,r.fin);// pulled along he lies flat on the water, with the kite overhead he hangs upright in it
    r.swim=(r.swim||0)+clamp(sst(.55,1.3,r.speed)*(1-.9*(r.hoist||0)*(1-sst(2.4,4.2,r.speed)))*(r.hopY>.35?0:1)-(r.swim||0),-dt*1.8,dt*1.5);if(r.speed>1)r.side=s<0?-1:s>0?1:r.side};
 // CARVED TURN, and riding turned round. The board's stick held down the wind takes him right through it on to the other side, at speed, while the kite flies over. His feet stay in the straps, so he then rides
  // toeside: his back to the kite, his chest to where he goes, the front hand off the bar. Stick let go, he slides the board round under him and rides on his heels again.
  // r.th: how far his body is turned round, in half turns. r.tb: whether he began the turn like that. r.turnTo: where the board's angle ends
  const carving=(r,o,vh)=>{const a=r.turnTo,q=clamp(abs(r.off)/PI);r.th=r.tb?-r.cs*(1-q):r.cs*q;o.ut=sign(r.u||r.side)*max(5,vh*.97);o.acc=1.2;o.lean=mix(.34,.50,sst(.3,1,q));o.edge=mix(.20,-.46,sst(0,.3,q));o.hp=.62;o.face*=1-q;o.look=r.cs*.7*(1-abs(r.th));r.edg+=(.6-r.edg)*.1;
    if(abs(a-r.off)<.16||r.t>3.2){r.off-=a;r.u*=-1;r.side=r.cs;r.edge*=-1;r.th=r.tb?0:r.cs;r.turnTo=null;r.mode='ride';r.t=1;r.tt=0;r.force=r.cs;r.up=0;r.hold=1.3;r.n++;say(r,r.th?'toeside':'heelside')}};
  const uncarve=(r,dt,hold)=>{if(r.th&&(!hold&&(r.tt+=dt)>1.2||r.mode!=='ride'&&r.mode!=='air')){if(!r.back){r.back=true;if(r.mode==='ride'){r.sq-=.9;t.burst([r.X,0,r.Z],26,.55,[r.vx*.5,0,r.vz*.5]);say(r,'switch')}}}else if(hold&&!r.back)r.tt=0;
    if(r.back){r.th-=sign(r.th)*min(abs(r.th),dt*2.4);if(!r.th){r.back=false;r.tt=0}}};
  const rndy=r=>(r.ph*60|0)%4===0;
  /** a slide on the water. Darkslide: the kite going up and the board stick thrown forward, he leans out over the board and hangs on the lines. Toeside, forward: a butterslide */
  const slide=(r,dt,vh,E)=>{const I=r.in,l=I.lean||0,h=r.ka*r.side;
    if(!r.glide){if(I.real&&r.mode==='ride'&&l<-.6&&vh>3.5&&E>.3){const k=abs(r.th)>.9?'butter':r.sent&&h<.5?'dark':null;if(k){r.glide={k,t:0};r.glideK=k;r.sent=null;r.ready=false;r.ten=r.tenT=r.pop=0}}}
    else{const s=r.glide;s.t+=dt;if(r.mode!=='ride'||l>-.35||vh<3||s.t>3.5||s.k==='dark'&&h>.95){r.glide=null;if(s.t>.6&&r.mode!=='wipe')say(r,'slid',{name:s.k==='dark'?'Darkslide':'Butterslide',pts:Math.round(s.t*(s.k==='dark'?50:30)/5)*5,secs:s.t})}}
    return!!r.glide};
  const kiteDown=(r,why)=>{if(why==='crash')rolled(r);r.kd=.001;r.kdp=0;r.low=.02;r.mode='sit';r.t=0;say(r,'kitedown',{why})};
  // THE KITE flies on a ball round the rider, as far away as its lines are long. r.kq: how far it stands from straight downwind (1.57 is the edge of the wind, where it can only hang), r.ka: where on
  // that ring, like the hand of a clock. Its nose points out to the edge when the bar is straight, so that it hangs there; r.kp is how far the bar has turned it, to -1.57 or 1.57 along the ring.
  // It always flies where its nose points, the faster the deeper it is in the wind, and the wind blows it back. So it starts slowly, dips, races through the middle and swoops up at the other end.
  // Big kites turn slower, long lines take longer. With help it stops well above the water and parks itself at 12 o'clock or at about 10 or 2. auto: where it is taken without the bar
  const fly=(r,dt,auto,boost=1)=>{const x=abs(r.in.x)<.06?0:clamp(r.in.x,-1,1),top=r.park===false?1.56:r.mode==='air'&&!r.lp?AIR.low:r.easy?1.2:1.3,wind=t.wind()[1],air=clamp(wind*.95+.3*(r.speed||0),3.5,15),k=air/(r.line||24)*boost,big=clamp(sqrt(9/r.size),.75,1.12);let p;
    if(auto!==undefined)p=clamp((auto-r.ka)*3.4-r.kr*.7,-1.43,1.43);
    else if(r.rise>0){r.rise-=dt;p=abs(r.ka)>1?-sign(r.ka)*.95:0}
    else if(x)p=x*1.5*(x*r.ka>0&&r.park!==false?clamp((top-abs(r.ka))*3.2-r.kr*sign(x)*.45,-.5,1):1)+(r.park===false?.42*sin(r.ka):0);
    else if(r.park===false)p=.42*sin(r.ka)*(abs(r.ka)>.04?1:0);
    else p=r.easy?clamp(((abs(r.ka)<.3?0:sign(r.ka)*.95)-r.ka)*1.7-r.kr*.5,-.7,.7):-r.kr*.35;
    // never quite still: the air is uneven, and the nose hunts a little from side to side
    if(!x&&auto===undefined&&!(r.rise>0))p+=(sin(r.ph*.83)*.6+sin(r.ph*2.1+1.3)*.4)*.075;
    // the ends of the bar steer only through tight lines: with the bar out the kite answers late and turns wide, with it in it is quick
    const grip=.62+.38*min(1,clamp(r.in.pow??.6)/.5)+.12*sst(.6,1,r.in.pow??.6),held=1-.85*(r.slack||0);if(auto===undefined&&!(r.rise>0))p*=min(1,grip*1.02)*held;const turn=10*big*(.55+air/22)*grip*held;r.kw+=(clamp((p-r.kp)*9,-turn,turn)-r.kw)*min(1,dt*16);r.kp+=r.kw*dt;
    const v=k*6.2*big*(1-.65*(r.stall>1?1:0))*(.26+.74*max(0,cos(r.kq)));r.wm+=((r.wm?wind:0)-r.wm)*min(1,dt/5);if(!r.wm)r.wm=wind;
    // it has weight: the nose turns first and the way it flies comes after, so it swings wide through its turns, and gathers speed. A gust pushes it back into the window, then it flies forward again
    const wq=v*cos(r.kp)-k*sin(r.kq)+clamp(wind/r.wm-1,-.4,.4)*.30,wr=v*sin(r.kp)/max(.5,sin(r.kq)),slow=b=>big*boost*b,q0=r.kq+r.vq*dt;
    r.vq+=(wq-r.vq)*min(1,dt*slow(7.5));r.kq=clamp(q0,.55,1.42);if(r.kq!==q0)r.vq=0;
    r.kr+=(wr-r.kr)*min(1,dt*slow(abs(wr)>abs(r.kr)?8.5:9));r.ka+=r.kr*dt;if(abs(r.ka)>=top&&r.kr*r.ka>0&&!(r.rise>0)){r.ka=sign(r.ka)*max(top,abs(r.ka)-r.kr*sign(r.ka)*dt);r.kr=0}
    r.dash=sst(.24,.72,cos(r.kq))};
  /** where that is, and where its nose points: for the picture */
  const place=(r,o)=>{const[to]=t.wind(),W=dir(to),S=dir(to+PI/2),mixed=(a,b,c)=>[W[0]*a+S[0]*b,c,W[2]*a+S[2]*b],sq=sin(r.kq),cq=cos(r.kq),sa=sin(r.ka),ca=cos(r.ka),sp=sin(r.kp),cp=cos(r.kp);
    r.KD=mixed(cq,sq*sa,sq*ca);r.KF=mixed(-sq*cp,cq*sa*cp+ca*sp,cq*ca*cp-sa*sp);o.steer=clamp(r.in.x,-1,1)};
  /** the kite is somewhere else now, and hangs still there */
  const hang=(r,ka)=>{r.ka=ka;r.kr=r.kw=r.kp=r.vq=0;r.kq=1.38;r.rise=0;r.dash=0};
  /** the kite flies again from where the picture shows it, the nose pointing where it points: no jump */
  const from=r=>{if(!r.D)return;const[to]=t.wind(),W=dir(to),S=dir(to+PI/2),D=r.D,w=clamp(D[0]*W[0]+D[2]*W[2],.15,.85),s=D[0]*S[0]+D[2]*S[2];r.kq=clamp(Math.acos(w),.55,1.42);r.ka=clamp(Math.atan2(s,max(.02,D[1])),-1.5,1.5)};
  const drift=(r,v,dt,to)=>{const X=r.X+sin(to)*v*dt,Z=r.Z-cos(to)*v*dt;if(r.mode==='air'||t.wet(X,Z)&&!(r.mode==='sit'&&ob.top(X,Z,.25)>.1)){r.X=X;r.Z=Z}};

  // THE BEACH. He can ride up to the sand. There he steps off, takes the board under his arm and walks: in.walk [x, z] is where to, 1 is as fast as he goes. The kite stays overhead. To launch he wades in to
  // his knees and flies the kite to one side. Not in the lesson, which has its place in the lagoon
  const sand=(X,Z)=>{const q=t.at(X,Z);return q.sd>-12&&q.calm!==false},near=(X,Z)=>{const q=t.at(X,Z);return q.sd<-1&&q.depth>.16&&q.calm!==false};
  // THE JUMP START. On the sand, near the water, he puts the board down across the wind, steps in and leans against the kite; the kite sent up from its side lifts him off, over the last of the beach, and he lands
  // riding. in.jump held and let go does it, or the bar alone: up from the side quickly, and in when it is overhead. It takes a wind that carries him out over water, and enough of it for the way he has to fly
  const SOFT=5.6;   // m/s (20 km/h): slower than this nothing he runs into is a crash
  const LEAP={v:5,far:16,room:14};   // m/s across the wind; so near the water has to be (m), and so much of it behind
  const reach=(r,s,to,wind)=>{const gy=t.at(r.X,r.Z).y;let b=null;for(const u of[-.10,-.35,-.60,.15]){const q=t.axis(r,s>0?u:-u)+(s<0?PI:0),vx=sin(q)*LEAP.v+sin(to)*.2*wind,vz=-cos(q)*LEAP.v-cos(to)*.2*wind,v=hypot(vx,vz),at=d=>[r.X+vx/v*d,r.Z+vz/v*d];let d=0;for(;d<=LEAP.far;d++){const[X,Z]=at(d);if(t.hit(X,gy+1.2,Z)||t.hit(X,gy+2.4,Z)){d=99;break}if(t.wet(X,Z))break}
      if(d>LEAP.far)continue;let room=true;for(let k=2;k<=LEAP.room;k+=3){const[X,Z]=at(d+k);if(!t.wet(X,Z)||t.hit(X,.9,Z))room=false}if(!room)continue;
      // and from where he lands he has to get away: straight on across the wind it stays water
      const[LX,LZ]=at(d+6);const h=t.axis(r,0)+(s<0?PI:0);let away=true;for(let k=5;k<=45;k+=5)if(!t.wet(LX+sin(h)*k,LZ-cos(h)*k))away=false;
      if(away&&(!b||d<b.d-1))b={side:s,u,d,v}}
    return b};
  /** can he leap from here? {side, hop: m he has to rise, u} or {why: 'far' no water that near, 'wind' it blows him along or on to the beach, 'weak' too little wind for the way} */
  const leapFrom=(r,want,to,wind)=>{let c=want?reach(r,want,to,wind):reach(r,r.ka>0?1:-1,to,wind)||reach(r,r.ka>0?-1:1,to,wind);
    if(!c){const o=want&&reach(r,-want,to,wind);if(o)return{why:'side',side:-want};let near_=false;for(let a=0;a<TAU&&!near_;a+=PI/8)for(let d=2;d<=LEAP.far;d+=2)if(t.wet(r.X+sin(a)*d,r.Z-cos(a)*d)){near_=true;break}return{why:near_?'wind':'far'}}
    const E=pullOf(wind,r.size,1),T=(c.d+4.5)/c.v,hop=max(.9,G*T*T/8),most=1.5+3*clamp(E-.35,0,1.4);return E<.45||hop>most?{why:'weak'}:{...c,hop:min(most,hop*1.15)}};
  const ashore=r=>{const q=t.at(r.X,r.Z);r.gy=q.y;Object.assign(r,{mode:'walk',t:0,u:0,loft:0,loftV:0,tug:0,brace_:0,speed:0,off:0,th:0,tb:0,turnTo:null,back:false,swim:0,hoist:0,hopY:0,hopV:0,dx:0,dz:0,sent:null,ready:false,ten:0,tenT:0,pop:0,force:0,over:0,stall:0,calm:0,rx:0,ry:0,gait:0,ask:-4,prep:0,load:0,leap:0,can:null,armed:false,vx:0,vz:0});r.walkH=atan2(sin(r.head0??0),cos(r.head0??0));if(!r.kd&&abs(r.ka)>1.1)r.ka=sign(r.ka)*1.1;say(r,'ashore')};
  // A KITE ON LAND. It does not get up by itself there: a helper comes and launches it with him (landlaunch.js). Where there is no room for that, or the kite lies in the water, it is as always
  // what is solid: trees and stones (snag.js). On foot he stands on top of a stone, and is not in the water there
  const ob=createObstacles(t,say),foot=(X,Z)=>{const q=t.at(X,Z),s=ob.top(X,Z,.12),on=s!==null&&s>(q.y??0)+.05;return{y:on?s:q.y,depth:on&&s>-.05?0:q.depth,sea:q.depth,sd:q.sd,veg:q.veg,calm:q.calm,on}};
  /** his kite hangs in a tree: he stands, sits or falls where he is, until he is helped to the next open beach or water */
  const caught=(r,dt,o)=>{const out=ob.hang(r,dt);r.E=0;r.slack=r.snag.slack;r.kr=r.kw=0;r.lp=null;r.slackT=0;if(r.mode==='walk'){o.ut=0;o.acc=9;o.lean=.1;o.hp=.8;o.edge=0;o.face=0;r.u=0;r.vx=r.vz=0;r.speed*=.85;r.gy=foot(r.X,r.Z).y;o.look=clamp(wrap(atan2(r.KD[0],-r.KD[2])-r.walkH),-1,1);r.prep=r.load=0}
    else if(r.mode!=='air'&&r.mode!=='wipe'){if(r.mode!=='sit'){r.mode='sit';r.t=0;r.turnTo=null;r.th=0;r.sent=null;r.ready=false;r.glide=null}o.ut=0;o.acc=1.6;o.lean=.9;o.hp=.45;o.edge=.9;o.face=0;o.look=0;r.speed=abs(r.u);r.hoist=max(0,(r.hoist||0)-dt*3);r.hopY=r.hopV=0;if(r.lost)floatBoard(r,dt,t.wind()[0],t.wind()[1])}
    const w=r.KD;o.steer=.25*sin(r.snag.t*4)*Math.exp(-r.snag.t*.5);if(!out||r.mode==='air'||r.mode==='wipe')return o;
    const p=ob.refuge(r,(X,Z)=>t.pfit(X,Z)),kind=r.snag.kind;r.snag=null;r.slack=0;r.free_=2;if(!p){say(r,'rescue');return o}
    clear(r);r.lost=null;r.X=p.X;r.Z=p.Z;r.u=0;r.vx=r.vz=r.dx=r.dz=0;r.kd=r.kdp=0;r.low=undefined;r.lineTo=0;r.kept=0;r.over=r.stall=r.calm=0;r.calm=-2;r.rx=r.ry=r.gx=r.gy_=0;r.swim=0;hang(r,0);r.D=[0,.98,.2];r.KD=r.KF=null;
    if(p.beach)ashore(r);else{r.safe=[p.X,p.Z];r.mode='sit';r.t=0;r.clear=0}r.ev.length&&(r.ev=r.ev.filter(e=>e.k!=='ashore'));place(r,o);r.D=r.KD.slice();say(r,'freed',{beach:p.beach,kind});return o};
  const team=createAssist(t,say),onLand=r=>{const D=r.D;if(!D)return false;const l=hypot(D[0],D[2])||1,L=r.line||22,q=t.at(r.X+D[0]/l*L,r.Z+D[2]/l*L);return q.sd>-9&&q.depth<.5};
  const fetchKite=r=>{if(r.aid||r.released||r.school||!(r.kd>1.3)||(r.D?.[1]??1)>.16||r.ph<(r.noAid||0))return false;if(!onLand(r)){r.noAid=r.ph+2;return false}const c=team.plan(r,team.where(r));if(!c){r.noAid=r.ph+3;return false}return c};
  // on foot the bar says where the kite stands. Just launched it stays at 10 or 2 o'clock; the pull that brought it there has to end before the bar counts anew
  const held=r=>{const x=r.in.x;if(abs(x)<.1)r.still=false;else if(!r.still)r.kept=0;return abs(x)>.08&&!r.still?clamp(x,-1,1)*.95:r.kept||0};
  const seconded=(r,dt,o,to)=>{const a=r.aid,now=team.step(r,dt),L=r.line||22,S=dir(to+PI/2);o.ut=0;o.acc=9;o.lean=.1;o.hp=.8;o.edge=0;o.face=0;o.steer=0;r.u=0;r.kd=r.kdp=0;r.low=undefined;r.lineTo=0;r.kv=0;r.prep=r.load=0;r.can=null;r.look_=.5;r.slack=a.slack;
    const hx=r.X,hy=r.gy+1.15,hz=r.Z;let D;
    if(now==='held'){const p=a.pose.p;D=[p[0]-hx,p[1]-hy,p[2]-hz];const l=hypot(...D);D=D.map(v=>v/l);a.kite=p;hang(r,a.s*1.5);r.KF=a.pose.F[2];r.E=a.slack>.3?0:.4;
      // on his way the kite may lie behind him: the bar stays before his body
      const h=atan2(D[0],-D[2]),d=wrap(h-r.walkH);o.steer=clamp(r.in.x||0,-1,1)*(a.slack>.5?.4:1);o.look=clamp(abs(d)>2?a.by*1.1:d,-1.1,1.1);a.by=a.by&&abs(d)>2?a.by:sign(d);a.turn=(a.turn??d)+clamp((abs(d)>.9?a.by*.9:d)-(a.turn??d),-dt*2.5,dt*2.5);if(abs(d)>.9||abs(a.turn-d)>.02){const g=r.walkH+a.turn;const u=sst(0,.5,abs(a.turn-d));D=[sin(g)*(1-.03*u),mix(D[1],.24,u),-cos(g)*(1-.03*u)]}r.KD=D;if(a.age<=dt*1.01){r.D=D.slice();r.kf=r.KF.slice();r.Dv=[0,0,0]}return o}
    r.slack=0;r.E=.4;if(now==='climb'){r.ka=a.s*mix(1.5,AID.to,a.up);r.kq=1.38;r.kr=-a.s*(a.rate||0)*(1.5-AID.to);r.kw=r.vq=0;r.kp=-a.s*clamp((a.rate||0)*.75,-.6,.9);r.dash=0;r.kept=a.s*AID.to;r.still=true;place(r,o)}
    // it is his again, and he takes up his board
    else{fly(r,dt,held(r));place(r,o)}a.kite=[hx+r.KD[0]*L,hy+r.KD[1]*L,hz+r.KD[2]*L];o.look=clamp(wrap(atan2(r.KD[0],-r.KD[2])-r.walkH),-1,1)*.6;
    if(now==='done'){if(a.t>90){r.ka=a.s*AID.to;r.kr=r.kp=0;r.kept=a.s*AID.to;place(r,o);say(r,'aid',{step:'done',side:a.s})}r.mate=a.helper;r.aid=null;r.calm=-2;r.ask=-4;r.free_=1;say(r,'aid',{step:'end'})}return o};
  // THE KITE PULLS HIM ON LAND TOO. At 10 or 2 o'clock with the bar out he leans back against it and stands. Overhead it makes him light, and a gust can take him off his feet; pulled in, or flown through the middle of the wind, it drags him over the sand.
  // He lets the bar out by himself, sits back, digs his heels in, and lands on his feet
  function tugged(r,dt,o,to,wind,deep,go){const D=r.KD||r.D;if(!D)return;const I=r.in,pow=I.pow>.85?I.pow:min(LAND.out,clamp(I.pow??.6)),hi=(r.line||24)*max(0,D[1]);let E=pullOf(wind,r.size,pow)*bite(pow)*trimmed(r)*felt(hi,0,wind);if(r.easy||r.school)E=min(E,.9);r.E=E;
    const P=min(2.4,E*(LIFT.still+LIFT.dive*(r.dash||0)+LIFT.swing*min(1,abs(r.kr)/1.3))),up=P*max(0,D[1]),h=hypot(D[0],D[2])||1,along=P*h,hold=LAND.hold*max(0,1-up)*(1+.5*sst(.1,.6,deep)),off=(r.loft||0)>0;
    if(!off&&up>LAND.lift&&!r.school&&!r.easy){r.loft=.001;r.loftV=.4;if(!(r.loftT>r.ph)){r.loftT=r.ph+8;say(r,'lofted')}}
    if(r.loft>0){r.loftV=min(LAND.top,(r.loftV||0)+(up*Math.exp(-r.loft*.5)-1)*9.8*dt-(r.loftV||0)*.5*dt);r.loft+=r.loftV*dt;if(r.loft<=0){r.sq-=min(1,-r.loftV*.25);r.loft=r.loftV=0;r.tug=min(r.tug||0,1.2)}}
    // what his heels do not hold, pulls him along
    const pull=along-(r.loft>0?0:hold),was=r.tug||0;r.tug=clamp(was+(pull>0?pull*9.8*.55:-5)*dt-was*.5*dt,0,LAND.fast);
    if(r.tug>.05){const v=r.tug*dt,X=r.X+D[0]/h*v,Z=r.Z+D[2]/h*v,q=foot(X,Z);if(!t.hit(X,q.y+1,Z)&&!ob.hit(X,q.y+1,Z,[])&&q.y-r.gy<.5&&!(q.veg>.4&&!(t.at(r.X,r.Z).veg>.4))&&(q.depth<1||deep>=1)){r.X=X;r.Z=Z}else r.tug=0;
      if(r.tug>1&&!(r.tugT>r.ph)){r.tugT=r.ph+8;say(r,'dragged')}if(r.tug>.8&&r.loft<=0&&rndy(r))t.burst([r.X,r.gy,r.Z],3,.2,[D[0],0,D[2]])}
    // the body: turned to the kite when it pulls, sitting back against it, one foot before the other
    const k=sst(.14,.55,along)*(go>.3?.55:1);r.brace_=(r.brace_||0)+(k-(r.brace_||0))*min(1,dt*5);const b=r.brace_;if(go<.15&&b>.3)r.walkH+=wrap(atan2(D[0],-D[2])-r.walkH)*min(1,dt*2.5*b);
    o.lean=mix(o.lean,.16+.55*clamp(along),b);o.hp=mix(o.hp,.66-.10*clamp(along),b);if(r.tug>.3)r.gait=(r.gait||0)+dt*(2+1.6*r.tug);r.gy+=0;r.up_land=r.loft||0}
  function walk(r,dt,o,to,wind){if(r.aid){if(!(r.released&&r.aid.free))return seconded(r,dt,o,to);r.mate=r.aid.helper;r.aid=null}team.idle(r,dt);const plan_=fetchKite(r);if(plan_&&team.begin(r,plan_))return seconded(r,dt,o,to);
    const I=r.in,W=I.walk||[0,0],m=min(1,hypot(W[0],W[1])),here=foot(r.X,r.Z),deep=here.depth,y0=here.y,sd0=here.sd,veg0=here.veg;o.ut=0;o.acc=9;o.lean=.1;o.hp=.8;o.edge=0;o.look=0;o.face=0;r.u=0;r.E=r.kd||r.released?0:.45*(.6+clamp(I.pow));r.KD=r.KF=null;r.clear=0;
    if(r.released&&!r.kd){r.kd=.001;r.kdp=0;r.low=.02;say(r,'kitedown',{why:'release'})}
    const want=abs(I.x)>.22?sign(I.x):0;if(r.kd)r.kd=min(r.kd,15);if(r.kd)relaunch(r,dt,o,r.released||!onLand(r)||r.noAid>r.ph&&r.kd>2.2?want&&r.tip?-r.kds:want:0,wind);else{fly(r,dt,held(r));place(r,o)}
    // the jump start
    const free=!r.kd&&!r.lost&&!r.released;if((r.look_=(r.look_||0)-dt)<=0||I.jump&&!r.pressed){r.look_=.3;r.can=free?leapFrom(r,r.prep>.05&&r.can?.hop?r.can.side:abs(r.ka)>.3?sign(r.ka):0,to,wind):null;
      if(free&&!r.can?.hop){const c=leapFrom(r,0,to,wind);if(c.hop)r.can=c}}   // the kite may be on the side of the land: it still lifts him, and he leaps to where the water is
    if(I.jump&&!r.pressed&&free&&!r.can?.hop)say(r,'nojump',{why:r.can?.why||'far',side:r.can?.side});r.pressed=!!I.jump;
    {const C=free&&m<.12&&r.can?.hop?r.can:null,S_=r.swing;
      // THE SWING. Flown to a side and back up, and the bar pulled in when it is overhead: that is the whole of it, whichever side and however far
      if(!free||m>=.12)r.swing=null;else if(abs(r.ka)>.26&&want)r.swing={s:sign(r.ka),t:0,low:I.pow,far:max(S_?.far||0,abs(r.ka))};else if(S_){S_.t+=dt;S_.low=min(S_.low,I.pow);if(S_.t>2.2)r.swing=null}
      const over=r.swing&&r.ka*r.swing.s<.40&&r.ka*r.swing.s>-.45&&r.swing.t<1.9,pulled=over&&(I.pow>.6&&I.pow>r.swing.low+.12||I.pow>.85);r.up2=!!over;
      if(pulled&&!C&&!r.swing.told){r.swing.told=1;say(r,'nojump',{why:r.can?.why||'far',side:r.can?.side})}
      const set=C&&(I.jump||r.load>0||r.swing);r.prep=clamp((r.prep||0)+(set?3.2:-4)*dt);if(!set){r.load=0;r.armed=false;r.sent=null;r.ready=false;r.up2=false}
      else{r.side=C.side;r.walkH+=wrap(to-r.walkH)*min(1,dt*6);r.off=r.offT=C.side>0?C.u*.4:-C.u*.4;r.leap=C.hop;const h=r.ka*r.side;
        if(I.jump||r.load>0){if(!r.armed){fly(r,dt,r.side*.9,1.6);if(h>.5)r.armed=true}else{fly(r,dt,r.side*.06,1.6);r.load+=dt;r.ready=h<.34&&r.load>.25;if(!I.jump&&r.load>.25&&h<.6||r.load>2.4)launch(r,{c:1,k:sst(.62,.94,r.D?.[1]||0),late:1,when:r.ready?'green':'early'},LEAP.v,to,1,wind);else if(!I.jump&&r.load<=.25)r.load=0,r.armed=false}r.ch=clamp(r.load/.8);place(r,o)}
        else{r.ready=!!over;if(pulled&&I.real&&r.prep>.35){const h=abs(r.ka);r.swing=null;launch(r,{c:1,k:sst(.62,.30,h),late:1,when:h<.3?'green':'early'},LEAP.v,to,1,wind)}}
        const p=r.prep,l=clamp(r.load/.8);o.lean=mix(o.lean,.30+.24*l,p);o.hp=mix(o.hp,.62-.08*l,p);o.edge=mix(o.edge,.10+.12*l,p);o.face=r.side*.35*p;o.look=r.side*.8*p;
        if(r.mode==='air'){r.u=r.side*LEAP.v;r.off=r.offT=C.side>0?C.u:-C.u;r.y=here.y+.08;r.prep=0;r.load=0;r.armed=false;r.clear=9;r.beach=true;r.speed=LEAP.v;t.burst([r.X,here.y,r.Z],14,.3,[0,0,0]);return o}}
      if(r.prep>.02){r.vx=r.vz=0;r.speed*=.8;r.gy=here.y+.05;r.ask=-2;if(!(deep>.2&&near(r.X,r.Z)&&!I.jump&&!r.load))return o}}
    const v=m<.12?0:3*m*mix(1,.42,sst(.08,.8,deep))*(here.on?SNAG.stone+.15:1),stuck=ob.hit(r.X,y0+1,r.Z)==='tree';if(v){const h=atan2(W[0],-W[1]);r.walkH+=wrap(h-r.walkH)*min(1,dt*7);
      const at0=max(y0,-.95),can=(X,Z)=>{const q=foot(X,Z),up=q.y-at0,l=hypot(X-r.X,Z-r.Z);return(q.on||here.on||here.calm===false||q.calm!==false)&&(q.depth<1||deep>=1)&&(q.sd<22||q.sd<=sd0)&&(!(q.veg>.4)||veg0>.4)&&(up<l*1.1+.02||q.on&&up<SNAG.climb)&&!t.hit(X,q.y+1,Z)&&(stuck||!ob.hit(X,q.y+1,Z,[]))};
      const dx=sin(h)*v*dt,dz=-cos(h)*v*dt,X=r.X,Z=r.Z,ahead=foot(X+sin(h)*.28,Z-cos(h)*.28),gy=r.gy??y0;r.climbs=false;
      // a stone before him that is higher than a step: first up, then on
      if(ahead.on&&ahead.y-gy>.32&&ahead.y-at0<SNAG.climb&&!ob.hit(X,ahead.y+1,Z,[])){r.climbs=true;r.gy=min(ahead.y,gy+2.3*dt)}else if(can(X+dx,Z+dz)){r.X+=dx;r.Z+=dz}else if(can(X+dx,Z))r.X+=dx;else if(can(X,Z+dz))r.Z+=dz;
      // off the last stone into the sea: he is in the water, the board on his feet
      else if(here.on&&!r.kd&&!r.lost){const q=foot(X+dx/max(v*dt,1e-4)*1.3,Z+dz/max(v*dt,1e-4)*1.3);if(!q.on&&q.depth>=1&&q.calm!==false){r.X=X+dx/(v*dt)*1.5;r.Z=Z+dz/(v*dt)*1.5;r.mode='sit';r.t=0;r.clear=5;r.off=0;r.u=0;r.hold=0;t.burst([r.X,0,r.Z],18,.5,[0,0,0]);say(r,'dropin');return o}}r.vx=(r.X-X)/max(dt,1e-3);r.vz=(r.Z-Z)/max(dt,1e-3)}else r.vx=r.vz=0;
    const go=hypot(r.vx,r.vz);r.speed+=(go-r.speed)*min(1,dt*8);const g0=r.gait||0;r.gait=g0+dt*(go>.05?2.6+1.9*go:0);if(!v)r.climbs=false;if(!r.climbs){const g=foot(r.X,r.Z);g.y=max(g.y,-.95);if(v&&r.gy>g.y+.1){const n=foot(r.X+sin(r.walkH)*.28,r.Z-cos(r.walkH)*.28);if(n.on)g.y=max(g.y,min(r.gy,n.y))}const d=g.y-(r.gy??g.y);r.gy=g.on||here.on||abs(d)>.25?(r.gy??g.y)+clamp(d,-dt*5,dt*(d>.3?2.2:4)):g.y}
    if(free)tugged(r,dt,o,to,wind,deep,go);else r.tug=r.loft=r.loftV=0;
    if(go>.4&&deep>.04&&Math.floor(r.gait/PI)!==Math.floor(g0/PI))t.burst([r.X,0,r.Z],5,.22,[r.vx*.4,0,r.vz*.4]);
    if(r.lost&&hypot(r.lost.X-r.X,r.lost.Z-r.Z)<1.8){r.lost=null;say(r,'gotboard')}else if(r.lost)floatBoard(r,dt,to,wind);
    // knee-deep, the board on his feet, the kite flown to a side: off he goes
    if(want&&!r.kd&&!r.lost&&abs(r.ka)>.5&&r.ka*want>0){if(deep>.2&&near(r.X,r.Z)){r.mode='sit';r.t=.2;r.side=want;r.clear=9;r.off=0;r.u=0;r.hold=0;say(r,'launch')}else if((r.ask+=dt)>.8){r.ask=-6;say(r,'wade')}}else r.ask=min(r.ask+dt,0);
    return o}
  /** what he does now. o holds the usual values of the body and the kite and is changed and given back */
  function pilot(r,dt,gust,vh,vel,o){fresh(r);if(ob.look(r,dt)){if(r.mode!=='air'&&r.mode!=='wipe')return caught(r,dt,o);   // a jump or a fall goes on to its end first
    const q=fly_(r,dt,gust,vh,vel,o);return r.snag?caught(r,dt,q):q}return saving(r,dt,fly_(r,dt,gust,vh,vel,o))}
  function fly_(r,dt,gust,vh,vel,o){{const w=untwist(r,dt);if(w)say(r,w==='start'?'untwist':'untwisted')}
    const I=r.in,easy=r.easy,[to,wind]=t.wind();if(r.mode==='walk')return walk(r,dt,o,to,wind);team.idle(r,dt);r.kept=0;r.speed=vh;r.KD=r.KF=null;
    // his kite lies on the beach and he stands in the shallows before it: he wades ashore to it
    if(r.mode==='sit'&&r.kd>1.3&&!r.lost&&t.at(r.X,r.Z).depth<1){const c=fetchKite(r);if(c){ashore(r);team.begin(r,c);return walk(r,dt,o,to,wind)}}r.clear=max(0,(r.clear||0)-dt);r.head0=vel;
    // on to the sand; or he lies in the shallows, nobody steers, and he gets up
    if(!r.school&&r.mode!=='air'&&r.mode!=='wipe'){const q=t.at(r.X,r.Z);if(r.mode==='sit'&&q.sd>-12&&(!t.wet(r.X,r.Z)||q.depth<.5&&!(r.clear>0)&&r.t>1.5&&(r.kd>1||abs(I.x)<.2&&abs(r.ka)<.3))){ashore(r);return walk(r,dt,o,to,wind)}
      // the board rides on through the shallows and up the wet sand, where it drags more and more. Past the wet sand he steps off, or falls if he comes too fast; and he steps off where the sand has stopped him
      if(r.mode!=='sit'){const up=above(q),deep=q.depth,on=up>0||deep<.05;r.sand=on;
        if(!(r.clear>0)||up>0){
        if(vh>SHORE.fast&&!easy&&up>SHORE.wet){t.burst([r.X,0,r.Z],30,.6,[0,0,0]);wipe(r,'beach',vh*.8);r.u*=.15;return o}
        if(up>SHORE.wet||on&&vh<SHORE.step&&r.t>.5){ashore(r);return walk(r,dt,o,to,wind)}
        if(deep<SHORE.fins)r.u*=1-min(.5,dt*(on?SHORE.sand:SHORE.slow*(1-sst(.05,SHORE.fins,deep))))}}else r.sand=false}
    // in the water beside a stone he can climb: he takes hold of it and is on his feet
    if(!r.school&&r.mode==='sit'&&!r.kd&&!r.lost&&!(r.clear>0)&&r.t>.6&&!(r.hopY>0)&&abs(I.x)<.3&&(r.rockT=(r.rockT||0)-dt)<0){r.rockT=.2;const s=ob.top(r.X,r.Z,1.3);if(s!==null&&s>.1&&s<2.4){ashore(r);r.gy=max(r.gy,-.95);return walk(r,dt,o,to,wind)}}
    if(r.mode==='load')fly(r,dt,r.side*.08,1.6);else if(r.mode==='wipe')hang(r,r.side*.15);else if(r.mode!=='air'&&!r.kd)fly(r,dt,r.mode==='carve'&&abs(r.in.x)<.12?r.cs*.85:r.force?r.force*.95:undefined,r.mode==='carve'?1.35:1);
    // on the water the kite says where he goes; with the kite in the water, the bar says which end he pulls
    const want=r.kd?(abs(I.x)>.22?sign(I.x):0):abs(r.ka)>.2?sign(r.ka):0,lie=r.mode==='wipe'||r.kd||r.lp;if(!lie){place(r,o);if(r.mode==='load')o.steer=-r.side*.7;else if(r.force)o.steer=r.force*.6}
    // ---------- the kite's pull. With help the bar goes out by itself in a gust
    let E=pullOf(wind,r.size,clamp(I.pow))*bite(clamp(I.pow));if(easy)E=min(E,max(1.3,.4*pullOf(wind,r.size,.6)));E*=trimmed(r);const high_=(r.line||24)*max(0,r.KD?.[1]??r.D?.[1]??.7),still_=felt(high_,0,wind),course=(r.mode==='ride'||r.mode==='load'?felt(high_,vh*cos(vel-to),wind):still_)/still_;E*=still_*course;if(r.kd||r.released)E=0;
    if(I.one){const down=r.kr*r.side>0,k=r.mode==='ride'||r.mode==='off'||r.mode==='turn'?sst(PUMP.from,PUMP.to,abs(r.kr))*(down?1:PUMP.up):0;r.pumped=(r.pumped||0)+(k-(r.pumped||0))*min(1,dt*(k>(r.pumped||0)?6:1.6));if(E<PUMP.top)E=min(PUMP.top,E*(1+PUMP.gain*r.pumped))}
    // SLACK LINES. The kite feels the wind less the speed he closes on it with. Ride down the wind, at the kite, with the bar out, and the lines sag and the pull goes; flying the kite about makes its own wind
    // and holds them. Edge away again and they come tight with a jerk
    {const riding=(r.mode==='ride'||r.mode==='load')&&!r.kd&&!r.released&&!r.school&&!r.lost,out=1-sst(.2,.5,clamp(I.pow)),
      goal=riding?out*sst(.35,.66,vh*cos(vel-to)/max(wind,1))*(1-.7*sst(.3,1.2,abs(r.kr||0))):0;
    r.slack=(r.slack||0)+(goal-(r.slack||0))*min(1,dt*(goal>(r.slack||0)?3:5));r.peak=max(r.peak||0,r.slack);E*=1-sst(.1,.6,r.slack);   // a slack line pulls nothing at all
    r.slackT=r.slack>.65?(r.slackT||0)+dt:max(0,(r.slackT||0)-dt*2);if(r.slackT>.3&&!r.saidSlack){r.saidSlack=true;say(r,'slack')}if(r.slack<.2)r.saidSlack=false;
    if(r.slack<.2&&r.peak>.6){if(riding){r.sq-=.45*r.peak;say(r,'snatch')}r.peak=0}
    // held there, the kite has nothing to fly on and drops out of the sky. With help it does not come to that
    if(r.slackT>2.5&&!easy){r.slackT=0;kiteDown(r,'slack');E=0}}
    r.E=E;r.age=(r.age||0)+dt;r.day=(r.day||wind)+(wind-(r.day||wind))*min(1,dt/min(40,.5+r.age*.6));
    if(r.released&&!r.kd&&r.mode!=='air'&&r.mode!=='wipe')kiteDown(r,'release');
    r.lb+=(clamp(I.lean||0,-1,1)-r.lb)*min(1,dt*10);const plane=E>.3?1:.25,/* off the wind he has less pull, but the board no longer has to hold against it: as fast, and faster */top=clamp(wind*1.13*sqrt(clamp(E/course,0,1.5)),0,13.5)*plane*(r.board?.speed||1);
    const high=mix(.06,.37,sst(1.5,6.2,vh))*sst(.25,.8,E),
      // the bar held hard the way he rides takes the kite low into the wind: it pulls him off downwind, until he straightens the bar
      // THE STANCE FOR A JUMP. The kite on its way up to 12 while the board runs: a rider drops on to his back heel, straightens the front leg and carves hard up the wind against it. He does that by himself,
      // unless the stick holds the board down the wind, which is how a turn begins
      slid=r.slid=(r.slid||0)+((slide(r,dt,vh,E)?1:0)-(r.slid||0))*min(1,dt*6),
      brace=r.brace=(r.brace||0)+((I.real&&r.mode==='ride'&&r.sent&&(I.y||0)>-.3?1:0)-(r.brace||0))*min(1,dt*7),
      // unless he holds his edge against it: heels down or the board set up the wind, he takes the power and keeps climbing. Far too much of it drags him off all the same
      grip=max(sst(.2,.7,r.lb),sst(.2,.6,I.y||0))*(1-sst(1.45,1.8,E)),
      hard=r.mode==='ride'&&!r.force?sst(.45,.95,I.x*r.side)*sst(.6,1.0,r.ka*r.side)*(1-grip):0,Y=clamp((I.y||0)+(r.lb>0?.3:.75)*r.lb,-1,1),up0=Y>0?Y*high*(1-.35*abs(r.th)):Y*1.3;r.bear+=(hard-r.bear)*min(1,dt*(hard>r.bear?1.3:1.0));const up1=mix(up0,-1.25,r.bear),up=mix(mix(up1,max(up1,.6),brace),-1.1,r.glide?.k==='dark'?slid:0);
    if(I.y>.6&&!want&&r.mode!=='air'){if((r.push=(r.push||0)+dt)>.7){r.push=-9;say(r,'wind')}}else if(r.push>0||want)r.push=min(0,r.push||0);
    if((r.hold-=dt)<0)r.force=0;const side=r.force||want,offFor=(s,u)=>s>0?u:-u,head=(s,u)=>t.axis(r,offFor(s,u))+(s<0?PI:0),far=vh*2.1+9,
      sea=(s,c)=>{const q=head(s,c);return t.at(r.X+sin(q)*20,r.Z-cos(q)*20).sd},off_=s=>[.1,-.4,.3,.5].reduce((a,c)=>sea(s,c)<sea(s,a)-2?c:a,-.1);   // off a beach: how far up or down the wind leads away from the sand on that side
    // the weight on his feet: 0 on the front one with the board flat, .5 riding along, 1 on the back heel
    r.edg+=(sst(3,6,vh)*clamp(.5+.5*(r.force?0:clamp((I.y||0)*.6+r.lb,-1,1))-.5*r.bear)-r.edg)*min(1,dt*10);
    // too much bar for the wind holds the kite back until it stalls
    r.stall=!r.kd&&r.mode!=='air'&&I.pow>.93&&(I.trim||0)<.5&&pullOf(wind,r.size,.6)<.72?r.stall+dt:max(0,min(1.6,r.stall)-dt*1.5);if(r.stall>1&&!r.stalled){r.stalled=true;say(r,'stall')}if(!r.stall)r.stalled=false;
    // and if he still holds on, it falls back into the water. With help it does not come to that
    if(r.stall>1&&!easy&&I.pow>.93){if((r.fall=(r.fall||0)+dt)>4){r.fall=r.stall=0;kiteDown(r,'stall');E=r.E=0}}else r.fall=0;
    if(r.park===false&&!r.kd&&!(r.rise>0)&&abs(r.ka)>=1.555&&r.mode!=='wipe'){kiteDown(r,'flown');E=r.E=0}
    if(r.mode!=='air')r.offT=offFor(r.side,r.force?r.up:up);r.offN=0;
    // slow or lying in the water the kite and the chop carry him downwind
    if(r.mode!=='air')drift(r,(r.school?.stay&&r.mode==='sit'?0:r.lost&&r.mode==='sit'&&!r.kd?0:.75)*(1-sst(1,4.5,vh)),dt,to);
    if(t.wet(r.X,r.Z)&&r.mode!=='air')r.safe=[r.X,r.Z];
    r.bo+=((r.boT>0?1:0)-r.bo)*min(1,dt*9);
    if(r.lost)floatBoard(r,dt,to,wind);if(!r.lost||r.mode!=='sit'||r.kd)r.swim=max(0,(r.swim||0)-dt*2);
    // ---------- too little wind: the kite comes down. In the shadow of trees, or in a hole between gusts
    r.calm=wind<2.6&&!r.kd?r.calm+dt:0;if(r.calm>1.4&&r.mode!=='air'&&r.mode!=='wipe')kiteDown(r,'calm');
    // ---------- things in the way. Slowly he only bumps into them and stops; at speed it is a crash
    const bump=()=>{const q=hypot(r.vx,r.vz)||1;r.X-=r.vx/q*.5;r.Z-=r.vz/q*.5;r.u*=-.12;r.sq-=.35;r.mode='sit';r.t=0;r.sent=null;r.ready=false;r.ten=r.tenT=0;r.turnTo=null;r.th=0;if((r.bumped||0)<r.ph){r.bumped=r.ph+2;say(r,'bump')}return o};
    if((r.check-=dt)<0&&r.mode!=='wipe'&&r.mode!=='sit'){r.check=.08;
      for(const q of t.riders())if(q!==r&&hypot(q.X-r.X,q.Z-r.Z)<1.9&&abs((q.y||0)-r.y)<1.5&&vh>2){if(vh<SOFT)return bump();wipe(r,'rider',4);t.burst([r.X,0,r.Z],40,.9,[0,0,0]);r.u*=.2;return o}
      if(t.hit(r.X,max(0,r.y)+.9,r.Z)||ob.hit(r.X,max(0,r.y)+1.1,r.Z)==='tree'||ob.top(r.X,r.Z)>max(0,r.y)+.3||ob.top(r.X+r.vx*.09,r.Z+r.vz*.09)>max(0,r.y)+.3){if(vh<SOFT&&r.mode!=='air')return bump();wipe(r,'thing',7);r.u=0;[r.X,r.Z]=r.last||r.safe;return o}r.last=r.safe.slice()}

    if(r.mode!=='carve'&&r.glide?.k!=='butter')uncarve(r,dt,!I.one&&((I.y||0)<-.3||(I.y||0)>.3));
    if(r.mode!=='sit'&&(r.hoist||r.hopY)){r.hoist=max(0,r.hoist-dt*3);r.hopY=r.hopV=0}
    if(r.mode==='ride'||r.mode==='load'){
      if(r.th){o.lean*=.86;o.face*=1-abs(r.th);o.look*=1-.75*abs(r.th)}
      // the stick held right down the wind, or towards the new side while the kite goes over
      const over=want===-r.side||r.kr*r.side<-.35&&r.ka*r.side<.5;r.deep=I.y<-.65&&vh>4.2&&(easy||over)?r.deep+dt:0;
      if(r.deep>(over?.10:.25)&&r.mode==='ride'&&!r.force&&!r.back&&!r.sent){const q=head(-r.side,0),w=to;if(t.pfit(r.X+sin(q)*22+sin(w)*9,r.Z-cos(q)*22-cos(w)*9)&&t.pfit(r.X+sin(w)*13,r.Z-cos(w)*13)){r.deep=0;r.mode='carve';r.t=0;r.cs=-r.side;r.tb=abs(r.th)>.5?1:0;r.turnTo=-r.side*PI;r.ten=0;say(r,'carve');carving(r,o,vh);return o}}
      const f=r.force?r.up:up,load=r.mode==='load'||!!r.sent,go=want||r.force||load;
      r.stage=vh<6.2&&r.t<2.5?'flat':'edge';o.edge=mix(.03,.62,r.edg);o.lean+=.30*(r.edg-.45)+.22*max(0,r.lb);o.hp+=-.07*(1-sst(3,6,vh))+.045*r.ten;
      o.ut=go?r.side*top*(1+.14*sst(.4,0,r.edg))*(load?.92:.35+.65*max(sst(.15,.6,abs(r.ka)),-.8*min(0,f),I.one?min(1,1.3*(r.pumped||0)):0))*(1+.20*r.dash)*(1+.24*max(0,r.lb))*(1-.72*max(0,f)-.10*max(0,-f)):r.side*vh*.3;o.acc=go?mix(.45,1.05,clamp(E))*(1+.9*r.dash)*(1+.3*sst(.4,.1,r.edg)+.8*max(0,r.lb)):.55;o.lean+=.12*(clamp(E,.4,1.6)-1)+.16*r.dash;
      o.acc*=1-.6*r.slack;   // nothing pulls or brakes him: he glides on what speed he has
      // sliding: chest forward over the board, hanging from the lines, the board flat and across
      if(slid>.01){const q=r.glideK==='dark'?slid:slid*.6;o.lean=mix(o.lean,-.95,q);o.hp=mix(o.hp,.66,q);o.edge=mix(o.edge,.1,q);if(r.glide&&(r.spray=(r.spray||0)-dt)<0){r.spray=.07;t.burst([r.X,0,r.Z],7,.5,[r.vx*.6,0,r.vz*.6])}}
      o.lean=mix(o.lean,.84,brace);o.hp=mix(o.hp,.52,brace);o.edge=mix(o.edge,.64,brace);
      o.lean=mix(o.lean,.06,r.slack);o.edge=mix(o.edge,.08,r.slack);   // and there is nothing to lean back against: he comes upright
      if(E<.45&&go&&I.pow<.3&&!(r.slack>.4)){r.limp=(r.limp||0)+dt;if(r.limp>1.6){r.limp=-14;say(r,'barout')}}else r.limp=min(0,r.limp||0);
      if(E<.45&&go&&I.pow>=.3&&!(r.slack>.4)){r.weak=(r.weak||0)+dt;if(r.weak>2.5){r.weak=-12;say(r,'weak')}}else r.weak=min(0,r.weak||0);
      // much pull, in a gust or with the bar right in: the edge slips and he slides down the wind, but he stays on the board. Only a kite far too big for the day throws him over it, and only without help:
      // first the warning, then three seconds and more to push the bar up
      if(E>1.7&&vh>4){const st=r.board?.stable||1;drift(r,min(3,(E-1.5)*2.6)/st,dt,to);o.lean+=.12;
        if(!easy&&E>2&&pullOf(r.day,r.size,.6)*trimmed(r)>1.8)r.over+=dt*clamp(E-1.2,.5,1)*(1-.6*max(0,r.lb))/max(1,st);else r.over=max(0,r.over-dt*2);
        if(r.over>.5&&!r.warned){r.warned=true;say(r,'over')}if(r.over>4){r.warned=false;t.burst([r.X,0,r.Z],60,1.1,[r.vx,0,r.vz]);r.rx=2.6;wipe(r,'thrown',7);r.u*=.3;return o}}else{r.over=max(0,r.over-dt*2);if(!r.over)r.warned=false}
      // a beach is a place to go to, the reef and the breakers are not. For the first seconds off the beach he keeps clear of it
      const ok=r.school?t.pfit:r.clear>0?near:(X,Z)=>t.pfit(X,Z)||sand(X,Z),out=!ok(r.X+sin(vel)*far,r.Z-cos(vel)*far)||!ok(r.X+sin(vel)*far*.5,r.Z-cos(vel)*far*.5);
      if(easy&&r.clear>0&&!r.school&&t.at(r.X,r.Z).sd>-25)r.offT=offFor(r.side,off_(r.side));
      else if(easy&&out&&vh>1){let u=null;for(const c of[.25,.44,-.45,-.75]){const q=head(r.side,c);if(ok(r.X+sin(q)*far,r.Z-cos(q)*far)&&ok(r.X+sin(q)*far*2,r.Z-cos(q)*far*2)){u=c;break}}
        if(u!==null&&r.t>.4)r.offT=offFor(r.side,u);else{r.force=-r.side;r.up=0;for(const c of[0,.25,-.3,.44,-.6]){const q=head(-r.side,c);if(ok(r.X+sin(q)*30,r.Z-cos(q)*30)){r.up=c;break}}r.hold=4.5;say(r,'edge')}}
      if(r.school&&vh>1&&!easy&&!t.pfit(r.X+sin(vel)*2.5,r.Z-cos(vel)*2.5)){t.burst([r.X,0,r.Z],30,.6,[0,0,0]);wipe(r,'beach',vh*.8);r.u*=.15;return o}
      const now=r.force||want;if(now&&now!==r.side){r.mode=vh>2?'turn':'off';if(r.mode==='off')r.side=now;r.t=0;r.ch=r.load=0;r.T=1;return o}
      if(!now&&vh<.8){if((r.idle+=dt)>.9){r.mode='sit';r.t=0;r.idle=0}}else r.idle=0;
      if(r.askBlind){r.askBlind=false;if(r.th){r.tt=9;r.back=false}else if(vh>3.5&&E>.3){launch(r,{c:.5,k:0,late:1,when:'pop',hop:1},vh,vel,max(E,.5),wind);trick(r,'blind');return o}else say(r,'slow')}
      // over the top of a steep wave at speed the board leaves the water by itself
      if(r.kicker&&vh>3.2&&r.mode==='ride'){const k=r.kicker;r.kicker=0;launch(r,{c:.5,k:0,late:1,when:'wave',hop:k*k/(2*G)},vh,vel,max(E,.5),wind);return o}
      if(I.real&&r.mode==='ride'&&!r.glide){edging(r,dt,vh,vel,E,wind);if(r.mode==='air')return o;sending(r,dt,vh,vel,E,wind);if(r.mode==='air')return o}
      // JUMP. Held: he digs the edge in and the kite climbs. Let go when it is overhead: too soon and it only pulls him along, too late and the edge is gone
      if(I.jump&&!r.spent){if(vh>2.6&&E>.35){if(r.mode!=='load'){r.mode='load';r.t=0;r.load=0}r.load+=dt}else if(!r.told){r.told=true;say(r,E>.35?'slow':'weak')}}if(!I.jump)r.told=r.spent=false;
      if(r.mode==='load'){const L=r.load,c=r.ch=clamp(L/1.05),k=sst(.62,.94,r.D?.[1]||0),late=I.one?1:1-.65*clamp((L-1.35)/.65);r.ready=I.one?L>=1.05:k>.8&&L>=1&&L<1.4;
        o.lean=mix(o.lean,.78,c);o.hp=mix(.70,.50,c);o.edge=mix(o.edge,.58,c);
        if(!I.jump||L>(I.one?6:2.1)){r.spent=I.jump;launch(r,{c,k:I.one?max(k,.8):k,late,when:L<1?'early':I.one||L<1.4?'green':'late'},vh,vel,E,wind)}}
    }else if(r.mode==='carve'){carving(r,o,vh);if(r.mode==='carve'&&vh<2.5){if(abs(r.off)>PI/2){r.off-=r.turnTo;r.side=r.cs}r.turnTo=null;r.th=0;r.mode='sit';r.t=0;r.u=0}
    }else if(r.mode==='turn'){o.ut=0;o.acc=r.t<.3?1.1:2.6;o.lean=mix(.46,.36,sst(0,r.T,r.t));o.hp=.60;o.edge=.40;o.face=r.side*.30*(1-sst(.2,r.T,r.t));o.look=mix(r.side*1.1,-r.side*.8,sst(.2,r.T*.9,r.t));
      if(side===r.side&&r.t<.5){r.mode='ride';r.t=1}else if(abs(r.u)<2.3&&r.t>.6){r.side*=-1;r.n++;r.mode='off';r.t=0}
    }else if(r.mode==='off'){if(I.real){sending(r,dt,vh,vel,E,wind);if(r.mode==='air')return o}// WATER START. He rises like from a sofa, over the heels, on to a flat board with its front tip a little downwind, and stays low until it runs; pressing the heels helps him up
      const q=sst(-.6,1.4,r.t),up=sst(.15,1.05,r.t);r.stage=r.t<.75?'stand':'flat';r.offT=offFor(r.side,easy&&r.clear>0?off_(r.side):-.40*(1-sst(.7,1.7,r.t)));o.ut=r.side*top*q*(1+.25*max(0,r.lb)*(1-up));o.acc=mix(2.6,1.2,q)*clamp(E,.4,1);o.lean=mix(.95,.42,up);o.hp=mix(.42,.56,up);o.edge=mix(1.05,.06,up);if(E<.36&&r.t>1.1&&vh<2.2){r.mode='sit';r.t=-1.5;say(r,pullOf(wind,r.size,1)<.62?'weak':'sink')}   // the bar out, or the kite not dived: nothing stands him up
      else if(r.t>1.7||side&&side!==r.side&&r.t>.6){r.mode='ride';r.t=0}
    }else if(r.mode==='air'){air(r,dt,o,to,wind,E,vh)}
    else if(r.mode==='wipe'){o.ut=0;o.acc=2.2;o.Kth=.2*r.side;o.Kph=r.drop?.5:1.25;o.lean=1.15;o.hp=.5;o.edge=.9;o.free=1;o.look=0;r.rx+=(0-r.rx)*min(1,dt*2.4);r.ry+=(0-r.ry)*min(1,dt*2.4);
      if(r.t>r.wipeT){r.rx=r.ry=0;if(r.drop){r.drop=false;kiteDown(r,'crash')}else{r.mode='sit';r.t=0}}
    }else if(r.mode==='sit'){r.stage='float';o.ut=0;o.acc=2;o.lean=1.0;o.hp=.41;o.edge=1.05;o.face=0;o.look=sin(r.ph*.23)*.7;
      lifted(r,dt,o,wind);if(r.bed<STAND){const s=1-r.prop;o.lean=mix(o.lean,.08,s);o.hp=mix(o.hp,.80,s);o.edge=mix(o.edge,0,s)}   // shallow and no pull: he stands up
      if(r.kd)relaunch(r,dt,o,want,wind);
      else if(r.lost)drag(r,dt,o,to,E);
      else if(side&&r.t>.35&&!r.school?.stay&&!(r.hopY>0)){const q=head(side,0);r.side=side;if(r.clear>0?easy&&sea(side,off_(side))>t.at(r.X,r.Z).sd-6&&sea(-side,off_(-side))<sea(side,off_(side))-4:!t.pfit(r.X+sin(q)*12,r.Z-cos(q)*12)){r.side=-side;r.force=-side;r.up=0;r.hold=r.clear>0?6:2.5}r.mode='off';r.t=0}}
    if(r.mode==='ride'&&r.lb>.85&&r.tenT>7&&!r.sent)o.free=1;return o}   // laid out in a very long carve he trails a hand over the water

  // The kite in the water lies on its front edge, nose down. One end of the bar pulled: that tip comes nearer, the wind pushes the kite to that same side, along the water, until it stands on the tip at the edge
  // of the wind. There it waits. Now the other end is the UPPER tip's: that one pulled steers it up into the air. Let go too soon and it falls back. With help it does both by itself. Without wind it stays down
  function relaunch(r,dt,o,want,wind){const[to]=t.wind();r.kd+=dt;const help=r.easy&&!r.school,EDGE=.84,at=r.tip=r.kdp>=EDGE||!!r.tip&&r.kdp>.70,s=r.released?0:want||(help&&r.kd>1.6?r.kds&&r.kdp>.02?r.kds:r.side:0),rate=dt/FLIGHT.relaunch*clamp(wind/8,.7,1.35);
    r.wait=at?(r.wait||0)+dt:0;if(at&&r.wait<=dt)say(r,'upper',{side:-r.kds});
    if(wind<=3||!s)r.kdp=max(0,r.kdp-dt*(at?.02:.3));else if(at){if(s===-r.kds||help&&!want&&r.wait>.7||r.kdp>EDGE+.03)r.kdp=max(EDGE,r.kdp)+rate*.75}
    else if(r.kds&&s!==r.kds&&r.kdp>.05)r.kdp=max(0,r.kdp-dt*.3);else{r.kds=s;r.kdp=min(EDGE,r.kdp+rate)}if(r.released){r.kd=.001;r.kdp=0}
    const e=r.kds||r.side;if(r.kd<=dt*1.5||r.ks===undefined)r.ks=e;   // it drifts over to the other side, it doesn't jump
    const q=clamp(r.kdp),turn=sst(0,.38,q),run=sst(.22,.84,q),bob=.012*sin(r.ph*1.9)+.05*turn*(1-run)*sin(r.ph*5.3),az=(r.ks+=(e-r.ks)*(1-Math.exp(-dt*1.4)))*mix(.25,1.36,run),h=mix(.012,.098,turn)+bob*.5+.13*sst(.86,1,q),b=1.9*turn+bob*2+.6*sst(.86,1,q),A=dir(to+az),T=dir(to+az+e*PI/2);
    o.Kth=az;o.Kph=h;o.steer=s*.9;o.lean=.9;r.kv=.9;r.low=0;r.KF=[T[0]*sin(b),-cos(b),T[2]*sin(b)];r.lineTo=turn>.55?1:-1;
    if(q>.45&&q<.97&&rndy(r)){const X=r.X+A[0]*(r.line||24),Z=r.Z+A[2]*(r.line||24);t.burst([X,.1,Z],3,.35,[T[0]*2,0,T[2]*2])}   // the tip drags through the water
    if(r.kdp>=1){r.kd=0;r.kdp=0;r.low=undefined;r.kv=0;hang(r,e*1.36);from(r);r.kp=-e*.5;r.rise=2.6;r.lineTo=0;place(r,o);r.t=-1.2;r.calm=-2;r.stuck=0;say(r,'relaunch');return}
    if(!want&&r.kd>4&&!r.asked){r.asked=true;say(r,'pull')}if(want)r.asked=false;
    if(r.kd>(r.school?1e9:wind>3&&(want||r.kdp>.1)?60:22)){r.kd=0;hang(r,0);r.low=undefined;say(r,'rescue')}}

  // In the air: gravity against the kite. It carries him when it is overhead and the bar is in, less in a lull or with the bar out, hardly at all while it loops
  function air(r,dt,o,to,wind,E,vh){const easy=r.easy;
    // off the beach and not far enough: he comes down on the sand on his feet
    if(r.beach&&r.vy<0){const q=t.at(r.X,r.Z);if(q.sd>-3&&r.y<q.y+.12){r.air=0;r.y=q.y;r.beach=false;r.head0=t.axis(r,0);ashore(r);say(r,'short');return}}
    r.top=max(r.top,r.y);r.long=r.t;let g=G,yank=0;const I=r.in,T0=left(r);
    // DIVE. JUMP pressed again sends the kite down in front of him: in the last second it catches him, sooner its lift is gone before he is down
    if(!I.jump)r.spent=false;else if(!r.spent&&!r.dive&&!r.lp){r.spent=true;r.dive=T0>DIVE[1]?'early':T0>DIVE[0]?'good':'late';r.dived=r.t}
    r.cue=!r.dive&&!r.lp&&T0>DIVE[0]&&T0<=DIVE[1]&&r.vy<0;
    if(r.lp){const p=(r.lp.t+=dt)/loopFor(r.size),a=p*TAU,low=sst(.12,.3,p)*(1-sst(.62,.78,p)),dn=sst(.7,.85,p)*(1-sst(1.1,1.4,p));o.Kth=r.side*(.12+.80*sin(a));o.Kph=.88+.50*cos(a);r.kv=3.6;o.steer=r.side*.9;g=mix(G*mix(1.55,1,clamp(E/.75)),8.6,low);g=mix(g,2.7,dn);yank=low;if(p>1.4){r.lp=null;r.kv=0;hang(r,r.side*.4);from(r)}}
    // the bar held hard on, high up: the kite goes right round
    else if(I.real&&(r.loopT=I.x*r.side>.85?r.loopT+dt:0)>.5&&T0>loopFor(r.size)*.95){r.loopT=0;trick(r,'loop')}
    else{const own=abs(r.in.x)>.08;fly(r,dt,r.dive?(r.diveTo||r.side)*.85:own?undefined:r.hop1?r.ka:T0<(easy?1.1:AIR.from)&&r.vy<0?(easy?1.15:1)*AIR.lean*r.side:easy&&I.real?r.side*.08:r.ka,1.7);place(r,o);if(r.dive)o.steer=(r.diveTo||r.side)*.8;
      // flown forward by hand in the last second is a dive like the one of the button
      // to the other side too: he comes down riding the other way
      if(!r.dive&&abs(r.in.x)>.35&&T0<AIR.hand&&r.vy<0&&r.ka*sign(r.in.x)<.7){r.diveTo=sign(r.in.x);r.dive=T0>DIVE[0]?'good':'late';r.dived=r.t}}
    // the lines: where the kite stands is where he is drawn. Away from overhead it carries him less and pulls him along more; flown forward in the last second it does both, for a moment: that is a soft landing at speed
    const W=dir(to),S=dir(to+PI/2);if(r.as===undefined){r.as=r.u*cos(r.off);r.aw=-r.u*sin(r.off)}
    const K=[sin(r.kq)*sin(r.ka),sin(r.kq)*cos(r.ka),cos(r.kq)],F=linePull({D:K,E,kr:r.sw=(r.sw||0)+(hypot(r.kr,r.vq*.7)-(r.sw||0))*min(1,dt/AIR.feel),w:r.aw,wind,side:r.side,t:r.t,up:r.vy>0||r.dive==='early'});
    if(r.lp){r.as+=yank*4*r.side*dt;r.aw+=yank*9*dt}else{const a=min(9.2,9.8-F[1]);g=max(r.vy>0?G:1.5,a*(r.dive==='early'?1.2:1));if(r.vy<-AIR.slow)r.vy=min(-AIR.slow,r.vy+(g-max(a,-7))*dt);r.as+=F[0]*dt;r.aw+=F[2]*dt}
    const k=1-AIR.drag*dt,run=r.vy<0?.18*(1-sst(.3,.7,T0)):0;r.as*=k;r.aw*=k;const q_=hypot(r.as,r.aw);if(q_>AIR.top){r.as*=AIR.top/q_;r.aw*=AIR.top/q_}
    // the board points where he flies, as far as it turns; what is left over carries him sideways
    const way=r.as*r.side>.4?clamp(-Math.atan(r.aw/r.as)-r.side*run,r.side>0?-1.25:-.5,r.side>0?.5:1.25):r.off;r.off+=clamp(way-r.off,-AIR.turn*dt,AIR.turn*dt);r.offT=r.off;const vs=r.as*cos(r.off)-r.aw*sin(r.off);
    {const rs=r.as-vs*cos(r.off),rw=r.aw+vs*sin(r.off);r.X+=(S[0]*rs+W[0]*rw)*dt;r.Z+=(S[2]*rs+W[2]*rw)*dt}r.g=g;const T=left(r),all=r.t+T,f=clamp(r.t/all);
    // coming down he points the board a little down the wind, to land running
    r.brace=0;
    // coming down he sends the kite forward again: it pulls him out of the fall. That is DIVE, or the bar pulled the way he rides
    if(r.dive==='good'||r.dive==='late')r.redirect=min(1,r.redirect+dt*3.2);else if(T<1.1&&easy)r.redirect=min(1,r.redirect+dt*1.6);
    r.u=vs;o.ut=vs;o.acc=0;o.lean=mix(.5,.16,sst(0,.3,f))+.16*sst(.75,1,f);o.edge=mix(.4,-.05,sst(0,.3,f));o.look=r.side*.9;
    const busy=abs(r.gx-r.rx)+abs(r.gy-r.ry)>.3;o.hp=mix(.74,busy?.44:.52,sin(PI*clamp(f*1.05)));if(!busy&&T<.45)o.hp=.70;
    // a body turns as fast as it turns: tucked in a little faster, and no faster because the water comes
    const wake=r.vy<0&&T<SAVE.feel&&instinct(r,T),lim=TURN*(wake?SAVE.quick:r.grab>.5?1.15:1),turned=I.real&&!wake&&turning(r,dt,lim,T);if(!turned){const go=(goal,c,w)=>{const n=goal-c,v=sign(n)*min(lim,abs(n)*(wake?11:7)+.15);w+=(v-w)*min(1,dt*(wake?16:9));const s=w*dt;return abs(s)>=abs(n)?[goal,0]:[c+s,w]};[r.rx,r.wx]=go(r.gx,r.rx,r.wx);[r.ry,r.wy]=go(r.gy,r.ry,r.wy)}
    if(I.real)rounds(r);r.grabT-=dt;r.oneT-=dt;r.boT-=dt;r.footT=(r.footT||0)-dt;o.grab=r.grabT>0||r.boT>0?1:0;if(o.grab)o.hp=.42;o.free=r.oneT>0?1:0}

  // HIS INSTINCT. Just above the water and not upright: he goes on round if there is time for it, or turns back to where he came from. A turn given up does not count
  function instinct(r,T){if(r.lp)return false;const f=r.feel_||(r.feel_={});let on=false;
    for(const k of['x','y']){if(k==='y'&&r.done.includes('blind'))continue;   // that half turn he means to land
      const a=r['r'+k],g=r['g'+k],w=r['w'+k];if(f[k]!==g||r.push===k){const d=sign(w)||sign(g-a)||1,next=(d>0?Math.ceil(a/TAU-.03):Math.floor(a/TAU+.03))*TAU,near=Math.round(a/TAU)*TAU,goal=abs(g-a)<.1&&abs(near-a)<.1?near:abs(next-a)/(TURN*SAVE.quick)+.07<T?next:near;
        if(r.push===k)r.push=null;else for(let n=Math.round((abs(g)-abs(goal))/TAU);n>0&&r.asked>0;n--){const i=r.done.findLastIndex(q=>TRICKS[q]&&(k==='x'?TRICKS[q].rx:TRICKS[q].ry));if(i<0)break;r.done.splice(i,1);r.asked--}
        r['g'+k]=f[k]=goal}if(abs(f[k]-a)>.12)on=true}return on}
  // TURNING WITH THE BOARD. in.roll (1 forward, -1 back) and in.spin (1 right, -1 left): the feet throw the board round and he follows for as long as they push. Let go, he opens up: more than a third
  // of the way round he comes on to the next upright, less and he swings back. Pushed against a turn, it slows down. A round counts when most of it is done
  function turning(r,dt,lim,T){const I=r.in,q=I.roll||0,p=-(I.spin||0),ax=abs(q)>=abs(p)?'x':'y',f=ax==='x'?q:p,at=ax==='x'?r.rx:r.ry,w=ax==='x'?r.wx:r.wy,still=abs(r.rx-r.gx)+abs(r.ry-r.gy)<.2&&!r.push;
    if(abs(f)<.4||r.lp||still&&T<.5||r.push&&r.push!==ax){if(r.push){const k=r.push,a=k==='x'?r.rx:r.ry,v=k==='x'?r.wx:r.wy,d=sign(v)||1,goal=d*Math.ceil(a*d/TAU-.35)*TAU;r[k==='x'?'gx':'gy']=goal;r.push=null}return false}
    if(!r.push)r.rounds=Math.round(at/TAU);r.push=ax;const v=w+(f*lim-w)*min(1,dt*(f*w<0?2.5:6)),to=at+v*dt,o=ax==='x'?'y':'x';r['r'+ax]=r['g'+ax]=to;r['w'+ax]=v;r['g'+o]=Math.round(r['r'+o]/TAU)*TAU;r['r'+o]+=(r['g'+o]-r['r'+o])*min(1,dt*6);return true}
  const rounds=r=>{for(const k of['x','y']){const a=r['r'+k],n=Math.trunc(a/TAU+sign(a)*.3),was=r['n'+k]||0;if(n!==was&&abs(n)>abs(was)){const name=k==='x'?n>0?'front':'back':'spin';if((r.asked=r.asked||0)>0)r.asked--;else{r.done.push(name);say(r,'trick',{t:name,name:TRICKS[name].name})}r['n'+k]=n}}};
  /** the landing was not clean: he puts it right. ex: tipped over, ey: turned round, hard: how hard he came down */
  function save(r,ex,ey,hard){const blind=abs(ey)>SAVE.blind;if(blind){r.th=-sign(ey);r.tb=0;r.tt=.65;r.back=false;ey-=sign(ey)*PI}
    const k=clamp(max(abs(ex)/1.5,abs(sin(ey))*.9,blind?.35:0,(hard-5)/3.5));r.save={t:0,T:mix(...SAVE.time,k),k,x:ex,y:ey,w:sign(ex||ey||1)};r.rx=ex;r.ry=ey}
  /** the next second: the board skids round, his body comes upright a little too far and back, knees deep, one hand off the bar for balance */
  function saving(r,dt,o){const s=r.save;if(!s)return o;if(r.mode==='air'||r.mode==='wipe'||r.mode==='walk'||r.mode==='sit'){if(r.mode!=='wipe'&&r.mode!=='air')r.rx=r.ry=0;r.save=null;r.sag=0;return o}
    s.t+=dt;const f=clamp(s.t/s.T),c=1-sst(0,.72,f),swing=-.16*sin(PI*clamp((f-.55)/.45))*(1-f);r.rx=s.x*(c+swing);r.ry=s.y*(c+swing*.8);r.sag=.95*(1-cos(r.rx));   // tipped over he is low, hip or hand at the water
    const a=s.k*(1-sst(.45,1,f));o.hp=mix(o.hp,.40,a);o.lean+=.16*a*sin(s.t*13)*(1-f);o.edge=mix(o.edge,.05,a);o.look*=1-a;if(a>.25)o.free=1;
    if(c>.08&&(s.b=(s.b||0)-dt)<0){s.b=.05;t.burst([r.X,0,r.Z],4+12*s.k|0,.4+.5*s.k,[r.vx*.7,0,r.vz*.7])}   // water thrown up by a board that runs sideways
    if(f>=1){r.rx=r.ry=0;r.save=null;r.sag=0;say(r,'steady')}return o}
  /** back on the water: true if he stands */
  function touch(r){fresh(r);r.leap=0;if(r.done?.includes('blind')&&abs(wrap(r.ry))>PI/2){const s=sign(wrap(r.ry))||1;r.ry-=s*PI;r.gy-=s*PI;r.th=-s;r.tb=0;r.tt=-2.6;r.back=false}const beach=r.beach;r.beach=false;if(beach)r.clear=9;const e=max(abs(wrap(r.rx)),abs(wrap(r.ry))),sink=-r.vy,hard=sink*(1-(r.dive==='good'?.58:.40)*r.redirect)*(1-.12*sst(3,9,abs(r.u)))/(r.board?.stable||1)**.5,p=r.lp?r.lp.t/loopFor(r.size):9,land=t.at(r.X,r.Z),dry=r.school?!t.wet(r.X,r.Z):above(land)>SHORE.wet&&hypot(r.vx,r.vz)>SHORE.fast;   // on wet sand and in the shallows he lands as on water
    counted(r,r.done.filter((k,i,a)=>k==='loop'&&!(r.lp&&r.lp.t<loopFor(r.size)*.5&&i===a.lastIndexOf('loop'))).length);
    const ex=wrap(r.rx),ey=wrap(r.ry),v0=hypot(r.vx,r.vz),tip=min(SAVE.tip,SAVE.tip-(v0-SAVE.calm)*SAVE.tipFast);
    const why=dry?'beach':r.boT>.12||r.footT>.12?'board':abs(ex)>tip?'flip':v0>SAVE.across&&abs(sin(ey))>SAVE.square?'spin':p>.2&&p<.65?'loop':hard>SAVE.hard?'hard':null;r.bo=0;
    if(why){r.rx=wrap(r.rx);r.ry=wrap(r.ry);t.burst([r.X,0,r.Z],80,1.25,[r.vx,0,r.vz]);wipe(r,why,why==='loop'?max(8,sink):sink);r.u*=.35;if(dry)[r.X,r.Z]=r.safe;return false}
    const turn=r.in.real&&!beach&&r.ka*r.side<-.2&&r.u*r.side<3.2,rough=e>.45||hard>5.4,soft=!rough&&r.dive==='good',saved=e>.45?abs(ex)>.45&&abs(ex)>=abs(sin(ey))?'tipped':abs(ey)>SAVE.blind?'blind':'across':hard>7.2?'deep':null;r.cue=false;r.rx=r.ry=0;r.lp=null;r.kv=0;r.grabT=r.oneT=r.boT=r.footT=0;if(saved||e>SAVE.clean)save(r,ex,ey,hard);{const k=mix(...AIR.keep,clamp((hard-AIR.soft)/(AIR.hard-AIR.soft)));r.u*=saved?min(k,1-SAVE.cost*r.save.k):soft?1:k}if(turn){r.side=-r.side;r.u=r.side*max(abs(r.u),soft?4.5:2.5)}
    const n={};for(const k of r.done)n[k]=(n[k]||0)+1;let s=r.top*22+r.long*18;for(const k in n)for(let i=0;i<n[k];i++)s+=TRICKS[k].pts*(k==='loop'?clamp((r.wind0||8)/8,.8,1.6):1)*(1+.35*i);s*=1+.25*max(0,Object.keys(n).length-1);if(r.perfect)s*=1.1;if(soft)s*=1.2;if(rough)s*=.5;
    if(r.top>2.2)t.burst([r.X,0,r.Z],30,.9+.05*r.top,[r.vx,0,r.vz]);say(r,'land',{tricks:comboNames(n,r.top),height:r.top,secs:r.long,pts:Math.round(s/5)*5,sink,rough,soft,saved,dive:r.dive,take:r.take,perfect:r.perfect,beach});return true}

  /** begins a trick; says why when it cannot be */
  function trick(r,k){if(k==='grab')k='indy';const T=TRICKS[k];if(!T||!r)return false;if(r.mode!=='air'){say(r,'ground');return false}
    const T_=left(r),no=w=>{say(r,w);return false},turning=abs(r.gx-r.rx)>.2;
    if(T_<.5)return no('late');const near_=(turn,more)=>!!r.in.one&&turn/TURN+more>T_;
    if(T.rx){if(turning&&sign(r.gx-r.rx)!==T.rx)return no('spinning');if(abs(r.gx-r.rx)>TAU*1.1)return false;if(near_(abs(r.gx-r.rx)+TAU,.12))return no('late');r.gx+=T.rx*TAU}
    else if(T.ry){if(abs(r.gy-r.ry)>TAU*1.1||k==='blind'&&r.done.includes(k))return false;if(near_(TAU*T.ry,.08))return no('late');r.gy+=r.side*TAU*T.ry}
    else if(k==='loop'){if(r.lp)return false;if(r.in.one&&T_<loopFor(r.size)*1.05+.3)return no('late');r.lp={t:0}}
    else{
      // a second tap right after the grab: it was the board he wanted off
      if(k==='board'&&r.grabT>0&&TRICKS[r.done.at(-1)]?.grab&&r.t-r.grabAt<.45){r.done.pop();r.grabT=0}
      if(r.grabT>0||r.oneT>0||r.boT>0||r.footT>0)return no('hands');if(k==='board'&&r.in.one&&T_<BOARD+.25)return no('late');if(T.grab){r.grabAt=r.t;r.gk=k}if(k==='board')r.boT=BOARD;else if(T.grab)r.grabT=min(1.1,T_-.3);else if(k==='onefoot')r.footT=min(.9,T_-.3);else r.oneT=min(1.1,T_-.3)}
    if(T.rx||T.ry)r.asked=(r.asked||0)+1;r.done.push(k);say(r,'trick',{t:k,name:T.name});return true}
  /** half a turn, to land with his back to where he goes. On the water he hops for it */
  function blind(r){fresh(r);if(r.mode==='air')return trick(r,'blind');if(r.mode==='ride'){r.askBlind=true;return true}return false}
  /** the safety release: flags the kite, which then falls. Connected again it lies in the water until the bar is held to one side */
  function release(r,on){fresh(r);r.released=on;if(!on&&r.kd)r.kd=.001;return on}
  /** the board is gone and he wants to go on: it is back on his feet where he floats, and the kite flies overhead */
  function reset(r){fresh(r);clear(r);r.snag=null;if(r.aid){team.skip(r);return}if(r.mode==='walk'){r.lost=null;say(r,'gotboard');return}r.lost=null;r.released=false;r.boat=false;r.kd=r.kdp=0;r.hoist=r.hopY=r.hopV=0;r.low=undefined;r.lineTo=0;r.kv=0;r.rx=r.ry=0;r.drop=false;hang(r,0);r.mode='sit';r.t=0;r.u=0;r.dx=r.dz=0;r.over=0;r.warned=false;r.calm=-2;say(r,'boardback')}
  /** for trying it out: he stands on the nearest beach that has room for it, and his kite comes down on the sand. near: where to look. gives whether there is such a place */
  function crashAshore(r,near=[r.X,r.Z]){fresh(r);const[to]=t.wind(),L=r.line||22;for(let d=0;d<1300;d+=10)for(let i=0,n=d?Math.ceil(d*TAU/11):1;i<n;i++){const a=i/n*TAU,X=near[0]+sin(a)*d,Z=near[1]-cos(a)*d,q=t.at(X,Z);if(!(q.sd>1.5&&q.sd<9)||q.veg>.2||q.calm===false||!team.clear(X,(q.y||0)+1.2,Z,.8))continue;
      for(const az of[.25,-.25]){const KX=X+sin(to+az)*L,KZ=Z-cos(to+az)*L,k=t.at(KX,KZ);if(!(k.sd>1.5&&k.sd<20)||team.under(X,Z)>0||team.under(KX,KZ,3)>.1||k.veg>.3||!team.clear(KX,(k.y||0)+2,KZ,2.2))continue;const was=[r.X,r.Z];r.X=X;r.Z=Z;const c=team.plan(r,[KX,KZ]);if(!c||t.at(...c.A).depth>.02||t.at(...c.K).depth>.02||team.rocky(c.K,c.A)||team.rocky(c.A,[X,Z])||max(team.under(...c.K,3.5),team.under(...c.A))>.2){[r.X,r.Z]=was;continue}
                clear(r);r.aid=null;r.mate=null;r.lost=null;r.released=false;r.safe=[...was];ashore(r);r.ev&&(r.ev.length=0);r.kd=.001;r.kdp=0;r.low=.02;r.noAid=0;r.ks=az*4;r.kds=sign(az);r.kept=0;r.D=unit3([sin(to+az),.9,-cos(to+az)]);r.kf??=[0,1,0];r.walkH=to+az;say(r,'kitedown',{why:'land'});return true}}return false}
  const unit3=v=>{const l=hypot(...v);return v.map(x=>x/l)};
  return{blind,crashAshore,leapFrom,reach,team,ob,skip:r=>team.skip(r),pilot,touch,trick,left,release,reset,layBoard,room:(X,Z)=>t.pfit(X,Z)}}
