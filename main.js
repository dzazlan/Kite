// The page: start screen, controls, points and camera. The rules of riding, tricks and crashes are in rider.js, the wind in wind.js, the buoy course in course.js.
// The look and the kite bar are Jazlan's KanduKite UI kit (ui/). The rider's body and kite and the camera behind him began in Lyzal Air.
import {createWorld,START,BOUNDS} from './world.js';
import {createMaps} from './map.js';
import {MONTHS,windDay,month,pointOf,shelter,lagoonFor,LAGOONS,KNOT} from './wind.js';
import {createRules,kiteFor,pullOf,SIZES} from './rider.js';
import {layCourse,createCourse} from './course.js';
import {tip} from './coach.js';
import {createSound} from './sound.js';
import {KiteBarInput} from './ui/bar.js';
import {Grips} from './ui/grips.js';
import {createScreen,turned,within} from './ui/screen.js';
const LOADING=globalThis.LOADING;   // loading.js
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),view=$('view'),mini=$('mini'),chart=$('chart');
const WORDS={files:'Filling the lagoons',isles:'Growing the islands'};
const store={get(k,d){try{return JSON.parse(localStorage.getItem('kite.'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('kite.'+k,JSON.stringify(v))}catch{}}};
const PLACES=[{id:'auto',name:'Best lagoon for the wind'},{id:'east',name:'Funadhoo, east lagoon',at:LAGOONS.E},{id:'south',name:'Funadhoo, south lagoon',at:LAGOONS.N},{id:'faru',name:'Farukolhu, west lagoon',at:LAGOONS.W},{id:'vagaru',name:'Vagaru',at:{X:-36152,Z:-209600}},{id:'sirru',name:'Sirru Fen Fushi',at:{X:-57500,Z:-231300}},{id:'own',name:'Your place on the map'}];
const eye={...START},clock=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
let mode='menu';   // menu, ride, pause (a ride that waits behind a panel), fly (looking around), wait (loading)
try{
  const S={screen:'auto',spot:'auto',own:null,month:new Date().getMonth(),strength:'good',gusts:1,size:'auto',easy:1,tips:1,controls:'bar',travel:130,hud:'few',lose:1,line:22,park:1,dome:1,corner:'left',quality:'balanced',sound:1,...store.get('settings',{})};
  let world=null;const scr=createScreen({changed:()=>world?.size()});scr.set(S.screen);
  world=await createWorld(view,{on:s=>LOADING.say(WORDS[s]),progress:p=>LOADING.set(.6+p*.3)});
  const sound=createSound(),kites=world.kites,rules=createRules(kites.tools),maps=createMaps(world);kites.rules=rules;
  const G={me:null,pts:0,high:0,best:store.get('best',0),top:store.get('high',0),fast:0,time:0,side:1,up:0,fresh:true,pop:0,toast:0,hud:0,yaw:0,pitch:0,cam:store.get('view',0),roll:0,gaze:0,nod:0,day:null,lee:1,leeAt:0,mean:7,gust:0,note:'',noteFor:0,course:null,dirty:false,start:null,edge:false,stick:{x:0,y:0},fly:0};
  const grips=new Grips({rest:.5}),real=()=>S.controls==='bar';
  const bar=new KiteBarInput({initialSheet:.6,onAction:a=>act(a),onChange:s=>drawBar(s)}).attach($('barControl'));bar.setEnabled(false);
  function drawBar(s){if(real())s=grips;const b=$('barControl'),h=b.clientHeight||116,j=$('barJoystick'),p=Math.round(s.sheet*100);j.style.top=h*(.35+.36*s.sheet)+'px';j.style.transform=`translate(calc(-50% + ${(s.aside||0)*46}px),-50%) rotate(${s.steer*30}deg) translateX(${s.steer*13}px)`;$('powerValue').textContent=p+'%';b.setAttribute('aria-valuenow',p)}
  // ---------- messages
  const pop=(big,small='',secs=1.6)=>{const p=$('pop');p.children[0].textContent=big;p.children[1].textContent=small;p.hidden=false;p.style.animation='none';p.offsetWidth;p.style.animation='';G.pop=secs};
  const toast=(text,secs=1.2)=>{$('toast').textContent=text;$('toast').classList.add('visible');G.toast=secs},note=(text,level='',secs=1.6)=>{G.note=text;G.level=level;G.noteFor=secs};
  // ---------- which screen
  const go=m=>{mode=m;G.edge=false;bar.jump=false;$('hud').className=m==='pause'?'ride':m;$('backBtn').hidden=m!=='fly';bar.setEnabled(m==='ride');if(m==='menu'){G.fresh=true;$('records').hidden=!G.best&&!G.top;$('records').textContent=`Best trick ${G.best} points, highest jump ${G.top.toFixed(1)} m`}if(m==='ride'){G.fresh=G.fresh||false;hud()}document.activeElement?.blur?.()};
  const panel=id=>{const open=!!id;if(open&&mode==='ride')go('pause');for(const p of document.querySelectorAll('.panel'))p.hidden=p.id!==id;$('panelShade').hidden=!open;if(id==='pausePanel')session();if(id==='settingsPanel')paceNote();if(id==='mapPanel')maps.atoll(chart,where());if(open)document.querySelector('.panel:not([hidden]) .close').focus({preventScroll:true})};
  const close=()=>{panel(null);if(mode==='pause'){if(G.dirty)ride({course:!!G.course,keep:true});else go('ride')}G.dirty=false};
  const session=()=>{const rows=[['Time',clock(G.time)],['Points',G.pts],['Highest jump',G.high.toFixed(1)+' m'],['Top speed',Math.round(G.fast*3.6)+' km/h'],['Best trick ever',G.best+' points'],['Highest jump ever',G.top.toFixed(1)+' m']];const c=store.get('course',0);if(c)rows.push(['Best buoy course',clock(c)]);$('session').innerHTML=rows.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=close;for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>panel(b.dataset.panel+'Panel');
  $('panelShade').addEventListener('pointerdown',e=>{if(e.target===$('panelShade'))close()});
  $('settingsBtn').onclick=()=>panel('settingsPanel');$('pauseBtn').onclick=()=>panel('pausePanel');$('guideBtn').onclick=()=>panel('guidePanel');$('mapWrap').onclick=$('place').onclick=$('mapPick').onclick=()=>panel('mapPanel');
  // ---------- the wind of the day
  let day=null;const sizeNow=()=>S.size==='auto'?kiteFor(day.knots*.92):+S.size,fits=()=>{const s=sizeNow(),p=pullOf(day.ms,s,.6);return p<.55?`A ${s} m² kite is too small for that.`:p>1.7?`A ${s} m² kite is too big for that: it will throw you.`:`Kite: ${s} m².`};
  const tell=()=>{const q=month(S.month);$('forecast').textContent=`${day.season}. Wind from the ${pointOf(day.from)}, ${Math.round(day.knots)} knots. Measured near here in ${MONTHS[S.month]}: mostly from ${[...new Set(q.from.filter(p=>p!=='VRB'))].join(', ')}. ${fits()}`;$('today').textContent=`${MONTHS[S.month]}, ${pointOf(day.from)} ${Math.round(day.knots)} knots`;
    const p=PLACES.find(p=>p.id===S.spot);$('spotLabel').textContent=p.id==='auto'?placeFor(day).name:p.name};
  const placeFor=d=>{const p=PLACES.find(p=>p.id===S.spot);if(p.id==='own'&&S.own)return{...p,at:S.own};if(p.at)return p;const l=lagoonFor(d.from);return PLACES.find(q=>q.at===l)};
  const pick=()=>{day=windDay(+S.month,S.strength);if(!+S.gusts)day.gust=.03;tell();if(G.me)G.dirty=true;else world.setWind(day)};
  // ---------- settings
  const paceNote=()=>{const v=world.speed();$('paceNote').textContent=`Just now ${Math.round(v.rate)} pictures a second, ${v.dots.join(' × ')} dots.${v.half?' Held at an even 30.':''}`};
  const NOTE={upright:'The game stands upright, also when you turn the device.',lying:'The game lies down, also when you turn the device.',follow:'The game turns with the device.'};
  const used={screen(v){scr.set(v);$('screenNote').textContent=v==='auto'?{phone:'This is a phone: vertical.',tablet:'This is a tablet: horizontal.',computer:'This is a computer: it follows the window.'}[scr.kind]:NOTE[v];if(G.me)G.fresh=true},spot(){tell();if(G.me)G.dirty=true},month:pick,strength:pick,gusts:pick,size(){tell();if(G.me)G.me.size=sizeNow()},easy(v){grips.rest=+v?.5:.12;if(G.me)G.me.easy=!!+v},controls(v){$('stage').classList.toggle('real',v==='bar');grips.cancel()},travel(v){grips.travel=+v},hud(v){$('stage').dataset.hud=v},corner(v){$('stage').dataset.corner=v},park(v){if(G.me)G.me.park=!!+v},dome(){},line(v){if(G.me)G.me.line=+v},lose(v){if(G.me)G.me.lose=!!+v},quality(v){world.sharpness({low:.5,balanced:1,high:1.7}[v]);paceNote()},sound(v){sound.set(!!+v)}};
  const show=k=>{for(const b of document.querySelectorAll(`[data-set=${k}] button`)){const on=b.dataset.value===String(S[k]);b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}if($(k)?.tagName==='SELECT')$(k).value=S[k]};
  const set=(k,v)=>{S[k]=v;store.set('settings',S);show(k);used[k]?.(v)};
  for(const p of PLACES)$('spot').add(new Option(p.name,p.id));MONTHS.forEach((n,i)=>$('month').add(new Option(n,i)));for(const s of SIZES)$('size').add(new Option(`${s} m²`,s));
  for(const k of['spot','month','size'])$(k).onchange=()=>{if(k==='spot'&&$(k).value==='own'&&!S.own){show(k);return panel('mapPanel')}set(k,k==='month'?+$(k).value:$(k).value)};
  for(const d of document.querySelectorAll('[data-set]'))for(const b of d.children)b.onclick=()=>set(d.dataset.set,b.dataset.value);
  if(!PLACES.some(p=>p.id===S.spot)||S.spot==='own'&&!S.own)S.spot='auto';for(const k in S)show(k);pick();used.screen(S.screen);used.quality(S.quality);$('stage').classList.toggle('drone',G.cam===4);for(const k of['easy','controls','travel','hud','corner'])used[k](S[k]);used.sound(S.sound);
  kites.lee=(X,Z)=>{if(world.time-G.leeAt>.25||world.time<G.leeAt){G.leeAt=world.time;G.lee=shelter(world.at,X,Z,G.day.from)}return G.lee};
  // ---------- on to the board, and off
  const ride=async({course=false,keep=false,said=''}={})=>{sound.start();panel(null);G.dirty=false;LOADING.open('Blowing up the kite');mode='wait';bar.setEnabled(false);kites.leave();G.me=null;
    try{G.day=day;world.setWind(day);const p=placeFor(day);let at=p.at,own=null;Object.assign(eye,{X:at.X,Y:4,Z:at.Z,yaw:day.from+Math.PI,pitch:0});world.look(eye);await world.arrive(p=>LOADING.set(p*.8));
      if(!Object.values(LAGOONS).includes(at)){at=world.water(at.X,at.Z);if(!at){LOADING.done();S.spot='auto';show('spot');tell();go('menu');panel('mapPanel');return toast('No lagoon to ride in there. Tap another place',3)}own={X:at.X,Z:at.Z,h:day.from+Math.PI/2};world.look(Object.assign(eye,at));await world.arrive()}
      G.me=await kites.ride(at.X,at.Z,{easy:!!+S.easy,...own&&{spot:own}});G.me.size=sizeNow();G.me.lose=!!+S.lose;G.me.line=+S.line;G.me.park=!!+S.park;const buoys=course?layCourse(G.me.X,G.me.Z,day.from,world.rideable):null;G.course=buoys&&createCourse(buoys);world.buoys.set(buoys);
      Object.assign(G,keep?{}:{pts:0,high:0,fast:0,time:0},{side:1,up:0,yaw:0,pitch:0,lee:1,mean:day.ms,gust:0,note:'',noteFor:0,fresh:true});bar.reset({sheet:.6});grips.cancel();Object.assign(grips,{sheet:.5,held:false});G.hint=0;release(false);go('ride');LOADING.done();
      toast(said||(course&&!buoys?'This lagoon is too small for buoys. Free ride instead':course?'Pass the red buoy, then the next':real()?'Hold the bar: two thumbs, lower half\nPull the right one down to fly right':'Drag the bar to one side: the kite flies there\nLet go: it stays there and pulls you along'),4)}
    catch(e){console.warn('Kite',e);LOADING.fail('The kite could not be loaded. Check your connection.')}};
  const home=()=>{panel(null);kites.leave();G.me=null;G.course=null;world.buoys.set(null);world.setWind(day);go('menu')};
  $('startBtn').onclick=$('freeBtn').onclick=()=>ride();$('courseBtn').onclick=$('course2Btn').onclick=()=>ride({course:true});$('homeBtn').onclick=$('backBtn').onclick=home;
  $('flyBtn').onclick=()=>{G.tour=0;eye.roll=eye.near=0;go('fly');toast('The drone flies round Funadhoo\nTouch the picture to fly it yourself',4)};
  chart.onclick=e=>{S.own=maps.place(chart,e);set('spot','own');ride({course:!!G.course})};$('bestBtn').onclick=()=>{set('spot','auto');ride({course:!!G.course})};
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='ride')panel('pausePanel')});
  // ---------- buttons. What the bar asks for by key comes here too
  const release=on=>{rules.release(G.me,on);const b=$('releaseBtn');b.classList.toggle('active',on);b.lastElementChild.textContent=on?'CONNECT':'RELEASE'};
  const CAMS=['Rider\'s view','Camera: side','Camera: behind','Camera: above','Drone'];
  function act(a){if(a==='pause'){$('panelShade').hidden?mode==='ride'?panel('pausePanel'):mode==='fly'&&home():close();return}
    if(mode!=='ride')return;if(a==='camera'){G.cam=(G.cam+1)%5;G.fresh=true;store.set('view',G.cam);G.fly=0;drone();toast(CAMS[G.cam])}else if(a==='release'){const on=!G.me.released;release(on);toast(on?'Kite released':'Kite connected. Hold the bar to one side',2.4)}}
  $('cameraBtn').onclick=()=>act('camera');{const b=$('releaseBtn');let t=0,done=false;const stop=()=>{clearTimeout(t);b.classList.remove('holding')};
    b.addEventListener('pointerdown',()=>{done=false;if(!real()||G.me?.released)return;b.classList.add('holding');t=setTimeout(()=>{stop();done=true;act('release')},500)});for(const n of['pointerup','pointercancel','pointerleave'])b.addEventListener(n,stop);
    b.onclick=e=>{if(done)done=false;else if(real()&&!G.me?.released&&e.detail)toast('Hold RELEASE to drop the kite');else act('release')}}$('resetBtn').onclick=()=>ride({course:!!G.course,keep:true,said:'Back at the start'});
  const hold=(el,down,up)=>{el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);down()});for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,up)};
  hold($('jumpBtn'),()=>bar.jump=mode==='ride',()=>bar.jump=false);hold($('edgeBtn'),()=>G.edge=true,()=>G.edge=false);
  const trick=t=>rules.trick(G.me,t);for(const b of document.querySelectorAll('[data-trick]')){b.addEventListener('pointerdown',e=>{e.preventDefault();trick(b.dataset.trick)});b.addEventListener('click',e=>{if(e.detail===0)trick(b.dataset.trick)})}
  document.addEventListener('contextmenu',e=>e.preventDefault());
  const TRICK={Digit1:'front',Digit2:'back',Digit3:'spin',Digit4:'grab',Digit5:'one',Digit6:'loop',Digit7:'board'},keys=new Set(),on=(...c)=>c.some(k=>keys.has(k))?1:0;
  addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(mode==='ride'&&!e.repeat&&TRICK[e.code])trick(TRICK[e.code]);if(mode==='fly'){keys.add(e.code);if(/^(Arrow|Space)/.test(e.code))e.preventDefault()}});
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  // ---------- a finger on the picture: looks about, and in the free flight two fingers fly
  const fingers=new Map();
  // with the real bar: the lower part of the picture is for the hands on the bar, the upper part for the board's edge and for looking about, and in the air for tricks
  const spot=e=>{const p=within(view,e);return[p.x*view.clientWidth,p.y*view.clientHeight,p.y]},sky=new Map(),holds=()=>mode==='ride'&&real();
  view.addEventListener('pointerdown',e=>{if(!holds()||e.pointerType==='mouse'&&e.button)return;const[x,y,f]=spot(e);if(f>(scr.upright?.42:.36)){if(!G.me.released)grips.down(e.pointerId,x,y,view.clientWidth)}else sky.set(e.pointerId,{x,y,px:x,t:performance.now(),air:G.me.mode==='air'})});
  view.addEventListener('pointermove',e=>{if(!holds())return;const[x,y]=spot(e);grips.move(e.pointerId,x,y);const s=sky.get(e.pointerId);if(!s||s.done)return;const dx=x-s.x,dy=y-s.y;if(!s.air||G.cam===4){G.yaw+=(x-s.px)*.005;G.pitch=clamp(G.pitch+(y-(s.py??y))*.003,-.3,.6);s.px=x;s.py=y;return}
    if(Math.hypot(dx,dy)>38){s.done=true;trick(Math.abs(dx)>Math.abs(dy)?'spin':dy<0?'back':'front')}});
  view.addEventListener('pointerup',e=>{grips.up(e.pointerId);const s=sky.get(e.pointerId);sky.delete(e.pointerId);if(s?.air&&!s.done&&holds()&&performance.now()-s.t<350)trick('grab')});
  // the board's stick: down leans back over the heels, up stands on a flat board, sideways turns the board. It counts from where the thumb came down, so one need not look. The other hand has the bar in
  // the middle meanwhile. In the air a push to one side is a trick, once for every push
  {const p=$('stick'),FULL=34,soft=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.1)/.9;let at=null;
    const show=()=>{p.style.setProperty('--x',G.stick.x);p.style.setProperty('--y',G.stick.y)},off=()=>{at=null;G.stick.x=G.stick.y=0;p.classList.remove('on');show()};
    const to=e=>{let[x,y]=turned(e.clientX-at.x,e.clientY-at.y);x/=FULL;y/=FULL;const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}
      if(G.me?.mode==='air'){const k=Math.max(Math.abs(x),Math.abs(y));if(k<.45)at.free=true;else if(k>.85&&at.free){at.free=false;trick(Math.abs(x)>Math.abs(y)?'spin':y<0?'front':'back')}}else at.free=false;
      G.stick.x=soft(x);G.stick.y=soft(y);show()};
    p.addEventListener('pointerdown',e=>{if(!holds()||at)return;e.preventDefault();p.setPointerCapture(e.pointerId);at={id:e.pointerId,x:e.clientX,y:e.clientY,free:true};p.classList.add('on');grips.middle()});
    p.addEventListener('pointermove',e=>{if(at?.id===e.pointerId)to(e)});for(const n of['pointerup','pointercancel','lostpointercapture'])p.addEventListener(n,e=>{if(at?.id===e.pointerId)off()})}
  const taken=()=>{grips.cancel();sky.clear()};view.addEventListener('pointercancel',taken);addEventListener('blur',taken);screen.orientation?.addEventListener?.('change',taken);
  view.addEventListener('pointerdown',e=>{fingers.set(e.pointerId,[e.clientX,e.clientY,e.clientX,e.clientY]);view.setPointerCapture(e.pointerId);if(mode==='ride'&&kites.inside&&!real())bar.grab(e.pointerId)});
  view.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;const[dx,dy]=turned(e.clientX-f[0],e.clientY-f[1]);fingers.set(e.pointerId,[e.clientX,e.clientY,f[2],f[3]]);
    if(holds())return;
    if(mode==='ride'&&kites.inside)return bar.pull(e.pointerId,...turned(e.clientX-f[2],e.clientY-f[3]));   // the bar is in his hands
    if(mode==='ride'){G.yaw+=dx*.005;G.pitch=clamp(G.pitch+dy*.003,-.3,.6)}
    else if(mode==='fly'){if(fingers.size>1){const v=Math.max(eye.Y,12)*.004;fly(-dx*v,dy*v)}else{eye.yaw-=dx*.004;eye.pitch=clamp(eye.pitch+dy*.004,-1.5,1.2)}}});
  for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>{fingers.delete(e.pointerId);bar.letGo(e.pointerId)});
  const SAY={stall:['Too much bar for this wind: the kite stalls\nLet it out a little',2.4],late:['Too low for that one',.9],ground:['Jump first',.9],hands:['One hand has to stay on the bar',1.1],spinning:['Finish the flip first',1],weak:['Not enough wind for this kite\nPull the bar in, or take a bigger kite',2.4],over:['Too much pull! Push the bar up',1.6],pull:['Hold the bar left or right to get the kite up',2.6],relaunch:['The kite is flying again',1.4],slow:['Go faster first, then jump',1.2],wind:['A kite cannot ride straight into the wind\nRide across it to one side, then to the other',3.4]};
  const WHY={flip:'You came down before the flip was round',spin:'You came down before the spin was round',board:'The board was not back on your feet',loop:'The kite was still low when you landed',hard:'Too hard. Press DIVE when it is green',beach:'Kites need water. Mind the beach',rider:'You ran into another rider',thing:'You ran into something',thrown:'Too much kite for this wind: it pulled you over'};
  // ---------- what a new player hears, once and only when it fits. Kept in the browser
  const seen=store.get('seen',{}),once=(k,text,secs)=>{if(seen[k]||G.toast>0||!+S.tips)return;seen[k]=1;store.set('seen',seen);toast(text,secs);G.hint=G.time+7};
  const teach=m=>{if(G.time<G.hint||G.cam===4)return;if(m.mode==='ride'&&m.speed>6&&G.time>9)once('stay','Let go: the kite stays there and keeps pulling\nBoth thumbs down: more power',4);if(m.mode==='ride'&&m.speed>6.5&&G.time>14)once('stick','The small stick is your board. Down: lean back for power\nSideways: turn it. Up: flat board, downwind',5);if(m.mode==='ride'&&m.speed>7&&G.time>24&&!G.high)once('jump','To jump: fly the kite up fast,\nthen pull both thumbs down when it is overhead',5);if(m.mode==='air'&&m.y>1.5)once('trick','Swipe up here for a back flip',2.4)};
  // ---------- one picture's worth of riding
  const step=dt=>{const m=G.me;bar.dig=G.edge?m.side:0;const b=bar.step(dt);G.time+=dt;G.fast=Math.max(G.fast,m.speed||0);
    // the bar steers him along the wind's side; the board's edge, turned to where the wind comes from, takes him up
    let x=b.steer,y=b.edge*m.side,pow=b.sheet;
    if(real()){const has=(...c)=>c.some(q=>bar.keys.has(q))?1:0,more=has('s','arrowdown')-has('w','arrowup');if(m.released)grips.cancel();grips.step(dt);if(more){grips.sheet=clamp(grips.sheet+more*dt*1.3,0,1);grips.held=true}
      if(Math.abs(x)<.03)x=grips.steer;pow=m.released?0:grips.sheet;
      // help keeps the edge in, so that he does not lose ground; in the water it leans towards the board
      const push=G.stick,lean=bar.keys.has('shift')?1:bar.keys.has('f')?-1:push.y;m.in.lean=lean;if(Math.abs(y)<.05)y=push.x*m.side||(lean?0:m.easy?m.lost?clamp(-((m.lost.X-m.X)*Math.sin(kites.wind[0])-(m.lost.Z-m.Z)*Math.cos(kites.wind[0]))/6,-.6,1):m.speed>4&&grips.steer*m.side<.3?.15:0:0);drawBar();teach(m)}
    Object.assign(m.in,{x,y,pow,jump:b.jump,real:real(),off:real()?grips.off:null,aside:real()?grips.aside+grips.steer*.4:b.steer*.4});
    for(const e of m.ev.splice(0)){
      if(e.k==='edge')note('Turning back');else if(SAY[e.k])toast(...SAY[e.k]);
      else if(e.k==='off'){if(!seen.jump){seen.jump=1;store.set('seen',seen)}if(e.perfect)note('Perfect take-off','good',1)}
      else if(e.k==='kitedown'){if(e.why==='calm')toast('Too little wind here: the kite came down',2.6);else if(e.why==='flown')toast('The kite sank into the water\nHold it up with a little pull on the upper end',3)}
      else if(e.k==='lost')toast('Your board floats away. Fly the kite to its side: it drags you there',4);else if(e.k==='board')toast('You have the board. Fly the kite to one side to start',2.6);else if(e.k==='boardback')toast('A boat brought your board back',2.4)
      else if(e.k==='rescue'){ride({course:!!G.course,keep:true,said:'A boat brought you back to the wind'});return}
      else if(e.k==='trick')pop(e.name+'!','',1);else if(e.k==='wipe'){pop(e.sink>7?'Slam!':'Splash!',(e.why==='hard'&&real()?'Too hard. Fly the kite forward just before you land':WHY[e.why])||'',2.4);sound.splash(e.sink)}
      else if(e.k==='land'){G.pts+=e.pts;G.high=Math.max(G.high,e.height);if(e.height>G.top){G.top=e.height;store.set('high',e.height)}sound.splash(Math.min(3,e.sink*.4));const best=e.pts>G.best&&e.pts>=40;if(best){G.best=e.pts;store.set('best',e.pts)}
        if(e.tricks.length||e.height>1.5)pop('+'+e.pts+(best?'  New best!':''),[e.rough?'Rough landing, half points':e.soft?'Soft landing':'',e.tricks.join(' + '),e.height.toFixed(1)+' m high',e.secs.toFixed(1)+' s'].filter(Boolean).join(' · '),2.6);const t=+S.tips&&tip(e,real());if(t)toast(t,3)}}
    const C=G.course,hit=C?.step(dt,m);if(hit){sound.splash(1);if(hit==='buoy')pop(`Buoy ${C.next} of ${C.buoys.length}`,'',1);else{const was=store.get('course',0),best=!was||C.time<was;if(best)store.set('course',C.time);pop('Finished in '+clock(C.time),best?'Your best time':'Your best is '+clock(was),4)}}
    // gusts and holes: against the mean of the last half minute
    const w=kites.wind[1];G.mean+=(w-G.mean)*Math.min(1,dt/30);G.gust-=dt;if(G.gust<0&&m.speed>3){if(w>G.mean*1.2){G.gust=16;note('Gust!'+(m.easy?'':' Push the bar up'),'warning',2)}else if(w<G.mean*.76&&G.lee>=.8){G.gust=16;note('The wind drops','',2)}}
    G.noteFor-=dt;if((G.hud-=dt)<=0){G.hud=.08;hud()}};
  // behind his back with the wind, turned a little to where he goes, so that the kite is in the picture
  const eyes=()=>{const was=kites.inside;kites.inside=G.cam===0&&!!G.me?.eye&&mode!=='menu'&&mode!=='fly';if(was!==kites.inside)$('stage').classList.toggle('eyes',kites.inside)};
  const camera=dt=>{const m=G.me;if(!m)return;if(kites.inside)return inside(m,dt);eye.roll=eye.near=0;if(G.cam===4)return above(m,dt);
    const q=k=>G.fresh?1:Math.min(1,dt*k),tall=scr.upright,C=[0,1,0,2][G.cam];G.side+=(m.side-G.side)*q(1.5);G.look=G.side*(1-(G.low=(G.low||0)+((m.kd?.8:0)-(G.low||0))*q(1.2)));G.up+=((m.mode==='air'?m.y:0)-G.up)*q(2.5);if(!fingers.size){G.yaw*=1-Math.min(1,dt*.8);G.pitch*=1-Math.min(1,dt*.8)}
    const h=kites.wind[0]+G.look*(C===1?1.35:.6)-G.yaw,d=((tall?8.6:7.4)+G.up*.12)*(C===2?2.1:C===1?1.15:1),s=Math.sin(h),c=-Math.cos(h),k=Math.hypot(eye.X-m.X,eye.Z-m.Z)>60?1:q(9);eye.X+=(m.X-s*d-eye.X)*k;eye.Z+=(m.Z-c*d-eye.Z)*k;
    eye.Y+=(Math.max(world.height(eye.X,eye.Z)+.5,m.y+(C===2?11:C===1?1.3:1.9)+G.pitch*5-G.up*.5)-eye.Y)*(k===1?1:q(6));
    const tx=m.X+s*3-eye.X,tz=m.Z+c*3-eye.Z,ty=m.y+(C===2?1:tall?2.3:2.4)-G.up*.28-G.pitch*3-eye.Y;eye.yaw=Math.atan2(tx,-tz);eye.pitch=Math.atan2(ty,Math.hypot(tx,tz));eye.fov=tall?80:62;G.fresh=false};
  // THE DRONE. It circles him slowly, comes close, climbs until it looks straight down on the lagoon, and draws back until the islands are in the picture. One round takes a minute. A finger turns it
  const drone=()=>$('stage').classList.toggle('drone',G.cam===4);
  const SHOTS=[[15,4.5],[24,11],[40,30],[20,66],[62,34],[95,24],[44,8],[22,2.6]],ease=t=>t*t*(3-2*t);   // metres away, metres up
  const shot=t=>{const n=SHOTS.length,k=(t/8)%n,i=k|0,f=ease(k-i),a=SHOTS[i],b=SHOTS[(i+1)%n];return a.map((v,j)=>v+(b[j]-v)*f)};
  const above=(m,dt)=>{const q=k=>G.fresh?1:1-Math.exp(-dt*k),tall=scr.upright;G.fly+=dt;if(!fingers.size)G.pitch*=1-Math.min(1,dt*.3);const[d,h]=shot(G.fly);
    if(G.fresh){G.at=[m.X,m.Z];G.up=m.y}G.at[0]+=(m.X+(m.vx||0)*.35-G.at[0])*q(3);G.at[1]+=(m.Z+(m.vz||0)*.35-G.at[1])*q(3);G.up+=(m.y-G.up)*q(2);
    const a=kites.wind[0]+Math.PI*.12+G.fly*.105-G.yaw,k=tall?1.15:1;eye.X=G.at[0]-Math.sin(a)*d*k;eye.Z=G.at[1]+Math.cos(a)*d*k;eye.Y=Math.max(world.height(eye.X,eye.Z)+1.2,world.at(eye.X,eye.Z).y+9,h*k+G.pitch*40);
    // between him and his kite, so that both are in the picture; from high up only at him
    const D=m.D||[0,1,0],near=clamp(1.3-h/45,0,1),L=(m.line||22)*.42*near,tx=G.at[0]+D[0]*L-eye.X,ty=G.up+1+D[1]*L-eye.Y,tz=G.at[1]+D[2]*L-eye.Z;eye.yaw=Math.atan2(tx,-tz);eye.pitch=Math.atan2(ty,Math.hypot(tx,tz));eye.fov=tall?72:52;G.fresh=false};
  // through his own eyes: towards the kite and where he goes, the bar in his hands below. In flips and spins the picture goes round with him, unless the device asks for less motion
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const inside=(m,dt)=>{const high=clamp((Math.asin(clamp(m.D[1],-1,1))-.75)/.55,0,1), q=k=>G.fresh?1:Math.min(1,dt*k),tall=scr.upright,air=m.mode==='air',ahead=m.side*.80*Math.min(1,(m.speed||0)/5)*(m.kd?0:1),kite=(m.kd||m.mode==='wipe'?m.side*.5:Math.atan2(m.D[0]*Math.cos(kites.wind[0])+m.D[2]*Math.sin(kites.wind[0]),.31)),aim=kites.wind[0]+ahead+(kite-ahead)*(m.kd?1:air?.92:.6),t=Math.atan2(Math.sin(aim-G.gaze),Math.cos(aim-G.gaze));
    if(!fingers.size){G.yaw*=1-Math.min(1,dt*.8);G.pitch*=1-Math.min(1,dt*.8)}G.gaze+=t*q(air?5:2.4);const back=air?0:Math.max(0,m.lb||0)*Math.min(1,(m.speed||0)/6);G.nod+=((tall?.10:.02)-(m.swim||0)*.22+high*(air?.12:.26)-back*.16-G.nod)*q(4);G.roll+=((air?0:m.side*Math.min(1,(m.speed||0)/9)*.10+m.side*back*.10+clamp((m.od||0)*.10,-.14,.14))-G.roll)*q(4);
    eye.X=m.eye[0]-Math.sin(G.gaze)*.10;eye.Y=Math.max(m.eye[1],world.height(eye.X,eye.Z)+.25);eye.Z=m.eye[2]+Math.cos(G.gaze)*.10;eye.yaw=G.gaze-G.yaw-(calm||!air?0:m.ry);eye.pitch=G.nod-(tall?.02:.06)-(calm||!air?0:m.rx);eye.roll=G.roll;eye.near=.1;eye.fov=tall?90:74;G.fresh=false};
  // behind the start screen: one of the others rides, in the free part of the picture
  const watch=dt=>{eye.roll=eye.near=0;const m=kites.riders[0];if(!m||m.D===null)return;const q=k=>G.fresh?1:Math.min(1,dt*k),tall=scr.upright,h=kites.wind[0]+.55,d=tall?14:12,s=Math.sin(h),c=-Math.cos(h),k=Math.hypot(eye.X-m.X,eye.Z-m.Z)>60?1:q(3);
    eye.X+=(m.X-s*d-eye.X)*k;eye.Z+=(m.Z-c*d-eye.Z)*k;eye.Y+=(world.height(eye.X,eye.Z)+2.2-eye.Y)*k;eye.yaw=Math.atan2(m.X-eye.X,-(m.Z-eye.Z))-(tall?0:.42);eye.pitch=tall?-.22:.16;eye.fov=tall?80:62;G.fresh=false};
  // for the dial (map.js): where the kite stands on its clock, how deep in the wind, and how hard it pulls
  const kiteNow=m=>!m||!+S.dome?null:{ka:m.kd?m.side*1.5:m.ka||0,low:m.kd?0:m.dash||0,down:!!m.kd||m.released,pull:(m.E||0)*(.5+.75*(m.dash||0)+.2*(m.ten||0))/1.15};
  function hud(){const m=G.me;if(!m)return;const[to,spd]=kites.wind,air=m.mode==='air',C=G.course,put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
    put('speed',String(Math.round((m.speed||0)*3.6)));$('speedFill').style.width=clamp((m.speed||0)/14*100,0,100)+'%';put('wind',String(Math.round(spd/KNOT)));$('windArrow').style.transform=`rotate(${(to-eye.yaw)*57.3}deg)`;put('high',G.high.toFixed(1));
    put('modeLabel',C?'BUOYS':'POINTS');put('points',C?`${C.next} / ${C.buoys.length}`:String(G.pts));put('time',clock(C?C.time:G.time));
    const[text,level]=G.noteFor>0?[G.note,G.level]:m.released?['Kite released','danger']:m.kd?['Kite in the water','warning']:m.mode==='wipe'?['Crashed','warning']:air?m.cue?[real()?'Fly it forward now':'Dive now','good']:['In the air','']:m.ten>.8&&!m.sent?['Full power','good']:m.sent&&m.mode==='ride'?m.ready?['Pull both ends now','good']:['Kite climbing','']:m.lost&&m.mode==='sit'?['Get your board','warning']:m.mode==='load'?m.ready?['Let go now','good']:['Kite climbing','']:G.lee<.8?['Island shadow: less wind','warning']:m.mode==='sit'?['Floating: steer the kite','']:m.mode==='off'&&m.stage==='stand'?['Stand up over your heels','']:m.stage==='flat'&&m.speed<8&&m.mode!=='turn'?['Flat board: gain speed','']:C&&!C.done?[`Buoy ${C.next+1}: ${Math.round(Math.hypot(C.buoys[C.next].X-m.X,C.buoys[C.next].Z-m.Z))} m`,'']:b_(m)?['Riding upwind','']:['',''];put_status(text,level);
    {const q=$('boardMark'),l=m.lost;q.hidden=!l;if(l){const W=view.clientWidth,H=view.clientHeight,a=Math.atan2(l.X-eye.X,-(l.Z-eye.Z))-eye.yaw,rel=Math.atan2(Math.sin(a),Math.cos(a)),f=H/2/Math.tan(eye.fov/114.6),d=Math.hypot(l.X-eye.X,l.Z-eye.Z),off=Math.abs(rel)>1.2,x=off?(rel<0?0:W):W/2+Math.tan(rel)*f,y=off?H*.5:H/2+Math.tan(eye.pitch+Math.atan2(eye.Y-l.y,d))*f;
      q.style.left=clamp(x,34,W-34)+'px';q.style.top=clamp(y,H*.24,H*.78)+'px';q.dataset.to=x<34?'left':x>W-34?'right':'';q.lastElementChild.textContent=Math.round(l.gap||0)+' m'}}
    $('stick').style.setProperty('--ten',m.ten||0);$('stick').classList.toggle('full',m.ten>.8);
    $('tricks').hidden=!air||real();const j=$('jumpBtn');j.style.setProperty('--ch',m.mode==='load'?m.ch:m.kd?m.kdp:0);j.classList.toggle('now',m.mode==='load'&&!!m.ready||air&&!!m.cue);j.classList.toggle('wait',m.mode==='load'&&!m.ready||air&&!m.cue);j.classList.toggle('dive',air);const t=air?'DIVE':m.mode==='load'&&m.ready?'LET GO':'JUMP';if(j.lastElementChild.textContent!==t)j.lastElementChild.textContent=t;$('edgeBtn').classList.toggle('on',G.edge);$('barControl').classList.toggle('much',m.E>1.7)}
  const b_=m=>m.in.y>.4,put_status=(t,l)=>{const s=$('status');s.hidden=!t;if(s.lastElementChild.textContent!==t)s.lastElementChild.textContent=t;const c='status riding '+l;if(s.className!==c)s.className=c};
  // ---------- maps
  const where=()=>{const m=G.me;return{X:m?m.X:eye.X,Z:m?m.Z:eye.Z,turn:m&&m.speed>1?Math.atan2(m.vx,-m.vz):eye.yaw}};
  // ---------- flying around
  const fly=(r,f)=>{eye.X=clamp(eye.X+Math.sin(eye.yaw)*f+Math.cos(eye.yaw)*r,BOUNDS.X0,BOUNDS.X1);eye.Z=clamp(eye.Z-Math.cos(eye.yaw)*f+Math.sin(eye.yaw)*r,BOUNDS.Z0,BOUNDS.Z1)};
  // the tour round Funadhoo, until somebody takes over: over the lagoon, along the beach, up to where the reefs show
  const HOME={X:-26820,Z:-217930},tour=dt=>{G.tour+=dt;const t=G.tour,a=.9+t*.05,w=.5-.5*Math.cos(t*.11),d=620+520*w,far=[HOME.X-Math.sin(a)*d*.62,HOME.Z+Math.cos(a)*d*1.35];eye.X=far[0];eye.Z=far[1];eye.Y=Math.max(world.at(eye.X,eye.Z).y+22,26+230*w*w);
    const tx=HOME.X-Math.sin(a)*90-eye.X,tz=HOME.Z+Math.cos(a)*300-eye.Z;eye.yaw=Math.atan2(tx,-tz);eye.pitch=-Math.atan2(eye.Y*.8,Math.hypot(tx,tz));eye.fov=scr.upright?70:52};
  const move=dt=>{if(G.tour!==null&&(fingers.size||keys.size))G.tour=null;if(G.tour!==null)return tour(dt);const v=clamp(eye.Y*1.2,12,900)*(on('ShiftLeft','ShiftRight')?4:1)*dt;fly((on('KeyD','ArrowRight')-on('KeyA','ArrowLeft'))*v,(on('KeyW','ArrowUp')-on('KeyS','ArrowDown'))*v);
    eye.Y=clamp(eye.Y+(on('KeyE')-on('KeyQ'))*v*.7,Math.max(0,world.at(eye.X,eye.Z).y)+1.7,6000)};
  let last=performance.now(),n=0,even=1/60,owed=0;
  const frame=now=>{requestAnimationFrame(frame);if(world.half&&now-last<29)return;const real=(now-last)/1000;last=now;if(real<.5&&mode!=='wait')world.pace(real);
    // pictures come a little early or late; the game goes on in even steps and makes up for it slowly
    let dt;if(real>.12){dt=.05;owed=0}else{even+=(real-even)*.1;owed+=real-even;dt=clamp(even+owed*.15,0,.05);owed=clamp(owed-(dt-even),-.05,.05)}
    if(mode==='ride')step(dt);else if(mode==='fly')move(dt);
    if(G.pop>0&&(G.pop-=dt)<=0)$('pop').hidden=true;if(G.toast>0&&(G.toast-=dt)<=0)$('toast').classList.remove('visible');
    // first everybody moves, then the camera goes to where they are now. The other way round it hangs a step behind, and with uneven steps the bar shakes before his eyes
    const go=mode==='pause'||mode==='wait'?0:dt;eyes();world.step(go);if(mode==='menu')watch(dt);else if(mode==='ride')camera(dt);
    world.buoys.step(world.time,G.course?.next??0);world.look(eye);world.render(go);if(mode==='ride'&&!(n++%(world.half?1:2)))maps.mini(mini,where(),G.course?.buoys,G.course?.next,kites.wind,kiteNow(G.me));
    sound.step(G.me?.speed||0,G.me?.mode==='air',kites.wind[1]||0,mode!=='ride')};
  globalThis.KITE={world,eye,G,go,bar,grips,ride,panel,frame,settings:S};
  go('menu');requestAnimationFrame(frame);
  // the first pictures and the riders come behind the loading screen
  LOADING.say('Pumping up the kites');for(let i=0;i<40&&!kites.riders.length;i++){LOADING.set(.9+i*.0025);await new Promise(r=>setTimeout(r,100))}
  LOADING.done();
}catch(e){console.error(e);LOADING.fail('The world could not be started on this device: '+e.message)}
