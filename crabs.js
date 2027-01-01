// The ghost crabs of Farukolhu's beaches: a few together in some places, each with its own hole. They stand about, run sideways, and are down the hole as soon as somebody comes near. More of them at night.
// No drawing in it (world/birds.js draws them with the birds). Test: node --test tests/crabs.test.mjs
const {sin,cos,min,max,PI,hypot,atan2,floor,round}=Math,TAU=PI*2,wrap=a=>atan2(sin(a),cos(a));
const die=(i,j,k)=>{let n=Math.imul(i,73856093)^Math.imul(j,19349663)^Math.imul(k+131,83492791);n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
/** CELL: one place at most in a square of so many metres, and only in so many of them; near: from how far one sees them; fear: how near one may come */
export const CRAB={CELL:42,some:.34,near:46,far:70,fear:5.5,v:1.7};
/** the beaches of Farukolhu */
export const beach=(X,Z)=>X>-27300&&X<-25600&&Z>-222600&&Z<-219150;
/** do they dig there? dry sand between the water and the bushes */
export const digs=(g,tide=0)=>g.sd>2.2&&g.sd<9&&(g.veg||0)<.2&&g.y>tide+.18;
/** the holes near a place, the same ones every time */
export function holes({at,tide=0,X,Z,r=CRAB.near}){const out=[],C=CRAB.CELL;for(let j=floor((Z-r)/C);j<=floor((Z+r)/C);j++)for(let i=floor((X-r)/C);i<=floor((X+r)/C);i++){if(die(i,j,1)>CRAB.some)continue;let c=null;for(let k=0;k<26&&!c;k++){const x=(i+die(i,j,10+k))*C,z=(j+die(i,j,50+k))*C;if(beach(x,z)&&digs(at(x,z),tide))c={X:x,Z:z}}if(!c||hypot(c.X-X,c.Z-Z)>r)continue;
  const n=3+round(3*die(i,j,2)),H=[];for(let k=0;k<n*4&&H.length<n;k++){const a=die(i,j,100+k)*TAU,q=.8+3.4*die(i,j,140+k),x=c.X+sin(a)*q,z=c.Z-cos(a)*q;if(digs(at(x,z),tide)&&H.every(h=>hypot(h.X-x,h.Z-z)>.8))H.push({X:x,Z:z})}if(H.length)out.push({id:i+'_'+j,...c,holes:H})}return out}
/** at(X,Z): as world.at(); tide(): height of the water */
export function createCrabs({at,tide=()=>0,rnd=Math.random}={}){const list=[],seen=new Map();let spot=null;
  const step=(dt,eye,others=[],{night=0}={})=>{if(!dt)return;
    if(!spot||hypot(eye.X-spot.X,eye.Z-spot.Z)>7){spot={X:eye.X,Z:eye.Z};if(eye.Y<40)for(const p of holes({at,tide:tide(),X:eye.X,Z:eye.Z}))if(!seen.has(p.id)){const all=night>.5?p.holes.length:max(1,round(p.holes.length*.6));seen.set(p.id,{...p,crabs:p.holes.map((h,i)=>({kind:'crab',mode:'stand',hole:h,X:h.X,Z:h.Z,Y:at(h.X,h.Z).y,h:rnd()*TAU,pitch:0,roll:0,beat:0,flap:0,head:0,tuck:0,splash:0,step:0,go:0,v:0,size:.75+.4*rnd(),tone:rnd(),down:1,t:i<all?rnd()*4:1e9,to:null}))})}
      for(const[k,p]of seen)if(hypot(p.X-eye.X,p.Z-eye.Z)>CRAB.far)seen.delete(k);list.length=0;for(const p of seen.values())list.push(...p.crabs)}
    const all=eye.Y<9?[...others,eye]:others;
    for(const a of list){let near=99;for(const o of all)if(!(o.Y>9))near=min(near,hypot(o.X-a.X,o.Z-a.Z));a.t-=dt;
      if(a.down>=1){if(a.t<0&&near>CRAB.fear*1.5){a.down=.999;a.out=true}else{if(near<CRAB.fear*1.5)a.t=max(a.t,4+a.tone*9);continue}}      // sits in its hole until it has been quiet for a while
      const flee=near<CRAB.fear;if(flee){a.to=a.hole;a.out=false}
      if(a.out){a.down=max(0,a.down-dt*1.1);if(a.down===0){a.out=false;a.t=.5+rnd()*3}}
      else if(a.to===a.hole&&hypot(a.hole.X-a.X,a.hole.Z-a.Z)<.05){a.v=0;a.go=0;a.mode='stand';a.down=min(1,a.down+dt*3.2);if(a.down>=1){a.to=null;a.t=(near<CRAB.far?6:3)+rnd()*14}}
      else if(a.to){const x=a.to.X-a.X,z=a.to.Z-a.Z,d=hypot(x,z),v=(a.to===a.hole&&flee?CRAB.v*1.5:a.fast?CRAB.v:.28);
        // sideways: it goes where its left or its right side points
        const way=atan2(x,-z),side=Math.abs(wrap(way-PI/2-a.h))<Math.abs(wrap(way+PI/2-a.h))?1:-1;a.h=wrap(a.h+wrap(way-side*PI/2-a.h)*min(1,dt*14));a.v=v;const s=min(d,v*dt);a.X+=x/(d||1)*s;a.Z+=z/(d||1)*s;a.step+=side*s/.10*TAU*.5;a.go=1;a.mode='walk';
        if(d<.05&&a.to!==a.hole){a.to=null;a.v=0;a.go=0;a.mode='stand';a.t=1+rnd()*6}}
      else if(a.t<0){if(rnd()<.14)a.to=a.hole;else for(let k=0;k<5;k++){const q=rnd()*TAU,r=.3+rnd()*2.2,x=a.hole.X+sin(q)*r,z=a.hole.Z-cos(q)*r,g=at(x,z);if(g.sd>1.2&&g.y>tide()+.10&&(g.veg||0)<.25){a.to={X:x,Z:z};a.fast=rnd()<.55;break}}a.t=1}
      a.Y=at(a.X,a.Z).y-a.down*.09}};
  return{list,step,get places(){return[...seen.values()]}}}
