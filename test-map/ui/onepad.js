// The one-handed controls: a joystick, JUMP with its ring, BLIND and FLIP beside each other, and above them the tricks that can be done right now. They stand together in one corner, within reach of one thumb.
// The rules behind it are in onehand.js. say: {blind(), flip(), trick([...])}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),$=id=>document.getElementById(id);
export function createOnePad({turned,live,say}){
  const joy=$('joy'),jump=$('jumpOne'),blind=$('blindOne'),flip=$('flipOne'),chips=$('chipsOne'),P={x:0,y:0,jump:false,held:false};let at=null,shown='',was={};
  const draw=()=>{joy.style.setProperty('--x',P.x);joy.style.setProperty('--y',P.y);joy.classList.toggle('on',!!at)},off=()=>{at=null;P.x=P.y=0;P.held=false;draw()};
  // it counts from the middle of the ring, and a thumb that slides outside still holds it
  const to=e=>{const R=joy.offsetWidth*.36,[x,y]=turned(e.clientX-at.x,e.clientY-at.y),l=Math.hypot(x,y)||1,k=Math.min(1,l/R)/l;P.x=x*k;P.y=y*k;P.held=true;draw()};
  joy.addEventListener('pointerdown',e=>{if(!live()||at)return;e.preventDefault();joy.setPointerCapture(e.pointerId);const b=joy.getBoundingClientRect();at={id:e.pointerId,x:b.left+b.width/2,y:b.top+b.height/2};to(e)});
  joy.addEventListener('pointermove',e=>{if(at?.id===e.pointerId)to(e)});for(const n of['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(n,e=>{if(at?.id===e.pointerId)off()});
  const let_=()=>{P.jump=false;jump.classList.remove('down')};jump.addEventListener('pointerdown',e=>{if(!live())return;e.preventDefault();jump.setPointerCapture(e.pointerId);P.jump=true;jump.classList.add('down')});for(const n of['pointerup','pointercancel','lostpointercapture'])jump.addEventListener(n,let_);
  const tap=(b,f)=>{b.addEventListener('pointerdown',e=>{if(!live())return;e.preventDefault();f()});b.addEventListener('click',e=>{if(e.detail===0&&live())f()})};tap(blind,()=>say.blind());tap(flip,()=>say.flip());
  const put=(k,v,f)=>{if(was[k]!==v){was[k]=v;f(v)}};
  return{pad:P,cancel(){off();let_()},
    /** every picture. s: {ring 0 to 1, full, air, armed, flip: {k, name} or null, blind: can it be done, turnedRound, chips: [{k, name, all}]} */
    show(s){put('ring',Math.round(s.ring*50)/50,v=>{jump.style.setProperty('--ch',v);$('ringOne').textContent=v>.02?Math.round(v*100)+'%':''});put('full',!!s.full,v=>jump.classList.toggle('full',v));put('air',!!s.air,v=>jump.classList.toggle('dim',v));
      put('flip',(s.armed?'A':'')+(s.flip?s.flip.k+s.flip.name:''),()=>{flip.classList.toggle('now',!!s.flip||!!s.armed);flip.classList.toggle('front',s.flip?.k==='front');flip.lastElementChild.textContent=s.flip?s.flip.name:'FLIP'});put('fdim',!!s.air&&!s.flip,v=>flip.classList.toggle('dim',v));
      put('blind',s.turnedRound?2:s.blind?1:0,v=>{blind.classList.toggle('now',v===2||v===1&&s.air);blind.classList.toggle('dim',!v);blind.setAttribute('aria-pressed',v===2)});
      const key=s.chips.map(c=>c.k).join();if(key!==shown){shown=key;chips.replaceChildren(...s.chips.map(c=>{const b=document.createElement('button');b.type='button';b.textContent=c.name;tap(b,()=>say.trick(c.all));return b}))}}}}
