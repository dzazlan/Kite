// The drone behind the main menu, without a browser.
import test from 'node:test';import assert from 'node:assert/strict';import {SHOTS,CUT,film} from '../tour.js';
const LONG=SHOTS.reduce((a,s)=>a+s.secs,0);
test('the drone stays high up, near Funadhoo and Farukolhu, and looks down',()=>{for(let t=0;t<LONG;t+=.5){const q=film(t);assert.ok(q.Y>=200&&q.Y<1000,`${t} ${q.Y}`);assert.ok(Math.hypot(q.X+26600,q.Z+218800)<3200,`${t}`);assert.ok(q.pitch<-.2)}});
test('it glides: no jump inside a shot, and every cut is in the dark',()=>{let a=film(0);for(let t=.05;t<LONG*1.2;t+=.05){const b=film(t),d=Math.hypot(b.X-a.X,b.Y-a.Y,b.Z-a.Z);if(b.name===a.name)assert.ok(d<6,`${t} ${d}`);else assert.ok(a.dark>.9&&b.dark>.9);a=b}assert.equal(film(CUT+1).dark,0)});
test('both islands are shown',()=>{const n=SHOTS.map(s=>s.name).join();assert.match(n,/Funadhoo/);assert.match(n,/Farukolhu/)});
