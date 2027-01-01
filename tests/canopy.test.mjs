// node --test tests/canopy.test.mjs : what trees of a real height and density take from the wind
import {test} from 'node:test';import assert from 'node:assert/strict';import {createCanopy,loss,guess,GRID} from '../world/canopy.js';import {createLee,N,CELL} from '../world/lee.js';
const belt=(tall,dense,from=2,to=8)=>k=>k>=from&&k<=to?[tall,dense]:null;
test('trees are counted into squares, and out again',()=>{const c=createCanopy(),X=new Float32Array([5,0,5,1,7,0,8,1]),off=c.add(X,new Float32Array([0,0,0,5,0,0,0,5]));const[h,d]=c.at(6,6);assert.ok(Math.abs(h-5.1)<.01);assert.ok(d>.2&&d<=1);assert.equal(c.at(30,6),null);off();assert.equal(c.size,0)});
test('the denser the wood, the less wind is left; no trees, no loss',()=>{let was=0;for(const d of[.1,.3,.6,1]){const q=loss(belt(8,d));assert.ok(q>was,d+' '+q);was=q}assert.ok(was>.55);assert.equal(loss(()=>null),0)});
test('tall trees reach further than low ones',()=>{const at=(tall,k0)=>loss(belt(tall,.8,k0,k0+6));assert.ok(at(14,15)>at(4,15)*1.8);assert.ok(at(14,3)>at(14,12));assert.ok(Math.abs(at(14,1)-at(4,1))<.2)});
test('low mangroves do not hold the wind of a kite up in the air, palms do',()=>{assert.ok(loss(belt(3.5,1),{low:12})<loss(belt(3.5,1))*.4);assert.ok(loss(belt(14,.8),{low:12})>.4)});
test('one tree beside the line is not a wood',()=>{assert.ok(loss((k,s)=>k===3&&s===0?[10,1]:null)<loss(belt(10,1))*.4)});
test('painted green is read as trees of a middle height',()=>{assert.equal(guess(0)[1],0);assert.ok(guess(1)[0]>=9&&guess(1)[1]===1)});
// ---------- common sense, for all winds and swells, on a shore with an island, a wood on its west half
const D=Math.PI/180,to=a=>[-Math.sin(a*D),Math.cos(a*D)],isle=(X,Z)=>({sd:120-Math.hypot(X,Z*.5),e:900-X,open:1,veg:0}),wood=(X,Z)=>Math.hypot(X,Z*.5)<100?[9,.8]:null;
const run=(swell,wind,cover)=>{const l=createLee(isle,cover);l.begin(0,0,to(swell),to(wind));while(!l.step(50));return(X,Z)=>{const o=(Math.floor(Z/CELL+N/2)*N+Math.floor(X/CELL+N/2))*4;return[...l.out.slice(o,o+3)].map(v=>v/255)}};
for(let a=0;a<360;a+=22.5)test('from '+a+' degrees: full sea in front of an island, less behind it',()=>{const f=run(a,a,wood),s=[Math.sin(a*D),-Math.cos(a*D)],p=(r)=>f(s[0]*r,s[1]*r),front=p(430),back=p(-Math.min(170/Math.hypot(s[0],s[1]*.5)+0,330));
  assert.ok(front[0]>.93&&front[1]>.9&&front[2]>.9,'front '+front);assert.ok(back[0]<front[0]&&back[1]<.5&&back[2]<.55,'back '+back);
  // and nowhere an edge like a step: from square to square on the water the change stays small
  let worst=0;for(let z=-600;z<600;z+=12)for(let x=-600;x<588;x+=12){if(isle(x,z).sd>-20||isle(x+12,z).sd>-20)continue;worst=Math.max(worst,Math.abs(f(x,z)[0]-f(x+12,z)[0]))}assert.ok(worst<.34,'step '+worst)});
test('trees on the island make its lee calmer than bare sand does',()=>{const a=run(270,270,wood)(200,0),b=run(270,270)(200,0);assert.ok(a[2]<b[2]*.8,a+' '+b);assert.equal(a[0],b[0])});
