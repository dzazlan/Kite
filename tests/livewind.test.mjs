import test from 'node:test';
import assert from 'node:assert/strict';
import {PLACES,parse,parseGrid,rating,hourOf,windows,load,geoOf,metresOf,airUrl} from '../livewind.js';
const air={hourly:{time:[0,3600,7200],wind_speed_10m:[18,null,8],wind_gusts_10m:[24,20,9],wind_direction_10m:[270,260,90],weather_code:[1,1,95]}};
const sea={hourly:{time:[0],swell_wave_height:[1.2],swell_wave_direction:[150],swell_wave_period:[12],sea_level_height_msl:[.3]}};
test('Hours without wind are left out and what is missing stays missing',()=>{
 const h=parse(air,sea);assert.equal(h.length,2);assert.deepEqual(h[0].swell,{m:1.2,from:150,T:12});assert.equal(h[0].level,.3);assert.equal(h[1].swell,null);assert.equal(h[1].air,null);assert.equal(parse(null,null).length,0)});
test('A west wind on the grid blows to the east',()=>{const[[a]]=parseGrid([air]);assert.ok(a.u>17.9&&Math.abs(a.v)<1e-9)});
test('Ratings, the Maldives hour, places and the units asked for',()=>{
 assert.equal(rating({knots:18,gust:22,code:0})[0],'Good');assert.equal(rating({knots:8,gust:9,code:95})[1],'bad');assert.equal(hourOf(0),5);assert.match(airUrl(PLACES.faru),/wind_speed_unit=kn/);
 assert.ok(PLACES.faru.lat>PLACES.funadhoo.lat);const q=geoOf(-30000,-220000),m=metresOf(q.lat,q.lon);assert.ok(Math.abs(m.X+30000)<1e-6&&Math.abs(m.Z+220000)<1e-6)});
test('The best window is the longest daylight run of kiting wind',()=>{
 const h=Array.from({length:24},(_,i)=>({t:i*3600-18000,knots:i>=9&&i<14||i===16?18:5,gust:20,code:0}));
 const[d]=windows(h);assert.equal(d.from,9);assert.equal(d.to,14);assert.equal(d.low,18)});
test('A failed forecast is an error, a failed sea only leaves the sea out',async()=>{
 const get=async u=>u.includes('marine')?{ok:false,status:500}:{ok:true,json:async()=>air};
 assert.equal((await load(PLACES.funadhoo,get))[0].swell,null);await assert.rejects(load(PLACES.funadhoo,async()=>({ok:false,status:429})))});
