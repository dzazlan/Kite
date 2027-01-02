// WHAT STANDS IN THE WAY: trees and stones, for the kite, its lines and the rider. The world knows every tree and every larger stone (t.solid, t.stones); here they are asked for only where one is near them and only ten times
// a second, so it costs next to nothing. A kite or a line that touches one is caught: the kite hangs there, flapping, and after a moment he stands with a flying kite on the nearest open beach, or floats in the nearest
// water if there is none close by. Stones are solid too; on foot he climbs over them. No drawing in here. Test: node --test tests/snag.test.mjs
import {scaleOf,turned} from './landlaunch.js';
const {sin,cos,min,max,hypot,atan2,PI,exp}=Math,mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>min(b,max(a,v)),sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)},unit=v=>{const l=hypot(...v)||1;return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// ---- to be tuned
export const SNAG={every:.1,tall:19,   // s between two looks; m: nothing that grows here is higher
  twice:2,             // so many looks in a row have to touch: a leaf brushed in passing does not hold a kite
  fall:.9,hang:3.2,    // s until it has sunk into the branches, and until he is helped
  beach:150,water:400, // m: how far he looks for an open beach, and for water
  climb:3.2,stone:.42,// m he gets up in one step on to a stone, and how much of his pace is left up there
  wide:.74,top:.76};   // how far a stone reaches and how high it stands, for a size of 1 m

export function createObstacles(t,say=()=>{}){
  let kept={X:1e9,Z:0,list:[]};
  const stones=(X,Z)=>{if(!t.stones)return[];if(hypot(X-kept.X,Z-kept.Z)>14)kept={X,Z,list:t.stones(X,Z,46)};return kept.list};
  /** the top of the stone at a place, or null. by: how much wider it counts */
  const top=(X,Z,by=0)=>{let h=null;for(const p of stones(X,Z)){const w=p.size*SNAG.wide+by,d=hypot(p.x-X,p.z-Z);if(d<w){const y=p.y+p.size*SNAG.top*Math.sqrt(1-.35*(d/w)**2);if(h===null||y>h)h=y}}return h};
  const hit=(X,Y,Z,at=null)=>{const k=t.solid?.(X,Y,Z);if(k==='tree'||k==='house')return k;if(Y<6&&t.stones){for(const p of at||stones(X,Z))if(hypot(p.x-X,p.z-Z)<p.size*SNAG.wide&&Y<p.y+p.size*SNAG.top&&Y>p.y-p.size)return'rock'}return null};
  const place=r=>{const L=r.line||22,D=r.D;return[r.X+D[0]*L,(r.y||0)+1.1+D[1]*L,r.Z+D[2]*L]};
  /** does the kite or a line touch something now? {kind, at: where, f: how far along the lines} */
  const touch=r=>{const p=place(r),o=[r.X,(r.y||0)+1.1,r.Z],k=scaleOf(r.size),f=r.kf||[0,1,0],D=r.D,x=unit(cross(D,f)),list=stones(r.X,r.Z);
    const see=(q,f_)=>{if(q[1]>SNAG.tall)return null;const h=hit(q[0],q[1],q[2],list);return h&&{kind:h,at:q,f:f_}},tip=(s,d)=>[0,1,2].map(i=>p[i]+x[i]*s*1.6*k-D[i]*d*k);
    return see(p,1)||see(tip(1,1.6),1)||see(tip(-1,1.6),1)||see(tip(.55,.3),1)||see(tip(-.55,.3),1)||(()=>{for(const u of[.96,.88,.8,.72,.64,.56,.48,.4,.32,.24])for(const s of[0,-1,1]){const w=s*mix(.28,1.6*k,u),q=[0,1,2].map(i=>mix(o[i],p[i],u)+x[i]*w),h=see(q,u);if(h)return h}return null})()};
  /** once a picture. true: it is caught now */
  const look=(r,dt)=>{if(r.snag)return true;if(!t.solid||r.kd||r.released||r.aid||r.school||!r.D||(r.free_=(r.free_||0)-dt)>0){r.touched=0;return false}if((r.look2=(r.look2||0)-dt)>0)return false;r.look2=SNAG.every;
    if(t.at(r.X,r.Z).sd<-(r.line||22)-12){r.touched=0;return false}   // far from any shore there is nothing
    const h=touch(r);if(!h){r.touched=0;return false}if((r.touched=(r.touched||0)+1)<SNAG.twice)return false;
    const p=place(r),y=unit(r.D),f=r.kf,F=[cross(y,f),y,f.slice()],[to]=t.wind(),W=[sin(to),0,-cos(to)],L=r.line||22,left=L*(1-h.f),g=max(0,t.at(h.at[0],h.at[2]).y||0);
    // a line that catches: what is left of it swings round the branch, and the kite comes down with it
    // it comes to lie on top of what caught it, on his side, so that he sees it there
    let up=h.at[1];while(up<SNAG.tall&&hit(h.at[0],up,h.at[2]))up+=.4;const back=[r.X-h.at[0],r.Z-h.at[2]],bl=hypot(...back)||1,near=min(1.2,bl*.2);
    const q=h.f<1?[h.at[0]+back[0]/bl*near,max(g+1.6,up+.5),h.at[2]+back[1]/bl*near]:[h.at[0]+(p[0]-h.at[0])*.4,max(g+1.6,min(p[1],up+1)-.5),h.at[2]+(p[2]-h.at[2])*.4];
    const n=unit([W[0]*.25+f[0]*.5,-.75,W[2]*.25+f[2]*.5]),y1=unit([0,1,2].map((i)=>y[i]-n[i]*(y[0]*n[0]+y[1]*n[1]+y[2]*n[2]))),T=[cross(y1,n),y1,n];
    r.snag={t:0,kind:h.kind,line:h.f<1,from:p,to:q,F0:F,F1:T,pose:{p,F},hold:1,limp:.1,luff:.6,slack:0};say(r,'snag',{kind:h.kind,line:h.f<1});return true};
  /** the kite in the branches. true when he has to be helped out of it */
  const hang=(r,dt)=>{const s=r.snag;s.t+=dt;const e=sst(0,SNAG.fall,s.t),sway=.10*sin(s.t*3.1)*exp(-s.t*.4)+.05*sin(s.t*7.3);s.pose={p:s.from.map((v,i)=>mix(v,s.to[i],e)+(i===1?sway*.5:sway*.3)*e),F:turned(s.F0,s.F1,e*.999)};s.limp=mix(.1,.34,e);s.luff=mix(.6,1,e);s.slack=.75*e;
    const d=[s.pose.p[0]-r.X,s.pose.p[1]-(r.y||0)-1.1,s.pose.p[2]-r.Z];r.KD=unit(d);r.KF=s.pose.F[2];return s.t>SNAG.hang};
  /** the nearest place with room for him and his kite: {X, Z, beach}. ok(X,Z): can one float and start there */
  const refuge=(r,ok)=>{const[to]=t.wind(),L=r.line||22,free=(X,Z,y)=>{for(const[a,h]of[[0,1],[.3,1],[-.3,1]]){const x=X+sin(to)*L*.2+cos(to)*L*sin(a),z=Z-cos(to)*L*.2+sin(to)*L*sin(a);for(const Y of[L*.5,L*.8,L*.96])if(hit(mix(X,x,Y/L),y+Y,mix(Z,z,Y/L)))return false}for(const[x,z]of[[0,0],[1.5,0],[-1.5,0],[0,1.5],[0,-1.5]])if(hit(X+x,y+1,Z+z))return false;return true};
    for(let d=0;d<=SNAG.water;d+=6){const n=d?max(8,Math.ceil(d*6.3/9)):1;let wet=null;for(let i=0;i<n;i++){const a=i/n*2*PI,X=r.X+sin(a)*d,Z=r.Z-cos(a)*d,q=t.at(X,Z),sd=q.sd,y=q.y||0,veg=q.veg,calm=q.calm!==false;
        if(d<=SNAG.beach&&calm&&sd>1.5&&sd<9&&!(veg>.2)&&top(X,Z,.5)===null&&free(X,Z,y))return{X,Z,beach:true};
        if(!wet&&d>SNAG.beach&&ok(X,Z)&&free(X,Z,0))wet={X,Z,beach:false}}
      if(wet)return wet}
    for(let d=0;d<=SNAG.water;d+=8)for(let i=0;i<24;i++){const a=i/24*2*PI,X=r.X+sin(a)*d,Z=r.Z-cos(a)*d;if(ok(X,Z)&&free(X,Z,0))return{X,Z,beach:false}}
    return null};
  return{look,hang,touch,refuge,top,hit,stones}}
