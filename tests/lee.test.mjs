// node --test tests/lee.test.mjs
import {test} from 'node:test';import assert from 'node:assert/strict';import {createLee,N,CELL,swellOf,windOf,fetchOf} from '../world/lee.js';
// a coast to the west, the reef 700 m east of the middle, and on request a ring of land round the middle, 200 m wide inside, with a gap to the south
const sea=ring=>(X,Z)=>{const r=Math.hypot(X,Z),coast=-500-X,wall=ring&&!(Z>0&&Math.abs(X)<18)?40-Math.abs(r-240):-999;return{sd:Math.max(coast,wall),e:700-X}};
const map=(ring,swell=[-1,0],wind=[-1,0])=>{const l=createLee(sea(ring));l.begin(0,0,swell,wind);while(!l.step(50));return(X,Z)=>{const o=(Math.floor(Z/CELL+N/2)*N+Math.floor(X/CELL+N/2))*4;return[l.out[o]/255,l.out[o+1]/255]}};
test('an open lagoon gets the swell and the wind waves, right up to its beach',()=>{const f=map(false);for(const X of[300,0,-300,-480]){assert.ok(f(X,0)[0]>.95,X+' '+f(X,0))}const way=x=>fetchOf(f(x,0)[1]);assert.ok(Math.abs(way(0)-690)<70,'counted from the reef '+way(0));assert.ok(way(-400)>way(0)+250)});
test('water with land all round stays calm, even with a narrow way in',()=>{const f=map(true);for(const[X,Z]of[[0,0],[100,60],[-120,-80],[0,120]]){assert.ok(f(X,Z)[0]<.03);assert.ok(fetchOf(f(X,Z)[1])<390,X+','+Z+' '+fetchOf(f(X,Z)[1]))}});
test('behind an island there is less, beside it all of it',()=>{const f=map(true);assert.ok(f(-330,0)[0]<.4);assert.ok(f(-100,600)[0]>.9)});
test('wind off the beach raises no long waves close to it',()=>{const f=map(false,[-1,0],[1,0]);assert.ok(fetchOf(f(-400,0)[1])<160);assert.ok(fetchOf(f(600,0)[1])>900);assert.ok(f(-400,0)[0]>.95)});
test('a wood upwind calms the ripples, bare sand hardly does',()=>{const at=v=>(X,Z)=>({sd:X-100,e:310,veg:X>100?v:0}),q=v=>{const l=createLee(at(v));l.begin(0,0,[-1,0],[-1,0]);while(!l.step(50));return X=>l.out[(64*N+Math.floor(X/CELL+N/2))*4+2]/255};assert.ok(q(1)(60)<.25);assert.ok(q(1)(60)<q(0)(60)*.8);assert.ok(q(1)(-500)>.7)});
test('little water, little waves',()=>{assert.equal(windOf(0),0);assert.equal(windOf(1500),1);assert.ok(Math.abs(fetchOf(windOf(430))-430)<1e-6);assert.equal(swellOf(.1),0);assert.equal(swellOf(1),1)});
