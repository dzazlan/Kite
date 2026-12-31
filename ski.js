// The rules of the jet ski: gas, steering, sliding, waves, beaches. No drawing in it. Test: node --test tests/ski.test.mjs
// h: where the bow points, 0 north and clockwise, as everywhere in the game. u: speed forward, slip: speed to the right (m/s). pitch: bow up, roll: right side down (radians)
import {probe,slopePush,createCrest} from './world/float.js';
const {sin,cos,min,max,abs,hypot,exp,sign,atan}=Math,clamp=(x,a,b)=>min(b,max(a,x)),sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const G=9.81,PUSH=9.1,LONG=1.35,WIDE=.55,DEEP=.42,TOP=25.5;   // the jet's push (m/s²); from the middle to bow and stern (m); water it needs to run freely (m)
/** the tightest circle it can turn in at v m/s, in metres: about a length when slow, a wider bend at full speed */
export const radiusAt=v=>2.8+.03*v*v;
/** sea: {at(X,Z): {sd, depth}, height(X,Z), hit(X,Y,Z)}. bounds: where the world ends. in: steer -1 to 1 (right), gas and brake 0 to 1; lean -1 to 1, in the air only: over 0 the bow comes up */
export function createSki(sea,{X,Z,h=0,bounds}={}){
  const s={X,Z,h,u:0,slip:0,turn:0,y:sea.height(X,Z),vy:0,pitch:0,roll:0,wp:0,wr:0,gas:0,steer:0,air:0,speed:0,vx:0,vz:0,depth:9,slam:0,time:0,in:{steer:0,gas:0,brake:0,lean:0},ev:[]};let left=0,beached=0,bumped=0,high=0,aim=0;const water={},crest=createCrest({from:1.5,keep:.8,most:4.5});
  const ground=(x,z)=>sea.at(x,z),wet=(x,z)=>{const g=ground(x,z);return g.sd<-1&&g.depth>.16};
  const tick=dt=>{const I=s.in,ease=(k,to,q)=>s[k]+=(to-s[k])*(1-exp(-dt*q));s.time+=dt;ease('gas',clamp(I.gas,0,1),I.gas>s.gas?5:7);ease('steer',clamp(I.steer,-1,1),7);
    const fly=s.air>0,v=abs(s.u),here=ground(s.X,s.Z);const out=here.depth>s.depth;s.depth=here.depth;
    // the jet pushes only in the water. The hull has to climb over its own wave first, then it planes with less drag; in very shallow water sand and weed hold it back
    let a=fly?0:s.gas*PUSH*(.52+.48*sst(1,9,s.u))*(1-sst(TOP-5,TOP+1.5,s.u))-s.u*(.062+.0080*v)-sign(s.u)*min(v,1)*.52-(fly?0:(1-s.gas)*s.u*.082*sst(1.5,6,v));   // without gas the hull falls off the plane and digs in: from 48 km/h it stops in 40 to 50 m (SAE 2005-01-1176)
    // a swell's face: it climbs slower and runs down faster
    if(!fly)a+=slopePush(water.along||0,.8);if(!fly){a-=s.u*(out?.5:2.2)*(1-sst(.15,DEEP,here.depth));if(I.brake>0)a-=I.brake*(s.u>.4?5.5+.10*v:2.6*(1-clamp(-s.u/2.9,0,1)))}
    s.u+=a*dt;
    // the nozzle turns with the handlebar: without gas there is little to steer with
    const bite=fly?.12:.42+.58*s.gas,rate=v/radiusAt(v)+.9*s.gas*(1-sst(1,6,v));ease('turn',s.steer*bite*rate*(s.u<-.2?-1:1),fly?.6:7.5-2.5*sst(8,22,v));
    s.h+=s.turn*dt;
    // the way it runs does not turn at once with the bow: it slides outwards and the hull's edges catch it
    const c=cos(s.turn*dt),q=sin(s.turn*dt),u=s.u*c+s.slip*q;s.slip=s.slip*c-s.u*q;s.u=u;if(!fly){const grip=3.6+2.8*sst(6,20,v),lost=s.slip*(1-exp(-dt*grip));s.slip-=lost;s.u-=abs(lost)*.06*sign(s.u)}
    const f=[sin(s.h),-cos(s.h)],r=[cos(s.h),sin(s.h)];s.vx=f[0]*s.u+r[0]*s.slip;s.vz=f[1]*s.u+r[1]*s.slip;s.speed=hypot(s.vx,s.vz);
    let x=s.X+s.vx*dt,z=s.Z+s.vz*dt;beached-=dt;bumped-=dt;
    if(bounds){const k=clamp(x,bounds.X0,bounds.X1),l=clamp(z,bounds.Z0,bounds.Z1);if(k!==x||l!==z){x=k;z=l;s.u*=1-dt*3;if(bumped<0)s.ev.push({k:'edge'});bumped=4}}
    // the beach: it runs up on the sand and stands. Moved away from the land it always may
    const now=ground(x,z);if(!wet(x,z)&&now.sd>=here.sd-1e-4){if(beached<0&&s.speed>1.5)s.ev.push({k:'beach',v:s.speed});if(s.speed>.5)beached=1.5;const k=hypot(ground(s.X+1,s.Z).sd-here.sd,ground(s.X,s.Z+1).sd-here.sd)||1,n=[(ground(s.X+1,s.Z).sd-here.sd)/k,(ground(s.X,s.Z+1).sd-here.sd)/k],into=max(0,s.vx*n[0]+s.vz*n[1]);s.vx-=n[0]*(into+.25);s.vz-=n[1]*(into+.25);s.u=(s.vx*f[0]+s.vz*f[1])*exp(-dt*5);s.slip=(s.vx*r[0]+s.vz*r[1])*exp(-dt*5);x=s.X+s.vx*dt;z=s.Z+s.vz*dt;if(ground(x,z).sd>here.sd+1e-4){x=s.X;z=s.Z}}
    else if(sea.hit?.(x+f[0]*LONG*sign(s.u||1),s.y+.4,z+f[1]*LONG*sign(s.u||1))){if(bumped<0)s.ev.push({k:'bump',v:s.speed});bumped=.8;s.u=-clamp(s.u*.35,-3,3)-sign(s.u||1)*.4;s.slip=0;x=s.X;z=s.Z}
    s.X=x;s.Z=z;
    // up and down: it rests on the water under bow, stern and both sides; the water only pushes up, so off a wave at speed it flies
    const w=probe(sea.height,x,z,s.h,LONG,WIDE,water),mid=sea.height(x,z),plane=sst(4,13,s.u),rest=(w.y*4+mid*2)/6+.10*plane,deep=rest-s.y,wasUp=s.air;
    // the top of a steep wave throws it up
    const up=s.air>0?0:crest.step(dt,w.along,s.u);if(up){s.vy=max(s.vy,up);s.y=max(s.y,rest+.04);s.air=1e-3;s.fall=s.vy;aim=atan(w.along)*.7+.06}
    if(!up&&deep>-.03&&!(s.air>0&&s.air<.25&&s.vy>0)){const k=deep*68-(s.vy-(s.surge||0))*8.5;s.vy=min(4.6,s.vy+max(-G*1.2,k)*dt);if(wasUp>.12&&s.vy-(s.surge||0)<-.8||wasUp>.3){
        // coming down flat or bow first on the slope that is there it keeps its way; across it, it slams
        const off=abs(s.pitch-atan(w.along));s.slam=clamp(-(s.fall||0)/6+max(0,off-.18)*1.6,0,1);s.ev.push({k:'land',secs:wasUp,sink:-s.fall,high,rough:off>.35});s.u*=1-.06*s.slam-.22*sst(.25,.7,off)}s.air=0;high=0}
    else{s.vy-=G*dt;s.air+=dt;s.fall=s.vy;high=max(high,s.y-rest)}
    s.surge=(rest-(s.rest??rest))/dt*.9;s.rest=rest;s.y+=s.vy*dt;if(s.y<rest-.2){s.y=rest-.2;s.vy=max(s.vy,0)}s.slam*=exp(-dt*5);
    // the bow: up while it climbs on its wave, then a little up while it planes; along the wave's slope. In the air the rider tips it (lean) and left alone it slowly drops. And the lean into the turn
    const hump=.17*s.gas*sst(.5,4,s.u)*(1-sst(7,13,s.u)),lie=atan(w.along),side=w.side*2*.5,lean=clamp(s.in.lean||0,-1,1);
    let wantP=lie*.9+hump+.075*plane-.05*s.in.brake*sst(2,8,s.u),wantR=clamp(s.turn*s.u*.034,-.35,.35)-side*.7;
    if(s.air>.05){aim=clamp(aim+(lean*1.25-.16*(1-abs(lean)))*dt,-.55,.6);wantP=aim;wantR=s.roll*.98}else aim=s.pitch;
    s.wp+=((wantP-s.pitch)*(s.air>.05?22:46)-s.wp*(s.air>.05?8:9.5))*dt;s.pitch=clamp(s.pitch+s.wp*dt,-.6,.7);s.wr+=((wantR-s.roll)*38-s.wr*9)*dt;s.roll=clamp(s.roll+s.wr*dt,-.7,.7)};
  s.step=dt=>{left=min(left+dt,.1);while(left>=1/120-1e-9){left-=1/120;tick(1/120)}};
  return s}
