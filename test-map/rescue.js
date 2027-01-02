// WHEN THE DEVICE TAKES THE GRAPHICS AWAY, OR CLOSES THE PAGE. A phone does so when its memory runs short. The page starts afresh by itself, and for this visit with a smaller picture, so that it does not happen again at once.
// box: sessionStorage, which lives as long as this tab and outlasts a page the phone has reloaded. No drawing in it. Test: node --test tests/rescue.test.mjs
const KEEP=10*60e3;   // ms: what is longer ago no longer counts
export function createRescue({box,now=Date.now}){const get=k=>{try{return JSON.parse(box.getItem('kite.'+k))}catch{return null}},set=(k,v)=>{try{v===null?box.removeItem('kite.'+k):box.setItem('kite.'+k,JSON.stringify(v))}catch{}};
  const list=()=>{const l=get('falls');return(Array.isArray(l)?l:[]).filter(t=>now()-t<KEEP)},add=()=>{const l=[...list(),now()];set('falls',l);return l.length};
  let gone=false;const alive=get('riding');set('riding',null);if(Number.isFinite(alive)&&now()-alive<60e3)add();   // the page was closed in the middle of a ride, without a word
  return{/** how often in the last minutes */get times(){return list().length},
    /** while he rides, every few seconds */riding(){if(!gone)set('riding',now())},/** the ride or the page was left as usual */left(){set('riding',null)},
    /** the graphics are gone. true: start again; false: it happens over and over, better stop */lost(){gone=true;set('riding',null);return add()<4}}}
/** what is left of the dots after so many falls */
export const lighter=times=>times<1?1:times<2?.6:.35;
