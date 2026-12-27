// The tip after a jump: only one, the one that helps most, in the order things happen. e is the 'land' event of rider.js. Test: node --test tests/coach.test.mjs
export function tip(e,bar=false){const t=e.take,big=e.height>1.5;
  if(bar){   // jumped and landed with the bar alone
    if(t.when==='early')return'Pull later: wait until the kite is overhead';
    if(t.when==='late')return'Pull a little sooner, while the kite is overhead';
    if(e.dive==='early')return'Fly the kite forward later, just before you land';
    if(e.rough)return'Hard landing. Fly the kite forward just before you land';
    if(big&&e.dive==='late')return'Fly the kite forward a little sooner';
    if(big&&!e.dive)return'Fly the kite forward just before you land: softer'}
  if(t.when==='early')return'Hold JUMP longer: let go when it is green';
  if(t.when==='late')return'Let go of JUMP sooner, while it is green';
  if(e.dive==='early')return'Dive later: wait until DIVE is green';
  if(e.rough)return'Hard landing. Press DIVE when it is green';
  if(big&&e.dive==='late')return'Press DIVE a little sooner';
  if(big&&!e.dive)return'Press DIVE when it is green for a soft landing';
  if(t.speed<6.5)return'Ride faster before you jump to go higher';
  if(t.pull<.7)return'Pull the bar in before you jump to go higher';
  if(e.height>3&&!e.tricks.length)return'That was high enough for a trick';
  return''}
