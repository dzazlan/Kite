// The board's stick can be left where it is, as a rider settles into his heels and stays there: pull it a little past its rim and let go. A touch takes it over again, a tap lets it go.
// It also lets go by itself when the ride it was set for is over. x right, y down, 1 is the rim
const PAST=1.5,BACK=1.3,MIDDLE=.35;
export class BoardLock{
  constructor(){this.clear()}
  clear(){this.x=this.y=0;this.locked=this.armed=this.held=false;this.out=0;this.was=''}
  down(){this.from=[this.x,this.y,this.locked];this.held=true;this.moved=false;this.armed=false}
  /** how far the thumb is from where it came down */
  move(dx,dy){let x=this.from[0]+dx,y=this.from[1]+dy;const l=Math.hypot(x,y);if(Math.hypot(dx,dy)>.2)this.moved=true;this.armed=this.armed?l>BACK:l>PAST;if(l>1){x/=l;y/=l}this.x=x;this.y=y}
  up(){if(!this.held)return;this.locked=this.armed||this.from[2]&&this.moved&&Math.hypot(this.x,this.y)>MIDDLE;this.held=this.armed=false;if(!this.locked)this.x=this.y=0}
  /** the phone took the finger away */
  cancel(){if(!this.held)return;[this.x,this.y,this.locked]=this.from;this.held=this.armed=false}
  /** he rides the other way now: up the wind is on the other side of the stick */
  mirror(){if(this.locked)this.x=-this.x}
  /** r: the rider, every frame. Lets go after a landing, a stop, a crash, a kite that is down, or a bar held right out */
  watch(r,dt){const landed=this.was==='air'&&r.mode!=='air';this.was=r.mode;this.out=r.mode!=='air'&&r.in.pow<.2?this.out+dt:0;
    if(this.locked&&!this.held&&(landed||r.mode==='sit'||r.mode==='wipe'||r.mode==='walk'||r.released||r.kd||this.out>.8)){this.locked=false;this.x=this.y=0;return true}return false}}
