import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {lagoonWave} from '../world/lagoon.js';
// the height that chop() of the shader gives, read from its own text and turned into JavaScript, so that both are really worked out and compared
const glsl=readFileSync(new URL('../world/shaders.js',import.meta.url),'utf8'),src=glsl.slice(glsl.indexOf('vec4 chop(vec2 p){')+18);
const js=src.slice(0,src.indexOf('return vec4(')).replace(/vec2 |float /g,'let ').replace('vec2(-d.y,d.x)','{x:-d.y,y:d.x}')+'return '+src.match(/return vec4\((.*?),d\*/s)[1];
const run=new Function('p','uTime','uWdir','turn','dot','sin','exp',js),turn=(p,a)=>({x:Math.cos(a)*p.x-Math.sin(a)*p.y,y:Math.sin(a)*p.x+Math.cos(a)*p.y}),dot=(a,b)=>a.x*b.x+a.y*b.y;
const seen=(x,z,t,wx,wz)=>run({x,y:z},t,{x:wx,y:wz},turn,dot,Math.sin,Math.exp);
test('the water one rides on is the water one sees',()=>{for(let i=0;i<60;i++){const x=i*37.3-900,z=i*-51.7+400,t=i*3.1,w=i*.4,c=Math.cos(w),s=Math.sin(w);assert.ok(Math.abs(seen(x,z,t,c,s)-lagoonWave(x,z,t,c,s))<1e-9)}});
test('the lagoon keeps to small swells',()=>{let lo=9,hi=-9;for(let i=0;i<20000;i++){const h=lagoonWave(i*1.37%700,i*2.11%900,i*.05,-1,0);lo=Math.min(lo,h);hi=Math.max(hi,h)}assert.ok(hi>.15&&hi<.45,'crest '+hi);assert.ok(lo<-.08&&lo>-.25,'trough '+lo)});
