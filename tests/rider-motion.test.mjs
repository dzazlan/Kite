import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {animateRider} from '../world/rider-pose.js';
import * as T from '../world/lib/three.module.min.js';
import {jointsOf} from '../world/player/rider.js';

const data=readFileSync(new URL('../world/data/rider.glb',import.meta.url));
const doc=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
const nodes=new Map();
function walk(i,parent){
 const n=doc.nodes[i],m=new T.Matrix4();
 if(n.matrix)m.fromArray(n.matrix);else m.compose(new T.Vector3(...(n.translation||[0,0,0])),new T.Quaternion(...(n.rotation||[0,0,0,1])),new T.Vector3(...(n.scale||[1,1,1])));
 m.premultiply(parent);nodes.set(n.name,{p:m.elements.slice(12,15),y:new T.Vector3(...m.elements.slice(4,7)).normalize().toArray()});
 for(const k of n.children||[])walk(k,m);
}
for(const i of doc.scenes[doc.scene??0].nodes)walk(i,new T.Matrix4());
const j=jointsOf(k=>nodes.get(k)),U=Array.from({length:57},()=>new T.Vector4());
function P(i,v){
 return new T.Vector3(...U.slice(i*3,i*3+3).map(a=>a.dot(new T.Vector4(...v,1))));
}
const state=()=>({D:[.7,.55,-.47],side:1,ph:0,th:0,off:0,mode:'ride',roll:0,u:9,steer:0,in:{pow:.54,aside:0},look:.9,face:.2,lean:.63,hp:.71,pitch:.06,edge:.34,squat:0,grab:0,free:0,rx:0,ry:0,X:0,Z:0,y:0});
const near=(a,b,message)=>assert.ok(a.distanceTo(b)<.0001,message+' gap '+a.distanceTo(b));
function rig(r){
 for(const v of U)assert.ok(v.toArray().every(Number.isFinite));
 for(let i=0;i<19;i++){
  const [a,b,c]=U.slice(3*i,3*i+3).map(v=>new T.Vector3(v.x,v.y,v.z));
  assert.ok(Math.abs(a.dot(b.clone().cross(c))-1)<1e-5,'bad bone basis '+i);
 }
 for(const [s,arm,leg,g] of [['L',5,11,1],['R',8,14,-1]]){
  for(const [k,a,b] of [['ua',2,arm],['fa',arm,arm+1],['ha',arm+1,arm+2],['th',0,leg],['sh',leg,leg+1],['fo',leg+1,leg+2]])
   near(P(a,j[k+s]),P(b,j[k+s]),k+s);
  if(!r.lost&&!r.bo&&!r.foot&&!r.grab)near(P(leg+2,j['fo'+s]),P(18,[g*(.25-.055*Math.sin(.21)),.036+j['fo'+s][1],-.055*Math.cos(.21)]),'strap '+s);
 }
}
test('Both tacks, changing kite height, steering and power keep hands on grips and feet in straps',()=>{
 for(const hz of [20,30,60,120]){
  const r=state();
  for(let n=0;n<4*hz;n++){
   const t=r.ph=n/hz;r.side=t<2?1:-1;r.u=r.side*10;r.edge=.39+.2*Math.cos(2*t);r.off=.36*Math.sin(t);
   const a=1.4*Math.cos(t*3),h=.78+.79*Math.sin(t*4);
   r.D=[Math.cos(h)*Math.sin(a),Math.sin(h),-Math.cos(h)*Math.cos(a)];
   r.in.pow=.5+.5*Math.sin(t*2.6);r.in.aside=Math.sin(t*4);r.steer=Math.sin(t*6);
   animateRider(r,j,U,1/hz,0);rig(r);
   near(P(7,j.gripL),P(17,[.148,0,0]),'L hand');near(P(10,j.gripR),P(17,[-.148,0,0]),'R hand');
  }
 }
});
test('The lead leg extends and the rear knee flexes on either tack',()=>{
 for(const side of [-1,1]){
  const r={...state(),side,u:10*side,face:.24*side,look:.9*side,D:[.63*side,.6,-.51]};
  animateRider(r,j,U,1/60,0);
  const dl=P(0,j.thL).distanceTo(P(13,j.foL)),dr=P(0,j.thR).distanceTo(P(16,j.foR));
  assert.ok((dr-dl)*side>.025,'weight transfer '+dl+' '+dr);
 }
});
test('Release and re-grip, rotation, landing and a separated board keep bones connected',()=>{
 const r=state();
 for(let n=0;n<310;n++){
  r.ph=n/60;r.mode=n>=90&&n<160?'air':n>=220?'sit':'ride';
  r.free=n<40?1:0;r.rx=n<90?0:2*Math.PI*Math.min(1,(n-90)/70);r.squat=n>=160&&n<174?-.16:0;
  r.lost=n>=220?{X:4,Z:-2,a:.8,y:.01,flip:3}:null;r.swim=r.lost?.9:0;
  animateRider(r,j,U,1/60,0);rig(r);
  if(n===85)near(P(7,j.gripL),P(17,[.148,0,0]),'release');
  if(r.lost)assert.ok(P(18,[0,0,0]).distanceTo(P(13,j.foL))>3);
 }
});

import {ridePose} from '../world/rider-pose.js';
const flat=[[-1,0,0],[0,1,0],[0,0,-1]];
const pose=(r,dt,g=[0,.62,0,.42])=>{
 const out=ridePose(r,j,U,dt,0,0,flat,g,0,[.8,1.45]);
 assert.ok(P(17,[0,0,0]).distanceTo(new T.Vector3(...out.bar))<1e-6);
 near(P(0,j.hook),new T.Vector3(...out.hook),'harness');
 return out;
};
test('Game integration: single-hand steering, trim, carve and return on each side',()=>{
 for(const hand of ['L','R']){
 const r=state();r.in.x=.66;
 for(let i=0;i<480;i++){
  r.ph=i/60;r.in.off=i>30&&i<138?hand:null;r.in.mid=true;
  r.in.at=i>170&&i<220?'loop':i>235&&i<285?'trim':null;
  r.od=i>320&&i<361?1.5:0;
  pose(r,1/60);rig(r);
  if(i===110){
    const g=hand==='L'?1:-1;
    near(P(hand==='L'?10:7,j['grip'+(g>0?'R':'L')]),P(17,[-g*.06,0,0]),'centre grip');
    assert.ok(P(hand==='L'?7:10,j['grip'+hand]).distanceTo(P(17,[g*.148,0,0]))>.24);
  }
  if(i===479){
    near(P(7,j.gripL),P(17,[.148,0,0]),'L after returning');
    near(P(10,j.gripR),P(17,[-.148,0,0]),'R after returning');
  }
 }
 }
});
test('Game integration: all six grab targets, board-off and one-foot tricks',()=>{
 const grabs=[[0,.06,.2,.2],[1,-.06,-.2,.2],[1,-.06,.2,.2],[0,.14,-.2,.3],[0,.62,0,.42],[1,-.62,0,-.42]];
 for(const [k,g] of grabs.entries()){
  const r=state();r.mode='air';r.air=1;r.hp=.43;
  for(let i=0;i<120;i++){
   r.ph=i/60;r.grab=Math.max(.0001,Math.min(1,i/25,(120-i)/27));r.gk=k;
   r.rx=i/120*2*Math.PI;r.bo=k===1?r.grab:0;r.footT=k===3&&i<75?1:0;
   pose(r,1/60,g);rig(r);
  }
 }
});
test('Resting frames and rapid reversals keep elbow and knee changes bounded',()=>{
 const r=state();
 let prior=null,biggest=0;
 for(let i=0;i<240;i++){
   r.in.pow=i%32<16?1:0;r.steer=i%48<24?-1:1;
   r.D=[.15*Math.cos(i*.12),1,-.12*Math.sin(i*.12)];
   pose(r,1/60);rig(r);
   const now=[P(6,j.faL),P(9,j.faR),P(12,j.shL),P(15,j.shR)];
   if(prior)for(const [k,v] of now.entries())biggest=Math.max(biggest,v.distanceTo(prior[k]));
   prior=now;
 }
 assert.ok(biggest<.11,'joint moved '+biggest+' metres in one tick');
 const old=U.map(x=>x.clone());pose(r,0);
 U.forEach((x,i)=>assert.ok(x.clone().sub(old[i]).length()<1e-6,'pose drifts while paused'));
});

