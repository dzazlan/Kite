import test from 'node:test';import assert from 'node:assert/strict';
import {probe,slopePush,createCrest} from '../world/float.js';
test('four points give the height and the two slopes, whichever way the bow points',()=>{const north=(X,Z)=>-.1*Z;const a=probe(north,0,0,0,1,.5);assert.ok(Math.abs(a.along-.1)<1e-9&&Math.abs(a.side)<1e-9&&Math.abs(a.y)<1e-9);const e=probe(north,0,0,Math.PI/2,1,.5);assert.ok(Math.abs(e.along)<1e-9&&Math.abs(e.side+.1)<1e-9,`${e.side}`)});
test('up a face holds back, down it pushes',()=>{assert.ok(slopePush(.1)<-.9);assert.ok(slopePush(-.1)>.9);assert.ok(Math.abs(slopePush(5))<3.5)});
test('a steep face throws at its top, once; small chop and a slow craft never',()=>{const run=(H,L,v)=>{const c=createCrest(),out=[];for(let i=0,x=0;i<600;i++){x+=v/60;const slope=x<L?H/2*Math.PI/L*Math.sin(Math.PI*x/L):0,up=c.step(1/60,slope,v);if(up)out.push([x,up])}return out};
  const big=run(1.6,8,12);assert.equal(big.length,1);assert.ok(big[0][0]>4&&big[0][0]<8.2&&big[0][1]>2,`${big}`);assert.equal(run(.08,3,12).length,0);assert.equal(run(1.6,8,2).length,0)});
