// Player pose, in metres around the board. The render rig owns no simulation
// state. Both helmet and external cameras use the same nineteen rigid bones.
const {abs, min, max, sin, cos, exp, atan2, hypot, sqrt, PI} = Math;
const Y=[0,1,0], X=[1,0,0], Z=[0,0,1], zero=[0,0,0];
const clamp=(v,a=0,b=1)=>max(a,min(v,b)), mix=(a,b,t)=>a+(b-a)*t;
function smooth(a,b,x){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
const sub=(a,b)=>add(a,b,-1), scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const lerp=(a,b,t)=>add(a,sub(b,a),t);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>sqrt(dot(a,a)), unit=(a,f=Y)=>{const l=len(a);return l>1e-7?scale(a,1/l):f};
const dir=a=>[sin(a),0,-cos(a)], wrap=a=>atan2(sin(a),cos(a));
const local=(F,v)=>[dot(F[0],v),dot(F[1],v),dot(F[2],v)];
const mul=([x,y,z],v)=>add(add(scale(x,v[0]),y,v[1]),z,v[2]);
const relative=(to,from)=>[mul(to,local(from,X)),mul(to,local(from,Y)),mul(to,local(from,Z))];
const reject=(v,n)=>add(v,n,-dot(v,n));
function tangent(n,p){
  const t=reject(p,n);
  return dot(t,t)>1e-8?unit(t):unit(reject(abs(n[1])<.8?Y:X,n));
}
function frame(d,p){
  const x=unit(d,X),z=tangent(x,p);
  return [x,cross(z,x),z];
}
function upright(a,lean,bank=0){
  const f=dir(a),left=dir(a-PI/2);
  const up=unit(add(add(scale(Y,cos(lean)),f,-sin(lean)),left,bank));
  const x=unit(cross(up,f),left);
  return [x,up,cross(x,up)];
}
function rotate(v,n,a){
  return add(add(scale(v,cos(a)),cross(n,v),sin(a)),n,dot(v,n)*(1-cos(a)));
}
const lengths=new WeakMap(), poses=new WeakMap();
function measure(j){
  if(lengths.has(j))return lengths.get(j);
  const data=['L','R'].map((s,i)=>{
    const u=j['ua'+s],e=j['fa'+s],w=j['ha'+s],h=j['th'+s],k=j['sh'+s],a=j['fo'+s];
    const elbow=sub(e,lerp(u,w,.5)),g=i?-1:1;
    return {s,g,u,e,w,h,k,a,i,arm:[len(sub(e,u)),len(sub(w,e))],
      leg:[len(sub(k,h)),len(sub(a,k))],
      upper:frame(sub(e,u),elbow),fore:frame(sub(w,e),elbow),
      thigh:frame(sub(k,h),Z),shin:frame(sub(a,k),Z),
      hand:frame(j['ax'+s],sub(j['kn'+s],w)),
      wrist:sub(w,j['grip'+s])};
  });
  lengths.set(j,data);return data;
}
// Solve a joint on a circle, away from both the straight and folded singularities.
// Transport the bend plane to the next frame before steering it towards the pole.
function hinge(a,b,[l,m],hint,state,key,dt){
  const d=sub(b,a),L=len(d),n=unit(d,Z);
  let p=tangent(n,hint);
  if(state[key]){
    const prev=tangent(n,state[key]);
    const angle=atan2(dot(cross(prev,p),n),clamp(dot(prev,p),-1,1));
    p=rotate(prev,n,clamp(angle*(1-exp(-dt*24)),-8*dt,8*dt));
  }
  state[key]=p;
  const x=(L*L+l*l-m*m)/(2*max(1e-6,L));
  return [add(add(a,n,x),p,sqrt(max(0,l*l-x*x))),p];
}
function within(p,c,limit){
  const d=sub(p,c),l=len(d);
  return l>limit?add(c,d,limit/l):p;
}
function footFrame(B,g){
  const t=g*.21;
  return [add(scale(B[0],cos(t)),B[2],-sin(t)),B[1],add(scale(B[0],sin(t)),B[2],cos(t))];
}

export function animateRider(r,j,U,dt,wind,sea=0,rig=null){
  dt=clamp(dt,0,.05);
  let st=poses.get(r);
  if(!st){st={};poses.set(r,st)}
  const ease=(key,target,rate)=>st[key]=mix(st[key]??target,target,1-exp(-dt*rate));
  const heading=(key,target,rate,speed)=>{
    const a=st[key]??target,d=wrap(target-a);
    return st[key]=wrap(a+clamp(d*(1-exp(-dt*rate)),-speed*dt,speed*dt));
  };
  r.touch=null;
  const bones=measure(j),t=r.ph,ctl=r.in||{},speed=abs(r.u);
  const turn=r.turnTo!=null, th=r.th||0, toes=turn?(r.tb?-r.cs:0):th;
  const side=r.side>0?1:-1,air=r.mode==='air',sit=r.mode==='sit'||r.mode==='wipe';
  const riding=!sit&&!r.lost&&!r.kd&&!r.released;
  const speedK=smooth(1,7.5,speed),edge=clamp(r.edg??.45);
  const load=ease('drive',riding&&!air?speedK*(.73+.27*edge):0,7);
  const steer=ease('steer',clamp(r.steer,-1,1),19);
  const grab=ease('grab',smooth(.02,.98,r.grab||0),17);
  const boardOff=ease('board',r.bo||0,25);
  const float=ease('float',sit||r.lost?1:0,8);
  const swimming=ease('swim',r.lost?clamp(r.swim??.75):0,5);
  const flight=ease('flight',air?1:0,12);
  const loading=ease('loading',clamp((.70-r.hp)/.22)*Number(r.mode==='ride'||r.mode==='load'),13);
  const pull=ease('pull',clamp(r.E??1,0,1.4),7);
  const heading0=wind+r.off+PI*toes;
  const yaw=heading('yaw',heading0,27,4.8);
  const gRear=ease('rear',side*cos(PI*toes),6);
  const bank=ease('bank',r.edge*(turn?(r.tb?-1:1):cos(PI*th)),22);
  const pitch=ease('pitch',r.pitch*cos(PI*toes)-grab*gRear*.44,17);
  // Both ankles come from the actual centres and duck angle of the pads.
  const bx=add(scale(dir(yaw-PI/2),cos(pitch)),Y,-sin(pitch));
  const by=tangent(bx,add(scale(Y,cos(bank)),dir(yaw),-sin(bank)));
  const B=rig?.board??[bx,by,cross(bx,by)];
  const bo=rig?.offset??mul(B,[gRear*.30*boardOff,.35*boardOff,-.22*boardOff]);
  const kite=unit(r.D),flat=hypot(kite[0],kite[2]);
  const windAim=wind+wrap(atan2(kite[0],-kite[2])-wind)*smooth(.06,.48,flat);
  // Turn through the hips first, then share the remaining yaw across the spine.
  // On toeside the shoulder looks over the same side throughout the transition.
  let delta=wrap(windAim-yaw);
  if(abs(th)>.52&&abs(delta)>2.38&&delta*th>0)delta-=Math.sign(th)*2*PI;
  const twist=ease('turn',clamp(delta,-2.72,2.72),9);
  const hipYaw=yaw+clamp(.31*twist,-.72,.72);
  const chestYaw=yaw+clamp(.84*twist,-1.65,1.65);
  const gaze=heading('look',chestYaw+clamp(wrap(wind+r.face+r.look-chestYaw),-.91,.91)*.68,9,3.8);
  const pressure=clamp(.14+load*.68+edge*.13+pull*.07);
  const landing=clamp(-r.squat,-.08,.22);
  // A freed hand trails over the water. The turn alone sets the body: nothing
  // bends or leans to make the hand reach, so it only touches in a deep carve.
  const loose=s=>(rig?.hands?.[s]?.h||0)*(1-(rig?.hands?.[s]?.a||0));
  const glide=riding&&!air&&!(r.grab>.05)&&!ctl.at&&!(r.swim>.05)&&abs(th)<.5;
  const skim=ease('skim',glide?smooth(3,6,speed)*max(loose('L'),loose('R')):0,4.5);
  // In a hard carve the whole body inclines with the board, long and straight.
  // This comes from the turn (edge angle), whether or not a hand is free.
  const carving=ease('carving',glide?smooth(3,6,speed)*smooth(.38,.8,bank):0,4.5);
  const skimSide=ease('skimSide',loose('L')>loose('R')?1:-1,6);
  const tuck=flight*clamp((.754-r.hp)*3.8);
  const crouch=clamp(.5*loading+float*.91+tuck*.66+landing*3.6+grab*.48,0,1);
  const body=ease('body',clamp(.13+.44*pressure+.28*(r.lean-.62)-.12*flight-.06*loading+.21*float-.25*grab,.04,.87),8.5)+carving*.42;
  const shift=gRear*(.048+.097*load+.035*loading-.038*flight);
  const heave=.007*load*(sin(t*5.4)+.45*sin(t*8.1));
  const legSize=(bones[0].leg[0]+bones[0].leg[1])/.858;
  const travel=legSize*clamp(.735+.037*load-.244*crouch-.025*grab+heave,.398,.788);
  const legTilt=clamp((.09+.135*load+.18*crouch+.04*edge)*cos(PI*th)+.19*tuck+carving*.40,-.46,.53+carving*.40);
  const rear=gRear>=0?'L':'R',front=rear==='L'?'R':'L';
  const gr=rig?.grip??[0,.426,-.104],grabbing=gr[0]?front:rear;
  const bankBody=steer*.045-gRear*.028+grab*(grabbing==='L'?1:-1)*.58+carving*skimSide*.30;
  const hipLean=body+.084*load-.13*crouch;
  const P=upright(hipYaw,hipLean,bankBody*.31);
  const Sp=upright(mix(hipYaw,chestYaw,.52),mix(hipLean,body,.45),bankBody*.62);
  const C=upright(chestYaw,body-.08*crouch,bankBody);
  const Ne=upright(chestYaw+wrap(gaze-chestYaw)*.54,body*.54,bankBody*.6);
  const peer=ease('peer',smooth(.35,.85,abs(ctl.x||0))*load,6);
  const He=upright(gaze+peer*clamp(wrap(windAim-gaze),-.45,.45),body*.16-.07-.15*flight+.23*peer,bankBody*.28);
  let pelvis=add(mul(B,[shift,.11,-.047]),unit(add(by,B[2],-legTilt)),travel);
  pelvis[1]+=rig?.height||0;
  const legs=bones.map(b=>{
    const F=footFrame(B,b.g);
    const strap=add(mul(B,[b.g*.25,.036,0]),mul(F,[0,b.a[1],-.055]));
    let ankle=add(strap,mul(B,[b.g*.05,.03+.055*b.g*sin(t*3.8),-.12]),swimming);
    ankle[1]+=rig?.height||0;
    if(b.s===front&&r.foot>0)ankle=add(ankle,mul(B,[b.g*.38,.21,.46]),r.foot);
    return {F,ankle,hip:mul(P,sub(b.h,j.pelvis)),radius:(b.leg[0]+b.leg[1])*.981};
  });
  // Move the root if a compression or a change of tack would stretch either leg.
  for(let pass=0;pass<3;pass++)for(const l of legs)
    pelvis=within(pelvis,sub(l.ankle,l.hip),l.radius);
  const follow=(p,F,x,y)=>add(p,mul(F,sub(y,x)));
  const sp=follow(pelvis,P,j.pelvis,j.spine),ch=follow(sp,Sp,j.spine,j.chest);
  const neck=follow(ch,C,j.chest,j.neck),head=follow(neck,Ne,j.neck,j.head);
  const hook=follow(pelvis,P,j.pelvis,j.hook),ax=dir(hipYaw-PI/2);
  const rx=r.rx||0,ry=r.ry||0,rot=v=>rotate(rotate(v,ax,rx),Y,ry);
  const spin=abs(rx)+abs(ry)>1e-7, point=v=>spin?add(hook,rot(sub(v,hook))):v;
  function put(id,F,bind,to,fixed=false){
    if(spin&&!fixed){F=F.map(rot);to=point(to)}
    const d=sub(to,mul(F,bind));
    for(let i=0;i<3;i++)U[id*3+i].set(F[0][i],F[1][i],F[2][i],d[i]);
  }
  put(0,P,j.pelvis,pelvis);put(1,Sp,j.spine,sp);put(2,C,j.chest,ch);
  put(3,Ne,j.neck,neck);put(4,He,j.head,head);
  if(grab>.001){
    const shoulder=follow(ch,C,j.chest,j['ua'+grabbing]);
    const rail=add(bo,mul(B,[side*gr[1],.045,gr[2]]));
    const v=sub(shoulder,rail),l=len(v);
    const move=scale(unit(v),max(0,l-.49)*grab);
    // Draw the board up into the hand, keeping the knee bend on the toe side.
    for(let i=0;i<3;i++)bo[i]+=move[i];
    for(const a of legs)a.ankle=add(a.ankle,move);
  }
  if(!r.lost)put(18,B,zero,bo);
  else{
    const b=r.lost,c=cos(b.a),s=sin(b.a),f=b.flip+.05*sin(t*1.7);
    put(18,[[c,0,s],[s*sin(f),cos(f),-c*sin(f)],[-s*cos(f),sin(f),c*cos(f)]],zero,
      [b.X-r.X,sea+b.y+.02+.02*sin(t*2.1)-r.y,b.Z-r.Z],true);
  }
  for(const b of bones){
    const l=legs[b.i],hip=add(pelvis,l.hip);
    if(r.foot>.001||boardOff>.001||grab>.001)l.ankle=within(l.ankle,hip,l.radius);
    const pole=add(add(l.F[2],B[0],b.g*.14),P[2],.29);
    const [knee,bend]=hinge(hip,l.ankle,b.leg,pole,st,'k'+b.s,dt);
    const id=11+3*b.i;
    put(id,relative(frame(sub(knee,hip),bend),b.thigh),b.h,hip);
    put(id+1,relative(frame(sub(l.ankle,knee),bend),b.shin),b.k,knee);
    put(id+2,l.F,b.a,l.ankle);
  }

  // Keep the bar across the chest even when the kite crosses the zenith or
  // the rider spins underneath it. The lines continue to the real flying kite.
  const raw=spin?rotate(rotate(kite,Y,-ry),ax,-rx):kite;
  const dx=ease('kiteX',dot(raw,C[0]),18),dy=ease('kiteY',dot(raw,C[1]),18);
  const dz=ease('kiteZ',dot(raw,C[2]),18);
  const D=unit(mul(C,[clamp(dx,-.53,.53),clamp(dy,-.5,.94),max(.40,dz)]));
  const sideAxis=tangent(D,C[0]),tilt=steer*.57;
  const x=add(scale(sideAxis,cos(tilt)),D,-sin(tilt));
  const y=tangent(x,D),BB=[x,y,cross(x,y)];
  const slide=rig?r.slide:(r.slide=ease('sheet',clamp(ctl.pow??.5),14));
  const aside=ease('aside',clamp(ctl.aside||0,-1,1),13);
  const center=follow(ch,C,j.chest,lerp(bones[0].u,bones[1].u,.5));
  const aim=add(add(hook,D,.475-.182*slide),sideAxis,-.128*aside);
  const a=local(C,sub(aim,center));
  // The grip sits beyond the wrist. Reduce reach as the bar is pulled in.
  const armDir=unit(mul(C,[clamp(a[0]*.78,-.225,.225),clamp(a[1],-.275,.29),max(.31,a[2])]));
  let bar=add(center,armDir,.558-.112*slide+.014*load);
  const off=(r.swim>.4||abs(th)>.5)?front:(r.offS||rear);
  const arms=bones.map(b=>{
    const shoulder=follow(ch,C,j.chest,b.u);
    const meta=rig?.hands?.[b.s];
    const open=meta?smooth(.01,.99,meta.h):ease('free'+b.s,b.s===off?smooth(.01,.99,r.free||0):0,15);
    const catchBoard=b.s===grabbing?grab:0;
    // A flexed elbow raises the forearm. Roll the grip with it instead of
    // aiming the knuckles at the kite when the hand comes in.
    const rolled=clamp(.27+.34*slide-.19*b.g*steer,.15,.71);
    const normal=unit(add(armDir,C[1],rolled));
    const hand=relative(frame(scale(x,b.g),normal),b.hand);
    const offset=add(scale(x,(.148-.088*(meta?.m||0))*b.g),mul(hand,b.wrist));
    return {shoulder,open,catchBoard,normal,hand,offset,
      radius:(b.arm[0]+b.arm[1])*.98,anchor:sub(shoulder,offset)};
  });
  // Project ONE shared bar into both wrist reach spheres. This keeps the hands
  // on their grips without stretching the forearms when one end is pulled.
  for(let pass=0;pass<5;pass++)for(const a of arms)
    bar=within(bar,a.anchor,a.radius);
  for(const b of bones){
    const {shoulder,open,catchBoard,normal,hand,offset,radius}=arms[b.i];
    const free=max(open,catchBoard);
    let wrist=add(bar,offset),H=hand;
    if(free>.0001){
      const balance=rig?.hands?.[b.s]?.b??0;
      const hang=mul(C,[b.g*(.32+.12*balance),-.319+.22*balance+.022*sin(3.2*t),-.088]);
      const stroke=mul(C,[b.g*.32,-.16+.08*sin(t*3),.34]);
      const reach=add(shoulder,lerp(hang,stroke,swimming));
      const rail=add(bo,mul(B,[side*gr[1],.069,gr[2]]));
      const target=lerp(reach,rail,catchBoard/max(.00001,free));
      // The free hand sweeps outside the ribs on release and re-grip.
      wrist=add(lerp(wrist,target,free),C[0],b.g*.125*sin(PI*free));
      wrist=within(wrist,shoulder,radius);
      const low=skim*open*(1-catchBoard);
      if(low>.001){
        // A long easy arm, out on its own side and trailing behind the board.
        const water=(rig?.height||0)+.015,h=shoulder[1]-water,L=radius*.975,tip=.165,go=dir(yaw);
        const out=unit([C[0][0]*b.g-kite[0]*.8-go[0]*.6,0,C[0][2]*b.g-kite[2]*.8-go[2]*.6],C[0]);
        const near=smooth(L+tip+.16,L+tip-.03,h);
        const drop=mix(.80,clamp(h/(L+tip),.05,.97),near);
        const trail=add(add(shoulder,out,L*sqrt(1-drop*drop)),Y,-L*drop);
        wrist=within(lerp(wrist,trail,low),shoulder,radius);
        const end=add(wrist,unit(sub(wrist,shoulder)),tip);
        if(low>.6&&abs(end[1]-water)<.05)r.touch=[end[0],water,end[2]];
      }
      const knuckles=unit(lerp(normal,unit(sub(wrist,shoulder)),free),normal);
      const axis=unit(lerp(scale(x,b.g),mul(C,[b.g*.59,.21,-.74]),free));
      H=relative(frame(axis,knuckles),b.hand);
    }
    const trim=rig?.hands?.[b.s]?.a||0;
    if(trim>.001){
      const target=add(add(hook,unit(sub(bar,hook)),r.atK==='loop'?.14:.62),mul(hand,b.wrist));
      wrist=within(lerp(wrist,target,smooth(0,1,trim)),shoulder,radius);
    }
    const delta=sub(wrist,shoulder);
    if(len(delta)<.152)wrist=add(shoulder,unit(delta,C[2]),.152);
    const pole=mul(C,[b.g*(.29+.18*free),-.95,-.24-.24*slide]);
    const [elbow,bend]=hinge(shoulder,wrist,b.arm,pole,st,'el'+b.s,dt);
    const id=5+3*b.i;
    put(id,relative(frame(sub(elbow,shoulder),bend),b.upper),b.u,shoulder);
    put(id+1,relative(frame(sub(wrist,elbow),bend),b.fore),b.e,elbow);
    put(id+2,H,b.w,wrist);
  }
  put(17,BB,zero,bar);
  const middle=unit(sub(bar,hook),D),left=tangent(middle,sideAxis);
  const MF=[left,middle,cross(left,middle)];
  return {bar:point(bar),hook,BB:spin?BB.map(rot):BB,MF:spin?MF.map(rot):MF};
}

// Map the game's gestures to continuous targets. A moving hand keeps its
// identity across a tack until it settles back on its grip.
export function ridePose(r,j,U,dt,wind,sea,board,grip,height,carveRange){
  const k=rate=>1-exp(-rate*clamp(dt,0,.05));
  const I=r.in, front=r.side>0?'R':'L',rear=front==='R'?'L':'R';
  const riding=!r.air&&!r.swim&&['ride','turn','load','carve'].includes(r.mode);
  r.go=mix(r.go??Number(riding),Number(riding),k(6));
  const carve=riding&&!I.off&&(abs(r.th||0)<.3||r.mode==='carve')
    ?smooth(carveRange[0],carveRange[1],abs(r.od||0))*smooth(3,6,abs(r.u)):0;
  r.arm=mix(r.arm||0,carve,k(carve>(r.arm||0)?8:4.3));
  if(!r.armS||r.arm<.05)r.armS=front;
  r.foot=mix(r.foot||0,r.air&&r.footT>0?1:0,k(10));
  r.slide=mix(r.slide??.5,clamp(I.pow??.5),k(16));
  const balance=r.arm>.02&&!I.off?r.arm:0;
  const loose=r.swim>.4||abs(r.th||0)>.5?front:balance?r.armS:rear;
  const off=r.swim>.4||r.mode==='wipe'||r.grab>.3?null:I.off;
  const busy=I.at?(off||'R'):null;
  if(I.at)r.atK=I.at;
  const H=r.hands??={L:{h:0,m:0,a:0,b:0},R:{h:0,m:0,a:0,b:0}};
  for(const s of ['L','R']){
    const w=H[s];
    const to=(key,x,rate)=>{w[key]=mix(w[key],x,k(rate));if(abs(w[key]-x)<.002)w[key]=x};
    to('b',balance&&!off&&s===loose?1:0,8);
    to('h',r.grab>.3||busy===s?0:off?Number(off===s):s===loose?max(r.free||0,balance):0,10);
    to('m',off&&I.mid&&off!==s?1:0,9);
    to('a',busy===s?1:0,12);
  }
  const sign=r.side>0?1:-1;
  const offset=r.bo>.01?mul(board,[sign*.34*r.bo,.42*r.bo,-.34*r.bo]):[0,0,0];
  offset[1]+=height;
  return animateRider(r,j,U,dt,wind,sea,{board,offset,height,hands:H,grip});
}

