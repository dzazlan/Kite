import test from 'node:test';import assert from 'node:assert/strict';import {breaker,createSampler} from '../world/breaker.js';
const flat=()=>.5,o={e:-10,open:1,meet:1,t:0,tide:0,swell:2,T:12};

test('a sampler reads a repeating picture, and its smaller copies are the average',()=>{const px=new Uint8Array(4*4*4);for(let i=0;i<16;i++)px[i*4]=i%2?255:0;const s=createSampler(px,4);
  assert.equal(s(.125,.125,0,0),0);assert.equal(s(.375,.125,0,0),1);assert.equal(s(1.375,-.875,0,0),1);assert.ok(Math.abs(s(.3,.7,2,0)-.5)<1e-6)});
test('the rolling wave lifts and drops the water by a good half metre at the reef edge, and comes again each period',()=>{let lo=9,hi=-9;for(let t=0;t<12;t+=.05){const b=breaker(flat,0,0,{...o,t});lo=Math.min(lo,b.y);hi=Math.max(hi,b.y)}
  assert.ok(hi-lo>.4,`${hi-lo}`);assert.ok(Math.abs(breaker(flat,0,0,{...o,t:3}).u-breaker(flat,0,0,{...o,t:15}).u)<1e-9);assert.ok(Math.abs(breaker(flat,0,0,{...o,t:3,T:10}).u-breaker(flat,0,0,{...o,t:13,T:10}).u)<1e-9)});
test('none far out, none deep inside',()=>{for(const e of[-260,200])assert.equal(breaker(flat,0,0,{...o,e}).y,0)});
import {broken} from '../world/breaker.js';
test('a wave breaks where the water is shallow for it, and rolls on whole where it is deeper; what faces away gets nearly nothing',()=>{assert.equal(broken(.3,1.4),0);assert.equal(broken(.3,.35),1);assert.ok(broken(1.4,2.2)>.3);
  const top=m=>{let h=0;for(let t=0;t<120;t+=.1)h=Math.max(h,breaker(flat,0,0,{...o,swell:1.37,meet:m,t}).y);return h};assert.ok(top(.9)>top(.3)*1.5&&top(-.5)<.02,`${top(.9)} ${top(.3)} ${top(-.5)}`)});
