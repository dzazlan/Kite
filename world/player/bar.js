// createBarAndLines(): the control bar in his hands and the four lines to the kite.
// A real bar is not one stiff thing: it slides and turns on the depower line, and that line ends in a loop (the "chicken loop") which hangs in the steel hook of his harness. So there are parts with frames of their own, in metres:
//   bar    x to his left, y towards the kite          the grip with an orange float at either end
//   middle from the harness hook along y              loop, quick release, depower line with its cleat. The bar slides on it
//   sides  from each end of the bar along y           the leaders with their orange floats
// Then four lines: two from the middle, that split above the bar and carry the pull, and one from each end, that steer. Each ends in a short Y-shaped bridle on the kite. All of them are dead straight.
import * as THREE from '../lib/three.module.min.js';
import {daylight,place,PER_POINT} from './light.js';

// ---- to be tuned
export const BAR={
  orange:'#f25c19',grip:'#17181a',soft:'#22252a',grey:'#7c8085',white:'#e5ebf0',
  roughness:{grip:.85,plastic:.38,metal:.28,rope:.80,foam:.66},
};
export const LINES={
  color:'#e5ebf0',           // all four, and the bridles
  thick:.0024,               // metres: the line itself
  least:1.2,                 // dots of the screen: never thinner than that, so that they can be read against sky and island
  opacity:.96,
  split:.35,                 // how far above the depower line the middle one parts into two (m)
};
/** where the parts end: the depower line above the hook, the leader above the bar's end, and that end in the frame of the bar */
export const MID=1.12,LEADER=.62,END=[.300,.050];
const {sin,cos,PI,min,max,sqrt}=Math,TAU=PI*2,rgb=h=>new THREE.Color(h).toArray(),ORANGE=rgb(BAR.orange),BLACK=rgb(BAR.grip),SOFT=rgb(BAR.soft),GREY=rgb(BAR.grey),WHITE=rgb(BAR.white);
const RUBBER=0,GLOSS=1,METAL=2,ROPE=3,FOAM=4,FEEL=[[BAR.roughness.grip,0],[BAR.roughness.plastic,0],[BAR.roughness.metal,1],[BAR.roughness.rope,0],[BAR.roughness.foam,0]];
/** a body along the points of a line, as plain arrays. r: its radius, c: its colour, at t 0 to 1; sq: how much it is flattened across */
export function buildPart(draw){const P=[],N=[],C=[],S=[],I=[];
  const tube=(line,r,c,code,m=12,n=line.length-1,sq=1)=>{const v=line.map(p=>new THREE.Vector3(...p)),curve=v.length>2?new THREE.CatmullRomCurve3(v):new THREE.LineCurve3(...v),len=curve.getLength(),b=P.length/3,p=new THREE.Vector3(),d=new THREE.Vector3(),s=new THREE.Vector3(),w=new THREE.Vector3(),ref=new THREE.Vector3(.03,.02,1);
    for(let i=0;i<=n;i++){const t=i/n;curve.getPoint(t,p);curve.getTangent(t,d);s.crossVectors(d,ref).normalize();w.crossVectors(d,s);const R=r(t),slope=(r(min(1,t+.012))-r(max(0,t-.012)))/(len*(min(1,t+.012)-max(0,t-.012)));
      for(let j=0;j<m;j++){const a=j/m*TAU,x=cos(a),y=sin(a)*sq,q=[s.x*x+w.x*y,s.y*x+w.y*y,s.z*x+w.z*y],h=[s.x*x+w.x*y/sq/sq,s.y*x+w.y*y/sq/sq,s.z*x+w.z*y/sq/sq];P.push(p.x+q[0]*R,p.y+q[1]*R,p.z+q[2]*R);N.push(h[0]-d.x*slope,h[1]-d.y*slope,h[2]-d.z*slope);C.push(...c(t,a));S.push(t*len,a,code)}}
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=b+i*m+j,e=b+i*m+(j+1)%m;I.push(a,e,e+m,a,e+m,a+m)}
    for(const[i,g]of[[0,-1],[n,1]]){const k=P.length/3;curve.getPoint(i/n,p);curve.getTangent(i/n,d);P.push(p.x,p.y,p.z);N.push(d.x*g,d.y*g,d.z*g);C.push(...c(i/n,0));S.push(i/n*len,0,code);for(let j=0;j<m;j++){const a=b+i*m+j,e=b+i*m+(j+1)%m;g>0?I.push(k,a,e):I.push(k,e,a)}}};
  draw(tube);return{P,N,C,S,I}}
const bump=(t,a=.16)=>sqrt(max(0,1-max(0,(a-t)/a,(t-1+a)/a)**2));   // rounded at both ends
export function createBarAndLines(ctx){const all=[];let count=0;
  const look=daylight(ctx,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,side:THREE.DoubleSide}),PER_POINT);
  const part=draw=>{const q=buildPart(draw),g=new THREE.BufferGeometry(),A=(k,a,n)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),n));A('position',q.P,3);A('normal',q.N,3);A('color',q.C,3);A('aRM',q.S.filter((_,i)=>i%3===2).flatMap(k=>FEEL[k]),2);g.setIndex(q.I);count+=q.I.length/3;
    const m=new THREE.Mesh(g,look);m.name='Kite_bar';m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;ctx.scene.add(m);all.push(m);return m};
  const bar=part(tube=>{for(const g of[1,-1]){
    // the grip: a little thicker under the palm, dark, with an orange ring at both ends of it and three thin rings between
    tube([[g*.030,0,0],[g*.262,0,0]],t=>.0128+.0014*sin(PI*t)+(Math.abs(t-.34)<.012||Math.abs(t-.39)<.012||Math.abs(t-.90)<.03?.0007:0),t=>t<.09||t>.88||Math.abs(t-.34)<.014||Math.abs(t-.39)<.014?ORANGE:t>.80?SOFT:BLACK,RUBBER,12,40);
    // the end the lines are wound on: a flat horn that turns up to the line, and its lower lip
    tube([[g*.252,0,0],[g*.274,.001,0],[g*.294,.012,0],[g*.301,.030,0],[g*END[0],END[1],0]],t=>.0175-.0085*t*t,()=>ORANGE,GLOSS,12,10,.80);
    tube([[g*.268,.002,0],[g*.288,-.014,0],[g*.300,-.036,0],[g*.303,-.044,0]],t=>(.0125-.004*t)*bump(t,.14),()=>ORANGE,GLOSS,12,10,.80);
    tube([[g*.303,.044,0],[g*.303,.058,0]],()=>.0062,()=>GREY,METAL,10,1)}
  // the middle: a moulded saddle with a hole through which the depower line runs
  tube([[-.043,0,0],[.043,0,0]],t=>.0150+.0085*sqrt(sin(PI*min(1,max(0,t)))),()=>SOFT,GLOSS,18,16,.86);
  tube([[0,-.027,0],[0,.031,0]],t=>.0135+.0035*Math.abs(2*t-1)**3,t=>t>.86||t<.14?GREY:BLACK,GLOSS,16,10);
  for(const g of[1,-1])tube([[g*.019,0,.0165],[g*.019,0,.0215]],()=>.0042,()=>GREY,METAL,10,1)});
  const mid=part(tube=>{
  tube([[0,.15,0],[0,MID,0]],()=>.0052,t=>t<.58?GREY:ORANGE,ROPE,8,24);   // depower line
  // the cleat above it and the ball that is pulled to give the kite away
  tube([[0,.590,0],[0,.690,0]],t=>.0095+.0100*sin(PI*t)**.8,()=>BLACK,GLOSS,14,14,.72);tube([[-.021,.648,0],[.021,.648,0]],t=>.0085*bump(t,.2),()=>GREY,METAL,12,8);
  tube([[.007,.60,.004],[.024,.56,.010],[.026,.500,.012]],()=>.0028,()=>GREY,ROPE,6,8);tube([[.026,.505,.012],[.026,.455,.012]],t=>.0045+.0060*bump(t,.3),t=>t>.35&&t<.5?WHITE:ORANGE,FOAM,12,10);
  // the quick release: push the orange sleeve away from the body and everything lets go
  tube([[0,.082,0],[0,.158,0]],t=>.0158*bump(t,.10)+.0034*Math.max(0,sin(t*PI*7))*(t>.12&&t<.72?1:0),t=>t>.74&&t<.84?WHITE:ORANGE,GLOSS,14,28);
  tube([[0,.150,0],[0,.176,0]],t=>.0118*bump(t,.3),()=>BLACK,GLOSS,14,6);tube([[0,.066,0],[0,.090,0]],t=>.0132*bump(t,.25),()=>GREY,METAL,14,6);
  tube([[0,.074,0],[.024,.060,0],[.0345,.028,0],[.026,-.002,0],[0,-.014,0],[-.026,-.002,0],[-.0345,.028,0],[-.024,.060,0],[0,.074,0]],()=>.0072,()=>BLACK,GLOSS,10,26);
  tube([[.004,.040,.010],[.000,.004,.016],[-.004,-.034,.012]],t=>.0055*bump(t,.2),()=>SOFT,GLOSS,10,8);   // the finger that keeps the loop on the hook
  tube([[.013,.160,.003],[.034,.150,.012],[.052,.105,.018],[.058,.045,.012],[.075,.000,-.010]],()=>.0024,()=>ORANGE,ROPE,6,16)});   // safety line, to the harness
  const sides=[0,1].map(()=>part(tube=>{tube([[0,-.004,0],[0,.050,0]],()=>.0036,()=>ORANGE,ROPE,6,2);
    tube([[0,.030,0],[0,.205,0]],t=>.0062+.0112*sin(PI*min(1,max(0,t))**.80)**.9,t=>t>.60&&t<.66||t>.70&&t<.72?WHITE:t<.10||t>.93?SOFT:ORANGE,FOAM,12,20);tube([[0,.195,0],[0,LEADER,0]],()=>.0031,()=>ORANGE,ROPE,6,8)}));

  // ---- the lines: flat ribbons that always face the eye, all in one draw call
  const MOST=96,HANG=16,g=new THREE.InstancedBufferGeometry(),ia=k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(MOST*3),3);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a},from=ia('iA'),to=ia('iB'),U=ctx.day,c=new THREE.Color(LINES.color),uDot={value:.001};let n=0;
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));g.setIndex([0,1,2,0,2,3]);
  const lines=new THREE.Mesh(g,ctx.mat({uniforms:{uDot,uLine:{value:new THREE.Vector4(c.r,c.g,c.b,LINES.opacity)}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vs:`attribute vec3 iA,iB;uniform float uDot;varying vec3 vP;varying float vA;void main(){vec3 w=mix(iA,iB,position.x),d=normalize(iB-iA),e=uCam-w;float dot_=length(e)*uDot,h=max(${(LINES.thick/2).toFixed(5)},dot_*${(LINES.least/2).toFixed(3)});vP=w+normalize(cross(d,e))*h*position.y;vA=position.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fs:`uniform vec4 uLine;varying vec3 vP;varying float vA;void main(){vec3 light=uSunC*max(uSun.y,.25)*.85+uAmb;gl_FragColor=vec4(finish(haze(uLine.rgb*light,vP)),uLine.a);}`}));
  lines.name='Kite_lines_own';lines.frustumCulled=false;lines.renderOrder=4;lines.visible=false;ctx.scene.add(lines);
  const seg=(a,b)=>{if(n<MOST&&a.every(Number.isFinite)&&b.every(Number.isFinite)){from.array.set(a,n*3);to.array.set(b,n*3);n++}};
  const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t),unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)},go=(a,d,k)=>a.map((v,i)=>v+d[i]*k),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  return{parts:{bar,middle:mid,sides},lines,triangles:count,
    /**
     * Puts everything where it is now, in scene coordinates.
     * hand {F,p}: frame and middle of the bar; hook {F,p}: the harness hook, F[1] towards the kite.
     * kite {front:[{knot,ends}],back:[{knot,ends}]}: the bridles, left then right; back[0] belongs to the end of the bar that is given as ends[0].
     * slack [front lines, left end, right end]: how far each hangs, in metres. 0 is dead straight. floor: the water, on which a slack line comes to lie.
     */
    update({hand,hook,kite,slack=[0,0,0],wind=[0,0,0],floor=-1e9}){place(bar,hand.F,hand.p);place(mid,hook.F,hook.p);n=0;
      const line=(a,b,hang)=>{if(hang<.012)return seg(a,b);let p=a;for(let i=1;i<=HANG;i++){const t=i/HANG,s=hang*4*t*(1-t),q=go(lerp(a,b,t),wind,s*.55);q[1]=Math.max(q[1]-s,Math.min(floor,q[1]));seg(p,q);p=q}};
      const top=go(hook.p,hook.F[1],MID),far=lerp(kite.front[0].knot,kite.front[1].knot,.5),split=go(top,unit(far.map((v,i)=>v-top[i])),LINES.split);seg(top,split);
      for(const f of kite.front){line(split,f.knot,slack[0]);for(const e of f.ends)seg(f.knot,e)}
      kite.back.forEach((b,i)=>{const s=i?-1:1,e=[0,1,2].map(k=>hand.p[k]+hand.F[0][k]*s*END[0]+hand.F[1][k]*END[1]),d=unit(b.knot.map((v,k)=>v-e[k])),x=unit(cross(d,hand.F[2]));place(sides[i],[x,d,cross(x,d)],e);line(go(e,d,LEADER),b.knot,slack[1+i]);for(const q of b.ends)seg(b.knot,q)});
      g.instanceCount=n;for(const a of[from,to])a.needsUpdate=true},
    /** dot: how many metres a dot of the screen is, one metre away */
    set dot(v){uDot.value=v},
    get visible(){return bar.visible},set visible(v){for(const m of all)m.visible=v;lines.visible=v}}}
