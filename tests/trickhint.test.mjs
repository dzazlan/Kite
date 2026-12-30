import test from 'node:test';import assert from 'node:assert/strict';
import {trickHint as h} from '../ui/trickhint.js';
const air={mode:'air',done:[],top:3,secs:2,left:1.5,n:0};
test('on the water: toeside offers a butterslide, a sent kite a darkslide, too slow nothing',()=>{assert.match(h({mode:'ride',speed:6,toeside:true}).text,/Butterslide/);assert.match(h({mode:'ride',speed:6,sent:true,kite:.2}).text,/Darkslide/);assert.equal(h({mode:'ride',speed:2,sent:true,kite:0}),null);assert.equal(h({mode:'ride',speed:6}),null)});
test('only what there is height and time for',()=>{for(let n=0;n<9;n++){assert.doesNotMatch(h({...air,n}).text,/Board off|Megaloop/);assert.match(h({...air,secs:1.2,left:.9,n}).text,/Grab|One hand/)}assert.equal(h({...air,left:.4}),null);assert.match(h({...air,top:9,secs:4,left:3}).text,/Megaloop/)});
test('after a trick, what goes with it',()=>{assert.match(h({...air,done:['back']}).text,/grab/);assert.match(h({...air,done:['loop']}).text,/roll/);assert.equal(h({...air,done:['grab']}),null)});
