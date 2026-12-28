// The loading screen. A plain script, so that it runs before the world's modules have arrived. globalThis.LOADING is what main.js tells how far it is.
{const $=id=>document.getElementById(id),box=$('load'),stage=$('loadText'),tip=$('tip'),again=$('again'),tap=$('tap'),BYTES=+box.dataset.bytes,W=THEME.words;
  const TIPS=['Dive the kite before landing and you come down softly.','A flip takes 1.3 seconds. Jump high enough first.','Behind an island the wind is weaker.','Kite loops pull you down before they lift you. Start them high.','You cannot ride straight into the wind. Zigzag.','Strong wind wants a small kite, light wind a big one.','Side-onshore wind is the kindest: it brings you back to the beach.'];
  for(const r of document.querySelectorAll('.dial'))ROSE.dial(r);for(const r of document.querySelectorAll('.logo'))ROSE.logo(r);for(const r of document.querySelectorAll('.compass'))ROSE.compass(r);
  $('loadName').innerHTML=`<small>${THEME.title[0]}</small>${THEME.title[1]}`;$('loadPlace').textContent=THEME.place;$('thaana').textContent=THEME.thaana;tap.firstElementChild.textContent=W.tap;
  // the kite's and the board's lettering is drawn with this font as soon as the world is there
  document.fonts?.load?.('100px Anton');
  const arc=box.querySelector('textPath');let shown=0,timer=0,hide=0,first=true,n=Math.floor(Math.random()*TIPS.length);
  const set=f=>{shown=Math.max(shown,Math.min(1,f));box.style.setProperty('--f',shown);const p=Math.round(shown*100);arc.textContent=`${p}% • ${W.lines.toUpperCase()}`;stage.setAttribute('aria-valuenow',p)};
  const say=t=>stage.textContent=t;
  // what has arrived of the files; the last tenth is the graphics card's work, which main.js reports
  const count=()=>set(.9*Math.min(1,performance.getEntriesByType('resource').reduce((a,e)=>a+(e.decodedBodySize||0),0)/BYTES));
  const open=(text,line=TIPS[++n%TIPS.length])=>{clearInterval(timer);clearTimeout(hide);first=false;shown=0;say(text);set(0);tip.textContent=line;again.hidden=true;tap.hidden=true;stage.hidden=false;box.hidden=false;box.classList.remove('gone','ready')};
  const leave=()=>{box.classList.add('gone');hide=setTimeout(()=>box.hidden=true,THEME.speeds.fade*1000+100)};
  // the first time the player starts the game with a tap, which also lets the browser play sound; before a ride it goes by itself
  const done=()=>{clearInterval(timer);set(1);if(!first)return leave();say(W.ready);box.classList.add('ready');tap.hidden=false;tap.focus({preventScroll:true})};
  tap.onclick=()=>{first=false;leave()};
  const fail=text=>{clearInterval(timer);clearTimeout(hide);box.classList.remove('gone','ready');box.hidden=false;stage.hidden=tap.hidden=true;tip.textContent=text;again.hidden=false};
  again.onclick=()=>location.reload();
  globalThis.LOADING={open,done,fail,say,set};
  open(W.wind,'');first=true;timer=setInterval(count,150);
  // a file of the program itself that did not come
  document.addEventListener('error',e=>{if(e.target.tagName==='SCRIPT')fail('The game could not be loaded. Check your connection.')},true)}
