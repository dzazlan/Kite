// createKite(): the player's kite with an inflated front tube, three struts and a tight canopy.
// Its shape comes from world/data/kite.glb (made by tools/blender/build_kite.py from a detailed model); if that file is missing, the simpler bow built below flies instead. The print is drawn here, so colours are changed here.
// updateKiteAndLines(delta), at the end, moves wing and lines. In flight the wing is stiff. Only when it has no wind in it (bar out, crash, relaunch) does the cloth give way (limp).
// Frame of the wing: x across, y away from the rider, z where it flies; metres. a runs from tip to tip (-1 to 1), c from the front tube to the back edge (0 to 1).
import * as THREE from '../lib/three.module.min.js';
import {daylight,castShadow,place,PER_POINT} from './light.js';
import {GLTFLoader} from '../lib/GLTFLoader.js';
import {createFlight} from './flight.js';

// ---- to be tuned
export const WING={
  file:'kite.glb',scale:1.30,      // in world/data, and how large it is shown against its real size
  // from here to bridle: only for the simple bow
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
const {sin,cos,min,max,abs,PI}=Math,mix=(a,b,t)=>a+(b-a)*t,add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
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

/** The print. Across: from tip to tip; down: from the front to the back edge. Under it two strips: the front tube and the struts */
const WIDE=2048,HIGH=512,STRIP=16,ALL=HIGH+STRIP*2,TIP=.60;
function art(){const c=document.createElement('canvas');c.width=WIDE;c.height=ALL;const g=c.getContext('2d'),W=WIDE,H=HIGH,poly=(f,...p)=>{g.fillStyle=f;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()},X=a=>(a*.5+.5)*W;
  g.fillStyle=K.orange;g.fillRect(0,0,W,H);
  for(const s of[0,1]){g.save();if(s){g.translate(W,0);g.scale(-1,1)}const t=X(-TIP);
    poly(K.navy,[0,0],[t+34,0],[t-34,H],[0,H]);poly(K.white,[t+34,0],[t+66,0],[t-2,H],[t-34,H]);poly(K.orange,[t*.44,0],[t*.50,0],[t*.38,H],[t*.32,H]);   // the panels at the tip
    poly(K.navy,[W/2,H],[W/2,H*.90],[W*.40,H*.88],[t+20,H*.76],[t-2,H]);poly(K.white,[W/2,H*.90],[W/2,H*.875],[W*.40,H*.855],[t+22,H*.735],[t+20,H*.76],[W*.40,H*.88]);   // and along the back edge
    g.restore()}
  // the seams between the panels, the patches where the struts are sewn on, and the hem
  g.strokeStyle='#00000038';g.lineWidth=2.5;for(let i=-7;i<8;i++){const x=X(i/7.6);g.beginPath();g.moveTo(x,0);g.lineTo(W/2+(x-W/2)*.985,H);g.stroke()}g.fillStyle='#00000026';for(const a of[-.66,0,.66])g.fillRect(X(a)-7,0,14,H);g.fillStyle='#0b0f1a';g.fillRect(0,H-6,W,6);
  g.fillStyle=K.white;g.font='italic 900 190px Anton,Impact,"Arial Black",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('KITE',W/2-W*.095,H*.48,300);g.font='italic 800 44px "Arial Black",Arial,sans-serif';g.fillText('SHAVIYANI',W/2+W*.10,H*.45,280);g.fillStyle=K.navy;g.fillText('ATOLL',W/2+W*.10,H*.56,280);
  g.fillStyle=K.white;g.font='900 90px Anton,Impact,"Arial Black",sans-serif';for(const s of[-1,1])g.fillText('9',X(s*.70),H*.45);
  g.fillStyle=K.navy;g.fillRect(0,0,W,H*.075);   // the front edge is wrapped round the tube
  g.fillRect(0,H,W,STRIP*2);g.fillStyle=K.white;for(let i=-7;i<8;i++){g.fillRect(X(i/7.6)-5,0,10,H*.075);g.fillRect(X(i/7.6)-6,H,12,STRIP)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;return t}

/** the cloth without wind in it, for a point p of the wing at a (-1 to 1 from tip to tip) and c (0 front to 1 back). The same is in the shader, so that the knots stay on the wing */
export const limp=(p,a,c,L,T)=>{const o=unit([p[0],p[1],0]),in_=L*(.34*c**1.3*(1-a*a)+.05)+.11*max(0,T*a)*c*a*a;return[p[0]*(1-.17*L*a*a)-o[0]*in_,p[1]-o[1]*in_,p[2]-.10*L*c*a*a]};
const LIMP=`{float a=aAt.x,c=aAt.y,L=uLimp.x;vec2 o=normalize(transformed.xy+vec2(1e-5,0.));float into=L*(.34*pow(c,1.3)*(1.-a*a)+.05)+.11*max(0.,uLimp.z*a)*c*a*a;
  into+=uLimp.y*.045*smoothstep(.25,1.,c)*(1.-a*a*a*a)*(sin(a*19.+uLimp.w*17.)+.6*sin(a*31.-uLimp.w*23.));transformed=vec3(transformed.x*(1.-.17*L*a*a),transformed.y,transformed.z-.10*L*c*a*a)-vec3(o*into,0.);}`;

/** kite.glb as one mesh in plain arrays, and the places where the lines are tied */
async function load(ctx){const g=await new GLTFLoader().parseAsync(await ctx.bin(WING.file),''),P=[],N=[],T=[],M=[],I=[],at=n=>{const o=g.scene.getObjectByName(n);if(!o)throw Error(`${WING.file}: ${n} is missing`);return o};
  ['Canopy','LeadingEdge','Struts'].forEach((n,k)=>{const q=at(n).geometry,b=P.length/3;for(const v of q.attributes.position.array)P.push(v);for(const v of q.attributes.normal.array)N.push(v);for(const v of q.attributes.uv.array)T.push(v);for(let i=0;i<q.attributes.position.count;i++)M.push(k);for(const i of q.index.array)I.push(i+b)});
  const p=n=>at(n).position.toArray();return{P,N,T,M,I,ties:{front:['L','R'].map(s=>({knot:p('Front_'+s),ends:[1,2,3].map(i=>p(`Front_${s}${i}`))})),back:['L','R'].map(s=>({knot:add(p('Back_'+s),[0,-.42,0]),ends:[p('Back_'+s)]}))}}}

export async function createKite(ctx){let q;try{q=await load(ctx)}catch(e){console.warn('Kite',e);q=buildKite();q.ties=bridles()}
  const n=q.M.length,g=new THREE.BufferGeometry(),uv=[],col=[],rm=[],at=[],A=(k,a,z)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),z));
  for(let i=0;i<n;i++){const k=q.M[i],t=q.T[i*2],c=q.T[i*2+1];uv.push(min(.999,max(.001,t)),k?(HIGH+STRIP*(k-.5))/ALL:min(.995,max(.004,c))*HIGH/ALL);const f=.92-.10*(k===2?1:0);col.push(f,f,f);rm.push(k?K.roughness.tube:K.roughness.cloth,0);at.push(t*2-1,min(1,max(0,c)))}
  A('position',q.P,3);A('normal',q.N,3);A('uv',uv,2);A('color',col,3);A('aRM',rm,2);A('aAt',at,2);g.setIndex(q.I);const uLimp={value:new THREE.Vector4()};
  const m=daylight(ctx,new THREE.MeshStandardMaterial({map:art(),vertexColors:true,roughness:1,metalness:1,side:THREE.DoubleSide}),{...PER_POINT,uniforms:{uLimp},vhead:PER_POINT.vhead+'attribute vec2 aAt;uniform vec4 uLimp;varying vec2 vAt;',vmove:'vAt=aAt;if(uLimp.x+uLimp.y+abs(uLimp.z)>.002)'+LIMP,fhead:PER_POINT.fhead+'varying vec2 vAt;',
    // the writing can be read from both sides; and close by one sees the fine squares of the cloth
    fcolor:`if(vMapUv.y<${(HIGH/ALL).toFixed(4)}){if(gl_FrontFacing)diffuseColor.rgb=texture2D(map,vec2(1.-vMapUv.x,vMapUv.y)).rgb*vColor;vec2 r=abs(fract(vAt*vec2(170.,75.))-.5),w=fwidth(vAt*vec2(170.,75.));diffuseColor.rgb*=1.-.10*max(smoothstep(.40,.5,r.x)*(1.-min(1.,w.x*2.5)),smoothstep(.40,.5,r.y)*(1.-min(1.,w.y*2.5)));}`,
    // against the sun the cloth shines a little: light that falls on its other side
    fglow:`{vec3 ng=normalize(cross(dFdx(vWorld),dFdy(vWorld)));float s=dot(ng,uSun),e=dot(ng,normalize(uCam-vWorld));if(s*e<0.)totalEmissiveRadiance+=diffuseColor.rgb*uSunC*cloudShade(vWorld.xz)*abs(s)*${K.glow.toFixed(2)};}`}),mesh=new THREE.Mesh(g,m);
  mesh.name='Kite_wing';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false;ctx.scene.add(mesh);const shade=castShadow(ctx,mesh,{dark:K.shadow,lift:.12});
  const feet=[];for(let i=0;i<n;i+=7)if(q.M[i]===1)feet.push(q.P.slice(i*3,i*3+3));
  return{mesh,ties:q.ties,feet,/** height of the water or land where its shadow falls */set ground(y){shade.ground=y},/** limp and luff 0 to 1, twist -1 to 1 */cloth(l,f,t,time){uLimp.value.set(l,f,t,time%1000)},get visible(){return mesh.visible},set visible(v){mesh.visible=v},triangles:q.I.length/3}}

/**
 * The wing and its four lines together. now is filled by kitesurfers.js before each picture (what is in it: flight.js), then updateKiteAndLines(delta) moves everything.
 *   now also has: hand {F,p} and grip {F,p}, the frames of the bar and of the harness hook; swap 1 or -1: which wing tip each end of the bar is tied to; blow: where to the wind pushes a slack line; ground(x,y,z): height under its shadow
 */
export function createKiteRig(wing,rig){const flight=createFlight(wing.feet),now={},lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);let time=0;
  const tie=(k,F,p,S)=>b=>{const on=v=>add(add(add(p,F[0],v[0]*k),F[1],v[1]*k),F[2],v[2]*k),a=Math.sign(b.knot[0]),bend=(v,c)=>limp(v,a*min(1,abs(v[0])/1.7),c,S.limp,S.twist),far=b.ends.length>1?0:1;return{knot:on(far?add(bend(b.ends[0],1),sub(b.knot,b.ends[0])):bend(b.knot,0)),ends:b.ends.map(e=>on(bend(e,far)))}};
  return{now,flight,ends:null,updateKiteAndLines(delta){const q=now,k=q.size=Math.sqrt((q.area||9)/9)*WING.scale;time+=delta;const S=flight.step(delta,q);
    place(wing.mesh,S.F,S.p,k);wing.cloth(S.limp,S.luff,S.twist,time);wing.ground=q.ground(S.p);
    const on=tie(k,S.F,S.p,S),[A,B]=wing.ties.back.map(on),side=s=>{const t=(s*q.swap+1)/2;return{knot:lerp(A.knot,B.knot,t),ends:A.ends.map((e,i)=>lerp(e,B.ends[i],t))}};
    this.ends={front:wing.ties.front.map(on),back:[side(1),side(-1)]};
    // deep: 0 with the kite at the edge of the wind window, 1 well down the wind
    const from=rig.update({hand:q.hand,hook:q.grip,kite:this.ends}),deep=min(1,max(0,(q.D[0]*q.wind[0]+q.D[1]*q.wind[1]+q.D[2]*q.wind[2])/.62));
    this.lines=rig.own.updateLines(delta,this.ends,from,q.sheet,q.sheet<.12,q.force,q.down||q.free,{load:q.pull,deep,steer:q.steer,climb:q.part,pulled:q.pulled,free:q.free,blow:q.blow,length:q.line,sea:(x,z)=>q.water(x,z)+.06});return S}}}
