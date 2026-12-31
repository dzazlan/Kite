// node --test tests/wind.test.mjs
import test from 'node:test';import assert from 'node:assert/strict';
import {windDay,month,shelter,pointOf,lagoonFor,LAGOONS,STRENGTHS} from '../wind.js';
const DEG=Math.PI/180;
test('every month blows from where the station measured it, give or take 12 degrees',()=>{const P=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  for(let m=0;m<12;m++)for(const s of STRENGTHS)for(let i=0;i<30;i++){const d=windDay(m,s),q=month(m);assert.equal(q.from.length,4);assert.ok(d.knots>9&&d.knots<27);assert.ok(q.from.some(p=>p!=='VRB'&&Math.abs(Math.atan2(Math.sin(d.from-P.indexOf(p)*22.5*DEG),Math.cos(d.from-P.indexOf(p)*22.5*DEG)))<12.1*DEG),`${m}`)}});
test('December is easterly and July westerly',()=>{for(let i=0;i<60;i++){assert.match(pointOf(windDay(11).from),/E$/);assert.match(pointOf(windDay(6).from),/W/)}});
test('strong is more than good, good more than light',()=>{const f=s=>windDay(6,s,()=>.5).knots;assert.ok(f('strong')>f('good')&&f('good')>f('light'))});
test('the wind is weaker behind an island only',()=>{const at=(X,Z)=>({sd:Math.abs(Z)<60&&X>-200&&X<-60?20:-50,veg:1});assert.ok(shelter(at,0,0,270*DEG)<.75);assert.equal(shelter(at,0,0,90*DEG),1);assert.equal(shelter(at,0,400,270*DEG),1)});
test('the lagoon fits the wind',()=>{assert.equal(lagoonFor(80*DEG),LAGOONS.E);assert.equal(lagoonFor(-95*DEG),LAGOONS.W);assert.equal(lagoonFor(-22*DEG),LAGOONS.N)});
test('a bare sandbank takes no wind; a few trees take a little, a thick wood much more',()=>{const behind=(veg,thin)=>shelter((X,Z)=>({sd:X>-200&&X<-30?20:-50,veg:thin&&Math.abs(Z)>5?0:veg}),0,0,270*DEG);
  assert.equal(behind(0),1);assert.equal(behind(.04),1);const few=behind(.3),wood=behind(3);assert.ok(few<.99&&few>.85,`${few}`);assert.ok(wood<.68,`${wood}`);assert.ok(behind(3,true)>wood+.1,'one thin line of trees is not a wood')});

test('the sun goes with the months: south in December, north in June, overhead in April and September',async()=>{const {sunOf}=await import('../wind.js'),d=[...Array(12)].map((_,m)=>sunOf(m).dec*180/Math.PI);assert.ok(d[11]<-22.5&&d[5]>22.5);assert.ok(Math.abs(d[3]-6.2)<5&&Math.abs(d[8]-6.2)<5);for(let m=0;m<12;m++){const n=sunOf(m).noon;assert.ok(n>11.8&&n<12.4,`${n}`)}});
