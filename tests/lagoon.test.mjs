// The tides, and what the reef leaves of the swell, against what was measured in the Maldives (see world/lagoon.js)
import test from 'node:test';import assert from 'node:assert/strict';
import {TIDE,moving,arrival,slant,reefOf,heightAt,peaked,waves,wavenumber} from '../world/lagoon.js';
import {swellOf,seaOf} from '../wind.js';
const beach=(o,tide)=>{const r=reefOf({T:14,open:.8,meet:.8,wind:7,on:.3,...o,tide});return Math.hypot(...heightAt(310,r,1+tide))},flat=(o,tide)=>{const r=reefOf({T:14,open:.8,meet:.8,wind:7,on:.3,...o,tide});return Math.hypot(...heightAt(40,r,.75+tide))};
test('low and high water are those of the gauge at Hanimaadhoo',()=>{const ft=.3048;assert.ok(Math.abs(TIDE.low-(2.5-3.4)*ft)<.01);assert.ok(Math.abs(TIDE.high-(4.3-3.4)*ft)<.01);assert.ok(Math.abs(TIDE.lowest-(2-3.4)*ft)<.01);assert.ok(Math.abs(TIDE.highest-(4.6-3.4)*ft)<.01)});
test('the moving tide stays between the lowest and the highest water',()=>{let a=9,b=-9;for(let t=0;t<40;t+=.05){a=Math.min(a,moving(t));b=Math.max(b,moving(t))}assert.ok(a>=TIDE.lowest&&b<=TIDE.highest&&b-a>.5)});
test('the swell is never shorter than 10 seconds, whatever the month, the wind or the settings',()=>{for(let m=0;m<12;m++){assert.ok(swellOf(m).T>=10);assert.ok(seaOf(m,{knots:30,from:1}).T>=10);assert.ok(seaOf(m,{knots:12,from:1},{T:6}).T>=10)}});
test('the tide decides how much crosses the reef',()=>{const o={swell:1.7};assert.ok(flat(o,TIDE.low)<flat(o,TIDE.high)*.72);assert.ok(beach(o,TIDE.low)<beach(o,TIDE.high)*.8);assert.ok(beach(o,TIDE.high)>.22&&beach(o,TIDE.high)<.5,'a real wave at high water')});
test('bigger swell brings bigger waves to the beach, but never more than the depth allows',()=>{assert.ok(beach({swell:2.5},TIDE.high)>beach({swell:1},TIDE.high));for(const s of[1,3,6])assert.ok(beach({swell:s},TIDE.highest)<=.55*(1+TIDE.highest+.22*s)+1e-9)});
test('waves get lower the further they go in',()=>{const r=reefOf({swell:1.7,T:14});let was=9;for(let e=20;e<700;e+=20){const h=Math.hypot(...heightAt(e,r,1));assert.ok(h<=was+1e-9);was=h}});
test('the swell and the wind waves have the height asked for',()=>{const w=waves(12,1,0,1,7.5);for(const l of[w.slice(0,4),w.slice(4)])assert.ok(Math.abs(4*Math.sqrt(l.reduce((a,q)=>a+q.gain**2,0)/2)-1)<1e-9)});
test('long waves over a shallow floor run at the speed of shallow water',()=>{const d=1,T=14;assert.ok(Math.abs(2*Math.PI/T/wavenumber(T,d)-Math.sqrt(9.81*d))<.1)});
test('peaked crests: narrow above, flat below, as strong as a sine and level on the whole',()=>{const[k,m,c]=peaked(.35,40,1),n=4096;let a=0,q=0,up=0;for(let i=0;i<n;i++){const v=(Math.exp(k*(Math.sin(i/n*2*Math.PI)-1))-m)*c;a+=v/n;q+=v*v/n;if(v>0)up++}assert.ok(Math.abs(a)<.01);assert.ok(Math.abs(q-.5)<.01);assert.ok(up/n<.4)});

test('waves in the lagoon come from where the swell comes from, not from the far side of the nearest beach',async()=>{const {bearing}=await import('../world/lagoon.js'),deg=a=>a*180/Math.PI,off=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
  // a reef along x = 0, ocean in the east; a round island of 300 m to the north
  const at=(X,Z)=>({e:-X,sd:300-Math.hypot(X+900,Z+1200)}),W=[-1,0];
  assert.ok(off(bearing(at,-900,0,W),Math.PI)<.05,'between the islands, swell from the east: to the west');assert.ok(off(bearing(at,-900,-780,W),Math.PI)<.6,'south of the island: still mostly to the west');
  assert.ok(off(bearing(at,-560,-1200,W),Math.PI)<.05,'its beach on the east side: straight on');const lee=bearing(at,-1300,-1200,W);assert.ok(off(lee,Math.PI)<.3,`behind it: not back on to the beach ${deg(lee)}`);
  const s=Math.SQRT1_2,o=bearing(at,-900,600,[-s,-s]),t=off(o,Math.PI);assert.ok(t>.2&&t<.6&&Math.sin(o)<0,`from the south-east it turns towards the reef's normal, but keeps some of its way ${deg(o)}`)});

// [slant in degrees, swell, seconds, tide, then the height 60, 100, 160, 250 and 400 m behind the edge] as REEF3D gave them over this game's reef, 1 January 2027
const RUNS=[[0,.76,9.5,.27,.27,.20,.16,.14,.12],[0,.75,13,0,.34,.27,.21,.17,.13],[0,1.31,9.5,.27,.44,.36,.30,.21,.20],[0,1.43,13,.27,.62,.50,.41,.32,.26],[0,1.89,9.5,.27,.63,.53,.45,.29,.23],[0,2.06,13,.27,.79,.64,.54,.47,.41],[0,2.87,9.5,.27,.80,.64,.52,.45,.38],[0,2.86,13,.27,1.05,.86,.73,.63,.47],[0,1.18,9.5,-.27,.30,.22,.20,.18,.15],[30,1.34,9.5,.27,.39,.30,.25,.22,.20],[50,1.32,9.5,.27,.32,.24,.20,.18,.15],[67.5,1.3,9.5,.27,.25,.19,.16,.14,.12]];
test('the waves behind the reef are those REEF3D worked out',()=>{let n=0,sum=0;for(const[a,swell,T,tide,...h]of RUNS){const r=reefOf({swell,T,tide,meet:Math.cos(a*Math.PI/180),wind:0});h.forEach((want,i)=>{const e=[60,100,160,250,400][i],got=heightAt(e,r,(e<85?.55:1.05)+tide)[0];n++;sum+=Math.abs(got/want-1);assert.ok(Math.abs(got-want)<.05+.33*want,`${a} deg ${swell} m ${T} s, ${e} m in: ${got.toFixed(2)} for ${want}`)})}assert.ok(sum/n<.17,'off by '+sum/n)});
test('a swell along the reef brings far less over than one that runs straight at it',()=>{assert.ok(slant(Math.cos(67.5*Math.PI/180))<.55);assert.ok(slant(0)<.15);assert.ok(Math.abs(slant(1)-1)<1e-9);
  const at=(X,Z)=>({e:-X,sd:-500}),w=a=>[-Math.cos(a),-Math.sin(a)];assert.ok(arrival(at,-600,0,w(0)).cos>.97);assert.ok(Math.abs(arrival(at,-600,0,w(1)).cos-Math.cos(1))<.06);assert.ok(arrival(at,-600,0,[1,0]).cos<.25,'from behind')});
