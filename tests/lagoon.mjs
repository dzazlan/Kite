// The game's real rider without a picture, for the tests
import fs from 'node:fs';import * as THREE from '../world/lib/three.module.min.js';import {kitesurfers} from '../world/kitesurfers.js';import {createRules,kiteFor,KNOT} from '../rider.js';
const file=p=>fs.readFileSync(new URL('../world/data/'+p.split('/').pop(),import.meta.url));
/** a lagoon without end, or with a beach where land(X,Z) says so. Wind blows to the south: right is west */
export async function lagoon({kn=16,size,easy=false,land=()=>false,shore,water=()=>0}={}){const o={kn};globalThis.LZ_KITES=false;
  const mat=u=>{const m=new THREE.MeshBasicMaterial();m.uniforms={uFl:{value:0},...u?.uniforms};return m},ctx={view:{X:-26290,Y:3,Z:-218130},org:{X:-26290,Z:-218130},wx:{hour:10,rain:0},time:0,cam:{fov:60},U:{uRes:{value:{y:500}}},scene:new THREE.Scene(),flag(){},on(){},std:mat,mat,
    json:async p=>JSON.parse(file(p)),bin:async p=>{const b=file(p);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)},
    chart:{at:(X,Z,q={})=>Object.assign(q,shore?{sd:shore(X,Z),depth:Math.max(0,Math.min(2,-shore(X,Z)*.06)),y:Math.max(-2,Math.min(2,shore(X,Z)*.06)),veg:shore(X,Z)>15?1:0}:land(X,Z)?{sd:9,depth:0,y:.6,lvl:0}:{sd:-60,depth:2,y:-2,lvl:0}),need:async()=>{}},m:{sky:{wind:(X,Y,Z,v)=>v.set(0,0,o.kn*KNOT)},sea:{height:(X,Z)=>water(X,Z)}}};
  const k=kitesurfers(ctx,()=>.5),R=createRules(k.tools);k.rules=R;const r=await k.ride(-26290,-218130,{easy});r.size=size||kiteFor(kn);r.in.pow=.6;
  const log=[],run=(s,c={},until)=>{for(let i=0;i<s*60;i++){Object.assign(r.in,typeof c==='function'?c(i/60):c);ctx.time+=1/60;k(1/60);for(const e of r.ev.splice(0))log.push(e);if(until?.())return i/60}return s};
  return{o,k,R,r,log,run,has:n=>log.find(e=>e.k===n),clear:()=>log.length=0,
    /** rides, jumps after holding for h seconds, then f(seconds in the air); x: how he steers in the last .9 seconds */
    jump(h=1.2,f=()=>{},x=.9){run(8,{x:.4,y:0,jump:false});log.length=0;run(h,{jump:true});r.in.jump=false;let t=0;for(;t<9;t+=1/60){run(1/60,{x:t<.2||R.left(r)>.9?0:x});f(r.t,t);if(t>.1&&r.mode!=='air'&&(this.has('land')||this.has('wipe')))break}return this}}}
