// createKite(): the player's kite, a bow (delta) wing with an inflated front tube and three struts.
// Stiff: cloth and tubes are one body that turns as a whole. How it flies is up to the physics (rider.js in the game's folder); kitesurfers.js puts it at the end of the lines.
// Frame of the wing: x across, y away from the rider, z where it flies; metres. a runs from tip to tip (-1 to 1), c from the front tube to the back edge (0 to 1).
import * as THREE from '../lib/three.module.min.js';
import {daylight,castShadow,PER_POINT} from './light.js';

// ---- to be tuned
export const WING={
  area:9,                          // m² the shape below stands for; the size set in the game scales it
  radius:3.15,arch:1.14,           // the bow it is bent to: radius (m) and half its angle (radians). Less arch: flatter and wider
  chord:{middle:1.72,tip:.86},     // from front to back. A wide tip that is cut off straight: squared wing tips
  sweep:1.06,                      // how far the tips lie behind the middle (m)
  belly:.15,                       // how deep the cloth is curved, as a share of the chord
  tube:{middle:.118,tip:.045},     // radius of the front tube
  struts:[-.50,0,.50],strut:.060,  // where the three struts sit (a) and their radius at the front
  bridle:{front:[.16,.56],at:.36,below:.95,back:[.38,.92],tip:.55},   // the short Y at the end of each line: its two ends, and how far from the wing it parts
  orange:'#f25c19',navy:'#131c2b',white:'#ffffff',
  roughness:{cloth:.58,tube:.50},
  glow:.30,                        // sun that comes through the cloth, seen from below (0 none)
  shadow:.95,                      // how dark its shadow is, 0 to 1
};
const {sin,cos,min,max,abs,PI,sqrt,sign}=Math,mix=(a,b,t)=>a+(b-a)*t,add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const K=WING,R=K.radius,chord=a=>mix(K.chord.middle,K.chord.tip,abs(a)**2.2),lead=a=>.78-K.sweep*abs(a)**2,tube=a=>mix(K.tube.middle,K.tube.tip,abs(a)**1.7);
/** the way out from the middle of the bow at a */
const out=a=>[sin(a*K.arch),cos(a*K.arch),0];
/** a point of the cloth */
export const at=(a,c)=>{const h=K.belly*chord(a)*2.6*c**.72*(1-c)*(1-.35*c)*(1-.45*a*a),q=out(a).map(v=>v*(R+h));return[q[0],q[1]-R,lead(a)-c*chord(a)]};
/** where the lines are tied: for each side the knot of the Y and its two ends on the wing. First the side at -x */
export const bridles=()=>{const B=K.bridle,low=a=>add(add(at(a,0),out(a),-tube(a)*1.7),[0,0,1],tube(a)*.2);
  return{front:[-1,1].map(s=>({knot:add(add(at(s*B.at,0),out(s*B.at*.5),-B.below),[0,0,1],-.30),ends:B.front.map(a=>low(s*a))})),
    back:[-1,1].map(s=>({knot:add(add(at(s,mix(...B.back,.5)),out(s*.75),-B.tip),[s*-.05,0,0]),ends:B.back.map(c=>at(s,c))}))}};
/** the whole wing as plain arrays. M: 0 cloth, 1 front tube, 2 strut */
export function buildKite(){const P=[],N=[],T=[],M=[],I=[],NA=48,NC=10,e=.004;
  for(let i=0;i<=NA;i++)for(let j=0;j<=NC;j++){const a=i/NA*2-1,c=(j/NC)**1.25,x=sub(at(min(1,a+e),c),at(max(-1,a-e),c)),z=sub(at(a,max(1e-4,c-e)),at(a,min(1,c+e)));P.push(...at(a,c));N.push(...unit(cross(z,x)));T.push(a*.5+.5,c);M.push(0)}
  for(let i=0;i<NA;i++)for(let j=0;j<NC;j++){const a=i*(NC+1)+j,b=a+NC+1;I.push(a,b,a+1,b,b+1,a+1)}
  const pipe=(line,r,code,m)=>{const b=P.length/3,n=line.length-1;line.forEach((o,i)=>{const d=unit(sub(line[min(n,i+1)],line[max(0,i-1)])),s=unit(cross(d,[.12,.2,1.01])),w=cross(d,s);for(let j=0;j<m;j++){const a=j/m*PI*2,q=add(s.map(v=>v*cos(a)),w,sin(a));P.push(...add(o,q,r(i/n)));N.push(...q);T.push(i/n,j/m);M.push(code)}});for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=b+i*m+j,c=b+i*m+(j+1)%m;I.push(a,c,c+m,a,c+m,a+m)}};
  // the front tube lies under the cloth's edge; both ends are closed
  const NT=40,F=Array.from({length:NT+1},(_,i)=>{const a=i/NT*2-1;return add(add(at(a,0),out(a),-tube(a)*.80),[0,0,1],tube(a)*.25)});
  pipe([F[0],...F,F[NT]],t=>{const i=t*(NT+2);return i<.5||i>NT+1.5?.002:tube(min(1,max(-1,(i-1)/NT*2-1)))},1,12);
  for(const a of K.struts)pipe([0,.08,.3,.55,.8,.95,.98].map(c=>add(at(a,c),out(a),-K.strut*(1-c*.55))),t=>t>=1?.003:K.strut*(1-.60*t),2,9);
  return{P,N,T,M,I}}

/** The print. Across: from tip to tip; down: from the front to the back edge */
const WIDE=1536,HIGH=384,PLAIN=16;
function art(){const c=document.createElement('canvas');c.width=WIDE+PLAIN;c.height=HIGH;const g=c.getContext('2d'),W=WIDE,H=HIGH,poly=(f,...p)=>{g.fillStyle=f;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()};
  g.fillStyle=K.orange;g.fillRect(0,0,W,H);
  for(const s of[0,1]){g.save();if(s){g.translate(W,0);g.scale(-1,1)}
    poly(K.navy,[0,0],[262,0],[196,H],[0,H]);                                        // the panels at the tip
    poly(K.white,[262,0],[290,0],[224,H],[196,H]);poly(K.white,[92,0],[100,0],[64,H],[56,H]);
    poly(K.navy,[W/2,H],[W/2,H*.86],[W*.36,H*.80],[290,H*.60],[224,H]);              // and along the back edge
    poly(K.white,[W/2,H*.86],[W/2,H*.835],[W*.36,H*.775],[293,H*.575],[290,H*.60],[W*.36,H*.80]);
    g.restore()}
  g.strokeStyle='#00000026';g.lineWidth=2;for(let x=0;x<W;x+=96){g.beginPath();g.moveTo(x,0);g.lineTo(x,H);g.stroke()}g.beginPath();g.moveTo(0,H*.42);g.lineTo(W,H*.42);g.stroke();   // seams
  for(const a of K.struts){const x=(a*.5+.5)*W;g.fillStyle='#00000030';g.fillRect(x-9,0,18,H)}
  g.fillStyle='#fff';g.fillRect(W,0,PLAIN,H);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;return t}

export function createKite(ctx){
  const q=buildKite(),n=q.M.length,g=new THREE.BufferGeometry(),uv=[],col=[],rm=[],navy=new THREE.Color(K.navy).toArray(),white=new THREE.Color(K.white).toArray(),A=(k,a,z)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),z));
  for(let i=0;i<n;i++){const k=q.M[i],t=q.T[i*2];uv.push(...(k?[(WIDE+PLAIN/2)/(WIDE+PLAIN),.5]:[min(.999,max(.001,t))*WIDE/(WIDE+PLAIN),q.T[i*2+1]]));col.push(...(k===0?[1,1,1]:k===1&&abs(abs(t*2-1)-.70)<.03?white:navy));rm.push(k?K.roughness.tube:K.roughness.cloth,0)}
  A('position',q.P,3);A('normal',q.N,3);A('uv',uv,2);A('color',col,3);A('aRM',rm,2);g.setIndex(q.I);
  const m=daylight(ctx,new THREE.MeshStandardMaterial({map:art(),vertexColors:true,roughness:1,metalness:1,side:THREE.DoubleSide}),{...PER_POINT,
    // against the sun the cloth shines a little: light that falls on its other side
    fglow:`{vec3 ng=normalize(cross(dFdx(vWorld),dFdy(vWorld)));float s=dot(ng,uSun),e=dot(ng,normalize(uCam-vWorld));if(s*e<0.)totalEmissiveRadiance+=diffuseColor.rgb*uSunC*cloudShade(vWorld.xz)*abs(s)*${K.glow.toFixed(2)};}`}),mesh=new THREE.Mesh(g,m);
  mesh.name='Kite_wing';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false;ctx.scene.add(mesh);const shade=castShadow(ctx,mesh,{dark:K.shadow,lift:.12});
  return{mesh,bridles:bridles(),/** height of the water or land where its shadow falls */set ground(y){shade.ground=y},get visible(){return mesh.visible},set visible(v){mesh.visible=v},triangles:q.I.length/3}}
