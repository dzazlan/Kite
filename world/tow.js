// Wakeboarding as one sees it: how the rider stands on the board and holds the handle, the rope to the jet ski, and the wake he jumps from. wakeboard.js says what happens, jetski.js draws the ski and who drives it.
import * as THREE from './lib/three.module.min.js';
import {add,sub,cross,dot,len,unit,lerp3,fy,fd,mul,rel} from './vec.js';
import {bind,elbow} from './jetski.js';import {daylight,castShadow,place} from './player/light.js';
import {wakeAt,crestAt} from '../wakeboard.js';
const {sin,cos,min,max,abs,PI,hypot,random,atan2,sign}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},UP=[0,1,0];
/** the handle: how wide his hands hold it (m, from its middle), and where the two cords meet */
export const HANDLE={hold:.115,half:.185,yoke:.62};
/** turns a vector round an axis */
const spin=(v,a,t)=>{const c=cos(t),s=sin(t),k=dot(a,v)*(1-c),x=cross(a,v);return v.map((q,i)=>q*c+x[i]*s+a[i]*k)};

/**
 * How he stands. j: the joints of his body; BD: bind(j). All in metres from his place on the water, x east, y up, z south.
 * h: where he goes; side: 1 left foot in front, -1 the right one; lean: his weight to the right (-1 to 1); knees 0 to 1; to: from him to the ski, level, one long; pull 0 to 1; deep 0 to 1: lying in the water with the board before him;
 * rx, axis: a flip about the board's length ('along') or across it; ry: a spin; grab, limp, look; free: a hand let go
 * gives {bones: [k, frame, from, to] as sit() does, board: {F, p}, handle: {F, p}, gap}
 */
export function stance(j,BD,{h=0,side=1,lean=0,knees=.3,to=[0,0,-1],pull=0,deep=0,rx=0,axis='across',ry=0,air=false,grab=0,limp=0,look=0,nose=0}){
  const out=[],set=(k,R,from,at)=>out.push([k,R,from,at]),b=[sin(h),0,-cos(h)],r=[cos(h),0,sin(h)],heel=-side;   // heel: which way his heels are, to the right or left of his way
  const L=air?lean*.35:lean,hard=abs(L)*(.35+.65*pull);
  // the board stands on its edge under him, his body leans out against the rope, a little back from the ski
  const bu=unit(add(add(UP,r,L*.62),b,-.10-nose)),lying=unit(add(add(UP.map(v=>v*.42),to,-.90),r,0)),bn=unit(lerp3(bu,lying,deep)),along=unit(sub(b,bn.map(v=>v*dot(b,bn)))),flat=unit(cross(UP,to)),ax=lerp3(along.map(v=>v*side),flat,deep),X=unit(sub(ax,bn.map(v=>v*dot(ax,bn)))),BR=[X,bn,cross(X,bn)];
  const A=unit(add(add(UP,r,L*(.45+.55*pull)*.95),to,-(.10+.20*pull)*(1-deep)-.05)),toes=BR[2],bend=clamp(knees+.10+.25*hard*(1-knees));
  // where his feet are: in the straps
  const foot=g=>{const ya=g*.21,c=cos(ya),s=sin(ya),F=[[0,1,2].map(i=>BR[0][i]*c-BR[2][i]*s),BR[1],[0,1,2].map(i=>BR[0][i]*s+BR[2][i]*c)];return[F,add(mul(BR,[g*.25,.036,0]),mul(F,[0,j['fo'+(g>0?'L':'R')][1],-.055]))]};
  const leg=BD.l[2]+BD.l[3],tall=mix(.86,.44,bend)*leg+.10;
  let pel=add(add(mul(BR,[0,.11,-.02]),A,tall),toes,-.17*sst(.15,.8,bend)*(1-deep)-.02);
  if(deep)pel=lerp3(pel,add(add(mul(BR,[0,.06,-.02]),to,-.44),UP,-.02),deep);
  // his chest is turned from his toes towards the ski, the more the less he leans; on his toes' edge he looks over his front shoulder
  const toe=unit([toes[0],0,toes[2]]),open=mix(.42,.85,deep)*(L*heel<0?.75:1),face=deep>.5?to:unit(lerp3(toe,to,open)),up1=unit(add(lerp3(A,UP,deep*.6),face,.10+.25*bend*(1-deep))),up2=unit(add(lerp3(A,UP,.30+.3*deep),face,.12+.38*bend*(1-deep)-.18*pull*(1-bend)-.1*deep)),head=unit(lerp3(to,b,.25)),up3=unit(lerp3(up2,UP,.6));
  const P=fy(up1,unit(lerp3(toe,face,.55))),Sp=fy(unit(add(up1,up2)),unit(lerp3(toe,face,.8))),C=fy(up2,face),Ne=fy(up3,unit(lerp3(face,head,.5))),He=fy(unit(add(up3,UP,1.2)),unit(add(add(head,cross(head,UP),look),UP,limp?-.4:-.03)));
  const go=(R,a,c,o)=>add(o,mul(R,sub(j[c],j[a])));
  for(let n=0;n<8;n++)for(const g of[1,-1]){const d=sub(foot(g)[1],go(P,'pelvis','th'+(g>0?'L':'R'),pel)),l=len(d),q=leg*.985;if(l>q)pel=add(pel,d,(l-q)/l)}
  // the handle: low and close to the front hip; the harder the rope pulls the straighter his arms
  const sp=go(P,'pelvis','spine',pel),c0=go(Sp,'spine','chest',sp),hip=add(add(pel,C[2],.24),UP,.10-.05*pull),arm=BD.l[0]+BD.l[1],cx=unit(cross(UP,to)).map(v=>-v);
  let hd=add(add(hip,to,mix(.10,.30,pull)*(air?.6:1)+.30*deep),UP,deep*.16+(air?.05:0));const hx=unit(sub(cx,C[1].map(v=>v*dot(cx,C[1])*.3))).map(v=>v*(dot(cx,C[0])>=0?1:-1)),hz=unit(sub(to,hx.map(v=>v*dot(to,hx)))),H=[hx,cross(hz,hx),hz];
  const grip=s=>{const g=s==='L'?1:-1,R=rel(fd(H[0].map(v=>v*g),unit(add(hz,H[1],.15))),BD['ha'+s]),at=add(hd,H[0],g*HANDLE.hold);return[R,add(at,mul(R,sub(j['ha'+s],j['grip'+s])))]};
  const off=grab>.02?(side>0?'R':'L'):null;for(let n=0;n<10;n++)for(const s of'LR'){if(s===off&&grab>.5)continue;const d=sub(go(C,'chest','ua'+s,c0),grip(s)[1]),l=len(d),q=arm*.965;if(l>q)hd=add(hd,d,(l-q)/l*.6)}
  set(0,P,j.pelvis,pel);set(1,Sp,j.spine,sp);set(2,C,j.chest,c0);const n0=go(C,'chest','neck',c0);set(3,Ne,j.neck,n0);set(4,He,j.head,go(Ne,'neck','head',n0));let gap=0;
  for(const s of'LR'){const g=s==='L'?1:-1,q=5+(s==='L'?0:3),sh=go(C,'chest','ua'+s,c0);let[R,wr]=grip(s);
    if(s===off){const k=sst(0,1,grab),at=add(mul(BR,[g*.04,.02,.20]),[0,0,0]);wr=lerp3(wr,at,k)}
    const wide=sub(wr,sh),wl=len(wide);if(wl>arm*.99)wr=add(sh,wide,arm*.99/wl);
    const pole=add(add(UP.map(v=>v*-.8),C[0],g*.6),C[2],-.3),el=elbow(sh,wr,BD.l[0],BD.l[1],pole),lw=add(el,unit(sub(wr,el)),BD.l[1]),pk=unit(sub(el,lerp3(sh,lw,.5)));if(s!==off)gap=max(gap,len(sub(lw,grip(s)[1])));
    set(q,rel(fd(sub(el,sh),pk),BD['ua'+s]),j['ua'+s],sh);set(q+1,rel(fd(sub(lw,el),pk),BD['fa'+s]),j['fa'+s],el);set(q+2,R,j['ha'+s],lw);
    const k=11+(s==='L'?0:3),hp=go(P,'pelvis','th'+s,pel),[F,an]=foot(g),kp=add(add(add(BR[2],BR[0],g*.30),UP,.35),to,.25*deep),kn=elbow(hp,an,BD.l[2],BD.l[3],kp),pq=unit(sub(kn,lerp3(hp,an,.5)));gap=max(gap,abs(len(sub(an,kn))-BD.l[3]));
    set(k,rel(fd(sub(kn,hp),pq),BD['th'+s]),j['th'+s],hp);set(k+1,rel(fd(sub(an,kn),pq),BD['sh'+s]),j['sh'+s],kn);set(k+2,F,j['fo'+s],an)}
  let board={F:BR,p:[0,0,0]},handle={F:H,p:hd};
  // flips and spins turn all of him about the middle of his body
  if(rx||ry){const mid=lerp3(pel,mul(BR,[0,0,0]),.18),fa=axis==='along'?b:cross(b,UP),t=v=>spin(spin(v,fa,axis==='along'?rx:-rx),UP,-ry),at=p=>add(mid,t(sub(p,mid)));for(const o of out){o[1]=o[1].map(t);o[3]=at(o[3])}board={F:board.F.map(t),p:at(board.p)};handle={F:handle.F,p:at(handle.p)}}
  return{bones:out,board,handle,gap}}

const ROWS=64,COLS=44,STEP=.72;
/** the wake as a surface of its own over the lagoon, along the way the ski has gone */
function createWakeMesh(ctx){const n=(ROWS+1)*(COLS+1),P=new Float32Array(n*3),N=new Float32Array(n*3),F=new Float32Array(n*3),I=[];for(let i=0;i<ROWS;i++)for(let k=0;k<COLS;k++){const a=i*(COLS+1)+k,b=a+COLS+1;I.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry(),A=(k,a)=>{const q=new THREE.BufferAttribute(a,3);q.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,q);return q},all=[A('position',P),A('normal',N),A('aF',F)];g.setIndex(I);
  const m=new THREE.Mesh(g,ctx.mat({uniforms:{uGone:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vs:'attribute vec3 aF;varying vec3 vP,vN,vF;void main(){vP=position;vN=normal;vF=aF;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    // aF: how far behind the ski, how far to the side, how much of a wave it is here
    fs:`varying vec3 vP,vN,vF;uniform float uGone;void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float d=vF.x,q=vF.y,w=vF.z,c=${crestGlsl()},a=abs(q),run=uGone-d;
float l1=texture(tLight,vec2(run*.8,q*1.1)/3.1).b,l2=texture(tClouds,vec2(run*.5,q*.8)/2.6).b,l3=texture(tLight,vec2(run*.23,q*.4+.3)/1.7).b,lace=l1*.45+l2*.40+l3*.25;
N=normalize(N+vec3(l1-.5,0.,l3-.5)*.38);float nv=max(dot(N,V),.03);vec3 sun=uSunC*cloudShade(vP.xz);
// white: the jet's own trail in the middle, and the lip of each crest while it is young
float trail=smoothstep(c*.62,c*.12,a)*exp(-d/26.),lip=exp(-pow((a-c+.10)/.24,2.))*exp(-d/17.)*smoothstep(.5,3.,d),fo=max(trail*1.02,lip*.88),white=smoothstep(1.02-fo*.95,1.42-fo*.80,lace+.18);
float back=pow(max(dot(-V,normalize(vec3(uSun.x,.2,uSun.z))),0.),2.);vec3 glass=vec3(.012,.30,.30)*(sun*(.42+.55*back)+uAmb*.9)*mix(.55,1.25,smoothstep(.2,1.,N.y*N.y))+env(reflect(-V,N),1.5)*(.03+.75*pow(1.-nv,4.))+sun*pow(max(dot(N,normalize(V+uSun)),0.),180.)*1.6;
vec3 foam=uAmb*.9+sun*(.40+.42*max(dot(N,uSun),0.));float al=max(smoothstep(.03,.42,w)*.74,white*.95)*smoothstep(0.,1.2,d)*smoothstep(${(ROWS*STEP).toFixed(1)},${(ROWS*STEP*.55).toFixed(1)},d);if(al<.01)discard;
gl_FragColor=vec4(finish(haze(mix(glass,foam,white),vP)),al);}`,
    blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));m.name='Kite_wake';m.frustumCulled=false;m.renderOrder=2;m.visible=false;ctx.scene.add(m);let gone=0;
  return{mesh:m,update(r,dt){const s=r.ski,l=r.trail.list,v=abs(s.u),o=ctx.org;gone=(gone+s.speed*dt)%3100;m.material.uniforms.uGone.value=gone;let i=l.length-1,at=[s.X-sin(s.h)*1.7,s.Z+cos(s.h)*1.7],h=s.h,have=0;m.visible=v>1.2;if(!m.visible)return;
    for(let n=0;n<=ROWS;n++){const d=n*STEP;while(have<d&&i>=0){const e=l[i--],q=hypot(e.X-at[0],e.Z-at[1]);const back=(e.X-s.X)*sin(s.h)-(e.Z-s.Z)*cos(s.h);if(have===0&&back>-1.9)continue;have+=q;at=[e.X,e.Z];h=mix(h,h+atan2(sin(e.h-h),cos(e.h-h)),.5)}
      const over=have-d,X=at[0]+sin(h)*(i<0?0:over),Z=at[1]-cos(h)*(i<0?0:over),c=crestAt(d),W=c+2.0,rx=cos(h),rz=sin(h),y0=ctx.m.sea.height(X,Z);
      for(let k=0;k<=COLS;k++){const t=k/COLS*2-1,q=W*t,e=.04,w=wakeAt(d,q,v),sl=(wakeAt(d,q+e,v)-wakeAt(d,q-e,v))/(2*e),a=(n*(COLS+1)+k)*3,nl=hypot(sl,1);P[a]=X+rx*q-o.X;P[a+1]=y0+max(-.02,w)+.035;P[a+2]=Z+rz*q-o.Z;N[a]=-sl*rx/nl;N[a+1]=1/nl;N[a+2]=-sl*rz/nl;F[a]=d;F[a+1]=q;F[a+2]=min(1,w/.40)*sst(1,.82,abs(t))}}
    for(const q of all)q.needsUpdate=true}}}
const crestGlsl=()=>`(${crestAt(0).toFixed(3)}+${(crestAt(1)-crestAt(0)).toFixed(4)}*d)`;

/** what kitesurfers.js needs. hero, uB: the rider and his bones; plank: his board; seg(a,b,kind): a piece of rope; drop, bead, burst: water in the air */
export function createTow(ctx,{hero,uB,plank,seg,drop,bead,burst}){const j=hero.joints,BD=bind(j),wake=createWakeMesh(ctx),o3=ctx.org;
  const g=new THREE.CylinderGeometry(.0145,.0145,HANDLE.half*2,14,1);g.rotateZ(PI/2);const bar=new THREE.Mesh(g,daylight(ctx,new THREE.MeshStandardMaterial({color:'#101215',roughness:.8,metalness:0})));bar.name='Kite_handle';bar.frustumCulled=false;bar.matrixAutoUpdate=false;bar.visible=false;ctx.scene.add(bar);const shade=castShadow(ctx,bar);
  const st={knees:.9,lean:0,pull:0,deep:1,look:0,nose:0,to:null};let many=0,rest=[0,0,0];
  const near=(k,v,q,dt)=>st[k]+=(v-st[k])*(1-Math.exp(-dt*q));
  return{hide(){bar.visible=false;wake.mesh.visible=false},
    draw(r,dt,{inside=false,air=[0,0]}={}){const s=r.ski,[ex,ez]=r.hook(),dx=ex-r.X,dz=ez-r.Z,l=hypot(dx,dz)||1,to=[dx/l,0,dz/l],water=r.mode==='ready'||r.mode==='swim'||r.mode==='fall'&&r.y<.05,sea=ctx.m.sea.height(r.X,r.Z),chop=r.mode==='ride'||r.mode==='start'?clamp((ctx.m.sea.feel(r.X,r.Z,'jet')-sea)*.6,-.05,.05):0;
      near('knees',r.mode==='start'||water?1:clamp(r.knees*.85+.10+(r.sq||0)*.6+(r.mode==='air'?.12+.25*r.grab:0)),r.sq?18:14,dt);near('lean',r.lean,12,dt);near('pull',r.hold?clamp(r.pull/14):0,8,dt);near('deep',water?1:r.mode==='start'?1-r.rise:0,water?3:9,dt);near('nose',r.mode==='air'&&r.vy>1?.22:0,8,dt);near('look',r.mode==='air'&&r.wy?clamp(-r.wy*.08,-.6,.6):0,6,dt);
      if(!st.to)st.to=to;st.to=unit(lerp3(st.to,to,1-Math.exp(-dt*10)||1));
      const pose=stance(j,BD,{h:r.h,side:r.side,lean:st.lean,knees:st.knees,to:st.to,pull:st.pull,deep:st.deep,rx:r.rx,axis:r.flip?.axis,ry:r.ry,air:r.mode==='air',grab:r.grab,limp:r.mode==='fall'?1:0,look:st.look,nose:st.nose}),y=r.y+sea+chop,at=[r.X-o3.X,y,r.Z-o3.Z];r.gap=pose.gap;
      for(const[k,R,a,b]of pose.bones){const p=mul(R,a);for(let i=0;i<3;i++)uB[k*3+i].set(R[0][i],R[1][i],R[2][i],b[i]-p[i])}
      const m=hero.mesh;m.matrix.makeTranslation(...at);m.matrixWorldNeedsUpdate=true;hero.visible=plank.visible=true;const W=sea+max(0,r.water(r.X,r.Z));hero.look({ground:W,inside,harness:false,wind:[air[0]-r.vx,r.mode==='air'?-r.vy:0,air[1]-r.vz],time:ctx.time});place(plank.mesh,pose.board.F,add(at,pose.board.p));plank.ground=W;
      const e=k=>uB[k].y*1.70+uB[k].z*.10+uB[k].w;r.eye=[r.X+e(12),y+e(13),r.Z+e(14)];
      // the rope: from the tow eye to where the handle's cords meet; slack, it hangs and lies on the water. Let go, the handle skips along behind the ski
      const F0=[ex-o3.X,s.y+.36,ez-o3.Z];let H=pose.handle,h=add(at,H.p);if(!r.hold){const b=r.trail.list,i=max(0,b.length-1-Math.round((r.rope+1)/.5)),q=b[i]||{X:r.X,Z:r.Z,h:s.h},f=[sin(q.h),0,-cos(q.h)];h=[q.X-o3.X,sea+.03+.03*sin(ctx.time*9)*min(1,s.speed/4),q.Z-o3.Z];if(r.mode==='fall')h=lerp3(add(at,H.p),h,sst(0,.8,r.t));H={F:[[cos(q.h),0,sin(q.h)],UP,f]}}
      rest=h;place(bar,H.F,h);bar.visible=true;shade.ground=sea;const d=unit(sub(F0,h)),knot=add(h,d,HANDLE.yoke);for(const g of[1,-1])seg(add(h,H.F[0],g*(HANDLE.half-.01)),knot,3);const gap=len(sub(F0,knot)),sag=r.hold?clamp((r.rope+.1-r.far)*.9,.0,1.2)+.10*(1-st.pull):.25;let p=knot;for(let i=1;i<=9;i++){const t=i/9,q=lerp3(knot,F0,t);q[1]=max(sea+.02,q[1]-sag*4*t*(1-t));seg(p,q,3);p=q}
      wake.update(r,dt);if(!dt)return;
      // ---------- water off the board: a fan from the edge that digs in, a wash behind him while he is pulled up
      const w=(x,z,y0=.03)=>[r.X+sin(r.h)*z+cos(r.h)*x,W+y0,r.Z-cos(r.h)*z+sin(r.h)*x],R=[cos(r.h),sin(r.h)],v=r.speed;
      if(r.mode==='ride'&&v>3){many+=dt*v*(3+34*abs(r.lean)*(.3+.7*st.pull));while(many>1){many--;const g=sign(r.lean||random()-.5),k=.35+random()*(1+2.4*abs(r.lean)*(.4+st.pull)),p=w(g*.18,.45-random()*1.0);const vel=[r.vx*(.35+.3*random())+R[0]*g*k*1.7,.5+k*1.25,r.vz*(.35+.3*random())+R[1]*g*k*1.7];if(random()<.12)drop(p,vel,.10+random()*.22);else bead(p,vel)}}
      else if(r.mode==='start'){many+=dt*60*(1-r.rise*.6);while(many>1){many--;const g=random()<.5?1:-1,p=w(g*(.2+random()*.5),.3),k=.5+random()*1.6;(random()<.35?drop:bead)(p,[r.vx*.5+R[0]*g*k,.6+k*1.3,r.vz*.5+R[1]*g*k],.15+random()*.3)}}},
    splash(r,v){burst([r.X,0,r.Z],clamp(18+v*9,12,90)|0,clamp(.45+v*.11,.4,1.4),[r.vx,0,r.vz])},get handle(){return rest}}}
