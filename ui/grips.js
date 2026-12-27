// The hands on the bar. Each thumb takes one end and keeps it until it is lifted, wherever it goes. Only how far it has moved since then counts, so that taking hold never changes the pull.
// Both ends nearer: power. One end nearer than the other: the kite turns to that side. One thumb alone holds the bar in the middle: sideways steers, down is power.
// Let go, the bar straightens and slides away to `rest`. Knows nothing of the screen or the game. Test: node --test tests/grips.test.mjs
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),soft=(v,z=.04)=>Math.abs(v)<z?0:(v-Math.sign(v)*z)/(1-z);
export class Grips{
  /** travel: pixels from let out to pulled in. side: pixels for all of the steering with one thumb */
  constructor({sheet=.5,rest=.2,travel=130,side=90}={}){Object.assign(this,{sheet,steer:0,rest,travel,side,on:new Map(),base:sheet,keep:0,held:false})}
  get count(){return this.on.size}
  // the number of hands changed: count from here on. What was steered fades, what was pulled stays
  rebase(){this.base=this.sheet;this.keep=this.steer;for(const g of this.on.values()){g.x0=g.x;g.y0=g.y}}
  down(id,x,y,width){if(this.on.size>1||this.on.has(id))return false;const other=[...this.on.values()][0]?.end;this.on.set(id,{x,y,x0:x,y0:y,end:other?(other==='L'?'R':'L'):x<width/2?'L':'R'});
    // whoever is further left holds the left end
    if(this.on.size===2){const[a,b]=this.on.values();[a.end,b.end]=a.x<=b.x?['L','R']:['R','L']}this.held=false;this.rebase();return true}
  move(id,x,y){const g=this.on.get(id);if(g){g.x=x;g.y=y}}
  up(id){if(this.on.delete(id))this.rebase()}
  /** the fingers were taken away, by a call or by the phone turning: he has not let go */
  cancel(){if(this.on.size){this.on.clear();this.held=true;this.rebase()}}
  step(dt){this.keep*=Math.exp(-dt*9);const g=[...this.on.values()];
    if(!g.length){this.steer+=(0-this.steer)*(1-Math.exp(-dt*10));if(!this.held)this.sheet+=clamp(this.rest-this.sheet,-1.1*dt,1.1*dt);return}
    let turn,pull;if(g.length===2){const l=g.find(q=>q.end==='L'),r=g.find(q=>q.end==='R'),L=(l.y-l.y0)/this.travel,R=(r.y-r.y0)/this.travel;pull=(L+R)/2;turn=soft(clamp((R-L)*1.5,-1,1))}
    else{pull=(g[0].y-g[0].y0)/this.travel;turn=soft(clamp((g[0].x-g[0].x0)/this.side,-1,1))}
    const s=this.base+pull;this.sheet=clamp(s,0,1);
    // past the stop the thumb does not have to come all the way back
    if(s!==this.sheet)this.base=this.sheet-pull;
    this.steer=clamp(turn+this.keep,-1,1)}}
