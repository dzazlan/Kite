// The water under the board must run smoothly: quick strokes in its loudness are heard as scratching (Jazlan, 1 January 2027). The cutting tool says how uneven it makes it.
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {HIT} from '../sound.js';import {REAL} from '../recordings.js';
const b=readFileSync(new URL('../tools/sound/build.py',import.meta.url),'utf8');
test('water and spray only swell slowly and little',()=>{for(const n of['water','spray']){const m=b.match(new RegExp(`save\\('${n}',.*?lumps=([\\d.]+)`));assert.ok(+m[1]<=1.6,n)}assert.match(b,/\(\(\.12,\.5\),\.8\),\(\(\.5,1\.1\),\.4\)/);assert.ok(REAL.water_run.breath<=.05&&REAL.spray.breath<=.08)});
test('the board slaps seldom',()=>assert.ok(HIT.slap.pause>=1&&HIT.slap.often<=.5));
