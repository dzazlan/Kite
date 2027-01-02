// The page: start screen, controls, points and camera. The rules of riding, tricks and crashes are in rider.js, the wind in wind.js, the buoy course in course.js.
// The look and the kite bar are Jazlan's UI kit (ui/). The rider's body and kite and the camera behind him began in Lyzal Air.
// shown in the main menu, so that it can be seen which version a phone is running. Raise it with every push
const VERSION='4.40';
import {createWorld,START,BOUNDS} from './world.js';
import {createMaps} from './map.js';
import {TIDE,moving,springs,tideWords} from './world/lagoon.js';
import {MONTHS,windDay,month,swellOf,seaOf,normalOf,pointOf,shelter,lagoonFor,conditions,LAGOONS,KNOT} from './wind.js';
import {SPOTS,ISLANDS,islandNear,shoreWind} from './spots.js';
import {boardOf} from './gear.js';
import {createRules,kiteFor,pullOf,SIZES} from './rider.js';
import {layCourse,createCourse} from './course.js';
import {tip} from './coach.js';
import {handBar} from './ui/handbar.js';
import {deck} from './ui/deck.js';
import {Lesson,STEPS,relaunchHint,dragHint} from './lesson.js';
import {createSki} from './ski.js';import {createWakeboard,basin,TOW} from './wakeboard.js';
import {createDrone,eyeOf,MODES as FLIGHT,STICKS} from './drone.js';import {thumbOn} from './ui/thumb.js';
import {findIslands,createFinds} from './islands.js';
import {createSpotView,spotAsk} from './ui/droneview.js';
import {createKiteAudio} from './sound.js';import {createEars} from './audio/ears.js';import {createChooser} from './audio/desk.js';import {createSoundPanel} from './audio/panel.js';import {LINE_LENGTH} from './world/player/lines.js';
import {KiteBarInput} from './ui/bar.js';
import {Grips} from './ui/grips.js';
import {createRescue,lighter} from './rescue.js';import {told} from './world/gauge.js';
import {CAMS,ABOVE,aboveTurn,aboveFar,aboveSlide,aboveEye,calmly,swing,mirror,follow as way,frame as frameOf,aim,Lens} from './camera.js';
import {createReplay,worth,shot as replayShot} from './replay.js';
import {createScreen,turned,within} from './ui/screen.js';
import {createAddHome} from './ui/addhome.js';
import {createMenu,createTabs,createCompass,createSlider,travelOf,senseOf} from './ui/menu.js';
import {film} from './tour.js';
import {createChart} from './ui/chart.js';
import {createSetup} from './ui/setup.js';
import {BoardLock} from './ui/boardlock.js';
import {trickHint} from './ui/trickhint.js';
import {checkUpdate} from './ui/update.js';
import {createOnline,cleanName,dice} from './online.js';import {createScore,rank,lead,ordinal,COUNT} from './board.js';import {createVoice} from './voice.js';
const TEST=/\/test\//.test(location.pathname);   // the copy for trying things out: tools/make-test.mjs
document.getElementById('version').textContent=' · v'+VERSION+(TEST?' test':'');
document.getElementById('updateBtn').onclick=async e=>{const b=e.currentTarget;b.disabled=true;
  await checkUpdate({version:VERSION,page:location.href,loaded:performance.getEntriesByType('resource').map(r=>r.name),fetch:(u,o)=>fetch(u,o),say:s=>{b.textContent=s},reload:()=>location.reload()});b.disabled=false};
const LOADING=globalThis.LOADING;   // loading.js; ROSE, the compass, is in ui/rose.js
const $=id=>document.getElementById(id),clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),view=$('view'),mini=$('mini');
const WORDS={files:THEME.words.wind,isles:'Growing the islands'};
// the test copy reads what the real game has saved, but keeps its own beside it. borrowed: the player's own settings while he rides in a friend's day
let borrowed=null;const store={get(k,d){try{return JSON.parse((TEST?localStorage.getItem('kitetest.'+k):null)??localStorage.getItem('kite.'+k))??d}catch{return d}},set(k,v){if(k==='settings'&&borrowed)v={...v,...borrowed};try{localStorage.setItem((TEST?'kitetest.':'kite.')+k,JSON.stringify(v))}catch{}}};
const eye={...START},clock=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
const dev=new URLSearchParams(location.search).has('dev')?await import('./dev.js'):null;let DEV=null;   // for work on the figure: see dev.js
let mode='menu';   // menu, ride, pause (a ride that waits behind a panel), fly (looking around), wait (loading)
try{
  const S={screen:'auto',spot:'auto',own:null,month:new Date().getMonth(),hour:10.5,strength:'good',gusts:1,from:null,knots:null,swell:null,period:null,swellFrom:null,reef:'steep',tide:'auto',size:'auto',sail:'teal',board:'funadhoo',easy:1,tips:1,controls:'bar',sense:50,hud:'few',lose:1,line:LINE_LENGTH,park:1,dome:1,follow:1,puffs:0,water:'new',see:50,sticks:2,corner:'left',hints:'chip',quality:'balanced',volume:80,look:'back',...store.get('settings',{})};
  // settings kept before there were sliders
  if('sound' in S){if(!+S.sound)S.volume=0;delete S.sound}if('travel' in S){S.sense=senseOf(+S.travel);delete S.travel}
  // the game starts wide and from behind, with a lighter bar. Who played before gets that once too, then keeps their own choice
  // a camera turned by accident used to stay turned for ever. Everyone gets the one that goes back, once; who then wants it to stay can say so in the settings
  if(store.get('above',0)<1){const z=store.get('zoom',null);if(z){z[3]=1;store.set('zoom',z)}store.set('above',1)}   // another picture from above: begin with it as it is meant
  if(store.get('lookback',0)<1){S.look='back';store.set('settings',S);store.set('lookback',1)}
  if(store.get('start',0)<1){if(+S.see===80)S.see=50;const z=store.get('zoom',null);if(z){z[2]=1;store.set('zoom',z)}store.set('view',2);store.set('settings',S);store.set('start',1)}
  let box={getItem(){return null},setItem(){},removeItem(){}};try{box=sessionStorage}catch{}const rescue=createRescue({box}),fewer=lighter(rescue.times);   // after a fall: a smaller picture for this visit
  let world=null;const scr=createScreen({changed:()=>world?.size()});scr.set(S.screen);
  world=await createWorld(view,{shore:S.water!=='classic'&&store.get('shoreFail')!==VERSION,failed(why){console.error('New water: '+why);if(store.get('shoreFail')===VERSION)return;store.set('shoreFail',VERSION);location.reload()},on:s=>LOADING.say(WORDS[s]),progress:p=>LOADING.set(.6+p*.3)});
  view.addEventListener('webglcontextlost',e=>{e.preventDefault();const again=rescue.lost();LOADING.open('Getting the picture back','Your phone took the graphics memory back. The game starts again with a lighter picture.');if(!again)return LOADING.fail('This phone has run out of graphics memory. Close other apps and tabs, then try again.');const go=()=>setTimeout(()=>location.reload(),600);if(document.hidden)document.addEventListener('visibilitychange',()=>{if(!document.hidden)go()},{once:true});else go()});
  const sound=createKiteAudio(),kites=world.kites,rules=createRules(kites.tools),maps=createMaps(world);kites.rules=rules;
  const G={me:null,ski:null,tow:null,quad:null,pts:0,high:0,best:store.get('best',0),top:store.get('high',0),fast:0,time:0,side:1,up:0,fresh:true,pop:0,toast:0,hud:0,cam:store.get('view',2),lens:0,roll:0,gaze:0,nod:0,day:null,lee:1,leeAt:0,k:1,fov:68,head:0,mean:7,gust:0,note:'',noteFor:0,course:null,lesson:null,dirty:false,start:null,edge:false,stick:{x:0,y:0},fly:0,film:0};
  const lenses=(store.get('zoom',null)||[]).concat(Array(12).fill(1)).slice(0,12).map(z=>new Lens(z)),filmLens=new Lens(1),lens=()=>G.quad?filmLens:lenses[G.cam+(G.ski||G.tow?6:0)],craft=()=>G.me||G.ski||G.tow||G.quad;   // zoom and look, for every camera its own
  const chooser=createChooser({phone:scr.kind!=='computer'}),desk=createSoundPanel({box:$('soundDesk'),sound,read:()=>S.mix,write:m=>{S.mix=m;store.set('settings',S)},best:()=>chooser.now});desk.use();
  const grips=new Grips({rest:.5}),real=()=>S.controls==='bar';
  const bar=new KiteBarInput({initialSheet:.6,onAction:a=>act(a),onChange:s=>drawBar(s)}).attach($('barControl'));bar.setEnabled(false);
  const board=deck($('stick')),hand=handBar($('barControl')),
    // where the hands' two ends meet: the middle of the bar on the screen, and in the rider's view, where that one is hidden, the middle of the picture, as the bar in his hands
    middle=()=>{const b=$('barControl'),o=b.offsetParent;return o?b.offsetLeft+o.offsetLeft:$('stage').clientWidth/2};
  function drawBar(s){if(real())s=grips;const b=$('barControl'),p=Math.round(s.sheet*100);if(real()&&p===b.shown)return;b.shown=p;$('powerValue').textContent=p+'%';b.setAttribute('aria-valuenow',p)}
  // ---------- messages
  const pop=(big,small='',secs=1.6)=>{const p=$('pop');p.children[0].textContent=big;p.children[1].textContent=small;p.hidden=false;p.style.animation='none';p.offsetWidth;p.style.animation='';G.pop=secs};
  // the replay's button hangs under the hint, when there is one
  const seat=()=>{const t=$('toast');$('replayBtn').style.top=t.classList.contains('visible')&&!$('replayBtn').hidden?t.offsetTop+t.offsetHeight+5+'px':''};
  const toast=(text,secs=1.2)=>{$('toast').textContent=text;$('toast').classList.add('visible');G.toast=secs;seat()},note=(text,level='',secs=1.6)=>{G.note=text;G.level=level;G.noteFor=secs};
  // the teacher's card: one sentence, and a small bar that shows what the hands do. Lines on it point the way: which end nearer, both nearer, both away; a second picture for the board's stick
  const card=h=>{const c=$('coach');if(!h){if(!c.hidden){c.hidden=true;$('stage').classList.remove('coached')}return}if(c.hidden){c.hidden=false;$('stage').classList.add('coached')}
    const put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t},L=G.lesson,side=h.steer?Math.sign(h.steer):0,stick=h.lean?'lean':h.up?((h.up>0)===(G.me.side>0)?'right':'left'):'';
    put('coachTitle',h.title||'');put('coachText',real()?h.text:h.text.replace(/Pull the (\w+) end( nearer)?( and hold it)?/g,'Drag the bar to the $1$3'));put('coachStep',L&&!L.over?`${L.at+1} of ${STEPS.length}`:'');$('coachSkip').hidden=$('coachStep').hidden=!L||L.over;
    c.dataset.bar=side>0?'right':side<0?'left':h.pow===1?'in':h.pow===0?'out':'still';c.dataset.stick=stick;c.dataset.press=h.release===undefined?'':'yes';$('coachFill').style.width=clamp(h.p||0,0,1)*100+'%';$('releaseBtn').classList.toggle('hint',h.release!==undefined)};
  // ---------- which screen
  let charts=null,under=[];   // under: the panels that come back when the one over them is closed
  const menu=createMenu($('menu'),{shown:p=>{if(charts)p==='setup'?tabs.show(tabs.now||'spots'):charts.spot.close()}}),setup=createSetup($('hud'));
  const tabs=createTabs(document.querySelector('.setup'),{shown:id=>{if(id==='spots')charts?.spot.open(placeFor(day).at);else charts?.spot.close()}});
  let letGo=()=>{};   // the thumb off the board's stick
  const go=m=>{if(m==='ride'&&mode!=='ride')world.resume();mode=m;letGo();if(m==='ride'&&G.quad?.byHand()){G.quad.brake();thumbs.l.middle()}G.edge=false;bar.jump=false;$('hud').className=m==='pause'?'ride':m;$('backBtn').hidden=m!=='fly';if(m!=='fly')G.reef=false;$('reefBar').hidden=!G.reef;bar.setEnabled(m==='ride'&&!G.quad);if(m==='menu'){G.fresh=true;G.film=0;$('records').hidden=!G.best&&!G.top;$('records').textContent=`Best trick ${G.best} points, highest jump ${G.top.toFixed(1)} m`}if(m==='ride'){G.fresh=G.fresh||false;G.quad?hudQuad():hud()}document.activeElement?.blur?.()};
  const panel=(id,keep=[])=>{const open=!!id;under=keep;if(open&&mode==='ride')go('pause');for(const p of document.querySelectorAll('.panel'))p.hidden=p.id!==id;$('panelShade').hidden=!open;if(id==='pausePanel')session();if(id==='settingsPanel')paceNote();if(id==='onlinePanel')onlineView();if(id==='mapPanel')charts.ride.start();else charts?.ride.close();if(open)document.querySelector('.panel:not([hidden]) [data-close]').focus({preventScroll:true})};
  const close=()=>{if(under.length)return panel(under[under.length-1],under.slice(0,-1));panel(null);if(mode==='pause'){if(G.dirty&&G.quad)takeOff(G.quad.kind);else if(G.dirty&&G.tow)wakeboard({keep:true});else if(G.dirty&&G.ski)explore({keep:true});else if(G.dirty)ride({course:!!G.course,lesson:!!G.lesson,keep:true});else go('ride')}G.dirty=false};
  // the replay of a jump: a very small button at the top for a few seconds, and only who taps it sees it
  let hop_=null,offer_=0,tape_=null;const offerOff=()=>{offer_=0;$('replayBtn').hidden=true},landed=e=>{const t=kites.tape;if(!t||G.lesson||G.course||!worth(e))return;const crash=e.k==='wipe';hop_={land:t.now,off:t.now-Math.max(e.secs||0,crash?1.6:0),side:G.me.side,crash};offer_=3.5;$('replayBtn').hidden=false;seat()},
    replay=()=>{const t=kites.tape;if(mode!=='ride'||!offer_||!G.me||!hop_?.land)return;offerOff();tape_=createReplay({...hop_,from:t.from,to:t.to});tape_.side=hop_.side;go('replay');$('replayOver').hidden=false;kites.shown=tape_;$('toast').classList.remove('visible');$('pop').hidden=true},
    replayEnd=()=>{if(mode!=='replay')return;tape_=kites.shown=null;hop_=null;$('replayOver').hidden=true;G.fresh=true;go('ride')},
    replayStep=dt=>{tape_.step(dt);if(tape_.done)replayEnd()},
    replayEye=()=>{const q=kites.seen;if(!tape_||!q)return;const s=replayShot(kites.wind[0],tape_.side,tape_.part,{upright:scr.upright}),e=frameOf({...s,aspect:view.clientWidth/Math.max(1,view.clientHeight),rider:[q.X,q.y+.9,q.Z],kite:q.kite,both:0,low:.04});Object.assign(eye,{X:e.X,Z:e.Z,Y:Math.max(e.Y,world.height(e.X,e.Z)+.5,world.at(e.X,e.Z).y+1.2),yaw:e.yaw,fov:e.fov,roll:0,near:0});eye.pitch=Math.atan2(q.y+.9-eye.Y,Math.hypot(q.X-eye.X,q.Z-eye.Z))};
  $('replayBtn').onclick=replay;$('replayOver').onclick=replayEnd;
  const session=()=>{const rows=G.quad?[['Time',clock(G.time)],['Way',(G.way/1000).toFixed(1)+' km'],['Top speed',Math.round(G.fast*3.6)+' km/h'],['Highest',Math.round(G.high)+' m']]:G.ski?[['Time',clock(G.time)],['Way',(G.way/1000).toFixed(1)+' km'],['Top speed',Math.round(G.fast*3.6)+' km/h'],['Islands found',finds.count+' of '+finds.list.length]]:G.tow?[['Time',clock(G.time)],['Points',G.pts],['Highest jump',G.high.toFixed(1)+' m'],['Top speed',Math.round(G.fast*3.6)+' km/h'],['Best trick ever',store.get('wakebest',0)+' points'],['Highest jump ever',store.get('waketop',0).toFixed(1)+' m']]:[['Time',clock(G.time)],['Points',G.pts],['Highest jump',G.high.toFixed(1)+' m'],['Top speed',Math.round(G.fast*3.6)+' km/h'],['Distance',(G.dist/1000).toFixed(1)+' km'],['Best trick ever',G.best+' points'],['Highest jump ever',G.top.toFixed(1)+' m']];const c=store.get('course',0);if(c&&G.me)rows.push(['Best buoy course',clock(c)]);$('session').innerHTML=rows.map(([a,b])=>`<dt>${a}</dt><dd>${b}</dd>`).join('')};
  for(const b of document.querySelectorAll('[data-close]'))b.onclick=close;for(const b of document.querySelectorAll('[data-panel]'))b.onclick=()=>{const from=b.closest('.panel')?.id;panel(b.dataset.panel+'Panel',from?[...under,from]:[])};
  for(const b of document.querySelectorAll('[data-open-tab]'))b.addEventListener('click',()=>tabs.show(b.dataset.openTab));
  $('panelShade').addEventListener('pointerdown',e=>{if(e.target===$('panelShade'))close()});
  $('pauseBtn').onclick=()=>panel('pausePanel');$('mapWrap').onclick=()=>panel('mapPanel');
  // ---------- the wind of the day
  let day=null;const sizeNow=()=>S.size==='auto'?kiteFor(day.knots*.92):+S.size,fits=()=>{const s=sizeNow(),p=pullOf(day.ms,s,.6);return p<.55?`A ${s} m² kite is too small for that.`:p>1.7?`A ${s} m² kite is too big for that: it will throw you.`:`Kite: ${s} m².`};
  const tell=()=>{const q=month(S.month);world.setMonth(+S.month);$('forecast').textContent=`${day.season}. Wind from the ${pointOf(day.from)}, ${Math.round(day.knots)} knots. Swell outside the reef from the ${pointOf(swellOf(+S.month).from)}, ${day.sea.m.toFixed(1)} m every ${Math.round(day.sea.T)} s. Measured near here in ${MONTHS[S.month]}: mostly from ${[...new Set(q.from.filter(p=>p!=='VRB'))].join(', ')}. ${fits()}`;ROSE.wind(day.from);const c={...conditions(day,+S.month),from:day.from*180/Math.PI},p=placeFor(day);
    for(const s of speeds)s.put(c.knots);for(const s of turns)s.put((Math.round(c.from/5)*5%360+360)%360);for(const s of swells)s.put(+day.sea.m.toFixed(1));for(const s of periods)s.put(Math.round(day.sea.T));for(const s of swellDirs)s.put((Math.round(day.sea.from*36/Math.PI)*5%360+360)%360);for(const e of document.querySelectorAll('[data-normal]'))e.textContent=normalOf(+S.month);setup.show({c,size:sizeNow(),sail:S.sail,auto:S.size==='auto',board:S.board,spot:p.id==='own'?`Near ${islandNear(p.at.X,p.at.Z).name}`:p.name,line:about(p),month:+S.month,forecast:$('forecast').textContent,real:S.from===null&&S.knots===null&&S.swell===null&&S.period===null&&S.swellFrom===null});for(const e of document.querySelectorAll('[data-real-wind]'))e.hidden=S.from===null&&S.knots===null&&S.swell===null&&S.period===null&&S.swellFrom===null;charts?.spot.draw()};
  const about=p=>[p.note,p.depth&&(p.depth<1?'about knee-deep':p.depth<1.7?'about waist-deep':p.depth<2.3?'about head-high':'deeper than you can stand'),shoreWind(p.at,day.from).toLowerCase()+' wind'].filter(Boolean).join(', ')+'.';
  const placeFor=d=>{const p=SPOTS.find(p=>p.id===S.spot);if(p.id==='own'&&S.own)return{...p,at:S.own};if(p.id!=='own'&&p.at)return p;const l=lagoonFor(d.from);return SPOTS.find(q=>q.at===l)};
  const seaNow=()=>seaOf(+S.month,day,{m:S.swell,from:S.swellFrom,T:S.period}),tideNow=()=>TIDE[S.tide]??moving(world.time*Math.PI/180,springs(Date.now()));
  const pick=()=>{day=windDay(+S.month,S.strength);if(!+S.gusts)day.gust=.03;if(S.from!==null)day.from=S.from*Math.PI/180;if(S.knots!==null)Object.assign(day,blow(S.knots));day.sea=seaOf(+S.month,day,{m:S.swell,from:S.swellFrom,T:S.period});show('strength');tell();if(craft())G.dirty=true;else world.setWind(day)};
  const blow=knots=>({knots,ms:knots*KNOT});
  // the compass: only the direction changes, the strength of the day stays. The sea follows when the finger lets go
  const veer=(from,done)=>{S.from=from;day={...day,from:from*Math.PI/180};day.sea=seaNow();if(done){set('from',from);world.setWind(day)}else tell()};
  // ---------- settings
  // what makes it slow here: world/gauge.js. The game stands still meanwhile
  let gauging=false;$('gaugeBtn').onclick=async()=>{if(gauging)return;gauging=true;const n=$('gaugeNote');n.hidden=false;n.textContent='Measuring. Leave the phone alone for a moment';$('gaugeBtn').disabled=true;try{const q=await world.gauge();n.textContent=told(q,world.speed().dots)}catch(e){n.textContent='It could not be measured here';console.error(e)}finally{gauging=false;$('gaugeBtn').disabled=false}};
  const paceNote=()=>{const v=world.speed();$('paceNote').textContent=`Just now ${Math.round(v.rate)} pictures a second, ${v.dots.join(' × ')} dots.${v.half?' Held at an even 30.':''}`};
  const NOTE={upright:'The game stands upright, also when you turn the device.',lying:'The game lies down, also when you turn the device.',follow:'The game turns with the device.'};
  const used={reef(v){world.setReef(v)},tide(v){world.setTide(tideNow());$('tideNote').textContent=v==='auto'?tideWords(Date.now())+'.':'The tide stays where you set it.'},screen(v){scr.set(v);$('screenNote').textContent=v==='auto'?{phone:'This is a phone: vertical.',tablet:'This is a tablet: horizontal.',computer:'This is a computer: it follows the window.'}[scr.kind]:NOTE[v];if(craft())G.fresh=true},spot(){tell();if(craft())G.dirty=true},month(){Object.assign(S,{from:null,knots:null,swell:null,period:null,swellFrom:null});store.set('settings',S);pick()},strength(){S.knots=null;store.set('settings',S);pick()},gusts:pick,from:()=>tell(),knots:()=>tell(),board(v){const b=boardOf(v);kites.paint(b.look);if(G.me&&!G.lesson)G.me.board=b;tell()},size(){tell();if(G.me)G.me.size=sizeNow()},sail(v){kites.sail(v);tell()},easy(v){grips.rest=+v?.5:.12;if(G.me)G.me.easy=!!+v},controls(v){$('stage').classList.toggle('real',v==='bar');grips.cancel()},sense(v){const k=travelOf(+v);grips.travel=k;grips.side=90*k/130;bar.gain=130/k},hud(v){$('stage').dataset.hud=v},corner(v){$('stage').dataset.corner=v},park(v){if(G.me)G.me.park=!!+v},dome(){},see(v){$('stage').style.setProperty('--see',v/100)},puffs(v){world.showGusts(!!+v)},line(v){if(G.me)G.me.line=+v},lose(v){if(G.me)G.me.lose=!!+v},water(v){const n=$('waterNote');if(world.shore)world.waterIs(v!=='classic');n.textContent=v==='classic'?'The calm lagoon water of before.':world.shore?'Waves that break on the reef, cross the lagoon and run up the beach. The tide decides how much gets in.':store.get('shoreFail')===VERSION?'This device cannot show the new waves, so the classic water stays.':'Starts the next time you open the game.'},quality(v){world.sharpness({low:{share:.5,cap:2,floor:.62},balanced:{share:1,cap:2,floor:.62},high:{share:1.7,cap:2.6,floor:.77}}[v],fewer);paceNote()},volume(v){sound.set(v/100)}};
  const show=k=>{for(const b of document.querySelectorAll(`[data-set=${k}] button`)){const on=b.dataset.value===String(S[k])&&!(k==='strength'&&S.knots!==null);b.classList.toggle('active',on);b.setAttribute('aria-pressed',on)}if($(k)?.tagName==='SELECT')$(k).value=S[k]};
  const set=(k,v)=>{S[k]=v;store.set('settings',S);show(k);used[k]?.(v)};
  for(const p of SPOTS)$('spot').add(new Option(p.name,p.id));MONTHS.forEach((n,i)=>$('month').add(new Option(n,i)));for(const s of SIZES)$('size').add(new Option(`${s} m²`,s));
  for(const k of['spot','month','size'])$(k).onchange=()=>{if(k==='spot'&&$(k).value==='own'&&!S.own){show(k);return panel('mapPanel',['settingsPanel'])}set(k,k==='month'?+$(k).value:$(k).value)};
  for(const e of document.querySelectorAll('.compass[role=slider]'))createCompass(e,{from:()=>day.from*180/Math.PI,turned:veer});for(const b of document.querySelectorAll('[data-real-wind]'))b.onclick=()=>{S.knots=null;S.swell=S.period=S.swellFrom=null;set('from',null);pick()};
  const speeds=[...document.querySelectorAll('[data-knots]')].map(e=>createSlider(e,{value:15,text:v=>v+' kts',live:v=>{S.knots=v;day={...day,...blow(v)};day.sea=seaNow();show('strength');tell()},done:v=>{set('knots',v);if(craft())G.dirty=true;else world.setWind(day)}}));
  const clock=v=>`${Math.floor(v)}:${String(Math.round(v%1*60)).padStart(2,'0')}`;
  const hours=[...document.querySelectorAll('[data-hour]')].map(e=>createSlider(e,{value:10.5,text:clock,live:v=>{S.hour=v;world.setSun(v);for(const s of hours)s.put(v)},done:v=>set('hour',v)}));
  const turns=[...document.querySelectorAll('[data-from]')].map(e=>createSlider(e,{value:90,text:v=>'from '+pointOf(v*Math.PI/180),live:v=>veer(v,false),done:v=>{veer(v,true);if(craft())G.dirty=true}}));
  const swells=[...document.querySelectorAll('[data-swell]')].map(e=>createSlider(e,{value:1.1,text:v=>v.toFixed(1)+' m',live:v=>{S.swell=v;day={...day,sea:seaNow()};tell()},done:v=>{set('swell',v);if(craft())G.dirty=true;else world.setWind(day)}}));
  const sea=(sel,key,value,text)=>[...document.querySelectorAll(sel)].map(e=>createSlider(e,{value,text,live:v=>{S[key]=v;day={...day,sea:seaNow()};tell()},done:v=>{set(key,v);world.setWind(day)}}));
  const periods=sea('[data-period]','period',12,v=>v+' s'),swellDirs=sea('[data-swell-from]','swellFrom',100,v=>'from '+pointOf(v*Math.PI/180));
  for(const d of document.querySelectorAll('[data-set]'))for(const b of d.children)if(b.dataset.value)b.onclick=()=>set(d.dataset.set,b.dataset.value);
  createSlider($('volume'),{value:S.volume,text:v=>v?v+'%':'Off',live:v=>used.volume(v),done:v=>{set('volume',v);sound.start();sound.taste('water')}});createSlider($('see'),{value:S.see,text:v=>v+'%',live:v=>used.see(v),done:v=>set('see',v)});createSlider($('sense'),{value:S.sense,done:v=>set('sense',v)});
  if(!SPOTS.some(p=>p.id===S.spot)||S.spot==='own'&&!S.own)S.spot='auto';for(const k in S)show(k);world.setSun(+S.hour);for(const s of hours)s.put(+S.hour);pick();used.tide(S.tide);used.screen(S.screen);used.quality(S.quality);$('stage').classList.toggle('drone',G.cam===4);for(const k of['easy','controls','sense','see','puffs','hud','corner','sail','board','water'])used[k](S[k]);used.volume(S.volume);
  kites.lee=(X,Z)=>{if(world.time-G.leeAt>.25||world.time<G.leeAt){G.leeAt=world.time;G.lee=shelter(world.at,X,Z,G.day.from,world.cover)}return G.lee};
  // ---------- on to the board, and off. The first lesson has its own wind: good and steady
  const today=()=>day,school=()=>{const d={...windDay(+S.month,'good')};d.gust=.03;d.sea=seaOf(+S.month,d);return d};
  const ride=async({course=false,lesson=false,keep=false,said='',spot=null}={})=>{sound.start();panel(null);offerOff();hop_=null;kites.tape?.clear();G.dirty=false;LOADING.open('Blowing up the kite');mode='wait';bar.setEnabled(false);kites.leave();unski();G.me=null;if(live&&!lesson)lend(windNow());
    try{const day=lesson?school():today();G.day=day;world.setWind(day);const p=lesson?{at:lagoonFor(day.from)}:spot?{at:spot}:placeFor(day);let at=p.at,own=null;Object.assign(eye,{X:at.X,Y:4,Z:at.Z,yaw:day.from+Math.PI,pitch:0});world.look(eye);await world.arrive(p=>LOADING.set(p*.8));
      if(!Object.values(LAGOONS).includes(at)){at=world.water(at.X,at.Z);if(!at){LOADING.done();S.spot='auto';show('spot');tell();go('menu');spotsAgain();return toast('No lagoon to ride in there. Tap another place',3)}own={X:at.X,Z:at.Z,h:day.from+Math.PI/2};world.look(Object.assign(eye,at));await world.arrive()}
      G.me=await kites.ride(at.X,at.Z,{easy:lesson||!!+S.easy,...own&&{spot:own}});G.me.size=lesson?kiteFor(day.knots*.92):sizeNow();G.me.lose=lesson||!!+S.lose;G.me.line=+S.line;G.me.park=lesson||!!+S.park;G.me.board=boardOf(lesson?'':S.board);G.lesson=lesson?new Lesson(store.get('lesson',0)):null;G.lesson?.begin(G.me);if(lesson&&G.cam>2){G.cam=2;drone()}const buoys=course?layCourse(G.me.X,G.me.Z,day.from,world.rideable):null;G.course=buoys&&createCourse(buoys);world.buoys.set(buoys);
      Object.assign(G,keep?{}:{pts:0,high:0,fast:0,time:0,dist:0,trail:[],trim:0},{side:1,up:0,lee:1,mean:day.ms,gust:0,note:'',noteFor:0,fresh:true});for(const l of lenses)l.yaw=l.pitch=l.px=l.py=0;bar.reset({sheet:.6});grips.cancel();Object.assign(grips,{sheet:.5,held:false});G.hint=0;release(false);trim(0);go('ride');LOADING.done();
      if(!lesson)toast(said||(course&&!buoys?'This lagoon is too small for buoys. Free ride instead':course?'Pass the red buoy, then the next':real()?'Hold the bar: two thumbs, lower half\nPull the right one down to fly right':'Drag the bar to one side: the kite flies there\nLet go: it stays there and pulls you along'),4)}
    catch(e){console.warn('Kite',e);LOADING.fail('The kite could not be loaded. Check your connection.')}};
  // ---------- the jet ski: the whole atoll to explore (ski.js, islands.js). It takes the place of the kite until one goes home
  const finds=createFinds(findIslands(world.chart()),store.get('islands',[])),KNOWN=[['Funadhoo',-26700,-217500],['Farukolhu',-26700,-219900],['Vagaru',-36152,-209600],['Sirru Fen Fushi',-57500,-231300]].map(([n,X,Z])=>[n,finds.list.reduce((a,q)=>Math.hypot(q.X-X,q.Z-Z)<Math.hypot(a.X-X,a.Z-Z)?q:a)]);
  const nameOf=q=>KNOWN.find(k=>k[1]===q)?.[0]||'',pedal={gas:0,brake:0};
  const unski=()=>{unquad();untow();if(!G.ski)return;G.ski=null;pedal.gas=pedal.brake=0;kites.park();sound.engine(0,false);$('stage').classList.remove('jet')};
  const explore=async({keep=false,spot=null}={})=>{sound.start();panel(null);G.dirty=false;LOADING.open('Starting the jet ski');mode='wait';bar.setEnabled(false);grips.cancel();const was=G.ski;kites.leave();unski();G.me=G.course=G.lesson=null;card(null);world.buoys.set(null);
    try{const day=today();G.day=day;world.setWind(day);const p=placeFor(day);Object.assign(eye,{X:p.at.X,Y:4,Z:p.at.Z,yaw:day.from+Math.PI,pitch:0});world.look(eye);await world.arrive(p=>LOADING.set(p*.8));
      let at=spot||world.water(p.at.X,p.at.Z);if(!at){LOADING.done();S.spot='auto';show('spot');tell();go('menu');spotsAgain();return toast('No water to start in there. Tap another place',3)}world.look(Object.assign(eye,at));await world.arrive();
      G.ski=await kites.drive(createSki({at:world.at,height:(X,Z)=>world.feel(X,Z,'jet'),hit:kites.tools.hit},{X:at.X,Z:at.Z,h:spot?spot.h:day.from+Math.PI,bounds:BOUNDS}));
      Object.assign(G,keep&&was?{}:{fast:0,time:0,way:0},{lee:1,up:0,side:1,note:'',noteFor:0,fresh:true,found:0});for(const l of lenses)l.yaw=l.pitch=l.px=l.py=0;G.stick.x=G.stick.y=0;$('stage').classList.add('jet');finds.step(at.X,at.Z);drone();go('ride');LOADING.done();
      toast('Hold GAS. The stick steers\nThe orange dot on the map: an island to find',4)}
    catch(e){console.warn('Jet ski',e);LOADING.fail('The jet ski could not be loaded. Check your connection.')}};
  // ---------- online (online.js): one open lagoon for everybody. All ride in the wind of the day; one's own settings are kept aside and come back when one leaves
  let live=null,net=null,crowd=[],listed=0;const SHARED=['from','knots','gusts','month','swell','swellFrom','period'],DOES={kite:'Kiting',ski:'On a jet ski',tow:'Wakeboarding',drone:'Flying a drone',menu:'In the menu'};
  const lend=d=>{ours=d;borrowed??=Object.fromEntries(SHARED.map(k=>[k,S[k]]));Object.assign(S,d);for(const k in d)show(k);pick()};
  const giveBack=()=>{if(!borrowed)return;const was=borrowed;borrowed=ours=null;Object.assign(S,was);store.set('settings',S);for(const k of SHARED)show(k);pick()};
  const windNow=()=>{const t=new Date(),m=t.getUTCMonth(),d=windDay(m,'good',dice(Math.floor(t/864e5)));return{month:m,from:Math.round((d.from*180/Math.PI+360)%360),knots:Math.round(d.knots),gusts:1,swell:null,swellFrom:null,period:null}};
  const onlineSay=t=>{$('onlineSay').textContent=t};
  const placeOf=p=>{const q=SPOTS.filter(s=>s.at&&s.id!=='own').map(s=>[Math.hypot(s.at.X-p.X,s.at.Z-p.Z),s.name]).sort((a,b)=>a[0]-b[0])[0];return q[0]<600?q[1]:'near '+islandNear(p.X,p.Z).name},far=m=>m<995?Math.round(m/10)*10+' m':(m/1000).toFixed(1)+' km';
  const hereNow=()=>{const m=craft(),k=!m||mode==='menu'?'menu':G.quad?'drone':G.ski?'ski':G.tow?'tow':'kite',p=m||placeFor(day).at||START;return{k,X:clamp(p.X,BOUNDS.X0,BOUNDS.X1),Z:clamp(p.Z,BOUNDS.Z0,BOUNDS.Z1),h:where().turn||0,s:voice&&voice.state!=='starting'?voice.mode:0,t:TIE,p:score.total,e:+S.easy?1:0}};
  // the ranking of this session (board.js): his best five landings with the kite since he went online, in the wind that all share. A lesson does not count
  const score=createScore();let front,leadAt=0,ours=null;const fair=()=>!!ours&&!G.lesson&&SHARED.every(k=>S[k]===ours[k]),scored=pts=>{if(live&&fair()&&score.add(pts))listed=0};
  const ranking=()=>rank([{id:null,name:live.name,points:score.total,help:!!+S.easy},...live.people(0,0)]);
  const boardView=l=>{const me=l.find(p=>p.id===null),other=l.length>1;$('boardSay').textContent=!fair()&&craft()&&G.me?(G.lesson?'Tricks in a lesson do not count.':'You have changed the wind, so your tricks do not count. Start a new free ride for the wind that all share.'):!me.points?'Land tricks with the kite. Your best '+COUNT+' landings count.':other?'The best '+COUNT+' landings of each rider since going online.':'You are the only one here now. Ask a friend to go online.';
    $('boardList').replaceChildren(...l.filter(p=>p.points).map(p=>{const li=document.createElement('li'),n=document.createElement('i'),b=document.createElement('b'),h=document.createElement('small'),s=document.createElement('strong');n.textContent=p.place;b.textContent=p.name+(p.id===null?' (you)':'');h.textContent=p.help?'assist':'';s.textContent=p.points;if(p.id===null)li.className='me';li.append(n,b,h,s);return li}))};
  // voice (voice.js): off until he turns it on, and off again with every visit
  const TIE=Math.random();let voice=null,talkAt=0,checkAt=0;const WAYS=['Voice is off. Nobody hears you.','People within about 300 m who have voice on hear each other.','You hear and are heard by everybody online who chose Everyone, and by those who are near.'];
  const voiceView=()=>{const m=voice?.mode||0,s=voice?.state,b=$('micNow');b.hidden=!live||!m;b.textContent=s==='starting'?'Mic…':s==='listening'?'Listening':voice?.muted?'Mic off':'Mic on';b.classList.toggle('live',s==='on'&&!voice.muted);b.setAttribute('aria-label',voice?.muted?'Microphone is off. Turn it on':'Microphone is on. Turn it off');
    for(const c of $('voiceWay').children){const on=+c.dataset.voice===m;c.classList.toggle('active',on);c.setAttribute('aria-pressed',on)}
    const who=m&&live?voice.talking.map(id=>crowd.find(p=>p.id===id)?.name).filter(Boolean):[];$('voiceSay').textContent=WAYS[m]+(s==='listening'?' The microphone is not allowed, so you can only listen.':'')+(who.length?' Now: '+who.join(', ')+'.':'')};
  // what arrives and what goes out, while the panel is open: so one sees which side is silent
  const voiceCheck=async()=>{const v=voice,box=$('voiceCheck');if(!v?.mode||v.state==='starting'){box.replaceChildren();$('voiceAgain').hidden=true;return}const l=await v.listen();if(v!==voice||!v.mode)return;$('voiceAgain').hidden=!v.talking.length;
    const line=(name,text,ok)=>{const li=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');b.textContent=name;s.textContent=text;li.className=ok?'ok':'no';li.append(b,s);return li};
    box.replaceChildren(line('Your microphone',v.state==='listening'?'not allowed in this browser':v.muted?'off':l.mine===null?'on':l.mine>.004?'picks up sound':'on, but silent just now',v.state==='on'&&!v.muted),...v.talking.map(id=>{const q=l.from[id];return line(crowd.find(p=>p.id===id)?.name||'?',!q?.come?'nothing arrives from here':q.loud>.004?'sound arrives':'connected, but silent just now',q?.come)}))};
  $('voiceAgain').onclick=()=>{sound.start();const w=voice?.again();if(w)store.set('voiceWay',w);$('voiceAgain').textContent='Started again. Still nothing? Tap once more'};
  const speak=(m,muted=false)=>{if(!live)return;voice.set(m).then(()=>{if(muted&&voice?.mode)voice.mute(true);sound.start()});voiceView()};
  for(const c of $('voiceWay').children)c.onclick=()=>speak(+c.dataset.voice);
  $('micNow').onclick=()=>{if(voice?.state==='on')voice.mute(!voice.muted);else panel('onlinePanel')};
  const onlineView=()=>{$('onlineIdle').hidden=!!live;$('onlineRoom').hidden=!live;$('onlineNow').hidden=!live;voiceView();if(!live)return;const l=live.people(hereNow().X,hereNow().Z),n=l.length+1;{const r=ranking(),me=r.find(p=>p.id===null),t=n+' online'+(me.place&&n>1?' · '+ordinal(me.place):'');if($('onlineNow').textContent!==t)$('onlineNow').textContent=t;
      // a word when the lead changes, not while he is in the air and not too often
      const q=lead(r,front);if(!q.say)front=q.id;else if(performance.now()>leadAt&&mode==='ride'&&G.me?.mode!=='air'){front=q.id;leadAt=performance.now()+15000;toast(q.say,2.2)}
      if(!$('onlinePanel').hidden)boardView(r)}$('onlineCount').textContent=n===1?'Only you are here now':n+' riders online';
    if($('onlinePanel').hidden)return;$('onlineGo').textContent=mode==='menu'?'Start riding':'Back to the ride';const box=$('onlineList');box.replaceChildren(...[{id:null,name:live.name+' (you)',kind:hereNow().k,...hereNow(),voice:hereNow().s,away:0},...l].map(p=>{const li=document.createElement('li'),t=document.createElement('span'),b=document.createElement('b'),i=document.createElement('small');b.textContent=p.name;i.textContent=[DOES[p.kind],p.voice?'voice on':'',p.kind==='menu'?'':placeOf(p),p.id&&p.kind!=='menu'&&mode!=='menu'?far(p.away)+' away':''].filter(Boolean).join(', ');t.append(b,i);li.append(t);
      if(p.id){const bt=(text,f)=>{const e=document.createElement('button');e.type='button';e.textContent=text;e.setAttribute('aria-label',text+': '+p.name);e.onclick=f;li.append(e)};if(p.kind!=='menu')bt('Ride there',()=>ride({spot:{X:p.X+45,Z:p.Z+20},said:'Riding with '+p.name}));bt('Hide',()=>{live?.hide(p.id);onlineView()})}return li}))};
  let turnNo=0,leaving=null;
  const connect=async(name,lagoon,quiet)=>{const mine=++turnNo;try{net??=await import('./lib/trystero.min.js');await leaving}catch{onlineSay('That did not load. Check your connection.');return false}
    if(mine!==turnNo)return false;let hush=quiet;setTimeout(()=>hush=false,8000);live=createOnline({join:net.joinRoom,name,lagoon,bounds:BOUNDS,relays:globalThis.KITE_RELAYS,on:{people:()=>{onlineView();for(const k in charts)charts[k].draw()},came(n){if(!hush){sound.chime();toast(n+' is online',2)}},left:n=>toast(n+' went offline',2),
      full(){if(lagoon<4){voice?.leave();voice=null;leaving=live?.leave();live=null;connect(name,lagoon+1,quiet)}else{offline();onlineSay('Everything is full just now. Try again later.')}},trouble:t=>onlineSay(t)}});
    voice=createVoice({room:live.room,tie:TIE,context:()=>sound.context,way:store.get('voiceWay','player'),on:()=>voiceView()});kites.together=true;onlineSay(lagoon>1?`The first lagoon is full. You are in lagoon ${lagoon}.`:'');onlineView();return true};
  const goOnline=async name=>{offline();score.reset();front=undefined;onlineSay('Going online…');if(await connect(name,1,false))lend(windNow())};
  const offline=()=>{turnNo++;if(!live&&!borrowed)return;voice?.leave();voice=null;leaving=live?.leave();live=null;crowd=[];kites.together=false;for(const id of[...kites.guests.keys()])kites.guest(id,null);for(const e of marks.values())e.remove();marks.clear();giveBack();onlineSay('');onlineView();for(const k in charts)charts[k].draw()};
  // a phone that slept has lost the others: come in again under the same name. Closing the page says goodbye
  let slept=0;document.addEventListener('visibilitychange',()=>{voice?.away(document.hidden);if(document.hidden)slept=Date.now();else if(live&&Date.now()-slept>15000){const{name,lagoon}=live,v=voice?.mode&&[voice.mode,voice.muted];voice?.leave();voice=null;leaving=live.leave();live=null;connect(name,lagoon,true).then(()=>{if(v&&live)speak(...v)})}});
  let noted=0;setInterval(()=>{if(mode==='ride'&&!document.hidden){rescue.riding();noted=1}else if(noted){rescue.left();noted=0}},4000);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)rescue.left()});addEventListener('pagehide',()=>{rescue.left();voice?.leave();live?.leave()});
  $('onlineName').value=store.get('name','');
  $('onlineIdle').onsubmit=e=>{e.preventDefault();const n=cleanName($('onlineName').value);$('onlineName').blur();if(!n)return onlineSay('Type a name first.');store.set('name',n);sound.start();goOnline(n)};
  $('onlineLeave').onclick=()=>offline();$('onlineGo').onclick=()=>{if(mode==='menu')ride();else close()};$('onlineNow').onclick=()=>panel('onlinePanel');
  // a name over everybody who is not too far: where he is when he is not in the picture. The nearest are drawn, on whatever they ride: eight figures, a wakeboarder and his driver are two
  const marks=new Map();
  const together=dt=>{if(!live)return;const at=hereNow(),kiting=at.k==='kite',m=at.k==='menu'?null:craft(),low=m&&(G.tow?.ski||m);live.step(dt,at,m,m?{sea:world.height(low.X,low.Z),paused:mode!=='ride',...kiting?{head:kites.heading()}:{craft:at.k}}:{});
    crowd=live.people(at.X,at.Z);if((talkAt-=dt)<0){talkAt=.25;voice?.step(crowd);if(!$('onlinePanel').hidden&&performance.now()>checkAt){checkAt=performance.now()+1200;voiceCheck()}}const bodies=m?crowd.filter(p=>p.body).slice(0,10):[],ids=new Set(bodies.map(p=>p.id));for(const id of[...kites.guests.keys()])if(!ids.has(id))kites.guest(id,null);for(const p of bodies)kites.guest(p.id,p.body);if((listed-=dt)<0){listed=1;onlineView();for(const k in charts)charts[k].draw()}};
  const others=()=>live?crowd.filter(p=>p.kind!=='menu'):[];
  const markAll=()=>{if(!live)return;const W=view.clientWidth,H=view.clientHeight,on=mode==='ride',l=on?crowd.filter(p=>p.kind!=='menu'&&p.away<3000).slice(0,10):[],ids=new Set(l.map(p=>p.id)),put=[];
    for(const[id,e]of marks)if(!ids.has(id)){e.remove();marks.delete(id)}
    for(const p of l){let e=marks.get(p.id);if(!e){e=document.createElement('div');e.className='friend-mark';e.innerHTML='<b></b><i></i>';$('hud').append(e);marks.set(p.id,e)}
      const g=kites.guests.get(p.id),v=world.cam.position.clone().set(p.X-world.origin.X,(g?g.y:0)+2.5,p.Z-world.origin.Z).project(world.cam),back=v.z>1,x=back?(v.x>0?0:W):(v.x+1)/2*W,y=back?H*.45:(1-v.y)/2*H;
      e.dataset.to=x<30?'left':x>W-30?'right':'';const ex=clamp(x,30,W-30);let ey=e.dataset.to?clamp(y,H*.52,H*.72):clamp(y,H*.16,H*.72);while(put.some(q=>Math.abs(q[0]-ex)<100&&Math.abs(q[1]-ey)<20))ey-=21;put.push([ex,ey]);   // names keep clear of each other, the nearest stays where it is
      e.style.left=ex+'px';e.style.top=ey+'px';const t=p.name+' · '+(p.away<995?Math.round(p.away)+' m':far(p.away));if(e.firstChild.textContent!==t)e.firstChild.textContent=t}};
  // one picture's worth of driving
  const drive=dt=>{const m=G.ski,push=G.stick,has=(...c)=>c.some(q=>keys.has(q))?1:0;G.time+=dt;G.fast=Math.max(G.fast,m.speed);G.way=(G.way||0)+m.speed*dt;
    const x=has('ArrowRight','KeyD')-has('ArrowLeft','KeyA');m.in.steer=x||push.x;m.in.gas=Math.max(pedal.gas,has('ArrowUp','KeyW'),clamp((-push.y-.35)/.5,0,1));m.in.brake=Math.max(pedal.brake,has('ArrowDown','KeyS','Space'),clamp((push.y-.45)/.45,0,1));
    // in the air: stick back (or BRAKE) brings the bow up, stick forward puts it down
    m.in.lean=clamp(Math.max(pedal.brake,has('ArrowDown','KeyS'),push.y*1.2)+Math.min(0,push.y*1.2)-has('KeyE'),-1,1);
    for(const e of m.ev.splice(0)){if(e.k==='beach'){toast('Sand! Hold BRAKE to back off',2.4);sound.splash(1.5)}else if(e.k==='bump'){note('Watch out','warning',1.6);sound.splash(2)}else if(e.k==='edge')toast('Out here is only the ocean. Turn back',3);else if(e.k==='land'){sound.land(e.sink*1.3,1.5);if(e.secs>.7)pop('Airborne!',e.secs.toFixed(1)+' s',1.4)}}
    if((G.found-=dt)<=0){G.found=.4;const q=finds.step(m.X,m.Z);G.next=finds.next(m.X,m.Z);if(q){store.set('islands',finds.saved);pop(nameOf(q)||'New island!',`Island ${finds.count} of ${finds.list.length}`,2.8);sound.chime()}}
    sound.engine(m.gas,true,m.speed,m.air>.05);G.noteFor-=dt;if((G.hud-=dt)<=0){G.hud=.08;hudSki()}};
  function hudSki(){const m=G.ski,[to,spd]=kites.wind,q=G.next,put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};put('speed',String(Math.round(m.speed*3.6)));$('speedFill').style.width=clamp(m.speed/28*100,0,100)+'%';put('wind',String(Math.round((spd||0)/KNOT)));$('windArrow').style.transform=`rotate(${((to||0)-eye.yaw)*57.3}deg)`;
    put('modeLabel','ISLANDS');put('points',`${finds.count} / ${finds.list.length}`);const far=q?finds.away(q,m.X,m.Z):0;
    const[t,l]=G.noteFor>0?[G.note,G.level]:m.depth<.6&&m.speed>2?['Shallow water','warning']:q?[`${nameOf(q)||'Next island'}: ${far<950?Math.round(far/10)*10+' m':(far/1000).toFixed(1)+' km'}`,'']:['Every island found','good'];put_status(t,l)}
  // ---------- wakeboarding: the jet ski has a driver now and pulls him (wakeboard.js). The stick is the board, BEND his knees
  const bend={on:0},HURT={flip:'Came down in the middle of the flip. Let the stick go sooner',edge:'The board stood across: it caught an edge',hard:'Too hard. Bend your knees before you land',early:'Up too soon. Stay in a ball until the board runs',snap:'The rope came tight with a jerk. Bend your knees',slow:'No pull left: he sank',shallow:'Too shallow here',hit:'You hit something'};
  const untow=()=>{if(!G.tow)return;G.tow=null;bend.on=0;kites.park();sound.engine(0,false);$('stage').classList.remove('jet','tow')};
  const deepWater=(X,Z)=>{const q=kites.tools.at(X,Z);return q.sd<-20&&q.depth>.8&&q.depth<9&&q.calm!==false&&!kites.tools.hit(X,.5,Z)};
  /** near a place, where there is most room to be pulled about, and which way */
  const openWater=at=>{let b=null,bs=0;for(let i=-9;i<=9;i++)for(let k=-9;k<=9;k++){const X=at.X+i*90,Z=at.Z+k*90;if(!deepWater(X,Z))continue;let sum=0,far=0,h=0;for(let a=0;a<12;a++){const t=a/12*6.2832;let d=0;while(d<240&&deepWater(X+Math.sin(t)*(d+20),Z-Math.cos(t)*(d+20)))d+=20;sum+=d;if(d>far){far=d;h=t}}const s=sum/12-Math.hypot(i,k)*4;if(far>70&&s>bs){bs=s;b={X,Z,h}}}return b};
  const wakeboard=async({keep=false}={})=>{sound.start();panel(null);G.dirty=false;LOADING.open('Tying the rope');mode='wait';bar.setEnabled(false);grips.cancel();const was=G.tow;kites.leave();unski();G.me=G.course=G.lesson=null;card(null);world.buoys.set(null);
    try{const day=today();G.day=day;world.setWind(day);const p=placeFor(day);Object.assign(eye,{X:p.at.X,Y:4,Z:p.at.Z,yaw:day.from+Math.PI,pitch:0});world.look(eye);await world.arrive(p=>LOADING.set(p*.8));
      const at=openWater(p.at),pool=at&&basin(deepWater,at.X,at.Z);if(!at||pool.cells<120){LOADING.done();S.spot='auto';show('spot');tell();go('menu');spotsAgain();return toast('This lagoon is too small to be pulled in. Tap another place',3)}world.look(Object.assign(eye,{X:at.X,Z:at.Z}));await world.arrive();
      G.tow=await kites.pull(createWakeboard({at:world.at,height:world.height,feel:(X,Z)=>world.feel(X,Z,'jet'),hit:kites.tools.hit},pool,{...at,bounds:BOUNDS,easy:!!+S.easy,kmh:was?.kmh||store.get('tow',TOW.speed.first)}));
      Object.assign(G,keep&&was?{}:{pts:0,high:0,fast:0,time:0,way:0},{lee:1,up:0,side:1,note:'',noteFor:0,fresh:true});for(const l of lenses)l.yaw=l.pitch=l.px=l.py=0;G.stick.x=G.stick.y=0;$('stage').classList.add('jet','tow');showTow();drone();go('ride');LOADING.done();
      toast('Hold BEND: you make a ball, the driver goes\nLet go when the board runs on the water',5)}
    catch(e){console.warn('Wakeboard',e);LOADING.fail('The wakeboard could not be loaded. Check your connection.')}};
  const showTow=()=>{$('towSpeed').textContent=G.tow.kmh},signal=k=>{const m=G.tow;if(!m)return;const v=m.faster(k);store.set('tow',v);showTow();note(k>0?'Thumb up: faster':'Thumb down: slower','',1.4)};
  $('fasterBtn').onclick=()=>signal(1);$('slowerBtn').onclick=()=>signal(-1);
  const pulled=dt=>{const m=G.tow,push=G.stick,has=(...c)=>c.some(q=>keys.has(q))?1:0,x=has('ArrowRight','KeyD')-has('ArrowLeft','KeyA'),y=has('ArrowDown','KeyS')-has('ArrowUp','KeyW');Object.assign(m.in,{x:x||push.x,y:y||push.y,knees:Math.max(bend.on,has('Space','ShiftLeft','ShiftRight'))});G.time+=dt;G.fast=Math.max(G.fast,m.speed);G.way+=m.speed*dt;
    for(const e of m.ev.splice(0)){if(e.k==='up'){pop('You are up!','',1.4);once('towup','Let BEND go and stand. Lean the stick to one side:\nthe edge takes you out over the wake',5)}
      else if(e.k==='stay')toast('Stay in a ball! Keep BEND down',2);else if(e.k==='slack')note('Slack rope: ease off the edge','warning',1.6);else if(e.k==='off'){if(e.good)note('Perfect pop','good',1.1)}
      else if(e.k==='fall'){pop(e.v>9?'Slam!':'Splash!',HURT[e.why]||'',2.6);kites.splash(m,e.v);sound.splash(Math.min(4,1+e.v*.25))}else if(e.k==='splash')sound.splash(.8);
      else if(e.k==='swim')note('The driver comes back','',3);else if(e.k==='rope')note('Here comes the rope','good',2.4);else if(e.k==='ready')toast('The rope is tight. Hold BEND to go',3);
      else if(e.k==='land'){sound.land(e.sink*.8,e.height);if(e.sink>2.5||e.height>.5)kites.splash(m,Math.max(1,e.sink*.4));if(!e.pts)continue;G.pts+=e.pts;G.high=Math.max(G.high,e.height);const best=e.pts>store.get('wakebest',0)&&e.pts>=60;if(best)store.set('wakebest',e.pts);if(e.height>store.get('waketop',0))store.set('waketop',e.height);
        if(e.tricks.length||e.height>.6)pop('+'+e.pts+(best?'  New best!':''),[e.rough?'Rough landing, half points':e.soft?'Soft landing':'',e.tricks.join(' + '),e.height.toFixed(1)+' m high'].filter(Boolean).join(' · '),2.6)}}
    if(m.mode==='ride'&&G.time>G.hint){if(m.t>5)once('towcut','To jump: ride out wide, hold BEND and turn back\nLean harder and harder. Let BEND go on top of the wake',6);if(m.t>3&&G.high>.7)once('towair','In the air: stick to the middle, then sideways spins,\ndown or up flips. Hold BEND: grab the board',6)}
    $('bendBtn').classList.toggle('now',!!m.cue);sound.engine(m.ski.gas*.7,true,m.ski.speed,false,{away:Math.hypot(m.ski.X-eye.X,m.ski.Z-eye.Z),a:Math.atan2(m.ski.X-eye.X,-(m.ski.Z-eye.Z))-eye.yaw});G.noteFor-=dt;if((G.hud-=dt)<=0){G.hud=.08;hudTow()}};
  function hudTow(){const m=G.tow,[to,spd]=kites.wind,put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};put('speed',String(Math.round(m.speed*3.6)));$('speedFill').style.width=clamp(m.speed/16*100,0,100)+'%';put('wind',String(Math.round((spd||0)/KNOT)));$('windArrow').style.transform=`rotate(${((to||0)-eye.yaw)*57.3}deg)`;put('modeLabel','POINTS');put('points',String(G.pts));
    const[t,l]=G.noteFor>0?[G.note,G.level]:m.mode==='ready'?['Ready: hold BEND','good']:m.mode==='start'?['Stay in a ball','warning']:m.mode==='swim'||m.mode==='fall'?['In the water','']:m.mode==='air'?['In the air','good']:!m.taut?['Slack rope','warning']:m.load>.75?['Fully loaded','good']:m.load>.3?['Loading the edge','']:[`Driver holds ${m.kmh} km/h`,''];put_status(t,l)}
  // seen from behind him along the rope
  const behind={};const follow=dt=>{const m=G.tow,s=m.ski,h=Math.atan2(s.X-m.X,m.Z-s.Z);return chase(Object.assign(behind,{X:m.X,y:Math.max(0,m.y),Z:m.Z,h,u:1,speed:m.speed,turn:0,roll:m.lean*.22,pitch:0,eye:m.eye,fore:.10}),dt)};
  // ---------- the drone: DJI's two sticks, and the racer one sits in (drone.js). It starts from the beach nearest to where one would ride
  const thumbs={l:thumbOn($('thumbL'),{turned,stays:()=>!!G.quad?.byHand()&&+S.sticks===2}),r:thumbOn($('thumbR'),{turned,stays:()=>!!G.quad?.byHand()&&+S.sticks!==2})},padWas=[];
  const unquad=()=>{if(!G.quad)return;G.quad=null;eye.roll=eye.near=0;thumbs.l.middle();thumbs.r.middle();sound.props(0,false);$('stage').classList.remove('quad','fpv');drone()};
  const beachBy=(X,Z)=>{for(let r=0;r<1500;r+=15)for(let i=0,n=Math.max(1,Math.round(r/9));i<n;i++){const x=X+Math.sin(i/n*6.2832)*r,z=Z-Math.cos(i/n*6.2832)*r,g=world.at(x,z);if(g.sd<3||g.sd>14||g.veg>.3||g.y<.2)continue;let free=true;for(const[a,b]of[[0,0],[3,0],[-3,0],[0,3],[0,-3]])for(const h of[1,2.5,5])if(world.hit(x+a,g.y+h,z+b))free=false;if(free)return{X:x,Z:z}}return null};
  const showQuad=()=>{const d=G.quad;$('stage').classList.toggle('fpv',d.kind==='fpv');for(const b of $('quadModes').children){const on=!!FLIGHT[d.kind][b.dataset.mode];b.hidden=!on;b.setAttribute('aria-pressed',b.dataset.mode===d.mode)}$('stage').classList.toggle('byhand',d.kind==='fpv'&&d.mode==='M');$('holdBtn').classList.toggle('on',d.held);$('holdBtn').querySelector('span').textContent=d.held?'FLY':'BRAKE';$('rthBtn').classList.toggle('on',d.state==='home')};
  const takeOff=async(kind='camera')=>{sound.start();panel(null);G.dirty=false;LOADING.open('Unfolding the drone');mode='wait';bar.setEnabled(false);grips.cancel();kites.leave();unski();G.me=G.course=G.lesson=null;card(null);world.buoys.set(null);
    try{const day=today();G.day=day;world.setWind(day);const p=placeFor(day);Object.assign(eye,{X:p.at.X,Y:4,Z:p.at.Z,yaw:day.from+Math.PI,pitch:0,roll:0});world.look(eye);await world.arrive(p=>LOADING.set(p*.8));
      const from=beachBy(p.at.X,p.at.Z)||p.at;world.look(Object.assign(eye,{X:from.X,Z:from.Z}));await world.arrive();const h=Math.atan2(p.at.X-from.X,from.Z-p.at.Z)||0,gust=()=>[day.from+Math.PI,(kites.wind[1]||day.ms)*Math.min(1,.55+(G.quad?.Y||0)*.02)];
      G.quad=createDrone({at:world.at,height:world.height,hit:world.hit},{X:from.X,Z:from.Z,h,kind,mode:store.get(kind,'N'),wind:gust,bounds:BOUNDS});
      Object.assign(G,{fast:0,time:0,way:0,high:0,note:'',noteFor:0,fresh:true,lens:0});filmLens.reset();$('lens').hidden=true;$('stage').classList.remove('drone');$('stage').classList.add('quad');showQuad();thumbs.l.middle();thumbs.r.middle();go('ride');LOADING.done();
      toast(kind==='fpv'?'Left stick: height, turning\nRight stick: where to fly\nM: by hand, with rolls and flips':'Left stick: height, turning\nRight stick: where to fly\nDrag the picture: tilt the camera',5)}
    catch(e){console.warn('Drone',e);unquad();LOADING.fail('The drone could not start. Check your connection.')}};
  const flightMode=m=>{const d=G.quad;if(!d||!d.set(m))return;store.set(d.kind,m);thumbs.l.middle();thumbs.r.middle();if(m==='M'&&!store.get('byhand',0)){store.set('byhand',1);if(d.state==='fly'){d.brake()}toast('By hand: nothing levels it for you\nThe throttle stays where you leave it\nBRAKE catches it. Press FLY to start',6)}showQuad()};
  const brake=()=>{if(G.quad){thumbs.l.middle();thumbs.r.middle();G.quad.brake();showQuad()}},rth=()=>{if(G.quad){G.quad.goHome();showQuad()}};
  for(const b of $('quadModes').children)b.onclick=()=>flightMode(b.dataset.mode);$('holdBtn').onclick=brake;$('rthBtn').onclick=rth;
  $('droneBtn').onclick=$('drone2Btn').onclick=()=>takeOff('camera');$('fpvBtn').onclick=$('fpv2Btn').onclick=()=>takeOff('fpv');
  // a real remote or game pad: the same two sticks; the lower buttons brake and fly home, the shoulders tilt the camera
  const padOf=()=>{for(const p of navigator.getGamepads?.()||[])if(p?.connected&&p.axes.length>=4)return p;return null},dead=v=>Math.abs(v)<.06?0:v;
  const pilot=dt=>{const d=G.quad,p=padOf(),k=(a,b)=>(keys.has(a)?1:0)-(keys.has(b)?1:0),sum=(a,b,c)=>clamp(a+b+c,-1,1),q=p?p.axes.map(dead):[0,0,0,0],press=i=>{const on=!!p?.buttons[i]?.pressed,was=padWas[i];padWas[i]=on;return on&&!was};
    const l=[sum(thumbs.l.x,k('KeyD','KeyA'),q[0]),sum(thumbs.l.y,k('KeyW','KeyS'),-q[1])],r=[sum(thumbs.r.x,k('ArrowRight','ArrowLeft'),q[2]),sum(thumbs.r.y,k('ArrowUp','ArrowDown'),-q[3])];
    Object.assign(d.in,(STICKS[S.sticks]||STICKS[2])(l,r),{gimbal:k('KeyE','KeyQ')+(p?.buttons[5]?.pressed?1:0)-(p?.buttons[4]?.pressed?1:0)});if(press(0))brake();if(press(1))rth();if(press(3)){const m=Object.keys(FLIGHT[d.kind]);flightMode(m[(m.indexOf(d.mode)+1)%m.length])}
    d.step(dt);G.time+=dt;G.fast=Math.max(G.fast,d.speed);G.way+=d.speed*dt;G.high=Math.max(G.high,d.high);
    for(const e of d.ev.splice(0)){if(e.k==='crash'){pop(e.what==='water'?'Splash!':'Crash!',{tree:'A tree was in the way',house:'A wall was in the way',boat:'You hit a boat',water:'Drones cannot swim',ground:'Too low'}[e.what],1.5);sound.splash(e.what==='water'?2.5:.8);if(e.what==='water')ears.dunk(1.4);thumbs.l.middle()}
      else if(e.k==='again'&&e.held)toast('It holds still. Press FLY when you are ready',3);else if(e.k==='home')note('Home','good',2);else if(e.k==='rth')toast('Flying home. Move a stick to stop it',2.6);else if(e.k==='landed')toast('Landed. Left stick up to take off',3);else if(e.k==='high')toast('500 m is the highest it may fly',2.4);else if(e.k==='water')toast('It does not land on water',1.8);else if(e.k==='close')note('Something is in the way','warning',1.4);else if(e.k==='edge')toast('Out here is only the ocean. Turn back',3);else if(e.k==='up'&&e.held)toast('Press FLY to take it by hand',4);showQuad()}
    sound.props(d.work,d.state!=='down',d.speed);G.noteFor-=dt;if((G.hud-=dt)<=0){G.hud=.08;hudQuad()}};
  function hudQuad(){const d=G.quad,put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t},Q=FLIGHT[d.kind][d.mode];put('speed',String(Math.round(d.speed*3.6)));$('speedFill').style.width=clamp(d.speed/Q.side*100,0,100)+'%';put('wind',String(Math.round(G.day.knots)));$('windArrow').style.transform=`rotate(${(G.day.from+Math.PI-eye.yaw)*57.3}deg)`;
    put('modeLabel','HEIGHT');put('points',Math.round(d.high)+' m');put('time',(d.far<995?Math.round(d.far)+' m':(d.far/1000).toFixed(1)+' km')+' from home');
    const[t,l]=G.noteFor>0?[G.note,G.level]:d.state==='down'?['Crashed','danger']:d.state==='rise'?['Taking off','']:d.state==='landed'?['Landed','']:d.state==='home'?['Flying home','good']:d.held?['Holding still','']:d.near?[`${d.near.toFixed(0)} m ahead: slowing down`,'warning']:[Q.name+(d.far>15?`, ${d.far<995?Math.round(d.far)+' m':(d.far/1000).toFixed(1)+' km'} from home`:' mode'),d.byHand()?'warning':''];put_status(t,l)}
  // the picture of its camera
  const onboard=dt=>{const d=G.quad,tall=scr.upright,e=eyeOf(d,calm);if((G.lens-=dt)<=0&&!$('lens').hidden)$('lens').hidden=true;filmLens.zoom=d.kind==='fpv'?1:clamp(filmLens.zoom,1,3);const wideAt=d.kind==='fpv'?tall?100:84:tall?72:54;Object.assign(eye,e,{near:clamp(d.Y*.08,.1,8),fov:2*Math.atan(Math.tan(wideAt/114.6)/filmLens.zoom)*57.3});G.fresh=false};
  // the eye button: the filming drone looks ahead, down at a slant, straight down; the racer's camera is set flatter or steeper
  const tiltOn=()=>{const d=G.quad,l=d.kind==='fpv'?[.10,.35,.61]:[-.10,-.62,-Math.PI/2],now=d.kind==='fpv'?d.tilt:d.gimbal,i=l.reduce((b,v,j)=>Math.abs(v-now)<Math.abs(l[b]-now)?j:b,0),v=l[(i+1)%3];if(d.kind==='fpv')d.tilt=v;else d.gimbal=v;toast(d.kind==='fpv'?`Camera ${Math.round(v*57.3)}° up`:v<-1.5?'Camera: straight down':v<-.3?'Camera: down at a slant':'Camera: ahead',1.3)};
  const home=()=>{panel(null);kites.leave();unski();G.me=null;G.course=G.lesson=null;card(null);world.buoys.set(null);world.setWind(day);menu.show('home');go('menu')};
  $('startBtn').onclick=$('launchBtn').onclick=$('launch2Btn').onclick=$('freeBtn').onclick=()=>ride();$('courseBtn').onclick=$('course2Btn').onclick=()=>ride({course:true});$('learnBtn').onclick=$('learn2Btn').onclick=()=>ride({lesson:true});$('homeBtn').onclick=$('backBtn').onclick=home;
  $('jetBtn').onclick=$('jet2Btn').onclick=()=>explore();$('wakeBtn').onclick=$('wake2Btn').onclick=()=>wakeboard();
  // the surf reef from over the channel side, with what changes its waves one tap away
  const REEFS={steep:'Steep',gradual:'Gradual',channel:'Channel'},WINDS=[['Offshore',270,16],['Onshore',90,20],['Light',270,11]],SWELLS=[.8,1.6,2.5];let windAt=0,swellAt=1;
  const reefBar=()=>{const put=(id,t)=>$(id).textContent=t;put('reefKind','Reef: '+REEFS[S.reef]);put('reefTide','Tide: '+S.tide);put('reefWind','Wind: '+(S.from===null?'normal':WINDS[windAt][0]));put('reefSwell','Swell: '+day.sea.m.toFixed(1)+' m')};
  const next=(list,now)=>list[(list.indexOf(now)+1)%list.length];
  $('reefKind').onclick=()=>{set('reef',next(Object.keys(REEFS),S.reef));reefBar()};
  $('reefTide').onclick=()=>{set('tide',next(['low','mid','high'],S.tide));reefBar()};
  $('reefWind').onclick=()=>{windAt=S.from===null?0:(windAt+1)%WINDS.length;const[,from,knots]=WINDS[windAt];S.from=from;S.knots=knots;store.set('settings',S);pick();world.setWind(day);reefBar()};
  $('reefSwell').onclick=()=>{swellAt=(swellAt+1)%SWELLS.length;S.swell=SWELLS[swellAt];store.set('settings',S);pick();world.setWind(day);reefBar()};
  for(const b of document.querySelectorAll('[data-watch-reef]'))b.onclick=()=>{panel(null);if(mode!=='menu'&&mode!=='fly')home();G.tour=null;G.reef=true;world.setWind(day);Object.assign(eye,{X:-25908,Y:6,Z:-217958,yaw:0.89,pitch:-.12,fov:scr.upright?66:55,roll:0,near:0});go('fly');reefBar()};
  // from the viewer straight on to the jet ski, on the reef flat, heading out into the waves
  $('reefSki').onclick=()=>{G.reef=false;explore({spot:{X:-25894,Z:-218008,h:1.85}})};
  $('flyBtn').onclick=()=>{G.tour=0;eye.roll=eye.near=0;go('fly');toast('The drone flies round Funadhoo\nTouch the picture to fly it yourself',4)};
  // ---------- the maps to choose on: one in the menu, one while riding
  const again=()=>G.quad?takeOff(G.quad.kind):G.tow?wakeboard({keep:true}):G.ski?explore({keep:true}):ride({course:!!G.course,lesson:!!G.lesson}),land=finds.list,spotsAgain=()=>{menu.show('home');menu.show('setup');tabs.show('spots')},own=()=>SPOTS.map(s=>s.id==='own'?{...s,at:S.own}:s);
  const common={people:()=>live?crowd.filter(p=>p.kind!=='menu'):[],world,bounds:BOUNDS,islands:ISLANDS,land,wind:()=>day.from};let want=null;
  charts={spot:createChart($('spotMap'),{...common,spots:own,chosen:()=>placeFor(day).id,pick(id,at){if(!id)return toast('Open sea: too deep to ride. Tap a green point or a lagoon',2.4);if(id==='own')S.own={X:at.X,Z:at.Z};set('spot',id)}}),
    ride:createChart($('rideMap'),{...common,spots:()=>want?.id==='own'?own().map(s=>s.id==='own'?{...s,at:want.at}:s):own(),chosen:()=>want?.id||(G.ski?'':placeFor(day).id),me:()=>craft()?where():null,finds:()=>G.ski?finds:null,
      pick(id,at){want=id?{id,at}:null;$('mapGo').disabled=!id;$('mapSay').textContent=!id?'Open sea: too deep to ride.':id==='own'?`Your own spot near ${islandNear(at.X,at.Z).name}.`:`${SPOTS.find(s=>s.id===id).name}. ${about(SPOTS.find(s=>s.id===id))}`}})};
  charts.ride.start=()=>{want=null;$('mapGo').disabled=true;$('mapSay').textContent=G.ski?'Orange rings: islands still to find. Green: found.':'Tap a green point or any lagoon to go there.';charts.ride.open(where(),6000)};
  $('mapMe').onclick=()=>charts.ride.look(where(),4000);$('mapGo').onclick=()=>{if(!want)return;if(want.id==='own')S.own={X:want.at.X,Z:want.at.Z};set('spot',want.id);again()};
  $('bestBtn').onclick=()=>{set('spot','auto');charts.spot.look(placeFor(day).at)};
  document.addEventListener('visibilitychange',()=>{if(document.hidden){replayEnd();if(mode==='ride')panel('pausePanel')}});
  // ---------- buttons. What the bar asks for by key comes here too
  const release=on=>{rules.release(G.me,on);const b=$('releaseBtn');b.classList.toggle('active',on);b.querySelector('span').textContent=on?'CONNECT':'RELEASE'};
  const NAMES=['Rider\'s view','Camera: side','Camera: behind','Camera: above','Drone','Camera: close'];
  // zoom and look about: fingers on the upper half, and the buttons under the map, which show for a while when a camera is chosen or turned
  const glass=()=>{G.lens=5;$('lens').hidden=false;$('lensBack').disabled=!lens().moved},zoomBy=k=>{lens().pinch(1,k);store.set('zoom',lenses.map(l=>l.zoom));glass()},centre=()=>{lens().reset();store.set('zoom',lenses.map(l=>l.zoom));glass()};
  $('nearer').onclick=()=>zoomBy(1.25);$('farther').onclick=()=>zoomBy(.8);$('lensBack').onclick=centre;view.addEventListener('wheel',e=>{if(mode==='ride'){e.preventDefault();zoomBy(Math.exp(-e.deltaY*.0015))}},{passive:false});
  function act(a){if(mode==='replay')return replayEnd();if(a==='pause'){$('panelShade').hidden?mode==='ride'?panel('pausePanel'):mode==='fly'?home():mode==='menu'&&menu.back():close();return}
    if(mode!=='ride')return;if(a==='camera'&&G.quad)return tiltOn();if(a==='camera'){G.cam=(G.cam+1)%6;G.fresh=true;store.set('view',G.cam);G.fly=0;drone();glass();toast(NAMES[G.cam]+(seen.look?'':'\nUpper half: drag to look around, pinch to zoom'),seen.look?1.2:3);if(!seen.look){seen.look=1;store.set('seen',seen)}}else if(a==='release'&&G.me){const on=!G.me.released;release(on);toast(on?'Kite released':'Kite connected. Hold the bar to one side',2.4)}}
  // board gone: one tap and it is on his feet again, the kite overhead. Not in the lesson's step that teaches the way back to it
  const refit=()=>{const m=G.me;if(mode!=='ride'||!m?.lost||$('boardBtn').hidden)return;release(false);rules.reset(m);grips.cancel();G.fresh=true};$('boardBtn').onclick=refit;
  // the safety release, as on a real bar: pushed and swiped up it opens; a tap only says how. A tap hooks the kite in again
  {const b=$('releaseBtn'),WAY=46;let from=null,did=false;const up=v=>{b.style.setProperty('--up',v);b.classList.toggle('holding',v>0)},stop=()=>{from=null;b.classList.remove('pushed');up(0)};
    b.addEventListener('pointerdown',e=>{did=false;if(!G.me||G.me.released)return;from=[e.pointerId,spot(e)[1]];b.setPointerCapture(e.pointerId);b.classList.add('pushed')});
    b.addEventListener('pointermove',e=>{if(from?.[0]!==e.pointerId)return;const v=clamp((from[1]-spot(e)[1])/WAY,0,1);up(v);if(v===1){stop();did=true;act('release')}});
    for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,stop);
    b.onclick=e=>{if(did)did=false;else if(!G.me?.released&&e.detail)toast('Push the orange handle up to drop the kite');else act('release')}}$('resetBtn').onclick=()=>G.quad?takeOff(G.quad.kind):G.tow?wakeboard({keep:true}):G.ski?explore({keep:true}):ride({course:!!G.course,lesson:!!G.lesson,keep:true,said:'Back at the start'});
  // the depower trim: held anywhere on it, down is less power, up is more. It stays where it is left
  const trim=v=>{G.trim=clamp(v,0,1);const p=Math.round(100-50*G.trim);$('trimNow').textContent=p+'%';$('trimBtn').setAttribute('aria-valuenow',p);$('trimBtn').classList.toggle('on',G.trim>.02)};
  // with the keys the number shows for a moment, as it does under a finger
  let peekT=0;const peek=()=>{const c=$('trimBtn').classList;c.add('held');clearTimeout(peekT);peekT=setTimeout(()=>c.remove('held'),900)};
  {const b=$('trimBtn'),WAY=70;let from=null;b.addEventListener('pointerdown',e=>{if(mode!=='ride'||!G.me)return;e.preventDefault();b.setPointerCapture(e.pointerId);clearTimeout(peekT);from=[e.pointerId,spot(e)[1],G.trim];b.classList.add('held')});
    b.addEventListener('pointermove',e=>{if(from?.[0]===e.pointerId)trim(from[2]+(spot(e)[1]-from[1])/WAY)});for(const n of['pointerup','pointercancel','lostpointercapture'])b.addEventListener(n,()=>{from=null;b.classList.remove('held')})}
  const hold=(el,down,up)=>{el.addEventListener('pointerdown',e=>{e.preventDefault();el.setPointerCapture(e.pointerId);down()});for(const n of['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,up)};
  hold($('jumpBtn'),()=>bar.jump=mode==='ride',()=>bar.jump=false);hold($('edgeBtn'),()=>G.edge=true,()=>G.edge=false);
  const trick=t=>G.me&&rules.trick(G.me,t);for(const b of document.querySelectorAll('[data-trick]')){b.addEventListener('pointerdown',e=>{e.preventDefault();trick(b.dataset.trick)});b.addEventListener('click',e=>{if(e.detail===0)trick(b.dataset.trick)})}
  hold($('gasBtn'),()=>{pedal.gas=mode==='ride'?1:0;$('gasBtn').classList.add('on')},()=>{pedal.gas=0;$('gasBtn').classList.remove('on')});hold($('bendBtn'),()=>{bend.on=mode==='ride'?1:0;$('bendBtn').classList.add('on')},()=>{bend.on=0;$('bendBtn').classList.remove('on')});hold($('brakeBtn'),()=>{pedal.brake=mode==='ride'?1:0;$('brakeBtn').classList.add('on')},()=>{pedal.brake=0;$('brakeBtn').classList.remove('on')});
  document.addEventListener('contextmenu',e=>e.preventDefault());
  const TRICK={Digit1:'front',Digit2:'back',Digit3:'spin',Digit4:'grab',Digit5:'one',Digit6:'loop',Digit7:'board',Digit8:'onefoot'},keys=new Set(),on=(...c)=>c.some(k=>keys.has(k))?1:0;
  addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;if(mode==='ride'&&G.quad){if(!e.repeat){const m={Digit1:0,Digit2:1,Digit3:2}[e.code];if(m!==undefined)flightMode(Object.keys(FLIGHT[G.quad.kind])[m]);if(e.code==='KeyH')rth();if(e.code==='Space'||e.code==='KeyB')brake();if(e.code==='KeyC')tiltOn();if(e.code==='Escape')act('pause')}}else if(mode==='ride'&&G.tow){if(!e.repeat&&e.code==='KeyE')signal(1);if(!e.repeat&&e.code==='KeyQ')signal(-1)}else if(mode==='ride'){if(e.code==='KeyB'&&!e.repeat)refit();if(e.code==='BracketLeft'||e.code==='BracketRight'){trim(G.trim+(e.code==='BracketLeft'?.1:-.1));peek()}if(!e.repeat&&TRICK[e.code])trick(TRICK[e.code]);if(e.code==='Equal'||e.code==='NumpadAdd')zoomBy(1.1);if(e.code==='Minus'||e.code==='NumpadSubtract')zoomBy(1/1.1);if(e.code==='Digit0')centre()}if(mode==='fly'||mode==='ride'&&(G.ski||G.tow||G.quad)){keys.add(e.code);if(/^(Arrow|Space)/.test(e.code))e.preventDefault()}});
  addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());
  // ---------- a finger on the picture: looks about, and in the free flight two fingers fly
  const fingers=new Map();
  // with the real bar the lower half of the picture is for the hands on the bar: whatever is left of its middle is the left end, the rest the right one. The upper half is the camera's: one finger turns it,
  // two push the picture and zoom. A quick tap in the air is a grab, in either half
  const spot=e=>{const p=within(view,e);return[p.x*view.clientWidth,p.y*view.clientHeight,p.y]},sky=new Map(),taps=new Map(),holds=()=>mode==='ride'&&(real()||!!G.ski||!!G.tow||!!G.quad);
  // in the classic controls and on the jet ski the whole picture is the camera's, but in the rider's view the lower part is the bar. A second finger that lands a little too low still belongs to the first
  const looks=f=>!!G.ski||!!G.tow||!!G.quad||!(real()||kites.inside)||f<.5||f<.62&&sky.size===1&&!grips.count,steers=()=>mode==='ride'&&real()&&!!G.me&&!G.ski&&!G.tow&&!G.quad,gap=()=>{const[a,b]=[...sky.values()];return Math.hypot(a.x1-b.x1,a.y1-b.y1)};
  view.addEventListener('pointerdown',e=>{if(mode!=='ride'||e.pointerType==='mouse'&&e.button)return;const[x,y,f]=spot(e);if(real())taps.set(e.pointerId,{x,y,t:performance.now()});
    if(looks(f)&&!(steers()&&(f>.40&&!sky.size||grips.count&&f>.30))){if(sky.size<2)sky.set(e.pointerId,{x,y,x1:x,y1:y})}else if(real()&&G.me&&!G.me.released)grips.down(e.pointerId,x,y,middle()*2)});
  view.addEventListener('pointermove',e=>{if(mode!=='ride')return;const[x,y]=spot(e);if(real())grips.move(e.pointerId,x,y);const s=sky.get(e.pointerId);if(!s)return;const was=sky.size===2?gap():0,dx=x-s.x1,dy=y-s.y1;s.x1=x;s.y1=y;
    if(G.quad){const d=G.quad;if(sky.size===2){const now=gap();if(d.kind==='camera'&&was>20&&now>20){filmLens.pinch(was,now);glass()}}else if(d.kind==='camera')d.gimbal=clamp(d.gimbal+dy*.0032/filmLens.zoom,-Math.PI/2,Math.PI/3);return}
    if(sky.size===2){const now=gap();if(was>20&&now>20)lens().pinch(was,now);lens().slide(dx/2,dy/2,view.clientHeight);s.two=true;glass()}else if(Math.hypot(x-s.x,y-s.y)>(steers()?18:6)||s.two||s.on){s.on=true;lens().turn(dx*(G.me&&+S.follow&&[1,2,5].includes(G.cam)?G.mirror||1:1),dy);glass()}});
  view.addEventListener('pointerup',e=>{const[x,y]=spot(e),q=taps.get(e.pointerId),s=sky.get(e.pointerId);grips.up(e.pointerId);sky.delete(e.pointerId);taps.delete(e.pointerId);if(s?.two)store.set('zoom',lenses.map(l=>l.zoom));
    if(q&&G.me?.mode==='air'&&performance.now()-q.t<220&&Math.hypot(x-q.x,y-q.y)<10&&rules.left(G.me)>.7){if(performance.now()-pairAt<350){if(!paired){paired=true;trick('onefoot')}return}
      // where he taps says which grab: left the front hand, right the back hand
      const col=Math.min(2,Math.floor(x/view.clientWidth*3)),row=y<view.clientHeight/2?0:1;
      trick(performance.now()-tapAt<350?'board':[['nose','melon','stale'],['mute','indy','tail']][row][col]);tapAt=performance.now()}});
  // two fingers tapped on the sky at once: a foot out of the strap
  let pairAt=-1e9,paired=false;view.addEventListener('pointerdown',()=>{if(mode!=='ride'||G.me?.mode!=='air'||taps.size!==2)return;const[a,b]=[...taps.values()],h=view.clientHeight/2;if(a.y<h&&b.y<h&&Math.abs(a.t-b.t)<120){pairAt=performance.now();paired=false}});
  let tapAt=0;
  // a finger resting on the sky in the air: one hand off
  view.addEventListener('pointerdown',e=>{if(mode!=='ride'||!real()||G.me?.mode!=='air')return;const s=sky.get(e.pointerId);if(s)setTimeout(()=>{if(sky.get(e.pointerId)===s&&!s.on&&!s.two&&sky.size===1&&G.me?.mode==='air')trick('one')},450)});
  $('cameraBtn').onclick=()=>act('camera');
  // the board's stick: down leans back over the heels, up stands on a flat board, sideways turns the board. It counts from where the thumb came down, so one need not look. The other hand has the bar in
  // the middle meanwhile. In the air it turns his body for as long as it is pushed
  const boardLock=new BoardLock();let locks=null;   // locks: whose ride the lock belongs to
  const showStick=()=>{const p=$('stick');p.style.setProperty('--x',G.stick.x);p.style.setProperty('--y',G.stick.y);p.classList.toggle('arm',boardLock.armed);p.classList.toggle('filling',!boardLock.armed&&boardLock.fill>0);p.style.setProperty('--arm',boardLock.fill);p.classList.toggle('locked',boardLock.locked&&!boardLock.held);p.classList.toggle('pushed',boardLock.held&&Math.hypot(boardLock.x,boardLock.y)>.7)};
  {const p=$('stick'),FULL=34,soft=v=>Math.sign(v)*Math.max(0,Math.abs(v)-.1)/.9;let at=null;
    // a thumb that is held still sends nothing: the padlock fills by the clock
    const hold=()=>{let was=performance.now();const step=now=>{if(!at)return;boardLock.tick(Math.min(.25,(now-was)/1000));was=now;showStick();requestAnimationFrame(step)};requestAnimationFrame(step)};
    const read=()=>{G.stick.x=soft(boardLock.x);G.stick.y=soft(boardLock.y);showStick()},off=end=>{if(!at)return;at=null;boardLock[end]();p.classList.remove('on');read()};
    const to=e=>{const[x,y]=turned(e.clientX-at.x,e.clientY-at.y);boardLock.move(x/FULL,y/FULL);read()};
    p.addEventListener('pointerdown',e=>{if(!holds())return;e.preventDefault();p.setPointerCapture(e.pointerId);if(G.me?.mode==='air')boardLock.clear();at={id:e.pointerId,x:e.clientX,y:e.clientY};boardLock.down();p.classList.add('on');read();hold();if(G.me)grips.middle()});
    p.addEventListener('pointermove',e=>{if(at?.id===e.pointerId)to(e)});p.addEventListener('pointerup',e=>{if(at?.id===e.pointerId)off('up')});for(const n of['pointercancel','lostpointercapture'])p.addEventListener(n,e=>{if(at?.id===e.pointerId)off('cancel')});
    letGo=()=>off('cancel');for(const n of['touchend','touchcancel'])addEventListener(n,e=>{if(at&&![...e.touches].some(t=>p.contains(t.target)))off(n==='touchend'?'up':'cancel')},{capture:true,passive:true})}
  const taken=()=>{grips.cancel();sky.clear();taps.clear()},all=()=>{taken();letGo();thumbs.l.letGo();thumbs.r.letGo()};view.addEventListener('pointercancel',taken);addEventListener('blur',all);screen.orientation?.addEventListener?.('change',all);
  // the phone can take a finger away without a word (a swipe from the edge, a call). When the next one comes and is the only one on the glass, nothing else can still be held
  addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&e.isPrimary)all()},true);
  view.addEventListener('pointerdown',e=>{fingers.set(e.pointerId,[e.clientX,e.clientY,e.clientX,e.clientY]);view.setPointerCapture(e.pointerId);if(mode==='ride'&&G.me&&kites.inside&&!real()&&!sky.has(e.pointerId))bar.grab(e.pointerId)});
  view.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;const[dx,dy]=turned(e.clientX-f[0],e.clientY-f[1]);fingers.set(e.pointerId,[e.clientX,e.clientY,f[2],f[3]]);
    if(holds()||sky.has(e.pointerId))return;
    if(mode==='ride'&&kites.inside)return bar.pull(e.pointerId,...turned(e.clientX-f[2],e.clientY-f[3]));   // the bar is in his hands
    if(mode==='fly'){if(fingers.size>1){const v=Math.max(eye.Y,12)*.004;fly(-dx*v,dy*v)}else{eye.yaw-=dx*.004;eye.pitch=clamp(eye.pitch+dy*.004,-1.5,1.2)}}});
  for(const n of['pointerup','pointercancel'])view.addEventListener(n,e=>{fingers.delete(e.pointerId);bar.letGo(e.pointerId)});
  const NOJUMP={far:'Too far from the water\nWalk closer to it, then jump',wind:'The wind would blow you on to the beach here\nJump where it blows along the beach or out to sea',weak:'Not enough wind to jump that far\nWalk closer to the water, or take a bigger kite'};
  const SAY={short:['Short of the water. Stand closer next time',2.4],ashore:['On the beach, your board under your arm\nThe board stick walks you along',3.6],wade:['Wade in to your knees,\nthen steer the kite to one side to launch',3],launch:['Board on. Off you go',1.6],gotboard:['You have your board again',1.6],barout:['The bar is out: no pull, you sink\nBring it in to the middle',2.4],sink:['Too little pull to stand up\nBar in a little, then dive the kite to the side',2.6],lift:['The kite lifts you out of the water\nLet the bar out to come down',2.2],stall:['Too much bar for this wind: the kite stalls\nLet it out a little',2.4],slack:['Slack lines: you are riding at the kite\nEdge across the wind again',2.4],late:['Too low for that one',.9],ground:['Jump first',.9],hands:['One hand has to stay on the bar',1.1],spinning:['Finish the flip first',1],weak:['Not enough wind for this kite\nPull the bar in, or take a bigger kite',2.4],over:['Too much pull! Push the bar up,\nthen pull the trim above it down',2.4],pull:['Hold one end of the bar in to get the kite up',2.6],toeside:['Turned round: you ride on your toes',1.8],relaunch:['The kite is flying again',1.4],slow:['Go faster first, then jump',1.2],wind:['A kite cannot ride straight into the wind\nRide across it to one side, then to the other',3.4]};
  const WHY={flip:'You came down before the flip was round',spin:'You came down before the spin was round',board:'The board was not back on your feet',loop:'The kite was still low when you landed',hard:'Too hard. Press DIVE when it is green',beach:'Kites need water. Mind the beach',rider:'You ran into another rider',thing:'You ran into something',thrown:'This kite is far too big for the wind. Take a smaller one'};
  // ---------- what a new player hears, once and only when it fits. Kept in the browser
  const seen=store.get('seen',{}),once=(k,text,secs)=>{if(seen[k]||G.toast>0||!+S.tips)return;seen[k]=1;store.set('seen',seen);toast(text,secs);G.hint=G.time+7};
  $('coachSkip').onclick=()=>{const L=G.lesson;if(!L)return;L.skip();store.set('lesson',L.over?0:L.at);if(L.over){G.me.school=null;card(null)}};
  const teach=m=>{if(G.lesson||G.time<G.hint||G.cam===4)return;if(m.mode==='walk'&&m.can?.hop&&!m.lost&&!m.kd&&m.t>5)once('beachjump',real()?'Jump start: fly the kite to one side and stand still.\nSend it up quickly, and pull both ends in when it is overhead':'Jump start: stand still here, hold JUMP and let go\nwhen the button lights up',5.5);if(m.mode==='ride'&&m.speed>6&&G.time>9)once('stay','Let go: the kite stays there and keeps pulling\nBoth thumbs down: more power',4);if(real()&&m.mode==='ride'&&m.speed>5&&G.time>6&&G.stick.y>.6)once('lock','Pull the board stick past its rim and let go:\nit stays there till you touch it again',4);if(m.mode==='ride'&&m.speed>6.5&&G.time>14)once('stick','The small stick is your board. Down: lean back for power\nSideways: turn it. Up: flat board, downwind',5);if(m.mode==='ride'&&m.speed>7&&G.time>24&&!G.high)once('jump','To jump: fly the kite up fast,\nthen pull both thumbs down when it is overhead',5);if(m.mode==='ride'&&G.time>60)once('beach','You can ride right up to a beach,\nstep off, walk along and launch somewhere else',4.5);if(m.mode==='air'&&m.y>1.5)once('trick','Hold the board stick down: back flip\nLet go before you are round',2.4)};
  // ---------- one picture's worth of riding
  const step=dt=>{if(G.quad)return pilot(dt);if(G.ski)return drive(dt);if(G.tow)return pulled(dt);const m=G.me;bar.dig=G.edge?m.side:0;const b=bar.step(dt);G.time+=dt;G.fast=Math.max(G.fast,m.speed||0);G.dist+=(m.speed||0)*dt;
    {const t=G.trail,l=t[t.length-1],d=l?Math.hypot(m.X-l[0],m.Z-l[1]):99;if(d>12){t.push([m.X,m.Z,d>60]);if(t.length>900)t.splice(0,300)}}   // where he has been, for the dial
    // the bar steers him along the wind's side; the board's edge, turned to where the wind comes from, takes him up
    let x=b.steer,y=b.edge*m.side,pow=b.sheet;
    if(real()){const has=(...c)=>c.some(q=>bar.keys.has(q))?1:0,more=has('s','arrowdown')-has('w','arrowup');if(m.released)grips.cancel();grips.step(dt);if(more){grips.sheet=clamp(grips.sheet+more*dt*1.3,0,1);grips.held=true}
      if(Math.abs(x)<.03)x=grips.steer;pow=m.released?0:grips.sheet;
      // help keeps the edge in, so that he does not lose ground; in the water it leans towards the board
      if(locks!==m){locks=m;boardLock.clear();boardLock.side=m.side;G.stick.x=G.stick.y=0;showStick()}
      if(m.side!==boardLock.side){boardLock.side=m.side;boardLock.mirror();if(boardLock.locked){G.stick.x=-G.stick.x;showStick()}}
      if(boardLock.watch(m,dt)){G.stick.x=G.stick.y=0;showStick()}
      const push=G.stick,lean=bar.keys.has('shift')?1:bar.keys.has('f')?-1:push.y;m.in.lean=lean;if(Math.abs(y)<.05)y=push.x*m.side||(lean?0:m.easy&&!m.school?m.lost?clamp(-((m.lost.X-m.X)*Math.sin(kites.wind[0])-(m.lost.Z-m.Z)*Math.cos(kites.wind[0]))/6,-.6,1):m.speed>4&&grips.steer*m.side<.3?.15:0:0);drawBar();teach(m)}
    // on foot the board's stick walks him, up is away from the camera
    if(m.mode==='walk'){const K=c=>bar.keys.has('arrow'+c)?1:0,keys=[K('right')-K('left'),K('down')-K('up')],any=keys[0]||keys[1];if(any&&real()){x=grips.steer;pow=m.released?0:grips.sheet}
      const[a,c]=any?keys:real()?[G.stick.x,G.stick.y]:[b.steer,-b.edge],s=Math.sin(eye.yaw),q=Math.cos(eye.yaw);m.in.walk=[q*a-s*c,s*a+q*c]}
    Object.assign(m.in,{x,y,pow,jump:b.jump,real:real(),off:real()?grips.open:null,mid:real()&&grips.mid,at:!real()?null:$('trimBtn').classList.contains('held')?'trim':$('releaseBtn').classList.contains('pushed')?'loop':null,aside:real()?grips.aside+grips.steer*.4:b.steer*.4});
    // in the air the push of the board's stick turns the body, once the stick has been in the middle (rider.js, turning).
    {const p=G.stick,push=Math.hypot(p.x,p.y);if(m.mode!=='air')G.armed=false;else if(push<.35)G.armed=true;const k=real()&&G.armed&&!(boardLock.locked&&!boardLock.held)?1:0;m.in.trim=real()?G.trim:0;m.in.roll=-p.y*k;m.in.spin=p.x*k;}
    if(real())board(m.lost||m.mode==='walk'?null:m.deck,kites.wind[0]);
    if(!kites.inside){const lies=m.kd||m.released,r=real();hand.step(dt,{sheet:r?grips.sheet:b.sheet,steer:m.released?0:x,aside:r?grips.aside:0,held:r?grips.count:b.steer?1:0,kite:lies?0:Math.sin(m.ka||0),pull:lies?0:m.E||0,rough:clamp((m.speed||0)/10)},r?{turn:m.barTurn||0,top:46,trim:G.trim,slack:lies?1:0}:{turn:m.barTurn||0,top:52,travel:30,slack:lies?1:0})}
    for(const e of m.ev.splice(0)){if(e.k==='upper'||e.k==='launch'||e.k==='relaunch')sound.gear('up',{side:kiteAt(m)});else if(e.k==='kitedown'&&e.why!=='flown')sound.gear('flap',{side:kiteAt(m),k:.7});
      if(e.k==='nojump'){toast(e.why==='side'?`Fly the kite to the ${e.side>0?'right':'left'}: the water is on that side`:NOJUMP[e.why]||NOJUMP.far,3);continue}
      if(e.k==='wave')sound.wave(e.hit*clamp(ears.info.close??1,.3,1));else if(e.k==='kitehit')sound.gear('hit',{side:kiteAt(m),k:clamp(ears.info.close??1,.3,1)});else if(e.k==='snatch')sound.splash(.9);else if(e.k==='plop'){sound.splash(e.sink*.9);if(e.height>.8){pop(e.height>2.5?'Lofted!':'Tea-bagged!',e.height.toFixed(1)+' m out of the water',1.8);once('lofted','The bar in and the kite swung overhead pull you out of the water\nLet the bar out and you drop back in',4)}}else if(e.k==='lift')sound.splash(.7);else if(e.k==='edge')note('Turning back');else if(e.k==='upper'&&!+S.tips)toast(`Now the ${e.side>0?'right':'left'} end: steer it up`,2.4);else if(SAY[e.k])toast(...SAY[e.k]);
      else if(e.k==='off'){offerOff();if(!seen.jump){seen.jump=1;store.set('seen',seen)}if(e.perfect)note('Perfect take-off','good',1);else if(e.pop>1.1)note('Sharp pop','good',1);else if(e.pop<.75)note('Soft pop: flick faster','warning',1.4)}
      else if(e.k==='kitedown'){if(e.why==='calm')toast('Too little wind here: the kite came down',2.6);else if(e.why==='stall')toast('Held in too long: the kite stalled and fell back\nLet the bar out sooner',3);else if(e.why==='slack')toast('The lines went slack and the kite fell out of the sky\nDo not ride at it: edge away',3);else if(e.why==='flown')toast('The kite sank into the water\nHold it up with a little pull on the upper end',3)}
      else if(e.k==='lost'){sound.gear('board');toast('Your board floats away. Fly the kite to its side: it drags you there',4)}else if(e.k==='board')toast('You have the board. Fly the kite to one side to start',2.6);else if(e.k==='boardback')toast('Your board is back. Fly the kite to one side to start',2.4)
      else if(e.k==='rescue'){ride({course:!!G.course,lesson:!!G.lesson,keep:true,said:'A boat brought you back to the wind'});return}
      else if(e.k==='untwist'){sound.gear('board');once('twist','Your lines are twisted from the turn\nHe spins the bar to clear them',3.2)}else if(e.k==='trick')pop(e.name+'!','',1);else if(e.k==='slid'){G.pts+=e.pts;scored(e.pts);pop(e.name+'!','+'+e.pts+' · '+e.secs.toFixed(1)+' s',2)}else if(e.k==='wipe'){landed(e);pop(e.sink>7?'Slam!':'Splash!',(e.why==='hard'&&real()?'Too hard. Fly the kite forward just before you land':WHY[e.why])||'',2.4);sound.splash(e.sink)}
      else if(e.k==='land'){landed(e);G.pts+=e.pts;scored(e.pts);G.high=Math.max(G.high,e.height);if(e.height>G.top){G.top=e.height;store.set('high',e.height)}sound.land(e.sink,e.height);const best=e.pts>G.best&&e.pts>=40;if(best){G.best=e.pts;store.set('best',e.pts)}
        if(e.tricks.length||e.height>1.5)pop('+'+e.pts+(best?'  New best!':''),[e.rough?'Rough landing, half points':e.soft?'Soft landing':'',e.tricks.join(' + '),e.height.toFixed(1)+' m high',e.secs.toFixed(1)+' s'].filter(Boolean).join(' · '),2.6);const t=+S.tips&&tip(e,real());if(t)toast(t,3)}}
    // the lesson; and in a free ride the same teacher helps when the kite is in the water or the board is gone
    const L=G.lesson,w0=kites.wind[0];if(L&&!L.over){L.step(dt,m,w0,rules);const did=L.take();if(did){store.set('lesson',L.over?0:L.at);pop('Well done!',did,1.8);if(L.over){m.school=null;m.easy=!!+S.easy;toast('You can kite now! Ride on as long as you like',5)}}card(L.over?null:L.hint)}
    else card(!+S.tips||m.released?null:m.kd&&m.mode!=='wipe'?relaunchHint(m):m.lost&&m.mode==='sit'?dragHint(m,w0):null);
    const C=G.course,hit=C?.step(dt,m);if(hit){sound.splash(1);if(hit==='buoy')pop(`Buoy ${C.next} of ${C.buoys.length}`,'',1);else{const was=store.get('course',0),best=!was||C.time<was;if(best)store.set('course',C.time);pop('Finished in '+clock(C.time),best?'Your best time':'Your best is '+clock(was),4)}}
    // gusts and holes: against the mean of the last half minute
    const w=kites.wind[1];G.mean+=(w-G.mean)*Math.min(1,dt/30);G.gust-=dt;if(G.gust<0&&m.speed>3){if(w>G.mean*1.2){G.gust=16;note('Gust!'+(m.easy?'':' Push the bar up'),'warning',2)}else if(w<G.mean*.76&&G.lee>=.8){G.gust=16;note('The wind drops','',2)}}
    G.noteFor-=dt;if((G.hud-=dt)<=0){G.hud=.08;hud()}};
  // behind his back with the wind, turned a little to where he goes, so that the kite is in the picture
  const eyes=()=>{const was=kites.inside;kites.inside=G.cam===0&&!!(G.me||G.ski||G.tow)?.eye&&mode!=='menu'&&mode!=='fly'&&mode!=='replay';if(was!==kites.inside)$('stage').classList.toggle('eyes',kites.inside)};
  // the kite, seen from outside: where it is now
  const kiteOf=m=>{const D=G.soft||m.D||[0,1,0],L=m.line||22;return[m.X+D[0]*L,m.y+1.2+D[1]*L,m.Z+D[2]*L]},wide=()=>world.cam.aspect||view.clientWidth/Math.max(1,view.clientHeight);
  const kiteAt=m=>m.D?Math.sin(Math.atan2(m.D[0],-m.D[2])-eye.yaw):0;   // to which side of the picture the kite stands, for its sounds
  const camera=dt=>{if(G.quad)return onboard(dt);if(G.ski)return chase(G.ski,dt);if(G.tow)return follow(dt);const m=G.me;if(!m)return;const l=lens();if(sky.size)G.rest=0;else G.rest=(G.rest||0)+dt;if(S.look==='back'&&(m.mode!=='walk'||G.cam===3)&&G.rest>(G.cam===3?ABOVE.rest:3)&&(real()||!fingers.size))l.settle(dt);   // three seconds to look about, then it goes back behind him
    if((G.lens-=dt)<=0&&!$('lens').hidden)$('lens').hidden=true;if(kites.inside){inside(m,dt);
      // from a roll straight into the water his head would snap round in one picture: what is left of the jump fades out
      const J=G.snap=G.snap||{o:[0,0,0],was:null},now=[eye.yaw,eye.pitch,eye.roll||0],turn=a=>Math.atan2(Math.sin(a),Math.cos(a));if(G.freshEyes!==kites.inside){J.was=null;J.o=[0,0,0]}G.freshEyes=kites.inside;
      if(J.was&&J.mode==='air'&&m.mode!=='air')J.o=now.map((v,i)=>{const d=turn(J.was[i]-v);return Math.abs(d)>.25?d:0});else if(dt)J.o=J.o.map(v=>v*Math.exp(-dt*5));
      J.mode=m.mode;eye.yaw+=J.o[0];eye.pitch+=J.o[1];eye.roll=(eye.roll||0)+J.o[2];J.was=[eye.yaw,eye.pitch,eye.roll];return}G.freshEyes=false;eye.roll=eye.near=0;if(G.cam===4)return above(m,dt);if(G.cam===3)return fixed(m,dt);
    const q=k=>G.fresh?1:Math.min(1,dt*k),C=CAMS[['behind','side','behind','above','behind','close'][G.cam]];G.side+=(m.side-G.side)*q(1.5);G.look=G.side*(1-(G.low=(G.low||0)+((m.kd?.8:0)-(G.low||0))*q(1.2)));G.up+=((m.mode==='air'?m.y:0)-G.up)*q(2.5);
    const c=C.steady,to=+S.follow?calmly(m,C):0,k=G.calm=G.fresh||G.calm===undefined?to:G.calm+clamp(to-G.calm,-dt*.7,dt*.7),s=k*k*(3-2*k),mix=(a,b)=>c?a+(b-a)*s:a;   // straight behind him, or looking for the kite: over in a second and a half
    const W=kites.wind[0],still=W+G.look*C.turn;let head=still;G.arc=G.arc||{a:NaN,v:0};
    if(+S.follow){if(m.mode!=='walk')head=W+swing(G.arc,m,W,dt,{lag:C.lag*(1-s),fresh:G.fresh,down:G.look*C.turn});
      else{const to=way(m,still,G.look,C.lag)-W,a=G.arc.a;G.arc.a=G.fresh||!Number.isFinite(a)?to:a+Math.atan2(Math.sin(to-a),Math.cos(to-a))*q(2);G.arc.v=0;head=W+G.arc.a}}   // on foot he may go any way round
    G.airy=G.fresh?0:(G.airy||0)+clamp((m.mode==='air'||m.mode==='load'&&m.load>.25?1:0)-(G.airy||0),-dt*.8,dt*1.5);const high=G.airy*G.airy*(3-2*G.airy);   // jumping, the calm cameras go back and look up: he lands by the kite
    {const D=m.D||[0,1,0],k=q(3);G.soft=G.fresh||!G.soft?[...D]:G.soft.map((v,i)=>v+(D[i]-v)*k)}   // the kite as the cameras follow it, a little late: they do not nod with every move of it
    G.hand=G.hand||{};const own=+S.follow?mirror(G.hand,m,W,dt,G.fresh):1;G.mirror=own<0?-1:1;
    stand(m,l,head+l.yaw*(1-own),mix(C.far,c?.far)*(1+(c?.air||0)*s*high)+G.up*(G.cam===5?0:.12),mix(C.el,c?.el),q,c?{calm:s,tilt:c.tilt+(1-c.tilt)*high,low:mix(.24,c.low)}:C)};
  // ABOVE: see camera.js. The same picture both ways, one the mirror of the other
  const fixed=(m,dt)=>{const q=k=>G.fresh?1:1-Math.exp(-dt*k),l=lens(),W=kites.wind[0],near=a=>Math.atan2(Math.sin(a),Math.cos(a)),D=m.D||[0,1,0],L=m.line||22;G.north=G.fresh||G.north===undefined?W:G.north+near(W-G.north)*q(.12);
    const turn=+S.follow?aboveTurn(G.over=G.over||{a:NaN,v:0},m,W,dt,G.fresh):mirror(G.hand=G.hand||{},m,W,dt,G.fresh)*ABOVE.lead,h=G.north+turn-l.yaw,el=clamp(ABOVE.el+l.pitch,.06,1.45),far=aboveFar(wide())/l.zoom,to=aboveSlide(h,[D[0]*L,D[1]*L,D[2]*L],far,wide(),el);G.slide=G.fresh||G.slide===undefined?to:G.slide+(to-G.slide)*q(ABOVE.slide);
    G.soft=null;G.k=1;G.head=h;const e=aboveEye({rider:[m.X,m.y+1,m.Z],heading:h,slide:G.slide,far,el}),low=Math.max(world.height(e.X,e.Z)+.5,world.at(e.X,e.Z).y+1.2);e.Y=G.fresh?Math.max(low,e.Y):Math.max(low-.3,eye.Y+(Math.max(low,e.Y)-eye.Y)*q(8));Object.assign(eye,e);G.fov=e.fov;G.fresh=false};
  // turned and zoomed as the fingers asked, drawn back as far as the kite needs, and never under water. Looked round far, it is about the rider
  const stand=(m,l,heading,far,el,q,{both=1,low:drop,calm=0,tilt=1}={})=>{const o={calm,tilt,heading:heading-l.yaw,far,el:clamp(el+l.pitch-(G.cam===4?0:G.up*.02),.03,1.5),aspect:wide(),rider:[m.X,m.y+1,m.Z],kite:kiteOf(m),zoom:l.zoom,low:drop,both:both*(1-clamp((Math.abs(l.yaw)-.6)/.7,0,1))},f=frameOf(o);if(calm){f.k+=(1-f.k)*calm;f.fov+=(68-f.fov)*calm}
    const draw=q(f.k>G.k?5:1.4);G.k+=(f.k-G.k)*draw;if(G.fresh)G.k=f.k;G.fov=G.fresh?f.fov:G.fov+(f.fov-G.fov)*draw;G.head=G.fresh?o.heading:G.head+Math.atan2(Math.sin(o.heading-G.head),Math.cos(o.heading-G.head))*q(9);
    const r=far*G.k/l.zoom,h=Math.cos(o.el)*r;eye.X=m.X-Math.sin(G.head)*h;eye.Z=m.Z+Math.cos(G.head)*h;const low=Math.max(world.height(eye.X,eye.Z)+.5,world.at(eye.X,eye.Z).y+1.2),Y=Math.max(low,m.y+1+Math.sin(o.el)*r);eye.Y=G.fresh?Y:Math.max(low-.3,eye.Y+(Y-eye.Y)*q(6));
    eye.fov=G.fov;aim(eye,{...o,both:o.both*(1-clamp((l.zoom-1.15)/.65,0,1))});G.fresh=false};
  // THE DRONE. It circles him slowly, comes close, climbs until it looks straight down on the lagoon, and draws back until the islands are in the picture. One round takes a minute. A finger turns it
  const drone=()=>$('stage').classList.toggle('drone',G.cam===4);
  const SHOTS=[[15,4.5],[24,11],[40,30],[20,66],[62,34],[95,24],[44,8],[22,2.6]],ease=t=>t*t*(3-2*t);   // metres away, metres up
  const shot=t=>{const n=SHOTS.length,k=(t/8)%n,i=k|0,f=ease(k-i),a=SHOTS[i],b=SHOTS[(i+1)%n];return a.map((v,j)=>v+(b[j]-v)*f)};
  const above=(m,dt)=>{const q=k=>G.fresh?1:1-Math.exp(-dt*k);G.fly+=dt;const[d,h]=shot(G.fly);G.up+=(m.y-G.up)*q(2);const still=kites.wind[0]+Math.PI*.12;G.soft=null;stand(m,lens(),still+G.fly*.105,Math.hypot(d,h),Math.atan2(h,d),q)};
  // behind the jet ski: it follows the way it runs, a little late, and sees wider the faster it goes. The six cameras are the same as with the kite
  const chase=(m,dt)=>{const l=lens(),q=k=>G.fresh?1:1-Math.exp(-dt*k),near=a=>Math.atan2(Math.sin(a),Math.cos(a)),tall=scr.upright;if(S.look==='back'&&!sky.size&&(real()||!fingers.size))l.settle(dt);if((G.lens-=dt)<=0&&!$('lens').hidden)$('lens').hidden=true;
    const to=+S.follow?m.h:kites.wind[0];G.back=G.fresh?to:G.back+near(to-G.back)*q(m.u<-.5?.6:2.6);const fast=clamp(m.speed/28,0,1);
    if(G.cam===0&&m.eye){const b=m.fore??-.24;G.gaze=G.fresh?m.h:G.gaze+near(m.h+m.turn*.045-G.gaze)*q(22);const w=-Math.sin(m.roll)*1.15;eye.X=m.eye[0]+Math.sin(G.gaze)*b+Math.cos(G.gaze)*w;eye.Y=Math.max(m.eye[1]+.10,world.height(m.eye[0],m.eye[2])+.4);eye.Z=m.eye[2]-Math.cos(G.gaze)*b+Math.sin(G.gaze)*w;eye.yaw=G.gaze-l.yaw;G.nod+=((tall?-.38:-.35)+m.pitch*.45-G.nod)*q(6);eye.pitch=clamp(G.nod+l.pitch,-1.45,1.45);G.roll+=((calm?0:m.roll*.75)-G.roll)*q(6);eye.roll=G.roll;eye.near=.08;eye.fov=clamp(2*Math.atan(Math.tan((tall?44:37)/57.3)/l.zoom)*57.3,30,120);G.fresh=false;return}
    eye.roll=eye.near=0;const me=[m.X,m.y+1,m.Z],C=[0,{far:7.4,el:.10,turn:1.25},{far:7.2,el:.21,turn:0},{far:19,el:.62,turn:0},0,{far:4.7,el:.20,turn:.55}][G.cam];let far,el,head;
    if(C)({far,el}=C),far*=1+.16*fast,head=G.back+C.turn;else{G.fly+=dt;const[d,h]=shot(G.fly);far=Math.hypot(d,h);el=Math.atan2(h,d);head=G.back0??=G.back;head+=G.fly*.105}
    head-=l.yaw;el=clamp(el+l.pitch,.03,1.5);const r=far/l.zoom,h=Math.cos(el)*r,fov=(tall?66:58)+(C?12*fast:0);G.fov=G.fresh?fov:G.fov+(fov-G.fov)*q(3);eye.X=m.X-Math.sin(head)*h;eye.Z=m.Z+Math.cos(head)*h;const low=Math.max(world.height(eye.X,eye.Z)+.45,world.at(eye.X,eye.Z).y+1.2),Y=Math.max(low,m.y+1+Math.sin(el)*r);eye.Y=G.fresh?Y:Math.max(low,eye.Y+(Y-eye.Y)*q(7));eye.fov=G.fov;aim(eye,{aspect:wide(),rider:me,kite:me,both:0,low:tall?.20:.26});G.fresh=false};
  // through his own eyes: towards the kite and where he goes, the bar in his hands below. In flips and spins the picture goes round with him, unless the device asks for less motion
  const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
  const inside=(m,dt)=>{const l=lens(),q=k=>G.fresh?1:Math.min(1,dt*k),tall=scr.upright,air=m.mode==='air',near=a=>Math.atan2(Math.sin(a),Math.cos(a)),wind=kites.wind[0],up=Math.asin(clamp(m.D[1],-1,1)),
      ahead=m.kd?0:+S.follow?clamp(near(way(m,wind,0,0)-wind),-1.4,1.4):m.side*.80*Math.min(1,(m.speed||0)/5),kite=m.mode==='wipe'?m.side*.5:m.kd?near(Math.atan2(m.D[0],-m.D[2])-wind):Math.atan2(m.D[0]*Math.cos(wind)+m.D[2]*Math.sin(wind),.31),part=m.kd?.8:air?.92:.6;
    // half as wide as the picture sees: the kite does not leave it to the side
    const half=Math.atan(Math.tan(eye.fov/114.6)*wide())*.62,mid=ahead+(kite-ahead)*part,foot=m.mode==='walk'&&!m.kd,aimAt=foot?m.walkH:wind+clamp(mid,kite-half*(+S.follow?1.35:1),kite+half*(+S.follow?1.35:1));G.gaze+=clamp(near(aimAt-G.gaze)*q(air?5:foot?1.2:2.4),-dt*2.2,dt*2.2);   // on foot he looks where he walks
    const back=air?0:Math.max(0,m.lb||0)*Math.min(1,(m.speed||0)/6),rest=(tall?.02:-.04)-(m.swim||0)*.22-back*.12,over=foot?-1:up-(tall?.72-.32*clamp((kite-mid)/.12,0,1):.50);G.nod+=(clamp(Math.max(rest,over),rest,.62)-G.nod)*q(4);G.roll+=((air?0:m.side*Math.min(1,(m.speed||0)/9)*.03+m.side*back*.03+clamp((m.od||0)*.08,-.10,.10))-G.roll)*q(4);
    const b=tall?.15:.12;eye.X=m.eye[0]-Math.sin(G.gaze)*b;eye.Y=Math.max(m.eye[1]+(tall?.08:.03),world.height(eye.X,eye.Z)+.25);eye.Z=m.eye[2]+Math.cos(G.gaze)*b;eye.yaw=G.gaze-l.yaw-(calm||!air?0:m.ry);eye.pitch=clamp(G.nod+l.pitch,-1.45,1.45)-(calm||!air?0:m.rx);eye.roll=G.roll;eye.near=.1;
    eye.fov=clamp(2*Math.atan(Math.tan((tall?52:39)/57.3)/l.zoom)*57.3,30,125);G.fresh=false};
  // behind the start screen: one of the others rides, in the free part of the picture
  const watch=dt=>{eye.roll=eye.near=0;const tall=scr.upright,q=film(G.film+=dt,tall?.30:.10);eye.X=q.X;eye.Y=q.Y;eye.Z=q.Z;eye.yaw=q.yaw;eye.pitch=q.pitch;eye.fov=tall?72:54;dark(q.dark);G.fresh=false};
  // the cuts between the drone's shots go through a short dark
  let shade=-1;const dark=v=>{v=Math.round(v*50)/50;if(v!==shade)$('veil').style.opacity=shade=v};
  // for the dial (map.js): where the kite stands on its clock, how deep in the wind, and how hard it pulls
  // in the rider's view the release lies on the loop he sees at his harness. Where that is out of the picture or under the stick, a drawn one stands at its usual place
  const reach=()=>{const m=G.me;if(!real()||!m)return;const rel=$('releaseBtn'),tb=$('trimBtn'),s=$('stick'),o=s.offsetParent,W=view.clientWidth,H=view.clientHeight;
    const put=(b,at,low)=>{let on=!!at;if(at){const v=world.cam.position.clone().set(...at).project(world.cam),x=(v.x+1)/2*W,y=(1-v.y)/2*H,l=s.offsetLeft+o.offsetLeft,t=s.offsetTop+o.offsetTop;on=v.z<1&&x>34&&x<W-34&&y>H*low&&y<H-30&&!(x>l-34&&x<l+s.offsetWidth+34&&y>t-30);if(on)spotted(b,x-o.offsetLeft,y-o.offsetTop)}if(b.classList.contains('seen')!==on)b.classList.toggle('seen',on);return on};
    const spotted=(b,x,y)=>{b.style.setProperty('--lx',x.toFixed(1)+'px');b.style.setProperty('--ly',y.toFixed(1)+'px')},along=d=>m.loopAt.map((v,i)=>v+m.D[i]*d);
    if(kites.inside&&m.loopAt){put(rel,along(.12),.55);put(tb,along(.62),.34)}
    else{put(rel);tb.classList.add('seen');const c=$('barControl'),k=c.offsetHeight/187;if(hand.cleat)spotted(tb,c.offsetLeft+(hand.cleat[0]+4)*k,c.offsetTop+(hand.cleat[1]+14+G.trim*10)*k)}};
  const kiteNow=m=>!m||!+S.dome?null:{ka:m.kd?(m.kds||m.side)*1.5*clamp((m.kdp||0)/.84,.05,1):m.ka||0,low:m.kd?0:m.dash||0,down:!!m.kd||m.released,pull:(m.E||0)*(.5+.75*(m.dash||0)+.2*(m.ten||0))/1.15};
  function hud(){const m=G.me;if(!m)return;const[to,spd]=kites.wind,air=m.mode==='air',C=G.course,put=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t};
    put('speed',String(Math.round((m.speed||0)*3.6)));$('speedFill').style.width=clamp((m.speed||0)/16*100,0,100)+'%';$('speedTop').style.left=clamp(G.fast/16*100,0,100)+'%';put('soFar',clock(C?C.time:G.time));put('distance',G.dist<1000?Math.round(G.dist/10)*10+' m':(G.dist/1000).toFixed(1)+' km');put('wind',String(Math.round(spd/KNOT)));$('windArrow').style.transform=`rotate(${(to-eye.yaw)*57.3}deg)`;put('high',G.high.toFixed(1));
    put('modeLabel',C?'BUOYS':'POINTS');put('points',C?`${C.next} / ${C.buoys.length}`:String(G.pts));put('time',clock(C?C.time:G.time));
    const[text,level]=G.noteFor>0?[G.note,G.level]:m.released?['Kite released','danger']:m.kd?[m.mode==='walk'?'Kite on the ground':'Kite in the water','warning']:m.mode==='walk'?m.lost?['Get your board','']:m.load>0||m.sent?m.ready?[real()?'Pull both ends now':'Let go now','good']:['Kite climbing','']:m.can?.hop&&m.prep>.5?[real()?'Send the kite up, then bar in':'Hold JUMP, then let go','good']:['On the beach','']:m.mode==='wipe'?['Crashed','warning']:air?m.cue?[real()?'Fly it forward now':'Dive now','good']:['In the air','']:m.ten>.8&&!m.sent?['Full power','good']:m.sent&&m.mode==='ride'?m.ready?['Pull both ends now','good']:['Kite climbing','']:m.lost&&m.mode==='sit'?['Get your board','warning']:m.mode==='load'?m.ready?['Let go now','good']:['Kite climbing','']:G.lee<.8?['Island shadow: less wind','warning']:m.mode==='sit'?['Floating: steer the kite','']:m.mode==='off'&&m.stage==='stand'?['Stand up over your heels','']:m.stage==='flat'&&m.speed<8&&m.mode!=='turn'?['Flat board: gain speed','']:C&&!C.done?[`Buoy ${C.next+1}: ${Math.round(Math.hypot(C.buoys[C.next].X-m.X,C.buoys[C.next].Z-m.Z))} m`,'']:b_(m)?['Riding upwind','']:['',''];put_status(text,level);
    {const q=$('boardMark'),l=m.lost;q.hidden=!l;$('boardBtn').hidden=!l||m.mode==='wipe'||G.lesson?.now?.id==='drag';if(l){const W=view.clientWidth,H=view.clientHeight,a=Math.atan2(l.X-eye.X,-(l.Z-eye.Z))-eye.yaw,rel=Math.atan2(Math.sin(a),Math.cos(a)),f=H/2/Math.tan(eye.fov/114.6),d=Math.hypot(l.X-eye.X,l.Z-eye.Z),off=Math.abs(rel)>1.2,x=off?(rel<0?0:W):W/2+Math.tan(rel)*f,y=off?H*.5:H/2+Math.tan(eye.pitch+Math.atan2(eye.Y-l.y,d))*f;
      q.style.left=clamp(x,34,W-34)+'px';q.style.top=clamp(y,H*.24,H*.78)+'px';q.dataset.to=x<34?'left':x>W-34?'right':'';q.lastElementChild.textContent=Math.round(l.gap||0)+' m'}}
    hintNow(m);
    $('stick').style.setProperty('--ten',m.ten||0);$('stick').classList.toggle('full',m.ten>.8);
    $('tricks').hidden=!air||real();const j=$('jumpBtn');j.style.setProperty('--ch',m.mode==='load'||m.mode==='walk'&&m.load>0?m.ch:m.kd?m.kdp:0);j.classList.toggle('now',(m.mode==='load'||m.mode==='walk')&&!!m.ready||air&&!!m.cue);j.classList.toggle('wait',m.mode==='load'&&!m.ready||air&&!m.cue);j.classList.toggle('dive',air);const t=air?'DIVE':m.mode==='load'&&m.ready?'LET GO':'JUMP';if(j.lastElementChild.textContent!==t)j.lastElementChild.textContent=t;$('edgeBtn').classList.toggle('on',G.edge);$('barControl').classList.toggle('much',m.E>1.7)}
  // the trick that can be done now: a small card with words, or a mark on the control to use
  let jumps=0,flying=false;const ARROW={up:'↑',down:'↓',side:'↔',pull:'⇊',loop:'⟳',tap:'◎',double:'◎◎',hold:'◉'};
  const hintNow=m=>{const air=m.mode==='air';if(flying&&!air)jumps++;flying=air;
    const vy=Math.max(0,m.vy||0),g=m.g||4.7,q=S.hints!=='off'&&real()&&!m.lost&&!G.lesson&&G.noteFor<=0?trickHint({mode:m.mode,toeside:Math.abs(m.th||0)>.9,speed:m.speed,sent:!!m.sent,kite:m.ka*m.side,sliding:!!m.glide,
      top:Math.max(m.top||0,(m.y||0)+vy*vy/(2*g)),secs:air?m.t+rules.left(m):0,left:air?rules.left(m):0,done:m.done,n:jumps}):null;
    const icons=S.hints==='icons',c=$('trickChip'),i=$('trickIcon');c.hidden=!q||icons;i.hidden=!q||!icons;if(!q)return;
    if(c.textContent!==q.text)c.textContent=q.text;if(i.textContent!==ARROW[q.go]){i.textContent=ARROW[q.go];i.setAttribute('aria-label',q.text)}
    i.dataset.at=['up','down','side'].includes(q.go)?'stick':q.go==='loop'?'bar':'sky'};
  const b_=m=>m.in.y>.4,put_status=(t,l)=>{const s=$('status');s.hidden=!t;if(s.lastElementChild.textContent!==t)s.lastElementChild.textContent=t;const c='status riding '+l;if(s.className!==c)s.className=c};
  // ---------- maps
  const where=()=>{const m=G.me||G.ski;if(G.quad)return{X:G.quad.X,Z:G.quad.Z,turn:G.quad.h};if(G.ski)return{X:m.X,Z:m.Z,turn:m.h};if(G.tow)return{X:G.tow.X,Z:G.tow.Z,turn:G.tow.h};return{X:m?m.X:eye.X,Z:m?m.Z:eye.Z,turn:m&&m.speed>1?Math.atan2(m.vx,-m.vz):eye.yaw}};
  // ---------- flying around
  const fly=(r,f)=>{eye.X=clamp(eye.X+Math.sin(eye.yaw)*f+Math.cos(eye.yaw)*r,BOUNDS.X0,BOUNDS.X1);eye.Z=clamp(eye.Z-Math.cos(eye.yaw)*f+Math.sin(eye.yaw)*r,BOUNDS.Z0,BOUNDS.Z1)};
  // the tour round Funadhoo, until somebody takes over: over the lagoon, along the beach, up to where the reefs show
  const HOME={X:-26820,Z:-217930},tour=dt=>{G.tour+=dt;const t=G.tour,a=.9+t*.05,w=.5-.5*Math.cos(t*.11),d=620+520*w,far=[HOME.X-Math.sin(a)*d*.62,HOME.Z+Math.cos(a)*d*1.35];eye.X=far[0];eye.Z=far[1];eye.Y=Math.max(world.at(eye.X,eye.Z).y+22,26+230*w*w);
    const tx=HOME.X-Math.sin(a)*90-eye.X,tz=HOME.Z+Math.cos(a)*300-eye.Z;eye.yaw=Math.atan2(tx,-tz);eye.pitch=-Math.atan2(eye.Y*.8,Math.hypot(tx,tz));eye.fov=scr.upright?70:52};
  const move=dt=>{if(G.tour!==null&&(fingers.size||keys.size))G.tour=null;if(G.tour!==null)return tour(dt);const v=clamp(eye.Y*1.2,12,900)*(on('ShiftLeft','ShiftRight')?4:1)*dt;fly((on('KeyD','ArrowRight')-on('KeyA','ArrowLeft'))*v,(on('KeyW','ArrowUp')-on('KeyS','ArrowDown'))*v);
    eye.Y=clamp(eye.Y+(on('KeyE')-on('KeyQ'))*v*.7,Math.max(0,world.at(eye.X,eye.Z).y)+1.7,6000)};
  let scout=null,last=performance.now(),n=0,even=1/60,owed=0;
  // one spot from the wind tracker: the kite's own Drone camera, round one of the others
  const scoutShot=dt=>{const m=scout.target();G.cam=4;if(scout.fresh())G.fresh=true;const q=k=>G.fresh?1:1-Math.exp(-dt*k);G.fly+=dt;G.up+=(m.y-G.up)*q(2);stand(m,lens(),kites.wind[0]+Math.PI*.12,120,.8,q)};   // the Drone angle, high over the chosen spot
  // what the sound needs to know of him, and from where it is heard: audio/ears.js
  const ears=createEars({world,sound,wind:()=>kites.wind,near:world.near});let rated=0;
  const hear=(paused,dt=0)=>{const look=mode==='fly'||mode==='scout';ears.step(dt,{G,eye,inside:kites.inside,people:others(),paused:paused&&!look,look,swell:day.sea?.m??1.2,birds:world.birds?.birds.list});
    if((rated+=dt)>1){const was=chooser.now;chooser.step(rated,world.half?60:world.speed().rate);rated=0;if(was!==chooser.now)desk.use()}};
  const frame=now=>{requestAnimationFrame(frame);if(gauging||world.half&&now-last<29)return;const real=(now-last)/1000;last=now;if(real<.5&&mode!=='wait'&&mode!=='pause')world.pace(real);
    // pictures come a little early or late; the game goes on in even steps and makes up for it slowly
    let dt;if(real>.12){dt=.05;owed=0}else{even+=(real-even)*.1;owed+=real-even;dt=clamp(even+owed*.15,0,.05);owed=clamp(owed-(dt-even),-.05,.05)}
    if(DEV&&mode==='ride')dt=DEV.time(dt);if(mode==='ride'){if(dt)step(dt)}else if(mode==='fly')move(dt);else if(mode==='scout')scoutShot(dt);else if(mode==='replay')replayStep(dt);if(offer_&&mode==='ride'&&(offer_-=dt)<=0)offerOff();
    if(G.pop>0&&(G.pop-=dt)<=0)$('pop').hidden=true;if(G.toast>0&&(G.toast-=dt)<=0){$('toast').classList.remove('visible');seat()}
    // first everybody moves, then the camera goes to where they are now. The other way round it hangs a step behind, and with uneven steps the bar shakes before his eyes
    const go=mode==='pause'||mode==='wait'?0:dt;eyes();world.setTide(tideNow());together(dt);world.step(go);if(mode==='menu')watch(dt);else{dark(0);if(mode==='ride'){camera(dt);lens().shift(eye)}else if(mode==='replay')replayEye()}
    world.buoys.step(world.time,G.course?.next??0);world.look(DEV?DEV.eye(eye):eye);world.render(go);DEV?.after();scout?.draw(go);markAll();if(mode==='ride')reach();if(mode==='ride'&&!(n++%(world.half?1:2)))G.quad?maps.mini(mini,{...where(),up:eye.yaw,people:others()},[G.quad.home],0,[G.day.from+Math.PI,G.day.ms]):G.ski?maps.mini(mini,{...where(),up:eye.yaw,people:others()},G.next?[G.next]:[],0,kites.wind):G.tow?maps.mini(mini,{...where(),up:eye.yaw,people:others()},[],0,kites.wind):maps.mini(mini,where(),G.course?.buoys??(live?crowd.filter(p=>p.kind!=='menu'):undefined),G.course?G.course.next:live?-1:undefined,kites.wind,kiteNow(G.me),G.trail,G.day?.from??null);
    hear(mode!=='ride',dt);if((G.ski||G.tow)&&mode!=='ride')sound.engine(0,false);if(G.quad&&mode!=='ride')sound.props(0,false)};
  globalThis.KITE={get live(){return live},goOnline,offline,get mode(){return mode},explore,takeOff,flightMode,thumbs,finds,world,eye,G,go,bar,grips,ride,panel,frame,menu,charts,settings:S};DEV=dev?.start(globalThis.KITE);globalThis.KITE.sound=sound;globalThis.KITE.ears=ears;if(new URLSearchParams(location.search).has('sounds'))import('./audio/meter.js').then(m=>m.createMeter({sound,ears,rate:()=>world.speed()}));
  createAddHome({card:$('addCard'),panel:$('addPanel'),row:$('addRow'),open:from=>panel('addPanel',from?[from]:[]),store});
  go('menu');requestAnimationFrame(frame);
  // the first pictures and the riders come behind the loading screen
  LOADING.say('Pumping up the kites');for(let i=0;i<40&&!kites.riders.length;i++){LOADING.set(.9+i*.0025);await new Promise(r=>setTimeout(r,100))}
  LOADING.done();
  // asked for by the wind tracker: its wind and place are for this visit only, not saved
  const asked=spotAsk(location.search);
  if(asked){   // the wind tracker: the sea is set to the forecast hour in hand, and nothing of it is kept
    $('tap').click();
    scout=createSpotView(asked,{world,stage:$('stage'),lens:()=>lenses[4],apply:({hour,...w})=>{Object.assign(S,w,{gusts:1});world.setSun(hour);pick()}});mode='scout';G.fresh=true;$('hud').hidden=true}
}catch(e){console.error(e);LOADING.fail('The world could not be started on this device: '+e.message)}
