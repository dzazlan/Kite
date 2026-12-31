// The rules of wakeboarding behind the jet ski: the rope, the wake, the board's edges, the pop, tricks, falls, and the driver. No drawing in it. Test: node --test tests/wakeboard.test.mjs
// What it is built on: 30 to 34 km/h for jumping the wake and 20 to 25 to begin with; a short rope behind a jet ski, where its wake still stands steep; a cut that starts early and gets harder all the way to the wake;
// standing up tall at its top ("pop"), the handle at the hip; landing on the far side of the second wake; staying in a ball in the deep water start until the board planes.
// X east, Z south, metres, seconds, radians. h: 0 north and clockwise, as everywhere in the game.
import {createSki} from './ski.js';import {probe,slopePush,createCrest} from './world/float.js';
const {sin,cos,min,max,abs,hypot,exp,sign,atan2,sqrt,round,PI}=Math,TAU=PI*2,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},wrap=a=>atan2(sin(a),cos(a));

// ---- to be tuned
export const TOW={
  rope:15,                       // metres from the stern to his hands
  speed:{least:20,most:38,step:2,first:30},   // km/h the driver holds
  crest:[.62,.088],              // how far from the middle the wake's two crests run: at the stern, and more with every metre behind it
  height:.46,                    // metres, the wake at its best
  out:.80,                       // how far the board turns out of the way with the edge fully in (radians)
  wide:[.30,.56],                // sideways as a share of the rope: from here the edge begins to lose against it, and here it is over
  g:8.8,                         // a little less than the earth's, so that there is time for a trick
  pop:3.2,                       // m/s upwards from a perfect cut and a perfect stand at the top
  spin:7.4,flip:7.0,             // how fast he turns (rad/s); with his knees pulled up a third faster
};
/** The wake d metres behind the stern, q metres to the right of the middle, at v m/s: its height. Slower the wake is soft, faster it is lower and firm */
export const crestAt=d=>TOW.crest[0]+TOW.crest[1]*max(0,d);
export const highAt=(d,v)=>TOW.height*sst(2.5,6,v)*(1-.25*sst(8,11,v))*sst(.5,7,d)*exp(-max(0,d-15)/20);
export const firmAt=v=>mix(.45,1,sst(5.5,8.6,v));
export const wakeAt=(d,q,v)=>{if(d<0)return 0;const c=crestAt(d),H=highAt(d,v),a=abs(q),s=a>c?.80:.55;return H*exp(-(((a-c)/s)**2))-.10*H*exp(-((q/(c*.6))**2))};
/** what one does in the air, by the side one came from (heel or toe) and the stick: down or up */
export const FLIPS={heel:{down:{name:'Tantrum',pts:220,axis:'across',way:-1},up:{name:'Heelside backroll',pts:200,axis:'along',way:1}},toe:{down:{name:'Toeside backroll',pts:240,axis:'along',way:-1},up:{name:'Toeside front flip',pts:260,axis:'across',way:1}}};

/** The way the jet ski has gone: points a little apart, to find out where in the wake somebody is */
export function createTrail(gap=.5,keep=110){const l=[];return{list:l,
  add(X,Z,h){const e=l[l.length-1];if(!e||hypot(X-e.X,Z-e.Z)>=gap)l.push({X,Z,h});if(l.length>keep)l.shift()},clear(){l.length=0},
  /** {d: metres behind the stern along the way, q: metres to the right of it, h: how the way runs there} */
  find(X,Z,s){let b=null,bd=1e9,bi=0;for(let i=l.length-1;i>=0;i--){const e=l[i],m=(e.X-X)**2+(e.Z-Z)**2;if(m<bd){bd=m;b=e;bi=i}}if(!b)b={X:s.X,Z:s.Z,h:s.h};
    const f=[sin(b.h),-cos(b.h)],dx=X-b.X,dz=Z-b.Z,last=l[l.length-1]||b;let way=hypot(s.X-last.X,s.Z-last.Z);way+=(l.length-1-bi)*gap*1.0;return{d:way-(dx*f[0]+dz*f[1])-1.7,q:dx*cos(b.h)+dz*sin(b.h),h:b.h}}}}

/** The water he may use: what hangs together with (X, Z) by way of deep water, no farther than far from there, and a cell away from every edge. Behind a reef the open sea is deep too, but one does not get there. Asked for once, then known */
export function basin(free,X,Z,{far=340,cell=16}={}){const n=Math.ceil(far/cell),w=2*n+1,ok=new Uint8Array(w*w),seen=new Uint8Array(w*w),mid=n*w+n,list=[mid],id=(i,j)=>j*w+i;seen[mid]=1;
  while(list.length){const k=list.pop(),i=k%w,j=(k-i)/w,x=(i-n)*cell,z=(j-n)*cell;if(k!==mid&&(hypot(x,z)>far||!free(X+x,Z+z)))continue;ok[k]=1;for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){const p=i+a,q=j+b;if(p<0||q<0||p>=w||q>=w||seen[id(p,q)])continue;seen[id(p,q)]=1;list.push(id(p,q))}}
  const inner=new Uint8Array(w*w);for(let j=1;j<w-1;j++)for(let i=1;i<w-1;i++){let all=1;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)all&=ok[id(i+a,j+b)];inner[id(i,j)]=all}
  const inside=(x,z)=>{const i=Math.round((x-X)/cell)+n,j=Math.round((z-Z)/cell)+n;return i>=0&&j>=0&&i<w&&j<w&&!!inner[id(i,j)]};inside.home=[X,Z];inside.cells=inner.reduce((a,b)=>a+b,0);return inside}

/** Who drives. He keeps to deep water, holds the speed, turns wide and in good time, goes round and round the place where it began, and comes back for somebody who fell. free(X,Z): may one go there */
export function createDriver(s,free){let wait=0,want=s.h;const home=free.home||[s.X,s.Z];
  const clear=h=>{let d=0;for(let k=12;k<=190;k+=k<60?8:16){if(!free(s.X+sin(h)*k,s.Z-cos(h)*k))return d;d=k}return d};
  const D={want,clear,
    /** speed in m/s; sharp: turns as tight as it goes */
    tow(dt,speed,far=1){if((wait-=dt)<=0){wait=.3;let b=-1e9;for(let i=-16;i<=16;i++){const t=i*.19,l=clear(s.h+t),away=max(0,hypot(s.X+sin(s.h+t)*90-home[0],s.Z-cos(s.h+t)*90-home[1])-200),q=min(l,150)-away*.55-abs(t)*22-abs(wrap(s.h+t-want))*11+(i?0:14);if(q>b){b=q;D.next=s.h+t}}want=D.next}
      const near=clear(s.h);D.to(dt,want,speed,near<30?1:near<60?.62:near<100?.42:.30*far)},
    to(dt,h,speed,most=1){const e=wrap(h-s.h);s.in.steer=clamp(e*2.2-s.turn*.5,-most,most);const u=speed-s.u;s.in.gas=speed<.2?0:clamp(.12+speed*.018+speed*speed*.0008+u*.55,0,1);s.in.brake=speed<.2&&s.u>.7?.35:u<-2.5?.4:0;s.step(dt)}};
  return D}

/**
 * sea: {at(X,Z): {sd,depth,calm?}, height(X,Z), hit(X,Y,Z), feel?(X,Z): height with the short waves and wakes, for the ski's hull}, free(X,Z): water deep enough to be towed over. at: {X,Z,h}
 * in: x the board's stick to the right -1 to 1, y down 1 to up -1; knees 0 stretched to 1 bent.
 * mode: ready (in the water, rope tight), start (being pulled up), ride, air, fall, swim (the driver comes back)
 */
export function createWakeboard(sea,free,{X,Z,h=0,bounds,easy=true,kmh=TOW.speed.first,side=1}={}){
  const s=createSki(sea.feel?{...sea,height:sea.feel}:sea,{X:X+sin(h)*(TOW.rope+1.6),Z:Z-cos(h)*(TOW.rope+1.6),h,bounds}),trail=createTrail(),D=createDriver(s,free);
  for(let i=100;i>0;i--)trail.add(s.X-sin(h)*i*.5,s.Z+cos(h)*i*.5,h);
  const r={ski:s,trail,X,Z,y:-.42,vx:0,vz:0,vy:0,h,e:0,lean:0,side,mode:'ready',t:0,knees:.9,kv:0,load:0,pull:0,taut:true,rope:TOW.rope,rx:0,ry:0,wx:0,wy:0,speed:0,kmh,easy,q:0,d:TOW.rope,cross:0,air:0,top:0,rise:0,hold:true,pts:0,in:{x:0,y:0,knees:0},ev:[],armed:false,grab:0,why:''};const swell={},crest=createCrest({from:1.2,keep:1.1,most:5.5});let under=null,left=0,was=0,stood=9,slack=0,pickup='',lost=0,lastq=0,goal=0,told=0;
  const say=(k,o={})=>r.ev.push({k,...o}),eye=()=>[s.X-sin(s.h)*1.62,s.Z+cos(s.h)*1.62],water=(X,Z)=>{const w=trail.find(X,Z,s);return{w,y:wakeAt(w.d,w.q,abs(s.u))}};r.water=(X,Z)=>water(X,Z).y;
  const fall=(why,v=0)=>{if(r.mode==='fall'||r.mode==='swim')return;r.mode='fall';r.cue=false;r.t=0;r.why=why;r.hold=false;r.load=0;r.grab=0;say('fall',{why,v:r.speed})};
  /** the rope between stern and hands: it only pulls, and gives a little */
  const rope=(dt,soft=1)=>{const[a,b]=eye(),dx=a-r.X,dz=b-r.Z,l=hypot(dx,dz)||1;r.far=l;if(!r.hold){r.pull=0;return}const ux=dx/l,uz=dz/l,over=l-r.rope,open=(s.vx-r.vx)*ux+(s.vz-r.vz)*uz;
    if(over>0){if(!r.taut&&open>4.2&&r.mode==='ride'){say('snap',{v:open});if(open>(r.easy?8.5:6.4)&&r.knees<.5)return fall('snap')}r.taut=true;const T=min(18,max(0,over*40+open*8))*soft;r.pull+=(T-r.pull)*min(1,dt*20);r.vx+=ux*T*dt;r.vz+=uz*T*dt;if(over>.9){r.X+=ux*(over-.9);r.Z+=uz*(over-.9)}}else{r.taut=over>-.25;r.pull*=exp(-dt*10)}};
  const heel=()=>r.lean*r.side<0;
  const off=(vy,o)=>{r.mode='air';r.cue=false;r.t=0;r.vy=vy;r.air=.001;r.top=r.y;r.from=r.y;r.armed=false;r.rx=r.ry=r.wx=r.wy=0;r.flip=null;r.grabT=0;r.take={heel:heel(),switch:r.side<0,q:r.q,...o};say('off',{v:vy,...o})};
  const land=(wat,slope)=>{const sinkS=max(0,-r.vy-(slope<0?-slope*abs(r.cross):0)*1.0),half=round(r.ry/PI),turned=abs(r.ry-half*PI),up=abs(wrap(r.rx)),bent=r.knees>.35;r.air=0;r.sink=sinkS;
      if(up>.75)return r.y=wat,fall('flip',sinkS);if(turned>.85)return r.y=wat,fall('edge',sinkS);if(sinkS>(r.easy?9:7.2)||!bent&&!r.easy&&sinkS>5.6)return r.y=wat,fall('hard',sinkS);
      const c=crestAt(r.d),over=r.take.wake&&r.take.q*r.q<0&&abs(r.q)>c-.25,high=r.top-r.from,rough=!bent&&sinkS>4.4,parts=[];let p=high*45+r.t*20;const mul=(r.take.heel?1:1.15)*(r.take.switch?1.2:1);
      if(over){p+=60;parts.push('Wake to wake')}const deg=abs(half)*180,edge=r.take.heel?'Heelside':'Toeside',flips=abs(round(r.rx/TAU));
      if(flips&&r.flip){p+=r.flip.pts*flips*(1+.4*(flips-1));parts.push((flips>1?flips+'x ':'')+r.flip.name)}if(deg){p+=[0,60,150,280,450][min(4,abs(half))]+(abs(half)>4?200*(abs(half)-4):0);parts.push(`${flips?'':edge+' '}${half*(r.take.switch?-1:1)<0?'frontside':'backside'} ${deg}`)}
      if(r.grabT>.25){p+=50+60*r.grabT;parts.push('grab')}if(abs(half)%2)r.side*=-1;if(r.take.switch&&(deg||flips||over))parts.unshift('Switch');p*=mul*(rough?.5:1);if(r.soft=slope<-.06)p*=1.15;
      r.h=wrap(r.h);r.rx=r.ry=r.wx=r.wy=0;r.mode='ride';const secs=r.t;r.t=0;r.y=wat;r.vy=0;r.load=0;r.sq=min(1,sinkS/6);const pts=round(p/5)*5;if(high>.25||parts.length)r.pts+=pts;say('land',{pts:high>.25||parts.length?pts:0,height:high,secs,tricks:parts,sink:sinkS,rough,soft:r.soft,over})};
  const tick=dt=>{const I=r.in;r.t+=dt;stood+=dt;
    // ---------- the driver
    const kn=clamp(I.knees);{const w=16,a=(kn-r.knees)*w*w-r.kv*w*1.9;r.kv+=a*dt;r.knees=clamp(r.knees+r.kv*dt,-.05,1.05)}
    if(was>.5&&kn<.5&&r.mode==='ride')stood=0;was=kn;
    if(r.mode==='ready'){goal=0;D.to(dt,s.h,r.far<r.rope-.4?1.4:0,.5)}
    else if(r.mode==='start'){goal=min(r.kmh/3.6,goal+dt*(r.easy?2.5:3.1));D.tow(dt,goal,.4)}
    else if(r.mode==='ride'||r.mode==='air'){goal+=clamp(r.kmh/3.6-goal,-dt*1.2,dt*1.2);D.tow(dt,goal)}
    else if(r.mode==='fall')D.tow(dt,max(2.5,s.u-dt*4));
    else{   // he comes round, passes close by with the rope behind him, and draws it tight
      lost+=dt;const gap=hypot(r.X-s.X,r.Z-s.Z),to=atan2(r.X-s.X,s.Z-r.Z);if(pickup==='back'){const side=1,off=clamp(3.6/max(gap,3.7),0,1);D.to(dt,to+side*Math.asin(off),gap>30?8.5:gap>12?5.5:3.4,1);if(gap<5.5||lost>30){pickup='away';let b=-1;for(let i=-8;i<=8;i++){const c=min(150,D.clear(s.h+i*.2))-abs(i)*5;if(c>b){b=c;D.want=s.h+i*.2}}say('rope')}}
      else{const[a,b]=eye(),l=hypot(a-r.X,b-r.Z);D.to(dt,D.want,l>r.rope-3?1.6:3.4,1);if(l>=r.rope-.3){r.hold=true;r.mode='ready';r.t=0;r.taut=true;r.h=atan2(s.X-r.X,r.Z-s.Z);say('ready')}}}
    trail.add(s.X,s.Z,s.h);
    // ---------- in the water
    const f0=atan2(s.X-r.X,r.Z-s.Z);
    if(r.mode==='ready'||r.mode==='swim'||r.mode==='fall'){const v=hypot(r.vx,r.vz);if(r.mode==='fall'){r.rx+=(wrap(r.rx)>0?1:-1)*0;r.rx=wrap(r.rx)*exp(-dt*2.2);r.ry*=exp(-dt*2)}else r.rx=r.ry=0;
      const k=exp(-dt*(r.y>.15?.2:1.7));r.vx*=k;r.vz*=k;if(r.mode==='ready')rope(dt,.25);r.X+=r.vx*dt;r.Z+=r.vz*dt;r.speed=v;const W=water(r.X,r.Z).y;if(r.y>W+.05){r.vy-=9.8*dt;r.y+=r.vy*dt;if(r.y<=W){say('splash',{v:-r.vy});r.vy=0}}else{r.vy=0;r.y+=((-.42+W)-r.y)*min(1,dt*2.4)}
      r.e+=(0-r.e)*dt*4;r.lean*=exp(-dt*4);if(r.mode!=='fall')r.h+=wrap(f0-r.h)*min(1,dt*1.5);
      if(r.mode==='fall'&&r.t>1.9){r.mode='swim';r.t=0;r.side=side;r.flip=null;lost=0;pickup='back';say('swim')}
      if(r.mode==='ready'&&kn>.5&&r.t>.35){r.mode='start';r.t=0;goal=.5;say('go')}r.rise=0;return}
    if(r.mode==='start'){rope(dt,1);const v=hypot(r.vx,r.vz),lift=sst(2.2,5.6,v);r.speed=v;const k=exp(-dt*mix(1.1,.32,lift));r.vx*=k;r.vz*=k;r.X+=r.vx*dt;r.Z+=r.vz*dt;const W=water(r.X,r.Z).y;r.rise+=(lift-r.rise)*min(1,dt*3);r.y=mix(-.42,W,r.rise);r.h+=wrap(f0-r.h)*min(1,dt*4);
      // out of the ball too soon: the board digs in and he goes over it. With help the driver sees it and he gets away with it for a while
      if(kn<.3&&v<4.3){r.early=(r.early||0)+dt;if(r.early>(r.easy?1.3:.35)){r.early=0;return fall('early')}if(told<1){told=1;say('stay')}}else r.early=max(0,(r.early||0)-dt);
      if(v>5.6&&r.rise>.9){r.mode='ride';r.t=0;told=0;say('up')}if(r.t>12)fall('early');return}
    // ---------- the swell under him. r.y counts from the water: in the air it must not rise and fall with what passes below
    if(r.mode==='ride'||r.mode==='air'){const w=probe(sea.height,r.X,r.Z,atan2(r.vx,-r.vz),1,.3,swell);r.along=w.along;r.sea=w.y;if(r.mode==='air'&&under!==null)r.y-=w.y-under;under=w.y}else{under=null;r.along=0;crest.reset()}
    // ---------- on the board: the edge turns it out of the way, and it runs where it points, the better the harder the edge is in
    const now=water(r.X,r.Z),way=now.w,v=hypot(r.vx,r.vz);r.d=way.d;r.speed=v;const W=now.y,c=crestAt(way.d);
    if(r.mode==='ride'){const x=clamp(I.x,-1,1);r.lean+=(x-r.lean)*min(1,dt*6.5);r.e=r.lean;const wideOut=r.lean*r.q>0?1-.92*sst(TOW.wide[0],TOW.wide[1],abs(r.q)/r.rope):1,want=s.h+r.lean*TOW.out*wideOut;   // far out the rope pulls straight to the side: there is no way further
      r.h+=clamp(wrap(want-r.h)*5.5,-3.4,3.4)*dt;const b=[sin(r.h),-cos(r.h)],n=[cos(r.h),sin(r.h)];let u=r.vx*b[0]+r.vz*b[1],l=r.vx*n[0]+r.vz*n[1];
      l*=exp(-dt*(.9+4.4*abs(r.lean)));u-=sign(u)*(.55+.021*u*u+.9*abs(r.lean)*sst(9,15,v))*dt*(1+.25*r.knees);r.vx=b[0]*u+n[0]*l;r.vz=b[1]*u+n[1]*l}
    else{const k=exp(-dt*.05);r.vx*=k;r.vz*=k}
    rope(dt,r.mode==='air'?.55:1);if(r.mode!=='ride'&&r.mode!=='air')return;r.X+=r.vx*dt;r.Z+=r.vz*dt;
    const wn=trail.find(r.X,r.Z,s),q=wn.q,dq=(q-lastq)/dt;lastq=q;r.q=q;if(abs(dq)<25)r.cross+=(dq-r.cross)*min(1,dt*18);const wat=wakeAt(wn.d,q,abs(s.u)),eps=.05,slope=(wakeAt(wn.d,q+eps*sign(r.cross||1),abs(s.u))-wat)/eps;r.slope=slope;
    if(r.mode==='ride'){
      // the cut loads the rope: the harder he leans against it and the longer, the more there is to stand up on. Flat board, nothing left
      const L=abs(r.lean)>.35?(r.pull>2.5?clamp((r.pull-1.5)/9)*1.25*abs(r.lean):-.6):-2.4;r.load=clamp(r.load+L*dt,0,1);r.sq=max(0,(r.sq||0)-dt*2.4);
      const u=abs(r.cross),run=u>1.6,at=(abs(q)-crestAt(wn.d))*(q*r.cross>0?1:-1);   // at: metres past the crest he is about to cross, under 0 before it
      const reach=(r.easy?.75:.48),lip=run&&at>-reach&&at<.35,tall=stood<(r.easy?.34:.22);r.cue=lip&&r.load>.12;
      if(lip&&tall&&r.t>.25){const exact=1-.55*sst(.12,reach+.1,abs(at+.08)),k=exact*firmAt(abs(s.u));stood=9;off(.9+min(1.8,u*.30)+TOW.pop*(.16+.84*r.load)*clamp(u/5,.45,1.12)*k,{pop:exact,load:r.load,wake:true,good:exact>.85&&r.load>.7});r.y=max(r.y,wat)}
      else if(run&&r.last<0&&at>=0&&at<.6){   // over the top without standing up: bent knees swallow it, stiff legs throw him a little
        const hop=u*.40*(1-r.knees)*firmAt(abs(s.u));if(hop>.9)off(hop,{pop:0,load:0,wake:true})}
      else if(tall&&stood>.02&&stood<.05&&!lip&&v>4&&r.t>.3)off(1.5+.8*r.load,{pop:0,load:r.load,wake:false,ollie:true});
      r.last=at;
      // a swell's face holds him back or pushes him on, and a steep one throws him off its top
      if(r.mode==='ride'){const k=1+slopePush(r.along,.55)*dt/max(v,1);r.vx*=k;r.vz*=k;const up=crest.step(dt,r.along,v);if(up&&r.t>.3)off(up,{pop:0,load:0,wake:false,wave:true})}
      if(r.mode==='ride'){r.y+=(wat-r.y)*min(1,dt*22)}
      // no pull: without the rope's pull the board sinks; too slow and he is in the water
      slack=r.taut?0:slack+dt;if(slack>.9&&told<slack-1.6){told=slack;say('slack')}if(r.taut)told=0;if(v<3.1&&r.t>.8)return fall('slow');
      const g=sea.at(r.X,r.Z);if(g.depth<.35||g.sd>-1.5)return fall('shallow');if(sea.hit?.(r.X,.6,r.Z))return fall('hit')}
    else{r.air+=dt;r.vy-=TOW.g*dt;r.y+=r.vy*dt;r.top=max(r.top,r.y);const left_=(r.vy+sqrt(max(0,r.vy*r.vy+2*TOW.g*max(0,r.y))))/TOW.g;r.left=left_;
      // the stick turns him once it has been in the middle since he left the water. Knees up: smaller, so faster, and a hand on the board
      const p=hypot(I.x,I.y);if(p<.35)r.armed=true;const go=r.armed&&p>.35,tuck=r.knees>.5,k=tuck?1.33:1;r.grab+=((tuck&&!go&&r.t>.12&&left_>.22?1:0)-r.grab)*min(1,dt*9);if(r.grab>.6)r.grabT+=dt;
      if(go&&abs(I.y)>abs(I.x)&&!r.flip&&left_>.25)r.flip=FLIPS[r.take.heel?'heel':'toe'][I.y>0?'down':'up'];
      const near_=(a,m)=>round(a/m)*m,flipOn=go&&r.flip&&abs(I.y)>.35&&abs(I.y)>=abs(I.x)*.6,spinOn=go&&abs(I.x)>.35&&(!r.flip||abs(I.x)>.5);
      // let go, he opens up and comes to rest the right way round, if there is little missing
      const tx=flipOn?r.flip.way*TOW.flip*k:clamp((near_(r.rx+r.wx*.12,TAU)-r.rx)*(r.easy?9:6),-5.6,5.6),ty=spinOn?sign(I.x)*TOW.spin*k*min(1,abs(I.x)*1.2):clamp((near_(r.ry+r.wy*.10,PI)-r.ry)*(r.easy?9:6),-5.6,5.6);
      r.wx+=(tx-r.wx)*min(1,dt*(flipOn?9:7));r.wy+=(ty-r.wy)*min(1,dt*(spinOn?9:7));r.rx+=r.wx*dt;r.ry+=r.wy*dt;r.lean*=exp(-dt*2.5);r.h+=wrap(s.h+r.lean*.4-r.h)*min(1,dt*1.8);
      if(r.y<=wat&&r.vy<0)land(wat,slope)}};
  r.step=dt=>{left=min(left+dt,.1);while(left>=1/120-1e-9){left-=1/120;tick(1/120)}};
  r.faster=k=>{const T=TOW.speed;r.kmh=clamp(r.kmh+k*T.step,T.least,T.most);return r.kmh};
  r.hook=eye;return r}
