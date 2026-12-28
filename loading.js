// The loading screen. A plain script, so that it runs before the world's modules have arrived. globalThis.LOADING is what main.js tells how far it is.
{const $=id=>document.getElementById(id),box=$('load'),stage=$('loadText'),tip=$('tip'),again=$('again'),BYTES=+box.dataset.bytes;
  const TIPS=['Let go of JUMP when it turns green.','A flip takes 1.3 seconds. Jump high enough first.','Dive the kite before landing and you come down softly.','Behind an island the wind is weaker.','Kite loops pull you down before they lift you. Start them high.','You cannot ride straight into the wind. Zigzag.','Strong wind wants a small kite, light wind a big one.'];
  let shown=0,timer=0,hide=0,n=Math.floor(Math.random()*TIPS.length);
  const set=f=>{shown=Math.max(shown,Math.min(1,f));box.style.setProperty('--f',shown);const p=Math.round(shown*100);stage.lastElementChild.textContent=p+'%';stage.setAttribute('aria-valuenow',p)};
  const say=t=>stage.firstElementChild.textContent=t;
  // what has arrived of the files; the last tenth is the graphics card's work, which main.js reports
  const count=()=>set(.9*Math.min(1,performance.getEntriesByType('resource').reduce((a,e)=>a+(e.decodedBodySize||0),0)/BYTES));
  // under the title stands the tagline at the start, and a tip before each ride
  const open=(text,line=TIPS[++n%TIPS.length])=>{clearInterval(timer);clearTimeout(hide);shown=0;say(text);set(0);tip.textContent=line;again.hidden=true;stage.hidden=false;box.hidden=false;box.classList.remove('gone')};
  const done=()=>{clearInterval(timer);set(1);box.classList.add('gone');hide=setTimeout(()=>box.hidden=true,THEME.speeds.fade*1000+100)};
  const fail=text=>{clearInterval(timer);clearTimeout(hide);box.classList.remove('gone');box.hidden=false;stage.hidden=true;tip.textContent=text;again.hidden=false};
  again.onclick=()=>location.reload();for(const r of document.querySelectorAll('.rose'))ROSE.draw(r);for(const h of document.querySelectorAll('.title'))ROSE.title(h);
  globalThis.LOADING={open,done,fail,say,set};
  open('Loading',THEME.tagline);timer=setInterval(count,150);
  // a file of the program itself that did not come
  document.addEventListener('error',e=>{if(e.target.tagName==='SCRIPT')fail('The game could not be loaded. Check your connection.')},true)}
