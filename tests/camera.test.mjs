// Where the cameras stand and look. node --test tests/camera.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {CAMS,frame,project,Lens, follow, aim, calmly, swing, mirror, SWING, ABOVE, aboveTurn, aboveFar, aboveSlide, aboveEye} from '../camera.js';
const PHONE=.53,PAD=1.33,dir=(az,el,r)=>[Math.sin(az)*Math.cos(el)*r,Math.sin(el)*r,-Math.cos(az)*Math.cos(el)*r];
// the wind blows to azimuth 0; the kite stands at `clock` from straight up (0) to the water's edge (±1.4), some way into the wind
const kiteAt=(clock,deep,line)=>{const p=[Math.sin(clock),Math.cos(clock)],f=Math.hypot(...p,deep);return[p[0]/f*line,1+p[1]/f*line,-deep/f*line]};
for(const[name,aspect]of[['iPhone upright',PHONE],['iPad lying',PAD]])for(const cam of['side','behind','above'])
  test(`${name}, camera ${cam}: rider and kite are both in the picture wherever the kite flies`,()=>{for(const side of[1,-1])for(let c=-.1;c<=1.35;c+=.1)for(const deep of[.15,.5])for(const line of[18,22,27]){
    const kite=kiteAt(c*side,deep,line),rider=[0,1,0],C=CAMS[cam],q=frame({...C,heading:side*C.turn,aspect,rider,kite}),k=project(q,aspect,kite),r=project(q,aspect,rider),at=`side ${side} clock ${c.toFixed(1)} deep ${deep} line ${line}: kite ${k.map(v=>v.toFixed(2))} rider ${r.map(v=>v.toFixed(2))} k ${q.k.toFixed(2)}`;
    assert.ok(k[2]>0&&Math.abs(k[0])<.78&&k[1]<.74&&k[1]>-.5,at);if(aspect<1&&k[0]>.35&&k[1]>.5&&c>.5)assert.fail('behind the map, '+at);assert.ok(Math.abs(r[0])<.72&&r[1]>(aspect<1?-.62:-.45)&&r[1]<.3,at)}});
test('zoomed in, he stands in the middle; zoomed out, he is smaller',()=>{const C=CAMS.behind,o={...C,heading:.6,aspect:PHONE,rider:[0,1,0],kite:kiteAt(1.1,.3,22)},size=z=>1/project(frame({...o,zoom:z}),PHONE,[0,1,0])[2];assert.ok(size(2)>size(1)*1.7&&size(.5)<size(1)*.6);assert.ok(Math.abs(project(frame({...o,zoom:2.2}),PHONE,[0,1,0])[0])<.08)});
test('the lens: two fingers apart come nearer, together go away, within limits; one finger turns; back to normal',()=>{const L=new Lens();L.pinch(100,150);assert.ok(Math.abs(L.zoom-1.5)<1e-9);for(let i=0;i<9;i++)L.pinch(100,200);assert.equal(L.zoom,Lens.MAX);for(let i=0;i<19;i++)L.pinch(200,100);assert.equal(L.zoom,Lens.MIN);L.turn(100,50);assert.ok(L.yaw>0&&L.pitch>0&&L.moved);L.turn(0,99999);assert.ok(L.pitch<=1.4);L.reset();assert.ok(L.zoom===1&&!L.yaw&&!L.pitch&&!L.moved)});
test('the lens can swing back by itself, but keeps its zoom',()=>{const L=new Lens();L.turn(200,100);L.pinch(100,130);for(let i=0;i<600;i++)L.settle(1/60);assert.ok(Math.abs(L.yaw)<.01&&Math.abs(L.pitch)<.01&&L.zoom>1.2)});
test('the close camera: he fills a third of the picture, over the bar, on a phone and on a tablet',()=>{for(const aspect of[PHONE,PAD])for(const side of[1,-1]){const C=CAMS.close,q=frame({...C,heading:side*C.turn,aspect,rider:[0,1,0],kite:kiteAt(1.0*side,.3,22)}),top=project(q,aspect,[0,1.75,0]),foot=project(q,aspect,[0,.05,0]),h=(top[1]-foot[1])/2;assert.ok(h>.28&&h<.42,`${h}`);assert.ok(foot[1]>-.66&&Math.abs(top[0])<.5,`${foot}`)}});
test('two fingers push the picture: what is in it goes along with them, and back to normal undoes it',()=>{const L=new Lens(),H=800,at=e=>project(e,PHONE,[0,1,-20]),eye=()=>({X:0,Y:1,Z:0,yaw:0,pitch:0,fov:60}),a=at(eye());L.slide(60,40,H);const b=at(L.shift(eye()));assert.ok(Math.abs((b[0]-a[0])*H*PHONE/2-60)<6,`${b[0]-a[0]}`);assert.ok(Math.abs((a[1]-b[1])*H/2-40)<6,`${b[1]-a[1]}`);assert.ok(L.moved);L.reset();assert.ok(!L.moved);assert.deepEqual(L.shift(eye()),eye())});

test('a moving rider turns the camera with him, a standing one does not', () => {
  const at = (dir, v) => follow({ vx: Math.sin(dir) * v, vz: -Math.cos(dir) * v }, .6, 1, .45);
  assert.equal(at(2, 0), .6);                         // standing: where the camera stood before
  for (const dir of [.9, 1.5, 2.4]) assert.ok(Math.abs(at(dir, 8) - (dir - .45)) < 1e-9, 'follows ' + dir);
  assert.ok(Math.abs(follow({ vx: -8, vz: 0 }, -.6, -1, .45) - (-Math.PI / 2 + .45)) < 1e-9, 'the other tack');
});

test('behind and above: straight behind him and not turned by the kite; with the kite down they look for it', () => {
  for (const cam of ['behind']) { const C = CAMS[cam], S = C.steady;
    assert.equal(calmly({ mode: 'ride' }, C), 1); assert.equal(calmly({ mode: 'air' }, C), 1);
    for (const m of [{ mode: 'ride', kd: 1 }, { mode: 'sit' }, { mode: 'wipe' }, { mode: 'walk' }]) assert.equal(calmly(m, C), 0);
    for (const c of [-1.3, -.6, 0, .6, 1.3]) { const e = aim({ X: 0, Y: 1 + S.far * Math.sin(S.el), Z: S.far * Math.cos(S.el), fov: 68 }, { aspect: PHONE, rider: [0, 1, 0], kite: kiteAt(c, .3, 22), calm: 1, tilt: S.tilt, low: S.low }), r = project(e, PHONE, [0, 1, 0]);
      assert.ok(Math.abs(e.yaw) < 1e-9, 'turned by the kite'); assert.ok(r[1] < -.2 && r[1] > -.8, cam + ' ' + r[1]); } }
  assert.ok(!calmly({ mode: 'ride' }, CAMS.side) && !calmly({ mode: 'ride' }, CAMS.close));
});

test('changing direction: one even swing, round the downwind side, never in front of him', () => {
  for (const first of [1, -1]) { const s = { a: NaN, v: 0 }, D = Math.PI / 180, W = a => Math.atan2(Math.sin(a), Math.cos(a)), wind = .8; let quick = 0, back = 0, was = null, worst = 0;
    // the turn as the game rides it: edging up the wind, slowing down, off the other way. [seconds, mode, way from the wind, speed, side]
    const at = t => t < 2 ? ['ride', 94, 7, 1] : t < 2.8 ? ['ride', 122, 6, 1] : t < 3.5 ? ['turn', 110, 3, 1] : t < 3.9 ? ['off', 100, .6, -1] : t < 5.2 ? ['off', -75, 1 + (t - 3.9) * 5, -1] : ['ride', -94, 9, -1];
    for (let t = 0; t < 9; t += 1 / 60) { const [mode, deg, v, side] = at(t), h = wind + deg * D * first, m = { mode, side: side * first, vx: Math.sin(h) * v, vz: -Math.cos(h) * v }, a = swing(s, m, wind, 1 / 60) * first;
      if (was !== null) { quick = Math.max(quick, Math.abs(a - was) * 60); if (t > 2.9) back = Math.max(back, a - was); } was = a; if (v > 4) worst = Math.max(worst, Math.abs(W(a * first + wind - h))); }
    assert.ok(Math.abs(was + 94 * D) < .03, 'straight behind him again'); assert.ok(quick <= SWING.most + 1e-6, 'quick ' + quick); assert.ok(back < .02, 'swung back'); assert.ok(worst < 95 * D, 'seen from the front: ' + worst / D); }
});
test('the calm cameras stay calm while he changes direction', () => { for (const mode of ['turn', 'off', 'load', 'carve']) assert.equal(calmly({ mode }, CAMS.behind), 1); });

test('whatever happens to him, the camera never jumps', () => { const s = { a: NaN, v: 0 }; let was = null;
  for (const [mode, kd, side, deg, v] of [['ride',0,1,94,8],['load',0,1,100,8],['air',0,1,80,7],['air',0,1,-20,2],['wipe',0,1,10,1],['sit',0,1,0,0],['sit',1,1,0,0],['sit',1,-1,0,0],['sit',0,-1,-40,1],['off',0,-1,-80,2],['ride',0,-1,-94,8],['carve',0,-1,-20,8],['carve',0,-1,60,8],['ride',0,1,94,8]])
    for (let i = 0; i < 45; i++) { const h = deg * Math.PI / 180, a = swing(s, { mode, kd, side, vx: Math.sin(h) * v, vz: -Math.cos(h) * v }, 0, 1 / 60, { down: side * .3 }); if (was !== null) assert.ok(Math.abs(a - was) <= SWING.most / 60 + 1e-9, mode); was = a; } });

test('looked at from the side by hand: after the change of direction the view is still the same way', () => { const s = { a: NaN, v: 0 }, h = {}, D = Math.PI / 180, yaw = 85 * D; let was = null, first = null, far = 0, quick = 0;
  const at = t => t < 2 ? ['ride', 94, 9, 1] : t < 2.7 ? ['turn', 105, 4, 1] : t < 4 ? ['off', -75, 2, -1] : ['ride', -94, 9, -1];
  for (let t = 0; t < 9; t += 1 / 60) { const [mode, deg, v, side] = at(t), m = { mode, side, vx: Math.sin(deg * D) * v, vz: -Math.cos(deg * D) * v }, a = swing(s, m, 0, 1 / 60) - yaw * mirror(h, m, 0, 1 / 60); first ??= a; far = Math.max(far, Math.abs(a - first)); if (was !== null) quick = Math.max(quick, Math.abs(a - was) * 60); was = a; }
  assert.ok(far < 25 * D, 'the view went round by ' + far / D); assert.ok(quick < .6, 'quick ' + quick); });

test('above: he and the kite in the picture wherever it flies, the same way from the middle, and mirrored the other way', () => { for (const aspect of [.45, .47, PHONE, PAD, 2.1]) for (const zoom of [.7, 1, 1.15]) for (let c = 0; c <= 1.31; c += .1) for (const deep of [.15, .5]) { const both = [1, -1].map(side => {
    const k = kiteAt(c * side, deep, 22), off = [k[0], k[1] - 1, k[2]], h = side * ABOVE.lead, far = aboveFar(aspect) / zoom, e = aboveEye({ rider: [0, 1, 0], heading: h, slide: aboveSlide(h, off, far, aspect), far }); return [project(e, aspect, [0, 1, 0]), project(e, aspect, [off[0], 1 + off[1], off[2]])]; });
  const [[r, q], [r2, q2]] = both, at = `aspect ${aspect} zoom ${zoom} clock ${c.toFixed(1)} deep ${deep} rider ${r.map(v => v.toFixed(2))} kite ${q.map(v => v.toFixed(2))}`;
  assert.ok(Math.abs(r[0] + r2[0]) < 1e-9 && Math.abs(q[0] + q2[0]) < 1e-9 && Math.abs(r[1] - r2[1]) < 1e-9, 'not a mirror, ' + at); assert.ok(Math.abs(r[1] - ABOVE.foot) < .01, at); assert.ok(Math.abs(r[0]) <= ABOVE.edge + .01, 'he is cut off, ' + at);
  assert.ok(Math.abs(q[0]) < .9 && q[1] < .9 && q[1] > -.9, 'the kite is out, ' + at); if (zoom === 1) assert.ok(Math.abs(r[0] + q[0]) < .03, 'not even, ' + at); } });
test('above, zoomed right in: he always stays in the picture, the same both ways', () => { for (const zoom of [1.5, 2, 2.6]) for (const side of [1, -1]) for (let c = 0; c < 1.4; c += .1) { const k = kiteAt(c * side, .3, 22), h = side * ABOVE.lead, far = aboveFar(.47) / zoom, r = project(aboveEye({ rider: [0, 1, 0], heading: h, slide: aboveSlide(h, k, far, .47), far }), .47, [0, 1, 0]); assert.ok(Math.abs(r[0]) <= ABOVE.edge + .01 && Math.abs(r[1] - ABOVE.foot) < .01); } });
test('above looks forward with him: halfway between down the wind and the way he goes, both ways the same', () => { const D = Math.PI / 180, run = (mode, deg, v, side, more) => { const s = { a: NaN, v: 0 }; let a; for (let i = 0; i < 300; i++) a = aboveTurn(s, { mode, side, vx: Math.sin(deg * D + .7) * v, vz: -Math.cos(deg * D + .7) * v, ...more }, .7, 1 / 60); return a / D; };
  for (const deg of [30, 60, 90, 110]) { assert.ok(Math.abs(run('ride', deg, 8, 1) - deg / 2) < .5); assert.ok(Math.abs(run('ride', -deg, 8, -1) + deg / 2) < .5); } assert.ok(Math.abs(run('ride', 0, 8, 1)) < .5, 'down the wind'); assert.ok(Math.abs(run('sit', 40, 0, 1, { kd: 1 })) < .5, 'the kite is down'); assert.ok(Math.abs(run('walk', 90, 2, 1)) < .5); });
test('above, looking forward: he and the kite stay in the picture, riding any way, and through a change of direction nothing jumps', () => { for (const aspect of [.45, PHONE, PAD, 2.1]) for (const side of [1, -1]) for (const deg of [0, 30, 60, 90, 115]) for (let c = .2; c <= 1.31; c += .1) for (const deep of [.15, .5]) {
    const k = kiteAt(c * side, deep, 22), off = [k[0], k[1] - 1, k[2]], h = side * deg * ABOVE.ahead * Math.PI / 180, far = aboveFar(aspect), e = aboveEye({ rider: [0, 1, 0], heading: h, slide: aboveSlide(h, off, far, aspect), far }), r = project(e, aspect, [0, 1, 0]), q = project(e, aspect, [off[0], 1 + off[1], off[2]]), at = `aspect ${aspect} way ${deg * side} clock ${c.toFixed(1)} deep ${deep} rider ${r.map(v => v.toFixed(2))} kite ${q.map(v => v.toFixed(2))}`;
    assert.ok(Math.abs(r[0]) <= ABOVE.edge + .01 && Math.abs(r[1] - ABOVE.foot) < .01, at); assert.ok(Math.abs(q[0]) < .9 && q[1] < .95 && q[1] > -.9, 'the kite is out, ' + at); }
  const s = { a: NaN, v: 0 }, D = Math.PI / 180; let was = null; for (let t = 0; t < 8; t += 1 / 60) { const [mode, deg, v, side] = t < 2 ? ['ride', 94, 8, 1] : t < 2.8 ? ['turn', 105, 3, 1] : t < 4 ? ['off', -75, 2, -1] : ['ride', -94, 9, -1], a = aboveTurn(s, { mode, side, vx: Math.sin(deg * D) * v, vz: -Math.cos(deg * D) * v }, 0, 1 / 60); if (was !== null) assert.ok(Math.abs(a - was) <= SWING.most * ABOVE.ahead / 60 + 1e-9); was = a; } assert.ok(Math.abs(was + 47 * D) < .03); });
