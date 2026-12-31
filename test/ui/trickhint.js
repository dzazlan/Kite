// Which trick can be done right now, and how. Pure: it is told what the rider is doing and answers one hint, or none.
// go: the control to use (stick up/down/side, bar pull/loop, tap, double, hold), for the icons
const H=(text,go)=>({text,go});
/** s: {mode, toeside, speed, sent, kite (0 overhead, 1.57 water), sliding, top (how high the jump will go, m), secs (how long it lasts), left (seconds to the water), done:[], n (jumps so far)} */
export function trickHint(s){
  if(s.mode==='ride'){if(s.sliding||s.speed<4)return null;
    if(s.toeside)return H('Butterslide: stick ↑','up');
    if(s.sent&&s.kite<.5)return H('Darkslide: stick ↑  ·  Jump: pull bar','up');
    return null}
  if(s.mode!=='air')return null;
  const d=s.done||[],roll=d.includes('back')||d.includes('front'),hands=d.some(k=>['grab','indy','melon','mute','stale','tail','nose','one','onefoot','board'].includes(k));
  if(d.length){
    if(d.includes('loop')&&!roll&&s.left>1.1)return H('Add a roll: stick ↓','down');
    if((roll||d.includes('spin'))&&!hands&&s.left>.8)return H('Add a grab: tap','tap');
    return null}
  const can=[];
  if(s.top>=7&&s.left>1.5)return H('Megaloop: bar hard over to your side','loop');
  if(s.secs>2.8&&s.left>2)can.push(H('Board off: double tap','double'),H('Kiteloop: bar hard over to your side','loop'));
  if(s.secs>1.6&&s.left>1.2)can.push(H('Back roll: stick ↓','down'),H('Front roll: stick ↑','up'),H('Spin: stick ↔','side'));
  if(s.secs>1&&s.left>.7)can.push(H('Indy: tap low middle','tap'),H('Melon: tap high middle','tap'),H('Tail grab: tap low right','tap'),H('Nose grab: tap high left','tap'),H('Mute: tap low left','tap'),H('Stalefish: tap high right','tap'),H('One-footer: two-finger tap','double'),H('One hand: hold on the sky','hold'));
  return can.length?can[(s.n||0)%can.length]:null}
