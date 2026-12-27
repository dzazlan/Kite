// The page: main menu, controls, points and camera. The rules of riding, tricks and crashes are in rider.js. The rider's body and kite, the look of the controls and the camera are Lyzal Air's (world/kitesurfers.js).
import {createWorld,START,BOUNDS} from './world.js';
import {atlas} from './world/ui-map.js';
import {MONTHS,windDay,month,pointOf,shelter,lagoonFor,KNOT} from './wind.js';
import {createRules,kiteFor,pullOf,SIZES} from './rider.js';
import {createSound} from './sound.js';
const LOADING=globalThis.LOADING;   // loading.js
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),view=$('view'),mini=$('mini'),chart=$('chart').firstElementChild;
const WORDS={sky:'Painting the sky',sea:'Filling the lagoons',isles:'Growing the islands',map:'Drawing the satellite map'};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('kite.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('kite.'+k,JSON.stringify(v))}catch{}}};
const eye={...START},keys=new Set();
let mode='menu';   // menu, ride, free (flying around), map (over a ride, which waits)
try{
  const world=await createWorld(view,{on:s=>LOADING.say(WORDS[s])}),sound=createSound(),kites=world.kites,rules=createRules(kites.tools);kites.rules=rules;
  const G={me:null,pow:.6,jump:false,stick:[0,0],pts:0,high:0,best:store.get('best',0),top:store.get('high',0),side:1,up:0,fresh:true,pop:0,toast:0,hud:0,yaw:0,pitch:0,drag:false,day:null,lee:1,leeAt:0,mean:7,gust:0,down:false};
  // ---------- messages
  const pop=(big,small='',secs=1.6)=>{const p=$('pop');p.children[0].textContent=big;p.children[1].textContent=small;p.hidden=false;p.style.animation='none';p.offsetWidth;p.style.animation='';G.pop=secs};
  const toast=(text,secs=1.2)=>{$('toast').textContent=text;$('toast').hidden=false;G.toast=secs};
  // ---------- which screen
  const page=id=>{for(const p of document.querySelectorAll('.page'))p.hidden=p.id!==id;$('menu').scrollTop=0;$('records').hidden=!G.best&&!G.top;$('records').textContent=`Best trick ${G.best} points, highest jump ${G.top.toFixed(1)} m`};
  for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>page(b.dataset.page);
  const go=m=>{mode=m;keys.clear();G.jump=false;G.stick=[0,0];$('menu').hidden=m!=='menu';$('hud').hidden=m!=='ride';$('chart').hidden=m!=='map'&&m!=='freemap';$('back').hidden=m!=='free';$('resume').hidden=!G.me;$('go').textContent=G.me?'New ride':'Ride';$('go').classList.toggle('main',!G.me);if(m==='menu'){page('home');G.fresh=true}document.activeElement?.blur?.();if(m==='ride'){hud();G.fresh=true}};
  // ---------- the wind of the day
  const sizeNow=()=>$('size').value==='auto'?kiteFor(day.knots*.92):+$('size').value;
  const fits=()=>{const s=sizeNow(),p=pullOf(day.ms,s,.6);return p<.55?`A ${s} m² kite is too small for that.`:p>1.7?`A ${s} m² kite is too big for that: it will throw you.`:`Kite: ${s} m².`};
  let day=null;const pick=()=>{const m=+$('month').value,q=month(m);day=windDay(m,document.querySelector('[name=strength]:checked').value);
    $('forecast').textContent=`${day.season}. Wind from the ${pointOf(day.from)}, ${Math.round(day.knots)} knots. Measured near here in ${MONTHS[m]}: mostly from ${[...new Set(q.from.filter(p=>p!=='VRB'))].join(', ')}. ${fits()}`;$('today').textContent=`${MONTHS[m]}, ${pointOf(day.from)} ${Math.round(day.knots)} knots, ${sizeNow()} m² kite`;if(!G.me)world.setWind(day)};
  for(const s of SIZES)$('size').add(new Option(`${s} m²`,s));$('size').value=store.get('size','auto');$('size').onchange=()=>{store.set('size',$('size').value);pick()};
  MONTHS.forEach((n,i)=>$('month').add(new Option(n,i)));$('month').value=new Date().getMonth();$('month').onchange=pick;for(const e of document.querySelectorAll('[name=strength]'))e.onchange=pick;$('easy').checked=store.get('easy',true);
  $('easy').onchange=()=>{store.set('easy',$('easy').checked);if(G.me)G.me.easy=$('easy').checked};pick();
  kites.lee=(X,Z)=>{if(world.ctx.time-G.leeAt>.25||world.ctx.time<G.leeAt){G.leeAt=world.ctx.time;G.lee=shelter(world.at,X,Z,G.day.from)}return G.lee};
  // ---------- on to the board, and off
  const ride=async(keep=false)=>{sound.start();if(keep!==true)LOADING.open('Blowing up the kite');mode='wait';
    try{const at=lagoonFor(day.from);G.day=day;G.me=null;world.setWind(day);Object.assign(eye,{X:at.X,Y:4,Z:at.Z,yaw:day.from+Math.PI,pitch:0});world.look(eye);LOADING.set(.3);await world.arrive();LOADING.set(.7);
      G.me=await kites.ride(at.X,at.Z,{easy:$('easy').checked});G.me.size=sizeNow();Object.assign(G,keep?{}:{pts:0,high:0},{side:1,up:0,yaw:0,pitch:0,lee:1,mean:day.ms,gust:0,down:false});go('ride');LOADING.done();if(keep)return toast('A boat brought you back to the wind',3);toast('Push the stick left or right to ride\nHold JUMP, then let go',4)}
    catch(e){console.warn('Kite',e);LOADING.fail('The kite could not be loaded. Check your connection.')}};
  const off=()=>{if(G.me?.mode==='air')return toast('Land first',.9);kites.leave();G.me=null;pick();go('menu')};
  const trick=t=>rules.trick(G.me,t);
  $('go').onclick=$('go2').onclick=()=>ride();$('resume').onclick=()=>go('ride');$('bMenu').onclick=()=>go('menu');$('bOff').onclick=off;
  $('look').onclick=()=>{eye.Y=Math.max(eye.Y,40);eye.pitch=0;eye.fov=55;go('free')};$('back').onclick=()=>go('menu');
  $('bMap').onclick=()=>{go('map');drawMap(chart)};$('chart').lastElementChild.onclick=()=>go(G.me?'ride':'free');
  const hear=on=>{sound.set(on);store.set('sound',on);$('bSound').setAttribute('aria-pressed',on);$('snd').checked=on};hear(store.get('sound',true));
  $('bSound').onclick=()=>hear(!sound.on);$('snd').onchange=()=>hear($('snd').checked);
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='ride')go('menu')});
  // ---------- thumbs
  {const el=$('stick'),knob=el.firstElementChild;let id=null;const set=e=>{const r=el.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/(R*.62),y=(e.clientY-r.top-R)/(R*.62);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}G.stick=[x,y];knob.style.transform=`translate(${x*R*.62}px,${y*R*.62}px)`};
    el.addEventListener('pointerdown',e=>{if(id!==null)return;id=e.pointerId;el.setPointerCapture(id);e.preventDefault();set(e)});el.addEventListener('pointermove',e=>{if(e.pointerId===id)set(e)});
    for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,e=>{if(e.pointerId!==id)return;id=null;G.stick=[0,0];knob.style.transform=''})}
  {const el=$('pow');let id=null;const set=e=>{const r=el.getBoundingClientRect();G.pow=clamp(1-(e.clientY-r.top-14)/(r.height-28),0,1);hud()};
    el.addEventListener('pointerdown',e=>{if(id!==null)return;id=e.pointerId;el.setPointerCapture(id);e.preventDefault();set(e)});el.addEventListener('pointermove',e=>{if(e.pointerId===id)set(e)});for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,e=>{if(e.pointerId===id)id=null})}
  $('bJump').addEventListener('pointerdown',e=>{e.preventDefault();$('bJump').setPointerCapture(e.pointerId);G.jump=true});for(const n of['pointerup','pointercancel','lostpointercapture'])$('bJump').addEventListener(n,()=>G.jump=false);
  for(const b of document.querySelectorAll('[data-trick]')){b.addEventListener('pointerdown',e=>{e.preventDefault();trick(b.dataset.trick)});b.addEventListener('click',e=>{if(e.detail===0)trick(b.dataset.trick)})}
  document.addEventListener('contextmenu',e=>e.preventDefault());
  // ---------- keys
  const on=(...c)=>c.some(k=>keys.has(k))?1:0,TRICK={Digit1:'front',Digit2:'back',Digit3:'spin',Digit4:'grab',Digit5:'one',Digit6:'loop',Digit7:'board'};
  addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.code==='Escape'){if(!e.repeat)mode==='ride'||mode==='free'?go('menu'):mode==='menu'&&$('home').hidden?page('home'):mode==='map'||(mode==='menu'&&G.me)?go('ride'):0;return}
    if(mode!=='ride'&&mode!=='free')return;if(e.target.closest?.('button')&&e.code==='Space')return;keys.add(e.code);if(/^(Arrow|Space)/.test(e.code))e.preventDefault();if(mode==='ride'&&!e.repeat&&TRICK[e.code])trick(TRICK[e.code])});
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  // ---------- a finger on the picture: looks about, and in the free flight two fingers fly
  const fingers=new Map();
  view.addEventListener('pointerdown',e=>{fingers.set(e.pointerId,[e.clientX,e.clientY]);view.setPointerCapture(e.pointerId)});
  view.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;const dx=e.clientX-f[0],dy=e.clientY-f[1];fingers.set(e.pointerId,[e.clientX,e.clientY]);
    if(mode==='ride'){G.yaw+=dx*.005;G.pitch=clamp(G.pitch+dy*.003,-.3,.6)}
    else if(mode==='free'){if(fingers.size>1){const v=Math.max(eye.Y,12)*.004;fly(-dx*v,dy*v)}else{eye.yaw-=dx*.004;eye.pitch=clamp(eye.pitch+dy*.004,-1.5,1.2)}}});
  for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>fingers.delete(e.pointerId));
  const SAY={late:['Too low for that one',.9],ground:['Jump first',.9],hands:['One hand has to stay on the bar',1.1],spinning:['Finish the flip first',1],weak:['Not enough wind for this kite\nMore kite power, or a bigger kite',2.4],over:['Too much pull! Let the kite out',1.6],pull:['Hold the stick left or right to get the kite up',2.6],relaunch:['The kite is flying again',1.4]};
  const WHY={flip:'You came down before the flip was round',spin:'You came down before the spin was round',board:'The board was not back on your feet',loop:'The kite was still low when you landed',hard:'Too hard. Push the stick the way you ride to dive the kite before landing',beach:'Kites need water. Mind the beach',rider:'You ran into another rider',thing:'You ran into something',thrown:'Too much kite for this wind: it pulled you over'};
  // ---------- one picture's worth of riding
  const step=dt=>{const m=G.me;G.pow=clamp(G.pow+(on('KeyE')-on('KeyQ'))*dt*.7,0,1);
    Object.assign(m.in,{x:clamp(G.stick[0]+on('ArrowRight','KeyD')-on('ArrowLeft','KeyA'),-1,1),y:clamp(G.stick[1]+on('ArrowDown','KeyS')-on('ArrowUp','KeyW'),-1,1),pow:G.pow,jump:G.jump||!!on('Space')});
    for(const e of m.ev.splice(0)){
      if(e.k==='edge')toast('Turning back',.9);else if(e.k==='wind')toast('A kite cannot ride straight into the wind\nZigzag: hold right and back, then left and back',3.4);
      else if(e.k==='slow')toast('Go faster first, then jump');else if(SAY[e.k])toast(...SAY[e.k]);
      else if(e.k==='off'){if(e.early&&e.h>.4)toast('Too soon: wait until the kite is overhead',1.4);else if(e.late)toast('Too late: the edge is gone',1.4)}
      else if(e.k==='kitedown')toast(e.why==='calm'?'Too little wind here: the kite came down':'The kite is in the water',2.6);
      else if(e.k==='rescue'){ride(true);return}
      else if(e.k==='trick')pop(e.name+'!','',1);else if(e.k==='wipe'){pop(e.sink>7?'Slam!':'Splash!',WHY[e.why]||'',2.4);sound.splash(e.sink)}
      else if(e.k==='land'){G.pts+=e.pts;G.high=Math.max(G.high,e.height);if(e.height>G.top){G.top=e.height;store.set('high',e.height)}sound.splash(Math.min(3,e.sink*.4));const best=e.pts>G.best&&e.pts>=40;if(best){G.best=e.pts;store.set('best',e.pts)}
        if(e.tricks.length||e.height>1.5)pop('+'+e.pts+(best?'  New best!':''),[e.rough?'Rough landing, half points':e.perfect&&e.height>2?'Perfect take-off':'',e.tricks.join(' + '),e.height.toFixed(1)+' m high',e.secs.toFixed(1)+' s'].filter(Boolean).join(' · '),2.6)}}
    // gusts and holes: against the mean of the last half minute
    const w=kites.wind[1];G.mean+=(w-G.mean)*Math.min(1,dt/30);G.gust-=dt;if(G.gust<0&&G.toast<=0&&m.speed>3){if(w>G.mean*1.2){G.gust=16;toast('Gust!'+(m.easy?'':' Let the kite out'),1.1)}else if(w<G.mean*.76){G.gust=16;toast(G.lee<.8?'In the shadow of the island':'The wind drops',1.1)}}
    if((G.hud-=dt)<=0){G.hud=.08;hud()}};
  // behind his back with the wind, turned a little to where he goes, so that the kite is in the picture
  const camera=dt=>{const m=G.me,q=k=>G.fresh?1:Math.min(1,dt*k),tall=innerHeight>innerWidth;G.side+=(m.side-G.side)*q(1.5);G.up+=((m.mode==='air'?m.y:0)-G.up)*q(2.5);if(!fingers.size){G.yaw*=1-Math.min(1,dt*.8);G.pitch*=1-Math.min(1,dt*.8)}
    const h=kites.wind[0]+G.side*.6-G.yaw,d=(tall?8.6:7.4)+G.up*.12,s=Math.sin(h),c=-Math.cos(h),k=Math.hypot(eye.X-m.X,eye.Z-m.Z)>60?1:q(9);eye.X+=(m.X-s*d-eye.X)*k;eye.Z+=(m.Z-c*d-eye.Z)*k;eye.Y+=(Math.max(.5,m.y+1.9+G.pitch*5-G.up*.5)-eye.Y)*(k===1?1:q(6));
    const tx=m.X+s*3-eye.X,tz=m.Z+c*3-eye.Z,ty=m.y+(tall?.1:2.9)-G.up*.28-G.pitch*3-eye.Y;eye.yaw=Math.atan2(tx,-tz);eye.pitch=Math.atan2(ty,Math.hypot(tx,tz));eye.fov=tall?80:62;G.fresh=false};
  // behind the main menu: one of the others rides, in the free part of the picture
  const show=dt=>{const m=kites.riders[0];if(!m||m.D===null)return;const q=k=>G.fresh?1:Math.min(1,dt*k),tall=innerHeight>innerWidth,h=kites.wind[0]+.55,d=tall?14:12,s=Math.sin(h),c=-Math.cos(h),k=Math.hypot(eye.X-m.X,eye.Z-m.Z)>60?1:q(3);
    eye.X+=(m.X-s*d-eye.X)*k;eye.Z+=(m.Z-c*d-eye.Z)*k;eye.Y+=(2.2-eye.Y)*k;eye.yaw=Math.atan2(m.X-eye.X,-(m.Z-eye.Z))-(tall?0:.42);eye.pitch=tall?-.3:.16;eye.fov=tall?80:62;G.fresh=false};
  function hud(){const m=G.me;if(!m)return;const[to,spd]=kites.wind,air=m.mode==='air',set=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
    set('kSpd',String(Math.round((m.speed||0)*3.6)));set('kHigh',G.high.toFixed(1)+' m');set('kPts',String(G.pts));set('kBest',String(G.best));set('kFrom',G.lee<.8?'Island shadow':'Wind '+pointOf(to+Math.PI));
    const w=$('kWind');w.firstElementChild.style.transform=`rotate(${(to-eye.yaw)*57.3}deg)`;const kn=Math.round(spd/KNOT)+' kn';if(w.lastElementChild.textContent!==kn)w.lastElementChild.textContent=kn;
    for(const b of document.querySelectorAll('.kt'))b.classList.toggle('ready',air);$('bJump').style.setProperty('--ch',m.mode==='load'?m.ch:m.kd?m.kdp:0);$('bJump').classList.toggle('now',m.mode==='load'&&!!m.ready);{const t=m.kd?'KITE DOWN':m.mode==='load'&&m.ready?'LET GO':'JUMP';if($('bJump').textContent!==t)$('bJump').textContent=t}$('pow').classList.toggle('much',m.E>1.7);$('pow').style.setProperty('--p',G.pow);$('pow').setAttribute('aria-valuenow',Math.round(G.pow*100))}
  // ---------- maps: round and near while riding, the whole atoll on MAP
  const A=await atlas(world.ctx);
  const place=c=>{const w=c.clientWidth,h=c.clientHeight;return c===mini?{w,h,s:w/3400,X0:G.me.X-1700,Z0:G.me.Z-1700}:{w,h,s:w/(BOUNDS.X1-BOUNDS.X0),X0:BOUNDS.X0,Z0:BOUNDS.Z0}};
  const drawMap=c=>{const{w,h,s,X0,Z0}=place(c),k=Math.min(devicePixelRatio||1,2),g=c.getContext('2d'),m=G.me;if(!w)return;if(c.width!==Math.round(w*k)||c.height!==Math.round(h*k)){c.width=Math.round(w*k);c.height=Math.round(h*k)}
    A.draw(g,w,h,X0,Z0,s,k);g.setTransform(k,0,0,k,0,0);g.translate(((m?m.X:eye.X)-X0)*s,((m?m.Z:eye.Z)-Z0)*s);g.rotate(m&&m.speed>1?Math.atan2(m.vx,-m.vz):eye.yaw);g.beginPath();g.moveTo(0,-8);g.lineTo(5,6);g.lineTo(-5,6);g.closePath();g.fillStyle='#ffd23f';g.fill();g.lineWidth=1;g.strokeStyle='#182839';g.stroke()};
  // ---------- flying around
  const fly=(r,f)=>{eye.X=clamp(eye.X+Math.sin(eye.yaw)*f+Math.cos(eye.yaw)*r,BOUNDS.X0,BOUNDS.X1);eye.Z=clamp(eye.Z-Math.cos(eye.yaw)*f+Math.sin(eye.yaw)*r,BOUNDS.Z0,BOUNDS.Z1)};
  const move=dt=>{const v=clamp(eye.Y*1.2,12,900)*(on('ShiftLeft','ShiftRight')?4:1)*dt;fly((on('KeyD','ArrowRight')-on('KeyA','ArrowLeft'))*v,(on('KeyW','ArrowUp')-on('KeyS','ArrowDown'))*v);
    eye.Y=clamp(eye.Y+(on('KeyE')-on('KeyQ'))*v*.7,Math.max(0,world.at(eye.X,eye.Z).y)+1.7,6000)};
  let last=performance.now(),n=0;
  const frame=now=>{const dt=clamp((now-last)/1000,0,.05);last=now;const wait=G.me&&mode!=='ride';
    if(mode==='ride')step(dt);else if(mode==='free')move(dt);else if(mode==='menu'&&!G.me)show(dt);
    if(G.pop>0&&(G.pop-=dt)<=0)$('pop').hidden=true;if(G.toast>0&&(G.toast-=dt)<=0)$('toast').hidden=true;
    if(mode==='ride')camera(dt);world.look(eye);world.render(wait?0:dt);if(mode==='ride'&&!(n++%6))drawMap(mini);
    sound.step(G.me?.speed||0,G.me?.mode==='air',kites.wind[1]||0,mode!=='ride');requestAnimationFrame(frame)};
  globalThis.KITE={world,eye,G,go};
  go('menu');requestAnimationFrame(frame);
  // the first pictures and the riders come behind the loading screen
  LOADING.say('Pumping up the kites');for(let i=0;i<40&&!kites.riders.length;i++){LOADING.set(.9+i*.0025);await new Promise(r=>setTimeout(r,100))}
  LOADING.done();
}catch(e){console.error(e);LOADING.fail('The world could not be started on this device: '+e.message)}
