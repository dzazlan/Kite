// The round map: the shade over the calm water behind an island
import test from 'node:test';import assert from 'node:assert/strict';import {createMaps,shadeOf} from '../map.js';import {shelter} from '../wind.js';
const DEG=Math.PI/180;
test('open wind has no shade, the calm behind an island a faint one, never more',()=>{assert.equal(shadeOf(1),0);assert.equal(shadeOf(.95),0);assert.ok(shadeOf(.8)>.03);assert.ok(shadeOf(.6)>shadeOf(.8));assert.ok(shadeOf(0)<=.34)});
// an island 200 m across in the middle, with trees; the map's own pictures are kept as they are drawn
const draw=from=>{const put=[];globalThis.ImageData=class{constructor(w,h){this.data=new Uint8ClampedArray(w*h*4)}};globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:(o,k)=>k==='putImageData'?im=>put.push(im.data.slice()):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{},set:()=>true})})};
  const at=(X,Z)=>{const d=Math.hypot(X,Z);return{sd:100-d,depth:Math.max(0,(d-100)*.05),y:0,veg:1}},m=createMaps({at});for(let i=0;i<60;i++)m.survey(0,0,from);return{put,at}};
test('it lies on the side the wind goes to, where the game takes the wind away, and turns with the wind',()=>{for(const deg of[45,270]){const from=deg*DEG,{put,at}=draw(from),im=put[put.length-1],a=(x,z)=>im[((Math.round(z/20+63.5))*128+Math.round(x/20+63.5))*4+3];assert.ok(put.length>=2);
  const down=[-Math.sin(from),Math.cos(from)];assert.ok(a(down[0]*160,down[1]*160)>12,`${a(down[0]*160,down[1]*160)}`);assert.equal(a(-down[0]*160,-down[1]*160),0);assert.equal(a(0,0),0,'the land stays clear');assert.equal(a(down[0]*900,down[1]*900),0);
  for(let x=-600;x<=600;x+=100)for(let z=-600;z<=600;z+=100){const g=at(x+10,z+10),want=g.sd>0?0:shadeOf(shelter(at,x+10,z+10,from))*255;assert.ok(Math.abs(im[((z/20+64)*128+x/20+64)*4+3]-want)<14,`${x} ${z}`)}}});
