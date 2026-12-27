// One tip after a jump, the one that helps most. node --test tests/coach.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {tip} from '../coach.js';
const land=(o={},take={})=>({height:5,rough:false,soft:true,dive:'good',tricks:['Spin'],...o,take:{when:'green',speed:9,pull:1,...take}});
test('nothing to say about a jump that was right',()=>assert.equal(tip(land()),''));
test('the take-off comes before the landing',()=>{assert.match(tip(land({dive:'',soft:false},{when:'early'})),/longer/);assert.match(tip(land({dive:'',soft:false},{when:'late'})),/sooner/)});
test('landings',()=>{assert.match(tip(land({dive:'early',soft:false})),/later/);assert.match(tip(land({dive:'late',soft:false})),/sooner/);assert.match(tip(land({dive:'',soft:false})),/DIVE/);assert.match(tip(land({dive:'',soft:false,rough:true})),/Hard landing/)});
test('then speed, power and tricks',()=>{assert.match(tip(land({},{speed:5})),/faster/);assert.match(tip(land({},{pull:.5})),/bar/);assert.match(tip(land({tricks:[]})),/trick/)});
test('a small hop is not told to dive or to do tricks',()=>assert.equal(tip(land({height:1,dive:'',soft:false,tricks:[]})),''));
test('with the real bar the tips speak of the thumbs, not of buttons',()=>{for(const[o,t]of[[{},{when:'early'}],[{},{when:'late'}],[{dive:'early',soft:false}],[{dive:'late',soft:false}],[{dive:'',soft:false}],[{dive:'',rough:true}]]){const s=tip(land(o,t),true);assert.ok(s);assert.doesNotMatch(s,/JUMP|DIVE/)}assert.match(tip(land({},{when:'early'}),true),/overhead/)});
