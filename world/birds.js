// Draws the birds of ../birds.js. Shapes and poses: world/data/birds.bin, made by tools/blender/build_birds.py out of models by vinish.dev (see README).
// One draw call for a kind of bird, however many there are: the bones of every pose lie in a small picture (a column a pose, three lines a bone), and each bird says which two poses it is between.
// x to the left, y up, z to the bill. Metres.
import * as THREE from './lib/three.module.min.js';
import {createBirds,BIRDS} from '../birds.js';import {createCrabs} from '../crabs.js';
const {sin,cos,PI,max,min,hypot}=Math,TAU=PI*2;
// iP: place, size. iQ: heading, pitch, roll, how far the body hangs under its middle. iF: pose, other pose, how much of the other. iG: height of the ground, how dark the shadow
const MOVE=/*glsl*/`attribute vec4 aP,aN,aC,iP,iQ;attribute vec3 iF;attribute vec2 aJ,iG;uniform highp sampler2D uM;uniform vec3 uS;
vec4 line(float l){vec2 y=(aJ*3.+l+.5)*uS.z;vec2 x=(iF.xy+.5)*uS.y;float w=clamp(aP.w,0.,1.);
  return mix(mix(texture2D(uM,vec2(x.x,y.y)),texture2D(uM,vec2(x.x,y.x)),w),mix(texture2D(uM,vec2(x.y,y.y)),texture2D(uM,vec2(x.y,y.x)),w),iF.z);}
void bird(out vec3 p,out vec3 n){vec4 a=line(0.),b=line(1.),c=line(2.),q=vec4(aP.xyz*uS.x,1.);p=vec3(dot(a,q),dot(b,q)-iQ.w,dot(c,q));n=normalize(vec3(dot(a.xyz,aN.xyz),dot(b.xyz,aN.xyz),dot(c.xyz,aN.xyz))+1e-5);
  float cr=cos(iQ.z),sr=sin(iQ.z),cp=cos(iQ.y),sp=sin(iQ.y),ch=cos(iQ.x),sh=sin(iQ.x);
  mat3 R=mat3(vec3(-ch,0.,-sh),vec3(0.,1.,0.),vec3(sh,0.,-ch))*mat3(vec3(1.,0.,0.),vec3(0.,cp,-sp),vec3(0.,sp,cp))*mat3(vec3(cr,sr,0.),vec3(-sr,cr,0.),vec3(0.,0.,1.));p=R*(p*iP.w);n=R*n;}`;
// the shadow writes its depth: where feathers lie over each other it stays one shadow, not many
const VS=MOVE+/*glsl*/`varying vec3 P,vN;varying vec4 vC;void main(){vec3 p,n;bird(p,n);P=iP.xyz+p;vN=n;vC=vec4(aC.rgb*aC.rgb,aC.a);gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
 // feathers let some light through
 FS=/*glsl*/`varying vec3 P,vN;varying vec4 vC;void main(){vec3 V=normalize(uCam-P),N=normalize(vN);if(dot(N,V)<0.)N=-N;float sh=cloudShade(P.xz),d=dot(N,uSun);
  vec3 a=vC.rgb,c=a*(uAmb*(.68+.32*N.y)+vec3(.10,.12,.11)*uSunC*max(-N.y,0.)*max(uSun.y,0.)+uSunC*sh*(max(d,0.)*.92+.30*vC.a*max(-d,0.)));float g=pow(max(dot(N,normalize(V+uSun)),0.),24.);c+=uSunC*sh*g*.03;gl_FragColor=vec4(finish(haze(c,P)),1.);}`,
 SV=MOVE+/*glsl*/`varying float vA;void main(){vec3 p,n;bird(p,n);p+=iP.xyz;float up=max(p.y-iG.x,0.);p.xz-=uSun.xz/max(uSun.y,.22)*up;p.y=iG.x+.022;vA=iG.y*smoothstep(.04,.2,uSun.y);gl_Position=iG.y<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`,
 SF=/*glsl*/`varying float vA;void main(){gl_FragColor=vec4(0.,.01,.02,vA);}`;
const MOST={heron:3,crow:5,naped:60,crested:4,noddy:17,sandpiper:3,crab:30},NEAR={crab:5,heron:42,crow:20,naped:22,crested:20,noddy:16,sandpiper:12};
/** which two poses, and how much of the second. c: where each movement stands in the picture */
export function pose(c,a){const f=(c.fly?c.fly[0]:0)+a.beat/TAU*12,still=c.idle[0]+(a.clock/3.2%1)*6,u=a.up;
  if(u>=1)return a.tuck>0?[c.glide[0],c.tuck[0],min(1,a.tuck)]:[f,c.glide[0],max(0,min(1,1-a.flap))];
  if(u>0)return[f,still,1-u];
  return a.head>.01&&c.peck?[still,c.peck[0]+a.head*7,min(1,a.head*6)]:[still,c.walk[0]+((a.step/TAU%1)+1)%1*10,min(1,a.go||0)]}
export async function createBirdDrawing(ctx,land,{burst=()=>{}}={}){const o3=land.origin,files=await Promise.all(['birds.bin','crab.bin'].map(f=>ctx.bin(f))),v=x=>({value:x}),crabs=createCrabs({at:land.at,tide:()=>land.tide}),birds=createBirds({at:land.at,tide:()=>land.tide,lite:land.lite}),sets=[];
  for(const buf of files){const n0=new DataView(buf).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,n0))),D=4+n0;for(const kind in head){const H=head[kind],rows=H.bones*3,m=new THREE.DataTexture(new Uint16Array(buf,D+H.m,rows*H.frames*4),H.frames,rows,THREE.RGBAFormat,THREE.HalfFloatType);m.minFilter=m.magFilter=THREE.LinearFilter;m.generateMipmaps=false;m.needsUpdate=true;
    H.lod.forEach((L,lod)=>{const g=new THREE.InstancedBufferGeometry(),A={},at=(n,T,o,k,u)=>g.setAttribute(n,new THREE.BufferAttribute(new T(buf,D+o,L.n*k),k,u));at('aP',Int16Array,L.p,4,true);at('aN',Int8Array,L.q,4,true);at('aC',Uint8Array,L.c,4,true);at('aJ',Uint8Array,L.j,2,false);g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf,D+L.x,L.i),1));
      for(const[n,k]of[['iP',4],['iQ',4],['iF',3],['iG',2]])g.setAttribute(n,A[n]=new THREE.InstancedBufferAttribute(new Float32Array(MOST[kind]*k),k).setUsage(THREE.DynamicDrawUsage));g.instanceCount=0;
      const u={uM:v(m),uS:v(new THREE.Vector3(L.scale,1/H.frames,1/rows))},body=new THREE.Mesh(g,ctx.mat({uniforms:u,vs:VS,fs:FS,side:THREE.DoubleSide})),shade=new THREE.Mesh(g,ctx.mat({uniforms:u,vs:SV,fs:SF,side:THREE.DoubleSide,transparent:true,depthWrite:true,depthFunc:THREE.LessDepth,polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-4}));
      for(const o of[body,shade]){o.frustumCulled=false;o.visible=false;ctx.scene.add(o)}shade.renderOrder=.5;sets.push({kind,lod,H,g,A,body,shade,n:0})})}}
  // the holes of the crabs: a dark spot in the sand
  const HOLES=40,hg=new THREE.InstancedBufferGeometry(),hP=new THREE.InstancedBufferAttribute(new Float32Array(HOLES*4),4);hg.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,0,-1,-1,0,1,1,0,1,1,0,-1]),3));hg.setIndex([0,1,2,0,2,3]);hg.setAttribute('iP',hP);hg.instanceCount=0;
  const pits=new THREE.Mesh(hg,ctx.mat({uniforms:{},side:THREE.DoubleSide,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-6,vs:'attribute vec4 iP;varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+vec3(position.x,0.,position.z)*iP.w,1.);}',fs:'varying vec2 q;void main(){float r=length(q*vec2(1.,1.25));gl_FragColor=vec4(vec3(.035,.028,.02)*(uAmb+uSunC*.3),.92*smoothstep(1.,.62,r));}'}));pits.frustumCulled=false;pits.visible=false;pits.renderOrder=.4;ctx.scene.add(pits);
  const step=(dt,others)=>{const e=land.view;if(e.Y>400){for(const s of sets)s.body.visible=s.shade.visible=false;pits.visible=false;return}const w=ctx.wind_?.()||[0,7];if(dt)birds.step(dt,e,others,{wind:w,night:land.U.uNight.value});crabs.step(dt,e,others,{night:land.U.uNight.value});for(const s of sets)s.n=0;let pit=0;
    for(const p of crabs.places)for(const h of p.holes)if(pit<HOLES&&hypot(h.X-e.X,h.Z-e.Z)<30)hP.setXYZW(pit++,h.X-o3.X,land.at(h.X,h.Z).y+.006,h.Z-o3.Z,.045);hg.instanceCount=pit;pits.visible=pit>0;hP.needsUpdate=pit>0;
    for(const a of[...birds.list,...crabs.list]){if(a.down>=1)continue;const kind=BIRDS[a.kind]?.like||a.kind,air=!(a.mode==='stand'||a.mode==='walk'||(a.mode==='fly'||a.mode==='wheel')&&a.delay>0),d=hypot(a.X-e.X,a.Y-e.Y,a.Z-e.Z);if(d>(kind==='crab'?45:420))continue;
      a.clock=(a.clock??a.tone*3.2)+dt;a.up=a.up===undefined?+air:max(0,min(1,a.up+(air?dt*5:-dt*4)));const near=d<NEAR[kind]*(land.lite?.75:1),s=sets.find(q=>q.kind===kind&&(near&&q.lod===0&&q.n<(land.lite?12:40)||q.lod===1));if(!s||s.n>=MOST[kind])continue;
      const g=land.at(a.X,a.Z),dry=g.y>land.tide+.02,i=s.n++,z=a.size*s.H.size,F=pose(s.H.clips,a);
      // a common sandpiper never keeps its tail still
      const bob=a.kind==='sandpiper'&&!air?.13*max(0,sin(a.clock*9))*(.5+.5*sin(a.clock*1.3)):0;
      s.A.iP.setXYZW(i,a.X-o3.X,a.Y,a.Z-o3.Z,z);s.A.iQ.setXYZW(i,a.h,a.pitch-bob,a.roll,s.H.hip*a.up);s.A.iF.setXYZ(i,...F);s.A.iG.setXY(i,g.y,dry&&a.Y-g.y<14?.42*(1-(a.Y-g.y)/16):0);if(dt&&a.splash)burst([a.X,0,a.Z],Math.round(24*a.splash),.42*a.splash+.1,[sin(a.h)*a.v*.4,0,-cos(a.h)*a.v*.4])}
    for(const s of sets){s.g.instanceCount=s.n;s.body.visible=s.n>0;s.shade.visible=s.n>0;if(s.n)for(const k in s.A)s.A[k].needsUpdate=true}};
  return{birds,crabs,step,sets}}
