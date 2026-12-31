// The hands that open. node --test tests/openhand.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';import {openHand} from '../world/player/openhand.js';
// a finger as a strip that runs from the wrist over the knuckle and round the bar
const strip=s=>{const P=[],I=[],R=.031,at=u=>[Math.cos(u)*R,0,Math.sin(u)*R*s];P.push(.09,0,0,.09,.01,0);for(let i=0;i<=30;i++){const u=-i*.13,[x,,z]=at(u);P.push(x,0,z,x,.01,z)}for(let i=0;i<31;i++){const a=i*2;I.push(a,a+1,a+2,a+1,a+3,a+2)}return{P,I}};
test('a finger rolled round the bar becomes long and straight, the back of the hand stays',()=>{for(const s of[1,-1]){const{P,I}=strip(s),{move:D}=openHand({P,I,is:()=>true,grip:[0,0,0],wrist:[.09,0,0],axis:[0,1,0],s,knuckle:-1.4,roll:1}),q=i=>[0,1,2].map(c=>P[i*3+c]+D[i*3+c]),n=P.length/3;
  assert.ok(D.slice(0,20).every(v=>v===0));const a=q(n-1),b=q(n-9),c=q(n-17),d=(x,y)=>Math.hypot(...x.map((v,i)=>v-y[i]));assert.ok(d(a,q(24))>.05,`${d(a,q(24))}`);assert.ok(Math.abs(d(a,b)+d(b,c)-d(a,c))<.002,'straight');assert.ok(a[0]<-.05,`away from the wrist ${a}`)}});
