// The suggestion to put the game on the home screen, where it opens without the browser round it. A small card on the main menu, and a panel with the steps.
// No page may do this by itself on an iPhone or iPad: there the player is shown where to tap. Where the browser offers it (Chrome, Edge), one tap is enough.
const TIMES=3;   // on how many visits the card comes when nobody touches it; closed once, it stays away
/** what can be shown here: '' nothing, 'ask' the browser asks, 'ios' the steps in Safari, 'other' an app's own browser on iOS, which cannot do it, 'menu' the steps on Android */
export function wayFor({ua='',platform='',touch=0,alone=false,ask=false}){if(alone)return'';if(ask)return'ask';
  if(/iPhone|iPad|iPod/.test(ua)||platform==='MacIntel'&&touch>1)return/Safari\//.test(ua)?'ios':'other';
  return/Android/.test(ua)?'menu':''}
/** whether the card comes by itself. seen: {n: visits with the card, off: closed} */
export const comes=(way,seen,framed)=>!!way&&!framed&&!seen.off&&seen.n<TIMES;
/** card, panel, row: the elements; open(from): shows the panel, from: the one under it; store: main.js's */
export function createAddHome({card,panel,row,open,store}){let event=null,counted=false;const seen={n:0,off:false,...store.get('addhome',{})},framed=window.top!==window;
  const way=()=>wayFor({ua:navigator.userAgent,platform:navigator.platform,touch:navigator.maxTouchPoints||0,ask:!!event,alone:navigator.standalone===true||matchMedia('(display-mode: standalone),(display-mode: fullscreen)').matches});
  const put=()=>{const w=way();panel.dataset.way=w;row.hidden=!w;const on=comes(w,seen,framed)||counted&&!seen.off&&!!w;card.hidden=!on;card.querySelector('[data-add]').textContent=w==='ask'?'Add it':'Show me how';if(on&&!counted){counted=true;seen.n++;store.set('addhome',seen)}};
  const off=()=>{seen.off=true;store.set('addhome',seen);put()};
  const add=async from=>{if(!event){open(from);return}const e=event;event=null;e.prompt();if((await e.userChoice).outcome==='accepted')off();else put()};
  card.querySelector('[data-add]').onclick=()=>add();row.querySelector('button').onclick=()=>add('settingsPanel');card.querySelector('[data-no]').onclick=off;
  addEventListener('beforeinstallprompt',e=>{e.preventDefault();event=e;put()});addEventListener('appinstalled',()=>{event=null;off()});put()}
