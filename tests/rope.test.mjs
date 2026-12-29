import test from 'node:test';import assert from 'node:assert/strict';import {createRope,ROPE} from '../world/player/lines.js';
const a=[0,1,0],b=[0,16,-15],N=ROPE.pieces,mid=p=>{const i=N/2*3,m=[p[i],p[i+1],p[i+2]],t=.5,s=a.map((v,k)=>v+(b[k]-v)*t);return Math.hypot(...m.map((v,k)=>v-s[k]))};
const run=(R,s,sag,o={})=>{let p;for(let i=0;i<s*60;i++)p=R.step(1/60,o.a||a,o.b||b,sag,o);return p};
test('a tight line is straight',()=>{const R=createRope();assert.ok(mid(run(R,1,0))<.02)});
test('slack comes gradually, not in one picture',()=>{const R=createRope();run(R,1,0);const at=[1/60,.2,.6,3].map((s,i,A)=>mid(run(R,s-(A[i-1]||0),1.5)));assert.ok(at[0]<.1,`${at}`);assert.ok(at[1]>at[0]&&at[2]>at[1],`${at}`);assert.ok(at[3]>.8&&at[3]<2.6,`${at}`)});
test('pulled again it comes tight, and no point is ever a bad number',()=>{const R=createRope();run(R,3,1.5,{wind:[1,0,0]});const p=run(R,1.5,0);assert.ok(mid(p)<.1,`${mid(p)}`);assert.ok([...p].every(Number.isFinite))});
test('the ends stay where they are held, and a jump of the ends does not fling it',()=>{const R=createRope();run(R,1,1);const far=[100,16,-15],p=R.step(1/60,[100,1,0],far,1,{});assert.deepEqual([...p.slice(N*3,N*3+3)].map(Math.round),far);for(let i=0;i<=N;i++)assert.ok(Math.abs(p[i*3]-100)<3)});
test('on the water it lies on the sea',()=>{const R=createRope(),p=run(R,3,2.5,{a:[0,.2,0],b:[0,.2,-18],sea:()=>0});for(let i=1;i<N;i++)assert.ok(p[i*3+1]>=-1e-6)});
test('carried along at speed, a nearly tight line stays nearly straight',()=>{const R=createRope();let p;for(let i=0;i<300;i++){const x=i/60*11;p=R.step(1/60,[x,1,0],[x,16,-15],.2,{})}
  const m=N/2*3,x=299/60*11;assert.ok(Math.hypot(p[m]-x,p[m+1]-8.5,p[m+2]+7.5)<.45,`${Math.hypot(p[m]-x,p[m+1]-8.5,p[m+2]+7.5)}`)});
