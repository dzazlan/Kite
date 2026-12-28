// The kite bar: from Jazlan's KanduKite UI kit, with JUMP held instead of tapped and the turned screen of screen.js.
import {within} from './screen.js';
/** Renderer-independent kite-bar input. All values are normalized.
 * steer: -1 left, +1 right; sheet: 0 pushed away / depowered, 1 pulled in;
 * edge: -1 left, +1 right. The host physics remains authoritative. */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const controlKeys = new Set(['a','d','w','s','q','e','arrowleft','arrowright','arrowup','arrowdown',' ','r','c','escape','shift','f']);

export class KiteBarInput {
  constructor({initialSheet = .65, onAction = () => {}, onChange = () => {}} = {}) {
    this.sheet = clamp(initialSheet, 0, 1);
    this.steer = 0; this.edge = 0; this.keys = new Set(); this.jump = false; this.dig = 0; this.gain = 1;
    this.dragging = false; this.pointerId = null; this.enabled = true;
    this.released = false; this.onAction = onAction; this.onChange = onChange;
    this.cleanup = [];
  }
  snapshot() {
    return {steer:this.released?0:this.steer, sheet:this.released?0:this.sheet, edge:this.released?0:this.dig||this.edge, jump:!this.released&&(this.jump||this.keys.has(' ')),
      released:this.released, dragging:this.dragging};
  }
  setEnabled(enabled) {
    this.enabled = !!enabled;
    if (!enabled) { this.keys.clear(); this.jump = false; this.dig = 0; this.dragging = false; this.pointerId = null; this.steer=0; this.edge=0; }
    this.emit();
  }
  setReleased(released) {
    this.released = !!released;
    if(this.released){this.sheet=0; this.steer=0; this.edge=0;this.dragging=false;this.pointerId=null;this.keys.clear();}
    else {this.sheet=.4;}
    this.emit();
  }
  reset({sheet=.65}={}) {
    this.sheet=clamp(sheet,0,1);this.steer=0;this.edge=0;this.released=false;this.keys.clear();this.dragging=false;this.pointerId=null;this.emit();
  }
  emit(){this.onChange(this.snapshot())}
  keyDown(key, repeat=false){
    key=String(key).toLowerCase(); if(!controlKeys.has(key))return false;
    if(!repeat&&key==='escape'){this.onAction('pause');return true;}
    if(!repeat&&key==='c'){this.onAction('camera');return true;}
    if(!this.enabled)return false;
    if(!repeat&&key==='r'){this.onAction('release');return true;}
    if(this.released)return true;
    if(!repeat&&key===' ')this.onAction('jump');
    this.keys.add(key);return true;
  }
  keyUp(key){this.keys.delete(String(key).toLowerCase());}
  /** Call once per physics/render tick, using seconds, not milliseconds. */
  step(dt){
    dt=clamp(Number(dt)||0,0,.15);
    if(!this.enabled||this.released)return this.snapshot();
    const right=this.keys.has('d')||this.keys.has('arrowright');
    const left=this.keys.has('a')||this.keys.has('arrowleft');
    if(!this.dragging)this.steer=smooth(this.steer,Number(right)-Number(left),12,dt);
    // W pushes the bar away, S pulls toward the rider.
    const out=this.keys.has('w')||this.keys.has('arrowup'), inn=this.keys.has('s')||this.keys.has('arrowdown');
    this.sheet=clamp(this.sheet+(Number(inn)-Number(out))*.54*dt,0,1);
    this.edge=smooth(this.edge,Number(this.keys.has('e'))-Number(this.keys.has('q')),5,dt);
    this.emit();return this.snapshot();
  }
  /** Relative pointer coordinates inside the touch-bar region: x/y in 0..1. */
  setBar(x,y){
    if(!this.enabled||this.released)return;
    this.steer=clamp((x-.5)/.38,-1,1);
    this.sheet=clamp((y-.27)/.51,0,1);
    this.emit();
  }
  /** The bar in the rider's own hands: a finger anywhere on the picture takes hold of it. dx, dy: pixels since then, 90 to the side is all the way, less with a higher gain */
  grab(id){if(!this.enabled||this.released||this.dragging)return false;this.dragging=true;this.pointerId=id;this.from=this.sheet;return true;}
  pull(id,dx,dy){if(!this.dragging||id!==this.pointerId||!this.enabled||this.released)return;this.steer=clamp(dx*this.gain/90,-1,1);this.sheet=clamp(this.from+dy*this.gain/190,0,1);this.emit();}
  letGo(id){if(id!==this.pointerId)return;this.dragging=false;this.pointerId=null;this.steer=0;this.emit();}
  attach(bar, keyboardTarget=window){
    this.detach();
    const bind=(target,type,fn,opts)=>{target.addEventListener(type,fn,opts);this.cleanup.push(()=>target.removeEventListener(type,fn,opts));};
    const pointer=(e)=>{const p=within(bar,e);this.setBar(p.x,p.y);};
    bind(bar,'pointerdown',e=>{
      if(!this.enabled||this.released||this.dragging||(e.pointerType==='mouse'&&e.button!==0))return;
      this.dragging=true;this.pointerId=e.pointerId;bar.setPointerCapture(e.pointerId);pointer(e);e.preventDefault();
    });
    bind(bar,'pointermove',e=>{if(this.dragging&&this.pointerId===e.pointerId)pointer(e);});
    const end=e=>{if(e.pointerId===this.pointerId){this.dragging=false;this.pointerId=null;this.steer=0;this.emit();}};
    bind(bar,'pointerup',end);bind(bar,'pointercancel',end);bind(bar,'lostpointercapture',end);
    bind(keyboardTarget,'keydown',e=>{
      const path=e.composedPath?.()||[e.target];
      if(path.some(el=>el?.matches?.('input,select,textarea,[contenteditable="true"]')))return;
      // Preserve standard keyboard activation of focused buttons.
      if(e.key===' '&&path.some(el=>el?.matches?.('button,[role="button"]')))return;
      if(this.keyDown(e.key,e.repeat))e.preventDefault();
    });
    bind(keyboardTarget,'keyup',e=>this.keyUp(e.key));
    bind(keyboardTarget,'blur',()=>{this.keys.clear();this.jump=false;this.dig=0;this.steer=0;this.edge=0;this.dragging=false;this.pointerId=null;this.emit();});
    return this;
  }
  detach(){for(const f of this.cleanup)f();this.cleanup=[];}
  destroy(){this.detach();this.keys.clear();}
}
