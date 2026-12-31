// A tablet can take the graphics away, or close the page, when its memory runs short. The world lets go of its own copies once the graphics card has them,
// so the picture cannot be built again in place: the page starts afresh, and this remembers where he was. No drawing in it.
const KEEP=10*60e3;   // how long a ride is worth going back to
/** get, set: the store of main.js. now: the clock */
export function createKeeper({get,set,now=Date.now}){
  const fresh=v=>v&&Number.isFinite(v.t)&&now()-v.t<KEEP&&now()>=v.t,losses=()=>(get('losses',[])||[]).filter(t=>now()-t<KEEP);
  return{
    /** every few seconds of a ride: if the page is closed without a word, this is still there */
    note(ride){set('back',{t:now(),ride})},
    /** the graphics are gone. Says how often that happened in the last minutes */
    lost(ride){const l=[...losses(),now()];set('losses',l);if(ride)set('back',{t:now(),ride,lost:true});return l.length},
    /** he left the ride or the page himself */
    clean(){if(!get('back',null)?.lost)set('back',null)},
    /** once at the start: the ride to go back to, or null, and how often the graphics were lost */
    back(){const v=get('back',null);set('back',null);return{ride:fresh(v)&&sound(v.ride)?v.ride:null,times:losses().length}}}}
const sound=r=>!!r&&['kite','course','ski','tow'].includes(r.kind)&&Number.isFinite(r.X)&&Number.isFinite(r.Z);
/** from the second time on the picture gets coarser, and after the fourth it does not start again by itself */
export const lighter=times=>times<2?null:times<3?.7:.5;
export const giveUp=times=>times>=4;
