// The hands on the bar. Each thumb takes one end and keeps it until it is lifted, wherever it goes. Only how far it has moved since then counts, so that taking hold never changes the pull.
// Both ends are apart from each other: L and R, 0 pushed away to 1 pulled in. Together they are the power, their difference turns the kite. A hand that pulls one end turns it to that side; the end
// a hand has let go swings out to where the lines pull it. One thumb may also push the bar sideways. All let go: the bar springs level and slides away to `rest`.
// Knows nothing of the screen or the game. Test: node --test tests/grips.test.mjs
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),soft=(v,z=.04)=>Math.abs(v)<z?0:(v-Math.sign(v)*z)/(1-z),TURN=1.5;
export class Grips{
  /** travel: pixels from let out to pulled in. side: pixels for all of the steering with one thumb */
  constructor({sheet=.5,rest=.2,travel=130,side=90}={}){Object.assign(this,{rest,travel,side,on:new Map(),L:sheet,R:sheet,vl:0,vr:0,push:0,held:false,off:null,mid:false,wait:0,aside:0,vs:0,lone:0})}
  get count(){return this.on.size}
  /** the hand that is off the bar, for the rider to do the same: the one lifted, or with one thumb down for more than a moment the other. null: both hold it */
  get open(){return this.off||(this.on.size===1&&this.lone>.22?[...this.on.values()][0].end==='L'?'R':'L':null)}
  get sheet(){return clamp((this.L+this.R)/2,0,1)}
  set sheet(v){const d=(this.R-this.L)/2;this.L=v-d;this.R=v+d;this.rebase()}
  get steer(){return clamp(soft(clamp((this.R-this.L)*TURN,-1,1))+this.push,-1,1)}
  rebase(){for(const g of this.on.values()){g.x0=g.x;g.y0=g.y;g.p0=this[g.end]}}
  down(id,x,y,width){if(this.on.size>1||this.on.has(id))return false;const other=[...this.on.values()][0]?.end;this.on.set(id,{x,y,end:other?(other==='L'?'R':'L'):x<width/2?'L':'R'});
    // whoever is further left holds the left end
    if(this.on.size===2){const[a,b]=this.on.values();[a.end,b.end]=a.x<=b.x?['L','R']:['R','L']}this.held=false;this.off=null;if(this.on.size===2)this.mid=false;this.rebase();return true}
  move(id,x,y){const g=this.on.get(id);if(g){g.x=x;g.y=y}}
  up(id){const g=this.on.get(id);if(g){this.on.delete(id);this.off=this.on.size?g.end:null;this.mid=false;this.wait=.16;this.rebase()}}
  /** the other hand works the board: this one takes the bar in the middle, until the other is back */
  middle(){this.mid=true;this.off=null;this.rebase()}
  /** the fingers were taken away, by a call or by the phone turning: he has not let go */
  cancel(){if(this.on.size){const s=this.sheet;this.on.clear();this.L=this.R=s;this.held=true}this.off=null;this.vl=this.vr=0}
  step(dt){const g=[...this.on.values()],one=g.length===1?g[0]:null;this.lone=one?this.lone+dt:0;
    this.push=one?soft(clamp((one.x-one.x0)/this.side,-1,1)):this.push*Math.exp(-dt*10);
    for(const q of g){const want=q.p0+(q.y-q.y0)/this.travel,p=clamp(want,-.1,1.1);if(p!==want)q.y0=q.y-(p-q.p0)*this.travel;this[q.end]=p}   // past the stop the thumb does not have to come all the way back
    // an end without a hand hangs on its line: a spring that swings a little
    const swing=(e,v,to,w)=>{this[v]+=((to-this[e])*w*w-this[v]*w*1.15)*dt;this[e]+=this[v]*dt};
    // how far the hands carry the bar to the side: the bar only hangs on its lines
    const side=one?0:g.length?clamp(g.reduce((a,q)=>a+q.x-q.x0,0)/2/this.side,-1,1):0;this.vs+=((side-this.aside)*200-this.vs*(g.length?26:14))*dt;this.aside+=this.vs*dt;
    if(one&&this.mid){const o=one.end==='L'?'R':'L',v=o==='L'?'vl':'vr';this.off=null;this[v]=0;this[o]+=(this[one.end]-this[o])*(1-Math.exp(-dt*14))}
    else if(one&&(this.wait-=dt)>0);
    else if(one){const e=one.end==='L'?'R':'L';swing(e,e==='L'?'vl':'vr',this.rest,11)}
    else if(!g.length){const s=(this.L+this.R)/2,to=this.held?s:s+clamp(this.rest-s,-1.1*dt,1.1*dt),d=this.R-this.L;this.vr+=(-d*170-this.vr*17)*dt;const n=d+this.vr*dt;this.L=to-n/2;this.R=to+n/2}
    else this.vl=this.vr=0}}
