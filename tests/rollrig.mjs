// The player's own rider with board, bar and lines, without a picture: hero file, drawings and pictures are stood in for. For roll.test.mjs
import fs from 'node:fs';import * as THREE from '../world/lib/three.module.min.js';
const none=new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='width'||k==='height'?16:none,apply:()=>none,set:()=>true});
globalThis.document??={createElement:()=>({width:16,height:16,getContext:()=>none,addEventListener(){}}),createElementNS:()=>({addEventListener(){}})};globalThis.createImageBitmap??=async()=>({width:16,height:16,close(){}});globalThis.self??=globalThis;
const {kitesurfers}=await import('../world/kitesurfers.js'),{createRules,KNOT}=await import('../rider.js');
const file=p=>fs.readFileSync(new URL('../world/data/'+p.split('/').pop(),import.meta.url)),V=(...a)=>({value:new THREE.Vector3(...a)});
/** jumps, rolls, does one trick more; gives how far a line stayed from the board where it crosses the board's plane (m, below 0: inside) */
export async function rollLagoon(side,roll,more,watch){globalThis.LZ_KITES=false;const X0=-26290,Z0=-218130,mat=u=>{const m=new THREE.MeshBasicMaterial();m.uniforms={uFl:{value:0},uDef:{value:new THREE.Vector3()},...u?.uniforms};return m};
  const ctx={view:{X:X0,Y:3,Z:Z0},org:{X:X0,Z:Z0},wx:{hour:10,rain:0},time:0,cam:{fov:60,position:new THREE.Vector3()},U:{uRes:{value:{y:500}}},scene:new THREE.Scene(),flag(){},on(){},std:mat,mat,tex:true,day:{uSun:V(.5,.7,.5),uSunC:V(1,1,1),uRip:{value:[new THREE.Vector4(),new THREE.Vector4()]}},ground:()=>-2,
    json:async p=>JSON.parse(file(p)),bin:async p=>{const b=file(p);return b.buffer.slice(b.byteOffset,b.byteOffset+b.length)},chart:{at:(X,Z,q={})=>Object.assign(q,{sd:-60,depth:2,lvl:0,y:-2,veg:0}),need:async()=>{}},m:{sky:{wind:(X,Y,Z,v)=>v.set(0,0,20*KNOT)},sea:{height:()=>0,feel:()=>0}}};
  const k=kitesurfers(ctx,()=>.5),R=createRules(k.tools);k.rules=R;const r=await k.ride(X0,Z0,{easy:false});r.size=12;r.in.pow=.6;const run=(s,c)=>{for(let i=0;i<s*60-.01;i++){Object.assign(r.in,c);ctx.time+=1/60;k(1/60);r.ev.length=0}};
  let board,lines;ctx.scene.traverse(o=>{if(o.name==='Kite_board')board=o;if(o.name==='Kite_lines_own')lines=o});assert(board&&lines,'his own board and lines are there');
  run(9,{x:.4*side});run(1.2,{jump:true});r.in.jump=false;let a=0,b=0,near=9,turned=0;const p=new THREE.Vector3(),q=new THREE.Vector3(),inv=new THREE.Matrix4();
  for(let i=0;i<420;i++){run(1/60,{x:R.left(r)>.9?0:.9*side});if(r.mode!=='air')break;if(!a&&r.t>.35)a=R.trick(r,roll);if(more&&!b&&r.t>(more===roll?.9:.6))b=R.trick(r,more);turned=Math.max(turned,Math.abs(r.rx));watch?.({k,ctx,board,lines,r});inv.copy(board.matrix).invert();const g=lines.geometry,A=g.attributes.iA.array,B=g.attributes.iB.array;
    for(let n=0;n<g.instanceCount;n++){p.fromArray(A,n*3).applyMatrix4(inv);q.fromArray(B,n*3).applyMatrix4(inv);if(p.y*q.y>0)continue;const u=p.y/(p.y-q.y);near=Math.min(near,Math.max(Math.abs(p.x+(q.x-p.x)*u)-.69,Math.abs(p.z+(q.z-p.z)*u)-.19))}}
  return{near,turned,k,ctx,board,lines,r}}
function assert(v,m){if(!v)throw Error(m)}
