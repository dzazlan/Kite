// The small see-through board on the stick (ui/deck.js): the real board from above, with the wind blowing up the picture
import test from 'node:test';import assert from 'node:assert/strict';import {fromAbove} from '../ui/deck.js';import {lagoon} from './lagoon.mjs';
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,`${a} ${b}`);
/** the board flat on the water, its x axis to heading h, as a matrix by columns */
const flat=h=>[Math.sin(h),0,-Math.cos(h),0, 0,1,0,0, Math.sin(h+Math.PI/2),0,-Math.cos(h+Math.PI/2),0, 0,0,0,1];
test('across the wind it lies level, down the wind it stands upright, whatever the wind',()=>{for(const to of[0,1.3,-2.4]){let q=fromAbove(flat(to+Math.PI/2),to);near(q.m[0],1);near(q.m[1],0);q=fromAbove(flat(to),to);near(q.m[0],0);near(q.m[1],-1);near(q.low,0)}});
test('on its edge it looks narrower, and the rail in the water is known',()=>{const c=Math.cos(.7),s=Math.sin(.7),q=fromAbove([1,0,0,0, 0,c,-s,0, 0,s,c,0, 0,0,0,1],0),p=fromAbove([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1],0);near(Math.hypot(q.m[2],q.m[3]),c);assert.ok(q.low<-.5&&p.low>.5,`${q.low} ${p.low}`)});
