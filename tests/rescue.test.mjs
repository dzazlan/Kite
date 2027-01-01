// node --test tests/rescue.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {createRescue,lighter} from '../rescue.js';
const bag=()=>{const m=new Map();return{getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
test('a normal visit counts nothing',()=>{const box=bag();let t=1e6;const r=createRescue({box,now:()=>t});r.riding();r.left();assert.equal(createRescue({box,now:()=>t}).times,0);assert.equal(lighter(0),1)});
test('closed in the middle of a ride: the next start is lighter, and only that one time counted',()=>{const box=bag();let t=1e6;createRescue({box,now:()=>t}).riding();t+=5e3;assert.equal(createRescue({box,now:()=>t}).times,1);assert.equal(createRescue({box,now:()=>t}).times,1);t+=11*60e3;assert.equal(createRescue({box,now:()=>t}).times,0)});
test('graphics lost: starts again, but not for ever',()=>{const box=bag();let t=1e6,go=true,n=0;while(go&&n<9){go=createRescue({box,now:()=>t}).lost();n++;t+=1e3}assert.equal(n,4)});
test('no storage: nothing breaks',()=>{const box={getItem(){throw 1},setItem(){throw 1},removeItem(){throw 1}},r=createRescue({box});r.riding();r.left();assert.equal(r.times,0);assert.ok(r.lost())});
