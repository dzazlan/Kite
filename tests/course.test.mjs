// node --test tests/course.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {layCourse,createCourse,NEAR} from '../course.js';
const E=Math.PI/2;
test('in open water: six buoys, from side to side across the wind and down it',()=>{const l=layCourse(0,0,E,()=>true);assert.equal(l.length,6);for(let i=1;i<6;i++){assert.ok(Math.abs(l[i].Z-l[i-1].Z)>90);assert.ok(l[i].X<l[i-1].X,'wind from the east: down is west')}});
test('never over land or past it, and none where there is no room',()=>{const ok=(X,Z)=>X>-60&&Math.abs(Z)<100,l=layCourse(0,0,E,ok);assert.ok(l.every(b=>ok(b.X,b.Z)));assert.equal(layCourse(0,0,E,(X,Z)=>Math.hypot(X,Z)<20),null)});
test('buoys count in their order, the clock runs from the first metres to the last buoy',()=>{const c=createCourse(layCourse(0,0,E,()=>true)),at=(i,d=0)=>({...c.buoys[i],X:c.buoys[i].X+d,speed:8});
  assert.equal(c.step(1,{X:0,Z:0,speed:0}),null);assert.equal(c.time,0);assert.equal(c.step(1,at(2)),null);assert.equal(c.step(1,at(0,NEAR+1)),null);for(let i=0;i<5;i++)assert.equal(c.step(1,at(i,NEAR-1)),'buoy');assert.equal(c.step(1,at(5)),'finish');const t=c.time;c.step(1,at(5));assert.equal(c.time,t);assert.ok(c.done)});
