import {afloat} from '../rider.js';
import test from 'node:test';import assert from 'node:assert/strict';import {lagoon} from './lagoon.mjs';
const away={x:0,y:-.5,lean:-1,jump:false},across={x:0,y:0,lean:0,jump:false};
/** riding across the wind, then what the controls say for s seconds; gives the slackest moment */
async function after(c,s=8){const L=await lagoon({kn:18});L.run(8,{x:.4,y:0,jump:false});L.run(2,across);let most=0,least=9;L.clear();L.run(s,t=>{most=Math.max(most,L.r.slack||0);least=Math.min(least,L.r.E);return c});return{L,most,least}}
test('riding across the wind the lines stay tight',async()=>{const{L,most}=await after(across);assert.equal(L.r.mode,'ride');assert.ok(most<.15,`${most}`)});
test('bar out and straight down the wind: the lines go slack and the pull goes',async()=>{const{L,most,least}=await after({...away,pow:.1});assert.ok(most>.6,`${most}`);assert.ok(least<.25,`${least}`);assert.ok(L.has('slack'))});
test('edging across again, the lines come tight with a jerk and the pull is back',async()=>{const{L}=await after({...away,pow:.1},3);L.clear();L.run(8,{...across,pow:.7});assert.ok(L.r.slack<.15,`${L.r.slack}`)});
test('slack lines cannot pull him: no power, and he only slows down',async()=>{const L=await lagoon({kn:18});L.run(8,{x:.4,y:0,jump:false});L.run(2,across);let n=0,last=Infinity;
  L.run(6,()=>{const r=L.r;if((r.slack||0)>.6){n++;assert.ok(r.E<.03,`pull ${r.E}`);assert.ok(r.speed<=last+.02,`${last} ${r.speed}`);last=r.speed}return{...away,pow:.1}});assert.ok(n>10,`${n}`)});

test('with no pull he sinks, as deep as the water lets him',()=>{
  assert.ok(Math.abs(afloat(1,3)+.40)<1e-9);                       // the kite holding him: as before
  assert.ok(afloat(0,3)<-.7,'deep water: he floats chest deep');
  assert.equal(afloat(0,.5),-.5);assert.equal(afloat(0,.9),-.9);    // shallow: his feet are on the sand
  assert.equal(afloat(1,.2),-.2);                                   // never through the bottom
  assert.ok(Math.abs(afloat(0,8)-afloat(0,3))<1e-9);
});
test('sitting with the kite in the water nothing holds him up; with it flying and the bar in it does',async()=>{
  const L=await lagoon({kn:18});L.run(4,{x:0,y:0,jump:false});assert.equal(L.r.mode,'sit');assert.ok(L.r.prop>.7,`${L.r.prop}`);assert.ok(L.r.bed>0);
  L.run(3,{x:0,y:0,jump:false,pow:0});assert.ok(L.r.prop<.4,`${L.r.prop}`);
});
