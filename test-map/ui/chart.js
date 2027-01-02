// The map of the atoll to move about in: drag, pinch, wheel, double tap and the + and - buttons. It marks the islands and the riding points; a tap chooses a point, or puts one's own into the water.
// View is only the arithmetic. Test: node --test tests/setup.test.mjs
import {within,turned} from './screen.js';
const {min,max,hypot,floor,abs}=Math,clamp=(x,a,b)=>min(b,max(a,x));
/** which part of the world is seen: X, Z the middle, k pixels a metre */
export class View{constructor(b){this.b=b;this.w=this.h=1;this.k=0;this.X=(b.X0+b.X1)/2;this.Z=(b.Z0+b.Z1)/2}
  get min(){return min(this.w/(this.b.X1-this.b.X0),this.h/(this.b.Z1-this.b.Z0))}get max(){return .22}
  size(w,h){const all=!this.k||this.k<=this.min*1.001;this.w=w;this.h=h;this.k=all?this.min:this.k;this.keep()}
  // the middle stays in the atoll; along a side where all of it fits, it stands still
  keep(){this.k=clamp(this.k,this.min,this.max);const b=this.b,f=(v,a,c,l)=>{const h=l/2/this.k;return c-a<=2*h?(a+c)/2:clamp(v,a+h,c-h)};this.X=f(this.X,b.X0,b.X1,this.w);this.Z=f(this.Z,b.Z0,b.Z1,this.h)}
  world(x,y){return{X:this.X+(x-this.w/2)/this.k,Z:this.Z+(y-this.h/2)/this.k}}screen(X,Z){return{x:(X-this.X)*this.k+this.w/2,y:(Z-this.Z)*this.k+this.h/2}}
  pan(dx,dy){this.X-=dx/this.k;this.Z-=dy/this.k;this.keep()}
  zoom(x,y,by){const p=this.world(x,y);this.k=clamp(this.k*by,this.min,this.max);this.X=p.X-(x-this.w/2)/this.k;this.Z=p.Z-(y-this.h/2)/this.k;this.keep()}
  go(X,Z,k=this.k){this.X=X;this.Z=Z;this.k=k;this.keep()}}
/** those of a list of boxes {x, y, w, h} that lie on none before them */
const hits=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
export const free=l=>{const out=[];for(const a of l)if(!out.some(b=>hits(a,b)))out.push(a);return out};
const TEXT='600 %px Figtree,system-ui,sans-serif';
/** box: an element with a canvas in it and buttons [data-zoom="1.6"], [data-zoom="all"]. world: chart() and sheet(). islands: [{name, X, Z, lived}]; land: [{X, Z}] every piece of land.
 *  spots(): [{id, name, at}], chosen(): the id; pick(id, at) is told what was tapped. wind(): where it comes from. me(): {X, Z, turn} or null. finds(): the islands of the jet ski, or null */
export function createChart(box,{world,bounds,islands,land,spots,chosen,pick,wind,me=()=>null,finds=()=>null,people=()=>[]}){
  const c=box.querySelector('canvas'),g=c.getContext('2d'),v=new View(bounds),cv=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),sheets=new Map();let whole=null,over=null,asked=0,open=false,glide=0;
  const base=()=>{if(whole)return;over=world.chart();whole=cv(over.nx,over.nz);whole.getContext('2d').putImageData(new ImageData(over.data,over.nx,over.nz),0,0)};
  // the squares close up, as they arrive; the oldest go when there are many
  const sheet=(i,j)=>{const k=i+'_'+j;let s=sheets.get(k);if(s!==undefined){if(s){sheets.delete(k);sheets.set(k,s)}return s}const d=world.sheet(i,j);if(d===undefined)return;s=null;if(d){s=cv(d.n,d.n);s.getContext('2d').putImageData(new ImageData(d.data,d.n,d.n),0,0)}sheets.set(k,s);while(sheets.size>40){const[q,o]=sheets.entries().next().value;if(o)o.width=0;sheets.delete(q)}return s};
  const later=()=>{if(!asked&&open)asked=requestAnimationFrame(()=>{asked=0;draw()})};
  const round=(x,y,r,fill,line,w=2)=>{g.beginPath();g.arc(x,y,r,0,7);if(fill){g.fillStyle=fill;g.fill()}if(line){g.lineWidth=w;g.strokeStyle=line;g.stroke()}};
  function draw(){const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;base();const d=min(devicePixelRatio||1,2);if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d)}if(v.w!==w||v.h!==h)v.size(w,h);
    g.setTransform(d,0,0,d,0,0);g.fillStyle='rgb(12,62,92)';g.fillRect(0,0,w,h);g.imageSmoothingQuality='high';const k=v.k,o=v.screen(over.X0,over.Z0);g.drawImage(whole,o.x,o.y,over.nx*over.mpp*k,over.nz*over.mpp*k);
    const S=5120;if(S*k>150){let miss=false;const a=v.world(0,0),b=v.world(w,h);for(let j=floor(a.Z/S);j<=floor(b.Z/S);j++)for(let i=floor(a.X/S);i<=floor(b.X/S);i++){const s=sheet(i,j);if(s===undefined)miss=true;else if(s){const p=v.screen(i*S,j*S);g.drawImage(s,p.x,p.y,S*k+.6,S*k+.6)}}if(miss)setTimeout(later,120)}
    // the wind over the water: thin streaks that point where it goes
    const to=wind()+Math.PI,dx=Math.sin(to),dy=-Math.cos(to);g.lineCap='round';g.lineWidth=1.5;for(let y=30,n=0;y<h;y+=62,n++)for(let x=(n%2?20:62);x<w;x+=84){const L=13,e=g.createLinearGradient(x-dx*L,y-dy*L,x+dx*L,y+dy*L);e.addColorStop(0,'#fff0');e.addColorStop(1,'#ffffff80');g.strokeStyle=e;g.beginPath();g.moveTo(x-dx*L,y-dy*L);g.lineTo(x+dx*L,y+dy*L);g.stroke()}
    const seen=p=>p.x>-30&&p.y>-30&&p.x<w+30&&p.y<h+30,F=finds(),near=k>.016;
    // every piece of land has its mark: a ring while it is too small to be seen as an island. For the jet ski: green where one has been
    for(const q of F?.list||land){const p=v.screen(q.X,q.Z);if(!seen(p))continue;const been=F?.has(q);if(been||F||(q.r||200)*k<9)round(p.x,p.y,been?4.5:F?4.5:3.2,been?'#3ee6a6':F?'#0b3a4acc':'#ffffffd0',F?(been?'#073b32':'#ffb199'):'#0b3a4a99',1.4)}
    // riding points, the chosen one last
    const l=spots().filter(s=>s.at).map(s=>({s,p:v.screen(s.at.X,s.at.Z),on:s.id===chosen()})).filter(q=>seen(q.p)).sort((a,b)=>a.on-b.on);
    for(const{p,on}of l){if(on){round(p.x,p.y,19,'#3ee6a640');round(p.x,p.y,12,'#3ee6a6','#fff',2.5);const a=9;g.save();g.translate(p.x,p.y);g.rotate(to);g.fillStyle='#04333a';g.beginPath();g.moveTo(0,-a+1);g.lineTo(5,5);g.lineTo(0,2.4);g.lineTo(-5,5);g.closePath();g.fill();g.restore()}else round(p.x,p.y,near?7:5,'#3ee6a6','#04333a',2)}
    // who else is online
    const others=people().map(q=>({...q,p:v.screen(q.X,q.Z)})).filter(q=>seen(q.p));for(const q of others)round(q.p.x,q.p.y,6.5,'#ff7a4d','#fff',2);
    const m=me();if(m){const p=v.screen(m.X,m.Z);g.save();g.translate(p.x,p.y);g.rotate(m.turn);g.beginPath();g.moveTo(0,-11);g.lineTo(7,8);g.lineTo(0,4);g.lineTo(-7,8);g.closePath();g.fillStyle='#ffd23f';g.fill();g.lineWidth=1.5;g.strokeStyle='#182839';g.stroke();g.restore()}
    // names: the chosen point first, then the islands, then the other points when one is close. What would lie on another is left out
    const names=[],say=(t,x,y,size,colour,keep)=>{g.font=TEXT.replace('%',size);const W=g.measureText(t).width+6;names.push({t,x:clamp(x-W/2,2,max(2,w-W-2)),y,w:W,h:size+4,size,colour,keep})},isles=islands.map(q=>({...q,p:v.screen(q.X,q.Z)})).filter(q=>seen(q.p));
    for(const q of l)names.push({x:q.p.x-(q.on?13:7),y:q.p.y-(q.on?13:7),w:q.on?26:14,h:q.on?26:14});const pins=names.splice(0);
    // the card and the buttons lie over the map, names keep clear of them
    const at=c.getBoundingClientRect();for(const e of box.querySelectorAll('.here,[data-zoom]')){const r=e.getBoundingClientRect();if(r.width)pins.push({x:r.left-at.left,y:r.top-at.top,w:r.width,h:r.height})}
    for(const q of[...isles.filter(q=>q.lived),...isles.filter(q=>!q.lived)])if(near||q.lived)say(q.name,q.p.x,q.p.y+(near?-7:6),near?14:12.5,q.lived?'#fff':'#dcebea');
    for(const q of others){pins.push({x:q.p.x-8,y:q.p.y-8,w:16,h:16});say(q.name,q.p.x,q.p.y+9,13,'#ffd0bd')}names.unshift(...names.splice(names.length-others.length));
    if(k>.035)for(const q of l)if(!q.on&&!isles.some(i=>i.name===q.s.name))say(q.s.name,q.p.x,q.p.y+10,12.5,'#a5f7d8');
    const put=pins;for(const n of names){const q=[n,{...n,y:n.y-n.h-14},{...n,x:n.x+n.w/2+9,y:n.y-n.h/2-5},{...n,x:n.x-n.w/2-9,y:n.y-n.h/2-5},{...n,y:n.y+12},{...n,x:n.x+n.w/2+22,y:n.y-n.h/2+4}].find(a=>a.x>=0&&a.x+a.w<=w&&!put.some(b=>hits(a,b)));if(!q)continue;put.push(q);g.font=TEXT.replace('%',q.size);g.textAlign='left';g.textBaseline='top';g.lineJoin='round';g.lineWidth=3.5;g.strokeStyle='#052f3dd0';g.strokeText(q.t,q.x+3,q.y+2);g.fillStyle=q.colour;g.fillText(q.t,q.x+3,q.y+2)}
    // how far is far
    const km=[.2,.5,1,2,5,10].find(q=>q*1000*k>54)||10,L=km*1000*k;g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(14,h-20);g.lineTo(14,h-14);g.lineTo(14+L,h-14);g.lineTo(14+L,h-20);g.stroke();g.font=TEXT.replace('%',12);g.textBaseline='bottom';g.fillStyle='#fff';g.fillText(km<1?km*1000+' m':km+' km',14,h-22)}
  // ---------- fingers
  const on=new Map();let moved=0,last=null;const at=e=>{const p=within(c,e);return{x:p.x*c.clientWidth,y:p.y*c.clientHeight}},gap=()=>{const[a,b]=[...on.values()];return hypot(a.x-b.x,a.y-b.y)};
  c.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;c.setPointerCapture?.(e.pointerId);cancelAnimationFrame(glide);if(!on.size)moved=0;else moved=99;on.set(e.pointerId,at(e))});
  c.addEventListener('pointermove',e=>{const was=on.get(e.pointerId);if(!was)return;const p=at(e);if(on.size===2){const a=gap();on.set(e.pointerId,p);const b=gap(),[q,r]=[...on.values()];if(a>10&&b>10)v.zoom((q.x+r.x)/2,(q.y+r.y)/2,b/a);v.pan((p.x-was.x)/2,(p.y-was.y)/2)}else{moved+=hypot(p.x-was.x,p.y-was.y);on.set(e.pointerId,p);if(moved>7)v.pan(p.x-was.x,p.y-was.y)}later()});
  const up=e=>{if(!on.delete(e.pointerId)||e.type!=='pointerup'||moved>7)return;const p=at(e),now=performance.now();if(last&&now-last.t<320&&hypot(p.x-last.x,p.y-last.y)<30){last=null;return fly(v.k*2.6,p.x,p.y)}last={...p,t:now};tap(p)};c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
  c.addEventListener('wheel',e=>{e.preventDefault();const p=at(e);v.zoom(p.x,p.y,Math.exp(-clamp(e.deltaY,-200,200)*.0022));later()},{passive:false});
  c.addEventListener('keydown',e=>{const s={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]}[e.key];if(s){v.pan(...s);later()}else if(e.key==='+'||e.key==='=')fly(v.k*1.6);else if(e.key==='-')fly(v.k/1.6);else return;e.preventDefault();e.stopPropagation()});
  function tap(p){let best=null,d=26;for(const s of spots()){if(!s.at||s.id==='own')continue;const q=v.screen(s.at.X,s.at.Z),e=hypot(q.x-p.x,q.y-p.y);if(e<d){d=e;best=s}}if(best)pick(best.id,best.at);else{const q=v.world(p.x,p.y);pick(shallow(q)?'own':null,q)}later()}
  // is there a reef or land within 1.2 km: further out nobody can stand
  const shallow=q=>{base();const m=15,a=Math.round((q.X-over.X0)/over.mpp),b=Math.round((q.Z-over.Z0)/over.mpp);for(let j=-m;j<=m;j++)for(let i=-m;i<=m;i++){const x=a+i,z=b+j;if(i*i+j*j>m*m||x<0||z<0||x>=over.nx||z>=over.nz)continue;const o=(z*over.nx+x)*4;if(!(over.data[o]===12&&over.data[o+1]===62))return true}return false};
  const slow=matchMedia('(prefers-reduced-motion:reduce)');
  function fly(k,x=v.w/2,y=v.h/2,to){cancelAnimationFrame(glide);k=clamp(k,v.min,v.max);const k0=v.k,X0=v.X,Z0=v.Z,t0=performance.now(),T=slow.matches?1:to?650:260;const go=()=>{const t=min(1,(performance.now()-t0)/T),e=t*t*(3-2*t);if(to)v.go(X0+(to.X-X0)*e,Z0+(to.Z-Z0)*e,k0*(k/k0)**e);else v.zoom(x,y,k0*(k/k0)**e/v.k);later();if(t<1)glide=requestAnimationFrame(go)};go()}
  for(const b of box.querySelectorAll('[data-zoom]'))b.onclick=()=>{
    if(b.dataset.zoom==='all')return fly(v.min,0,0,{X:(bounds.X0+bounds.X1)/2,Z:(bounds.Z0+bounds.Z1)/2});
    // round the chosen point while it is in sight, else round the middle
    const s=spots().find(s=>s.id===chosen()),p=s?.at&&v.screen(s.at.X,s.at.Z);
    if(p&&p.x>0&&p.y>0&&p.x<v.w&&p.y<v.h)fly(v.k*b.dataset.zoom,p.x,p.y);else fly(v.k*b.dataset.zoom)};
  globalThis.ResizeObserver&&new ResizeObserver(later).observe(c);
  return{view:v,draw:later,
    /** shows it, looking at a place from so many metres across; without a place all of the atoll */
    open(at,across=9000){open=true;const w=c.clientWidth,h=c.clientHeight;if(w)v.size(w,h);if(at)v.go(at.X,at.Z,min(v.w,v.h)/across);draw();later()},
    look(at,across=9000){fly(min(v.w,v.h)/across,0,0,at)},
    /** gives the pictures back */
    close(){open=false;cancelAnimationFrame(glide);for(const s of sheets.values())if(s)s.width=0;sheets.clear()}}}
