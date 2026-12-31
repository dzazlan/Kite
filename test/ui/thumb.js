// A stick of the drone's remote on the glass. It counts from where the thumb came down, so one need not look. Test: node --test tests/thumb.test.mjs
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),DEAD=.07,soft=v=>Math.sign(v)*Math.max(0,Math.abs(v)-DEAD)/(1-DEAD);
/** full: how many points of the glass from the middle to the end. stays(): does it keep its height when the thumb leaves, as the throttle does when one flies by hand */
export class Thumb{constructor({full=46,stays=()=>false}={}){this.full=full;this.stays=stays;this.id=null;this.px=this.py=0}
  /** right and up, -1 to 1 */
  get x(){return soft(this.px)}get y(){return this.stays()?this.py:soft(this.py)}
  down(id,x,y){if(this.id!==null)return false;this.id=id;this.from=[x,y,this.stays()?this.py:0];this.px=0;this.py=this.from[2];return true}
  move(id,x,y){if(this.id!==id)return false;let a=(x-this.from[0])/this.full,b=this.from[2]-(y-this.from[1])/this.full;const l=Math.hypot(a,b);if(l>1&&!this.stays()){a/=l;b/=l}a=clamp(a,-1,1);b=clamp(b,-1,1);
    // pushed over the end the middle comes along, so that the way back counts at once
    if(this.stays()&&Math.abs(b)===1)this.from[2]=b+(y-this.from[1])/this.full;this.px=a;this.py=b;return true}
  up(id=this.id){if(this.id!==id)return false;this.id=null;this.px=0;if(!this.stays())this.py=0;return true}
  /** the throttle back to the middle */
  reset(){this.id=null;this.px=this.py=0}}
/** el: the stick on the page. turned(dx,dy): a movement as the turned picture sees it. change(): something was touched */
export function thumbOn(el,o){const t=new Thumb(o),show=()=>{el.style.setProperty('--x',t.px);el.style.setProperty('--y',-t.py);el.classList.toggle('on',t.id!==null)};let at=null;
  const way=e=>o.turned(e.clientX-at[0],e.clientY-at[1]);
  el.addEventListener('pointerdown',e=>{e.preventDefault();if(t.down(e.pointerId,0,0)){at=[e.clientX,e.clientY];el.setPointerCapture(e.pointerId);show()}});
  el.addEventListener('pointermove',e=>{if(at&&t.move(e.pointerId,...way(e)))show()});
  const off=e=>{if(t.up(e.pointerId))show()};for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,off);
  // a finger that the phone took away without a word
  for(const n of['touchend','touchcancel'])addEventListener(n,e=>{if(t.id!==null&&![...e.touches].some(q=>el.contains(q.target))){t.up();show()}},{capture:true,passive:true});
  return Object.assign(t,{show,letGo(){t.up();show()},middle(){t.reset();show()}})}
