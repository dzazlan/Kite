// createBoard(): the twin tip, 138 by 41 cm. Both ends are alike, so it is ridden to either side without being turned round.
// Continuous rocker, bevelled and rounded rails, a hollow underside, two contoured pads with straps, a grab handle and four fins.
// Frame of the board: x along it, y up, z towards the toes; metres. The origin is the middle of the underside.
import * as THREE from '../lib/three.module.min.js';
import {daylight,castShadow,PER_POINT} from './light.js';
import {logo} from './brand.js';

// ---- to be tuned
export const BOARD={
  length:1.38,width:.41,     // metres. The straps stay where his feet are
  rocker:.050,               // how much higher the tips are than the middle
  corners:.34,               // how much narrower the very end is: 0 a rectangle, 1 a point
  orange:'#f25c19',navy:'#131c2b',white:'#ffffff',under:'#f4f8fb',underBlue:'#c5e1f0',
  roughness:{deck:.24,pads:.86,straps:.80,fins:.30,screws:.30},
};
const {abs,min,max,sin,cos,PI,sign,hypot}=Math,L=BOARD.length/2,W=BOARD.width/2;
/** half the width, and the height of the deck, at x metres from the middle */
export const half=x=>{const t=min(1,abs(x)/L),c=max(0,(t-.84)/.16);return W*(1-.15*t**2.2)*(1-BOARD.corners*c**2.7)},deck=x=>.0175+BOARD.rocker*(x/L)**2;
/** both ends are cut in a shallow crescent */
const notch=(x,z)=>x-sign(x)*.032*max(0,1-(z/half(x))**2)*max(0,(abs(x)/L-.86)/.14)**2;
const thick=x=>.0135-.0060*(abs(x)/L)**1.5;
/** all of it as plain arrays */
export function buildBoard(){const P=[],N=[],M=[],I=[];
  const grid=(a,b,at,code,flip=false)=>{const o=P.length/3,q=[];for(let i=0;i<=a;i++)for(let j=0;j<=b;j++)q.push(at(i/a,j/b));for(const p of q){P.push(...p);M.push(code)}const n=q.map(()=>[0,0,0]);
    for(let i=0;i<a;i++)for(let j=0;j<b;j++){const k=i*(b+1)+j,T=[k,k+1,k+b+2,k,k+b+2,k+b+1];for(let t=0;t<6;t+=3){let[x,y,z]=[T[t],T[t+1],T[t+2]];if(flip)[y,z]=[z,y];const A=q[x],B=q[y],C=q[z],u=B.map((v,m)=>v-A[m]),w=C.map((v,m)=>v-A[m]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];if(hypot(...c)<1e-12)continue;for(const v of[x,y,z])for(let m=0;m<3;m++)n[v][m]+=c[m];I.push(o+x,o+y,o+z)}}
    // where a grid closes on itself its seam is one edge, not two
    for(let i=0;i<=a;i++){const x=i*(b+1),y=x+b;if(hypot(...q[x].map((v,m)=>v-q[y][m]))<1e-6)for(let m=0;m<3;m++)n[x][m]=n[y][m]=n[x][m]+n[y][m]}
    for(const v of n){const l=hypot(...v)||1;N.push(...v.map(c=>c/l))}};
  // the hull: a ring round the section at each place along it. Deck, bevel, rail, underside with its hollow
  const ring=(x,v)=>{const w=half(x),y=deck(x),h=thick(x),D=[[-1,-.42],[-.93,-.10],[-.80,-.005],[-.4,.05],[0,.10],[.4,.05],[.80,-.005],[.93,-.10],[1,-.42],[.985,-.80],[.94,-1],[.5,-.84],[0,-.72],[-.5,-.84],[-.94,-1],[-.985,-.80],[-1,-.42]],k=v*(D.length-1),i=min(D.length-2,Math.floor(k)),f=k-i;const z=(D[i][0]*(1-f)+D[i+1][0]*f)*w;return[notch(x,z),y+(D[i][1]*(1-f)+D[i+1][1]*f)*h,z]};
  const X=s=>{const t=s*2-1;return L*sign(t)*(1-(1-abs(t))**1.35)};
  grid(40,8,(s,v)=>ring(X(s),v*.5),0);grid(40,8,(s,v)=>ring(X(s),.5+v*.5),5);   // deck, then underside: each has its own print
  for(const g of[1,-1])grid(1,16,(s,v)=>{const q=ring(g*L,v);return[notch(g*L,q[2]*s)+g*.0035*(1-s),q[1]*s+(deck(L)-thick(L)*.45)*(1-s),q[2]*s]},6,g>0);
  // pads: a moulded block with a raised heel and a bar under the toes; the straps go over the instep
  for(const g of[1,-1]){const a=g*.21,c=cos(a),s=sin(a),C=[g*.25,0,0],to=(x,y,z)=>{const X=C[0]+x*c+z*s,Z=C[2]-x*s+z*c;return[X,y+deck(X)-.0175,Z]},K=.0175;
    grid(12,16,(u,v)=>{const x=(u*2-1),z=(v*2-1),q=max(abs(x),abs(z),1e-4),r=(abs(x)**5+abs(z)**5+1e-20)**(-1/5)*q,e=min(1,(1-q)/.10),h=.0165*Math.sqrt(1-(1-e)**2)+(e>=1?.0055*Math.exp(-(((z+.82)/.16)**2))+.004*Math.exp(-(((z-.52)/.10)**2)):0);return to(x*r*.074*(1-.10*z*z),K-.002+h,z*r*.137+.018)},1);
    for(const[w,lift,x0,code]of[[.074,0,.080,2],[.040,.0065,.084,2]])grid(14,4,(u,v)=>{const t=(u*2-1),z=(v*2-1),e=Math.sqrt(max(0,1-z**6))*.0055,ar=1-abs(t)**2.6;return to(t*x0*(1-.05*z),K+.004+(.088+lift+.008*z*-1)*ar+e,.040+z*w/2+.012*ar)},code);
    for(const x of[-1,1])for(const z of[-.022,.022])grid(10,3,(u,v)=>{const f=u*2*PI;return to(x*.086+cos(f)*.0065*(1-v**3),K+.0022*(1-(v>.6?.4*(v-.6):0)),.040+z+sin(f)*.0065*(1-v**3))},4)}
  // the handle in the middle, large enough for a wet hand
  grid(14,8,(u,v)=>{const t=u*2-1,f=v*2*PI;return[.0135*cos(f)*(1.25-.25*t*t),.0175+.006+.040*(1-t**4)+.0062*sin(f),t*.092]},2);
  for(const z of[-1,1])grid(8,2,(u,v)=>{const f=u*2*PI;return[cos(f)*.018*(1-v**3),.0175+.0050,z*.090+sin(f)*.013*(1-v**3)]},2);
  // fins under the four corners
  for(const g of[1,-1])for(const z of[1,-1])grid(12,8,(u,v)=>{const f=u*2*PI,d=v,ch=.062*(1-.62*d*d),x=g*(.580-.052*d*d)+cos(f)*ch*(d>=1?.0:1),y=deck(.585)-thick(.585)*.8-.056*Math.sin(min(1,d)*PI/2);return[x,y,z*(.128)+sin(f)*.0032*(1-d*.7)]},3,true);
  return{P,N,M,I}}
/** What is printed on it. Upper half of the picture: the deck; lower half: the underside. A strip at the right keeps plain colours for everything else */
const WIDE=1024,HIGH=608,PLAIN=16;
export function art(look){const c=document.createElement('canvas');c.width=WIDE+PLAIN;c.height=HIGH;const g=c.getContext('2d'),B={...BOARD,...look&&{orange:look.deck,navy:look.dark,under:look.under,underBlue:look.tint}},h=HIGH/2,poly=(f,...p)=>{g.fillStyle=f;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()};
  // the deck: one colour, the logo before the front strap and the size, small, behind the back one
  g.fillStyle=B.orange;g.fillRect(0,0,WIDE,h);
  // two tones: dark tips and a dark line along each rail, so that its angle on the water can be read
  for(const[x,d]of[[0,1],[WIDE,-1]]){poly(B.navy,[x,0],[x+d*205,0],[x+d*120,h],[x,h]);poly(B.white,[x+d*205,0],[x+d*222,0],[x+d*137,h],[x+d*120,h])}
  g.fillStyle=B.navy;g.fillRect(0,0,WIDE,24);g.fillRect(0,h-24,WIDE,24);
  g.save();g.translate(WIDE-128,h/2);g.rotate(PI/2);logo(g,0,0,190);g.restore();
  g.save();g.translate(104,h/2);g.rotate(PI/2);g.fillStyle=B.white;g.textAlign='center';g.textBaseline='middle';g.font='400 24px Anton,Impact,"Arial Black",sans-serif';g.fillText(look?.size||'138 x 41',0,0);g.restore();
  g.fillStyle='#0b0f16';g.fillRect(0,0,WIDE,5);g.fillRect(0,h-5,WIDE,5);   // the rails
  // the underside: dark, with the logo large in the middle
  g.save();g.translate(0,h);g.fillStyle=B.navy;g.fillRect(0,0,WIDE,h);g.save();g.translate(WIDE/2,h/2);g.rotate(PI/2);logo(g,0,0,h*.92);g.restore();g.fillStyle='#0b0f16';g.fillRect(0,0,WIDE,5);g.fillRect(0,h-5,WIDE,5);g.restore();
  g.fillStyle='#fff';g.fillRect(WIDE,0,PLAIN,HIGH);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;return t}
/** colour and [roughness, metalness] of the parts by their number: 0 deck, 1 pad, 2 strap and handle, 3 fin, 4 screw, 5 underside, 6 the two ends */
const PARTS=()=>{const R=BOARD.roughness;return{0:['#ffffff',R.deck,0],1:['#141619',R.pads,0],2:['#0e1013',R.straps,0],3:[BOARD.navy,R.fins,0],4:['#a9adb2',R.screws,1],5:['#ffffff',R.deck,0],6:['#0b0f16',R.deck,0]}};

export function createBoard(ctx){
  const b=buildBoard(),g=new THREE.BufferGeometry(),n=b.M.length,uv=new Float32Array(n*2),col=new Float32Array(n*3),rm=new Float32Array(n*2),look=PARTS(),c=new THREE.Color(),A=(k,a,z)=>g.setAttribute(k,new THREE.BufferAttribute(a,z));
  for(let i=0;i<n;i++){const k=b.M[i],x=b.P[i*3]/(2*L)+.5,z=min(.995,max(.005,b.P[i*3+2]/(2*W)+.5)),u=min(.998,max(.002,x))*WIDE/(WIDE+PLAIN);uv.set(k===0?[u,z*.5]:k===5?[u,1-z*.5]:[(WIDE+PLAIN/2)/(WIDE+PLAIN),.5],i*2);
    const[hex,r,m]=look[k];c.set(hex);if(k===1&&b.N[i*3+1]>.7&&b.P[i*3+2]<-.075)c.multiplyScalar(1.9);col.set([c.r,c.g,c.b],i*3);rm.set([r,m],i*2)}
  A('position',new Float32Array(b.P),3);A('normal',new Float32Array(b.N),3);A('uv',uv,2);A('color',col,3);A('aRM',rm,2);g.setIndex(b.I);
  const m=daylight(ctx,new THREE.MeshStandardMaterial({map:art(),vertexColors:true,roughness:1,metalness:1,side:THREE.DoubleSide}),{...PER_POINT,fglow:'{float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);totalEmissiveRadiance+=mix(uHor,uZen,.45)*rim*.22;}'}),mesh=new THREE.Mesh(g,m);
  mesh.name='Kite_board';mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.visible=false;ctx.scene.add(mesh);const shade=castShadow(ctx,mesh);
  return{mesh,/** another print: {deck, dark, under, tint, name, size}, see gear.js */paint(look){m.map.dispose();m.map=art(look)},/** height of the water under it */set ground(y){shade.ground=y},get visible(){return mesh.visible},set visible(v){mesh.visible=v},triangles:b.I.length/3}}
