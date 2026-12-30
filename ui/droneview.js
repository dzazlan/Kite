// One spot, opened from the wind tracker (index.html?spot=X,Z&from=…&knots=…): the game's own kiters ride there in that wind, seen by the kite's Drone
// camera (main.js). This file places the kiters and draws over the picture: the wind streaming, the ways one can ride and the numbers. No controls but a drag.
import {SPOTS} from '../world/kitesurfers.js';
import {waterFrom,routes,stepOf,GRID} from '../routes.js';
import {pointOf} from '../wind.js';
import {kiteFor} from '../rider.js';
import {rating} from '../livewind.js';
const {PI,abs,min,max,sin,cos,atan2,hypot,round}=Math,clamp=(v,a,b)=>min(b,max(a,v)),D=PI/180;
const HOURS=[6.5,18];
export function spotAsk(search){const q=new URLSearchParams(search),p=(q.get('spot')||'').split(',').map(Number);
  if(p.length!==2||!p.every(Number.isFinite))return null;const n=(k,d)=>{const v=parseFloat(q.get(k));return Number.isFinite(v)?v:d},knots=clamp(n('knots',15),0,60);
  return{X:p[0],Z:p[1],from:((n('from',90)%360)+360)%360,knots,gust:n('gust',knots),code:n('code',0),hour:clamp(n('hour',12),...HOURS),month:clamp(round(n('month',new Date().getMonth())),0,11),swell:n('swell',null),swellFrom:n('swellFrom',null),period:n('period',null),at:q.get('at')||''}}
export function createSpotView(ask,{world,stage,lens}){
  const{X,Z,from,knots,gust,code}=ask,[word,level]=rating({knots,gust,code}),still=level==='bad'||knots<10,down=(from+180)*D;
  SPOTS.splice(0,SPOTS.length,{name:'Chosen',X,Z,h:from*D+PI/2,L:110,W:60});   // the long side across the wind
  if(still)globalThis.LZ_KITES=false;
  let water=null,legs=[],safe=null,who=0,shown=-1,age=0,was=0;
  const css=Object.assign(document.createElement('link'),{rel:'stylesheet',href:'ui/drone.css'});document.head.append(css);
  const el=Object.assign(document.createElement('div'),{id:'droneview'});
  el.innerHTML=`<canvas></canvas><header><a class="pill" href="wind.html?pin=${round(X)},${round(Z)}">‹ Tracker</a><button type="button" class="pill" id="dNext">Next kiter</button></header>
    <footer><section><div class="arrow"><i id="dArrow">↑</i></div><p class="big"><b>${round(knots)}</b><span>knots</span></p><p><strong data-level="${level}">${word}</strong><span>from ${pointOf(from*D)} ${round(from)}° · gusts ${round(gust)}</span><span>${still?'no kiters shown':`kite about ${kiteFor(knots)} m²`}${ask.swell===null?'':` · swell ${ask.swell} m`}</span></p></section><small></small></footer>`;
  stage.append(el);
  const c=el.querySelector('canvas'),g=c.getContext('2d'),arrow=el.querySelector('#dArrow'),next=el.querySelector('#dNext');
  el.querySelector('small').textContent=`${ask.at?'Forecast for '+ask.at+'. ':''}A model forecast, not a sensor; routes are not a safety check.`;
  next.onclick=()=>{who++};
  let held=null;c.addEventListener('pointerdown',e=>{held=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId)});
  c.addEventListener('pointermove',e=>{if(!held)return;const l=lens();l.yaw+=(e.clientX-held[0])*.006;l.pitch=clamp(l.pitch+(e.clientY-held[1])*.004,-.5,1);held=[e.clientX,e.clientY]});
  c.addEventListener('pointerup',()=>held=null);c.addEventListener('pointercancel',()=>held=null);
  {const i=new Image();i.onload=()=>{const k=Object.assign(document.createElement('canvas'),{width:GRID.nx,height:GRID.nz}),q=k.getContext('2d',{willReadFrequently:true});q.drawImage(i,0,0);const p=q.getImageData(0,0,GRID.nx,GRID.nz).data;
    water=waterFrom(Uint8Array.from({length:GRID.nx*GRID.nz},(_,n)=>round(p[n*4]/80)));if(water(X,Z)===2)legs=routes(water,X,Z,from)};i.src='ui/art/water.png'}
  // until a kiter is there (or when nobody may ride) the camera circles the spot itself
  const nobody={X,Z,y:0,D:[sin(down)*.6,.8,-cos(down)*.6],vx:0,vz:0,u:0,side:1,h:down,speed:0,mode:'sit',m:0};
  const rider=()=>{const r=world.kites.riders;return r.length?r[who%r.length]:nobody};
  /** true once when the camera goes over to another one */
  const fresh=()=>{const r=rider(),k=r===nobody?-1:world.kites.riders.indexOf(r);if(k===shown)return false;shown=k;return true};
  // the wind as it shows from above: dark gust patches running over the water, and fine faint threads in the air
  const air=Array.from({length:230},()=>({x:(Math.random()-.5)*180,z:(Math.random()-.5)*180,y:.4+Math.random()**2*7,p:Math.random()*6.28}));
  const gusts=Array.from({length:34},()=>({x:(Math.random()-.5)*260,z:(Math.random()-.5)*260,long:9+Math.random()*16,wide:2+Math.random()*4}));
  const draw=()=>{const now=performance.now(),dt=min(.1,(now-was)/1000||0);was=now;age+=dt;
    const W=c.clientWidth,H=c.clientHeight,k=min(2,devicePixelRatio||1);if(c.width!==round(W*k)||c.height!==round(H*k)){c.width=round(W*k);c.height=round(H*k)}
    g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,W,H);const cam=world.cam,v=cam.position.clone();
    const see=(x,y,z)=>{v.set(x-world.origin.X,y,z-world.origin.Z).applyMatrix4(cam.matrixWorldInverse);if(v.z>-2)return null;const far=-v.z;v.applyMatrix4(cam.projectionMatrix);return[(v.x+1)*W/2,(1-v.y)*H/2,far]};
    const r=rider(),[wx,wz]=stepOf(from+180),speed=knots*.5144,long=2+speed*.55;g.lineCap='round';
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
    for(const l of legs)line(l.deg,l.metres,l.kind==='up'?'#ffd35caa':'#3ee6a6aa',1.5,[8,8])};
  return{rider,fresh,draw}}
