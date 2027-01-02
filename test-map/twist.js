// TWISTED LINES. A roll or a spin takes him round once under his kite: the steering lines then lie once round the front lines. So does a kite loop, which takes the kite round instead. The kite still flies and steers,
// as a real one does with a turn or two. What goes the other way takes the turn out again: a back roll and then a front roll, or a roll with a loop in it. What is left he clears as kiters do: riding again,
// the kite standing quiet, he opens his hands and pushes one end of the bar round. He does it by himself and it never takes the bar from the player: steering and pull stay as they are.
// r.wrap: whole turns in the lines, above 0 when the bar has to go clockwise as he sees it (a back roll to the right). r.coil: the same as it looks just now. r.barTurn: how far the bar is round (rad).
// No drawing in it: world/player/lines.js winds the lines, world/kitesurfers.js turns the bar and moves his hands. Test: node --test tests/twist.test.mjs
const TAU=Math.PI*2,{abs,sign,round,min,max,exp}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};
/** most: more turns than this are not kept. calm: seconds of quiet riding before he begins; patient: after so many seconds he also does it while steering. first, more: seconds for one turn of the bar, and for each further one */
export const TWIST={most:3,calm:1.3,patient:7,first:.85,more:.5};
/** how often he has gone round under the kite, by his rolls (rx) and spins (ry) and the way he rode when he left the water */
export const roundOf=(rx,ry,side)=>-((rx||0)*(side<0?-1:1)+(ry||0))/TAU;
/** down again, standing or not. loops: how many kite loops were in it. A loop takes a turn of the roll out; alone it puts one in */
export function counted(r,loops=0){const side=r.side0||r.side||1;if(r.school)return;let n=round(roundOf(r.rx,r.ry,side));for(let i=0;i<loops;i++)n+=n?-sign(n):side;r.wrap=clamp((r.wrap||0)+n,-TWIST.most,TWIST.most)}
/** the kite has fallen and rolled over in the water: half of the time that leaves a turn in the lines */
export function rolled(r,chance=Math.random()){if(!r.school&&chance<.5)r.wrap=clamp((r.wrap||0)+(chance<.25?1:-1),-TWIST.most,TWIST.most)}
export const clear=r=>{r.wrap=r.coil=r.barTurn=r.loose=r.spinAt=r.quiet=r.uneasy=0;r.untwist=null};
/** once a picture. gives 'start' and 'done' as it happens */
export function untwist(r,dt){if(r.wrap===undefined)clear(r);const I=r.in||{},live=r.mode==='air'||r.mode==='wipe'?roundOf(r.rx,r.ry,r.side0||r.side):0;let said=null;
  if(!r.untwist&&r.wrap&&r.mode==='ride'&&!r.kd&&!r.released){r.uneasy+=dt;const busy=I.jump||r.load>0||r.lp||r.sent||r.glide||r.ten>.3||r.grab>.1||r.hopY>0||r.over>0||abs(r.th||0)>.3||abs(r.ka||0)>1.3||(r.E??1)<.35||abs(I.x||0)>(r.uneasy>TWIST.patient?1.1:.5);
    r.quiet=busy?0:r.quiet+dt;if(r.quiet>TWIST.calm){r.untwist={n:r.wrap,t:0};said='start'}}
  else if(!r.untwist){r.quiet=0;if(!r.wrap)r.uneasy=0}
  const u=r.untwist;if(u){u.t+=dt*(r.mode==='ride'&&!I.jump?1:2.5)/(TWIST.first+TWIST.more*(abs(u.n)-1));const p=r.spinAt=min(1,u.t),e=sst(0,1,p);r.barTurn=u.n*TAU*e;r.coil=u.n*(1-e)+live;r.loose=sst(0,.10,p)*(1-sst(.84,1,p));
    if(p>=1){r.wrap-=u.n;r.untwist=null;r.barTurn=r.loose=r.spinAt=r.quiet=r.uneasy=0;said='done'}}
  else{const to=r.wrap+live,d=to-r.coil;r.coil=abs(d)<.004?to:r.coil+d*(1-exp(-dt*(live?30:6)))}
  return said}
