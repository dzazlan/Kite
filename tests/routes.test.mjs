import test from 'node:test';
import assert from 'node:assert/strict';
import {reach,routes,drift,nearest,stepOf} from '../routes.js';
// a lagoon: land east of x=500, open ocean west of x=-500, shallows north of z=-1000
const water=(X,Z)=>X>500?0:X<-500?3:Z<-1000?1:2;
test('Headings are compass headings',()=>{const[x,z]=stepOf(90);assert.ok(x>.99&&Math.abs(z)<1e-9);assert.ok(stepOf(0)[1]<0)});
test('A leg ends where the good water does',()=>{const l=reach(water,0,0,90);assert.equal(l.stop,0);assert.ok(l.metres>=480&&l.metres<=500)});
test('A west wind blows to land, an east wind out to the ocean',()=>{assert.equal(drift(water,0,0,270).to,'land');assert.equal(drift(water,0,0,90).to,'ocean')});
test('In a west wind one rides north and south across it, and upwind to the west',()=>{
 const l=routes(water,0,0,270);assert.deepEqual(l.map(q=>q.deg),[0,180,318,222]);assert.ok(l.every(q=>Math.abs(((q.deg-270+540)%360)-180)>=45))});
test('A tap on land moves to the nearest water',()=>{const p=nearest(water,600,0);assert.ok(p[0]<=500);assert.equal(nearest(()=>0,0,0),null)});
