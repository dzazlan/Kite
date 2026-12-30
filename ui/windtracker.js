// The wind tracker (wind.html): the game's own map of the islands with the forecast wind streaming over it, three days on a timeline, and the numbers for one place.
import {geoOf,load,loadGrid,rating,hourOf,dayOf,windows} from '../livewind.js';
import {pointOf} from '../wind.js';
import {kiteFor} from '../rider.js';
import {ISLANDS} from '../spots.js';
import {waterFrom,routes,drift,nearest,stepOf,GRID} from '../routes.js';
const $=id=>document.getElementById(id),{min,max,floor,round,PI,hypot}=Math,clamp=(x,a,b)=>max(a,min(b,x));
// The island pictures are the game's own 3D world seen from the south, high up: the camera's place, pitch and opening, so that the
// water can be drawn on them exactly. The atoll is seen from straight above (its corners in the game's metres).
const PITCH=.78,cam=(X,Z)=>({eye:[X,4300*Math.sin(PITCH),Z+4300*Math.cos(PITCH)],pic:Object.assign(new Image(),{src:''}),w:900,h:1125,f:1125/2/Math.tan(21*PI/180)});
const VIEWS={funadhoo:{...cam(-26700,-216900),src:'ui/art/view-funadhoo.webp',pin:[-26300,-218300]},faru:{...cam(-26400,-220500),src:'ui/art/view-faru.webp',pin:[-26500,-221200]},
  atoll:{box:[-81920,-256000,71680,61440],src:'ui/art/map-atoll.webp',focus:[-46000,-226000],span:58000,pic:new Image(),labels:['Funadhoo','Milandhoo','Komandoo','Foakaidhoo','Kanditheemu']}};
for(const v of Object.values(VIEWS))v.pic.src=v.src;
const SIN=Math.sin(PITCH),COS=Math.cos(PITCH);
let water=null;{const i=new Image();i.onload=()=>{const c=Object.assign(document.createElement('canvas'),{width:GRID.nx,height:GRID.nz}),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(i,0,0);const d=g.getImageData(0,0,GRID.nx,GRID.nz).data;water=waterFrom(Uint8Array.from({length:GRID.nx*GRID.nz},(_,k)=>round(d[k*4]/80)));plan()};i.src='ui/art/water.png'}
const STOPS=[[0,[92,112,160]],[8,[70,140,205]],[12,[46,196,205]],[16,[62,230,150]],[22,[190,232,90]],[27,[255,200,70]],[33,[255,120,70]],[40,[225,60,90]]];
const colour=(k,a=1)=>{let i=1;while(i<STOPS.length-1&&STOPS[i][0]<k)i++;const[p,c]=STOPS[i-1],[q,d]=STOPS[i],f=clamp((k-p)/(q-p),0,1);return`rgba(${c.map((x,j)=>round(x+(d[j]-x)*f))},${a})`};
document.querySelector('.legend i').style.background=`linear-gradient(90deg,${[0,8,12,16,22,27,35].map(k=>colour(k))})`;
const map=$('map'),mg=map.getContext('2d'),bars=$('bars'),bg=bars.getContext('2d'),trail=document.createElement('canvas'),tg=trail.getContext('2d');
let view='funadhoo',place=null,legs=[],down=null,hours=null,at=0,playing=0,asked=0,askedGrid=0,W=0,H=0,dpr=1,last=0;
const grids={},kept={},COLS=4,ROWS=5;
const dots=Array.from({length:420},()=>({x:Math.random(),y:Math.random(),life:Math.random()*3}));
// ---------- the map: a point of the sea (metres) to the screen and back
const fit=v=>{const s=max(W/v.w,H/v.h);return[s,(W-v.w*s)/2,(H-v.h*s)/2]};
const screen=(X,Z)=>{const v=VIEWS[view];if(!v.eye){const k=max(W,H*.8)/v.span;return[(X-v.focus[0])*k+W/2,(Z-v.focus[1])*k+H/2]}
  const dx=X-v.eye[0],dy=-v.eye[1],dz=Z-v.eye[2],deep=-dy*SIN-dz*COS,up=dy*COS-dz*SIN,[s,ox,oy]=fit(v);return[(v.w/2+v.f*dx/deep)*s+ox,(v.h/2-v.f*up/deep)*s+oy]};
const world=(x,y)=>{const v=VIEWS[view];if(!v.eye){const k=max(W,H*.8)/v.span;return[(x-W/2)/k+v.focus[0],(y-H/2)/k+v.focus[1]]}
  const[s,ox,oy]=fit(v),a=((x-ox)/s-v.w/2)/v.f,b=(v.h/2-(y-oy)/s)/v.f,dy=-SIN+b*COS,dz=-COS-b*SIN,t=-v.eye[1]/dy;return[v.eye[0]+a*t,v.eye[2]+dz*t]};
const pointsOf=()=>{const out=[];for(let j=0;j<ROWS;j++)for(let i=0;i<COLS;i++){const[X,Z]=world(W*i/(COLS-1),H*j/(ROWS-1));out.push(geoOf(X,Z))}return out};
/** the wind at a place on the screen, from the four forecast points round it */
function wind(x,y){const g=grids[view];if(!g)return null;const t=hours?.[at]?.t,fx=clamp(x/W,0,1)*(COLS-1),fy=clamp(y/H,0,1)*(ROWS-1),i=min(COLS-2,floor(fx)),j=min(ROWS-2,floor(fy));let u=0,v=0,n=0;
  for(const[a,b]of[[0,0],[1,0],[0,1],[1,1]]){const s=g[(j+b)*COLS+i+a],q=s&&(t===undefined?s[0]:s.find(r=>r?.t===t));if(!q)continue;const w=(a?fx-i:1-fx+i)*(b?fy-j:1-fy+j)+1e-6;u+=q.u*w;v+=q.v*w;n+=w}
  return n?[u/n,v/n]:null}
function size(){const r=map.getBoundingClientRect();dpr=min(devicePixelRatio||1,2);W=r.width;H=r.height;for(const c of[map,trail]){c.width=round(W*dpr);c.height=round(H*dpr)}
  const b=bars.getBoundingClientRect();bars.width=round(b.width*dpr);bars.height=round(b.height*dpr);drawBars()}
function frame(now){requestAnimationFrame(frame);const dt=min(.05,(now-last)/1000||0);last=now;if(!W)return;
  const v=VIEWS[view];mg.setTransform(dpr,0,0,dpr,0,0);mg.fillStyle='rgb(12,62,92)';mg.fillRect(0,0,W,H);
  if(v.pic.complete&&v.pic.naturalWidth){if(v.eye){const[s,ox,oy]=fit(v);mg.drawImage(v.pic,ox,oy,v.w*s,v.h*s)}else{const[x,y]=screen(v.box[0],v.box[1]),k=max(W,H*.8)/v.span;mg.drawImage(v.pic,x,y,v.box[2]*k,v.box[3]*k)}}
  // the colour of the wind's strength, laid thinly over everything
  const step=W/6;for(let y=0;y<H;y+=step)for(let x=0;x<W;x+=step){const q=wind(x+step/2,y+step/2);if(q){mg.fillStyle=colour(hypot(...q),v.eye?.07:.16);mg.fillRect(x,y,step+1,step+1)}}
  // streaks: they fade behind themselves
  tg.setTransform(1,0,0,1,0,0);tg.globalCompositeOperation='destination-out';tg.fillStyle='rgba(0,0,0,.09)';tg.fillRect(0,0,trail.width,trail.height);tg.globalCompositeOperation='source-over';tg.setTransform(dpr,0,0,dpr,0,0);tg.lineCap='round';tg.lineWidth=1.8;
  for(const d of dots.slice(0,v.eye?220:420)){const x=d.x*W,y=d.y*H,q=wind(x,y);if(!q)continue;const k=hypot(...q),[wx,wz]=world(x,y),[ax,ay]=screen(wx+q[0]*25,wz-q[1]*25),far=hypot(ax-x,ay-y)||1,px=x+(ax-x)/far*k*dt*5.5,py=y+(ay-y)/far*k*dt*5.5;
    tg.strokeStyle=colour(k,.95);tg.beginPath();tg.moveTo(x,y);tg.lineTo(px,py);tg.stroke();d.x=px/W;d.y=py/H;d.life-=dt;if(d.life<0||d.x<0||d.x>1||d.y<0||d.y>1){d.x=Math.random();d.y=Math.random();d.life=1+Math.random()*2.5}}
  mg.drawImage(trail,0,0,W,H);
  mg.font='700 13px Figtree,system-ui,sans-serif';mg.textBaseline='middle';mg.lineWidth=3;mg.strokeStyle='#04202cdd';mg.fillStyle='#fff';
  for(const n of v.labels??[]){const q=ISLANDS.find(i=>i[0]===n);if(!q)continue;const[x,y]=screen(q[1],q[2]),left=x>W*.72;mg.textAlign=left?'right':'left';mg.strokeText(n,x+(left?-14:14),y);mg.fillText(n,x+(left?-14:14),y)}
  if(v.eye)drawRoutes(now);
  const[x,y]=screen(place.X,place.Z);mg.setLineDash([]);mg.beginPath();mg.arc(x,y,7+1.5*Math.sin(now/300),0,7);mg.fillStyle='#fff';mg.fill();mg.lineWidth=3;mg.strokeStyle='#04303a';mg.stroke()}
// ---------- the legs from the pin, and a rider going out along each
const TINT={across:'#3ee6a6',up:'#ffd35c'};
function drawRoutes(now){const q=hours?.[at];if(!q)return;const still=rating(q)[1]==='bad'||q.knots<10,[px,py]=screen(place.X,place.Z),to=(deg,m)=>{const[x,z]=stepOf(deg);return screen(place.X+x*m,place.Z+z*m)};
  mg.lineCap='round';mg.globalAlpha=still?.35:1;
  // where the wind would take somebody in trouble
  if(down){const[x,y]=to(q.from+180,min(down.metres,1800)),danger=down.to==='ocean';mg.strokeStyle=danger?'#ff5a4a':'#ffffffcc';mg.lineWidth=danger?3.5:2;mg.setLineDash([2,7]);mg.beginPath();mg.moveTo(px,py);mg.lineTo(x,y);mg.stroke();
    mg.setLineDash([]);const a=Math.atan2(y-py,x-px);mg.beginPath();mg.moveTo(x-9*Math.cos(a-.5),y-9*Math.sin(a-.5));mg.lineTo(x,y);mg.lineTo(x-9*Math.cos(a+.5),y-9*Math.sin(a+.5));mg.stroke()}
  for(const l of legs){const[x,y]=to(l.deg,l.metres);mg.setLineDash([9,7]);mg.lineWidth=5;mg.strokeStyle='#04202c99';mg.beginPath();mg.moveTo(px,py);mg.lineTo(x,y);mg.stroke();mg.lineWidth=2.6;mg.strokeStyle=TINT[l.kind];mg.stroke();
    mg.setLineDash([]);mg.fillStyle=TINT[l.kind];mg.beginPath();mg.arc(x,y,4,0,7);mg.fill()}
  if(!still)legs.forEach((l,i)=>rider(l,(now/1000*(l.kind==='up'?110:170)/l.metres+i*.23)%1,q));
  mg.globalAlpha=1}
function rider(l,part,q){const[sx,sz]=stepOf(l.deg),[wx,wz]=stepOf(q.from+180),m=l.metres*part,X=place.X+sx*m,Z=place.Z+sz*m,[x,y]=screen(X,Z),
    [tx,ty]=screen(X-sx*min(m,170),Z-sz*min(m,170)),[hx,hy]=screen(X+sx*40,Z+sz*40),[dx,dy]=screen(X+wx*40,Z+wz*40);
  const g=mg.createLinearGradient(tx,ty,x,y);g.addColorStop(0,'#ffffff00');g.addColorStop(1,'#ffffffee');mg.strokeStyle=g;mg.lineWidth=3.5;mg.beginPath();mg.moveTo(tx,ty);mg.lineTo(x,y);mg.stroke();   // wake
  const n=hypot(dx-x,dy-y)||1,ux=(dx-x)/n,uy=(dy-y)/n,h=hypot(hx-x,hy-y)||1,bx=(hx-x)/h,by=(hy-y)/h;
  mg.strokeStyle='#08161c';mg.lineWidth=4;mg.beginPath();mg.moveTo(x-bx*8,y-by*8);mg.lineTo(x+bx*8,y+by*8);mg.stroke();   // board
  // the rider leans away from the kite; the kite flies downwind and high
  const cx=x-ux*5,cy=y-11-uy*3,kx=x+ux*24,ky=y-30+uy*16;mg.lineWidth=3.5;mg.beginPath();mg.moveTo(x,y-1);mg.lineTo(cx,cy);mg.stroke();mg.fillStyle='#d9a27c';mg.beginPath();mg.arc(cx-ux*1.5,cy-4,3,0,7);mg.fill();
  mg.lineWidth=.9;mg.strokeStyle='#ffffffd0';mg.beginPath();mg.moveTo(kx-10,ky+3);mg.lineTo(cx+ux*4,cy+4);mg.lineTo(kx+10,ky+3);mg.stroke();
  mg.fillStyle='#38c3d6';mg.strokeStyle='#04202c';mg.lineWidth=1.5;mg.beginPath();mg.moveTo(kx-13,ky+4);mg.quadraticCurveTo(kx,ky-15,kx+13,ky+4);mg.quadraticCurveTo(kx,ky-6,kx-13,ky+4);mg.fill();mg.stroke()}
/** the legs and the downwind warning for the pin, in the wind of the hour shown */
function flyLink(){const q=hours?.[at],a=$('fly');a.hidden=!q||!water||view==='atoll'||water(place.X,place.Z)!==2;if(a.hidden)return;
  const u=new URLSearchParams({spot:`${round(place.X)},${round(place.Z)}`,from:round(q.from),knots:round(q.knots),hour:hourOf(q.t),month:new Date((q.t+18000)*1000).getUTCMonth(),gust:round(q.gust),code:q.code,at:when(q.t)});
  if(q.swell)for(const[k,v]of[['swell',q.swell.m.toFixed(1)],['swellFrom',round(q.swell.from)],['period',round(q.swell.T)]])u.set(k,v);a.href='./?'+u}
function plan(){flyLink();const q=hours?.[at],l=$('routes');l.replaceChildren();legs=[];down=null;const s=$('shore');s.textContent='';s.dataset.level='';
  if(!q||!water||view==='atoll')return;const p=water(place.X,place.Z);
  if(p!==2){s.textContent=p===3?'The pin is outside the reef, in open ocean. Tap inside the lagoon.':'Tap on deeper lagoon water to see routes.';s.dataset.level='warn';return}
  down=drift(water,place.X,place.Z,q.from);legs=routes(water,place.X,place.Z,q.from);
  s.textContent=down.to==='ocean'?`Danger: from here the wind blows you out to the open ocean (${down.metres} m to the reef edge). Ride only with a boat.`:down.to==='land'?`If something goes wrong the wind drifts you to land or sand, about ${down.metres} m downwind.`:'Downwind is a long stretch of lagoon: have a way back.';
  s.dataset.level=down.to==='ocean'?'bad':down.to==='land'?'good':'warn';
  for(const r of legs){const li=document.createElement('li'),i=document.createElement('i'),a=document.createElement('span'),b=document.createElement('span');i.style.background=TINT[r.kind];a.textContent=`${r.kind==='up'?'Upwind':'Across'} towards ${pointOf(r.deg*PI/180)}`;b.textContent=`${r.metres>=1500?'1.5 km+':r.metres+' m'} to ${r.stop===0?'land':r.stop===1?'shallows':r.stop===3?'reef edge':'open water'}`;li.append(i,a,b);l.append(li)}
  if(rating(q)[1]==='bad'||q.knots<10){const li=document.createElement('li');li.textContent='Not a wind to ride in: routes shown for direction only.';l.prepend(li)}}
// ---------- three days as bars: the wind in its colour, the gusts as a line, the night shaded
function drawBars(){const w=bars.width/dpr,h=bars.height/dpr;bg.setTransform(dpr,0,0,dpr,0,0);bg.clearRect(0,0,w,h);if(!hours)return;
  const n=hours.length,s=w/n,top=max(30,...hours.map(q=>q.gust))*1.08,y=k=>h-14-(h-30)*k/top;bg.font='700 11px Figtree,system-ui,sans-serif';bg.textBaseline='top';
  hours.forEach((q,i)=>{const o=hourOf(q.t);if(o<6||o>=18){bg.fillStyle='#00000040';bg.fillRect(i*s,0,s+.5,h-14)}bg.fillStyle=colour(q.knots);bg.fillRect(i*s+.5,y(q.knots),max(1,s-1),h-14-y(q.knots));
    if(o===0||i===0){bg.fillStyle='#c3dee0';if(i===0||i>6)bg.fillText(i?dayOf(q.t):'Now',i*s+2,h-11);if(i){bg.fillStyle='#d9fbff55';bg.fillRect(i*s,0,1,h)}}});
  bg.strokeStyle='#ffffffb0';bg.lineWidth=1.2;bg.beginPath();hours.forEach((q,i)=>bg[i?'lineTo':'moveTo']((i+.5)*s,y(q.gust)));bg.stroke();
  bg.fillStyle='#fff';bg.fillRect((at+.5)*s-1,0,2,h-14);const k=round(hours[at].knots)+' kn';bg.textAlign=at>n*.8?'right':'left';bg.fillText(k,(at+.5)*s+(at>n*.8?-5:5),1);bg.textAlign='left'}
// ---------- the numbers
const put=(id,t)=>{$(id).textContent=t},opt=(v,f)=>v===null||v===undefined?'–':f(v),when=t=>`${dayOf(t)} ${String(hourOf(t)).padStart(2,'0')}:00`;
function show(){const q=hours?.[at];$('ride').disabled=!q;drawBars();plan();
  if(!q){for(const i of['knots','from','gust','kite','air','rain','cloud','wave','swell','water','tide'])put(i,'–');put('advice','');put('clock','');return}
  const[word,level,advice]=rating(q);put('word',word);$('word').dataset.level=level;put('advice',advice);put('knots',round(q.knots));
  $('arrow').firstElementChild.style.transform=`rotate(${q.from}deg)`;
  put('from',`${pointOf(q.from*PI/180)} ${round(q.from)}°`);put('gust',round(q.gust)+' kn');put('kite',level==='bad'||q.knots<10?'none':kiteFor(q.knots)+' m²');
  put('air',opt(q.air,v=>round(v)+'°C'));put('rain',opt(q.rain,v=>round(v)+'%'));put('cloud',opt(q.cloud,v=>round(v)+'%'));
  put('wave',opt(q.wave,v=>v.toFixed(1)+' m'));put('swell',q.swell?`${q.swell.m.toFixed(1)} m ${round(q.swell.T)} s`:'–');put('water',opt(q.water,v=>round(v)+'°C'));
  const next=hours[at+1]?.level,prev=hours[at-1]?.level;put('tide',opt(q.level,v=>`${v>0?'+':''}${v.toFixed(2)} m${next!=null?next>v?', rising':', falling':prev!=null?v>prev?', rising':', falling':''}`));
  put('clock',at?when(q.t):'Now · '+when(q.t));bars.setAttribute('aria-valuenow',at);bars.setAttribute('aria-valuetext',`${when(q.t)}, ${round(q.knots)} knots`)}
const set=i=>{if(!hours)return;at=clamp(i,0,hours.length-1);show()};
function best(){const l=$('best');l.replaceChildren();if(!hours)return;
  for(const d of windows(hours)){const b=document.createElement('button'),a=document.createElement('span'),c=document.createElement('span');b.type='button';a.textContent=d.day;
    c.textContent=d.from===undefined?'no daylight window':`${d.from}:00 – ${d.to}:00 · ${d.low}${d.high>d.low?'–'+d.high:''} kn`;b.disabled=d.from===undefined;b.onclick=()=>set(hours.findIndex(q=>q.t===d.t));b.append(a,c);const li=document.createElement('li');li.append(b);l.append(li)}}
async function fetchPlace(again){const n=++asked,key=place.lat+','+place.lon,c=kept[key],keep=hours?.[at]?.t;
  const use=h=>{hours=h;at=max(0,h.findIndex(q=>q.t===keep));show();best()};
  if(!again&&c&&Date.now()-c.got<9e5)return use(c.hours);
  hours=null;show();best();put('word','Getting the forecast…');$('word').dataset.level='';
  try{const h=await load(place);kept[key]={hours:h,got:Date.now()};if(n===asked)use(h)}
  catch(e){console.warn('Wind tracker',e);if(n!==asked)return;show();put('word','No connection');put('advice','Could not get the forecast. Press ↻ to try again.')}}
async function fetchGrid(again){const v=view,n=++askedGrid;if(grids[v]&&!again)return;try{const g=await loadGrid(pointsOf());grids[v]=g}catch(e){console.warn('Wind map',e);if(n===askedGrid)delete grids[v]}}
const pressed=on=>{for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===on)};
const pin=(X,Z,extra)=>{place={X,Z,...geoOf(X,Z),...extra}};
function open(v){view=v;pressed(v);tg.setTransform(1,0,0,1,0,0);tg.clearRect(0,0,trail.width,trail.height);
  if(v!=='atoll')pin(...VIEWS[v].pin,{spot:v==='faru'?'faru':'auto'});fetchGrid();fetchPlace()}
for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>open(b.dataset.view);
// a tap on the map: the forecast and the routes for that very place
map.addEventListener('click',e=>{const r=map.getBoundingClientRect(),[X,Z]=world(e.clientX-r.left,e.clientY-r.top),p=view!=='atoll'&&water&&water(X,Z)!==3?nearest(water,X,Z,300):null,[a,b]=p??[X,Z];
  pin(a,b,{spot:'own',own:{X:round(a),Z:round(b)}});fetchPlace()});
const scrub=e=>{const r=bars.getBoundingClientRect();set(floor((e.clientX-r.left)/r.width*(hours?.length||1)))};
bars.addEventListener('pointerdown',e=>{stop();bars.setPointerCapture(e.pointerId);scrub(e)});bars.addEventListener('pointermove',e=>{if(bars.hasPointerCapture(e.pointerId))scrub(e)});
bars.addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();set(at+d)}});
function stop(){clearInterval(playing);playing=0;put('play','▶')}
$('play').onclick=()=>{if(playing)return stop();put('play','❚❚');playing=setInterval(()=>set(hours&&at<hours.length-1?at+1:0),350)};
$('again').onclick=()=>{fetchGrid(true);fetchPlace(true)};
// hand the hour to the game, in the settings it keeps
$('ride').onclick=()=>{const q=hours?.[at];if(!q)return;let S={};try{S=JSON.parse(localStorage.getItem('kite.settings'))||{}}catch{}
  Object.assign(S,{month:new Date((q.t+18000)*1000).getUTCMonth(),from:round(q.from),knots:round(clamp(q.knots,11,30)),swell:q.swell?+clamp(q.swell.m,.3,3).toFixed(1):null,swellFrom:q.swell?round(q.swell.from):null,period:q.swell?round(q.swell.T):null,hour:hourOf(q.t),gusts:q.gust-q.knots>2?1:0,spot:place.spot},place.own&&{own:place.own});
  try{localStorage.setItem('kite.settings',JSON.stringify(S))}catch{}location.href='./'};
addEventListener('resize',size);size();requestAnimationFrame(frame);
// back from the drone view: the same spot
{const p=(new URLSearchParams(location.search).get('pin')||'').split(',').map(Number),ok=p.length===2&&p.every(Number.isFinite);open(ok&&p[1]<-219300?'faru':'funadhoo');if(ok){pin(...p,{spot:'own',own:{X:p[0],Z:p[1]}});fetchPlace()}}
