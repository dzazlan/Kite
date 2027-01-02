import {afloat} from '../rider.js';
// Kitesurfers in the lagoons, three at a time, and the player's own. From Lyzal Air 10.22.0; stage.js gives them this world. The same three figures serve every place; nothing is fetched before one of them is near.
// Each rides by himself: he picks a leg across the wind that fits the water, sails it, brings the kite over the top and goes back on the other foot, as one does on a twin tip; the body keeps facing the kite.
// The figure has bones (assets/life/kitesurfer.*, made by tools/build-kitesurfer.py): feet stay on the board and hands on the bar whatever the body does.
import * as THREE from './lib/three.module.min.js';
import {createTape,RATE} from '../replay.js';
import {createRider} from './player/rider.js';
import {createBoard} from './player/board.js';
import {createBarAndLines} from './player/bar.js';
import {LINES_MOST} from './player/lines.js';
import {createKite,createKiteRig} from './player/kite.js';
import {place} from './player/light.js';
import {createSkim,createHeave,HEAVE} from './chop.js';
import {probe,slopePush,createCrest} from './float.js';import {createTrail} from './trail.js';
import {createJet} from './jetski.js';
import {createTow} from './tow.js';import {createQuad} from './quad.js';import {float,between} from './swim.js';
import {V3,add,sub,dot,cross,len,unit,lerp3,fz,fy,fd,mul,rel,dirOf} from './vec.js';
const {sin,cos,min,max,abs,PI,hypot,atan2,sqrt,random,sign,acos,exp}=Math,TAU=PI*2,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};
// X,Z the middle; h the way the beach runs; L,W how far along and across they may go (m)
export const SPOTS=[{name:'Funadhoo',X:-26290,Z:-218130,h:-.02,L:470,W:245},{name:'West wind',X:-26600,Z:-219650,h:0,L:400,W:190},{name:'North wind',X:-26650,Z:-218860,h:PI/2,L:400,W:150}];
const SEEN=3200,LINE=24,LEG=.86,SPRAY=420,BEADS=1100;
const rgb=(...c)=>c;
// who they are. sleeve: how far down the arm the top goes (m), under 0 no top. hem: height of the hem on the standing body. v: how fast they like it. air: how often and how high they jump
const WHO=[
 {skin:rgb(.32,.17,.095),hair:rgb(.018,.013,.010),top:rgb(.02,.16,.42),mark:rgb(.80,.82,.80),shorts:rgb(.015,.02,.05),trim:rgb(.02,.42,.60),board:rgb(.03,.30,.55),board2:rgb(.85,.86,.82),sleeve:.60,hem:0,pat:0,size:1.0,v:8.6,air:1,kite:[rgb(.02,.20,.62),rgb(.88,.88,.84),rgb(.95,.52,.03)],kp:0,beat:2.6},
 {skin:rgb(.20,.095,.05),hair:rgb(.012,.010,.009),top:rgb(.1,.1,.1),mark:rgb(.1,.1,.1),shorts:rgb(.72,.10,.03),trim:rgb(.90,.62,.10),board:rgb(.75,.12,.04),board2:rgb(.05,.05,.06),sleeve:-1,hem:0,pat:1,size:.97,v:7.2,air:.65,kite:[rgb(.80,.09,.03),rgb(.95,.60,.04),rgb(.05,.05,.06)],kp:1,beat:3.3},
 {skin:rgb(.50,.29,.19),hair:rgb(.75,.78,.76),top:rgb(.045,.05,.06),mark:rgb(.30,.72,.12),shorts:rgb(.045,.05,.06),trim:rgb(.30,.72,.12),board:rgb(.25,.62,.10),board2:rgb(.04,.05,.06),sleeve:.20,hem:-.0,pat:2,size:1.03,v:6.2,air:.4,kite:[rgb(.20,.62,.10),rgb(.04,.05,.06),rgb(.86,.88,.84)],kp:2,beat:3.9},
 // the one the player rides: the colours of his T-shirt and shorts
 {skin:rgb(.34,.19,.11),hair:rgb(.020,.0145,.011),top:rgb(.0165,.030,.058),mark:rgb(.0165,.030,.058),shorts:rgb(.012,.016,.036),trim:rgb(.18,.44,.60),board:rgb(.86,.88,.88),board2:rgb(.03,.40,.50),sleeve:.20,hem:0,pat:0,size:1.0,v:9,air:1,kite:[rgb(.02,.13,.48),rgb(.88,.90,.90),rgb(.04,.52,.54)],kp:0,beat:3}];
// five more figures for those who ride online (guest() below), in other colours. Hidden, they cost next to nothing
for(const[k,a,b,top,kp]of[[0,rgb(.78,.08,.30),rgb(.95,.93,.90),rgb(.60,.05,.22),1],[1,rgb(.95,.62,.04),rgb(.03,.05,.08),rgb(.10,.10,.10),2],[2,rgb(.42,.10,.62),rgb(.90,.88,.92),rgb(.20,.05,.32),0],[0,rgb(.92,.26,.03),rgb(.04,.24,.40),rgb(.70,.18,.03),2],[2,rgb(.03,.52,.50),rgb(.92,.78,.10),rgb(.02,.28,.28),1]])WHO.push({...WHO[k],top,mark:b,board:a,board2:b,kite:[a,b,top],kp});
// how much taller the fan of water gets in a hard slide (m)
const SLIDE=.34;
const HOME=SPOTS.length,RIDERS=3,ME=3,G=4.7;
// what one can do in the air: how it is called, points, radians round the body's side axis (flip) and round the vertical (spin)
export const TRICKS={front:{name:'Front flip',pts:120,rx:1},back:{name:'Back flip',pts:120,rx:-1},spin:{name:'Spin',pts:90,ry:1},grab:{name:'Board grab',pts:60},one:{name:'One hand off',pts:40}};


// ---------- the kite: nine square metres, a tube along the front edge, five struts, cloth between them. x across, y away from the rider, z where it flies
// ab: where on the wing each point belongs, across (-1 to 1) and from the front edge to the back: cloth, tubes and knots are all bent by the same rule (warp, and its twin in the shader)
export const ARCH=1.24;
/** how the wing gives way: d = [breathing, twist by steering, how far the back edge is let go]. A point q that belongs to a,c is moved in place */
export const warp=(q,a,c,d)=>{const k=a*abs(a);q[0]*=1+d[0];q[1]-=d[1]*k*(.10+.34*c)+d[2]*.10*c*c*(1-.4*abs(a));q[2]-=d[1]*k*(.10+.22*c);return q};
const WARP=/*glsl*/`{float k_=aP.x*abs(aP.x),c_=aP.y;p.x*=1.+uDef.x;p.y-=uDef.y*k_*(.10+.34*c_)+uDef.z*.10*c_*c_*(1.-.4*abs(aP.x));p.z-=uDef.y*k_*(.10+.22*c_);}`;
export function kite(){const p=[],n=[],u=[],t=[],ab=[],R=2.95,A=ARCH,S=[-.80,-.42,0,.42,.80],arc=(a,r)=>[sin(a*A)*r,cos(a*A)*r-R],ch=a=>mix(1.98,.50,abs(a)**2.5),le=a=>.82-.86*abs(a)**2.3;
 // between two struts the cloth fills with wind; over a strut and along the front tube it is held
 const cell=a=>{const x=abs(a),q=x<.42?x/.42:x<.80?(x-.42)/.38:min(1,(x-.80)/.20);return x>=.80?sin(PI*q)*.55:sin(PI*q)};
 const at=(a,c)=>{const q=arc(a,R+(.20*c*(1-c)*2.6*(1-c*.45)-(.05*c*c))*(1-a*a*.55)*ch(a)/1.6+.088*sqrt(max(0,c*(1-c)))*2*(1-.35*c)*cell(a)**1.4*ch(a)/1.7);return[q[0],q[1],le(a)-c*ch(a)*(1-.045*c*c*cell(a))]};
 const tr=a=>.028+.090*sqrt(max(0,1-abs(a)**2.2));   // the front tube
 const NA=100,NC=16;
 for(let i=0;i<=NA;i++)for(let j=0;j<=NC;j++){const a=i/NA*2-1,c=(j/NC)**1.25,e=.004,q=at(a,c),x=sub(at(min(1,a+e),c),at(max(-1,a-e),c)),z=sub(at(a,max(1e-5,c-e)),at(a,min(1,c+e)));p.push(...q);n.push(...unit(cross(z,x)));u.push(a*.5+.5,c,0);ab.push(a,c)}
 for(let i=0;i<NA;i++)for(let j=0;j<NC;j++){const a=i*(NC+1)+j,b=a+NC+1;t.push(a,b,a+1,b,b+1,a+1)}
 const tube=(P,r,k,m,own)=>{const b=p.length/3;P.forEach((o,i)=>{const d=unit(sub(P[min(P.length-1,i+1)],P[max(0,i-1)])),s=unit(cross(d,[.12,.2,1.01])),w=cross(d,s);for(let j=0;j<m;j++){const a=j/m*TAU,q=add([s[0]*cos(a),s[1]*cos(a),s[2]*cos(a)],w,sin(a));p.push(...add(o,q,r(i/(P.length-1))));n.push(...q);u.push(i/(P.length-1),j/m,k);ab.push(...own(i/(P.length-1)))}});for(let i=0;i+1<P.length;i++)for(let j=0;j<m;j++){const a=b+i*m+j,c=b+i*m+(j+1)%m;t.push(a,c,c+m,a,c+m,a+m)}};
 // the front tube, a chain of straight-sewn pieces; the cloth runs onto its upper side. Its ends are closed
 const NT=72,F=Array.from({length:NT+1},(_,i)=>{const a=i/NT*2-1,q=at(a,0),o=arc(a,1),w=unit([o[0],o[1]+R,0]);return add(add(q,w,-tr(a)*.80),[0,0,1],tr(a)*.25)});
 tube([F[0],...F,F[NT]],x=>{const i=x*(NT+2),a=clamp((i-1)/NT)*2-1;return i<.5||i>NT+1.5?.002:tr(a)*(1-.035*(abs(sin(a*A*9))<.07?1:0))},1,14,x=>[clamp((x*(NT+2)-1)/NT)*2-1,0]);
 S.forEach((a,k)=>tube([0,.05,.2,.4,.6,.8,.93,.97].map(c=>{const q=at(a,c),o=arc(a,1);return add(q,unit([o[0],o[1]+R,0]),-(.062*(1-c*.62)))}),x=>x>=1?.004:.066*(1-.58*x),2+k*.1,10,x=>[a,x*.97]));
 const f32=(k,a,z)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),z)),g=new THREE.BufferGeometry();f32('position',p,3);f32('normal',n,3);f32('uv',new Array(p.length/3*2).fill(0),2);f32('aT',u,3);f32('aP',ab,2);g.setIndex(t);
 // where the lines are tied: front ones by a bridle to four places under the front tube, back ones to the tips
 const low=a=>{const q=at(a,0),o=arc(a,1);return add(add(q,unit([o[0],o[1]+R,0]),-tr(a)*1.75),[0,0,1],tr(a)*.25)},knot=s=>add(at(s*.34,0),[0,-1.02,-.34]);
 return{g,front:[-1,1].map(s=>({k:knot(s),a:s*.34,to:[.10,.30,.52,.74].map(x=>({q:low(s*x),a:s*x}))})),back:[-1,1].map(s=>({q:at(s,.84),a:s,c:.84})),at}}

export function kitesurfers(ctx,rnd=random){
 const V=ctx.view,ch={},wv=new THREE.Vector3(),old=[];let print=null,sail=null,state=0,J=null,riders=[],spot=null,wait=0,mesh=null,lines=null,spray=null,beads=null,sheet=null,gear=null,hero=null,plank=null,wing=null,wire=null,tick=0,shown=false,KT=null,wdir=null,wspd=6,clock=0;const o3=ctx.org;
 const inBox=(s,X,Z,k=1)=>{const x=X-s.X,z=Z-s.Z,a=x*sin(s.h)-z*cos(s.h),c=x*cos(s.h)+z*sin(s.h);return abs(a)<s.L*k&&abs(c)<s.W*k};
 // water one may ride in: inside the lagoon, off the beach, not too shallow, not out over the reef's edge
 const fit=(X,Z)=>{if(!inBox(spot,X,Z))return false;ctx.chart.at(X,Z,ch);return ch.sd<-17&&ch.depth>.3&&ch.depth<40&&ch.calm!==false};
 const near=()=>{let b=null,bd=SEEN;for(const s of SPOTS){const d=hypot(s.X-V.X,s.Z-V.Z);if(d<bd){bd=d;b=s}}return b};
 // ---------- what is drawn
 async function load(){state=1;const[j,b]=await Promise.all([ctx.json('assets/life/kitesurfer.json'),ctx.bin('assets/life/kitesurfer.bin')]);J=j;
  const g=new THREE.BufferGeometry(),q=new Int16Array(b,j.p,j.n*3),p=new Float32Array(j.n*3);for(let i=0;i<p.length;i++)p[i]=q[i]/32767*j.s;const A=(k,a,n,z)=>g.setAttribute(k,new THREE.BufferAttribute(a.slice(),n,z));
  g.setAttribute('position',new THREE.BufferAttribute(p,3));A('normal',new Int8Array(b,j.m,j.n*3),3,true);A('aB',new Uint8Array(b,j.b,j.n*4),4,false);A('aW',new Uint8Array(b,j.w,j.n*4),4,true);A('aK',new Uint8Array(b,j.t,j.n*2),2,false);g.setAttribute('uv',new THREE.BufferAttribute(new Uint8Array(j.n*2),2));g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,j.x,j.i).slice(),1));
  KT=kite();
  const SKIN=`{mat3x4 M=mat3x4(0.);for(int i=0;i<4;i++){int k=int(aB[i]+.5)*3;float w=aW[i];M[0]+=uB[k]*w;M[1]+=uB[k+1]*w;M[2]+=uB[k+2]*w;}vec4 q=vec4(p,1.),m=vec4(n,0.);p=vec3(dot(M[0],q),dot(M[1],q),dot(M[2],q));n=normalize(vec3(dot(M[0],m),dot(M[1],m),dot(M[2],m)));}`;
  const y0=j.waist.toFixed(3),[ax,ay]=j.joints.uaL,[ex,ey]=j.joints.faL;
  const WEAR=`{float k=floor(vK.x/16.+.5),sh=vK.y/255.;vec3 o=vO,c;float x=abs(o.x),r=.55;
   if(k<.5){c=uC[0];r=.42;float arm=dot(vec2(x,o.y)-vec2(${ax},${ay}),normalize(vec2(${(ex-ax).toFixed(3)},${(ey-ay).toFixed(3)})));bool isArm=x>.205&&o.y>.86||x>.186&&o.y>1.24;
    float neck=1.492+.030*smoothstep(.02,.10,x)-.045*smoothstep(.02,.10,o.z);
    bool top=uFit.x>0.&&o.y>${y0}&&o.y<neck&&(!isArm||arm<uFit.x&&!(x>.42&&o.y<1.112));
    if(top){c=uC[2];r=.62;float e=isArm?1.:0.;if(uFit.z<.5){if(isArm&&arm>.04||o.y<1.18&&x>.10)c=uC[3];if(abs(o.y-1.335-x*.25)<.012&&!isArm)c=uC[3]*1.;if(isArm&&fract(arm*4.)<.12)c=uC[5];if(isArm&&arm>uFit.x-.03)c=vec3(.02);}else{if(abs(x-.118-(o.y-1.2)*.12)<.009&&!isArm)c=uC[3];if(isArm&&arm>uFit.x-.018)c=uC[3];}if(!isArm&&o.z<0.&&x<.0035)c*=.35;}
    if(!isArm&&o.y<${y0}&&o.y>uFit.y){c=uC[4];r=.72;float side=smoothstep(.0,.02,x-.135-(1.-o.y)*.05);
     if(uFit.z<.5){if(o.y<uFit.y+.05)c=uC[5];}else if(uFit.z<1.5){float w=sin(o.y*46.+sin(o.x*31.)*1.6+o.z*9.);c=mix(uC[4],uC[5],smoothstep(.55,.7,w)*smoothstep(.92,.80,o.y));}else if(o.y<uFit.y+.012)c=uC[3];c*=.86+.14*sin(o.x*70.+o.y*18.+o.z*50.);}
    if(!isArm&&o.y>=${y0}-.012&&o.y<${y0}+.135){c=vec3(.022,.023,.026);r=.6;float e=min(o.y-${y0}+.012,${y0}+.135-o.y);if(e<.010)c=uC[5]*.7;if(abs(o.y-${y0}-.055)<.018&&o.z>-.03)c=vec3(.055);}
    if(o.y>1.62&&k<.5&&o.z>.13&&o.y<1.655&&x<.028)c*=vec3(.86,.62,.60);}
   else if(k<1.5){c=uC[1];r=uFit.w>.5?.28:.75;if(uFit.w<.5)c*=.7+.6*fract(sin(dot(floor(o.xz*260.),vec2(12.9,78.2)))*437.);else if(abs(x-.045)<.008)c=uC[3];}
   else if(k<2.5){c=vec3(.30);if(length(vec2(x-.032,o.y-1.668))<.0085)c=vec3(.02);r=.15;}
   else if(k<3.5){c=o.x>0.?vec3(.62,.02,.015):vec3(.03,.10,.42);if(x<.17&&x>.03)c=mix(c,vec3(.03),.75);r=.7;}
   else if(k<4.5){c=uC[6];float d=x*.9+abs(o.z)*.6;if(d>.42&&d<.47)c=uC[7];if(x>.52)c=uC[7];r=.22;}
   else if(k<5.5){c=mix(uC[7],uC[6],step(.0,sin(o.x*9.+o.z*7.)));r=.2;}
   else if(k<7.5){c=vec3(.025);r=.5;}
   else{c=uC[7]*.8;r=.45;}
   s.alb=c*mix(.55,1.,sh);s.ao=sh;s.rough=r;s.spec=k<.5&&r<.5?.045:.035;}`;
  const KS=`{float k=vT.z;vec2 q=vT.xy;vec3 a=uC[0],b=uC[1],d=uC[2],c;float x=abs(q.x*2.-1.);
   if(k<.5){if(uKP<.5){c=x<.30?b:a;if(x>.80)c=d;if(abs(x-.30-q.y*.10)<.018)c=d;if(q.y>.90)c=mix(a,vec3(.02),.6);}
    else if(uKP<1.5){float w=x*2.2+q.y*.9;c=w<.75?b:w<1.25?mix(b,a,.55):a;if(x>.86)c=d;if(q.y>.92)c=d;}
    else{c=b;if(q.y>.18+.5*x&&q.y<.40+.5*x)c=a;if(x>.84)c=c==b?a:d;if(x<.05)c=d;}
    float e=min(abs(fract(x/.42+.0)-.0),1.);c*=1.-.25*smoothstep(.012,.0,min(abs(x-.42),min(abs(x-.80),x)));c*=.93+.07*sin(q.y*90.);s.rough=.45;s.trans=c*.55;}
   else if(k<1.5){c=x>.75?d:mix(a,vec3(.02),.72);if(x<.10)c=b;s.rough=.4;}else{c=b*.9;s.rough=.4;}s.alb=c;}`;
  mesh=WHO.map((w,i)=>{const uB={value:Array.from({length:57},()=>new THREE.Vector4())},c=l=>({value:l.map(v=>new THREE.Vector3(...v))});
   const m=new THREE.Mesh(g,ctx.std({rough:.5,uniforms:{uB,uC:c([w.skin,w.hair,w.top,w.mark,w.shorts,w.trim,w.board,w.board2]),uFit:{value:new THREE.Vector4(w.sleeve,j.hem+w.hem,w.pat,i===2?1:0)}},vhead:'attribute vec4 aB,aW;attribute vec2 aK;uniform vec4 uB[57];varying vec2 vK;',vobj:SKIN,vtx:'vK=aK;',fhead:'uniform vec3 uC[8];uniform vec4 uFit;varying vec2 vK;',srf:WEAR}));m.name='Kite_rider'+i;
   const k=new THREE.Mesh(KT.g,ctx.std({double:true,rough:.45,uniforms:{uC:c(w.kite),uKP:{value:w.kp},uFl:{value:0},uDef:{value:new THREE.Vector3()}},vhead:'attribute vec3 aT;attribute vec2 aP;uniform float uFl;uniform vec3 uDef;varying vec3 vT;',vobj:'vT=aT;if(aT.z<.5){float e=aT.y*aT.y*aT.y*(1.-pow(abs(aP.x),8.)),w=.75*sin(uTime*31.+aP.x*21.-aT.y*4.)+.55*sin(uTime*19.-aP.x*12.-aT.y*3.);p.y+=e*uFl*.026*w;n=normalize(n+vec3(0.,0.,e*uFl*.22*cos(uTime*31.+aP.x*21.-aT.y*4.)));}'+WARP,fhead:'uniform vec3 uC[3];uniform float uKP;varying vec3 vT;',srf:KS}));k.name='Kite_'+i;
   for(const o of[m,k]){o.frustumCulled=false;o.visible=false;o.matrixAutoUpdate=false;ctx.scene.add(o);ctx.flag(o,{cast:true,mirror:true})}return{m,k,uB:uB.value,uFl:k.material.uniforms.uFl,uDef:k.material.uniforms.uDef.value}});
  // lines: thin ribbons, never thinner than a dot of the screen
  const NL=WHO.length*48+80,quad=()=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=0;return g},ia=(g,k,n,z)=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(n*z),z);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a};
  const lg=quad(),lit='vec3 lit=uSunC*max(uSun.y,.12)*cloudShade(vP.xz)+uAmb;';lines={A:ia(lg,'iA',NL,4),B:ia(lg,'iB',NL,4),n:0,uPx:{value:.001}};
  lines.m=new THREE.Mesh(lg,ctx.mat({uniforms:{uPx:lines.uPx},transparent:true,depthWrite:false,side:THREE.DoubleSide,vs:'attribute vec4 iA,iB;uniform float uPx;varying vec3 vP;varying vec3 vL;void main(){vec3 w=mix(iA.xyz,iB.xyz,position.x),d=normalize(iB.xyz-iA.xyz),e=uCam-w;float r=length(e),px=r*uPx,rope=step(2.5,iA.w),hw=max(mix(.0016,.0075,rope),px*mix(.46,.75,rope));vP=w+normalize(cross(d,e))*hw*position.y;vL=vec3(max(rope,clamp(.0016/(px*.46)*3.2,.30,1.))*smoothstep(700.,160.,r),iA.w,iB.w);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
   fs:`varying vec3 vP;varying vec3 vL;void main(){${lit}vec3 far=vL.y<.5?vec3(.60,.62,.62):vL.y<1.5?vec3(.60,.50,.47):vL.y<2.5?vec3(.46,.56,.60):vec3(.95,.36,.03),own=vL.y<1.5?vec3(.90,.10,.035):vec3(.015,.58,.60);
vec3 c=mix(far,own,vL.y<.5||vL.y>2.5?0.:vL.z)*lit;   // the outer two start in the colour of their end of the bar and lose it on the way up
gl_FragColor=vec4(finish(haze(c,vP)),vL.x*mix(.62,.95,vL.z));}`,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));
  // spray: drops and mist that are thrown once and then fall by themselves in the shader
  const sg=quad();spray={A:ia(sg,'iA',SPRAY,4),B:ia(sg,'iB',SPRAY,4),i:0,lo:1e9,hi:-1,end:-1,uNow:{value:0},base:{X:o3.X,Z:o3.Z}};sg.instanceCount=SPRAY;
  spray.m=new THREE.Mesh(sg,ctx.mat({uniforms:{uNow:spray.uNow},transparent:true,depthWrite:false,side:THREE.DoubleSide,vs:'attribute vec4 iA,iB;uniform float uNow;varying vec3 vP;varying vec4 vS;void main(){float a=uNow-iA.w,L=.22+.62*fract(iB.w),s=floor(iB.w)*.02;vec2 q=vec2(position.x*2.-1.,position.y);float f=a/L;float dr=(1.-exp(-a*1.6))/1.6;vec3 c=iA.xyz+vec3(iB.x*dr+uWdir.x*uWind*a*a*1.1,iB.y*a-4.6*a*a,iB.z*dr+uWdir.y*uWind*a*a*1.1);float r=s*(.45+1.1*f);vec2 vel=vec2(0.);vec3 R=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x),U=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);c.y=max(c.y,.02);vP=c+(R*q.x+U*q.y*.8)*r;vS=vec4(q,f,fract(iB.w*7.31));gl_Position=a>=0.&&f<1.?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(0.,0.,0.,-1.);}',
   fs:`varying vec3 vP;varying vec4 vS;void main(){float r=length(vS.xy),f=vS.z,a=0.;vec2 q=vS.xy*4.6+vS.w*37.;vec2 c=floor(q),e=fract(q);for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){vec2 o=vec2(float(i),float(j)),h=fract(sin(vec2(dot(c+o,vec2(127.1,311.7)),dot(c+o,vec2(269.5,183.3))))*43758.5);float R=mix(.30,.12,f)*(.2+h.x*h.x);a=max(a,smoothstep(R,R*.45,length(o+h-e)));}vec4 n=texture(tClouds,vS.xy*.21+vS.w);a=a*.62+smoothstep(.30,.8,n.r)*.42*(1.-f);a*=smoothstep(1.,.45,r+(.5-n.g)*.5)*(1.-f*f)*smoothstep(0.,.05,f);if(a<.01)discard;${lit}gl_FragColor=vec4(finish(haze(whiteWater(vec3(.62,.67,.69)*lit*1.15,vP.xz-uCam.xz)*(1.-.86*uNight)+plankton(.62*(1.-f)),vP)),min(a*1.1,.95));}`,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));
  // and the drops one sees one by one: thrown up off the rail, small, round and white, falling in an arc while the wind takes them along
  const bg=quad();beads={A:ia(bg,'iA',BEADS,4),B:ia(bg,'iB',BEADS,4),i:0,end:-1,dirty:false};bg.instanceCount=BEADS;
  beads.m=new THREE.Mesh(bg,ctx.mat({uniforms:{uNow:spray.uNow,uPx:lines.uPx},transparent:true,depthWrite:false,side:THREE.DoubleSide,vs:'attribute vec4 iA,iB;uniform float uNow,uPx;varying vec3 vP;varying vec3 vS;void main(){float a=uNow-iA.w,L=.55+.95*fract(iB.w*7.),s=.0035+.0100*fract(iB.w)*fract(iB.w);float dr=(1.-exp(-a*.9))/.9,w=min(uWind*.55,5.);vec3 v=vec3(iB.x*exp(-a*.9)+uWdir.x*w*(1.-exp(-a*.8)),iB.y-9.4*a,iB.z*exp(-a*.9)+uWdir.y*w*(1.-exp(-a*.8)));vec3 c=iA.xyz+vec3(iB.x*dr+uWdir.x*w*(a-dr*.9),iB.y*a-4.7*a*a,iB.z*dr+uWdir.y*w*(a-dr*.9));float d=length(uCam-c),px=d*uPx,r=max(s,px*.85);vec2 q=vec2(position.x*2.-1.,position.y);vec3 R=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x),U=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);vec2 m=vec2(dot(v,R),dot(v,U));float l=length(m),k=1.+min(l*.10,.9);m=l>.01?m/l:vec2(0.,1.);vP=c+(R*(m.x*q.y*k-m.y*q.x)+U*(m.y*q.y*k+m.x*q.x))*r;vS=vec3(q,min(1.,s/(px*.85)*1.6)*(1.-smoothstep(L*.8,L,a)));gl_Position=a>=0.&&a<L&&c.y>.0&&d>.9?projectionMatrix*viewMatrix*vec4(vP,1.):vec4(0.,0.,0.,-1.);}',
   fs:`varying vec3 vP;varying vec3 vS;void main(){float r=dot(vS.xy,vS.xy);if(r>1.)discard;${lit}float h=1.-dot(vS.xy-vec2(-.3,.35),vS.xy-vec2(-.3,.35));gl_FragColor=vec4(finish(haze(vec3(.80,.86,.88)*lit*(.85+.55*max(h,0.))*(1.-.8*uNight)+plankton(.45+.75*max(h,0.)*vS.z),vP)),smoothstep(1.,.45,r)*vS.z*.95);}`,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));beads.m.name='Kite_drops';beads.m.renderOrder=4;
  // the sheet of water that a board throws up: it starts under the front foot, rises along the rail, curls over and breaks into lace and drops. One on each side; the one away from the wind is the big one, for there the board pushes the water
  {const g=new THREE.PlaneGeometry(1,1,40,9);g.translate(.5,.5,0);sheet=[-1,1].map(()=>{const m=new THREE.Mesh(g,ctx.mat({uniforms:{uAt:{value:new THREE.Vector3()},uF:{value:new THREE.Vector2()},uO:{value:new THREE.Vector2()},uK:{value:new THREE.Vector4()},uGone:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
   vs:`uniform vec3 uAt;uniform vec2 uF,uO;uniform vec4 uK;uniform float uGone;varying vec3 vP,vN;varying vec3 vS;
vec3 at(float s,float v){float n=textureLod(tLight,vec2(uGone-s,v*.6)/4.3,3.).b-.5,g=textureLod(tClouds,vec2(uGone-s,3.)/9.,2.).b-.5,e=s/.85,H=uK.x*e*exp(1.-e)*(1.+1.1*g),c=v*(1.+.5*n),out_=.04+s*(.10+.12*uK.x)+H*(1.25*c+.95*c*c);
  vec2 q=-uF*s+uO*out_+vec2(-uF.y,uF.x)*.5*uK.y*s*s;return vec3(uAt.x+q.x,uAt.y+uK.z*s+H*(1.+.7*n)*sin(min(c,1.25)*2.25)-.03,uAt.z+q.y);}
void main(){float s=position.x*uK.w,v=position.y;vP=at(s,v);vec3 a=at(s+.06,v)-vP,b=at(s,v+.06)-vP;vN=normalize(cross(a,b)+vec3(0.,1e-5,0.));vS=vec3(s,v,uGone-s);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
   fs:`varying vec3 vP,vN;varying vec3 vS;uniform vec4 uK;void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);if(dot(N,V)<0.)N=-N;float s=vS.x,v=vS.y,l1=texture(tLight,vec2(vS.z*.9-v*.35,v*uK.x*1.3+vS.z*.13)/3.3).b,l2=texture(tClouds,vec2(vS.z*.8,v*uK.x*1.7-vS.z*.2)/2.3).b,lace=l1*.60+l2*.45,old=s/uK.w;
// torn into threads that run out and up from the rail, thicker near it, and single drops at the end of them
float th1=texture(tClouds,vec2(vS.z*3.4+v*1.3,v*.26)/2.1).b,th2=texture(tLight,vec2(vS.z*9.+v*3.1,v*.40)/3.3).b,thr=th1*.62+th2*.50;
float white=smoothstep(.40,.86,lace*.5+thr*.5+v*.45+old*.4-.10),edge=v*v*.52+v*.16+old*.58,a=smoothstep(.0,.10,s)*smoothstep(1.,.66,old)*smoothstep(edge-.12,edge+.26,lace*.38+thr*.62-.02)*smoothstep(-.02,.16,v+(thr-.35)*.30-.10*old);
vec3 sun=uSunC*cloudShade(vP.xz);float thru=max(dot(-V,normalize(vec3(uSun.x,.25,uSun.z))),0.);
vec3 glass=vec3(.015,.21,.20)*(sun*(.34+.5*thru*thru)+uAmb*.8)+env(reflect(-V,N),2.)*(.03+.5*pow(1.-max(dot(N,V),0.),4.)),foam=whiteWater(uAmb*.9+sun*(.40+.35*abs(dot(N,uSun))),vP.xz-uCam.xz);
gl_FragColor=vec4(finish(haze(mix(glass,foam*(1.-.8*uNight),white)+plankton((.18+1.1*white*thr)*(1.-.6*old)),vP)),a*mix(.45,.82,white));}`,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));m.name='Kite_sheet';m.frustumCulled=false;m.visible=false;m.renderOrder=3;ctx.scene.add(m);return m})}
  for(const o of[lines.m,spray.m,beads.m]){o.frustumCulled=false;o.visible=false;ctx.scene.add(o)}lines.m.name='Kite_lines';spray.m.name='Kite_spray';lines.m.renderOrder=4;spray.m.renderOrder=4;
  // the player: four assets of his own (world/player). If one cannot be loaded he looks like the others
  if(ctx.tex)try{hero=await createRider(ctx,{uB:mesh[ME].uB});plank=createBoard(ctx);if(print)plank.paint(print);gear=createBarAndLines(ctx);wing=await createKite(ctx);if(sail)wing.look(sail);wire=api.rig=createKiteRig(wing,gear)}catch(e){console.warn('Rider',e);hero=null}
  state=2}
 let trail=null;
 const drop=(p,v,size,late=0)=>{const s=spray,i=s.i=(s.i+1)%SPRAY;s.A.array.set([p[0]-s.base.X,p[1],p[2]-s.base.Z,ctx.time+late],i*4);s.B.array.set([...v,Math.floor(size*50)+rnd()*.98],i*4);s.end=ctx.time+2;s.dirty=true};
 const bead=(p,v)=>{const s=beads,i=s.i=(s.i+1)%BEADS;s.A.array.set([p[0]-spray.base.X,p[1],p[2]-spray.base.Z,ctx.time],i*4);s.B.array.set([...v,rnd()],i*4);s.end=ctx.time+1.6;s.dirty=true};
 const burst=(p,n,k,v)=>{for(let i=0;i<n*3;i++){const a=rnd()*TAU,q=(.5+rnd()*3.4)*k;bead([p[0]+cos(a)*.3,.05,p[2]+sin(a)*.3],[cos(a)*q+v[0]*.4,(1.6+rnd()*4.2)*k,sin(a)*q+v[2]*.4])}for(let i=0;i<n;i++){const a=rnd()*TAU,q=.6+rnd()*2.6*k;drop([p[0]+cos(a)*.35,.05,p[2]+sin(a)*.35],[cos(a)*q+v[0]*.45,(1.3+rnd()*3.1)*k,sin(a)*q+v[2]*.45],.14+rnd()*.36*k,rnd()*.10)}};

 // ---------- how they ride
 const start=s=>{spot=s;riders=WHO.slice(0,RIDERS).map((w,i)=>{let X=s.X,Z=s.Z;for(let t=0;t<60;t++){const a=(rnd()*1.6-.8)*s.L,c=(rnd()*1.6-.8)*s.W;X=s.X+sin(s.h)*a+cos(s.h)*c;Z=s.Z-cos(s.h)*a+sin(s.h)*c;if(fit(X,Z)&&old.every(o=>hypot(o[0]-X,o[1]-Z)>70)){old.push([X,Z]);break}}
   const side=rnd()<.5?-1:1;return rider(i,w,X,Z,side)}).filter(r=>fit(r.X,r.Z));old.length=0};
 const rider=(i,w,X,Z,side)=>({i,m:i,w,X,Z,y:0,vy:0,side,u:side*w.v*.8,off:0,offT:0,leg:80+rnd()*120,mode:'ride',t:0,T:0,air:0,hop:4+rnd()*9,lean:.45,hp:.72,edge:.3,face:side*.3,look:side*1.1,D:null,Dv:V3(),kf:null,steer:0,vx:0,vz:0,free:0,freeT:0,fw:6+rnd()*8,ph:rnd()*9,beat:w.beat*(.85+rnd()*.3),n:0,squat:0,sq:0,roll:0,pitch:0,em:0,tw:0,storm:false,crouch:0,by:0,slow:1,rx:0,ry:0,grab:0});
 const axis=(r,off=r.off)=>wdir+PI/2+off;     // which way the board's right end points
 // how far it is before the water ends
 // WATER, when he is in it himself. Dragged along he pushes a wave before his chest, throws drops off shoulders and fin, leaves a foam track; with too much bar he skips from top to top. Pulled out, water runs off
 // him and drips; dropped in, he goes under for a moment and a jet of water jumps up behind him. body: where his parts are, from (X, sea, Z)
 const soaked=(r,dt,sea)=>{if(!dt)return;const b=r.lie_>.25?r.body:null,v=r.speed||0,hop=r.hopY||0,in_=r.mode==='sit'||r.mode==='wipe',g=r.goes||dirOf(wdir),sd=[-g[2],0,g[0]],vx=r.dx||0,vz=r.dz||0,lie=(r.swim||0)*(b?1:0),pel=b?b.pel:[0,r.y-sea+.62,0];
  r.skipF=(r.skipF||0)+(sst(.74,.98,r.in?.pow??0)*sst(3,5,v)*lie-(r.skipF||0))*min(1,dt*3);
  // under for a moment
  if(r.wasUp>0&&!hop&&r.wasV>1.4){r.dipV=clamp(r.wasV*.55,.5,3);const n=clamp(r.wasV/6,.25,1);for(let i=0;i<26*n;i++){const a=rnd()*.5;drop([r.X+(rnd()-.5)*.25,.05,r.Z+(rnd()-.5)*.25],[vx*.2+(rnd()-.5)*a*2,(2.6+rnd()*3.2)*n,vz*.2+(rnd()-.5)*a*2],.12+rnd()*.26,.16+rnd()*.10)}ctx.m.sea?.splash?.(r.X,r.Z,.45*n);r.wetT=2.5}
  r.wasV=hop?max(0,-(r.hopV||0)):r.wasV||0;r.wasUp=hop;r.dipV=(r.dipV||0)+(-(r.dip||0)*26-(r.dipV||0)*5.5)*dt;r.dip=max(0,(r.dip||0)+r.dipV*dt);if(!r.dip&&r.dipV<0)r.dipV=0;
  if(!in_){r.wetT=max(0,(r.wetT||0)-dt);if(r.wetT<=0)return}
  const low=pel[1]<.05;if(low)r.wetT=2.8;else r.wetT=max(0,(r.wetT||0)-dt);
  // coming out: the water he lifts with him falls back round his hips
  const rise=(pel[1]-(r.pelY??pel[1]))/dt;r.pelY=pel[1];if(in_&&rise>.35&&pel[1]>-.25&&pel[1]<.7){r.lifts=(r.lifts||0)+dt*min(rise,3)*120;while(r.lifts>1){r.lifts--;const a=rnd()*TAU,q=.16+rnd()*.16;(rnd()<.35?drop:bead)([r.X+pel[0]+cos(a)*q,.03+rnd()*max(0,pel[1]),r.Z+pel[2]+sin(a)*q],[vx*.6+cos(a)*(.4+rnd()*.9),.5+rnd()*1.5,vz*.6+sin(a)*(.4+rnd()*.9)],.12+rnd()*.24)}}
  // and what is left runs off shirt, shorts and feet
  if(!low&&r.wetT>0){r.drip=(r.drip||0)+dt*r.wetT*(b?44:22);while(r.drip>1){r.drip--;const p=b?[b.pel,b.feet[0],b.feet[1],b.chest,b.hands.L,b.hands.R][rnd()*6|0]:[0,.05+rnd()*.8,0];if(p[1]<.12)continue;bead([r.X+p[0]+(rnd()-.5)*.22,sea+p[1]-.04-rnd()*.1,r.Z+p[2]+(rnd()-.5)*.22],[vx*.9+(rnd()-.5)*.3,-.1-rnd()*.4,vz*.9+(rnd()-.5)*.3])}}
  // dragged along
  const push=lie*sst(.8,3.2,v)*(hop?0:1),c=b?b.chest:[0,0,0],wash=r.washK=(r.washK||0)+(push-(r.washK||0))*min(1,dt*6);
  if(wash>.03&&b){const Y=X=>sea+.03,at=(f,s)=>[r.X+c[0]+g[0]*f+sd[0]*s,Y(),r.Z+c[2]+g[2]*f+sd[2]*s];r.dragN=(r.dragN||0)+dt*wash*(26+v*v*9);while(r.dragN>1){r.dragN--;const s=rnd()<.5?-1:1,k=.5+rnd(),p=at(.02+rnd()*.26,s*(.14+rnd()*.12)),V=[g[0]*v*(.45+rnd()*.45)+sd[0]*s*k*(.35+.30*v),.35+k*(.35+.20*v),g[2]*v*(.45+rnd()*.45)+sd[2]*s*k*(.35+.30*v)];if(rnd()<.42)drop(p,V,.14+rnd()*(.14+.06*v));else bead(p,V)}
   // his feet beat behind him, and the fin cuts the water
   if((r.beat_=(r.beat_||0)-dt)<0){r.beat_=.30+rnd()*.12;const f=b.feet[rnd()*2|0];for(let i=0;i<6+v*3;i++)(rnd()<.3?(p,V)=>drop(p,V,.10+rnd()*.16):bead)([r.X+f[0],sea+.03,r.Z+f[2]],[vx*.3+(rnd()-.5)*1.1,.5+rnd()*(.5+.25*v),vz*.3+(rnd()-.5)*1.1])}
   if((r.fin||0)>.5){const h=b.hands[sign(r.ka)>0?'R':'L'];r.finN=(r.finN||0)+dt*v*14;while(r.finN>1){r.finN--;(rnd()<.35?(p,V)=>drop(p,V,.10+rnd()*.14):bead)([r.X+h[0],sea+.03,r.Z+h[2]],[g[0]*v*.4+(rnd()-.5)*.6,.4+rnd()*(.5+.2*v),g[2]*v*.4+(rnd()-.5)*.6])}}
   // skipping: his chest slaps on the tops
   if(r.skipF>.3&&(r.slap_=(r.slap_||0)-dt)<0){r.slap_=.24+rnd()*.16;burst(at(.1,0).map((q,i)=>i===1?0:q),7+9*r.skipF|0,.5+.35*r.skipF,[vx*.8,0,vz*.8]);r.dipV=(r.dipV||0)-.25}
   ctx.m.sea?.wake?.({X:r.X+b.pel[0],Z:r.Z+b.pel[2],hdg:atan2(g[0],-g[2]),spd:v*.95,wid:.75,push:.55+.25*r.skipF,len:1.6,id:'body'+r.i})}
  // the wave before his chest: the board's two sheets of water, small
  if(sheet&&b)sheet.forEach((m,i)=>{const s=i?1:-1,k=wash*(.035+.020*v+.05*r.skipF);if(k<.02)return;const u=m.material.uniforms;m.visible=true;u.uAt.value.set(r.X+c[0]+g[0]*.26-o3.X,sea-.01,r.Z+c[2]+g[2]*.26-o3.Z);u.uF.value.set(g[0],g[2]);u.uO.value.set(sd[0]*s,sd[2]*s);u.uK.value.set(k,0,0,.8+.16*v);u.uGone.value=r.goneB=((r.goneB||0)+v*dt*.5)%310})};
 const run=(X,Z,h,l=240)=>{for(let d=8;d<=l;d+=8)if(!fit(X+sin(h)*d,Z-cos(h)*d))return d-8;return l};
 // a new leg: right or left across the wind, a bit up or down it, where there is room
 const plan=r=>{let b=-1e9,bo=0;for(const e of[-.62,-.38,-.14,.08,.26,.40]){const up=e+(rnd()-.5)*.14,off=r.side>0?up:-up,h=axis(r,off)+(r.side<0?PI:0),l=run(r.X,r.Z,h),X=r.X+sin(h)*l*.6,Z=r.Z-cos(h)*l*.6,w=dirOf(wdir),m=((X-spot.X)*w[0]+(Z-spot.Z)*w[2]);let s=min(l,190)-abs(m)*.42+rnd()*70+up*18;for(const q of riders)if(q!==r){const d=hypot(q.X-X,q.Z-Z);if(d<70)s-=(70-d)*1.3}if(s>b){b=s;bo=off;r.leg=max(18,min(l-14,70+rnd()*170))}}r.offT=bo;r.offN=0};
 const step=(r,dt)=>{const w=r.w,storm=ctx.m.sky.state?.flash>0,rain=storm||ctx.wx.rain>.4;r.t+=dt;r.ph+=dt;
  const gust=clamp(wspd/7.5,.62,1.45),sit=storm&&r.i>0;
  const vel=axis(r)+(r.u<0?PI:0),vh=abs(r.u);
  // the swell under his board: a face holds him back or pushes him on, and a steep one throws him up at its top
  if(r.me){r.kicker=0;if(!r.air&&(r.mode==='ride'||r.mode==='load')&&ctx.m.sea?.height){const w=probe(ctx.m.sea.height,r.X,r.Z,vel,1.1,.3,r.water||={});r.u+=slopePush(w.along,.55)*dt*(r.u<0?-1:1);r.kicker=(r.crest||=createCrest({from:1.2,keep:1,most:4.8})).step(dt,w.along,vh)||r.leap_||0;r.leap_=0}else r.crest?.reset()}
  // others: the later one gives way
  let slow=1,duck=0,clash=false;if(!r.me)for(const q of riders)if(q!==r){const dx=q.X-r.X,dz=q.Z-r.Z,d=hypot(dx,dz)+.01;if(d<15){const p=(15-d)*(q.me?.6:.16)*dt;r.X-=dx/d*p;r.Z-=dz/d*p}   // drift apart when close
   if(d>75||q.i>r.i&&q.mode!=='sit')continue;const rx=sin(vel)*vh-(q.vx||0),rz=-cos(vel)*vh-(q.vz||0),rv=rx*rx+rz*rz,t=clamp((dx*rx+dz*rz)/(rv+.1),0,6),c=hypot(dx-rx*t,dz-rz*t);if(t>.05&&c<17){const w_=dirOf(wdir);duck=(dx*w_[0]+dz*w_[2])>0?1:-1;slow=min(slow,clamp((d-14)/26,.2,1));if(t<4.2&&c<12)clash=true}}r.slow+=(slow-r.slow)*min(1,dt*3);
  let grab=0,ut=r.side*w.v*gust*(rain?.72:1)*(1-.22*clamp(r.side>0?r.off:-r.off,-1,1))*r.slow*(1+.10*sin(r.ph*.37+r.i)),acc=.9;
  let Kth=r.side*.98,Kph=.60+(rain?.25:0),lean=.30+.34*clamp(vh/9)*gust,hp=.735,edge=.24+.22*clamp(vh/8),face=r.side*.30,look=r.side*1.12,steer=0,free=0;
  // the kite is worked up and down for power: more when the wind is light, and by some more than others
  const s1=sin(r.ph*TAU/r.beat+sin(r.ph*.31)*.8),wk=(rain?.10:.24)*(1.35-gust*.45);Kph+=s1*wk;Kth+=r.side*cos(r.ph*TAU/r.beat)*wk*.45;lean+=.07*s1;
  if(r.me)({ut,acc,Kth,Kph,lean,hp,edge,face,look,steer,free,grab}=(api.rules?.pilot||pilot)(r,dt,gust,vh,vel,{ut,acc,Kth,Kph,lean,hp,edge,face,look,steer,free,grab},s1));
  else if(r.mode==='ride'){
   // long carves on the way
   r.offN=.13*sin(r.ph*.55+r.i*2)*sst(0,3,r.t)+duck*.22;r.leg-=vh*dt;
   const ahead=vh*2.3+11,h=vel;if(r.t>(clash?.5:1.6)&&(clash&&fit(r.X-sin(h)*30,r.Z+cos(h)*30)||r.leg<0||!fit(r.X+sin(h)*ahead,r.Z-cos(h)*ahead)||!fit(r.X+sin(h)*ahead*.5,r.Z-cos(h)*ahead*.5))||sit){r.mode='turn';r.t=0;r.T=1.05+rnd()*.35;r.gone=false}
   else if(!rain&&!clash&&(r.hop-=dt)<0&&vh>4.6&&r.t>2.5){r.hop=(9+rnd()*15)/w.air;const hh=(.7+rnd()*1.5)*(.6+.6*w.air),g=4.7,T=2*sqrt(2*hh/g);if(r.leg>vh*(T+3)&&run(r.X,r.Z,h,120)>vh*(T+3.6)){r.mode='load';r.t=0;r.hh=hh}}
   if((r.fw-=dt)<0){r.freeT=rnd()<.35*w.air&&!rain?1:0;r.fw=r.freeT?2.5+rnd()*3:7+rnd()*12}free=r.freeT;
  }else if(r.mode==='turn'){  // the kite goes up over the head, the board loses way, he sinks back on his heels and is pulled off on the other foot
   ut=0;acc=r.t<.35?.9:2.1;Kth=r.side*mix(.25,-.35,sst(.4,1.2,r.t));Kph=1.22;lean=mix(.46,.36,sst(0,r.T,r.t));hp=.60;edge=.38;steer=-r.side*.5;face=r.side*.30*(1-sst(.2,r.T,r.t));look=mix(r.side*1.1,-r.side*.8,sst(.25,r.T*.95,r.t));
   if(abs(r.u)<2.1&&r.t>r.T*.7){if(sit){r.mode='sit';r.t=0}else{r.side*=-1;r.n++;plan(r);r.mode='off';r.t=0}}
  }else if(r.mode==='off'){const k=sst(-.6,1.6,r.t);ut*=k*1.02;acc=mix(2.6,1.2,k);Kth=r.side*mix(.75,1.12,k);Kph=mix(.95,.42,k);lean=mix(.38,.64,k);hp=mix(.52,.70,k);steer=r.side*.6*(1-k);edge=mix(.15,.40,k);if(r.t>2.2){r.mode='ride';r.t=0}
  }else if(r.mode==='load'){Kth=r.side*.30;Kph=1.36;lean=.74;hp=.55;edge=.55;steer=-r.side*.7;ut*=1.04;if(r.t>.62){r.mode='air';r.t=0;r.g=4.7;r.vy=sqrt(2*r.g*r.hh);r.air=.001;r.tw=(rnd()-.5)*.5;burst([r.X,0,r.Z],34,.75,dirOf(vel).map(v=>v*vh))}
  }else if(r.mode==='air'){const T=2*r.vy0/r.g||1.6,f=clamp(r.t/T);ut*=.92;acc=.25;Kth=r.side*mix(.15,.95,sst(.5,1,f));Kph=mix(1.36,.72,sst(.55,1,f));lean=mix(.55,.18,sst(0,.35,f))+.18*sst(.7,1,f);hp=mix(.74,.47,sin(PI*clamp(f*1.05)));edge=mix(.45,-.05,sst(0,.3,f));steer=r.side*.4*(f-.5);free=r.hh>1.5&&f>.2&&f<.72?1:0;look=r.side*mix(1.1,.9,f)
  }else if(r.mode==='sit'){ut=0;acc=2;Kth=.12*sin(r.ph*.4);Kph=1.33;lean=1.02;hp=.60;edge=.75;face=0;look=sin(r.ph*.23)*.9;if(!storm&&r.t>3){r.side=rnd()<.5?-1:1;plan(r);r.mode='off';r.t=0}}
  // speed along the board, and the board's turning
  const a=acc*(abs(ut)>abs(r.u)?1:1);r.u+=clamp((ut-r.u)*a,-6.5,3.4+0*a>0?6.5:6.5)*min(1,dt)*(r.air?1:1);
  const dn=r.me?1.35:.85,ot=r.turnTo!=null?r.turnTo:clamp((r.mode==='turn'&&!r.me?r.offT+r.side*-.30*sst(0,1,r.t):r.offT)+(r.offN||0),r.side>0?-dn:-.85,r.side>0?.85:dn),od=clamp((ot-r.off)*(r.me?3.4:1.5),r.me?-1.9:-.62,r.me?1.9:.62);r.od=(r.od||0)+(od-(r.od||0))*min(1,dt*(r.me?9:3));if(!r.air)r.off+=r.od*dt;
  const ax=axis(r),rt=dirOf(ax);r.X+=rt[0]*r.u*dt;r.Z+=rt[2]*r.u*dt;r.vx=rt[0]*r.u;r.vz=rt[2]*r.u;
  // carving: the board banks into the turn, the body with it
  const cv=r.od*r.u*.055;if(r.turnTo==null)edge+=clamp(cv*(r.me?1:-1),-.25,.25);lean+=clamp(abs(cv)*.6,0,.14);
  // up and down
  // the player rides up on to the wet sand: there the sand carries the board, not the water
  let sea=ctx.m.sea?.height?.(r.X,r.Z)||0;const bed_=r.me&&r.mode!=='walk'?(ctx.chart.at(r.X,r.Z,ch),ch.depth<.25&&ch.y!==undefined?ch.y:-9):-9,dry_=bed_>sea-.02;if(r.mode!=='sit'&&r.mode!=='wipe')sea=max(sea,bed_+.045);const pl=-.050+(r.me?.055:.05)*clamp(vh/6);
  if(r.air){r.heaves=false;r.leap_=0;if(r.air<.01){r.vy0=r.vy;r.air=.02}   // what the last wave did to him is over: kept, it threw him up again at every landing
    r.vy-=r.g*dt;r.y+=r.vy*dt;if(r.y<sea+pl&&r.vy<0){if(r.me)(api.rules?.touch||touch)(r,sea);const k=clamp(-r.vy/5,.35,1);r.y=sea+pl;r.air=0;if(r.mode!=='wipe')r.mode='ride';r.t=0;r.sq=-1.9*k;if(!r.me)r.u*=.80;burst([r.X,0,r.Z],70,.65+.55*k,[r.vx,0,r.vz]);ctx.m.sea?.splash?.(r.X,r.Z,.35*k)}}
  else{const chop=(sin(r.ph*7.3+r.i)*.5+sin(r.ph*11.9)*.3+sin(r.ph*4.1)*.6)*.016*clamp(vh/6),yt=r.mode==='walk'?(r.gy||0)+(r.loft||0):r.mode==='wipe'?max(sea-.85+.5*sst(.7,1.6,r.t),bed_-.30):r.mode==='sit'?sea+afloat(r.prop??1,r.bed??9,r.swim||0)+.46*(r.hoist||0)+(r.hopY||0):sea+mix(-.36,pl,sst(.3,3.4,vh))+(r.skim?0:chop)-(r.sag||0);
   // the player rides over every swell as it comes: lifted, light over the top, down behind it, and wet when he meets one hard
   if(r.me&&vh>=3.4&&r.mode!=='walk'&&r.mode!=='wipe'&&r.mode!=='sit'&&!r.lost){const h=r.heave||=createHeave();if(!r.heaves)h.start(r.y);r.heaves=true;h.step(dt,yt);r.y=h.y;r.up_=h.up;r.sq-=clamp(h.a,-5,7)*dt*3.2;if(h.up>HEAVE.leap&&r.t>HEAVE.settle)r.leap_=dry_?0:max(1.25,h.v);
    if(h.top){const b=sign(r.u);burst([r.X+rt[0]*b*.55,max(0,r.y),r.Z+rt[2]*b*.55],8+16*h.top|0,.28+.25*h.top,[r.vx*.8,0,r.vz*.8]);r.ev?.push({k:'wave',hit:.10+.22*h.top})}
    if(h.hit){const k=h.hit,b=sign(r.u);r.sq-=.5+1.5*k;r.u*=1-.05*k;burst([r.X+rt[0]*b*.5,max(0,r.y),r.Z+rt[2]*b*.5],12+46*k|0,.35+.55*k,[r.vx*.85,0,r.vz*.85]);if(k>.12)ctx.m.sea?.splash?.(r.X,r.Z,.18*k);r.ev?.push({k:'wave',hit:k})}}
   else{r.heaves=false;r.up_=0;r.y+=(yt-r.y)*min(1,dt*(r.mode==='walk'?r.loft>0?22:9:r.mode==='sit'?r.hopY?22:2.5+3*(r.hoist||0):vh<3.4?5:9))}r.pt=.085+.08*(1-clamp(vh/6))+(r.skim?0:chop*1.6)}
  // the player's board goes over the waves and wakes that are really there; his knees take most of it, so he himself and the camera stay calm
  if(r.me&&ctx.m.sea?.feel){const on=!r.air&&r.mode!=='walk'&&r.mode!=='wipe'&&r.mode!=='sit'&&!r.lost,s=(r.skim||=createSkim()).step(dt,{X:r.X,Z:r.Z,h:axis(r),speed:vh,on:on?1:0,feel:(X,Z)=>ctx.m.sea.feel(X,Z,'kite'+r.i)-sea});
   if(s.hit&&(r.slapT=(r.slapT||0))<=0){const b=sign(r.u);r.slapT=.16;r.sq-=.55*s.hit;for(let i=0,n=6+18*s.hit*clamp(vh/9);i<n;i++){const o=(rnd()-.5)*.5;bead([r.X+rt[0]*b*.55-rt[2]*o,.06+r.y*.5,r.Z+rt[2]*b*.55+rt[0]*o],[r.vx*(.5+rnd()*.35)-rt[2]*o*5,.8+rnd()*2.1*(.5+s.hit),r.vz*(.5+rnd()*.35)+rt[0]*o*5])}}else r.slapT-=dt}
  // knees take up the landing and the chop
  r.sq+=(-r.squat*70-r.sq*9)*dt;r.squat+=r.sq*dt;
  const e=(k,v,s)=>{r[k]+=(v-r[k])*min(1,dt*s)};e('lean',lean,r.me?7:3.2);e('hp',hp+.018*sin(r.ph*6.1)*clamp(vh/6),5);e('edge',edge,r.me?8:4);e('face',face,2.2);e('look',look,3.2);if(r.me){const tug=.035*sin(r.ph*9.1)*sin(r.ph*2.3)*clamp(r.E??1,0,1.5);r.steer+=(steer+tug-r.steer)*min(1,dt*20)}else e('steer',steer+.10*s1,4);e('free',free,r.me?6:3);e('grab',grab,7);e('pitch',r.air?.20*r.side*sin(min(PI,r.t*1.9)):r.side*(r.pt||0),6);e('roll',r.air?r.tw*sin(min(PI,r.t*1.6)):0,4);
  // the kite: moves over a ball round the bar, pulled to where it should be, no faster than kites fly
  const kh=wdir+Kth,T=[sin(kh)*cos(Kph),sin(Kph),-cos(kh)*cos(Kph)];if(!r.D){r.D=T;r.kf=[0,1,0]}
  if(r.me&&r.KD){const q=min(1,dt*14),D=unit(lerp3(r.D,r.KD,q));for(let i=0;i<3;i++)r.Dv[i]+=((D[i]-r.D[i])/max(dt,1e-3)-r.Dv[i])*min(1,dt*10);r.D=D;r.kf=unit(lerp3(r.kf,r.KF,q));r.kf=unit(add(r.kf,D,-dot(r.kf,D)))}
  else{const d=sub(T,r.D),want=d.map(v=>v*(r.kv>2?7:2.1)),l=len(want),m=r.kv||1.05;if(l>m)for(let i=0;i<3;i++)want[i]*=m/l;for(let i=0;i<3;i++){r.Dv[i]+=(want[i]-r.Dv[i])*min(1,dt*(r.kv>2?10:3.2));r.D[i]+=r.Dv[i]*dt}r.D=unit(r.D);if(r.D[1]<(r.low??.16)){r.D[1]=r.low??.16;r.D=unit(r.D)}
   const sd=dot(r.D,dirOf(wdir+PI/2)),up=add([0,1,0],r.D,-r.D[1]),out=dirOf(wdir+PI/2),o=add(out,r.D,-dot(out,r.D)),rest=unit(add(unit(add(up,[0,1e-3,0])),unit(o),clamp(sd*1.5,-1,1)*.75)),sp=len(r.Dv),f=r.me&&r.KF||unit(lerp3(rest,sp>1e-3?unit(r.Dv):rest,sst(.12,.75,sp)*.85));r.kf=unit(lerp3(r.kf,f,min(1,dt*3.4)));r.kf=unit(add(r.kf,r.D,-dot(r.kf,r.D)))}
  // spray off the edge that is dug in, more when it bites
  const seen=r.me||hypot(r.X-o3.X-ctx.cam.position.x,r.Z-o3.Z-ctx.cam.position.z)<320;
  if(!r.air&&!dry_&&vh>2.6&&seen){r.em+=dt*(16+vh*5.5)*(r.mode==='turn'?1.7:1)*(r.me?.55+2.0*(r.edg??.45)+2.4*max(0,r.lb||0)+1.2*min(1.5,abs(r.od||0)):1);const lb=r.me?max(0,r.lb||0):0;const up=dirOf(wdir+PI);{// the fan of drops off the rail: thrown out on the side he leans away from the kite, higher the harder he digs in
    const c=r.me?.75*(r.skid||0)+min(1.15,.22+lb*.6+min(.5,abs(r.od||0)*.5)+.25*(r.edg??.4)):.35,out=dirOf(wdir),b0=sign(r.u);r.be=(r.be||0)+dt*(vh-2.6)*(3+20*c);while(r.be>1){r.be-=1;const q=r.me?.55+rnd()*.55:rnd()*.9-.2,z=.35+rnd(),w=c*(.5+rnd()*1.5);bead([r.X-rt[0]*q*b0*.6+out[0]*.18,.04+r.y*.5,r.Z-rt[2]*q*b0*.6+out[2]*.18],[r.vx*(.35+rnd()*.4)+out[0]*(.8+2.6*w*z),.7+1.5*w+rnd()*.9,r.vz*(.35+rnd()*.4)+out[2]*(.8+2.6*w*z)])}}
   while(r.em>1){r.em-=1;const q=r.me?.85+rnd()*.7:rnd()*.8-.15,b=sign(r.u);if(r.me&&rnd()<.45)continue;drop([r.X+rt[0]*q*b*-.6+up[0]*.16,.03+r.y*.5,r.Z+rt[2]*q*b*-.6+up[2]*.16],[r.vx*(.30+rnd()*.25)-up[0]*lb*(.6+rnd()*2.6)+up[0]*(.5+rnd()*1.7),.7+rnd()*1.5+edge*1.2+lb*rnd()*1.6,r.vz*(.30+rnd()*.25)-up[2]*lb*(.6+rnd()*2.6)+up[2]*(.5+rnd()*1.7)],.10+rnd()*(.22+.12*lb))}}
  if(r.me&&sheet){const v=max(vh,.1),f=[r.vx/v,r.vz/v],q=clamp((vh-2.8)/5),big=!r.air&&!dry_&&r.mode!=='wipe'&&r.mode!=='sit'&&vh>2.8,w=dirOf(wdir),sd=sign(-f[1]*w[0]+f[0]*w[2])||1,sw=(X,Z)=>ctx.m.sea?.height?.(X,Z)||0;
    r.gone=((r.gone||0)+vh*dt)%310;r.bend=(r.bend||0)+((atan2(sin(vel-(r.vel0??vel)),cos(vel-(r.vel0??vel)))/max(dt,1e-3)/v)-(r.bend||0))*min(1,dt*6);r.vel0=vel;
    r.skid=mix(r.skid||0,r.air?0:sst(.7,1.5,abs(r.od||0))*clamp(vh/7),1-Math.exp(-dt*6));   // a hard slide: the heel edge digs in and throws a tall fan
    sheet.forEach((m,i)=>{const s=i?1:-1,lee=s===sd,dig=clamp(abs(r.edge)*1.3+max(0,r.lb||0)*.4,0,1.2),outer=abs(r.bend)<.03?lee:s===-sign(r.bend),want=big?q*((lee?.07+.12*dig+.0045*vh:.08*(1-min(1,dig)))+(outer?SLIDE*r.skid:0)):0;m.k=(m.k||0)+(want-(m.k||0))*min(1,dt*(want?7:12));m.visible=m.k>.02;if(!m.visible)return;const u=m.material.uniforms,L=1.7+.16*vh,y=sw(r.X,r.Z);
      u.uAt.value.set(r.X-f[0]*.12-o3.X,y,r.Z-f[1]*.12-o3.Z);u.uF.value.set(f[0],f[1]);u.uO.value.set(-f[1]*s,f[0]*s);u.uK.value.set(m.k,-clamp(r.bend,-.25,.25),(sw(r.X-f[0]*L,r.Z-f[1]*L)-y)/L,L);u.uGone.value=r.gone})}
  // how far the board stands on its edge says what it leaves: flat, a wide soft wake; dug in, a thin hard line and more spray
  const dig=r.me?clamp((r.edg??.45)+.5*max(0,r.lb||0)+.3*(r.skid||0)):.5;
  if(r.me){r.carveT=(r.carveT||0)-dt;if(!r.air&&vh>5&&abs(r.od||0)>.85&&r.carveT<0){r.carveT=.22;burst([r.X-rt[0]*sign(r.u)*.5,0,r.Z-rt[2]*sign(r.u)*.5],5+(dig*9|0),.35+.3*dig,[r.vx*.6,0,r.vz*.6])}
   if(ctx.m.sea?.height){trail??=createTrail(ctx);const drags=r.lost&&r.mode==='sit'&&(r.swim||0)>.4&&!r.hopY&&r.speed>1.1,b=drags&&r.body?.pel;trail.update(dt,b?{X:r.X+b[0],Z:r.Z+b[2],on:true,strong:clamp((r.speed-.8)/3.4)*.85,dig:.05}:{X:r.X-rt[0]*sign(r.u)*.7,Z:r.Z-rt[2]*sign(r.u)*.7,on:!r.air&&!dry_&&vh>2.4&&r.mode!=='wipe'&&r.mode!=='sit'&&r.mode!=='walk'&&!r.lost,strong:clamp((vh-2.4)/6),dig},ctx.m.sea.height)}}
  if(r.me)soaked(r,dt,sea);
  if(!r.air&&!dry_&&vh>.8)ctx.m.sea?.wake?.({X:r.X-rt[0]*sign(r.u)*.5,Z:r.Z-rt[2]*sign(r.u)*.5,hdg:vel,spd:vh*.9,wid:r.me?1.05-.55*dig:.8,push:r.me?.3+.65*dig:.8,id:'kite'+r.i+'_'+r.n%2+(r.hops||0)%2});if(r.mode==='air'&&!r.was)r.hops=(r.hops||0)+1;r.was=r.mode==='air'};

 // ---------- the body: from the numbers above to nineteen bones
 // The player's stance, to be tuned. Hands and feet are always put in their places first; elbows and knees follow (bend: two-bone inverse kinematics)
 // the grabs: [by the front hand, how far towards the tail (m), towards the toes (m), how much that end of the board comes up]
const GRABS={indy:[0,.06,.2,.2],melon:[1,-.06,-.2,.2],mute:[1,-.06,.2,.2],stale:[0,.14,-.2,.3],tail:[0,.62,0,.80],nose:[1,-.62,0,-.42]};
const ROLL=1.2;   // how much a roll is slanted: 0 straight over, the tangent of the angle. 1 keeps board and body clear of the lines
const SEAT=.140;   // how far his hips stay over the deck in a grab (m)
const STANCE={
  hips:.085,          // hips pushed forward to the bar (m)
  upright:.26,        // how much his chest straightens up against the lean: 0 in one line with his legs, 1 nearly upright
  back:.065,dig:.085, // his weight over the back foot (m): always, and more with the edge dug in. The front leg gets straighter, the back knee bends
  glance:.05,         // he looks along the way he rides and a little up to the kite
  swap:.11,           // how fast his weight goes over when he turns round: a share per picture, about half a second in all
  carve:[.80,1.45],   // turning rate (radians a second) from which the front hand lets go, and at which the arm is stretched out
  reach:[.46,.16,.06],  // where that hand goes from the shoulder: out to the side, back, up (m)
  water:[.60,.35,.72]};// riding, the way the straight free arm points: out to the side, back, down
 const bend=(a,b,l1,l2,pole)=>{const d=sub(b,a),l=min(len(d),(l1+l2)*.9985),u=unit(d),p=unit(add(pole,u,-dot(pole,u))),x=(l*l+l1*l1-l2*l2)/(2*l),h=sqrt(max(0,l1*l1-x*x));return add(add(a,u,x),p,h)};
 const about=(v,a,t)=>{const c=cos(t),s=sin(t),d=dot(a,v)*(1-c),x=cross(a,v);return[v[0]*c+x[0]*s+a[0]*d,v[1]*c+x[1]*s+a[1]*d,v[2]*c+x[2]*s+a[2]*d]};
 let BO=null,BH=null;const bind=j=>{const o={};for(const s of'LR'){o['a'+s]=unit(sub(j['fa'+s],lerp3(j['ua'+s],j['ha'+s],.5)));o['ua'+s]=fd(sub(j['fa'+s],j['ua'+s]),o['a'+s]);o['fa'+s]=fd(sub(j['ha'+s],j['fa'+s]),o['a'+s]);o['th'+s]=fd(sub(j['sh'+s],j['th'+s]),[0,0,1]);o['sh'+s]=fd(sub(j['fo'+s],j['sh'+s]),[0,0,1]);const d=unit(sub(j['kn'+s],j['ha'+s])),ax=unit(j['ax'+s]);o['ha'+s]=fd(ax,d);o.l=[len(sub(j['fa'+s],j['ua'+s])),len(sub(j['ha'+s],j['fa'+s])),len(sub(j['sh'+s],j['th'+s])),len(sub(j['fo'+s],j['sh'+s]))]}return o};
 const pose=(r,U)=>{if(r.me?hero:r.adrift||r.lie_>0){const w=r.lie_=clamp((r.lie_||0)+((!r.me&&r.adrift||r.lost&&(r.mode==='sit'||r.mode==='wipe'))?2.2:-1.3)*(tick||0));if(w>0){const e=sst(0,1,w);if(e>.999)return swimming(r,U,null,1);const o=stands(r,U);return swimming(r,U,o,e)}r.fetch=0}return stands(r,U)};
 const stands=(r,U)=>{const own=r.me&&hero,j=own?hero.joints:J.joints,BD=own?BH??=bind(j):BO??=bind(j);const S=r.w.size,set=(k,R,from,to)=>{if(turned){R=R.map(rot);to=add(pivot,rot(sub(to,pivot)))}const p=mul(R,from);for(let i=0;i<3;i++)U[k*3+i].set(R[0][i]*S,R[1][i]*S,R[2][i]*S,(to[i]-p[i])*S)};   // all in metres of the figure, round the board's middle
  const turned=abs(r.rx)+abs(r.ry)>.002;let pivot=null,La=null;const rot=v=>about(about(v,La,r.rx),[0,1,0],r.ry),tor=v=>about(about(v,[0,1,0],-r.ry),La,-r.rx);
  const wk=own&&r.mode==='walk'&&!(r.prep>.45);const UP=[0,1,0],Kh=unit([r.D[0],0,r.D[2]]),th=r.th||0,cut=r.turnTo!=null,bx=axis(r)+PI*(cut?r.tb*-r.cs:th),Rt=dirOf(axis(r)),R_=dirOf(bx),L_=R_.map(v=>-v),Fb=dirOf(bx-PI/2),skim=own&&r.skim,tuck=own&&r.air?.20*sst(0,1,r.grab):0,hv0=(skim?skim.y:0)+tuck,on=(v)=>skim?skim.gx*v[0]+skim.gz*v[2]:0,ride=own&&!r.air?(r.go||0)*clamp(abs(r.u)/7):0,T=r.ph,bob=ride*(.020*sin(T*4.3)+.009*sin(T*7.7+1.3)),eg=r.edge*(1+.38*ride)*(cut?r.tb?-1:1:cos(PI*th))+ride*(.030*sin(T*4.3-.9)+.015*sin(T*6.1))+Math.atan(on(Fb));   // turned round, his toes are where his heels were
  const hv=hv0-bob*.30;   // the board rises a little as his knees give
  // the board: banked on its heel edge, its nose up
  const ce=cos(eg),se=sin(eg),N0=[UP[0]*ce-Fb[0]*se,ce,UP[2]*ce-Fb[2]*se],gs=(r.side>0?1:-1)*sst(0,1,r.grab)*(GRABS[r.gk]||GRABS.tail)[3],bp=r.pitch+ride*.025*sin(T*4.3-.9)-gs*.60+Math.atan(on(R_)),cp=cos(bp),sp=sin(bp);let lx=[L_[0]*cp,-sp,L_[2]*cp];lx=unit(add(lx,N0,0));const by=unit(add(N0,lx,-dot(N0,lx))),bz=cross(lx,by),WF=wk?dirOf(r.walkH||0):null,BR=wk?[cross(UP,WF),UP,WF]:[lx,by,bz],   // on foot: left, up, ahead
   pace=wk?clamp((r.speed||0)/2.6):0,dig=wk?r.dig=mix(r.dig||0,(r.brace_||0)*(r.loft>.05?.45:1),.12):0,aid=own&&r.aid||null,ab=aid?.bend||0,laid=aid?.laid?aid.down:0,armful=1-sst(.42,1,laid),leg=BD.l[2]+BD.l[3];
  r.tall=mix(r.tall||0,own&&(r.mode==='ride'||r.mode==='load'||r.mode==='turn')&&!r.th?1:0,.06);// the player's stance (own): how far things are done stands in STANCE, above
  const riding=own&&!r.air&&!r.swim&&(r.mode==='ride'||r.mode==='turn'||r.mode==='load'||r.mode==='carve'),q_=riding?1:0;r.go=mix(r.go??q_,q_,.07);r.dir=mix(r.dir??sign(r.u||r.side||1),sign(r.u||r.side||1),STANCE.swap);
  // in a hard carve the hand on the side he rides to lets go and is stretched out for balance
  const carve=riding&&!r.in.off&&(abs(th)<.3||r.mode==='carve')?sst(STANCE.carve[0],STANCE.carve[1],abs(r.od||0))*sst(3,6,abs(r.u)):0;r.arm=mix(r.arm||0,carve,carve>(r.arm||0)?.12:.06);const front=r.side>0?'R':'L';if(r.arm<.05)r.armS=front;   // the same hand until it is back on the bar, though his front may have changed meanwhile
  const arm=r.arm>.02&&own&&!r.in.off?r.arm:0,free=max(r.free,arm);
  const lean=ride*(.12*clamp(r.edge*1.6)+.018*sin(T*2.3))+r.lean+r.roll*.3-max(0,r.lean-.55)*.55*r.tall-(own&&r.air?.78*sst(0,1,r.grab):0),back=unit(add(Kh,dirOf(wdir),.6)),A=wk?unit(add(UP,WF,.03+.10*pace+.95*ab-.50*dig*(1-ab))):unit([-back[0]*sin(lean)+Rt[0]*sign(r.u)*.05,cos(lean),-back[2]*sin(lean)+Rt[2]*sign(r.u)*.05]),hp=clamp(r.hp+r.squat*.55-ride*(.010+.025*clamp(r.edge))+bob,.40,.80);
  const f0=wk?r.walkH||0:wdir+r.face+r.roll+PI*.60*th,trail=-(own?r.dir:sign(r.u||r.side||1))*(own?mix(.05,STANCE.back+STANCE.dig*(r.edg??.4),r.go):.055);   // his weight: over the back foot when the edge is dug in, nearer the front one on a flat board
  const pel=add(add(add(mul(BR,[0,.11,-.02]),A,hp),Rt,trail+ride*.012*sin(T*1.7)),UP,hv*.25),sitb=.16*(1-sst(.5,.78,hp))+(own&&!r.air?.05*clamp(r.edg??0):0)-(own?STANCE.hips*r.go:0);for(let i=0;i<3;i++)pel[i]-=dirOf(f0)[i]*sitb;
  if(wk){const h=j['fo'+'L'][1]+leg*(.978-.025*pace)+(j.pelvis[1]-j.thL[1])-.022*pace*(1-cos(2*(r.gait||0)));for(let i=0;i<3;i++)pel[i]=UP[i]*(h-.30*ab-.17*dig)+BR[0][i]*(.018*sin(r.gait||0)*pace+.05*ab)-WF[i]*(.20*ab+.27*dig)}
  const up1=unit(add(add(A,UP,own?.34:.22),L_,gs*.40)),up2=unit(add(add(add(A,UP,own?mix(1.0,STANCE.upright,r.go):.42),dirOf(f0),own?mix(.10+sitb*1.2,.02,r.go):.10+sitb*1.2),L_,gs*1.35)),up3=unit(add(add(add(A,UP,own?1.7:.8),dirOf(f0),.12),L_,gs*.8));
  // the player turns his chest to where the bar is, or his arms would be too short for it
  const kh=atan2(r.D[0],-r.D[2]),tw=own&&!turned?r.twist=mix(r.twist||0,clamp(atan2(sin(kh-f0),cos(kh-f0)),-1.35,1.35)*sst(.2,.75,hypot(r.D[0],r.D[2]))*.5,.12):0,sway=ride*.035*sin(T*1.9+.6);
  // he bends down to the board with the arm that grabs: over his toes, or back over his heels
  if(own&&r.grab>.01&&!(r.bo>.01)){const q=GRABS[r.gk]||GRABS.tail,k=sst(0,1,r.grab),s=(q[0]?r.side>0:r.side<=0)?-1:1;for(const[u,m]of[[up1,.6],[up2,1]]){const v=unit(add(add(u,BR[2],(q[2]<0?-.24:q[2]>0?.46:0)*m*k),L_,q[2]?s*.22*m*k:0));for(let i=0;i<3;i++)u[i]=v[i]}}
  const P=fy(up1,dirOf(f0)),Sp=fy(unit(lerp3(up1,up2,.6)),dirOf(f0+(tw?tw*.45:r.look*.10)+sway*.5)),C=fy(up2,dirOf(f0+(tw||r.look*.24)+sway)),Ne=fy(up3,dirOf(f0+r.look*.5)),peer=riding?r.peer=mix(r.peer||0,sst(.35,.85,abs(r.in.x||0)),.08):0,ahead=clamp(r.look*.80,-.95,.95),   // steering hard, he looks up to the kite
   He=fy(unit(add(up3,UP,.6)),dirOf(f0+ahead+peer*.7*clamp(atan2(sin(kh-f0-ahead),cos(kh-f0-ahead)),-1.2,1.2),r.air?-.25:own?STANCE.glance+.34*peer:-.04));
  const go=(R,a,b,o)=>add(o,mul(R,sub(j[b],j[a]))),ankle=g=>{if(wk){const p=(r.gait||0)+(g>0?0:PI),s=sin(p)*.36*pace,l=max(0,cos(p))*pace,t=.45*l*(sin(p)<0?1:-.5),c=cos(t),q=sin(t);return[[BR[0],[0,1,2].map(i=>UP[i]*c+WF[i]*q),[0,1,2].map(i=>WF[i]*c-UP[i]*q)],[0,1,2].map(i=>BR[0][i]*g*.10+WF[i]*(s+dig*(r.loft>.05?.05:g>0?.20:-.06))+UP[i]*(j['fo'+(g>0?'L':'R')][1]+.13*l))]}const ya=g*.21,cy=cos(ya),sy=sin(ya),FR=[[0,1,2].map(i=>BR[0][i]*cy-BR[2][i]*sy),BR[1],[0,1,2].map(i=>BR[0][i]*sy+BR[2][i]*cy)];return[FR,add(add(mul(BR,[g*.25,.036,0]),UP,hv),mul(FR,[0,j['fo'+(g>0?'L':'R')][1],-.055]))]};
  // his feet are in the straps: he can hang back only as far as his legs are long
  if(own&&!wk)for(let n=0;n<6;n++)for(const g of[1,-1]){const d=sub(ankle(g)[1],go(P,'pelvis','th'+(g>0?'L':'R'),pel)),l=len(d),q=(BD.l[2]+BD.l[3])*.988;if(l>q)for(let i=0;i<3;i++)pel[i]+=d[i]/l*(l-q)}
  r.foot=mix(r.foot||0,own&&r.air&&r.footT>0?1:0,.14);
  La=dirOf(f0-PI/2);
  // a roll goes round at a slant, not straight head over heels: his body leans away from the lines and the board swings past beside them. Back roll: the board goes ahead of him, front roll: behind him
  if(turned){if(abs(r.rx)<.3||!r.slant)r.slant=-sign(r.rx||1)*-sign(dot(La,Rt)*(r.u||r.side||1));La=unit(add(La,r.D,r.slant*ROLL))}pivot=go(P,'pelvis','hook',pel);set(0,P,j.pelvis,pel);const sp0=go(P,'pelvis','spine',pel);set(1,Sp,j.spine,sp0);const c0=go(Sp,'spine','chest',sp0);set(2,C,j.chest,c0);const n0=go(C,'chest','neck',c0);set(3,Ne,j.neck,n0);const h0=go(Ne,'neck','head',n0);set(4,He,j.head,h0);
  // the bar, on the line from the hook to the kite
  const hook=pivot,D=turned?unit(tor(r.D)):r.D,low=turned?1-sst(-.5,.55,dot(D,A)):0,Db=own&&turned?unit(add(D,dirOf(f0),1.9*low)):own&&!r.air?unit(add(D,dirOf(f0),.75*sst(.55,.98,D[1]))):D,xb=unit(add(C[0],D,-dot(C[0],D))),yb=cross(D,xb),tilt=r.steer*(own?.95:.55),cs=cos(tilt),ss=-sin(tilt),x2=[0,1,2].map(i=>xb[i]*cs-D[i]*ss*1),y2=unit(add(D,x2,-dot(D,x2))),slide=r.me?r.slide=mix(r.slide??.5,clamp(r.in.pow),.3):0,BB=[x2,y2,cross(x2,y2)],hd=unit(add(D,UP,-.55)),rear=r.side>0?'L':'R',loose=r.me&&(r.swim>.4||abs(th)>.5)?front:arm?r.armS:rear,
   // the player's hands do what his thumbs do. h: off the bar, m: alone in the bar's middle, a: at the trim or the release, b: stretched out in a carve
   I=r.in,O=wk&&!r.lost&&laid<.6?'L':aid?null:own&&!(r.swim>.4||r.mode==='wipe'||r.grab>.3)?I.off:null,busy=own&&(aid?aid.loop>.3:I.at)?O||'R':null,H=own?r.hands??={L:{h:0,m:0,a:0,b:0},R:{h:0,m:0,a:0,b:0}}:null,
   moved=H&&((aid?'loop':I.at)&&(r.atK=aid?'loop':I.at),[...'LR'].forEach(s=>{const w=H[s],to=(k,v,q)=>{w[k]=mix(w[k],v,q);if(abs(w[k]-v)<.004)w[k]=v},b=arm&&!O&&s===loose?1:0;if(w.h<.05)w.b=b;else to('b',b,.12);to('h',r.grab>.3||busy===s?0:O?O===s?1:0:s===loose?free:0,.15);to('m',O&&I.mid&&O!==s||aid?.thumb>.02&&s==='L'?1:0,.12);to('a',busy===s?1:0,.18)})),
   // where a hand is when it holds the bar, seen from the bar's middle; and no further out than both arms reach
   HA=s=>rel(fd(x2.map(v=>s==='L'?v:-v),hd),BD['ha'+s]),wide=s=>.165-(H?.105*H[s].m:0),off=s=>add(mul(HA(s),sub(j['ha'+s],j['grip'+s])),x2,(s==='L'?1:-1)*wide(s)),
   reach=(o,t,D_=D)=>{for(const s of'LR'){if((H?H[s].h>.5||H[s].a>.5:s===loose&&free>.5)||s===((GRABS[r.gk]||GRABS.tail)[0]?front:rear)&&r.grab>.5)continue;const p=sub(add(o,off(s)),go(C,'chest','ua'+s,c0)),h=dot(p,D_),q=(BD.l[0]+BD.l[1])*(own?.955:.985),e=h*h-dot(p,p)+q*q;t=min(t,e>0?-h+sqrt(e):-h)}return t},
   bar0=add(hook,dirOf(f0),.02*low),barS=add(bar0,xb,own&&!turned?-.17*(r.aside=mix(r.aside||0,r.in.aside||0,.35)):0),far=own?reach(barS,9,turned?Db:D):0,out=mix(.46-.11*sst(.80,.97,D[1])+.05*sin(r.ph*2.2)-.05*r.squat+ride*.012*sin(T*3.1),.30,low),bar=add(barS,Db,own?min(mix(clamp(far,.32,.58),.285,r.slide),max(.07,far))*(1-low)+low*min(out,max(.10,far)):out);set(17,BB,[0,0,0],bar);const Bo=r.bo>.01&&!own?mul(BR,[(r.side>0?1:-1)*.34*r.bo,.42*r.bo,-.34*r.bo]):[0,0,0];Bo[1]+=hv;
  // a grab: what his arm cannot reach comes up to him, board and feet together, as he draws his knees to his chest
  const pull=[0,0,0];if(own&&r.grab>.01){const g_=GRABS[r.gk]||GRABS.tail,v=go(C,'chest','ua'+(g_[0]?front:rear),c0),t_=add(mul(BR,[(r.side>0?1:-1)*g_[1],.04,g_[2]]),Bo);for(let i=0;i<3;i++)v[i]-=t_[i];const d=Math.hypot(v[0],v[1],v[2]),over=max(0,d-(BD.l[0]+BD.l[1])*.97)*sst(0,1,r.grab)*(1-r.bo);for(let i=0;i<3;i++){pull[i]=v[i]/(d||1)*over;Bo[i]+=pull[i]}
   const near=SEAT*sst(0,1,r.grab)*(1-r.bo)-dot(sub(pel,Bo),BR[1]);if(near>0&&!(r.bo>.01))for(let i=0;i<3;i++){Bo[i]-=BR[1][i]*near;pull[i]-=BR[1][i]*near}}
  // board off: held by its handle at arm's length beside him, the deck towards him. away: in a roll that takes the lines to that side he holds it before him
  let BF=BR,held=null;if(own&&r.bo>.01){const g=rear==='L'?1:-1,k=sst(0,1,r.bo),v=go(C,'chest','ua'+rear,c0),t=dirOf(f0),away=turned&&r.slant*-sign(dot(La,C[0]))*g<0?sst(.05,.6,abs(r.rx-Math.round(r.rx/TAU)*TAU)):0,n=unit(lerp3(add(add(C[0].map(x=>-x*g),UP,.45),t,-.25),add(t.map(x=>-x),UP,.3),away)),l0=lerp3(add(t.map(x=>x*.75),UP,.45),add(UP,C[0],g*-.25),away),l=unit(add(l0,n,-dot(l0,n))),F=[l,n,cross(l,n)],o=lerp3(add(add(add(v,C[0],g*.34),UP,-.36),t,.20),add(add(v,UP,-.30),t,.32),away);BF=between(BR,F,k);const B1=lerp3(Bo,o,k);for(let i=0;i<3;i++)Bo[i]=B1[i];held=add(Bo,BF[1],.055)}
  let held_=null;
  // on foot the board is under his left arm, its deck to the outside
  const BC=wk?(()=>{const n=unit(add(WF,UP,.10+.03*sin(r.gait||0)*pace)),o=BR[0];return[n,o,cross(n,o)]})():null,BP=wk?add(add(add(pel,BR[0],.285),UP,.13),WF,.05+.02*sin(r.gait||0)*pace):null;if(laid>0){const l=aid.laid,f=dirOf(l.h),BG=[f,UP,cross(f,UP)],at=[l.X-r.X,l.y-r.y,l.Z-r.Z],e=sst(0,1,laid);set(18,between(BC,BG,e),[0,0,0],add(lerp3(BP,at,e),UP,.10*sin(PI*e)));held_=add(lerp3(BP,at,e),BR[0],-.16*e)}else if(wk)set(18,BC,[0,0,0],BP);else set(18,BF,[0,0,0],Bo);
  const tf=dirOf(f0);
  for(const s of'LR'){const g=s==='L'?1:-1,q=5+(s==='L'?0:3),fr=H?H[s].h:s===loose?free:0,sh=go(C,'chest','ua'+s,c0);
   const ax=x2.map(v=>v*g),HR=rel(fd(ax,hd),BD['ha'+s]);let wr=add(add(bar,x2,g*wide(s)),mul(HR,sub(j['ha'+s],j['grip'+s])));let H2=HR;
   // clearing twisted lines (twist.js): one hand pushes its end of the bar round and lets it run, the other opens and draws back out of its way, until the bar comes round into both
   if(own&&r.loose>.001){const push=s===rear?1-sst(.20,.40,r.spinAt):0,a=clamp(r.barTurn,-1.2,1.2)*push,x3=x2.map((v,i)=>v*cos(a)-BB[2][i]*sin(a)),back=r.loose*(1-push);wr=add(add(add(add(bar,x3,g*wide(s)),mul(HR,sub(j['ha'+s],j['grip'+s]))),y2,-.10*back),x2,g*.035*back)}
   if(fr>.01){const swim=r.me?sst(.4,.9,r.swim||0):0,o=lerp3(add(add(add(sh,C[0],g*.36),UP,-.20+.05*sin(r.ph*2.7)),dirOf(wdir+PI),.16),add(add(sh,dirOf(wdir+r.side*2.3),.52),UP,-.06),swim),k=sst(0,1,fr);const out=H?H[s].b:arm&&s===r.armS?1:0;if(out){const b=add(add(add(sh,C[0],g*STANCE.reach[0]),tf,-STANCE.reach[1]),UP,STANCE.reach[2]+.03*sin(r.ph*2.7));for(let i=0;i<3;i++)o[i]+=(b[i]-o[i])*out}
    // riding with one hand, the free arm is straight and reaches for the water: down, out on its own side and a little back, never across the body
    if(own&&r.go>.01){const n=unit(add(add(C[0].map(v=>v*g*STANCE.water[0]),tf,-STANCE.water[1]),UP,-STANCE.water[2])),w=add(sh,n,(BD.l[0]+BD.l[1])*.995),q=r.go*(1-swim);for(let i=0;i<3;i++)o[i]+=(w[i]-o[i])*q}
    wr=lerp3(wr,o,k);const d2=unit(add(sub(wr,sh),UP,.25)),a2=unit(add(tf.map(v=>-v),UP,-.35));const t=fd(unit(lerp3(ax,a2,k)),unit(lerp3(hd,d2,k)));H2=rel(t,BD['ha'+s])}
   if(wk&&!r.lost&&s==='L'&&armful>.001){const w0=add(add(add(BP,BC[2],-.15),BR[0],.05),WF,-.02),h0=rel(fd(WF.map(v=>-v),add(UP.map(v=>-v),BR[0],.3)),BD.haL),w1=held_?lerp3(w0,add(held_,UP,.05),sst(0,.3,laid)):w0;if(armful>=1){wr=w1;H2=h0}else{wr=lerp3(wr,w1,armful);H2=between(H2,h0,armful)}}   // his hand holds it from below
   if(H&&H[s].a>.01)wr=lerp3(wr,add(add(bar0,D,r.atK==='loop'?.14:.62),mul(HR,sub(j['ha'+s],j['grip'+s]))),sst(0,1,H[s].a));   // up to the trim, or down to the release
   // thumb up: the arm raised out to the side, the fist before him
   if(s==='R'&&aid?.thumb>.001){const k=sst(0,1,aid.thumb),o=add(add(add(sh,C[0],-.13),UP,.10+.015*sin(r.ph*5)),tf,.40),p=lerp3(wr,o,k);p[1]+=.10*sin(PI*k);wr=p;H2=between(H2,rel(fd([0,-1,0],unit(add(tf,C[0],.35))),BD.haR),k)}
   const gr=GRABS[r.gk]||GRABS.tail,gh=gr[0]?front:rear;
   if(s===gh&&r.grab>.01){const k=sst(0,1,r.grab),o=held||add(mul(BR,[(r.side>0?1:-1)*gr[1],.04,gr[2]]),Bo);wr=lerp3(wr,o,k)}   // down to the back edge, by the foot
   const pole=add(add(UP.map(v=>v*-.9),C[0],g*(own?.36:.62)),tf,-.25),el=bend(sh,wr,BD.l[0],BD.l[1],pole),lw=add(el,unit(sub(wr,el)),BD.l[1]);
   const pk=unit(sub(el,lerp3(sh,lw,.5)));set(q,rel(fd(sub(el,sh),pk),BD['ua'+s]),j['ua'+s],sh);set(q+1,rel(fd(sub(lw,el),pk),BD['fa'+s]),j['fa'+s],el);set(q+2,H2,j['ha'+s],lw);
   // legs: heels down, knees over the toes
   const b=11+(s==='L'?0:3),hip=go(P,'pelvis','th'+s,pel),[FR,an_]=ankle(g),an0=add(an_,pull),an=g===(r.side>0?-1:1)&&r.foot>.01?add(add(add(an0,BR[2],.55*r.foot),BR[0],g*.42*r.foot),UP,.24*r.foot):an0,kp=add(add(BR[2],BR[0],g*(own&&!r.air?.14:.42)),UP,.45+5*Math.hypot(pull[0],pull[1],pull[2])),kn=bend(hip,an,BD.l[2],BD.l[3],kp),pk2=unit(sub(kn,lerp3(hip,an,.5)));
   set(b,rel(fd(sub(kn,hip),kp),BD['th'+s]),j['th'+s],hip);set(b+1,rel(fd(sub(an,kn),kp),BD['sh'+s]),j['sh'+s],kn);set(b+2,FR,j['fo'+s],an)}
  // a board that is lost lies where it lies
  if(r.lost){const b=r.lost,h=ctx.m.sea?.height?.(b.X,b.Z)||0,c=cos(b.a),s=sin(b.a),f=b.flip+.05*sin(r.ph*1.7),cf=cos(f),sf=sin(f),R=[[c,0,s],[s*sf,cf,-c*sf],[-s*cf,sf,c*cf]],t=[b.X-r.X,h+b.y+.02+.02*sin(r.ph*2.1)-r.y,b.Z-r.Z];for(let i=0;i<3;i++)U[54+i].set(R[0][i],R[1][i],R[2][i],t[i])}
  const MD=own?unit(sub(bar,bar0)):D,mx=unit(add(xb,MD,-dot(xb,MD))),MF=[mx,MD,cross(mx,MD)];if(!turned)return{bar:bar.map(v=>v*S),BB,hook:bar0.map(v=>v*S),MF};return{bar:add(pivot,rot(sub(bar,pivot))).map(v=>v*S),BB:BB.map(rot),hook:add(pivot,rot(sub(bar0,pivot))).map(v=>v*S),MF:MF.map(rot)}};
 // in the water without the board, and on the way to and from there: swim.js. old: what the standing pose gave, e: how far he is out of it
 // ---------- somebody who stands on the beach and helps (landlaunch.js). h: {X,y,Z: his feet, h: where he faces, gait, speed, hands: [lower, upper] places he holds or null, grip: how far he has hold of them, bend, look: what he looks at}
 const MATES=[7,4,5,6,8,3,2,1,0].filter(i=>i!==ME&&i<WHO.length);
 const mate=(h,K,dt)=>{const j=J.joints,BD=BO??=bind(j),U=K.uB,S=1,UP=[0,1,0],F=dirOf(h.h),L=cross(UP,F),pace=clamp((h.speed||0)/2.6),run=clamp(((h.speed||0)-2.4)/1.8),T=ctx.time,g_=h.gait||0,set=(k,R,from,to)=>{const p=mul(R,from);for(let i=0;i<3;i++)U[k*3+i].set(R[0][i],R[1][i],R[2][i],to[i]-p[i])},go=(R,a,b,o)=>add(o,mul(R,sub(j[b],j[a])));
  const b=h.b_=mix(h.b_??0,h.bend||0,min(1,dt*9)),grip=sst(0,1,h.grip||0),A=unit(add(UP,F,.03+.07*pace+.10*run+.85*b+.06*grip)),breath=.004*sin(T*1.6),leg=BD.l[2]+BD.l[3],ph=leg*(.980-.02*pace-.012*run)+j.foL[1]+(j.pelvis[1]-j.thL[1])-.02*pace*(1-cos(2*g_)),pel=add(add([0,ph-.42*b-.02*grip,0],F,-.24*b-.03*grip),L,.02*sin(g_)*pace);
  // his head follows what he looks at, as far as a neck turns
  const E=h.look?[h.look[0]-h.X,h.look[1]-h.y-1.6,h.look[2]-h.Z]:F,turn=clamp(atan2(sin(atan2(E[0],-E[2])-h.h),cos(atan2(E[0],-E[2])-h.h)),-1.35,1.35),nod=clamp(atan2(E[1],hypot(E[0],E[2])),-.5,.75);h.tu=mix(h.tu??turn,turn,min(1,dt*5));h.no=mix(h.no??nod,nod,min(1,dt*5));
  const sw=.10*sin(g_)*pace,P=fy(unit(add(UP,F,.25*(A[0]*F[0]+A[2]*F[2]))),dirOf(h.h-sw*.5)),Sp=fy(unit(add(UP,F,.7*(A[0]*F[0]+A[2]*F[2])/A[1])),dirOf(h.h+h.tu*.06)),C=fy(unit(add(UP,F,(A[0]*F[0]+A[2]*F[2])/A[1]+breath)),dirOf(h.h+h.tu*.16*(1-grip*.5)+sw)),Ne=fy(unit(add(UP,F,.5*(A[0]*F[0]+A[2]*F[2])/A[1])),dirOf(h.h+h.tu*.5)),He=fy(UP,dirOf(h.h+h.tu)),c_=cos(h.no),s_=sin(h.no),HE=[He[0],[0,1,2].map(i=>He[1][i]*c_-He[2][i]*s_),[0,1,2].map(i=>He[2][i]*c_+He[1][i]*s_)];
  set(0,P,j.pelvis,pel);const sp=go(P,'pelvis','spine',pel);set(1,Sp,j.spine,sp);const c0=go(Sp,'spine','chest',sp);set(2,C,j.chest,c0);const n0=go(C,'chest','neck',c0);set(3,Ne,j.neck,n0);set(4,HE,j.head,go(Ne,'neck','head',n0));
  for(const s of'LR'){const g=s==='L'?1:-1,q=5+(s==='L'?0:3),sh=go(C,'chest','ua'+s,c0),sg=sin(g_+(g>0?PI:0))*pace;
   // the arms: hanging and swinging as he walks, bent when he runs; or both hands on the front tube, one over the other
   let wr=add(add(add(sh,C[0],g*(.10+.05*b)),UP,-(BD.l[0]+BD.l[1])*(.93-.30*run)),F,.10+.24*sg*(1+.5*run)+.24*run+.05*sin(T*1.1+g)*.3),H2=rel(fd(unit(add(F,C[0],-g*.35)).map(v=>-v),unit(add(UP.map(v=>-v),F,.45+1.2*run))),BD['ha'+s]);
   const hold=(h.hands||[])[g===(h.up??=1)?1:0]||h.was?.[g===h.up?1:0];if(hold&&grip>.001){const o=[hold[0]-h.X,hold[1]-h.y,hold[2]-h.Z],to=unit(sub(o,sh)),R=rel(fd([0,-1,0],unit(add(to,UP,.15))),BD['ha'+s]);wr=lerp3(wr,sub(o,mul(R,sub(j['grip'+s],j['ha'+s]))),grip);H2=between(H2,R,grip)}
   const pole=add(add(UP,C[0],-g*.55).map(v=>-v),F,-.45),el=bend(sh,wr,BD.l[0],BD.l[1],pole),lw=add(el,unit(sub(wr,el)),BD.l[1]),pk=unit(sub(el,lerp3(sh,lw,.5)));set(q,rel(fd(sub(el,sh),pk),BD['ua'+s]),j['ua'+s],sh);set(q+1,rel(fd(sub(lw,el),pk),BD['fa'+s]),j['fa'+s],el);set(q+2,H2,j['ha'+s],lw);
   const a=g_+(g>0?0:PI),sn=sin(a)*(.36+.16*run)*pace,l=max(0,cos(a))*pace,t=.45*l*(sin(a)<0?1+run*.8:-.5),c=cos(t),z=sin(t),FR=[L,[0,1,2].map(i=>UP[i]*c+F[i]*z),[0,1,2].map(i=>F[i]*c-UP[i]*z)],an=add(add(add(L.map(v=>v*g*(.10+.05*grip+.04*b)),F,sn+(grip+b>0?g*.13*max(grip,b):0)),UP,j['fo'+s][1]+(.13+.14*run)*l),F,0),hip=go(P,'pelvis','th'+s,pel),kp=add(add(F,L,g*.16),UP,.3),kn=bend(hip,an,BD.l[2],BD.l[3],kp),pk2=unit(sub(kn,lerp3(hip,an,.5))),n=11+(s==='L'?0:3);
   set(n,rel(fd(sub(kn,hip),kp),BD['th'+s]),j['th'+s],hip);set(n+1,rel(fd(sub(an,kn),kp),BD['sh'+s]),j['sh'+s],kn);set(n+2,FR,j['fo'+s],an)}
  if(h.hands?.[0])h.was=h.hands;
  for(let k=51;k<57;k++)U[k].set(0,0,0,k%3===1?-60:0);K.m.matrix.makeTranslation(h.X-o3.X,h.y,h.Z-o3.Z);K.m.matrixWorldNeedsUpdate=true;K.sea=h.y;if(K.m.material.uniforms.uSea)K.m.material.uniforms.uSea.value=h.y};
 const frameAt=(U,k)=>[[U[k*3].x,U[k*3+1].x,U[k*3+2].x],[U[k*3].y,U[k*3+1].y,U[k*3+2].y],[U[k*3].z,U[k*3+1].z,U[k*3+2].z]],placeAt=(U,k)=>[U[k*3].w,U[k*3+1].w,U[k*3+2].w];
 const swimming=(r,U,old,e)=>{const S=r.me?1:r.w.size,j=r.me?hero.joints:J.joints,BD=r.me?BH??=bind(j):BO??=bind(j),sea=ctx.m.sea?.height?.(r.X,r.Z)||0,v=r.speed||0,g=r.goes??=dirOf(wdir),b=r.lost;if(v>.35){const t=unit([r.dx||0,0,r.dz||0]),q=min(1,(tick||0)*4);r.goes=unit(lerp3(g,t,q));if(!Number.isFinite(r.goes[0]))r.goes=t}
  const P=float(j,BD,{D:r.D,go:r.goes,wind:dirOf(wdir),v,lie:r.swim||0,fin:r.fin||0,side:sign(r.ka)||r.side||1,hoist:r.hoist||0,hop:r.hopY||0,skip:r.skipF||0,prop:r.prop??1,bed:r.bed??9,dip:r.dip||0,slide:r.slide=mix(r.slide??.5,clamp(r.in?.pow??.6),.3),steer:r.steer,T:r.ph,rx:r.rx,ry:r.ry,limp:r.limp=mix(r.limp||0,r.mode==='wipe'?1:0,.12),board:b?[b.X-r.X,b.y,b.Z-r.Z]:null,reach:b?sst(3.4,1.5,hypot(b.X-r.X,b.Z-r.Z)):0,look:0});
  const up=sea-r.y,at=p=>[p[0],p[1]+up,p[2]],bones=[...P.bones];bones.find(o=>o[0]===17)[3]=P.bar;
  for(const[k,R0,from,to]of bones){let R=R0,p=add(at(to),mul(R,from),-S);if(old){const F=frameAt(U,k);R=between(F,R0,e);p=add(lerp3(add(placeAt(U,k),mul(F,from)),at(to),e),mul(R,from),-S)}for(let i=0;i<3;i++)U[k*3+i].set(R[0][i]*S,R[1][i]*S,R[2][i]*S,p[i])}
  if(!r.me){for(let i=0;i<3;i++)U[54+i].set(0,0,0,i===1?-60:0)}   // somebody else's board floats elsewhere; it is not drawn
  // the board: where it floats, and when he has it again it comes to his feet
  const lay=(R,t)=>{for(let i=0;i<3;i++)U[54+i].set(R[0][i],R[1][i],R[2][i],t[i])};
  if(b){const h=ctx.m.sea?.height?.(b.X,b.Z)||0,c=cos(b.a),s=sin(b.a),f=b.flip+.05*sin(r.ph*1.7),cf=cos(f),sf=sin(f);r.had={R:[[c,0,s],[s*sf,cf,-c*sf],[-s*cf,sf,c*cf]],X:b.X,Y:h+b.y+.02+.02*sin(r.ph*2.1),Z:b.Z};lay(r.had.R,[b.X-r.X,r.had.Y-r.y,b.Z-r.Z])}
  else if(old&&r.had){const F=frameAt(U,18),w=e;lay(between(F,r.had.R,w),lerp3(placeAt(U,18),[r.had.X-r.X,r.had.Y-r.y,r.had.Z-r.Z],w))}
  const o={bar:at(P.bar),BB:P.BB,hook:at(P.hook),MF:P.MF};r.palms={L:P.open.L*e,R:P.open.R*e};r.body={pel:P.pel,chest:P.chest,feet:P.feet,hands:P.hands,axis:P.axis,sea};if(!old)return o;
  return{bar:lerp3(old.bar,o.bar,e),BB:between(old.BB,o.BB,e),hook:lerp3(old.hook,o.hook,e),MF:between(old.MF,o.MF,e)}};
 // the bar turned round the lines it runs on, by a (rad)
 const turnBar=(F,a)=>{if(!a)return F;const c=cos(a),s=sin(a);return[F[0].map((v,i)=>v*c-F[2][i]*s),F[1],F[2].map((v,i)=>v*c+F[0][i]*s)]};
 const stand=(m,F,o)=>{m.matrix.set(F[0][0],F[1][0],F[2][0],o[0],F[0][1],F[1][1],F[2][1],o[1],F[0][2],F[1][2],F[2][2],o[2],0,0,0,1);m.matrixWorldNeedsUpdate=true};
 const seg=(a,b,c,tint=0)=>{const L=lines,i=L.n;if((i+1)*4>L.A.array.length||!Number.isFinite(a[0]+a[1]+a[2]+b[0]+b[1]+b[2]))return;L.n++;L.A.array.set([a[0],a[1],a[2],c],i*4);L.B.array.set([b[0],b[1],b[2],tint],i*4)};
 const draw=(r,K)=>{const x=r.X-o3.X,z=r.Z-o3.Z,{bar,BB,hook,MF}=pose(r,K.uB),m=K.m.matrix,mine=r.me&&hero,at=v=>[x+v[0],r.y+v[1],z+v[2]],w=dirOf(wdir),sea=ctx.m.sea?.height?.(r.X,r.Z)||0;m.makeTranslation(x,r.y,z);K.sea=sea;K.m.matrixWorldNeedsUpdate=true;
  const see=hypot(r.X-V.X,r.Z-V.Z,V.Y)<2200,o=at(bar);K.m.visible=see&&!mine;
  if(r.me){const e=k=>K.uB[k].y*1.70+K.uB[k].z*.10+K.uB[k].w;r.eye=[r.X+e(12),r.y+e(13),r.Z+e(14)]}
  if(mine){hero.mesh.matrix.copy(m);hero.mesh.matrixWorldNeedsUpdate=true;hero.look({ground:sea,inside:!!api.inside,wind:[w[0]*wspd-(r.vx||0),r.air?-(r.vy||0):0,w[2]*wspd-(r.vz||0)],time:ctx.time,thumb:sst(.25,.8,r.aid?.thumb||0),open:r.lie_>0?r.palms:r.loose>.01?{L:r.loose,R:r.loose}:null});const[a,b,c]=[K.uB[54],K.uB[55],K.uB[56]];place(plank.mesh,[[a.x,b.x,c.x],[a.y,b.y,c.y],[a.z,b.z,c.z]],at([a.w,b.w,c.w]));plank.ground=sea;r.deck=plank.mesh.matrix.elements}
  // the kite sits square to its lines, with its front edge a little towards the rider
  const kp=add(o,r.D,r.me&&r.line||LINE),f=unit(add(r.kf,r.D,-.10)),y=unit(add(r.D,f,-dot(r.D,f))),X=cross(y,f);
  // The back lines go from the bar's ends to the wing's tips, each always to its own: when the kite is looped they wind round each other and come free again. Only after a kite has lain on the water may they change over, and that slowly
  const c=dot(X,BB[0])/(len(X)||1);if(r.me&&r.kd&&r.lineTo){r.lx=r.lineTo;r.lt=0}else if(!r.lx){r.lx=c>0?1:-1;r.lt=0}else if(c*r.lx<-.45){if((r.lt=(r.lt||0)+1)>200){r.lx*=-1;r.lt=0}}else r.lt=0;r.ls=mix(r.ls??r.lx,r.lx,.10);
  const sl=r.sl=mix(r.sl??0,r.me?(r.kd||r.released?1:mine?0:clamp(1-(r.E??1)*1.4)):.1,.06);
  // the player's: createKiteRig in player/kite.js does the rest
  if(mine){K.k.visible=false;wing.visible=true;const H=r.loopAt=at(hook),sun=ctx.day.uSun.value,down=!!(r.kd||r.released&&r.mode!=='air'||r.mode==='wipe'&&r.drop),x_=r.in?.x||0;
   Object.assign(wire.now,{D:r.D,nose:r.kf,wind:w,hook:H,bar:o,line:(r.line||LINE)+1,area:r.size,steer:r.steer,cross:r.ls,swap:r.ls<0?-1:1,pull:r.kd||r.released?0:r.E??1,slack:r.slack||0,sheet:clamp(r.in?.pow??.6),down,free:!!r.released,side:r.kds||r.side,low:r.mode==='walk'?max(1.2,r.gy+1.2):1.2,hold:(q=>q&&q.hold>0?{k:q.hold,F:q.pose.F,p:[q.pose.p[0]-o3.X,q.pose.p[1],q.pose.p[2]-o3.Z],limp:q.limp,luff:q.luff}:null)(r.aid||r.snag),pulled:abs(x_)>.22?sign(x_):r.easy&&r.kdp>.02?(r.tip?(r.wait>.7?-r.kds:0):r.kds):0,tip:!!r.tip,part:r.kd?r.kdp||0:0,
    coil:r.coil||0,hand:{F:turnBar(BB,r.barTurn||0),p:o},grip:{F:MF,p:H},blow:w,force:wspd,water:(X,Z)=>r.mode==='walk'?ctx.ground(X+o3.X,Z+o3.Z):ctx.m.sea?.height?.(X+o3.X,Z+o3.Z)||0,ground:p=>{const up=max(0,p[1])/max(.2,sun.y);return ctx.ground(p[0]+o3.X-sun.x*up,p[2]+o3.Z-sun.z*up)}});
   const S=wire.updateKiteAndLines(tick),kiteEnds=wire.ends;
   // rings on the water: round him when he is slow in it (a planing board leaves its wake instead), and under the kite when it is low
   const rip=ctx.day.uRip?.value;if(rip){const sp=hypot(r.vx||0,r.vz||0),in_=r.mode!=='walk'&&!r.air&&r.y-sea<.6;rip[0].set(x,z,in_?clamp(1-(sp-1.5)/4,0,1):0,0);rip[1].set(S.p[0],S.p[2],clamp(1-(S.p[1]-sea-1.5)/6,0,1),0)}if(S.hit){burst([S.p[0]+o3.X,.1,S.p[2]+o3.Z],46,.95,[w[0]*2,0,w[2]*2]);r.ev?.push({k:'kitehit'})}
   // the places everything is joined at, for dev.js
   if(api.mark){const j=hero.joints,u=K.uB,p=(k,v)=>at([0,1,2].map(i=>u[k*3+i].x*v[0]+u[k*3+i].y*v[1]+u[k*3+i].z*v[2]+u[k*3+i].w));api.marks=[['harness',p(0,j.hook),'#f0f'],['bar',o,'#0ff'],['left hand',p(7,j.gripL),'#f55'],['right hand',p(10,j.gripR),'#5ff'],['left foot',p(13,j.foL),'#f55'],['right foot',p(16,j.foR),'#5ff'],['heel rail',p(18,[0,.012,-.205]),'#5f5'],['toe rail',p(18,[0,.012,.205]),'#5f5'],...[...kiteEnds.front,...kiteEnds.back].flatMap(b=>[['bridle',b.knot,'#ff0'],...b.ends.map(e=>['',e,'#fa0'])])]}
   if(tick>0&&!api.shown)record(r,sea,S);
   return}
  if(r.size)for(const q of[X,y,f])for(let i=0;i<3;i++)q[i]*=.86*sqrt(r.size/9);K.k.matrix.set(X[0],y[0],f[0],kp[0],X[1],y[1],f[1],kp[1],X[2],y[2],f[2],kp[2],0,0,0,1);K.k.matrixWorldNeedsUpdate=true;K.k.visible=true;
  // how the wing gives way: it breathes, its tips follow the steering line that pulls, and its back edge flutters and rises when there is little pull or a gust runs through
  const df=r.df??=[0,0,0];r.gu=mix(r.gu||0,min(1,abs(wspd-(r.ws??wspd))*2),.05);r.ws=mix(r.ws??wspd,wspd,.02);
  df[0]=.010*sin(ctx.time*2.3+r.i)*(1+sl)-.012*(1-sl);df[1]=mix(df[1],clamp(r.steer*(r.lx||1),-1,1)*.75*(1-.6*sl),.12);df[2]=mix(df[2],sl,.08);K.uDef.set(...df);K.uFl.value=.16+1.1*sl+.8*r.gu+(r.mode==='turn'?.25:0);
  if(see&&hypot(r.X-V.X,r.Z-V.Z,V.Y)<700){const top=add(o,BB[1],.58),tied=(q,a,c)=>{q=warp(q.slice(),a,c,df);return add(add(add(kp,X,q[0]),y,q[1]),f,q[2])};
   // a line under pull is straight; let go it hangs, blown to the side and down, most of it in its middle
   const long=(a,b,c,sag)=>{let p=a;for(let i=1;i<=5;i++){const t=i/5,s=sag*4*t*(1-t)*(1+.25*sin(PI*t*2)*min(1,sag)),q=lerp3(a,b,t);q[0]+=w[0]*s;q[1]-=s*.45;q[2]+=w[2]*s;seg(p,q,c,0);p=q}};
   KT.front.forEach(q=>{const k=tied(q.k,q.a,0);long(top,k,0,mix(.03,.55,sl));for(const e of q.to)seg(k,tied(e.q,e.a,0),0)});
   for(const s of[-1,1]){const[T0,T1]=KT.back,tip=lerp3(tied(T0.q,T0.a,T0.c),tied(T1.q,T1.a,T1.c),(s*r.ls+1)/2);long(add(add(o,BB[0],s*.285),BB[1],.03),tip,s>0?1:2,mix(.05,.8,sl)+.12*abs(r.steer)+.04*sin(r.ph*1.7+s)*(.3+sl))}}};
const own=v=>{if(hero)hero.visible=plank.visible=gear.visible=wing.visible=v};
 const hide=()=>{ctx.day.uRip?.value.forEach(q=>q.z=0);trail?.hide();if(!shown)return;shown=false;for(const K of mesh||[])K.m.visible=K.k.visible=false;if(lines)lines.m.visible=spray.m.visible=beads.m.visible=false;for(const m of sheet)m.visible=false;own(false)};
 // ---------- the player's own rider. in: x to the right and left across the wind (one looks downwind), y + towards the wind, pow 0..1 the kite's power, jump held or not
 let me=null;const say=(r,k,o={})=>r.ev.push({k,...o});
 const wet=(X,Z)=>{ctx.chart.at(X,Z,ch);return ch.sd<-8&&ch.depth>.28},pfit=(X,Z)=>wet(X,Z)&&ch.calm!==false;
 const time=r=>{const h=max(0,r.y);return(r.vy+sqrt(max(0,r.vy*r.vy+2*G*h)))/G};   // seconds left in the air
 const pilot=(r,dt,gust,vh,vel,o,s1)=>{const I=r.in,easy=r.easy,want=abs(I.x)>.22?sign(I.x):0,pow=.6+.55*clamp(I.pow),high=mix(.06,.44,sst(1.5,6.2,vh)),up=I.y>0?min(1,I.y)*high:max(-1,I.y)*.75;r.speed=vh;
  if(I.y>.6&&!want&&r.mode!=='air'){if((r.push=(r.push||0)+dt)>.7){r.push=-9;say(r,'wind')}}else if(r.push>0||want)r.push=min(0,r.push||0);if((r.hold-=dt)<0)r.force=0;const side=r.force||want;
  // which way along the axis leads up or down the wind depends on the side one rides to
  const offFor=(s,u)=>s>0?u:-u;if(r.mode!=='air')r.offT=offFor(r.side,r.force?r.up:up);r.offN=0;
  const head=(s,u)=>axis(r,offFor(s,u))+(s<0?PI:0),far=vh*2.1+9;
  if(r.mode==='ride'||r.mode==='load'){
   o.ut=want||r.force?r.side*9.4*gust*pow*(.5+.5*max(abs(I.x),r.force?.8:0))*(1-.72*max(0,r.force?r.up:up)+.12*max(0,-(r.force?r.up:up))):r.side*vh*.3;o.acc=want||r.force?1.0:.55;o.lean+=.10*(pow-.8);o.Kph-=.09;
   const h=vel;let out=!pfit(r.X+sin(h)*far,r.Z-cos(h)*far)||!pfit(r.X+sin(h)*far*.5,r.Z-cos(h)*far*.5);
   if(easy&&out&&vh>1){let u=null;for(const c of[.25,.44,-.45,-.75]){const q=head(r.side,c);if(pfit(r.X+sin(q)*far,r.Z-cos(q)*far)&&pfit(r.X+sin(q)*far*2,r.Z-cos(q)*far*2)){u=c;break}}
    if(u!==null&&r.t>.4){r.offT=offFor(r.side,u)}else{r.force=-r.side;r.up=0;for(const c of[0,.25,-.3,.44,-.6]){const q=head(-r.side,c);if(pfit(r.X+sin(q)*30,r.Z-cos(q)*30)){r.up=c;break}}r.hold=4.5;say(r,'edge')}}
   if(!easy&&!pfit(r.X+sin(h)*2.5,r.Z-cos(h)*2.5)&&vh>1){r.u*=.15;r.mode='wipe';r.t=0;r.back=-r.side;say(r,'beach');burst([r.X,0,r.Z],30,.6,[0,0,0])}
   if(r.mode==='wipe')return o;
   if(side&&side!==r.side){r.mode=vh>2?'turn':'off';if(r.mode==='off')r.side=side;r.t=0;r.ch=0;r.T=1.0;return o}
   if(!side&&vh<.8){if((r.idle+=dt)>.9){r.mode='sit';r.t=0;r.idle=0}}else r.idle=0;
   // JUMP: held it loads the edge and sends the kite up, let go it lifts him off
   if(I.jump&&vh>2.4){if(r.mode!=='load'){r.mode='load';r.t=0;r.ch=0}r.ch=min(1,r.ch+dt/1.05)}else if(I.jump&&!r.told){r.told=true;say(r,'slow')}if(!I.jump)r.told=false;
   if(r.mode==='load'){const c=r.ch;o.Kth=r.side*mix(.8,.15,c);o.Kph=mix(.75,1.40,c);o.lean=mix(o.lean,.78,c);o.hp=mix(.70,.50,c);o.edge=mix(o.edge,.58,c);o.steer=-r.side*.7;
    if(!I.jump||c>=1&&(r.full=(r.full||0)+dt)>.9){r.full=0;const hh=(.7+5.6*c**1.25)*clamp(vh/8.5,.35,1.12)*clamp(pow,.7,1.15);r.mode='air';r.t=0;r.g=G;r.vy=sqrt(2*G*hh);r.air=.001;r.tw=0;r.rx=r.ry=0;r.gx=r.gy=r.wx=r.wy=0;r.done=[];r.grabT=r.oneT=0;r.top=0;r.long=0;say(r,'off',{h:hh});burst([r.X,0,r.Z],24+(hh*8|0),.6+.10*hh,dirOf(vel).map(v=>v*vh))}}
  }else if(r.mode==='turn'){o.ut=0;o.acc=r.t<.3?1.1:2.6;o.Kth=r.side*mix(.25,-.45,sst(.3,1.0,r.t));o.Kph=1.20;o.lean=mix(.46,.36,sst(0,r.T,r.t));o.hp=.60;o.edge=.40;o.steer=-r.side*.5;o.face=r.side*.30*(1-sst(.2,r.T,r.t));o.look=mix(r.side*1.1,-r.side*.8,sst(.2,r.T*.9,r.t));
   if(side===r.side&&r.t<.5){r.mode='ride';r.t=1}else if(abs(r.u)<2.3&&r.t>.6){r.side*=-1;r.n++;r.mode='off';r.t=0}
  }else if(r.mode==='off'){const q=sst(-.6,1.4,r.t);o.ut=r.side*9.4*gust*pow*q;o.acc=mix(2.6,1.2,q);o.Kth=r.side*mix(.75,1.12,q);o.Kph=mix(.95,.42,q);o.lean=mix(.38,.64,q);o.hp=mix(.52,.70,q);o.steer=r.side*.6*(1-q);o.edge=mix(.15,.40,q);if(r.t>1.7||side&&side!==r.side&&r.t>.6){r.mode='ride';r.t=0}
  }else if(r.mode==='air'){const left=time(r),all=r.t+left,f=clamp(r.t/all);r.top=max(r.top,r.y);r.long=r.t;o.ut=r.side*max(vh,3);o.acc=.2;o.Kth=r.side*mix(.12,.85,sst(.6,1,f));o.Kph=mix(1.42,.85,sst(.62,1,f));o.lean=mix(.5,.16,sst(0,.3,f))+.16*sst(.75,1,f);o.edge=mix(.4,-.05,sst(0,.3,f));o.steer=0;o.look=r.side*.9;
   const busy=abs(r.gx-r.rx)+abs(r.gy-r.ry)>.3;o.hp=mix(.74,busy?.44:.52,sin(PI*clamp(f*1.05)));if(!busy&&left<.45)o.hp=.70;
   // round and round: as fast as it takes to be upright again in time
   const go=(g,c,w)=>{const n=g-c,v=sign(n)*clamp(abs(n)/max(.10,left-.24),min(4.4,abs(n)*7),9);w+=(v-w)*min(1,dt*9);const s=w*dt;return abs(s)>=abs(n)?[g,0]:[c+s,w]};[r.rx,r.wx]=go(r.gx,r.rx,r.wx);[r.ry,r.wy]=go(r.gy,r.ry,r.wy);
   r.grabT-=dt;r.oneT-=dt;if(left<.4)r.grabT=r.oneT=0;o.grab=r.grabT>0?1:0;if(o.grab)o.hp=.42;o.free=r.oneT>0?1:0;
  }else if(r.mode==='wipe'){o.ut=0;o.acc=2.2;o.Kth=.2*r.side;o.Kph=1.25;o.lean=1.15;o.hp=.5;o.edge=.9;o.free=1;o.look=0;r.rx+=(0-r.rx)*min(1,dt*2.4);r.ry+=(0-r.ry)*min(1,dt*2.4);if(r.t>1.7){r.mode='sit';r.t=0;r.rx=r.ry=0}
  }else if(r.mode==='sit'){o.ut=0;o.acc=2;o.Kth=.12*sin(r.ph*.4);o.Kph=1.33;o.lean=1.02;o.hp=.60;o.edge=.75;o.face=0;o.look=sin(r.ph*.23)*.7;
   if(side&&r.t>.35){const q=head(side,0);r.side=side;if(!pfit(r.X+sin(q)*12,r.Z-cos(q)*12)){r.side=-side;r.force=-side;r.up=0;r.hold=2.5}r.mode='off';r.t=0}}
  return o};
 // back on the water: upright it counts, on his head it does not
 const touch=(r,sea)=>{const wrap=a=>atan2(sin(a),cos(a)),e=max(abs(wrap(r.rx)),abs(wrap(r.ry))),secs=r.long;
  if(e>.95){r.mode='wipe';r.rx=wrap(r.rx);r.ry=wrap(r.ry);burst([r.X,0,r.Z],80,1.25,[r.vx,0,r.vz]);say(r,'wipe',{sink:-r.vy});r.u*=.35;return}
  r.rx=r.ry=0;const n=r.done.length,count={};for(const t of r.done)count[t]=(count[t]||0)+1;let p=r.top*22+secs*18;for(const t in count)for(let i=0;i<count[t];i++)p+=TRICKS[t].pts*(1+.35*i);p*=1+.25*max(0,Object.keys(count).length-1);
  if(r.top>2.2)burst([r.X,0,r.Z],30,.9+.05*r.top,[r.vx,0,r.vz]);say(r,'land',{tricks:Object.entries(count).map(([t,c])=>(c>1?c+'× ':'')+TRICKS[t].name),height:r.top,secs,pts:Math.round(p/5)*5,sink:-r.vy})};
 const trick=t=>{const r=me,T=TRICKS[t];if(!r||r.mode!=='air'||!T)return false;const left=time(r);
  if(T.rx||T.ry){const need=T.rx?abs(r.gx-r.rx)+TAU:abs(r.gy-r.ry)+TAU;if(T.rx&&sign(r.gx-r.rx)*T.rx<0&&abs(r.gx-r.rx)>.2)return false;if(r.easy&&need/max(.05,left-.24)>6.8){say(r,'late');return false}if(T.rx)r.gx+=T.rx*TAU;else r.gy+=r.side*TAU}
  else{if(left<.75||(t==='grab'?r.grabT:r.oneT)>0){if(left<.75)say(r,'late');return false}if(t==='grab')r.grabT=min(1.1,left-.4);else r.oneT=min(1.1,left-.4)}
  r.done.push(t);say(r,'trick',{t,name:T.name});return true};
 const others=()=>!together&&globalThis.LZ_KITES!==false&&!(ctx.wx.hour<6||ctx.wx.hour>18.55);
 /** Puts the player on a kite in the water next to X,Z. Resolves with his rider; the island must have been drawn. */
 const ride=async(X,Z,{easy=true,spot:own}={})=>{park();if(me)return me;if(own)SPOTS[HOME]={name:'Chosen',L:420,W:220,...own};const s=own?SPOTS[HOME]:SPOTS.slice().sort((a,b)=>hypot(a.X-X,a.Z-Z)-hypot(b.X-X,b.Z-Z))[0];if(!state)await load();for(let i=0;state!==2&&i<200;i++)await new Promise(f=>setTimeout(f,50));if(state!==2)throw Error('The kite could not be loaded');await ctx.chart.need(X,Z,900);
  if(spot!==s){spot=s;const w=ctx.m.sky.wind(s.X,8,s.Z,wv);wdir=atan2(w.x,-w.z);riders=[];if(others()){start(s);for(const r of riders)plan(r);for(let i=0;i<60;i++)for(const r of riders)step(r,.05)}}
  // the nearest water one can start in, and the side with more room
  let b=null,bd=1e9;for(let d=0;d<=420&&!b;d+=10)for(let a=0;a<TAU;a+=PI/10){const x=X+sin(a)*d,z=Z-cos(a)*d;if(!wet(x,z)||!inBox(s,x,z,1.3))continue;const q=hypot(x-s.X,z-s.Z)*.05+d;if(q<bd){bd=q;b=[x,z]}}b??=[s.X,s.Z];
  const r=rider(-1,WHO[ME],b[0],b[1],1);Object.assign(r,{m:ME,me:true,easy,u:0,mode:'sit',in:{x:0,y:0,pow:.6,jump:false},ev:[],idle:0,hold:0,force:0,up:0,ch:0,done:[],top:0,long:0,speed:0,y:-.4});riders.push(r);me=r;return r};
 // ---------- friends who ride along from their own games (friends.js). Each takes the figure of one of the others; how he stands comes over the net, nothing of it is worked out here
 const guests=new Map();let together=false;
 /** s: how he is just now (shape() in friends.js), or null when he is gone */
 const spare=()=>[0,1,2,4,5,6,7,8].find(k=>!(towOn&&!k)&&![...guests.values()].some(q=>q.m===k||q.m2===k)),jets=[],quads=[],tows=[],seats=[];
 const gone=(id,r)=>{guests.delete(id);if(r.jet){r.jet.hide();jets.push(r.jet)}if(r.quad){r.quad.hide();quads.push(r.quad)}tows[r.m]?.hide()};
 const guest=(id,s)=>{let r=guests.get(id);if(!s){if(r)gone(id,r);return}if(r&&r.on!==s.on){gone(id,r);r=null}
  if(s.on!=='kite'){if(!r){r={on:s.on,y:0};if(s.on!=='drone'){r.m=spare();if(r.m===undefined)return;guests.set(id,r);if(s.on==='tow')r.m2=spare()}guests.set(id,r)}r.s=s;return}   // behind a ski there are two: who drives and who is towed
  if(!r){const m=spare();if(m===undefined)return;r=rider(10+m,WHO[m],s.X,s.Z,s.side);r.on='kite';r.m=m;guests.set(id,r)}
  if(r.air&&!s.air){r.fell=true}const{dy,head,...o}=s;Object.assign(r,o,{dy,head,lost:null,kd:s.kd})};
 const along=(r,dt)=>{const sea=ctx.m.sea?.height?.(r.X,r.Z)||0,vh=abs(r.u),ax=r.head,rt=dirOf(ax);r.ph+=dt;r.y=sea+r.dy;r.off=ax-wdir-PI/2;r.vx=rt[0]*r.u;r.vz=rt[2]*r.u;
  // in the water without his board: as he told it; how high he hangs is what is left of his height
  if(r.adrift){const q=r.adrift,k=dirOf(wdir+PI/2);r.speed=vh;r.dx=r.vx;r.dz=r.vz;r.hoist=q.hoist;r.swim=q.swim;r.fin=q.fin;r.hopY=max(0,r.dy-afloat(1,9,q.swim)-.46*q.hoist);if(r.hopY<.12)r.hopY=0;r.ka=Math.asin(clamp(dot(r.D,k),-1,1));if(r.hopT_&&!r.hopY)burst([r.X,0,r.Z],22,.7,[r.vx*.5,0,r.vz*.5]);r.hopT_=r.hopY>.5||r.hopT_&&r.hopY>0;soaked(r,dt,sea);return}r.swim=0;
  if(r.fell){r.fell=false;burst([r.X,0,r.Z],50,.8,[r.vx,0,r.vz])}
  if(r.air||r.mode==='walk'||r.mode==='sit'||r.mode==='wipe'||!dt)return;
  if(vh>2.6&&hypot(r.X-o3.X-ctx.cam.position.x,r.Z-o3.Z-ctx.cam.position.z)<320){const up=dirOf(wdir+PI),b=sign(r.u);r.em=min(4,r.em+dt*(16+vh*5.5));while(r.em>1){r.em-=1;const q=rnd()*.8-.15;drop([r.X+rt[0]*q*b*-.6+up[0]*.16,.03+r.y*.5,r.Z+rt[2]*q*b*-.6+up[2]*.16],[r.vx*(.30+rnd()*.25)+up[0]*(.5+rnd()*1.7),.7+rnd()*1.5,r.vz*(.30+rnd()*.25)+up[2]*(.5+rnd()*1.7)],.10+rnd()*.22)}}
  if(vh>.8)ctx.m.sea?.wake?.({X:r.X-rt[0]*sign(r.u)*.5,Z:r.Z-rt[2]*sign(r.u)*.5,hdg:ax+(r.u<0?PI:0),spd:vh*.9,wid:.8,push:.8,id:'kite'+r.i+'_0'})};
 // a figure on a ski: the ski's own frame carries it (jetski.js, sit). His bar and board are put away
 const seatOf=i=>seats[i]??={mesh:mesh[i].m,joints:J.joints,uB:mesh[i].uB,look:({ground})=>{const K=mesh[i];K.m.visible=true;K.k.visible=false;K.sea=ground;K.m.material.uniforms.uSea.value=ground;for(let k=51;k<57;k++)K.uB[k].set(0,0,0,k%3===1?-60:0)}};
 // and one behind it: tow.js stands him on his board; the board belongs to the figure here, so it is brought back into its frame
 const towOf=i=>{if(tows[i])return tows[i];const K=mesh[i],deck=new THREE.Object3D(),T=createTow(ctx,{hero:{joints:J.joints,mesh:K.m,set visible(v){K.m.visible=v},look({ground}){K.k.visible=false;K.sea=ground;K.m.material.uniforms.uSea.value=ground}},uB:K.uB,plank:{mesh:deck,visible:true,ground:0},seg,drop,bead,burst});
  return tows[i]={hide:T.hide,draw(r,dt){T.draw(r,dt);const e=deck.matrix.elements,o=K.m.matrix.elements;for(let k=0;k<3;k++){K.uB[51+k].set(0,0,0,k===1?-60:0);K.uB[54+k].set(e[k],e[4+k],e[8+k],e[12+k]-o[12+k])}}}};
 /** draws everybody who rides online and is near; gives the figures that are in use */
 const company=dt=>{const used=new Set();for(const r of guests.values()){const s=r.s;if(r.on==='kite'){along(r,dt);draw(r,mesh[r.m]);used.add(r.m);continue}const sea=ctx.m.sea?.height?.(s.X,s.Z)||0;
   if(r.on==='drone'){r.y=s.dy;r.quad??=quads.pop()||createQuad(ctx);r.quad.draw(s,s.dy,max(sea,ctx.ground?.(s.X,s.Z)??sea));continue}
   const k=r.j??={slam:0};Object.assign(k,s,{y:sea+s.dy,slam:0});r.y=k.y;if(!jet){needJet().catch(()=>{});continue}r.jet??=jets.pop()||jet.twin();const i=s.rider?r.m2:r.m;if(i!==undefined){r.jet.draw(k,dt,seatOf(i));used.add(i)}
   if(s.rider){const t=r.t??={trail:{list:[]},rope:15,far:15,water:()=>0,ski:k,hook:()=>[k.X-sin(k.h)*1.62,k.Z+cos(k.h)*1.62]};Object.assign(t,s.rider);t.far=hypot(t.X-t.hook()[0],t.Z-t.hook()[1]);towOf(r.m).draw(t,dt);used.add(r.m);r.y=sea+t.y;if(r.act==='air'&&t.mode!=='air')burst([t.X,0,t.Z],34,.7,[t.vx,0,t.vz]);r.act=t.mode;
    if(dt&&t.mode==='ride'&&t.speed>2)ctx.m.sea?.wake?.({X:t.X,Z:t.Z,hdg:t.h,spd:t.speed*.8,wid:.7,push:.6,id:'towg'+r.m})}}
  return used};
 const rest=used=>mesh.forEach((K,i)=>{if(!used.has(i))K.m.visible=K.k.visible=false}),ropes=()=>{const L=lines;L.uPx.value=2*Math.tan(ctx.cam.fov*PI/360)/ctx.U.uRes.value.y;L.m.geometry.instanceCount=L.n;L.m.visible=L.n>0;for(const a of[L.A,L.B]){a.clearUpdateRanges();a.addUpdateRange(0,max(4,L.n*4));a.needsUpdate=true}};
 let drew=false,had=false;
 // where the kiters of this place are not drawn (from the drone or the ski, far out, at night) those who are online still are
 const alone=dt=>{if(!guests.size&&!had)return;if(!state)load().catch(e=>{state=3;console.warn('Kitesurfers',e)});if(state!==2)return;if(wdir===null||!spot&&!jetOn){const w=ctx.m.sky.wind(V.X,8,V.Z,wv);wdir=atan2(w.x,-w.z);wspd=hypot(w.x,w.z)}tick=dt;lines.n=0;rest(company(dt));ropes();if(!jetOn)upload();had=shown=guests.size>0};
 const leave=()=>{const r=me;if(!r)return null;me=null;riders=riders.filter(q=>q!==r);return{X:r.X,Z:r.Z,y:r.y}};
 const crowd=dt=>{const night=ctx.wx.hour<6||ctx.wx.hour>18.55;if(!me&&(globalThis.LZ_KITES===false||V.Y>2600||night&&!shown)){hide();return}
  if((wait-=dt)<0&&me){wait=.5;if(!others()&&riders.length>1)riders=[me]}else if(wait<0){wait=.5;const s=near();if(!s||night){if(spot){spot=null;riders=[];hide()}}else if(!state){load().catch(e=>{state=3;console.warn('Kitesurfers',e)})}else if(state===2&&s!==spot){spot=s;const w=ctx.m.sky.wind(s.X,8,s.Z,wv);wdir=atan2(w.x,-w.z);const d=wdir;if(together)riders=[];else start(s);wdir=d;for(const r of riders)plan(r);for(let i=0;i<60;i++)for(const r of riders)step(r,.05)}}
  if(!spot||state!==2)return;dt=clamp(dt,0,.05);shown=true;
  // the wind at the lagoon. never quite still: there is always a breeze to ride on out there
  if((clock-=dt)<0){clock=.2;const w=ctx.m.sky.wind((me||spot).X,8,(me||spot).Z,wv),s=hypot(w.x,w.z)*(me&&api.lee?api.lee(me.X,me.Z):1),h=atan2(w.x,-w.z);wspd+=(clamp(s,me?.5:5.6,me?19:13)-wspd)*.2;if(s>.5){const d=atan2(sin(h-wdir),cos(h-wdir));wdir+=clamp(d*.08,-.01,.01)}}
  const old_=me&&hero&&api.shown;tick=dt;for(const r of riders)if(r!==me||!old_)step(r,dt);lines.n=0;riders.forEach(r=>r===me&&old_?play(dt):draw(r,mesh[r.m]));const used=company(dt);drew=true;had=false;for(const r of riders)used.add(r.m);rest(used);
  {const h=me&&(me.aid?.helper||me.mate),i=h?MATES.find(k=>!used.has(k)):undefined;if(i!==undefined){mate(h,mesh[i],dt);used.add(i);mesh[i].m.visible=true;mesh[i].k.visible=false}rest(used)}
  own(!!me);lines.uPx.value=2*Math.tan(ctx.cam.fov*PI/360)/ctx.U.uRes.value.y;if(hero)gear.dot=lines.uPx.value;lines.m.geometry.instanceCount=lines.n;lines.m.visible=lines.n>0;for(const a of[lines.A,lines.B]){a.clearUpdateRanges();a.addUpdateRange(0,max(4,lines.n*4));a.needsUpdate=true}
  const s=spray;s.uNow.value=ctx.time;s.m.position.set(0,0,0);if(s.dirty){s.A.needsUpdate=s.B.needsUpdate=true;s.dirty=false}s.m.visible=ctx.time<s.end;
  const b=beads;b.m.position.set(0,0,0);if(b.dirty){b.A.needsUpdate=b.B.needsUpdate=true;b.dirty=false}b.m.visible=ctx.time<b.end};
 // ---------- the jet ski: the same rider, on another thing that floats (jetski.js draws it, ski.js in the game's folder says how it moves)
 let jet=null,jetOn=null,tow=null,towOn=null;
 const upload=()=>{const s=spray,b=beads;s.uNow.value=ctx.time;lines.uPx.value=2*Math.tan(ctx.cam.fov*PI/360)/ctx.U.uRes.value.y;if(s.dirty){s.A.needsUpdate=s.B.needsUpdate=true;s.dirty=false}s.m.visible=ctx.time<s.end;if(b.dirty){b.A.needsUpdate=b.B.needsUpdate=true;b.dirty=false}b.m.visible=ctx.time<b.end};
 /** puts the player on a jet ski that moves as ski says (createSki) */
 const ready=async()=>{leave();park();if(!state)await load();for(let i=0;state!==2&&i<200;i++)await new Promise(f=>setTimeout(f,50));if(state!==2||!hero)throw Error('The rider could not be loaded');await needJet()};
 const needJet=()=>jetting??=createJet(ctx,{hero,uB:mesh[ME].uB,sheet,drop,bead,burst}).then(j=>jet=j,e=>{console.warn('Jet ski',e);setTimeout(()=>jetting=null,8000);throw e});let jetting=null;
 const drive=async ski=>{await ready();jetOn=ski;return ski};
 /** wakeboarding: r moves as createWakeboard says; one of the others drives the ski. His own board stays on the beach */
 const driver=()=>{const K=mesh[0];return{mesh:K.m,joints:J.joints,uB:K.uB,look:({ground})=>{K.m.visible=true;K.sea=ground;K.m.material.uniforms.uSea.value=ground;for(let i=51;i<57;i++)K.uB[i].set(0,0,0,i%3===1?-60:0)}}};
 const pull=async r=>{await ready();tow??=createTow(ctx,{hero,uB:mesh[ME].uB,plank,seg,drop,bead,burst});tow.who??=driver();for(const[id,q]of[...guests])gone(id,q);towOn=r;if(spot){spot=null;riders=[]}for(const K of mesh)K.m.visible=K.k.visible=false;gear.visible=wing.visible=false;return r};
 const park=()=>{trail?.hide();if(towOn){mesh[0].m.visible=false;tow.hide();lines.m.visible=false}jetOn=towOn=null;jet?.hide();own(false)};
 const pulled=dt=>{const r=towOn,s=r.ski,w=ctx.m.sky.wind(r.X,8,r.Z,wv);wdir=atan2(w.x,-w.z);wspd=hypot(w.x,w.z);if(dt)r.step(dt);const air=[w.x,w.z];jet.draw(s,dt,{air,who:tow.who,tow:true});lines.n=0;tow.draw(r,dt,{inside:api.inside,air});{const used=company(dt);used.add(0);rest(used)}
  // the foam line behind his board: thin and hard on its edge, wide and soft when flat
  if(dt&&ctx.m.sea?.height){trail??=createTrail(ctx);const v=hypot(r.vx,r.vz)||1;trail.update(dt,{X:r.X-r.vx/v*.7,Z:r.Z-r.vz/v*.7,on:r.mode==='ride'&&v>2.4,strong:clamp((v-2.4)/6),dig:clamp(abs(r.lean))},ctx.m.sea.height)}const L=lines;L.m.geometry.instanceCount=L.n;L.m.visible=L.n>0;for(const a of[L.A,L.B]){a.clearUpdateRanges();a.addUpdateRange(0,max(4,L.n*4));a.needsUpdate=true}upload()};
 // ---------- the replay (replay.js): what is drawn of the player goes on a tape as numbers, and the same figure, kite and lines are put where they were
 const parts=()=>parts.l??=[plank.mesh,wing.mesh,gear.parts.bar,gear.parts.middle,gear.parts.low,gear.parts.upper,...gear.parts.sides],LINES=LINES_MOST,UB=57*4,TAPE=UB+8*16+LINES*7;let tape=null;
 const record=(r,sea,S)=>(tape??=api.tape=createTape(TAPE)).put(tick,(H,D,h,d)=>{H.set([0,o3.X,o3.Z,r.X,r.y,r.Z,sea,0,r.mode==='air'?1:0,S.limp,S.luff,S.twist],h);const u=mesh[ME].uB;for(let i=0;i<57;i++){const v=u[i];D[d+i*4]=v.x;D[d+i*4+1]=v.y;D[d+i*4+2]=v.z;D[d+i*4+3]=v.w}d+=UB;
  for(const m of parts()){D.set(m.matrix.elements,d);d+=16}const g=gear.lines.geometry,n=min(LINES,g.instanceCount),A=g.attributes.iA.array,B=g.attributes.iB.array,C=g.attributes.iC.array;H[h+7]=n;for(let i=0;i<n;i++,d+=7){const j=i*3;for(let k=0;k<3;k++){D[d+k]=A[j+k];D[d+3+k]=B[j+k]}D[d+6]=Math.round(clamp(C[j])*255)*65536+Math.round(clamp(C[j+1])*255)*256+Math.round(clamp(C[j+2])*255)}});
 const was={air:0,em:0};
 const play=dt=>{const q=tape?.at(api.shown.t);if(!q)return;const{head:H,data:D,h,h2}=q,same=H[h+1]===H[h2+1]&&H[h+2]===H[h2+2],e=same?q.k:0,at=i=>H[h+i]+(H[h2+i]-H[h+i])*q.k,X=at(3),y=at(4),Z=at(5),sea=ctx.m.sea?.height?.(X,Z)||0,
   dx=H[h+1]-o3.X,dz=H[h+2]-o3.Z,dy=(sea-at(6))*(1-sst(.4,3,y-at(6)));   // the waves have gone on since: near the water he is lifted to where it is now
  const u=mesh[ME].uB;let a=q.d,b=q.d2;const f=i=>D[a+i]+(D[b+i]-D[a+i])*e;for(let i=0;i<57;i++)u[i].set(f(i*4),f(i*4+1),f(i*4+2),f(i*4+3));a+=UB;b+=UB;
  const m=hero.mesh.matrix;m.makeTranslation(X-o3.X+(same?0:H[h+3]-X),y+dy,Z-o3.Z+(same?0:H[h+5]-Z));hero.mesh.matrixWorldNeedsUpdate=true;
  for(const o of parts()){const E=o.matrix.elements;for(let i=0;i<16;i++)E[i]=f(i);E[12]+=dx;E[13]+=dy;E[14]+=dz;o.matrixWorldNeedsUpdate=true;a+=16;b+=16}
  const g=gear.lines.geometry,n=H[h+7],k=n===H[h2+7]?e:0,G_=g.attributes;for(let i=0;i<n;i++,a+=7,b+=7){const j=i*3;for(let c=0;c<3;c++){const s=c===0?dx:c===1?dy:dz;G_.iA.array[j+c]=D[a+c]+(D[b+c]-D[a+c])*k+s;G_.iB.array[j+c]=D[a+3+c]+(D[b+3+c]-D[a+3+c])*k+s}const c=D[a+6];G_.iC.array[j]=Math.floor(c/65536)/255;G_.iC.array[j+1]=Math.floor(c/256)%256/255;G_.iC.array[j+2]=c%256/255}
  g.instanceCount=n;for(const t of[G_.iA,G_.iB,G_.iC]){t.clearUpdateRanges();t.addUpdateRange(0,n*3);t.needsUpdate=true}
  const vx=(H[h2+3]-H[h+3])*RATE,vz=(H[h2+5]-H[h+5])*RATE,v=hypot(vx,vz),w=dirOf(wdir),air=H[h+8];wing.cloth(at(9),at(10),at(11),ctx.time);wing.ground=ctx.m.sea?.height?.(X+w[0]*8,Z+w[2]*8)||0;plank.ground=sea;hero.look({ground:sea,inside:false,wind:[w[0]*wspd-vx,0,w[2]*wspd-vz],time:ctx.time});const K=mesh[ME];K.m.visible=K.k.visible=false;
  // the water he throws up, at the edge, when he leaves it and when he comes down
  if(air!==was.air&&api.shown.t>api.shown.start+.1)burst([X,0,Z],air?16:34,air?.7:1.1,[vx,0,vz]);was.air=air;
  if(!air&&v>2.6){was.em=min(4,was.em+dt*(16+v*5.5));while(was.em>1){was.em--;const s=rnd()*.8-.15;drop([X-vx/v*s*.6-w[0]*.16,.03+y*.5,Z-vz/v*s*.6-w[2]*.16],[vx*(.3+rnd()*.25)-w[0]*(.5+rnd()*1.7),.7+rnd()*1.5,vz*(.3+rnd()*.25)-w[2]*(.5+rnd()*1.7)],.10+rnd()*.22)}}
  api.seen={X,y:y+dy,Z,air:!!air,kite:[parts()[1].matrix.elements[12]+o3.X,parts()[1].matrix.elements[13],parts()[1].matrix.elements[14]+o3.Z]}};
 const api=dt=>{ctx.follow?.();drew=false;if(!towOn)crowd(dt);if(towOn)return pulled(clamp(dt,0,.05));if(!drew)alone(clamp(dt,0,.05));if(!jetOn)return;dt=clamp(dt,0,.05);if(!spot){const w=ctx.m.sky.wind(jetOn.X,8,jetOn.Z,wv);wdir=atan2(w.x,-w.z);wspd=hypot(w.x,w.z)}if(dt)jetOn.step(dt);jet.draw(jetOn,dt,{inside:api.inside,air:[sin(wdir)*wspd,-cos(wdir)*wspd]});upload()};
 ctx.on('org',()=>{if(!spray)return;const dx=o3.X-spray.base.X,dz=o3.Z-spray.base.Z,a=spray.A.array;for(let i=0;i<SPRAY;i++){a[i*4]-=dx;a[i*4+2]-=dz}for(let i=0,b=beads.A.array;i<BEADS;i++){b[i*4]-=dx;b[i*4+2]-=dz}beads.dirty=true;spray.base.X=o3.X;spray.base.Z=o3.Z;spray.dirty=true});
 Object.defineProperties(api,{meshes:{get:()=>mesh},riders:{get:()=>riders},spot:{get:()=>spot},wind:{get:()=>[wdir,wspd]},fit:{get:()=>fit},state:{get:()=>state}});api.burst=burst;Object.defineProperty(api,'together',{get:()=>together,set(v){if(v===together)return;together=v;if(!me){spot=null;riders=[];wait=0}}});api.guest=guest;api.guests=guests;api.heading=()=>me?axis(me):0;api.paint=look=>{print=look;plank?.paint(look)};/** the design of the player's kite (gear.js, KITE_LOOKS) */api.sail=look=>{sail=look;wing?.look(look)};api.reset=()=>{leave();spot=null;riders=[];wait=0};api.ride=ride;api.drive=drive;api.pull=pull;api.splash=(r,v)=>tow?.splash(r,v);api.park=park;api.leave=leave;api.trick=trick;api.tools={wind:()=>[wdir,wspd],axis,wet:(X,Z)=>{ctx.chart.at(X,Z,ch);return ch.sd<-1&&ch.depth>.16},pfit,at:(X,Z)=>{ctx.chart.at(X,Z,ch);ch.y??=ch.depth?-ch.depth:.5;return ch},burst,hit:(X,Y,Z)=>ctx.m.isles?.hit?.(X,Y,Z),riders:()=>riders};Object.defineProperties(api,{me:{get:()=>me}});return api}
