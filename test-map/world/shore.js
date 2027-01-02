// Waves that shoal, break, run up the sand and drain back, worked out on the graphics card in a square that goes with the eye.
// The way it is solved, how foam is carried and how it is drawn come from three-waterworks 0.4.1 (MIT, lib/three-waterworks-LICENSE.txt), written anew for WebGL 2 and this game's sea floor.
import * as THREE from './lib/three.module.min.js';
import {createLee,fetchOf,N as LN,CELL as LC} from './lee.js';
import {arrival,peaked,reefOf,heightAt,windSea,waves as seaWaves} from './lagoon.js';
import {pack,makeFroth} from './froth.js';
import {COMMON} from './shaders.js';
import {INC,VERT} from './shoreglsl.js';
const DX=.4,SNAP=8;
export const SHORE={on:1,boost:1,anew:false,light:false};                   // on: 1 or 0. boost: 1 as measured, more for show. anew: start the sea again at once. light: no simulation at the beaches either, for a device that is too slow
const f=n=>Number.isInteger(n)?n+'.0':String(n);
const QUAD='void main(){gl_Position=vec4(position.xy,0.,1.);}';
const HEAD=/*glsl*/`precision highp float;precision highp sampler2D;uniform sampler2D tS,tA,tB;uniform ivec2 uShift;uniform float uRise;uniform vec4 uGrid;uniform float uT;const int N=NN;const float DX=${f(DX)};
`;
const STEP=HEAD+INC+/*glsl*/`layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;
vec2 at(ivec2 q){return uGrid.xy+(vec2(q)+.5)*DX;}
float bed(ivec2 q){return texelFetch(tB,q,0).r;}
bool gone(ivec2 r){return any(lessThan(r,ivec2(0)))||any(greaterThanEqual(r,ivec2(N)));}
float wetIn;
// the waves that come in: surface, and the speed of the water under them
vec3 wave(vec2 p,float depth,float e){vec3 k=vec3(0.);vec2 H=shA(p,e,depth);p-=uIn.xy;for(int j=0;j<7;j++){vec4 v=uIw[j];float g=sin(dot(p,v.xy)-uT*v.z+v.w);g=j<4?uIg[j]*H.x*(exp(uPk.x*(g-1.))-uPk.y)*uPk.z:uIg[j]*H.y*(g+.16*(2.*g*g-1.));float l=length(v.xy);k+=g*vec3(1.,v.xy/l*(v.z/(max(depth,.3)*l)));}return k;}
vec4 C(ivec2 q){q=clamp(q,ivec2(0),ivec2(N-1));float b=bed(q);ivec2 r=q+uShift;if(gone(r)){wetIn=step(b,.1);vec3 k=wave(at(q),-b,texelFetch(tB,q,0).b);return vec4(max(0.,k.x-b),max(0.,-b)*k.yz,b);}vec4 v=texelFetch(tS,r,0);if(v.x>.02)v.x=max(.02,v.x+uRise);wetIn=v.w;return vec4(v.xyz,b);}
vec4 A(ivec2 q){ivec2 r=clamp(q,ivec2(0),ivec2(N-1))+uShift;return gone(r)?vec4(0.):texelFetch(tA,r,0);}
vec2 flow(vec4 c){return c.yz/max(.002,c.x);}
// what goes through one side of a cell. Surface and speed are drawn as slopes within the cells (limited), so that crests stay steep; both columns are cut off at the higher floor; a local Lax-Friedrichs flux
vec3 mm(vec3 a,vec3 b){return mix(vec3(0.),sign(a)*min(min(2.*abs(a),2.*abs(b)),.5*abs(a+b)),vec3(greaterThan(a*b,vec3(0.))));}
vec3 flux(vec4 o,vec4 c,vec4 b,vec4 k,vec2 n){vec3 C_=vec3(c.x+c.w,flow(c)),B_=vec3(b.x+b.w,flow(b)),D_=B_-C_;float ok=step(.08,min(min(o.x,c.x),min(b.x,k.x)));
  vec3 L=C_+.5*ok*mm(D_,C_-vec3(o.x+o.w,flow(o))),R=B_-.5*ok*mm(D_,vec3(k.x+k.w,flow(k))-B_);
  float top=max(c.w,b.w),l=max(0.,L.x-top),r=max(0.,R.x-top),a=dot(L.yz,n),d=dot(R.yz,n),m=max(abs(a)+sqrt(9.81*l),abs(d)+sqrt(9.81*r)),own=max(0.,L.x-c.w);
  return vec3(1.,L.yz)*(.5*l*(a+m))+vec3(1.,R.yz)*(.5*r*(d-m))+vec3(0.,n*(2.4525*(r*r-l*l)+4.905*(own*own-c.x*c.x)));}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 c=C(i);float wet=wetIn;vec4 w=C(i-ivec2(1,0)),e=C(i+ivec2(1,0)),s=C(i-ivec2(0,1)),n=C(i+ivec2(0,1));vec2 p=at(i),m=abs((vec2(i)+.5)/float(N)-.5);
  float depth=-c.w,weight=max(smoothstep(.44,.495,max(m.x,m.y))*smoothstep(.1,.6,depth),smoothstep(2.2,3.19,depth));weight=max(weight,.20*texelFetch(tB,i,0).g*smoothstep(.1,.4,depth));   // far from the sand and from coral the swell is held up: a flat shelf would wear it out before it arrives
  vec3 q=vec3(0.);
  if(weight<1.){q=c.xyz-(flux(e,c,w,C(i-ivec2(2,0)),vec2(-1.,0.))+flux(w,c,e,C(i+ivec2(2,0)),vec2(1.,0.))+flux(n,c,s,C(i-ivec2(0,2)),vec2(0.,-1.))+flux(s,c,n,C(i+ivec2(0,2)),vec2(0.,1.)))/(60.*DX);
    q.yz/=1.+.00011*length(q.yz)/pow(max(q.x,.002),2.3333);float soak=smoothstep(.006,.19,c.w)*(1.-smoothstep(.31,.62,q.x));q.yz/=1.+.0062*soak*length(q.yz)/max(.024,q.x);q*=1.-min(1.,soak*(.05/60.)/max(.001,q.x));}
  if(weight>0.){vec3 k=wave(p,depth,texelFetch(tB,i,0).b);float h=max(0.,depth+k.x);q=mix(q,vec3(h,h>.01?depth*k.yz:vec2(0.)),weight*weight);}
  float h=clamp(q.x,0.,5.5),cap=min(1.,4.4*h/max(.0001,length(q.yz)));o0=vec4(h,h>.002?q.yz*cap:vec2(0.),h>.006?1.:max(0.,wet-1./780.));
  // the foam that is carried: x bubbles, yz how far the water under them has come, w the tumbling roller
  vec4 a=A(i),x=A(i-ivec2(c.y>0.?1:-1,0)),z=A(i-ivec2(0,c.z>0.?1:-1));vec2 v=flow(c),ratio=min(abs(v)/(60.*DX),.5);vec4 old=a+ratio.x*(x-a)+ratio.y*(z-a);
  float strain=(flow(w).x-flow(e).x+flow(s).y-flow(n).y)*.5/DX,speed=length(v),froude=speed*inversesqrt(9.81*max(.08,c.x)),thin=1.-smoothstep(.25,.75,c.x),bore=smoothstep(mix(.34,.13,thin),mix(1.5,.70,thin),strain)*smoothstep(mix(.14,.06,thin),mix(.53,.30,thin),froude);
  float wall=max(max(w.w,e.w),max(s.w,n.w))-c.w,impact=smoothstep(.23,.84,wall)*smoothstep(.38,1.4,speed)*smoothstep(.1,1.4,strain),source=max(bore,impact)*smoothstep(.012,.074,c.x),roller=max(old.w*.955,source),live=smoothstep(.001,.009,c.x);
  float lasts=max(old.x*.9915,a.x*.980),uphill=dot(v,vec2(e.w-w.w,n.w-s.w))*.5/DX,rim=smoothstep(.006,.06,uphill)*(1.-smoothstep(.05,.14,c.x)),bubbles=mix(a.x*.984,mix(lasts,1.,max(roller*.26,rim*.42)),live);
  float loaded=smoothstep(.008,.12,bubbles)*live;vec2 drift=(old.yz+v/60.)*mix(.976,1.,loaded);o1=vec4(bubbles,drift,roller*live);}`;
const SHOW=HEAD+/*glsl*/`out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);int part=i.x/N;i.x-=part*N;if(part==1){o=texelFetch(tA,i,0);return;}
  #define G(d) texelFetch(tS,clamp(i+d,ivec2(0),ivec2(N-1)),0)
  #define B(d) texelFetch(tB,clamp(i+d,ivec2(0),ivec2(N-1)),0).r
  vec4 c=G(ivec2(0));float b=B(ivec2(0)),y=c.x+b,hs=0.,ws=0.;float t[4];ivec2 D[4];D[0]=ivec2(-1,0);D[1]=ivec2(1,0);D[2]=ivec2(0,-1);D[3]=ivec2(0,1);
  for(int k=0;k<4;k++){float h=G(D[k]).x;t[k]=h>.012?h+B(D[k]):y;if(h>.012){hs+=t[k];ws+=1.;}}
  // on dry sand beside water the surface goes on from the water, so that the edge is smooth
  if(c.x<.004&&ws>0.)y=min(y,hs/ws);if(part==2){o=vec4(c.yz/max(c.x,.02),c.w,b);return;}o=vec4(y,vec2(t[1]-t[0],t[3]-t[2])*(.5/DX)*smoothstep(.004,.04,c.x),c.x);}`;
const BED=COMMON+/*glsl*/`uniform vec4 uGrid;void main(){vec2 p=uGrid.xy+gl_FragCoord.xy*${f(DX)};vec4 s=shape(p);float free_=max(smoothstep(-42.,-26.,s.y),smoothstep(.25,.6,kind(p).w)*step(.35,-s.x));gl_FragColor=vec4(max(-3.2,s.x-uTide),1.-free_,kind(p).x,1.);}`;
const foam=()=>{const n=1024,d=new Uint8Array(n*n*8),f=new Uint32Array(makeFroth(256).slice().buffer),o=new Uint32Array(d.buffer);d.set(pack());for(let y=0;y<n;y++)for(let x=0;x<n;x++)o[n*n+y*n+x]=f[(y&255)*256+(x&255)];
  const t=new THREE.DataArrayTexture(d,n,n,2);t.format=THREE.RGBAFormat;t.type=THREE.UnsignedByteType;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
const half=h=>{const s=h&32768?-1:1,e=h>>10&31,m=h&1023;return e?s*2**(e-15)*(1+m/1024):s*2**-14*m/1024};

export const uniforms=()=>({tSh:{value:null},uShBox:{value:new THREE.Vector4(0,0,1,1)},uShOn:{value:0},uIw:{value:Array.from({length:7},()=>new THREE.Vector4())},uShR:{value:new THREE.Vector4()},uPk:{value:new THREE.Vector3(.3,0,1)},uGrow:{value:1},uIg:{value:new Float32Array(7)},uIn:{value:new THREE.Vector4()},tOpen:{value:null},uOpBox:{value:new THREE.Vector4()},tFoam:{value:foam()}});

/** at(X,Z) is the world's own, C its middle. Coordinates in here are the picture's, counted from C */
export function createShore({R,U,at,C,lite,scene,cover}){
  const N=lite?192:320,gl=R.getContext(),full=!!gl.getExtension('EXT_color_buffer_float');let type=full?THREE.FloatType:THREE.HalfFloatType;gl.getExtension('EXT_color_buffer_half_float');
  const rt=(count,t,filter,wide=1)=>new THREE.WebGLRenderTarget(N*wide,N,{count,type:t,format:THREE.RGBAFormat,depthBuffer:false,minFilter:filter,magFilter:filter,generateMipmaps:false});
  const near=THREE.NearestFilter;let a=rt(2,type,near),b=rt(2,type,near);const whole=t=>{R.setRenderTarget(t);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;R.setRenderTarget(null);return ok};
  if(!whole(a)){type=THREE.HalfFloatType;a=rt(2,type,near);b=rt(2,type,near)}
  const bed=rt(1,type,near),show=rt(1,THREE.HalfFloatType,THREE.LinearFilter,3);
  const quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)),s=new THREE.Scene(),cam=new THREE.Camera();quad.frustumCulled=false;s.add(quad);
  const v=x=>({value:x}),own={tS:v(null),tA:v(null),tB:v(bed.texture),uShift:v(new THREE.Vector2()),uGrid:v(new THREE.Vector4()),uT:v(0),uIw:U.uIw,uIg:U.uIg,uIn:U.uIn,uShR:U.uShR,uPk:U.uPk,uGrow:U.uGrow,tOpen:U.tOpen,uOpBox:U.uOpBox,uRise:v(0)};
  const mat=(fs,u=own,o={})=>new THREE.ShaderMaterial({glslVersion:THREE.GLSL3,uniforms:u,vertexShader:QUAD,fragmentShader:fs.replace('NN',N),depthTest:false,depthWrite:false,blending:THREE.NoBlending,...o});
  const mStep=mat(STEP),mShow=mat(SHOW),mBed=mat(BED,{...U,uGrid:own.uGrid},{glslVersion:null});
  const draw=(m,t)=>{quad.material=m;R.setRenderTarget(t);R.render(s,cam)};
  // where the waves run to (lagoon.js). When one is far from there it is asked anew, and the sea calms down for a moment in between
  let anchor=null,angle=0,amp=0,clock=0,sim=0,look=0,beach=false,gi=NaN,gj=NaN,tide=NaN,live=false,lead=false;
const aim=(X,Z)=>{const q=arrival(at,X,Z,[U.uSwellD.value.x,U.uSwellD.value.y]);meetN=q.cos;return q.angle},from_=()=>Math.atan2(U.uSwellD.value.y,U.uSwellD.value.x);let sd0=0,meet_=1,meetN=1;
  let seen={x:0,z:0,ex:0,ez:0},tide0=0,T0=0,d0=0,wd0=0,ws0=0,seaR=null;
  // the sea as it is now, just where the eye is: how much of the swell this side of the reef lets in (lagoon.js)
  const shelter=(X,Z,dt)=>{const g=at(X+C.X,Z+C.Z),w=U.uWdir.value,c=Math.cos(angle),n=Math.sin(angle),r=reefOf({swell:U.uSwellH.value,T:U.uPeriod.value,tide:U.uTide.value,meet:meet_,open:g.open,wind:U.uWind.value,on:w.x*c+w.y*n});
    if(!seaR)seaR=r;else for(const k in r)seaR[k]+=(r[k]-seaR[k])*Math.min(1,dt*.7);U.uShR.value.set(seaR.swell*amp*SHORE.boost,seaR.wind*amp*SHORE.boost,1/seaR.coral,1/seaR.sand);U.uIn.value.w=seaR.pile*amp;U.uGrow.value=amp*SHORE.boost;return g};
  // land that stands in the way: a map of the water round the eye, worked out a few lines a picture and changed when it is whole (lee.js). At a new place at once
  const lee=createLee(at,cover),open_=new Uint8Array(lee.out.length),leeT=U.tOpen.value=new THREE.DataTexture(open_,LN,LN);leeT.minFilter=leeT.magFilter=THREE.LinearFilter;leeT.needsUpdate=true;let leeAt=null,leeNew=null,leeAge=0;
  const land=(X,Z,dt)=>{const s=U.uSwellD.value,w=U.uWdir.value,l=Math.hypot(w.x,w.y)||1,now={x:X,z:Z,s:Math.atan2(s.y,s.x),w:Math.atan2(w.y,w.x)};leeAge+=dt;const far=leeAt?Math.hypot(X-leeAt.x,Z-leeAt.z):1e9;
    if(!leeNew&&(far>110||wrap(now.s-leeAt.s)>.12||wrap(now.w-leeAt.w)>.12||leeAt.first&&leeAge>4)){leeNew={...now,first:far>600};leeNew.box=lee.begin(X+C.X,Z+C.Z,[s.x,s.y],[w.x/l,w.y/l])}
    if(leeNew&&lee.step(far>600?1e4:lite?2:6)){open_.set(lee.out);leeT.needsUpdate=true;leeAt=leeNew;leeNew=null;leeAge=0;U.uOpBox.value.set(leeAt.box[0]-C.X,leeAt.box[1]-C.Z,1/(LN*LC),U.uWind.value)}U.uOpBox.value.w=U.uWind.value};
  const openAt=(x,z)=>{const B=U.uOpBox.value;if(!B.z)return[1,1];const u=Math.min(LN-1.001,Math.max(0,(x-B.x)/LC-.5)),v=Math.min(LN-1.001,Math.max(0,(z-B.y)/LC-.5)),i=u|0,j=v|0,a=u-i,b=v-j,o=(j*LN+i)*4,q=k=>((open_[o+k]*(1-a)+open_[o+4+k]*a)*(1-b)+(open_[o+LN*4+k]*(1-a)+open_[o+LN*4+4+k]*a)*b)/255;return[q(0),q(1),q(2)]};
  const wrap=a=>Math.abs(Math.atan2(Math.sin(a),Math.cos(a))),blow=()=>Math.atan2(U.uWdir.value.y,U.uWdir.value.x);
  const begin=(X,Z)=>{anchor={x:X,z:Z};seen={x:X,z:Z,ex:seen.ex,ez:seen.ez};angle=aim(X+C.X,Z+C.Z);meet_=meetN;T0=U.uPeriod.value;wd0=blow();sd0=from_();ws0=U.uWind.value;let d=0,n=0;for(let i=0;i<12;i++){const g=at(X+C.X+Math.sin(i)*30,Z+C.Z+Math.cos(i)*30);if(g.depth>.3){d+=g.depth;n++}}d0=Math.min(3,Math.max(.4,n?d/n:1));tide0=U.uTide.value;fresh=true;
    seaWaves(T0,d0,angle,wd0,ws0).forEach((q,i)=>{U.uIw.value[i].set(Math.cos(q.angle)*q.k,Math.sin(q.angle)*q.k,q.w,q.phase);U.uIg.value[i]=q.gain});U.uIn.value.x=X;U.uIn.value.y=Z};
  let fresh=true;
  // what floats asks for the height: a small piece round the asked place is read back, a picture or two late
  let ask=null,askD=1e9,focus={x:0,z:0},got=null,busy=false;const buf=new Uint16Array(24*24*4);
  const fetch_=()=>{if(busy||!ask)return;const i=Math.round((ask.x-own.uGrid.value.x)/DX)-12,j=Math.round((ask.z-own.uGrid.value.y)/DX)-12;if(i<0||j<0||i+24>N||j+24>N){got=null;return}busy=true;const ox=own.uGrid.value.x+(i+.5)*DX,oz=own.uGrid.value.y+(j+.5)*DX;
    R.readRenderTargetPixelsAsync(show,i,j,24,24,buf).then(()=>{const y=new Float32Array(576);for(let k=0;k<576;k++)y[k]=half(buf[k*4]);got={ox,oz,y};busy=false},()=>{busy=false;got=null})};
  const sst=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
const incoming=(x,z,g,sw=1)=>{let h=0;const o=U.uIn.value,r=U.uShR.value,free=openAt(x,z),[A,B]=heightAt(g.e,{swell:r.x*free[0],wind:r.y*free[0],grown:windSea(U.uWind.value,fetchOf(free[1]),g.depth)[0]*U.uGrow.value,coral:1/(r.z||1),sand:1/(r.w||1),pile:o.w},g.depth);U.uIw.value.forEach((w,i)=>{const q=Math.sin((x-o.x)*w.x+(z-o.y)*w.y-clock*w.z+w.w);const k=U.uPk.value;h+=U.uIg.value[i]*(i<4?sw*A*(Math.exp(k.x*(q-1))-k.y)*k.z:B*(q+.20*(2*q*q-1)))});return h*sst(.08,.35,g.depth)};
  // spray that is thrown up where a wave tumbles
  const mist=(()=>{const n=lite?1800:3500,g=new THREE.InstancedBufferGeometry(),q=new THREE.PlaneGeometry(2,2);g.index=q.index;g.setAttribute('position',q.attributes.position);const r=new Float32Array(n*4);for(let i=0;i<r.length;i++)r[i]=Math.random();g.setAttribute('aR',new THREE.InstancedBufferAttribute(r,4));g.instanceCount=n;
    const m=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,vertexShader:COMMON+VERT+/*glsl*/`attribute vec4 aR;varying vec2 vQ;varying float vA;
void main(){float life=.55+.5*aR.w,k=uIn.z/life+aR.z*7.,t=fract(k),n=floor(k);vec2 r=fract(aR.xy+vec2(.7549,.5698)*n);vec2 g=uCam.xz+(r-.5)*min(76.,1./uShBox.z*.8);vec2 q=(g-uShBox.xy)*uShBox.z;vQ=position.xy;vA=0.;gl_Position=vec4(2.,2.,0.,1.);if(uShOn<.5||any(lessThan(q,vec2(.03)))||any(greaterThan(q,vec2(.97))))return;
  vec4 a=shAt(q,1.);if(a.w<.35)return;vec4 c=shAt(q,0.);vec2 u=shAt(q,2.).xy;float s=t*life,up=(.9+1.9*aR.w)*smoothstep(.3,.9,a.w);vec3 P=vec3(g.x+u.x*s*.35,c.x+uTide+.04+up*s-4.9*s*s,g.y+u.y*s*.35);
  float d=distance(P,uCam),z=mix(.012,.055,aR.x*aR.x)*(1.+1.6*t);vA=smoothstep(.35,.8,a.w)*(1.-t)*smoothstep(0.,.12,t)*mix(.75,.30,aR.x*aR.x)*smoothstep(1.,3.,d)*smoothstep(70.,40.,d);vec4 v=viewMatrix*vec4(P,1.);v.xy+=position.xy*max(z,d*.0011);gl_Position=projectionMatrix*v;}`,
      fragmentShader:'#define FRAG\n'+COMMON+/*glsl*/`varying vec2 vQ;varying float vA;void main(){float r=dot(vQ,vQ);if(r>1.||vA<.01)discard;gl_FragColor=vec4(finishSea((uAmb*.85+uSunC*uSun.y*.75)*.95),vA*(1.-r)*(1.-r*.5));}`}));m.frustumCulled=false;m.renderOrder=3;scene.add(m);return m})();
  return{U,/** starts the waves again at once, for tests */anew(){SHORE.anew=true},get state(){return{N,full,angle,amp,anchor,clock,beach,live,light:SHORE.light,got:!!got,reef:seaR,T:T0,depth:d0}},
    /** before each picture. dt: seconds; eye: camera. The formula waves cost next to nothing and are always there; the simulation runs only while a beach is near */
    frame(dt,eye){const on=SHORE.on&&eye.position.y<400,cx=C.X,cz=C.Z;if(!on){U.uShOn.value=0;U.uShBox.value.z=0;mist.visible=live=false;return}
      const m=eye.matrixWorld.elements,fl=Math.hypot(m[8],m[10])||1,ahead=N*DX*.26,X=eye.position.x-m[8]/fl*ahead,Z=eye.position.z-m[10]/fl*ahead,was=U.uShOn.value;clock+=dt;if(Math.hypot(eye.position.x-seen.ex,eye.position.z-seen.ez)>60)SHORE.anew=true;   // set down somewhere else
      const ex=eye.position.x,ez=eye.position.z;
      let away=anchor?Math.hypot(X-seen.x,Z-seen.z):1e9;if(away>260&&away<1500&&was&&wrap(aim(X+cx,Z+cz)-angle)<.4){seen={x:X,z:Z,ex:seen.ex,ez:seen.ez};away=0;meet_=meetN}if(away>1500||!was&&away>260||SHORE.anew){anchor=null;SHORE.anew=false}
      const other=anchor&&(away>260||Math.abs(U.uPeriod.value-T0)>.6||Math.abs(U.uTide.value-tide0)>.3||wrap(blow()-wd0)>.5||wrap(from_()-sd0)>.17||Math.abs(U.uWind.value-ws0)>3);
      if(!anchor){amp=1;seaR=null;begin(X,Z);gi=NaN}else if(other){amp=Math.max(0,amp-dt*.35);if(amp<=0)begin(X,Z)}else amp=Math.min(1,amp+dt*.35);
      land(ex,ez,dt);shelter(X,Z,dt);if(fresh){fresh=false;const[a,b,c]=peaked(heightAt(200,seaR,d0)[0],2*Math.PI/Math.hypot(U.uIw.value[1].x,U.uIw.value[1].y),d0);U.uPk.value.set(a,b,c)}
      U.uIn.value.z=clock;U.uShOn.value=1;seen.ex=ex;seen.ez=ez;
      // is there a beach in the square?
      if(--look<0||isNaN(gi)){look=12;beach=false;if(!SHORE.light&&eye.position.y<90)for(let i=-2;i<3&&!beach;i++)for(let j=-2;j<3&&!beach;j++){const g=at(X+cx+i*N*DX*.2,Z+cz+j*N*DX*.2);beach=g.sd>-72&&g.sd<30&&g.e>12}}
      if(!beach){U.uShBox.value.z=0;mist.visible=live=false;gi=NaN;got=null;return}
      const S=SNAP*DX,i=Math.floor(X/S),j=Math.floor(Z/S),keep=R.getRenderTarget(),auto=R.autoClear;R.autoClear=false;let sx=0,sz=0;
      const far=isNaN(gi)||!live||Math.abs(i-gi)*SNAP>=N||Math.abs(j-gj)*SNAP>=N;
      if(far||Math.abs(i-gi)>1||Math.abs(j-gj)>1||Math.abs(U.uTide.value-tide)>.03){own.uRise.value=far||isNaN(tide)?0:U.uTide.value-tide;sx=far?N*2:(i-gi)*SNAP;sz=far?N*2:(j-gj)*SNAP;gi=i;gj=j;tide=U.uTide.value;own.uGrid.value.set(i*S-N*DX/2,j*S-N*DX/2,0,0);draw(mBed,bed)}
      const step=()=>{sim+=1/60;U.uIn.value.z=own.uT.value=sim;own.tS.value=a.textures[0];own.tA.value=a.textures[1];own.uShift.value.set(sx,sz);draw(mStep,b);[a,b]=[b,a];sx=sz=0;own.uRise.value=0};
      // it begins some seconds back and catches up a few steps a picture: one long piece of work would make a phone drop the picture. A device that cannot keep up skips instead of falling behind
      if(far){sim=clock-(this.warm??360)/60;lead=true}let n=0;const most=lead?(this.warm?1e4:lite?8:12):3;while((sim<clock-1/120||sx||sz||own.uRise.value)&&n++<most)step();
      if(sim>=clock-1/60)lead=false;else if(!lead)sim=clock;U.uIn.value.z=clock;
      own.tS.value=a.textures[0];own.tA.value=a.textures[1];draw(mShow,show);const g=own.uGrid.value;U.uShBox.value.set(g.x,g.y,1/(N*DX),N*DX);U.tSh.value=show.texture;mist.visible=live=true;
      if(!lite)fetch_();ask=null;askD=1e9;focus={x:eye.position.x-m[8]*9,z:eye.position.z-m[10]*9};R.setRenderTarget(keep);R.autoClear=auto},
    /** what gets to a place past the land: swell, wind waves, ripples, 0 to 1 each. x, z from the middle */open:openAt,
    /** for whoever floats: what these waves add to the calm water (add), and the simulated surface where it is known (y, counting W). x, z from the middle */
    lift(x,z,g){if(!U.uShOn.value||g.e<=12)return null;const in_=sst(12,45,g.e),near=in_*sst(-72,-40,g.sd),f=sst(25,90,g.e)*sst(700,300,Math.hypot(x-U.uCam.value.x,z-U.uCam.value.z));if(f<=0)return null;const out={add:incoming(x,z,g,Math.max(sst(195,290,g.e),near))*f,y:0,W:0};if(!live||lite)return out;
      const fd=Math.hypot(x-focus.x,z-focus.z);if(fd<askD){askD=fd;ask={x,z}}const B=U.uShBox.value,W=near*sst(.49,.41,Math.max(Math.abs((x-B.x)*B.z-.5),Math.abs((z-B.y)*B.z-.5)));
      if(got&&W){const u=(x-got.ox)/DX,w=(z-got.oz)/DX,i=Math.floor(u),j=Math.floor(w);if(i>=0&&j>=0&&i<23&&j<23){const k=j*24+i,a=u-i,b=w-j,Y=got.y;out.y=(Y[k]*(1-a)+Y[k+1]*a)*(1-b)+(Y[k+24]*(1-a)+Y[k+25]*a)*b;out.W=W}}return out}}}
