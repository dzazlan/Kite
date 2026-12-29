import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {newer,versionIn,codeOf,checkUpdate} from '../ui/update.js';

test('versions are compared number by number',()=>{assert.ok(newer('1.10','1.9'));assert.ok(newer('2.0','1.12'));assert.ok(!newer('1.9','1.9'));assert.ok(!newer('1.8','1.9'))});
test('the version can be read out of the real main.js',()=>assert.match(versionIn(readFileSync(new URL('../main.js',import.meta.url),'utf8')),/^\d+\.\d+$/));
test("only the game's own page and code are fetched again",()=>assert.deepEqual(codeOf('https://a.io/Kite/?x=1',['https://a.io/Kite/main.js','https://a.io/Kite/ui/kit.css','https://a.io/Kite/home/town.png','https://b.io/x.js','https://a.io/Kite/main.js']),['https://a.io/Kite/?x=1','https://a.io/Kite/main.js','https://a.io/Kite/ui/kit.css']));
const run=async(there,fail)=>{const got=[],said=[];let reloaded=0;const fetch=async(u,o)=>{if(fail===u||fail==='all')throw new Error('offline');got.push([u,o.cache]);return{ok:true,text:async()=>`const VERSION='${there}';`,arrayBuffer:async()=>null}};
  const r=await checkUpdate({version:'1.9',page:'https://a.io/Kite/',loaded:['https://a.io/Kite/main.js'],fetch,say:s=>said.push(s),reload:()=>reloaded++});return{r,got,said,reloaded}};
test('nothing newer: says so and stays',async()=>{const x=await run('1.9');assert.equal(x.r,'same');assert.equal(x.reloaded,0);assert.equal(x.got.length,1);assert.equal(x.got[0][1],'no-store')});
test('a newer one: every file of code past the cache, then start again',async()=>{const x=await run('2.0');assert.equal(x.reloaded,1);assert.deepEqual(x.got.slice(1),[['https://a.io/Kite/','reload'],['https://a.io/Kite/main.js','reload']]);assert.match(x.said.at(-1),/v2\.0/)});
test('offline, or a file that fails: no restart',async()=>{for(const f of['all','https://a.io/Kite/main.js']){const x=await run('2.0',f);assert.equal(x.r,'failed');assert.equal(x.reloaded,0)}});
