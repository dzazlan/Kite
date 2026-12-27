// The loading screen. A plain script, so that it runs before the world's modules have arrived. globalThis.LOADING is what main.js tells how far it is.
{const box=document.getElementById('load'),stage=document.getElementById('loadText'),tip=document.getElementById('tip'),again=document.getElementById('again'),BYTES=+box.dataset.bytes;
  const TIPS=['Let go of JUMP when it turns green.','A flip takes 1.3 seconds. Jump high enough first.','Dive the kite before landing and you come down softly.','Behind an island the wind is weaker.','Kite loops pull you down before they lift you. Start them high.','You cannot ride straight into the wind. Zigzag.','Strong wind wants a small kite, light wind a big one.'];
  let shown=0,timer=0,hide=0,n=Math.floor(Math.random()*TIPS.length),since=0;
  const set=f=>{shown=Math.max(shown,Math.min(1,f));box.style.setProperty('--f',shown);const p=Math.round(shown*100);stage.lastElementChild.textContent=p+'%';stage.setAttribute('aria-valuenow',p)};
  const say=t=>stage.firstElementChild.textContent=t;
  // what has arrived of the files; the last tenth is the graphics card's work, which main.js reports
  const count=()=>{const l=performance.getEntriesByType('resource');set(.9*Math.min(1,l.reduce((a,e)=>a+(e.decodedBodySize||0),0)/BYTES));if((since+=.15)>4.5){since=0;tip.textContent=TIPS[++n%TIPS.length]}};
  const open=(text,start=0)=>{clearInterval(timer);clearTimeout(hide);shown=0;since=0;say(text);set(start);tip.textContent=TIPS[++n%TIPS.length];again.hidden=true;stage.hidden=false;box.hidden=false;box.classList.remove('gone')};
  const done=()=>{clearInterval(timer);set(1);box.classList.add('gone');hide=setTimeout(()=>box.hidden=true,600)};
  const fail=text=>{clearInterval(timer);clearTimeout(hide);box.classList.remove('gone');box.hidden=false;stage.hidden=true;tip.textContent=text;again.hidden=false};
  again.onclick=()=>location.reload();
  globalThis.LOADING={open,done,fail,say,set};
  open('Loading');timer=setInterval(count,150);
  // a file of the program itself that did not come
  document.addEventListener('error',e=>{if(e.target.tagName==='SCRIPT')fail('The game could not be loaded. Check your connection.')},true)}
