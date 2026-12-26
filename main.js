// The viewer: a free camera over the atoll and a small map to jump with.
import {createWorld,START,BOUNDS} from './world.js';
import {atlas} from './world/ui-map.js';
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),load=$('load'),view=$('view'),map=$('map');
const WORDS={sky:'Painting the sky',sea:'Filling the lagoons',isles:'Growing the islands',map:'Drawing the satellite map'};
const eye={...START},keys=new Set();
let follow=-1;   // which kitesurfer the camera goes along with, -1 for none
try{
  const world=await createWorld(view,{on:s=>load.textContent=WORDS[s]});
  // ---------- the map
  const A=await atlas(world.ctx),pen=map.getContext('2d'),W=BOUNDS.X1-BOUNDS.X0,H=BOUNDS.Z1-BOUNDS.Z0;
  const drawMap=()=>{const w=map.clientWidth,h=map.clientHeight,k=Math.min(devicePixelRatio||1,2),s=Math.min(w/W,h/H);if(map.width!==Math.round(w*k)){map.width=Math.round(w*k);map.height=Math.round(h*k)}
    A.draw(pen,w,h,BOUNDS.X0,BOUNDS.Z0,s,k);pen.setTransform(k,0,0,k,0,0);pen.translate((eye.X-BOUNDS.X0)*s,(eye.Z-BOUNDS.Z0)*s);pen.rotate(eye.yaw);pen.beginPath();pen.moveTo(0,-8);pen.lineTo(5,6);pen.lineTo(-5,6);pen.closePath();pen.fillStyle='#ffd23f';pen.fill();pen.lineWidth=1;pen.strokeStyle='#182839';pen.stroke()};
  map.addEventListener('pointerdown',async e=>{follow=-1;const r=map.getBoundingClientRect(),s=Math.min(r.width/W,r.height/H);eye.X=clamp(BOUNDS.X0+(e.clientX-r.left)/s,BOUNDS.X0,BOUNDS.X1);eye.Z=clamp(BOUNDS.Z0+(e.clientY-r.top)/s,BOUNDS.Z0,BOUNDS.Z1);eye.Y=Math.max(eye.Y,120);world.look(eye);await world.arrive()});
  // ---------- going along with a kitesurfer; every press takes the next one
  $('ride').addEventListener('click',async()=>{follow=(follow+1)%3;if(Math.hypot(eye.X-START.X,eye.Z-START.Z)>2500){Object.assign(eye,START);world.look(eye);await world.arrive()}});
  // the camera stays upwind and looks downwind, so that rider and kite are both in the picture
  const chase=dt=>{const r=world.riders[follow];if(!r)return;const w=world.windTo,X=r.X-Math.sin(w)*20,Z=r.Z+Math.cos(w)*20,k=Math.hypot(X-eye.X,Z-eye.Z)>40?1:1-Math.exp(-dt*3);eye.X+=(X-eye.X)*k;eye.Z+=(Z-eye.Z)*k;eye.Y+=(3-eye.Y)*k;
    const a=w+Math.sign(r.u)*.28-eye.yaw;eye.yaw+=Math.atan2(Math.sin(a),Math.cos(a))*k;eye.pitch+=(.17-eye.pitch)*k};
  // ---------- looking and moving
  let drag=null;
  view.addEventListener('pointerdown',e=>{follow=-1;drag=[e.clientX,e.clientY];view.setPointerCapture(e.pointerId)});
  view.addEventListener('pointermove',e=>{if(!drag)return;eye.yaw-=(e.clientX-drag[0])*.004;eye.pitch=clamp(eye.pitch+(e.clientY-drag[1])*.004,-1.5,1.2);drag=[e.clientX,e.clientY]});
  for(const n of['pointerup','pointercancel'])view.addEventListener(n,()=>drag=null);
  addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;keys.add(e.code);if(/^(Key[WASDEQ]|Arrow)/.test(e.code))follow=-1;if(e.code.startsWith('Arrow'))e.preventDefault()});
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  const on=(...c)=>c.some(k=>keys.has(k))?1:0;
  const move=dt=>{const v=clamp(eye.Y*1.2,12,900)*(on('ShiftLeft','ShiftRight')?4:1)*dt,f=on('KeyW','ArrowUp')-on('KeyS','ArrowDown'),r=on('KeyD','ArrowRight')-on('KeyA','ArrowLeft');
    eye.X=clamp(eye.X+(Math.sin(eye.yaw)*f+Math.cos(eye.yaw)*r)*v,BOUNDS.X0,BOUNDS.X1);eye.Z=clamp(eye.Z+(-Math.cos(eye.yaw)*f+Math.sin(eye.yaw)*r)*v,BOUNDS.Z0,BOUNDS.Z1);
    eye.Y=clamp(eye.Y+(on('KeyE')-on('KeyQ'))*v*.7,Math.max(0,world.at(eye.X,eye.Z).y)+1.7,6000)};
  let last=performance.now(),n=0;
  const frame=now=>{const dt=Math.min(.1,(now-last)/1000);last=now;follow<0?move(dt):chase(dt);world.look(eye);world.render(dt);if(!(n++%6))drawMap();requestAnimationFrame(frame)};
  globalThis.KITE={world,eye};
  load.hidden=true;requestAnimationFrame(frame);
}catch(e){console.error(e);load.hidden=false;load.textContent='The world could not be started on this device: '+e.message}
