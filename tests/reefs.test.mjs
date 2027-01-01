// node --test tests/reefs.test.mjs : the shape that every island's reef gets
import {test} from 'node:test';import assert from 'node:assert/strict';import {shapeReef,pavement,spurAt} from '../world/reefs.js';
// a straight reef: the sea in the east, its edge at x = 0
const at=(e,z=0,open=1,y=-3)=>shapeReef(-e,z,y,e,-200,open,1,0),line=(e,open=1,y)=>Array.from({length:120},(_,i)=>at(e,i*4,open,y)[0]),mean=a=>a.reduce((p,q)=>p+q)/a.length;
test('the pavement lies half a metre down, and is wider towards the ocean',()=>{for(const e of[20,45,70]){const m=mean(line(e));assert.ok(m<-.4&&m>-.8,e+' '+m)}assert.ok(pavement(1)>2*pavement(0));assert.ok(mean(line(60,0))<mean(line(60,1)))});
test('nowhere does a reef stand out of the water at mean tide, and a board has water over it',()=>{for(let e=-120;e<190;e+=3)for(let z=0;z<300;z+=7){const y=at(e,z)[0];assert.ok(y<-.25&&y>-80,e+' '+z+' '+y)}});
test('outside it falls off, the farther the deeper',()=>{let was=0;for(const e of[-5,-20,-40,-60,-80]){const m=mean(line(e));assert.ok(m<was-.8,e+' '+m);was=m}});
test('spurs and grooves stand side by side on the slope, and run straight out to sea',()=>{const a=line(-25);assert.ok(Math.max(...a)-Math.min(...a)>1.2);let same=0,n=0;for(let z=0;z<800;z+=5){n++;if(Math.abs(spurAt(15,z,-15,1,0)-spurAt(40,z,-40,1,0))<.45)same++}assert.ok(same/n>.75,same/n)});
test('no step in the ground from one dot to the next',()=>{for(let z=0;z<400;z+=5)for(let e=0;e<185;e+=5)assert.ok(Math.abs(at(e,z)[0]-at(e+5,z)[0])<1.3)});
test('the beach, the land, and the lagoon far behind stay as the map has them',()=>{assert.equal(shapeReef(0,0,1.2,50,20,1,1,0)[0],1.2);assert.equal(shapeReef(0,0,-.4,50,-5,1,1,0)[0],-.4);assert.equal(at(200)[0],-3);assert.ok(Math.abs(at(170)[0]+3)<.05)});
