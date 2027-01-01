// The picture's sharpness. node --test tests/pace.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {createPace,PACE} from '../world/pace.js';
// a device: fixed ms and ms that go with the number of dots. It shows at 60, and `cap` is the quickest its browser lets through
const run=(p,secs,{fix=3,dots=8,cap=16.7}={})=>{for(let t=0;t<secs;){const need=fix+dots*p.scale**2,ms=Math.max(cap,need,p.half?33.4:0);p.step(ms/1000);t+=ms/1000}};
test('quick enough: sharp, 60',()=>{const p=createPace();run(p,60);assert.equal(p.scale,1);assert.ok(!p.half)});
test('a phone the browser holds at 30 stays sharp: coarser would not help',()=>{const p=createPace({floor:.5});run(p,120,{cap:33.4});assert.ok(p.scale>.95,p.scale+'');assert.ok(!p.half)});
test('slow for another reason than the dots: stays sharp too, as in the recording of 1 January (22 a second at a quarter of the dots)',()=>{const p=createPace({floor:.5});run(p,180,{fix:42,dots:3});assert.ok(p.scale>.95,p.scale+'')});
test('too many dots: coarser until it runs',()=>{const p=createPace({floor:.5});run(p,90,{fix:4,dots:22});assert.ok(p.scale<.85&&p.scale>=.5,p.scale+'')});
test('never under its floor',()=>{const p=createPace({floor:.77});run(p,200,{fix:10,dots:90});assert.ok(p.scale>=.77*PACE.deep-.001)});
test('after a slow minute it gets sharp again by itself',()=>{const p=createPace({floor:.5});run(p,60,{fix:4,dots:40});assert.ok(p.scale<.9||p.half);run(p,240,{fix:3,dots:8});assert.equal(p.scale,1);assert.ok(!p.half)});
test('on the edge it settles and does not pump',()=>{const p=createPace({floor:.5});let n=0,was=1;run(p,120,{fix:5,dots:16});for(let i=0;i<60;i++){run(p,3,{fix:5,dots:16});if(p.scale!==was)n++;was=p.scale}assert.ok(n<14,n+' changes in 3 minutes')});
test('a pause keeps what was learnt, another quality does not',()=>{const p=createPace({floor:.5});run(p,90,{fix:4,dots:22});const k=p.scale;p.start({keep:true});assert.equal(p.scale,k);p.start({floor:.7});assert.equal(p.scale,1)});
test('a phone that gets hot: helped within a few seconds, and sharp again when it has cooled',()=>{const p=createPace({floor:.77});run(p,20,{fix:5,dots:20});let t=0;for(;t<9&&5+70*p.scale**2>46;t+=.5)run(p,.5,{fix:5,dots:70});assert.ok(t<7,'took '+t+' s');assert.ok(p.scale>=.55);run(p,240,{fix:4,dots:9});assert.equal(p.scale,1)});
