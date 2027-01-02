// The rules of the drone, no drawing in it. Two aircraft with the sticks of a DJI remote in Mode 2, the way they come out of the box: left stick up and down is height, sideways turns; right stick is forward, back,
// left and right. Test: node --test tests/drone.test.mjs
//   camera  the filming drone: let the sticks go and it stands still in the air. Modes C, N, S
//   fpv     the racer one sits in. N and S hold height and place as well, M is by hand: sticks turn the aircraft itself, all the way round, and the left one is the throttle, which stays where it is left
// Speeds in m/s as DJI gives them for the Mini 4 Pro and the Avata 2. h: 0 north and clockwise, X east, Z south, Y up, all in metres
const {sin,cos,min,max,abs,hypot,exp,sqrt,sign,PI,atan2,asin,tan}=Math,clamp=(x,a,b)=>min(b,max(a,x)),wrap=a=>atan2(sin(a),cos(a));
const G=9.81;
/** side: across the ground; up, down; turn: radians a second; push: how hard it can speed up and stop; gimbal: radians a second */
export const MODES={
  camera:{C:{name:'Cine',side:6,up:3,down:3,turn:.75,push:2.4},N:{name:'Normal',side:12,up:5,down:4,turn:1.5,push:5},S:{name:'Sport',side:16,up:5,down:5,turn:2.2,push:7.5}},
  fpv:{N:{name:'Normal',side:8,up:6,down:6,turn:1.7,push:6},S:{name:'Sport',side:16,up:9,down:9,turn:2.4,push:9.5},M:{name:'Manual',roll:8.2,pitch:7.6,yaw:4.2,side:27,thrust:34}}};
export const LIMIT={high:500,home:30,land:.35};   // metres: how high it may go, how high it flies home, how near the ground it lands
const DRAG=[.05,.0405];                            // of the racer by hand: with the speed, and with its square. Full throttle on its side gives 27 m/s
const soft=v=>{v=clamp(v||0,-1,1);return v*(.45+.55*v*v)};   // gentle round the middle, as the stick curves in the app
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l)},spin=(v,k,a)=>{const c=cos(a),s=sin(a),x=cross(k,v),d=(k[0]*v[0]+k[1]*v[1]+k[2]*v[2])*(1-c);return v.map((q,i)=>q*c+x[i]*s+k[i]*d)};
/** where the nose and the top point for a heading, a tilt forward (nose down is over 0) and a roll (right side down is over 0) */
const frame=(h,nose,roll)=>{let f=[sin(h)*cos(nose),-sin(nose),-cos(h)*cos(nose)];const r=[cos(h),0,sin(h)];const u=cross(r,f);return{f,u:spin(u,f,roll)}};

/** sea: {at(X,Z): {y}, height(X,Z): the water, hit(X,Y,Z): what stands there or nothing}. wind(): [where to, m/s] */
export function createDrone(sea,{X,Z,h=0,kind='camera',mode='N',wind=()=>[0,0],bounds}={}){
  const floor=(x,z)=>max(sea.at(x,z).y,sea.height(x,z)),water=(x,z)=>sea.height(x,z)>sea.at(x,z).y,hit=(x,y,z)=>sea.hit?.(x,y,z)||null;
  const d={kind,mode,X,Y:floor(X,Z)+.12,Z,h,vx:0,vy:0,vz:0,turn:0,f:[sin(h),0,-cos(h)],u:[0,1,0],gimbal:kind==='fpv'?.10:-.10,tilt:kind==='fpv'?.35:0,state:'rise',speed:0,high:0,far:0,work:0,near:0,held:false,home:{X,Z,Y:floor(X,Z)},in:{lx:0,ly:0,rx:0,ry:0,gimbal:0},ev:[]};
  let left=0,t=0,safe=[X,d.Y+3,Z,h],safeT=0,said=0,rises=1.8;const say=(k,q={})=>d.ev.push({k,...q}),once=(k,secs=4)=>{if(said>0)return;said=secs;say(k)};
  const hand=()=>d.kind==='fpv'&&d.mode==='M'&&!d.held&&d.state==='fly';
  // held by its own computer: it flies as fast as the sticks say, in the way it looks, and stands when they are let go
  const steady=(dt,I,Q)=>{const go=[soft(I.rx)*Q.side,soft(I.ry)*Q.side],l=hypot(...go),k=l>Q.side?Q.side/l:1;d.turn+=(soft(I.lx)*Q.turn-d.turn)*(1-exp(-dt*7));d.h=wrap(d.h+d.turn*dt);
    const s=sin(d.h),c=cos(d.h);let wx=(s*go[1]+c*go[0])*k,wz=(-c*go[1]+s*go[0])*k,wy=soft(I.ly)*(I.ly>0?Q.up:Q.down);
    // the camera drone sees what is ahead and brakes before it, but not in Sport, as DJI's do. Above the ground it keeps its height by itself
    d.near=0;if(d.kind==='camera'&&d.mode!=='S'&&hypot(wx,wz)>.3){const v=hypot(d.vx,d.vz),u=[wx/hypot(wx,wz),wz/hypot(wx,wz)],see=v*v/(2*Q.push)+v*.35+2.6;for(let q=.8;q<=see;q+=.7){const x=d.X+u[0]*q,z=d.Z+u[1]*q;if(hit(x,d.Y,z)||floor(x,z)>d.Y-.15){const m=q<2.4?0:sqrt(2*Q.push*.8*(q-2.2));if(m<hypot(wx,wz)){wx=u[0]*m;wz=u[1]*m}d.near=q;break}}}
    const gx=(wx-d.vx)*2.6,gz=(wz-d.vz)*2.6,g=hypot(gx,gz),p=g>Q.push?Q.push/g:1,ax=gx*p,az=gz*p;d.vx+=ax*dt;d.vz+=az*dt;d.vy+=clamp((wy-d.vy)*3.4,-Q.push*1.1,Q.push*1.1)*dt;
    // how it hangs in the air for that: against the wind too. The racer's camera leans along with it
    const[to,ms]=wind(d.X,d.Z),dragX=(d.vx-sin(to)*ms)*.16,dragZ=(d.vz+cos(to)*ms)*.16,X_=ax+dragX,Z_=az+dragZ,fore=(X_*s-Z_*c)/G,side=(X_*c+Z_*s)/G;d.lean??=[0,0];const e=1-exp(-dt*8);d.lean[0]+=(clamp(fore,-.6,.6)-d.lean[0])*e;d.lean[1]+=(clamp(side+d.turn*hypot(d.vx,d.vz)*.05,-.6,.6)-d.lean[1])*e;
    const o=frame(d.h,d.lean[0],d.lean[1]);d.f=o.f;d.u=o.u;d.work=clamp(.42+d.vy*.05+hypot(d.vx,d.vz)*.012+abs(d.turn)*.03,.25,1)};
  // by hand: the sticks turn the aircraft round its own axes, the throttle pushes along its top, and nothing else helps
  const manual=(dt,I,Q)=>{const e=1-exp(-dt*22),want=[soft(I.rx)*Q.roll,soft(I.ry)*Q.pitch,soft(I.lx)*Q.yaw];d.rate??=[0,0,0];for(let i=0;i<3;i++)d.rate[i]+=(want[i]-d.rate[i])*e;
    let r=cross(d.f,d.u);d.u=spin(d.u,d.f,d.rate[0]*dt);r=cross(d.f,d.u);d.f=spin(d.f,r,-d.rate[1]*dt);d.u=cross(r,d.f);d.f=spin(d.f,d.u,-d.rate[2]*dt);d.f=unit(d.f);r=unit(cross(d.f,d.u));d.u=cross(r,d.f);
    const on=clamp((I.ly+1)/2,0,1),[to,ms]=wind(d.X,d.Z);d.work+=((on)-d.work)*(1-exp(-dt*16));const T=Q.thrust*d.work**1.79,a=[d.vx-sin(to)*ms*.5,d.vy,d.vz+cos(to)*ms*.5],v=hypot(...a),k=DRAG[0]+DRAG[1]*v;
    d.vx+=(d.u[0]*T-a[0]*k)*dt;d.vy+=(d.u[1]*T-G-a[1]*k*.6)*dt;d.vz+=(d.u[2]*T-a[2]*k)*dt;if(abs(d.f[1])<.97)d.h=atan2(d.f[0],-d.f[2]);d.turn=d.rate[2];d.lean=null};
  // home: up first, then straight there, then down
  const homing=(dt,Q)=>{const dx=d.home.X-d.X,dz=d.home.Z-d.Z,l=hypot(dx,dz),over=max(d.home.Y,floor(d.X,d.Z))+LIMIT.home,I={lx:0,ly:0,rx:0,ry:0},fast=max(8,min(Q.side,12));let vx=0,vz=0,vy=0;
    if(l>1.2){if(d.leg!=='go'&&d.Y<over-.6)vy=Q.up;else{d.leg='go';const v=min(fast,l*.7+.3);vx=dx/l*v;vz=dz/l*v;vy=clamp((over-d.Y)*.8,-2,Q.up);if(l>4)I.lx=clamp(wrap(atan2(dx,-dz)-d.h)*1.4,-1,1)}}else{const up=d.Y-d.home.Y;vx=dx;vz=dz;vy=-clamp(up*.5,.7,Q.down);if(up<2.1){d.state='fly';d.leg=null;say('home');vy=0}}
    const s=sin(d.h),c=cos(d.h),un=v=>{let a=abs(v),x=a;for(let i=0;i<9;i++)x=clamp(x-(x*(.45+.55*x*x)-a)/(.45+1.65*x*x),0,1);return sign(v)*x};I.ry=un((vx*s-vz*c)/Q.side);I.rx=un((vx*c+vz*s)/Q.side);I.ly=un(vy>0?vy/Q.up:vy/Q.down);steady(dt,I,Q)};
  const crash=(what,v)=>{d.state='down';t=0;d.hitY=d.Y;say('crash',{what,v});d.vx*=-.18;d.vz*=-.18;d.vy=what==='water'?-.6:min(0,d.vy)*-.2;d.rate=[0,0,0]};
  const tick=dt=>{const K=MODES[d.kind],Q=d.kind==='fpv'&&d.mode==='M'?hand()?K.M:K.N:K[d.mode],I=d.in;said-=dt;
    if(d.kind==='fpv')d.tilt=clamp(d.tilt+(I.gimbal||0)*dt*.8,-.2,1.2);else d.gimbal=clamp(d.gimbal+(I.gimbal||0)*dt*1.1,-PI/2,PI/3);
    if(d.state==='down'){t+=dt;d.vy-=(water(d.X,d.Z)&&d.Y<=floor(d.X,d.Z)+.1?0:G)*dt;d.X+=d.vx*dt;d.Z+=d.vz*dt;const f=floor(d.X,d.Z)+.1;d.Y+=d.vy*dt;if(d.Y<f){d.Y=f;d.vy*=-.25;d.vx*=.8;d.vz*=.8}d.work*=exp(-dt*6);d.speed=0;
      // set back to where the air was last free, standing still
      if(t>1.5){[d.X,d.Y,d.Z,d.h]=safe;d.vx=d.vy=d.vz=d.turn=0;d.lean=null;const o=frame(d.h,0,0);d.f=o.f;d.u=o.u;d.held=d.mode==='M';d.state='fly';say('again',{held:d.held})}return}
    if(d.state==='landed'){d.vx=d.vz=d.vy=0;d.speed=0;d.work+=(.12-d.work)*(1-exp(-dt*3));const o=frame(d.h,0,0);d.f=o.f;d.u=o.u;d.Y=floor(d.X,d.Z)+.12;if(I.ly>.35){d.state='rise';say('takeoff')}return}
    if(d.state==='rise'){const f=floor(d.X,d.Z);steady(dt,{lx:0,ly:0,rx:0,ry:0},{...Q===K.M?K.N:Q});d.vy=clamp((f+rises-d.Y)*1.8+.12,0,1.6);if(d.Y>f+rises-.12){d.state='fly';d.held=d.mode==='M';say('up',{held:d.held})}}
    else if(d.state==='home'){if(hypot(I.lx,I.ly,I.rx,I.ry)>.5){d.state='fly';d.leg=null;say('stay')}else homing(dt,Q)}
    else if(hand())manual(dt,I,Q);else if(d.held)steady(dt,{lx:0,ly:0,rx:0,ry:0},K.N);else steady(dt,I,Q);
    let x=d.X+d.vx*dt,y=d.Y+d.vy*dt,z=d.Z+d.vz*dt;if(bounds){const k=clamp(x,bounds.X0,bounds.X1),l=clamp(z,bounds.Z0,bounds.Z1);if(k!==x||l!==z){x=k;z=l;d.vx*=.9;d.vz*=.9;once('edge')}}
    if(y>LIMIT.high){y=LIMIT.high;d.vy=min(0,d.vy);once('high')}
    const v=hypot(d.vx,d.vy,d.vz),f=floor(x,z),wet=water(x,z),what=hit(x,y,z);
    if(what&&d.state!=='home'){if(v>(hand()?1.5:3.2))return crash(what,v);x=d.X;z=d.Z;y=hit(x,y,z)?d.Y:y;d.vx*=-.3;d.vz*=-.3;if(d.vy<0)d.vy=0;once('close',3)}
    // near the ground: by hand it hits it; the others come down softly, set themselves down on land, and stay a metre over the water
    if(hand()){if(y<f+.12){if(v>2.2||wet||d.u[1]<.7)return crash(wet?'water':'ground',v);y=f+.12;d.vx*=.9;d.vz*=.9;d.vy=max(0,d.vy)}}
    else if(d.state!=='rise'){const low=f+(wet?.9:LIMIT.land),down=y-low;if(down<3&&d.vy<0)d.vy=max(d.vy,-.45-max(0,down)*1.15);if(down<=0){if(!wet&&I.ly<-.6&&hypot(d.vx,d.vz)<1.2&&!d.held&&d.state==='fly'){y=f+.12;d.state='landed';say('landed')}else{y=max(y,low-.02+(f-floor(d.X,d.Z)));y+=(low-y)*min(1,dt*7);d.vy=max(0,d.vy);if(wet&&I.ly<-.6)once('water')}}}
    d.X=x;d.Y=y;d.Z=z;d.speed=hypot(d.vx,d.vz);d.high=d.Y-d.home.Y;d.far=hypot(d.X-d.home.X,d.Z-d.home.Z);
    if((safeT-=dt)<0&&y>f+1.6&&(d.u[1]>.3||!hand())){safeT=.5;let free=true;for(const[a,b]of[[3,0],[-3,0],[0,3],[0,-3]])if(hit(x+a,y,z+b))free=false;if(free)safe=[x,max(y,f+2.5),z,d.h]}};
  /** the switch on the remote */
  d.set=m=>{if(!MODES[d.kind][m])return false;if(m!==d.mode){d.mode=m;d.held=false;if(m==='M'&&d.state==='fly'){d.rate=[0,0,0]}d.lean=null;say('mode',{m})}else if(d.held)d.held=false;return true};
  /** the pause button: it stands where it is. Pressed again, or the switch moved, it flies on */
  d.brake=()=>{if(d.state==='home'){d.state='fly';d.leg=null;say('stay');return true}if(d.state!=='fly')return false;d.held=!d.held;d.lean=null;if(d.held){const o=frame(d.h,0,0);d.f=o.f;d.u=o.u}say(d.held?'held':'free');return d.held};
  d.goHome=()=>{if(d.state==='home'){d.state='fly';d.leg=null;say('stay')}else if(d.state==='fly'){d.held=false;d.leg=null;d.lean=null;d.state='home';say('rth')}};
  d.step=dt=>{left=min(left+dt,.1);while(left>=1/120-1e-9){left-=1/120;tick(1/120)}};
  d.byHand=hand;
  return d}

/** what its camera sees: a place and three angles for the eye. The filming drone's hangs level in its gimbal; the racer's sits fixed in the nose, turned up a little, and leans and rolls with it */
export function eyeOf(d,calm=false){if(d.kind==='camera')return{X:d.X,Y:d.Y,Z:d.Z,yaw:d.h,pitch:d.gimbal,roll:0};
  if(!d.byHand()&&d.state!=='down'){const l=d.lean||[0,0];return{X:d.X,Y:d.Y,Z:d.Z,yaw:d.h,pitch:d.tilt-.35-(calm?0:l[0]*.45),roll:calm?0:-l[1]*.55}}
  const r=cross(d.f,d.u),f=spin(d.f,r,d.tilt),u=cross(r,f);return{X:d.X,Y:d.Y,Z:d.Z,...anglesOf(f,u)}}
/** forward and up as the angles of the game's eye: turned by yaw, then pitch, then roll */
export function anglesOf(f,u){const pitch=asin(clamp(f[1],-1,1)),yaw=abs(f[1])>.9995?atan2(-u[0]*sign(f[1]),u[2]*sign(f[1])):atan2(f[0],-f[2]),r=[cos(yaw),0,sin(yaw)],up=cross(r,f);return{yaw,pitch,roll:-atan2(u[0]*r[0]+u[1]*r[1]+u[2]*r[2],u[0]*up[0]+u[1]*up[1]+u[2]*up[2])}}
/** the stick modes of the remote: which stick does what. l and r: [right, up] of each thumb */
export const STICKS={2:(l,r)=>({lx:l[0],ly:l[1],rx:r[0],ry:r[1]}),1:(l,r)=>({lx:l[0],ry:l[1],rx:r[0],ly:r[1]}),3:(l,r)=>({rx:l[0],ry:l[1],lx:r[0],ly:r[1]})};
