import test from 'node:test';import assert from 'node:assert/strict';
import {PROFILES,SITE,depthAt,arriving,wave,onSite,sample,ledge,through,onFlat} from '../world/reef.js';
const east=95*Math.PI/180,swell={m:1.6,from:east,T:12};
/** first e, coming in from the sea, where a crest has broken */
const breaksAt=(p,c=swell,tide=0)=>{const a=arriving(c);for(let e=-160;e<220;e+=1)if(wave(depthAt(p,e)+tide,a).broken>.5)return e;return null};
test('the steep reef throws it all at once, the gradual one spills over a wider stretch',()=>{const a=arriving(swell),span=p=>{let n=0;for(let e=-160;e<220;e++){const b=wave(depthAt(p,e),a).broken;if(b>.02&&b<.98)n++}return n};assert.ok(span(PROFILES.steep)<10);assert.ok(span(PROFILES.gradual)>25)});
test('the channel does not break, even with a big swell at low tide',()=>assert.equal(breaksAt(PROFILES.channel,{...swell,m:3},-.5),null));
test('low tide and a bigger swell break further out',()=>{const p=PROFILES.gradual;assert.ok(breaksAt(p,swell,-.5)<breaksAt(p,swell,.5));assert.ok(breaksAt(p,{...swell,m:2.6})<breaksAt(p,{...swell,m:1}))});
test('a broken wave is never higher than the water lets it be',()=>{const a=arriving({...swell,m:3});for(const d of[.3,.8,2])assert.ok(wave(d,a).H<=.8*d+.1+1e-9)});
test('swell from behind the island bends round it: less than half as high, but the reef is never flat',()=>{const k=arriving({...swell,from:east+Math.PI}).H0/arriving(swell).H0;assert.ok(k>.3&&k<.55,`${k}`)});
test('the crest breaks at one end of the reef first, so it peels',()=>{const p=PROFILES.gradual,a=arriving(swell),at=s=>wave(depthAt(p,-10-ledge(p,s)),a).broken;assert.ok(at(-80)>.9&&at(80)<.3,`${at(-80)} ${at(80)}`)});
test('the site lies where it says and ends at its sides',()=>{assert.ok(Math.abs(onSite(SITE.X,SITE.Z).w-1)<1e-9);assert.equal(onSite(SITE.X,SITE.Z+400).w,0);assert.ok(sample(PROFILES.steep,SITE.X,SITE.Z,3,swell).H>.5)});
test('more gets over the reef at high tide, with more swell and with wind from the sea',()=>{const c={H0:1.6,tide:0};assert.ok(through({...c,tide:-.5})<through(c)&&through(c)<through({...c,tide:.5}));assert.ok(through({...c,H0:.6})<through(c));assert.ok(through({...c,clean:-1})>through(c)&&through({...c,clean:1})<through(c))});
test('a channel lets far more through than the reef, even at low tide',()=>assert.ok(through({H0:1.6,tide:-.5,gap:1})>3*through({H0:1.6,tide:-.5})));
test('what got over dies away across the flat, sooner at low tide',()=>{const c=tide=>({H0:1.6,tide});assert.ok(onFlat(250,c(0))<onFlat(130,c(0)));assert.ok(onFlat(200,c(.5))/through(c(.5))>onFlat(200,c(-.5))/through(c(-.5)));assert.equal(onFlat(20,c(0)),0)});
test('the reef ends softly: no step along its sides, and no straight ledge',()=>{let last=onSite(SITE.X,SITE.Z-400).w;for(let dz=-400;dz<=400;dz+=5){const w=onSite(SITE.X,SITE.Z+dz).w;assert.ok(Math.abs(w-last)<.1,`${dz}: ${last} ${w}`);last=w}
  const p=PROFILES.steep;assert.ok(Math.abs(ledge(p,260))<1e-9&&Math.abs(ledge(p,-260))<1e-9);const d=s=>ledge(p,s+10)-ledge(p,s);assert.ok(Math.abs(d(0)-d(30))>1)});
