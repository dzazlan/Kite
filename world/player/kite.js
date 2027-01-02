// createKite(): the player's kite with an inflated front tube sewn in segments, three struts, a canopy cut in scallops at the back and a bridle with pulleys.
// Its shape is built here, and the print is drawn here, so both are changed here.
// updateKiteAndLines(delta), at the end, moves wing and lines. In flight the wing is stiff. Only when it has no wind in it (bar out, crash, relaunch) does the cloth give way (limp).
// Frame of the wing: x across, y away from the rider, z where it flies; metres. a runs from tip to tip (-1 to 1), c from the front tube to the back edge (0 to 1).
import * as THREE from '../lib/three.module.min.js';
import {daylight,castShadow,place,PER_POINT} from './light.js';
import {createFlight} from './flight.js';
import {logo} from './brand.js';

// ---- to be tuned
export const WING={
  scale:1.30,                     // how large it is shown against its real size
  area:9,                          // m² the shape below stands for; the size set in the game scales it
  radius:1.74,arch:1.98,           // the bow it is bent to: radius (m) and half its angle (radians)
  chord:{middle:1.55,tip:.56},     // from front to back
  sweep:.98,                       // how far the tips lie behind the middle (m)
  belly:.13,                       // how deep the cloth is curved, as a share of the chord
  scallop:.085,                    // how far the back edge is cut in between two struts
  tube:{middle:.132,tip:.050},     // radius of the front tube
  segments:12,                     // sewn pieces of the front tube: it bends at each seam
  struts:[-.50,0,.50],strut:.082,  // where the three struts sit (a) and their radius at the front
  bridle:{front:[.13,.40,.68],at:.38,below:.92,back:[.94]},   // front: a bridle of three legs to the front tube; back: straight into the tip. And how far from the wing they part
  blue:'#1463d8',sky:'#2f9bf0',deep:'#0a2a63',red:'#f23b2a',navy:'#0b1730',ink:'#081022',foam:'#8fe3ff',white:'#ffffff',
  roughness:{cloth:.50,tube:.40},
  glow:.62,                        // sun that comes through the cloth, seen from below (0 none)
  ribs:[-.50,0,.50],               // where the struts sit (a)
  puff:.085,                       // how far the wind pushes the cloth out between the struts (m)
  crease:1,                        // how deep the folds at seams, struts and front tube look (0 smooth as plastic)
  flutter:.011,                    // how far the back edge trembles in flight (m)
  shadow:.95,                      // how dark its shadow is, 0 to 1
};
const {sin,cos,min,max,abs,PI}=Math,mix=(a,b,t)=>a+(b-a)*t,add=(a,b,k=1)=>a.map((v,i)=>v+b[i]*k),sub=(a,b)=>a.map((v,i)=>v-b[i]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
const K=WING,R=K.radius,chord=a=>mix(K.chord.middle,K.chord.tip,abs(a)**2.6),lead=a=>.55-K.sweep*abs(a)**2.4,tube=a=>mix(K.tube.middle,K.tube.tip,abs(a)**1.5);
/** how far round the bow a is: flatter in the middle, curling down at the tips */
const round=a=>K.arch*(.72*a+.28*a*a*a);
/** the way out from the middle of the bow at a */
export const out=a=>[sin(round(a)),cos(round(a)),0];
/** 0 at the struts and tips, 1 half way between two of them */
const bay=a=>{const x=abs(a),r=K.struts[2];return x<r?sin(PI*x/r):sin(PI*min(1,(x-r)/(1-r)))};
/** a point of the cloth. Its back edge is cut in scallops between the struts */
export const at=(a,c)=>{const h=K.belly*chord(a)*2.6*c**.72*(1-c)*(1-.35*c)*(1-.45*a*a),q=out(a).map(v=>v*(R+h));return[q[0],q[1]-R,lead(a)-c*chord(a)*(1-K.scallop*bay(a)*c*c*c)]};
/** where the lines are tied: for each side the knot of the Y and its two ends on the wing. First the side at -x */
export const bridles=()=>{const B=K.bridle,low=a=>add(add(at(a,0),out(a),-tube(a)*1.7),[0,0,1],tube(a)*.2);
  return{front:[-1,1].map(s=>({knot:add(add(at(s*B.at,0),out(s*B.at*.5),-B.below),[0,0,1],-.30),ends:B.front.map(a=>low(s*a))})),
    back:[-1,1].map(s=>({knot:at(s,B.back[0]),ends:[]}))}};
/** how far the wind pushes the cloth out at a, c (m): nothing at the struts, the front tube and the tips, most in the middle of each bay */
export const puff=(a,c)=>{const[l,m,r]=K.ribs;if(a<=l||a>=r||c<=0)return 0;const t=a<m?(a-l)/(m-l):(a-m)/(r-m);return K.puff*sin(PI*t)**.8*min(1,c/.45)**.8*(1-.45*max(0,(c-.6)/.4))};
/** the whole wing as plain arrays. M: 0 cloth, 1 front tube, 2 strut */
export function buildKite(){const P=[],N=[],T=[],M=[],I=[],NA=72,NC=12,e=.004;
  for(let i=0;i<=NA;i++)for(let j=0;j<=NC;j++){const a=i/NA*2-1,c=(j/NC)**1.25,x=sub(at(min(1,a+e),c),at(max(-1,a-e),c)),z=sub(at(a,max(1e-4,c-e)),at(a,min(1,c+e)));P.push(...at(a,c));N.push(...unit(cross(z,x)));T.push(a*.5+.5,c);M.push(0)}
  for(let i=0;i<NA;i++)for(let j=0;j<NC;j++){const a=i*(NC+1)+j,b=a+NC+1;I.push(a,b,a+1,b,b+1,a+1)}
  const pipe=(line,r,code,m,u=i=>i)=>{const b=P.length/3,n=line.length-1;line.forEach((o,i)=>{const d=unit(sub(line[min(n,i+1)],line[max(0,i-1)])),s=unit(cross(d,[.12,.2,1.01])),w=cross(d,s);for(let j=0;j<m;j++){const a=j/m*PI*2,q=add(s.map(v=>v*cos(a)),w,sin(a));P.push(...add(o,q,r(i)));N.push(...q);T.push(u(i/n),j/m);M.push(code)}});for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=b+i*m+j,c=b+i*m+(j+1)%m;I.push(a,c,c+m,a,c+m,a+m)}};
  // the front tube: sewn from straight pieces, fat between the seams and drawn in at each. It lies under the cloth's edge, its ends closed
  const core=a=>add(add(at(a,0),out(a),-tube(a)*.80),[0,0,1],tube(a)*.25),S=K.segments,STEP=6,F=[],W=[],A=[];
  for(let k=0;k<S;k++){const a0=k/S*2-1,a1=(k+1)/S*2-1,p0=core(a0),p1=core(a1);for(let i=k?1:0;i<=STEP;i++){const t=i/STEP,a=mix(a0,a1,t),curve=core(a),flat=p0.map((v,q)=>mix(v,p1[q],t));
      F.push(curve.map((v,q)=>mix(v,flat[q],.45)));W.push(tube(a)*(i===0||i===STEP?.86:1+.035*sin(PI*t)));A.push(a)}}
  const n=F.length-1;pipe([F[0],...F,F[n]],i=>i===0||i===n+2?.002:W[i-1],1,12,t=>min(1,max(0,A[Math.round(min(n,max(0,t*(n+2)-1)))]*.5+.5)));
  for(const a of K.struts)pipe([0,.08,.2,.34,.5,.66,.8,.9,.95].map(c=>add(at(a,c),out(a),-K.strut*(1.14-c*.6))),i=>[1,1.04,1,.9,.8,.68,.52,.36,.04][i]*K.strut,2,10);
  return{P,N,T,M,I}}

/** the two designs to choose from (gear.js, KITE_LOOKS). tube: the front tube and its edge, thread: the thin line behind it, band: its bands, struts, ink: reinforcements */
export const LOOKS={
  teal:{tube:'#1d2730',thread:'#7ff0e6',band:'#37d6cf',struts:'#263440',ink:'#141b22',light:'#3fe0d8',body:'#14b3b8',low:'#0c8793',slate:'#2b3a47',dark:'#1a252f',foam:'#d9fffb'},
  blue:{tube:K.navy,thread:K.red,band:K.white,struts:'#eef3f6',ink:K.ink}};
/** Teal: a lagoon with three swells that run in from the back edge, each a little darker, and rise towards one side */
function swells(g,L,W,H){const f=g.createLinearGradient(0,0,0,H);f.addColorStop(0,L.light);f.addColorStop(.5,L.body);f.addColorStop(1,L.low);g.fillStyle=f;g.fillRect(0,0,W,H);
  const crest=(x,i)=>{const t=x/W;return H*(1.02-i*-.13-.62*(.28+.72*t*t*(3-2*t))-.085*Math.sin(t*PI*5.2+i*1.15)-.035*Math.sin(t*PI*11+i*2.1))};
  [[L.low,.55],[L.slate,1],[L.dark,1]].forEach(([c,o],i)=>{const line=()=>{g.beginPath();for(let x=-20;x<=W+20;x+=8)x<0?g.moveTo(x,crest(x,i)):g.lineTo(x,crest(x,i))};
    line();g.lineTo(W+20,H+20);g.lineTo(-20,H+20);g.closePath();g.globalAlpha=o;g.fillStyle=c;g.fill();g.globalAlpha=1;line();g.strokeStyle=i===1?L.foam:L.light;g.lineWidth=i===1?9:4;g.stroke()})}

/** The print. Across: from tip to tip; down: from the front to the back edge. Under it two strips: the front tube and the struts */
const WIDE=2048,HIGH=512,STRIP=16,ALL=HIGH+STRIP*2,TIP=.545,SEAMS=7.6;
export function art(size,look='teal'){const L=LOOKS[look]??LOOKS.teal;const c=document.createElement('canvas');c.width=WIDE;c.height=ALL;const g=c.getContext('2d'),W=WIDE,H=HIGH,poly=(f,...p)=>{g.fillStyle=f;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()},X=a=>(a*.5+.5)*W;
  if(L.body)swells(g,L,W,H);else{
  // the middle: a clear blue, light at the front tube and deep at the back edge
  const fade=g.createLinearGradient(0,0,0,H);fade.addColorStop(0,K.sky);fade.addColorStop(.45,K.blue);fade.addColorStop(1,K.deep);g.fillStyle=fade;g.fillRect(0,0,W,H);
  // dark tips with one thin white line beside them; nothing else but the logo in one bay and the size, small, in the other
  for(const s of[0,1]){g.save();if(s){g.translate(W,0);g.scale(-1,1)}const t=X(-TIP);poly(K.navy,[0,0],[t+70,0],[t-70,H],[0,H]);poly(K.white,[t+82,0],[t+96,0],[t-44,H],[t-58,H]);g.restore()}
  }
  logo(g,X(-.25),H*(L.body?.44:.49),H*(L.body?.70:.76));
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=K.white;g.font='400 46px Anton,Impact,"Arial Black",sans-serif';g.fillText(size+' m\u00b2',X(.25),H*(L.body?.34:.70),200);
  // the inflation valve by the middle strut, and reinforcements where the tips take the knocks
  g.fillStyle=L.ink;g.beginPath();g.arc(X(.035),H*.10,13,0,7);g.fill();g.fillStyle=L.thread;g.beginPath();g.arc(X(.035),H*.10,6,0,7);g.fill();
  for(const x of[0,W]){const d=x?-1:1;poly(L.ink,[x,0],[x+d*56,0],[x,H*.34]);poly(L.ink,[x,H],[x+d*56,H],[x,H*.66])}
  // cloth is never one even colour: each panel is a little lighter or darker than the next
  for(let i=-8;i<8;i++){g.fillStyle=i&1?'#ffffff0d':'#0000000b';g.fillRect(X(i/SEAMS),0,W/2/SEAMS,H)}
  // the seams, sewn twice, the patches over the struts and the hem
  for(let i=-7;i<8;i++){const x=X(i/SEAMS);g.fillStyle='#00000030';g.fillRect(x-4,0,8,H);g.strokeStyle='#ffffff40';g.lineWidth=1.2;g.setLineDash([7,5]);for(const d of[-2.4,2.4]){g.beginPath();g.moveTo(x+d,0);g.lineTo(x+d,H);g.stroke()}g.setLineDash([])}
  for(const a of K.ribs){g.fillStyle=L.ink;g.fillRect(X(a)-9,0,18,H);g.beginPath();g.moveTo(X(a)-34,H);g.lineTo(X(a),H*.86);g.lineTo(X(a)+34,H);g.fill()}g.fillStyle=L.ink;g.fillRect(0,H-8,W,8);
  g.fillStyle=L.tube;g.fillRect(0,0,W,H*.06);g.fillStyle=L.thread;g.fillRect(0,H*.06,W,3);   // the front edge is wrapped round the tube
  // the front tube with its white bands, and the struts: white, dark at both ends
  g.fillStyle=L.tube;g.fillRect(0,H,W,STRIP);g.fillStyle=L.struts;g.fillRect(0,H+STRIP,W,STRIP);g.fillStyle=L.band;for(let i=-7;i<8;i++){g.fillRect(X(i/SEAMS)-4,0,8,H*.06);g.fillRect(X(i/SEAMS)-5,H,10,STRIP)}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;return t}

/** the cloth without wind in it, for a point p of the wing at a (-1 to 1 from tip to tip) and c (0 front to 1 back). The same is in the shader, so that the knots stay on the wing */
export const limp=(p,a,c,L,T)=>{const o=unit([p[0],p[1],0]),in_=L*(.34*c**1.3*(1-a*a)+.05)+.11*max(0,T*a)*c*a*a;return[p[0]*(1-.17*L*a*a)-o[0]*in_,p[1]-o[1]*in_,p[2]-.10*L*c*a*a]};
const LIMP=`{float a=aAt.x,c=aAt.y,L=uLimp.x;vec2 o=normalize(transformed.xy+vec2(1e-5,0.));float into=L*(.34*pow(c,1.3)*(1.-a*a)+.05)+.11*max(0.,uLimp.z*a)*c*a*a;
  into+=uLimp.y*.045*smoothstep(.25,1.,c)*(1.-a*a*a*a)*(sin(a*19.+uLimp.w*17.)+.6*sin(a*31.-uLimp.w*23.));transformed=vec3(transformed.x*(1.-.17*L*a*a),transformed.y,transformed.z-.10*L*c*a*a)-vec3(o*into,0.);}`;

/**
 * Folds, drawn by the light only (no more points): cloth that is pulled tight at its seams, along the struts and round the front tube, and a tube that is pinched where it is sewn.
 * folds bends the normal by the slope of the cloth in a and c; through is how much sun a place lets pass: none where a tube lies behind it, less where it is sewn double.
 */
const FOLDS=`varying vec2 vAt;varying float vPart;varying vec3 vOut;
float rib(float a){return min(abs(a),abs(abs(a)-${K.ribs[2].toFixed(3)}));}
float through(){float r=rib(vAt.x),s=abs(fract(vAt.x*${SEAMS.toFixed(1)}+.5)-.5);return smoothstep(.012,.024,r)*smoothstep(.035,.075,vAt.y)*(.72+.28*smoothstep(.015,.05,s))*(1.-.6*smoothstep(.975,.99,vAt.y));}
vec3 folds(vec3 n,vec3 p){vec3 px=dFdx(p),py=dFdy(p);vec2 ax=dFdx(vAt),ay=dFdy(vAt);float det=ax.x*ay.y-ax.y*ay.x;if(abs(det)<1e-12)return n;
  vec3 A=normalize((px*ay.y-py*ax.y)/det),C=normalize((py*ax.x-px*ay.x)/det);float a=vAt.x,c=vAt.y,far=1./(1.+dot(p,p)*.0009),s=fract(a*${SEAMS.toFixed(1)}+.5)-.5,d=abs(s),side=s<0.?-1.:1.,sa=0.,sc=0.;
  if(vPart<${(HIGH/ALL).toFixed(4)}){float wide=1.-abs(a)*.5,r=rib(a),rs=abs(a)<.32?sign(a):sign(a)*sign(abs(a)-${K.ribs[2].toFixed(3)});
    sa+=side*.20*exp(-d*13.)+rs*.34*exp(-r*30.);                                                                      // full between the seams, pulled down at them
    sa+=.17*sin(a*97.+c*5.+sin(a*23.)*2.)*exp(-c*7.)+.10*rs*sin(c*46.+r*60.)*exp(-r*22.);                             // short folds behind the front tube and beside the struts
    sa+=.10*sin(a*61.+sin(c*9.)*1.4)*smoothstep(.70,1.,c);sc+=.07*sin(c*31.+a*13.)*wide*smoothstep(.55,.95,c)+.05*sin(a*19.+c*11.);}
  else{sa+=side*.30*exp(-d*22.)+.10*side*sin(d*150.)*exp(-d*16.);}
  float up=dot(n,vOut)<0.?-1.:1.;return normalize(n-(A*sa+C*sc)*up*far*${K.crease.toFixed(2)});}`;

export async function createKite(ctx){const q=buildKite();q.ties=bridles();
  const n=q.M.length,g=new THREE.BufferGeometry(),uv=[],col=[],rm=[],at=[],A=(k,a,z)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),z));
  for(let i=0;i<n;i++){const k=q.M[i],t=q.T[i*2],c=q.T[i*2+1];if(!k){const o=out(t*2-1),d=puff(t*2-1,c);q.P[i*3]+=o[0]*d;q.P[i*3+1]+=o[1]*d}uv.push(min(.999,max(.001,t)),k?(HIGH+STRIP*(k-.5))/ALL:min(.995,max(.004,c))*HIGH/ALL);const f=.92-.10*(k===2?1:0);col.push(f,f,f);rm.push(k?K.roughness.tube:K.roughness.cloth,0);at.push(t*2-1,min(1,max(0,c)))}
  A('position',q.P,3);A('normal',q.N,3);A('uv',uv,2);A('color',col,3);A('aRM',rm,2);A('aAt',at,2);g.setIndex(q.I);const uLimp={value:new THREE.Vector4()};
  const m=daylight(ctx,new THREE.MeshStandardMaterial({map:art(9),vertexColors:true,roughness:1,metalness:1,side:THREE.DoubleSide}),{...PER_POINT,uniforms:{uLimp},vhead:PER_POINT.vhead+'attribute vec2 aAt;uniform vec4 uLimp;varying vec2 vAt;varying float vPart;varying vec3 vOut;',vmove:`vAt=aAt;vPart=uv.y;vOut=normalMatrix*vec3(normalize(position.xy+vec2(1e-5,0.)),0.);if(uLimp.x+uLimp.y+abs(uLimp.z)>.002)${LIMP}transformed+=vec3(normalize(position.xy+vec2(1e-5,0.)),0.)*${K.flutter}*smoothstep(.72,1.,aAt.y)*(sin(aAt.x*41.-uLimp.w*31.)+.7*sin(aAt.x*67.+uLimp.w*43.));`,fhead:PER_POINT.fhead+FOLDS,
    fnormal:`normal=folds(normal,-vViewPosition);`,
    // the writing can be read from both sides; and close by one sees the fine squares of the cloth
    fcolor:`if(vMapUv.y<${(HIGH/ALL).toFixed(4)}){if(gl_FrontFacing)diffuseColor.rgb=texture2D(map,vec2(1.-vMapUv.x,vMapUv.y)).rgb*vColor;vec2 r=abs(fract(vAt*vec2(170.,75.))-.5),w=fwidth(vAt*vec2(170.,75.));diffuseColor.rgb*=1.-.10*max(smoothstep(.40,.5,r.x)*(1.-min(1.,w.x*2.5)),smoothstep(.40,.5,r.y)*(1.-min(1.,w.y*2.5)));}`,
    // against the sun the cloth shines a little: light that falls on its other side
    fglow:`{vec3 ng=normalize(cross(dFdx(vWorld),dFdy(vWorld)));float s=dot(ng,uSun),e=dot(ng,normalize(uCam-vWorld));if(s*e<0.)totalEmissiveRadiance+=diffuseColor.rgb*uSunC*cloudShade(vWorld.xz)*abs(s)*${K.glow.toFixed(2)}*vec3(1.12,.95,.80)*(vPart<${(HIGH/ALL).toFixed(4)}?through():0.);}`}),mesh=new THREE.Mesh(g,m);
  mesh.name='Kite_wing';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false;ctx.scene.add(mesh);const shade=castShadow(ctx,mesh,{dark:K.shadow,lift:.12});
  const feet=[];for(let i=0;i<n;i+=7)if(q.M[i]===1)feet.push(q.P.slice(i*3,i*3+3));
  let painted=9,look='teal';const paint=()=>{m.map.dispose();m.map=art(painted,look)};return{mesh,ties:q.ties,feet,/** the size (m²) that is printed on it */size(v){v=Math.round(v);if(v!==painted){painted=v;paint()}},/** its design, see LOOKS */look(v){if(v!==look&&LOOKS[v]){look=v;paint()}},/** height of the water or land where its shadow falls */set ground(y){shade.ground=y},/** limp and luff 0 to 1, twist -1 to 1 */cloth(l,f,t,time){uLimp.value.set(l,f,t,time%1000)},get visible(){return mesh.visible},set visible(v){mesh.visible=v},triangles:q.I.length/3}}

/**
 * The wing and its four lines together. now is filled by kitesurfers.js before each picture (what is in it: flight.js), then updateKiteAndLines(delta) moves everything.
 *   now also has: hand {F,p} and grip {F,p}, the frames of the bar and of the harness hook; swap 1 or -1: which wing tip each end of the bar is tied to; blow: where to the wind pushes a slack line; ground(x,y,z): height under its shadow
 */
export function createKiteRig(wing,rig){const flight=createFlight(wing.feet),now={},lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);let time=0;
  const tie=(k,F,p,S)=>b=>{const on=v=>add(add(add(p,F[0],v[0]*k),F[1],v[1]*k),F[2],v[2]*k),a=Math.sign(b.knot[0]),bend=(v,c)=>limp(v,a*min(1,abs(v[0])/1.7),c,S.limp,S.twist),far=b.ends.length?0:1;return{knot:on(bend(b.knot,far)),ends:b.ends.map(e=>on(bend(e,far)))}};
  return{now,flight,mesh:wing.mesh,ends:null,updateKiteAndLines(delta){const q=now,k=q.size=Math.sqrt((q.area||9)/9)*WING.scale;time+=delta;wing.size(q.area||9);const S=flight.step(delta,q);
    place(wing.mesh,S.F,S.p,k);wing.cloth(S.limp,S.luff,S.twist,time);wing.ground=q.ground(S.p);
    const on=tie(k,S.F,S.p,S),[A,B]=wing.ties.back.map(on),side=s=>{const t=(s*q.swap+1)/2;return{knot:lerp(A.knot,B.knot,t),ends:A.ends.map((e,i)=>lerp(e,B.ends[i],t))}};
    this.ends={front:wing.ties.front.map(on),back:[side(1),side(-1)]};
    // the front bridle runs through a pulley: its knot goes where the line pulls it, so the legs change their shape as the wing turns, and tremble when the bar is out
    this.ends.front.forEach((f,i)=>{const c=[0,1,2].map(n=>f.ends.reduce((a,e)=>a+e[n],0)/f.ends.length),d=sub(f.knot,c),l=Math.hypot(...d),to=unit(sub(q.hook,c)),shake=(.02+.07*(1-Math.min(1,q.sheet*1.6))+.12*(q.slack||0))*k;
      f.knot=c.map((v,n)=>v+(d[n]*.4+to[n]*l*.6)+shake*Math.sin(time*(7+n*2.3)+i*2+n))});
    // deep: 0 with the kite at the edge of the wind window, 1 well down the wind
    const from=rig.update({hand:q.hand,hook:q.grip,kite:this.ends,coil:q.coil}),deep=min(1,max(0,(q.D[0]*q.wind[0]+q.D[1]*q.wind[1]+q.D[2]*q.wind[2])/.62));
    this.lines=rig.own.updateLines(delta,this.ends,from,q.sheet,q.sheet<.12,q.force,q.down||q.free,{load:q.pull,deep,steer:q.steer,climb:q.part,pulled:q.pulled,slack:q.slack,coil:q.coil,free:q.free,blow:q.blow,length:q.line,sea:(x,z)=>q.water(x,z)+.06});return S}}}
