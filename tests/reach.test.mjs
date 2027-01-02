// node --test tests/reach.test.mjs
import {test} from 'node:test';import assert from 'node:assert/strict';import {openWater,seaOver,read,takes,REACH} from '../world/reach.js';
// a made-up sea of 60 by 60 squares with one reef of 3 by 3 in the east and a wall with a gap in the west
const n=60,c=REACH.cell,T=new Float32Array(n*n).fill(1);for(let j=28;j<31;j++)for(let i=44;i<47;i++)T[j*n+i]=0;for(let j=0;j<n;j++)if(j<25||j>34)for(let i=14;i<17;i++)T[j*n+i]=0;
const g={T,nx:n,nz:n,X0:0,Z0:0,cell:c},D=Math.PI/180,sea=(from,m=1.4,wf=from,ms=0)=>seaOver(g,{east:{m,from:from*D},west:{m,from:from*D},wind:{from:wf*D,ms},mid:n*c/2}),at=(d,i,j)=>read(g,d,(i+.5)*c,(j+.5)*c,{});
test('over open water the swell arrives whole, and runs the way it came',()=>{const r=at(sea(90),55,10);assert.ok(Math.abs(r.m-1.4)<.12,`${r.m}`);assert.ok(r.x<-.97)});
test('behind a reef it is lower, and fills in again further on',()=>{const d=sea(90),near=at(d,42,29).m,far=at(d,30,29).m,front=at(d,49,29).m;assert.ok(near<front*.75&&far>near&&far<front,`${near} ${far} ${front}`)});
test('through a gap it comes in and spreads; behind the wall it is quiet, yet not flat',()=>{const d=sea(270),gap=at(d,19,30).m,wall=at(d,19,8).m;assert.ok(gap>wall*1.6&&wall>.05,`${gap} ${wall}`)});
test('the side that looks away takes about half, never nothing',()=>{const r={m:1.4,x:-1,z:0,wind:0},a=takes(r,1,0,0,1),b=takes(r,-1,0,0,1);assert.ok(Math.abs(a-1.4)<.01&&b/a>.45&&b/a<.65)});
test('the wind raises its waves over open water: more with more wind and more water, and only for the side that looks into it',()=>{const d=sea(90,.5,270,8),near=at(d,18,8).wind,far=at(d,40,8).wind,less=at(sea(90,.5,270,4),40,8).wind;assert.ok(far>near*1.3&&far>less*1.8,`${near} ${far} ${less}`);const r={m:0,x:1,z:0,wind:.7};assert.ok(takes(r,-1,0,1,0)>.65&&takes(r,1,0,1,0)<.01)});
test('land and reef shut a square, deep water leaves it open',()=>{const O={X0:0,Z0:0,nx:8,nz:4,mpp:80},on=32,o=new Uint8Array(on*6);for(let i=0;i<on;i++)o[on+i]=i%8<4?255:40;const w=openWater(o,O);assert.equal(w.nx,2);assert.deepEqual([...w.T],[1,0])});
