// The dark patches on the sea stand where the kite feels more wind: the sea's shader and stage.js must reckon the same
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
const read=f=>fs.readFileSync(new URL('../world/'+f,import.meta.url),'utf8');
test('the sea shows the gusts that pull at the kite',()=>{
  const src=read('stage.js'),take=re=>src.match(re)[0],wind={from:1.1,ms:8,gust:.24},time={now:73.4};
  const{windAt,gusts}=Function('wind','time','sin','cos',take(/function windAt[^\n]*/)+'\n'+take(/const gusts=[^\n]*/)+'\nreturn{windAt,gusts}')(wind,time,Math.sin,Math.cos);
  const line=read('shaders.js').match(/float ga=.*?puffs=(.50\*sin.*?);/);assert.ok(line,'the shader has its three waves');
  const CX=-26000,CZ=-218000,[x,y,z,w]=gusts(CX,CZ),uGust={x,y,z,w},dx=-Math.sin(wind.from),dz=Math.cos(wind.from),f=Function('uGust','ga','gb','sin','return '+line[1]);
  for(const[X,Z]of[[0,0],[130,-40],[-700,350],[1900,2600]]){const n=f(uGust,(X*dx+Z*dz)/90,(X*dz-Z*dx)/140,Math.sin),real=(windAt(CX+X,CZ+Z).ms/wind.ms-1)/wind.gust;assert.ok(Math.abs(n-real)<1e-6,`${n} ${real}`)}
  assert.ok(w>.9);wind.gust=0;assert.equal(gusts(CX,CZ)[3],0)});
