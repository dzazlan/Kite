// The player's control bar, close enough to be looked at from behind it: coral end to the left, lagoon to the right, ribbed rubber grips, tapered floats, the depower line with its cleat, and the quick release with its loop.
// Four parts, each in its own frame, because a real bar slides and turns on the depower line and its lines hang freely from its ends. Metres.
//   bar: x to his left, y to the kite.   mid: from the harness hook along y to the kite; the bar slides on it.   sides: from the bar's end along y, the way the line runs
import * as THREE from './lib/three.module.min.js';
const {sin,cos,PI,min,max,sqrt}=Math,TAU=PI*2,RED=[.86,.075,.025],TEAL=[.008,.50,.52],BLACK=[.018,.019,.022],SOFT=[.034,.037,.043],GREY=[.24,.25,.27],WHITE=[.76,.76,.70];
/** where the parts end: the depower line above the hook, the leader above the bar's end, and that end in the frame of the bar */
export const MID=1.12,LEADER=.62,END=[.300,.050];
const RUBBER=0,GLOSS=1,METAL=2,ROPE=3,FOAM=4;
/** a body along the points of a line, as plain arrays. r: its radius, c: its colour, at t 0 to 1; sq: how much it is flattened across */
export function buildPart(draw){const P=[],N=[],C=[],S=[],I=[];
  const tube=(line,r,c,code,m=12,n=line.length-1,sq=1)=>{const v=line.map(p=>new THREE.Vector3(...p)),curve=v.length>2?new THREE.CatmullRomCurve3(v):new THREE.LineCurve3(...v),len=curve.getLength(),b=P.length/3,p=new THREE.Vector3(),d=new THREE.Vector3(),s=new THREE.Vector3(),w=new THREE.Vector3(),ref=new THREE.Vector3(.03,.02,1);
    for(let i=0;i<=n;i++){const t=i/n;curve.getPoint(t,p);curve.getTangent(t,d);s.crossVectors(d,ref).normalize();w.crossVectors(d,s);const R=r(t),slope=(r(min(1,t+.012))-r(max(0,t-.012)))/(len*(min(1,t+.012)-max(0,t-.012)));
      for(let j=0;j<m;j++){const a=j/m*TAU,x=cos(a),y=sin(a)*sq,q=[s.x*x+w.x*y,s.y*x+w.y*y,s.z*x+w.z*y],h=[s.x*x+w.x*y/sq/sq,s.y*x+w.y*y/sq/sq,s.z*x+w.z*y/sq/sq];P.push(p.x+q[0]*R,p.y+q[1]*R,p.z+q[2]*R);N.push(h[0]-d.x*slope,h[1]-d.y*slope,h[2]-d.z*slope);C.push(...c(t,a));S.push(t*len,a,code)}}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=b+i*m+j,e=b+i*m+(j+1)%m;I.push(a,e,e+m,a,e+m,a+m)}
    for(const[i,g]of[[0,-1],[n,1]]){const k=P.length/3;curve.getPoint(i/n,p);curve.getTangent(i/n,d);P.push(p.x,p.y,p.z);N.push(d.x*g,d.y*g,d.z*g);C.push(...c(i/n,0));S.push(i/n*len,0,code);for(let j=0;j<m;j++){const a=b+i*m+j,e=b+i*m+(j+1)%m;g>0?I.push(k,a,e):I.push(k,e,a)}}};
  draw(tube);return{P,N,C,S,I}}
const bump=(t,a=.16)=>sqrt(max(0,1-max(0,(a-t)/a,(t-1+a)/a)**2));   // rounded at both ends
export function createGear(ctx){const parts=[];
  const part=draw=>{const q=buildPart(draw),g=new THREE.BufferGeometry(),A=(k,a)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),3));A('position',q.P);A('normal',q.N);A('aC',q.C);A('aS',q.S);g.setIndex(q.I);
  const m=new THREE.Mesh(g,ctx.std({rough:.5,double:true,vhead:'attribute vec3 aC,aS;varying vec3 vC,vS;',vtx:'vC=aC;vS=aS;',fhead:'varying vec3 vC,vS;',srf:`{
   float k=floor(vS.z+.5),px=length(fwidth(vO)),fine=smoothstep(.0020,.0005,px);vec3 c=vC;s.ao=1.;s.spec=.04;s.rough=.45;
   if(k<.5){s.rough=.74;float l=vS.x*420.,a=vS.y*9.,d=sin(l+a)*sin(l-a);c*=1.+fine*.45*d;s.bend=fine*.22*vec3(cos(l+a)*sin(l-a),sin(l+a)*cos(l-a),d);}   // knurled rubber
   else if(k<1.5){s.rough=.24;s.spec=.05;}
   else if(k<2.5){s.rough=.20;s.spec=.5;}
   else if(k<3.5){s.rough=.70;float w=fract(vS.x*150.+vS.y/6.2832),v=fract(vS.x*150.-vS.y/6.2832);c*=mix(.85,.45+.55*smoothstep(.0,.30,min(w,1.-w))*smoothstep(.0,.30,min(v,1.-v))+.3,fine);if(w<.22&&fine>.3)c=mix(c,vec3(.6),.35);}
   else{s.rough=.62;c*=1.-.10*fine*step(.5,fract(sin(dot(floor(vO*900.),vec3(12.9,78.2,37.7)))*437.));}
   s.alb=c;}`}));
  m.name='Kite_bar';m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;ctx.scene.add(m);parts.push(m);return m};
  const bar=part(tube=>{for(const g of[1,-1]){const main=g>0?RED:TEAL;
    // the grip: a little thicker under the palm, dark, with his colour at both ends of it and three thin rings between
    tube([[g*.030,0,0],[g*.262,0,0]],t=>.0128+.0014*sin(PI*t)+(Math.abs(t-.34)<.012||Math.abs(t-.39)<.012||Math.abs(t-.90)<.03?.0007:0),t=>t<.09||t>.88||Math.abs(t-.34)<.014||Math.abs(t-.39)<.014?main:t>.80?SOFT:BLACK,RUBBER,14,64);
    // the end the lines are wound on: a flat horn that turns up to the line, and its lower lip
    tube([[g*.252,0,0],[g*.274,.001,0],[g*.294,.012,0],[g*.301,.030,0],[g*END[0],END[1],0]],t=>.0175-.0085*t*t,t=>t>.90?main:SOFT,GLOSS,14,14,.80);
    tube([[g*.268,.002,0],[g*.288,-.014,0],[g*.300,-.036,0],[g*.303,-.044,0]],t=>(.0125-.004*t)*bump(t,.14),t=>t>.62?main:SOFT,GLOSS,12,10,.80);
    tube([[g*.303,.044,0],[g*.303,.058,0]],()=>.0062,()=>GREY,METAL,10,1)}
  // the middle: a moulded saddle with a hole through which the depower line runs
  tube([[-.043,0,0],[.043,0,0]],t=>.0150+.0085*sqrt(sin(PI*min(1,max(0,t)))),()=>SOFT,GLOSS,18,16,.86);
  tube([[0,-.027,0],[0,.031,0]],t=>.0135+.0035*Math.abs(2*t-1)**3,t=>t>.86||t<.14?GREY:BLACK,GLOSS,16,10);
  for(const g of[1,-1])tube([[g*.019,0,.0165],[g*.019,0,.0215]],()=>.0042,()=>GREY,METAL,10,1)});
  const mid=part(tube=>{
  tube([[0,.15,0],[0,MID,0]],()=>.0052,t=>t<.58?GREY:RED,ROPE,8,24);   // depower line
  // the cleat above it and the ball that is pulled to give the kite away
  tube([[0,.590,0],[0,.690,0]],t=>.0095+.0100*sin(PI*t)**.8,()=>BLACK,GLOSS,14,14,.72);tube([[-.021,.648,0],[.021,.648,0]],t=>.0085*bump(t,.2),()=>GREY,METAL,12,8);
  tube([[.007,.60,.004],[.024,.56,.010],[.026,.500,.012]],()=>.0028,()=>GREY,ROPE,6,8);tube([[.026,.505,.012],[.026,.455,.012]],t=>.0045+.0060*bump(t,.3),t=>t>.35&&t<.5?WHITE:RED,FOAM,12,10);
  // the quick release: push the coral sleeve away from the body and everything lets go
  tube([[0,.082,0],[0,.158,0]],t=>.0158*bump(t,.10)+.0034*Math.max(0,sin(t*PI*7))*(t>.12&&t<.72?1:0),t=>t>.74&&t<.84?WHITE:RED,GLOSS,18,42);
  tube([[0,.150,0],[0,.176,0]],t=>.0118*bump(t,.3),()=>BLACK,GLOSS,14,6);tube([[0,.066,0],[0,.090,0]],t=>.0132*bump(t,.25),()=>GREY,METAL,14,6);
  tube([[0,.074,0],[.024,.060,0],[.0345,.028,0],[.026,-.002,0],[0,-.014,0],[-.026,-.002,0],[-.0345,.028,0],[-.024,.060,0],[0,.074,0]],()=>.0072,()=>BLACK,GLOSS,12,36);
  tube([[.004,.040,.010],[.000,.004,.016],[-.004,-.034,.012]],t=>.0055*bump(t,.2),()=>SOFT,GLOSS,10,8);   // the finger that keeps the loop on the hook
  tube([[.013,.160,.003],[.034,.150,.012],[.052,.105,.018],[.058,.045,.012],[.075,.000,-.010]],()=>.0024,()=>RED,ROPE,6,16)});   // safety line, to the harness
  const sides=[RED,TEAL].map(main=>part(tube=>{tube([[0,-.004,0],[0,.050,0]],()=>.0036,()=>main,ROPE,6,2);
    tube([[0,.030,0],[0,.205,0]],t=>.0062+.0112*sin(PI*min(1,max(0,t))**.80)**.9,t=>t>.60&&t<.66||t>.70&&t<.72?WHITE:t<.10||t>.93?SOFT:main,FOAM,16,30);tube([[0,.195,0],[0,LEADER,0]],()=>.0031,()=>main,ROPE,6,8)}));
  return{bar,mid,sides,set visible(v){for(const m of parts)m.visible=v},get visible(){return bar.visible}}}
