// The player's twin tip, 138 by 41 cm: rockered, with bevelled and rounded rails, a hollow under it, two foot pads with straps, a grab handle, four fins and its own print on deck and underside.
// It is built in the frame of the board that kitesurfers.js moves (bone 18): x along it, y up, z to the toes. Metres. aM: 0 board, 1 pad, 2 strap, 3 fin, 4 screw.
import * as THREE from './lib/three.module.min.js';
const {abs,min,max,sin,cos,PI,sign,hypot}=Math,L=.69,W=.205;
/** half the width, and the height of the deck, at x metres from the middle */
export const half=x=>{const t=min(1,abs(x)/L),c=max(0,(t-.80)/.20);return W*(1-.13*t**2.4)*(1-.62*c**2.7)},deck=x=>.0175+.050*(x/L)**2;
const thick=x=>.0135-.0060*(abs(x)/L)**1.5;
/** all of it as plain arrays */
export function buildBoard(){const P=[],N=[],M=[],I=[];
  const grid=(a,b,at,code,flip=false)=>{const o=P.length/3,q=[];for(let i=0;i<=a;i++)for(let j=0;j<=b;j++)q.push(at(i/a,j/b));for(const p of q){P.push(...p);M.push(code)}const n=q.map(()=>[0,0,0]);
    for(let i=0;i<a;i++)for(let j=0;j<b;j++){const k=i*(b+1)+j,T=[k,k+1,k+b+2,k,k+b+2,k+b+1];for(let t=0;t<6;t+=3){let[x,y,z]=[T[t],T[t+1],T[t+2]];if(flip)[y,z]=[z,y];const A=q[x],B=q[y],C=q[z],u=B.map((v,m)=>v-A[m]),w=C.map((v,m)=>v-A[m]),c=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];if(hypot(...c)<1e-12)continue;for(const v of[x,y,z])for(let m=0;m<3;m++)n[v][m]+=c[m];I.push(o+x,o+y,o+z)}}
    // where a grid closes on itself its seam is one edge, not two
    for(let i=0;i<=a;i++){const x=i*(b+1),y=x+b;if(hypot(...q[x].map((v,m)=>v-q[y][m]))<1e-6)for(let m=0;m<3;m++)n[x][m]=n[y][m]=n[x][m]+n[y][m]}
    for(const v of n){const l=hypot(...v)||1;N.push(...v.map(c=>c/l))}};
  // the hull: a ring round the section at each place along it. Deck, bevel, rail, underside with its hollow
  const ring=(x,v)=>{const w=half(x),y=deck(x),h=thick(x),D=[[-1,-.42],[-.93,-.10],[-.80,-.005],[-.4,.05],[0,.10],[.4,.05],[.80,-.005],[.93,-.10],[1,-.42],[.985,-.80],[.94,-1],[.5,-.84],[0,-.72],[-.5,-.84],[-.94,-1],[-.985,-.80],[-1,-.42]],k=v*(D.length-1),i=min(D.length-2,Math.floor(k)),f=k-i;return[x,y+(D[i][1]*(1-f)+D[i+1][1]*f)*h,(D[i][0]*(1-f)+D[i+1][0]*f)*w]};
  const X=s=>{const t=s*2-1;return L*sign(t)*(1-(1-abs(t))**1.35)};
  grid(56,32,(s,v)=>ring(X(s),v),0);
  for(const g of[1,-1])grid(1,32,(s,v)=>{const q=ring(g*L,v);return[g*(L+.0035*(1-s)),q[1]*s+(deck(L)-thick(L)*.45)*(1-s),q[2]*s]},0,g>0);
  // pads: a moulded block with a raised heel and a bar under the toes; the straps go over the instep
  for(const g of[1,-1]){const a=g*.21,c=cos(a),s=sin(a),C=[g*.25,0,0],to=(x,y,z)=>{const X=C[0]+x*c+z*s,Z=C[2]-x*s+z*c;return[X,y+deck(X)-.0175,Z]},K=.0175;
    grid(16,20,(u,v)=>{const x=(u*2-1),z=(v*2-1),q=max(abs(x),abs(z),1e-4),r=(abs(x)**5+abs(z)**5+1e-20)**(-1/5)*q,e=min(1,(1-q)/.10),h=.0165*Math.sqrt(1-(1-e)**2)+(e>=1?.0055*Math.exp(-(((z+.82)/.16)**2))+.004*Math.exp(-(((z-.52)/.10)**2)):0);return to(x*r*.074*(1-.10*z*z),K-.002+h,z*r*.137+.018)},1);
    for(const[w,lift,x0,code]of[[.074,0,.080,2],[.040,.0065,.084,5]])grid(20,6,(u,v)=>{const t=(u*2-1),z=(v*2-1),e=Math.sqrt(max(0,1-z**6))*.0055,ar=1-abs(t)**2.6;return to(t*x0*(1-.05*z),K+.004+(.088+lift+.008*z*-1)*ar+e,.040+z*w/2+.012*ar)},code);
    for(const x of[-1,1])for(const z of[-.022,.022])grid(10,3,(u,v)=>{const f=u*2*PI;return to(x*.086+cos(f)*.0065*(1-v**3),K+.0022*(1-(v>.6?.4*(v-.6):0)),.040+z+sin(f)*.0065*(1-v**3))},4)}
  // the handle
  grid(14,8,(u,v)=>{const t=u*2-1,f=v*2*PI;return[.0085*cos(f)*(1.2-.2*t*t),.0175+.004+.028*(1-t**4)+.0042*sin(f),t*.068]},2);
  for(const z of[-1,1])grid(10,3,(u,v)=>{const f=u*2*PI;return[cos(f)*.0065*(1-v**3),.0175+.0050,z*.066+sin(f)*.0065*(1-v**3)]},4);
  // fins under the four corners
  for(const g of[1,-1])for(const z of[1,-1])grid(12,8,(u,v)=>{const f=u*2*PI,d=v,ch=.044*(1-.55*d*d),x=g*(.585-.020*d)+cos(f)*ch*(d>=1?.0:1),y=deck(.585)-thick(.585)*.8-.042*Math.sin(min(1,d)*PI/2);return[x,y,z*(.128)+sin(f)*.0032*(1-d*.7)]},3,true);
  return{P,N,M,I}}
/** what is printed on it: the deck above, the underside below, drawn once */
function art(){const w=1024,h=608,c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),coral='#f0592b',aqua='#25c4bd',dark='#0d1520',ivory='#efe9da',gold='#d9a52b',red='#b3261b';
  const poly=(f,p)=>{g.fillStyle=f;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()};
  // small leaves between two lines, as turners cut them into lacquer
  const lacquer=(x,y0,y1)=>{g.fillStyle='#120d0b';g.fillRect(x-13,y0,26,y1-y0);g.fillStyle=gold;g.fillRect(x-13,y0,3,y1-y0);g.fillRect(x+10,y0,3,y1-y0);g.fillStyle=red;for(let y=y0+4;y<y1;y+=18){g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+9,y+7,x,y+14);g.quadraticCurveTo(x-9,y+7,x,y);g.fill()}};
  const manta=(x,y,s,f)=>{g.save();g.translate(x,y);g.scale(s,s);g.fillStyle=f;g.beginPath();g.moveTo(-34,-9);g.quadraticCurveTo(-26,-22,-10,-30);g.quadraticCurveTo(6,-62,34,-96);g.quadraticCurveTo(34,-48,26,-20);g.quadraticCurveTo(40,-8,96,0);g.quadraticCurveTo(40,8,26,20);g.quadraticCurveTo(34,48,34,96);g.quadraticCurveTo(6,62,-10,30);g.quadraticCurveTo(-26,22,-34,9);g.quadraticCurveTo(-48,12,-54,18);g.quadraticCurveTo(-48,0,-54,-18);g.quadraticCurveTo(-48,-12,-34,-9);g.fill();g.restore()};
  g.fillStyle=dark;g.fillRect(0,0,w,304);
  for(const s of[0,1]){g.save();if(s){g.translate(w,304);g.scale(-1,-1)}
    poly(aqua,[[0,0],[262,0],[214,304],[0,304]]);poly(ivory,[[0,0],[172,0],[136,304],[0,304]]);poly(coral,[[0,0],[160,0],[124,304],[0,304]]);poly('#d8431a',[[0,0],[62,0],[26,304],[0,304]]);
    poly('#16233a',[[262,0],[330,0],[282,304],[214,304]]);poly(aqua,[[352,0],[360,0],[312,304],[304,304]]);
    g.fillStyle=ivory;g.font='900 66px "Arial Black",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.save();g.translate(100,152);g.rotate(-PI/2);g.fillText('KITE',0,0,190);g.restore();g.restore()}
  lacquer(445,0,304);lacquer(w-445,0,304);
  g.fillStyle='#ffffff10';for(let i=0;i<70;i++)g.fillRect((i*137)%w,(i*71)%304,60+i%5*20,1);
  g.save();g.translate(0,304);g.fillStyle=ivory;g.fillRect(0,0,w,304);poly(coral,[[0,0],[300,0],[150,304],[0,304]]);poly(aqua,[[300,0],[352,0],[202,304],[150,304]]);poly(dark,[[w,0],[w-190,0],[w-340,304],[w,304]]);poly(aqua,[[w-190,0],[w-215,0],[w-365,304],[w-340,304]]);
  manta(110,150,1.05,ivory);g.fillStyle=dark;g.font='italic 900 190px Anton,Impact,"Arial Black",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('KITE',500,140,330);g.font='800 34px "Arial Black",Arial,sans-serif';g.fillText('SHAVIYANI ATOLL',470,254,330);g.restore();
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;return t}
export function createBoard(ctx,uB){const b=buildBoard(),g=new THREE.BufferGeometry(),A=(k,a,n)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),n));A('position',b.P,3);A('normal',b.N,3);A('aM',b.M,1);g.setIndex(b.I);
  const m=new THREE.Mesh(g,ctx.std({double:true,uniforms:{uB:{value:uB},tArt:{value:art()}},vhead:'attribute float aM;uniform vec4 uB[57];varying float vM;varying vec3 vR;',vobj:'vM=aM;vR=n;{vec4 q=vec4(p,1.),m=vec4(n,0.);p=vec3(dot(uB[54],q),dot(uB[55],q),dot(uB[56],q));n=normalize(vec3(dot(uB[54],m),dot(uB[55],m),dot(uB[56],m)));}',fhead:'uniform sampler2D tArt;varying float vM;varying vec3 vR;',srf:`{
  vec3 o=vO,c;float k=floor(vM+.5),px=length(fwidth(o)),fine=smoothstep(.0022,.0006,px);s.ao=1.;
  if(k<.5){bool top=vR.y>-.30;vec2 u=vec2(o.x/${(2*L).toFixed(3)}+.5,clamp(o.z/${(2*W).toFixed(3)}+.5,.01,.99));c=texture(tArt,vec2(u.x,top?u.y*.5:1.-u.y*.5)).rgb;s.rough=.36;s.spec=.05;
    if(abs(vR.y)<.62&&vR.y>-.75){c=vec3(.012,.014,.018);s.rough=.35;}   // the rail
    if(top){float g=min(abs(abs(o.x)-.25)/.10,1.);s.ao=mix(.62,1.,smoothstep(.55,1.,g));}}
  else if(k<1.5){c=vec3(.030,.034,.042);s.rough=.80;s.spec=.03;float z=o.z*150.;float l=abs(fract(z*.5)-.5);if(abs(o.z-.02)<.105&&vR.y>.6){c*=l<.12?.35:1.;s.bend=fine*vec3(0.,0.,.25*sin(z*3.1416));}if(o.z<-.085)c=vec3(.75,.090,.028);s.ao=.55+.45*smoothstep(.0,.12,abs(o.z-.04));}
  else if(k<2.5){c=vec3(.022,.024,.029);s.rough=.78;s.bend=fine*.18*vec3(sin(o.x*1500.),0.,sin(o.z*1500.));}
  else if(k<3.5){c=vec3(.012,.30,.30);s.rough=.16;s.spec=.06;}
  else if(k<4.5){c=vec3(.42);s.rough=.25;s.spec=.5;}
  else{c=vec3(.012,.36,.37);float z=abs(o.z-.052);s.rough=.7;if(abs(fract(o.x*18.)-.5)<.07)c=vec3(.70,.68,.60);s.bend=fine*.2*vec3(sin(o.x*1900.),0.,sin(o.z*1900.));}
  s.alb=c;if(!gl_FrontFacing)s.alb*=.5;}`}));
  m.name='Kite_board';m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;ctx.scene.add(m);ctx.flag(m,{cast:true});return m}
