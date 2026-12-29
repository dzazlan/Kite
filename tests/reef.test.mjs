import test from 'node:test';import assert from 'node:assert/strict';
import {PROFILES,SITE,depthAt,arriving,wave,onSite,sample} from '../world/reef.js';
const east=95*Math.PI/180,swell={m:1.6,from:east,T:12};
/** first e, coming in from the sea, where a crest has broken */
const breaksAt=(p,c=swell,tide=0)=>{const a=arriving(c);for(let e=-160;e<220;e+=1)if(wave(depthAt(p,e)+tide,a).broken>.5)return e;return null};
test('the steep reef throws it all at once, the gradual one spills over a wider stretch',()=>{const a=arriving(swell),span=p=>{let n=0;for(let e=-160;e<220;e++){const b=wave(depthAt(p,e),a).broken;if(b>.02&&b<.98)n++}return n};assert.ok(span(PROFILES.steep)<10);assert.ok(span(PROFILES.gradual)>25)});
test('the channel does not break, even with a big swell at low tide',()=>assert.equal(breaksAt(PROFILES.channel,{...swell,m:3},-.5),null));
test('low tide and a bigger swell break further out',()=>{const p=PROFILES.gradual;assert.ok(breaksAt(p,swell,-.5)<breaksAt(p,swell,.5));assert.ok(breaksAt(p,{...swell,m:2.6})<breaksAt(p,{...swell,m:1}))});
test('a broken wave is never higher than the water lets it be',()=>{const a=arriving({...swell,m:3});for(const d of[.3,.8,2])assert.ok(wave(d,a).H<=.8*d+.1+1e-9)});
test('swell from behind the island does not reach the reef',()=>assert.ok(arriving({...swell,from:east+Math.PI}).H0<.01));
test('the crest breaks at one end of the reef first, so it peels',()=>{const p=PROFILES.gradual,a=arriving(swell),at=s=>wave(depthAt(p,-10-p.skew*s),a).broken;assert.ok(at(-80)>.9&&at(80)<.3,`${at(-80)} ${at(80)}`)});
test('the site lies where it says and ends at its sides',()=>{assert.ok(Math.abs(onSite(SITE.X,SITE.Z).w-1)<1e-9);assert.equal(onSite(SITE.X,SITE.Z+400).w,0);assert.ok(sample(PROFILES.steep,SITE.X,SITE.Z,3,swell).H>.5)});
