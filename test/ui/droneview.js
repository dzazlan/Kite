// The wind tracker (index.html?spot=X,Z): one spot from the air. the game's own kiters ride there in that wind, seen by the kite's Drone
// camera, raised (main.js).
// This file gets the forecast, places the kiters and draws over the picture. A tap on the water moves the spot, a drag turns the view, a slider picks the hour.
import {SPOTS} from '../world/kitesurfers.js';
import {waterFrom,routes,nearest,stepOf,GRID} from '../routes.js';
import {pointOf} from '../wind.js';
import {kiteFor} from '../rider.js';
import {rating,load,geoOf,hourOf,dayOf} from '../livewind.js';
const {PI,abs,min,max,sin,cos,atan2,hypot,round}=Math,clamp=(v,a,b)=>min(b,max(a,v)),D=PI/180;
const HOURS=[7,17],SPOT={funadhoo:[-26300,-218300],faru:[-26500,-221200]};
export function spotAsk(search){const p=(new URLSearchParams(search).get('spot')||'').split(',').map(Number);
  return p.length===2&&p.every(Number.isFinite)?{X:p[0],Z:p[1]}:null}
/** what the game is to be set to for one hour of the forecast; the light stays within the day, so that the water can be seen at night too */
const seen=q=>({from:q.from,knots:q.knots,hour:clamp(hourOf(q.t),...HOURS),month:new Date((q.t+18000)*1000).getUTCMonth(),swell:q.swell?+q.swell.m.toFixed(1):null,swellFrom:q.swell?q.swell.from:null,period:q.swell?q.swell.T:null});
export function createSpotView(spot,{world,stage,lens,apply}){
  let{X,Z}=spot,hours=null,at=0,from=90,knots=0,water=null,legs=[],shown='',was=0,asked=0,down=270*D;
  const css=Object.assign(document.createElement('link'),{rel:'stylesheet',href:'ui/drone.css'});document.head.append(css);
  const el=Object.assign(document.createElement('div'),{id:'droneview'});
  el.innerHTML=`<canvas></canvas><header><a class="pill" href="./">‹ Game</a><button type="button" class="pill" data-go="funadhoo">Funadhoo</button><button type="button" class="pill" data-go="faru">Farukolhu</button></header>
    <footer><section><div class="arrow"><i id="dArrow">↑</i></div><p class="big"><b id="dKn">–</b><span>knots</span></p><p><strong id="dWord"></strong><span id="dFrom"></span><span id="dMore"></span></p></section>
    <div class="chart"><span id="dWhen">Forecast</span><canvas id="dBars" tabindex="0" role="slider" aria-label="Hour of the week's forecast" aria-valuemin="0"></canvas></div><small>Tap the water to move the spot. Model forecast by Open-Meteo.com (CC BY 4.0), not a sensor or a safety check.</small></footer>`;
  stage.append(el);
  const $=i=>el.querySelector('#'+i),c=el.querySelector('canvas'),g=c.getContext('2d'),arrow=$('dArrow'),bars=$('dBars'),bg=bars.getContext('2d');
  SPOTS.splice(0,SPOTS.length,{name:'Chosen',X,Z,h:0,L:110,W:60});globalThis.LZ_KITES=false;   // nobody rides until the wind is known
  const plan=()=>{legs=water&&hours&&water(X,Z)===2?routes(water,X,Z,from):[]};
  const show=()=>{const q=hours?.[at];if(!q)return;mark=at;({from,knots}=q);down=(from+180)*D;
    const[word,level]=rating(q),still=level==='bad'||knots<10;
    $('dKn').textContent=round(knots);$('dWord').textContent=word;$('dWord').dataset.level=level;
    $('dFrom').textContent=`from ${pointOf(from*D)} ${round(from)}° · gusts ${round(q.gust)}`;
    $('dMore').textContent=(still?'no kiters shown':`kite about ${kiteFor(knots)} m²`)+(q.swell?` · swell ${q.swell.m.toFixed(1)} m`:'');
    $('dWhen').textContent=`${at?'':'Now · '}${dayOf(q.t)} ${String(hourOf(q.t)).padStart(2,'0')}:00`;
    chart();Object.assign(SPOTS[0],{X,Z,h:from*D+PI/2});globalThis.LZ_KITES=!still;apply(seen(q));plan()};   // the long side across the wind
  const get=async()=>{const n=++asked,t=hours?.[at]?.t;$('dWord').textContent='Getting the forecast…';delete $('dWord').dataset.level;
    try{const h=await load(geoOf(X,Z));if(n!==asked)return;hours=h;at=max(0,h.findIndex(q=>q.t===t));bars.setAttribute('aria-valuemax',h.length-1);show()}
    catch(e){console.warn('Wind tracker',e);if(n===asked){$('dWord').textContent='No connection';$('dFrom').textContent='Tap the water to try again';$('dMore').textContent=''}}};
  const go=(x,z)=>{X=x;Z=z;Object.assign(SPOTS[0],{X,Z});history.replaceState(null,'',`?spot=${round(X)},${round(Z)}`);legs=[];world.kites.reset();get()};
  // the week as bars: the wind in its colour, the gusts as a line, the night shaded. A finger on it picks the hour
  const tint=k=>k<10?'#4a86c8':k<14?'#2ec4cd':k<20?'#3ee696':k<26?'#bee85a':k<32?'#ffc846':'#ff7846',when=q=>`${dayOf(q.t)} ${String(hourOf(q.t)).padStart(2,'0')}:00`;
  let mark=0;
  const chart=()=>{if(!hours)return;const w=bars.clientWidth,h=bars.clientHeight,k=min(2,devicePixelRatio||1),n=hours.length,s=w/n,top=max(30,...hours.map(q=>q.gust))*1.08,y=v=>h-14-(h-30)*v/top;
    bars.width=round(w*k);bars.height=round(h*k);bg.setTransform(k,0,0,k,0,0);bg.font='700 11px Figtree,system-ui,sans-serif';bg.textBaseline='top';
    hours.forEach((q,i)=>{const o=hourOf(q.t);if(o<6||o>=18){bg.fillStyle='#00000055';bg.fillRect(i*s,0,s+.5,h-14)}bg.fillStyle=tint(q.knots);bg.fillRect(i*s,y(q.knots),max(1,s-.5),h-14-y(q.knots));
      if(o===0){bg.fillStyle='#d9fbff40';bg.fillRect(i*s,14,1,h-14)}if(o===12){bg.fillStyle='#c3dee0';bg.textAlign='center';bg.fillText(dayOf(q.t),i*s,h-11)}});
    bg.strokeStyle='#ffffffb0';bg.lineWidth=1;bg.beginPath();hours.forEach((q,i)=>bg[i?'lineTo':'moveTo']((i+.5)*s,y(q.gust)));bg.stroke();
    const x=(mark+.5)*s,right=mark>n*.75;bg.fillStyle='#fff';bg.fillRect(x-1,0,2,h-14);bg.textAlign=right?'right':'left';bg.fillText(round(hours[mark].knots)+' kn',x+(right?-5:5),1);
    bars.setAttribute('aria-valuenow',mark);bars.setAttribute('aria-valuetext',`${when(hours[mark])}, ${round(hours[mark].knots)} knots`)};
  // while the finger moves only the numbers change: the sea and the kiters follow when it is let go
  const point=i=>{if(!hours)return;mark=clamp(i,0,hours.length-1);const q=hours[mark];$('dWhen').textContent=when(q);$('dKn').textContent=round(q.knots);chart()};
  const scrub=e=>{const r=bars.getBoundingClientRect();point(Math.floor((e.clientX-r.left)/r.width*(hours?.length||1)))};
  const pick=()=>{if(hours){at=mark;show()}};
  bars.addEventListener('pointerdown',e=>{bars.setPointerCapture(e.pointerId);scrub(e)});bars.addEventListener('pointermove',e=>{if(bars.hasPointerCapture(e.pointerId))scrub(e)});
  bars.addEventListener('pointerup',pick);bars.addEventListener('pointercancel',pick);
  bars.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();point(mark+d);pick()}});
  addEventListener('resize',()=>chart());
  for(const b of el.querySelectorAll('[data-go]'))b.onclick=()=>go(...SPOT[b.dataset.go]);
  /** the place on the sea under a point of the screen */
  const under=(x,y)=>{const cam=world.cam,p=cam.position,v=p.clone().set(x/c.clientWidth*2-1,1-y/c.clientHeight*2,.5).unproject(cam).sub(p),t=-p.y/v.y;return t>0?[p.x+v.x*t+world.origin.X,p.z+v.z*t+world.origin.Z]:null};
  const tap=(x,y)=>{const p=under(x,y);if(!p||!water||water(...p)===3)return;go(...(nearest(water,...p,300)??p))};
  let held=null,far=0;c.addEventListener('pointerdown',e=>{held=[e.clientX,e.clientY];far=0;c.setPointerCapture(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(!held)return;const dx=e.clientX-held[0],dy=e.clientY-held[1],l=lens();far+=hypot(dx,dy);l.yaw+=dx*.006;l.pitch=clamp(l.pitch+dy*.004,-.5,1);held=[e.clientX,e.clientY]});
  c.addEventListener('pointerup',e=>{if(held&&far<8){const b=c.getBoundingClientRect();tap(e.clientX-b.left,e.clientY-b.top)}held=null});c.addEventListener('pointercancel',()=>held=null);
  {const i=new Image();i.onload=()=>{const k=Object.assign(document.createElement('canvas'),{width:GRID.nx,height:GRID.nz}),q=k.getContext('2d',{willReadFrequently:true});q.drawImage(i,0,0);const p=q.getImageData(0,0,GRID.nx,GRID.nz).data;
    water=waterFrom(Uint8Array.from({length:GRID.nx*GRID.nz},(_,n)=>round(p[n*4]/80)));plan()};i.src='ui/art/water.png'}
  // the camera stays on the spot itself, so that it and the ways from it are always in the picture; the kiters ride round it
  const centre={get X(){return X},get Z(){return Z},y:0,D:[0,1,0],vx:0,vz:0,u:0,side:1,get h(){return down},speed:0,mode:'sit',m:0};
  const target=()=>centre;
  /** true once after the spot has been moved: the camera goes there at once */
  const fresh=()=>{const k=`${X},${Z}`;if(k===shown)return false;shown=k;return true};
  // the wind as it shows from above: dark gust patches running over the water, and fine faint threads in the air
  const air=Array.from({length:230},()=>({x:(Math.random()-.5)*180,z:(Math.random()-.5)*180,y:.4+Math.random()**2*7,p:Math.random()*6.28}));
  const gusts=Array.from({length:34},()=>({x:(Math.random()-.5)*260,z:(Math.random()-.5)*260,long:9+Math.random()*16,wide:2+Math.random()*4}));
  const draw=()=>{const now=performance.now(),dt=min(.1,(now-was)/1000||0);was=now;
    const W=c.clientWidth,H=c.clientHeight,k=min(2,devicePixelRatio||1);if(c.width!==round(W*k)||c.height!==round(H*k)){c.width=round(W*k);c.height=round(H*k)}
    g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,W,H);const cam=world.cam,v=cam.position.clone();
    const see=(x,y,z)=>{v.set(x-world.origin.X,y,z-world.origin.Z).applyMatrix4(cam.matrixWorldInverse);if(v.z>-2)return null;const far=-v.z;v.applyMatrix4(cam.projectionMatrix);return[(v.x+1)*W/2,(1-v.y)*H/2,far]};
    const r=centre,[wx,wz]=stepOf(from+180),speed=knots*.5144,long=2+speed*.55;g.lineCap='round';
    arrow.style.transform=`rotate(${down-atan2(cam.getWorldDirection(v).x,-v.z)}rad)`;
    // where one of them is now, going round a square of this size about the one looked at
    const place=(a,size,pace)=>{a.x+=wx*pace*dt;a.z+=wz*pace*dt;const h=size/2,wrap=n=>((n+h)%size+size)%size-h;return[r.X+wrap(a.x-r.X),r.Z+wrap(a.z-r.Z),clamp((h-max(abs(wrap(a.x-r.X)),abs(wrap(a.z-r.Z))))/(h*.25),0,1)]};
    for(const a of gusts){const[x,z,edge]=place(a,260,speed*.8),o=see(x,.1,z),u=see(x+wx*a.long,.1,z+wz*a.long),s=see(x-wz*a.wide,.1,z+wx*a.wide);if(!o||!u||!s||o[2]<12)continue;
      g.save();g.transform(u[0]-o[0],u[1]-o[1],s[0]-o[0],s[1]-o[1],o[0],o[1]);const f=g.createRadialGradient(0,0,0,0,0,1),dark=clamp(knots/55,.14,.38)*edge;f.addColorStop(0,`rgba(2,42,62,${dark})`);f.addColorStop(1,'rgba(2,42,62,0)');g.fillStyle=f;g.beginPath();g.arc(0,0,1,0,2*PI);g.fill();g.restore()}
    g.strokeStyle='#eefaff';
    for(const a of air){const[x,z,edge]=place(a,180,speed),head=see(x,a.y,z);if(!head||head[2]<14)continue;
      const near=clamp(1.3-head[2]/170,0,1)*clamp((head[2]-14)/15,0,1)*edge;let last=null;g.lineWidth=clamp(130/head[2],1,2.2);
      // a thread that thins away behind, bending a little as the air does
      for(let n=0;n<=6;n++){const back=long*(1-n/6),sway=sin((x*wx+z*wz-back)*.16+a.p)*.45,p=see(x-wx*back-wz*sway,a.y,z-wz*back+wx*sway);if(p&&last){g.globalAlpha=near*.85*(n/6)**1.3;g.beginPath();g.moveTo(last[0],last[1]);g.lineTo(p[0],p[1]);g.stroke()}last=p}}
    g.globalAlpha=1;
    const line=(deg,metres,colour,wide,dash)=>{const[x,z]=stepOf(deg);g.strokeStyle=colour;g.lineWidth=wide;g.setLineDash(dash);g.beginPath();let pen=false;for(let m=0;m<=metres;m+=8){const p=see(X+x*m,.4,Z+z*m);if(!p){pen=false;continue}g[pen?'lineTo':'moveTo'](p[0],p[1]);pen=true}g.stroke();g.setLineDash([])};
    for(const l of legs)line(l.deg,l.metres,l.kind==='up'?'#ffd35caa':'#3ee6a6aa',1.5,[8,8]);
    // the spot itself
    const o=see(X,.4,Z);if(o){g.beginPath();g.arc(o[0],o[1],6,0,2*PI);g.fillStyle='#fff';g.fill();g.lineWidth=2.5;g.strokeStyle='#04303a';g.stroke()}};
  get();
  return{target,fresh,draw}}
