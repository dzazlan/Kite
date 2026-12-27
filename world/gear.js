// The player's control bar, close enough to be looked at from behind it: red end to the left, teal to the right, grips, floats, the depower line with its cleat, and the chicken loop with the red safety.
// In the frame of the bar's bone (kitesurfers.js): x to his left, y along the lines to the kite, z square to both. Metres.
import * as THREE from './lib/three.module.min.js';
const TAU=Math.PI*2,RED=[.80,.055,.03],TEAL=[.01,.46,.46],BLACK=[.018,.019,.021],GREY=[.20,.21,.22],WHITE=[.72,.74,.72];
export function createGear(ctx){
  const P=[],N=[],C=[],I=[];
  /** a round body along the points of a line; r: its radius and c: its colour at t 0 to 1 */
  const tube=(line,r,c,m=10,n=line.length-1)=>{const curve=line.length>2?new THREE.CatmullRomCurve3(line.map(p=>new THREE.Vector3(...p))):new THREE.LineCurve3(...line.map(p=>new THREE.Vector3(...p))),b=P.length/3,p=new THREE.Vector3(),d=new THREE.Vector3(),s=new THREE.Vector3(),w=new THREE.Vector3(),ref=new THREE.Vector3(.03,.02,1);
    for(let i=0;i<=n;i++){const t=i/n;curve.getPoint(t,p);curve.getTangent(t,d);s.crossVectors(d,ref).normalize();w.crossVectors(d,s);const R=r(t),slope=(r(Math.min(1,t+.01))-r(Math.max(0,t-.01)))*0;for(let j=0;j<m;j++){const a=j/m*TAU,x=Math.cos(a),y=Math.sin(a),q=[s.x*x+w.x*y,s.y*x+w.y*y,s.z*x+w.z*y];P.push(p.x+q[0]*R,p.y+q[1]*R,p.z+q[2]*R);N.push(q[0]-d.x*slope,q[1]-d.y*slope,q[2]-d.z*slope);C.push(...c(t))}}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=b+i*m+j,e=b+i*m+(j+1)%m;I.push(a,e,e+m,a,e+m,a+m)}
    for(const[i,g]of[[0,-1],[n,1]]){const k=P.length/3;curve.getPoint(i/n,p);curve.getTangent(i/n,d);P.push(p.x,p.y,p.z);N.push(d.x*g,d.y*g,d.z*g);C.push(...c(i/n));for(let j=0;j<m;j++){const a=b+i*m+j,e=b+i*m+(j+1)%m;g>0?I.push(k,a,e):I.push(k,e,a)}}};
  for(const g of[1,-1]){const main=g>0?RED:TEAL;
    // the grip: rings of rubber, a black band where the hand sits
    tube([[g*.03,0,0],[g*.255,0,0]],t=>.0138+.0012*Math.sign(Math.sin(t*100)),t=>t<.12||t>.86?main:t>.22&&t<.30||t>.70&&t<.76?main:BLACK,10,48);
    tube([[g*.25,0,0],[g*.282,.004,0],[g*.302,.022,0],[g*.300,.048,0]],t=>.019-.003*t,()=>BLACK,10,8);   // the end one winds the lines round
    tube([[g*.292,-.030,0],[g*.300,.004,0]],t=>.010+.004*t,()=>main,8,3);
    tube([[g*.299,.055,0],[g*.296,.070,0],[g*.290,.21,0],[g*.288,.225,0]],t=>.010+.011*Math.sin(Math.PI*Math.min(1,.12+t*.76)),t=>t>.42&&t<.58?WHITE:main,10,14);   // float
    tube([[g*.288,.22,0],[g*.27,.60,0]],()=>.0028,()=>main,5,2)}
  tube([[-.034,0,0],[.034,0,0]],()=>.021,()=>GREY,12,2);tube([[0,-.022,0],[0,.026,0]],()=>.017,()=>BLACK,12,2);
  tube([[0,-.27,0],[0,.70,0]],()=>.0055,t=>t>.35&&t<.7?RED:GREY,7,20);                                       // depower line
  tube([[0,.30,0],[0,.315,0],[0,.375,0],[0,.39,0]],t=>.010+.009*Math.sin(Math.PI*t),()=>BLACK,8,8);tube([[-.024,.345,0],[.024,.345,0]],()=>.008,()=>GREY,8,2);
  tube([[0,-.19,0],[0,-.21,0],[0,-.29,0],[0,-.31,0]],t=>.012+.012*Math.sin(Math.PI*Math.min(1,.1+t*.8)),t=>t>.3&&t<.42?WHITE:RED,12,14);   // push away to let go
  tube([[0,-.30,0],[.035,-.345,0],[.038,-.40,0],[0,-.435,0],[-.038,-.40,0],[-.035,-.345,0],[0,-.30,0]],()=>.009,()=>BLACK,8,26);
  const g=new THREE.BufferGeometry(),A=(k,a)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),3));A('position',P);A('normal',N);A('aC',C);g.setIndex(I);
  const m=new THREE.Mesh(g,ctx.std({rough:.5,double:true,vhead:'attribute vec3 aC;varying vec3 vC;',vtx:'vC=aC;',fhead:'varying vec3 vC;',srf:'s.alb=vC;s.rough=.45;s.spec=.05;s.ao=1.;'}));
  m.name='Kite_bar';m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;ctx.scene.add(m);return m}
