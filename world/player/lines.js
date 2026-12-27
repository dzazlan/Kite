// The four flying lines: how tight each one is, how it hangs, and how it is drawn. updateLines() does it all, once a picture.
//
//   TENSION, 0 fully slack to 1 fully tight, for the front pair and for each steering line by itself:
//       its rest value + bar pulled in + kite deep in the wind + strong wind + a gust + this end of the bar pulled
//     A kite on the water has none, and gets it back step by step in the relaunch: front lines first, then the steering lines.
//     It follows its goal softly (TENSION_SMOOTHING), so nothing snaps.
//   SAG in metres, how far the middle of a line hangs under the straight way between its ends:
//       sag = MAX_SAG * (1 - tension), and nothing at all once the tension is over STRAIGHT
//     A point at the share t of the line hangs  4 * sag * t * (1 - t)  lower: a parabola, which for so flat a curve is the same as the true catenary.
//     The wind takes the hanging part along (DRIFT). A line that hangs into the sea lies on it.
//
// Nothing here changes how the kite flies: it is told, and only the lines answer.
import * as THREE from '../lib/three.module.min.js';

// ---- to be tuned
export const LINE_LENGTH=22;                 // metres, when the player has not chosen in Settings (18, 22, 24, 27)
export const LINE_RADIUS=.0020;              // metres. A real line is 2 mm thick; this is a little more, for the eyes' sake
export const LINE_PIXELS=1.25;               // but never thinner on the screen than so many dots, or it would break up against sky and sea
export const LINE_COLOR='#e5ebf0',LINE_LEFT='#e0403a',LINE_RIGHT='#2f6fe0',TINT=.38;   // off-white; the steering lines a little red (left hand) and blue (right hand), as on real bars. TINT 0: all the same
export const LINE_POINTS=14;                 // pieces a hanging line is made of; a straight one needs a single piece
export const MAX_SAG={front:.85,steer:1.75,crash:2.7};   // metres at no tension: in the air, and with the kite on the water. For lines of 22 m; longer ones hang more
export const STRAIGHT=.85;                   // over this tension a line is dead straight
export const TENSION_SMOOTHING={tighten:6,loosen:3.2,crash:7,climb:1.8};   // how quickly the tension follows, shares a second; climb: the first moments after a relaunch
export const DRIFT=.42;                      // how far the wind carries the hanging part along, as a share of the sag
export const TENSION={
  front:{rest:.56,sheet:.42},                // the front lines carry the kite: some pull is always on them
  steer:{rest:.20,sheet:1.00,turn:.50},       // the steering lines are only as tight as the bar is pulled in; turn: more at the end that is pulled, less at the other
  window:.30,                                // kite deep in the wind against the edge of the window
  wind:.24,calm:4,strong:12,                 // stronger wind tightens everything. m/s
  gust:.16,                                  // a gust, for as long as it lasts
  over:.25,                                  // more pull than he needs: everything is tight
};
const {min,max,abs,sin,exp,PI}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,t)=>{t=clamp((t-a)/(b-a));return t*t*(3-2*t)};

/** how far a line hangs (m). most: the sag at no tension; length: of the line */
export const sagOf=(tension,most,length=LINE_LENGTH)=>tension>=STRAIGHT?0:most*length/22*(1-tension)*(1-sst(STRAIGHT-.20,STRAIGHT,tension));

/** the tension each line is heading for: [front pair, left hand, right hand]
 * power 0 to 1: the bar, 1 pulled in; load: the kite's pull, 1 is well powered; deep 0 to 1: 0 at the edge of the wind window; steer -1 to 1, right is more than 0; gust 0 to 1;
 * climb 0 to 1: how far the relaunch of a kite in the water is; pulled -1, 0 or 1: which end is being pulled there; free: let go by the safety release */
export function tensionGoal({power=.6,depowered=false,wind=8,crashed=false,load=1,deep=.5,steer=0,gust=0,climb=0,pulled=0,free=false}){
  if(crashed){if(free)return[0,0,0];
    const front=.92*sst(.12,.72,climb),steering=.80*sst(.62,1,climb),hand=s=>max(steering,pulled===s?.93*sst(.0,.12,climb+.06):0);   // the line he pulls is tight: with it he drags the kite round
    return[front,hand(-1),hand(1)]}
  const T=TENSION,p=depowered?min(power,.10):power,all=T.window*(clamp(deep)-.45)+T.wind*(clamp((wind-T.calm)/(T.strong-T.calm))-.5)+T.gust*clamp(gust)+T.over*max(0,load-1.05)*sst(.2,.5,p),
    side=s=>clamp(T.steer.rest+T.steer.sheet*p+all+T.steer.turn*(s*steer>0?s*steer:.45*s*steer));
  return[clamp(T.front.rest+T.front.sheet*p+all),side(-1),side(1)]}

/** remembers how tight the lines are, from one picture to the next */
export function createTension(){let mean=null,since=9,was=false;const S={now:[1,1,1],sag:[0,0,0],gust:0,crash:0,
  reset(){S.now=[1,1,1];S.sag=[0,0,0];S.gust=S.crash=0;mean=null;since=9;was=false},
  step(dt,q){const wind=q.wind??8,K=TENSION_SMOOTHING;mean=mean===null?wind:mean+(wind-mean)*(1-exp(-dt/5));S.gust+=(clamp((wind-mean)/(.18*mean+.3))-S.gust)*(1-exp(-dt*2.5));   // a gust is wind above the mean of the last seconds
    if(was&&!q.crashed)since=0;was=!!q.crashed;since+=dt;S.crash+=((q.crashed?1-sst(.45,1,q.climb||0):0)-S.crash)*(1-exp(-dt*(q.crashed?6:1.6)));
    const goal=tensionGoal({...q,wind,gust:S.gust});if(since<1.8)for(const i of[1,2])goal[i]=min(goal[i],.45+.55*since/1.8);                                                    // after the relaunch the steering lines come last
    for(let i=0;i<3;i++){const up=goal[i]>S.now[i],rate=up?(since<1.8&&i?K.climb*2:K.tighten):q.crashed?K.crash:K.loosen;S.now[i]+=(goal[i]-S.now[i])*(1-exp(-rate*dt));
      S.sag[i]=sagOf(S.now[i],mix(i?MAX_SAG.steer:MAX_SAG.front,MAX_SAG.crash,S.crash),q.length)}
    return S}};return S}

const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
/** the points of one line from a to b into out (3 numbers each); gives back how many pieces there are.
 * sag in metres; wind: where to it blows, length 1; loop 0 to 1: the soft bends a slack line gets near kite and bar; sea(x,z): height of the water there, on which it comes to lie; time, phase: it sways slowly */
export function hang(out,a,b,sag,{wind=[0,0,0],loop=0,sea=null,time=0,phase=0}={}){if(sag<.004){for(let k=0;k<3;k++){out[k]=a[k];out[3+k]=b[k]}return 1}
  const n=loop>.05?LINE_POINTS*2:LINE_POINTS,sway=1+.10*sin(time*1.15+phase)+.05*sin(time*2.3+phase*2);
  const hung=(y,top,x,z)=>y<1.2&&sea?max(y,min(sea(x,z),top)):y;                                                                  // on the water it lies on the waves
  for(let i=0;i<=n;i++){const t=i/n,h=4*t*(1-t),w=loop*sag*.20*sin(4*PI*t+phase)*h,s=sag*h;                                         // h: the parabola, 1 in the middle, 0 at both ends
    const x=a[0]+(b[0]-a[0])*t+wind[0]*s*DRIFT*sway-wind[2]*w,z=a[2]+(b[2]-a[2])*t+wind[2]*s*DRIFT*sway+wind[0]*w,straight=a[1]+(b[1]-a[1])*t;
    out[i*3]=x;out[i*3+1]=i===0||i===n?straight:hung(straight-s*(1+.25*loop*sin(2*PI*t+phase)*h),straight,x,z);out[i*3+2]=z}
  return n}

/** All lines in one draw call: ribbons two triangles wide that always turn to the eye. No tubes, so no facets and very few triangles. */
export function createLines(ctx){const MOST=4*LINE_POINTS*2+16,g=new THREE.InstancedBufferGeometry(),ia=k=>{const a=new THREE.InstancedBufferAttribute(new Float32Array(MOST*3),3);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);return a},A=ia('iA'),B=ia('iB'),C=ia('iC'),uDot={value:.001},tension=createTension();
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([0,-1,0,1,-1,0,1,1,0,0,1,0]),3));g.setIndex([0,1,2,0,2,3]);
  const white=new THREE.Color(LINE_COLOR),tint=c=>white.clone().lerp(new THREE.Color(c),TINT).toArray(),WHITE=white.toArray(),SIDE=[tint(LINE_LEFT),tint(LINE_RIGHT)],pts=new Float32Array((LINE_POINTS*2+1)*3);let n=0,time=0;
  // the ribbon is one dot wider than the line, and that dot fades out: a clean, thin edge without steps
  const mesh=new THREE.Mesh(g,ctx.mat({uniforms:{uDot},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vs:`attribute vec3 iA,iB,iC;uniform float uDot;varying vec3 vP,vC;varying vec2 vA;void main(){vec3 w=mix(iA,iB,position.x),d=normalize(iB-iA),e=uCam-w;float dot_=max(1e-6,length(e)*uDot),h=max(${LINE_RADIUS.toFixed(5)}/dot_,${(LINE_PIXELS/2).toFixed(3)});vC=iC;vA=vec2(position.y*(h+.6),h);vP=w+normalize(cross(d,e))*(h+.6)*dot_*position.y;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
    fs:`varying vec3 vP,vC;varying vec2 vA;void main(){vec3 light=uSunC*max(uSun.y,.25)*.85+uAmb;gl_FragColor=vec4(finish(haze(vC*light,vP)),.97*(1.-smoothstep(vA.y-.5,vA.y+.6,abs(vA.x))));}`}));
  mesh.name='Kite_lines_own';mesh.frustumCulled=false;mesh.renderOrder=4;mesh.visible=false;ctx.scene.add(mesh);
  const put=(a,ai,b,bi,c)=>{if(n>=MOST)return;for(let k=0;k<3;k++)if(!Number.isFinite(a[ai+k]+b[bi+k]))return;for(let k=0;k<3;k++){A.array[n*3+k]=a[ai+k];B.array[n*3+k]=b[bi+k];C.array[n*3+k]=c[k]}n++},
    line=(a,b,sag,o,c)=>{const m=hang(pts,a,b,sag,o);for(let i=0;i<m;i++)put(pts,i*3,pts,i*3+3,c)};
  return{mesh,tension,get pieces(){return n},set dot(v){uDot.value=v},
    /**
     * delta       seconds since the last picture
     * kite        {front:[{knot,ends}, ...],back:[...]}: the bridles where they are now, so the lines go along when the kite tilts. back[0] is the one of his left hand
     * bar         {split:[top,middle],ends:[left,right]}: where the lines begin
     * powerFactor 0 to 1: how far the bar is pulled in     isDepowered  the bar is right out
     * windStrength  m/s                                     isCrashed    the kite falls, lies in the water, or was let go
     * more        load, deep, steer, climb, pulled, free (tensionGoal), blow: where to the wind goes, length: of the lines, sea(x,z): height of the water
     */
    updateLines(delta,kite,bar,powerFactor,isDepowered,windStrength,isCrashed,more={}){n=0;time=(time+delta)%1000;
      const S=tension.step(delta,{...more,power:powerFactor,depowered:isDepowered,wind:windStrength,crashed:isCrashed}),o={wind:more.blow,sea:more.sea,loop:S.crash*sst(.8,2,S.sag[1]+S.sag[2]),time};
      put(bar.split[0],0,bar.split[1],0,WHITE);
      kite.front.forEach((f,i)=>{line(bar.split[1],f.knot,S.sag[0],{...o,phase:i*1.7},WHITE);for(const e of f.ends)put(f.knot,0,e,0,WHITE)});
      kite.back.forEach((b,i)=>{line(bar.ends[i],b.knot,S.sag[1+i],{...o,phase:3+i*2.1},SIDE[i]);for(const e of b.ends)put(b.knot,0,e,0,SIDE[i])});
      g.instanceCount=n;for(const a of[A,B,C]){a.clearUpdateRanges();a.addUpdateRange(0,n*3);a.needsUpdate=true}return S}}}
