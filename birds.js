// The birds of Funadhoo: who is where, what they do, and how they get out of the way. No drawing in it (world/birds.js). Test: node --test tests/birds.test.mjs
// Dhivehi names, places and seasons after "Maldives: status of common breeding and migratory birds" (JNCC / OCPP): black-naped terns breed and roost in this atoll; noddies come in their hundreds with the
// north-east monsoon, December to March, and fishermen look for them over tuna; white terns live only in the south, so there are none here.
const {sin,cos,min,max,abs,PI,hypot,atan2,round}=Math,TAU=PI*2,clamp=(v,a=0,b=1)=>min(b,max(a,v)),mix=(a,b,t)=>a+(b-a)*t,wrap=a=>atan2(sin(a),cos(a)),band=(x,a,b)=>x>=a&&x<=b;
/** v: m/s in the air; beat: wing beats a second; turn: rad/s; fear: how near one may come, m; far: beyond it they are forgotten; ring: how far off they appear; tall: how high they fly over ground; night: do they stay after dark */
export const BIRDS={
  heron:{name:'Grey heron',dhivehi:'Alhi maakanaa',v:8.5,beat:2.1,turn:.8,fear:17,far:300,ring:[38,210],tall:9,walk:.32,night:true},
  crow:{name:'House crow',dhivehi:'Kaalhu',v:9,beat:3.6,turn:1.8,fear:6,far:260,ring:[25,170],tall:9,walk:.45},
  sandpiper:{name:'Common sandpiper',dhivehi:'Findhana',v:10,beat:8,turn:2.2,fear:13,far:240,ring:[25,170],tall:.9,walk:.75,night:true},
  naped:{name:'Black-naped tern',dhivehi:'Kiru dhooni',v:8,beat:3.6,turn:1.7,fear:0,far:280,ring:[45,120],tall:6},
  crested:{name:'Great crested tern',dhivehi:'Bodu gaadhooni',v:10,beat:2.7,turn:1.2,fear:0,far:320,ring:[60,150],tall:11},
  noddy:{name:'Noddy',dhivehi:'Maaranga, Kurangi',v:9.5,beat:4.2,turn:1.9,fear:0,far:420,ring:[80,200],tall:2.5},
  bank:{name:'Black-naped tern',dhivehi:'Kiru dhooni',like:'naped',v:8,beat:3.6,turn:1.9,fear:15,far:620,ring:[0,460],tall:7,walk:.22,night:true}};
/** where the terns rest in numbers: the bare sandbank by the reef between Funadhoo and Farukolhu. n: how many, wide: how far they spread, m */
export const BANK={X:-25842,Z:-218918,n:44,wide:5};
/** do they like it there? g: as world.at() gives it. Yes or no */
export function likes(kind,g){const{sd,depth,veg=0,e=300}=g;
  if(kind==='heron')return sd<-.5&&sd>-26&&band(depth,.04,.34);
  if(kind==='sandpiper')return band(sd,-.4,3.5)&&depth<.03&&veg<.15;
  if(kind==='bank')return sd>1.5&&depth<.01&&veg<.1;
  if(kind==='crow')return band(sd,3,45)&&depth<.01&&veg<.45;
  if(kind==='naped')return depth>.6&&depth<7&&sd<-25&&e>0;
  if(kind==='crested')return depth>.8&&depth<30&&sd<-30;
  if(kind==='noddy')return depth>18&&sd<-100;
  return true}
/** how many come together in a month (0 to 11) */
export function flockSize(kind,month,rnd=Math.random){const n=(a,b)=>round(a+rnd()*(b-a));
  if(kind==='heron')return rnd()<.25?2:1;if(kind==='crow')return n(2,4);if(kind==='sandpiper')return rnd()<(month>=4&&month<=6?.05:.3)?2:1;if(kind==='bank')return round(BANK.n*(.85+.3*rnd()));if(kind==='naped')return n(3,6);if(kind==='crested')return n(1,3);
  if(kind==='noddy')return month===11||month<3?n(11,16):n(3,6);return 1}
const GROUND={heron:1,crow:1,sandpiper:1,bank:1},WIDE={heron:14,crow:7,sandpiper:9,bank:BANK.wide},STRIDE={heron:.62,crow:.30,sandpiper:.13,bank:.11};
/** at(X,Z): ground (y, sd, depth, veg, e); tide(): height of the calm water. lite: fewer of them */
export function createBirds({at,tide=()=>0,rnd=Math.random,lite=false}){const flocks={},wait={};let month=0;for(const k in BIRDS)wait[k]=rnd()*4;const list=[];
  const floor=(X,Z)=>max(at(X,Z).y,tide());
  const place=(kind,X,Z,[a,b],n=10)=>{for(let i=0;i<n;i++){const q=rnd()*TAU,r=a+(b-a)*rnd(),x=X+sin(q)*r,z=Z-cos(q)*r;if(likes(kind,at(x,z)))return{X:x,Z:z}}return null};
  // a bird that lives on the ground looks for its own spot beside the others
  const beside=(kind,p,r)=>{for(let i=0;i<8;i++){const q=rnd()*TAU,d=r*(.25+.75*rnd()),x=p.X+sin(q)*d,z=p.Z-cos(q)*d;if(likes(kind,at(x,z)))return{X:x,Z:z}}return{...p}};
  const born=(kind,home,i,n)=>{const K=BIRDS[kind],on=GROUND[kind],p=on?beside(kind,home,WIDE[kind]):{X:home.X+(rnd()-.5)*30,Z:home.Z+(rnd()-.5)*30};
    return{kind,i,X:p.X,Z:p.Z,Y:on?at(p.X,p.Z).y:tide()+K.tall*(.8+.5*rnd()),h:rnd()*TAU,pitch:0,roll:0,v:on?0:K.v,vy:0,beat:rnd()*TAU,flap:on?0:1,head:0,step:0,go:0,size:.94+.12*rnd(),mode:on?'stand':'patrol',t:1+rnd()*6,peck:rnd()*4,a:i/n*TAU+rnd()*.6,r:.7+.6*rnd(),tone:rnd(),splash:0,to:null,delay:0}};
  const settle=(kind,eye)=>{const K=BIRDS[kind],home=kind==='bank'?hypot(BANK.X-eye.X,BANK.Z-eye.Z)<K.ring[1]&&likes(kind,at(BANK.X,BANK.Z))?{X:BANK.X,Z:BANK.Z}:null:place(kind,eye.X,eye.Z,K.ring,GROUND[kind]?24:8);if(!home||kind==='crow'&&hypot(home.X-BANK.X,home.Z-BANK.Z)<200)return false;let n=flockSize(kind,month,rnd);if(lite)n=Math.ceil(n*.7);const f=flocks[kind]={kind,home,dir:rnd()*TAU,birds:[]};for(let i=0;i<n;i++)f.birds.push(born(kind,home,i,n));return true};
  // through the air: towards a place, as fast as wings carry, leaning into the turn
  const fly=(a,dt,X,Z,Y,v,turn)=>{const K=BIRDS[a.kind],want=atan2(X-a.X,-(Z-a.Z)),d=wrap(want-a.h),w=clamp(d*2,-turn,turn);a.h=wrap(a.h+w*dt);a.roll+=(clamp(w*a.v/9.8*1.1,-.9,.9)-a.roll)*min(1,dt*4);a.v+=(v-a.v)*min(1,dt*1.8);const c=clamp((Y-a.Y)*.9,-3.2,2.6);a.vy+=(c-a.vy)*min(1,dt*2.5);a.Y+=a.vy*dt;a.X+=sin(a.h)*a.v*dt;a.Z-=cos(a.h)*a.v*dt;a.pitch+=(clamp(a.vy/max(4,a.v),-.5,.45)-a.pitch)*min(1,dt*4);return hypot(X-a.X,Z-a.Z)};
  const wings=(a,dt,much,fast=1)=>{a.flap+=(much-a.flap)*min(1,dt*3.5);a.beat=(a.beat+TAU*BIRDS[a.kind].beat*fast*(.55+.45*min(1,much+.2))*dt)%TAU};
  const scared=(a,others,r)=>others.some(o=>hypot(o.X-a.X,o.Z-a.Z)<r&&(o.Y??0)<a.Y+14);
  // on the ground
  const ground=(f,a,dt,others,wind)=>{const K=BIRDS[a.kind];
    if(a.mode==='fly'){if((a.delay-=dt)>0)return;const d=hypot(a.to.X-a.X,a.to.Z-a.Z),base=at(a.to.X,a.to.Z).y,here=floor(a.X,a.Z),near=clamp(d/22),Y=d>4?max(here,base)+max(.5,K.tall*min(1,near)*(.7+.5*a.tone)):base;fly(a,dt,a.to.X,a.to.Z,Y,max(1.6,K.v*mix(.22,1,clamp(d/16))),K.turn*(d<16?2.4:1));
      wings(a,dt,a.vy>.4||d<12?1:a.kind==='crow'&&sin(a.t*2.2)>.45?.12:.8);a.t+=dt;a.Y=max(a.Y,at(a.X,a.Z).y+(d>4?.35:0));
      if(d<1.1||d<3&&a.t>40){a.mode='stand';a.X=a.to.X;a.Z=a.to.Z;a.Y=base;a.v=a.vy=a.pitch=a.roll=0;a.t=2+rnd()*5;a.flap=0}return}
    a.roll=a.pitch=0;a.flap=0;const y=at(a.X,a.Z).y;a.Y=y;a.t-=dt;
    // the bill goes down: a heron waits long and strikes fast, the others peck all the time
    a.peck-=dt;if(a.peck<0&&(a.mode==='stand'||a.kind!=='heron')){a.dip=a.kind==='heron'?1.1:.42;a.peck=a.kind==='heron'?9+rnd()*22:a.kind==='crow'?1.5+rnd()*4:a.kind==='bank'?12+rnd()*40:.5+rnd()*1.6}
    if(a.dip>0){a.dip-=dt;const L=a.kind==='heron'?1.1:.42,q=1-max(0,a.dip)/L;a.head=a.kind==='heron'?(q<.16?q/.16:q<.45?1:1-(q-.45)/.55):sin(PI*q)}else a.head*=1-min(1,dt*5);
    if(a.mode==='stand'){if(a.kind==='bank')a.h=wrap(a.h+clamp(wrap(wind[0]+PI+(a.tone-.5)*1.1-a.h),-1.2*dt,1.2*dt));a.go+=(0-a.go)*min(1,dt*8);if(a.t<0){const p=beside(a.kind,{X:a.X,Z:a.Z},a.kind==='heron'?6:a.kind==='bank'?1.2:5),home=hypot(p.X-f.home.X,p.Z-f.home.Z);if(home<WIDE[a.kind]*1.5){a.to=p;a.mode='walk'}a.t=a.kind==='heron'?9:4}}
    else{const d=hypot(a.to.X-a.X,a.to.Z-a.Z);a.h=wrap(a.h+clamp(wrap(atan2(a.to.X-a.X,-(a.to.Z-a.Z))-a.h),-3.5*dt,3.5*dt));const v=a.head>.5?0:K.walk;a.go+=((v?1:0)-a.go)*min(1,dt*8);const x=a.X+sin(a.h)*v*dt,z=a.Z-cos(a.h)*v*dt;
      if(likes(a.kind,at(x,z))){a.X=x;a.Z=z;a.Y=at(x,z).y}else a.t=-1;a.step=(a.step+v*dt*TAU/(STRIDE[a.kind]))%TAU;if(d<.25||a.t<0){a.mode='stand';a.t=a.kind==='heron'?8+rnd()*22:a.kind==='crow'?1+rnd()*4:a.kind==='bank'?10+rnd()*40:.4+rnd()*2.2}}
    if(scared(a,others,K.fear))f.alarm=true};
  const takeOff=(f,others)=>{f.alarm=false;const K=BIRDS[f.kind],o=others.reduce((b,q)=>!b||hypot(q.X-f.home.X,q.Z-f.home.Z)<hypot(b.X-f.home.X,b.Z-f.home.Z)?q:b,null);let best=null;for(let i=0;i<14;i++){const p=place(f.kind,f.home.X,f.home.Z,[45,130],12);if(p&&!(f.kind==='crow'&&hypot(p.X-BANK.X,p.Z-BANK.Z)<200)&&!scared({...p,Y:0},others,K.fear*2)){const s=o?hypot(p.X-o.X,p.Z-o.Z):0;if(!best||s>best.s)best={...p,s}}}
    if(!best){const h=o?atan2(f.home.X-o.X,-(f.home.Z-o.Z)):rnd()*TAU;best={X:f.home.X+sin(h)*400,Z:f.home.Z-cos(h)*400};f.leaving=true}
    f.home=best;for(const a of f.birds){a.to=f.leaving?{X:best.X+rnd()*20,Z:best.Z+rnd()*20}:beside(f.kind,best,WIDE[f.kind]*.85);if(a.mode!=='fly'){a.mode='fly';a.t=0;a.v=1.5;a.vy=1.6;a.delay=rnd()*(f.kind==='sandpiper'?.1:.6);a.head=0;a.go=0}}};
  // over the water
  const hunt=(f,a,dt,others,wind)=>{const K=BIRDS[a.kind],sea=tide();a.t-=dt;a.splash=0;
    if(a.mode==='patrol'){a.a+=dt*K.v/(26*a.r)*(a.i%2?1:-1);const X=f.home.X+sin(a.a)*26*a.r,Z=f.home.Z-cos(a.a)*26*a.r;fly(a,dt,X,Z,sea+K.tall*(.75+.4*a.tone+.12*sin(a.a*2.3)),K.v,K.turn);wings(a,dt,a.vy<-.3?.35:.85);
      if(a.t<0){a.t=3+rnd()*9;if(likes(a.kind,at(a.X,a.Z))&&!scared({...a,Y:-9},others,14)){a.mode='hover';a.t=1.5+rnd()*1.6}}}
    else if(a.mode==='hover'){a.h=wrap(a.h+clamp(wrap(wind[0]+PI-a.h),-3.6*dt,3.6*dt));a.v+=(.35-a.v)*min(1,dt*2.6);a.vy*=1-min(1,dt*3);a.roll*=1-min(1,dt*4);a.pitch+=(.30-a.pitch)*min(1,dt*4);a.X+=sin(a.h)*a.v*dt;a.Z-=cos(a.h)*a.v*dt;a.Y+=.12*sin(a.beat)*dt;wings(a,dt,1,1.55);if(a.t<0)a.mode=rnd()<.7&&!scared({...a,Y:-9},others,14)?'dive':'patrol',a.t=3+rnd()*5}
    else if(a.mode==='dive'){a.vy=max(-12,a.vy-11*dt);a.v+=(2.2-a.v)*min(1,dt*3);a.pitch+=(-1.25-a.pitch)*min(1,dt*7);a.Y+=a.vy*dt;a.X+=sin(a.h)*a.v*dt;a.Z-=cos(a.h)*a.v*dt;a.flap*=1-min(1,dt*6);a.tuck=min(1,(a.tuck||0)+dt*3);if(a.Y<sea+.06){a.Y=sea+.04;a.splash=a.kind==='crested'?.55:.35;a.mode='rise';a.t=1.6;a.vy=.2;a.v=1.4}}
    else{a.tuck=0;a.pitch+=(.35-a.pitch)*min(1,dt*6);a.v+=(K.v*.7-a.v)*min(1,dt*1.4);a.vy+=(2.6-a.vy)*min(1,dt*2.2);a.Y+=a.vy*dt;a.X+=sin(a.h)*a.v*dt;a.Z-=cos(a.h)*a.v*dt;wings(a,dt,1.1,1.25);if(a.t<0){a.mode='patrol';a.t=4+rnd()*8;a.a=atan2(a.X-f.home.X,-(a.Z-f.home.Z))}}
    if(a.mode!=='dive')a.tuck=0};
  const swarm=(f,a,dt)=>{a.splash=0;a.a+=dt*(.35+.25*a.tone)*(a.i%2?1:-1);const r=(7+15*a.r)*(1+.25*sin(a.a*1.7)),X=f.home.X+sin(a.a+a.i)*r,Z=f.home.Z-cos(a.a+a.i)*r,dip=max(0,sin(a.a*2.6+a.i*1.9)-.72)/.28;fly(a,dt,X,Z,tide()+max(.35,BIRDS.noddy.tall*(.6+a.tone)*(1-dip)),BIRDS.noddy.v*(.75+.3*a.tone),BIRDS.noddy.turn);a.Y=max(a.Y,tide()+.22);wings(a,dt,.9);
    if(dip>.8&&a.Y<tide()+.6&&!a.dipped){a.dipped=true;a.splash=.12}if(!dip)a.dipped=false};
  // the terns of the sandbank: all head to wind; now and then one goes for a round over the water; when somebody walks up they all rise, wheel over the bank and come down where it is quiet
  const bank=(f,a,dt,others,wind)=>{const K=BIRDS.bank;
    if(a.mode==='wheel'){if((a.delay-=dt)>0)return;a.a+=dt*K.v/(20+14*a.r)*(f.way||1);const r=20+14*a.r,far=a.solo?1.7:1;fly(a,dt,f.home.X+sin(a.a)*r*far,f.home.Z-cos(a.a)*r*far,tide()+K.tall*(.6+.9*a.tone+.15*sin(a.a*3)),K.v*(.85+.3*a.tone),K.turn);a.Y=max(a.Y,floor(a.X,a.Z)+.4);wings(a,dt,.9);
      if((a.t-=dt)<0){let p=null;for(let i=0;i<6&&!p;i++){const q=beside('bank',f.home,BANK.wide);if(likes('bank',at(q.X,q.Z))&&!scared({...q,Y:0},others,K.fear*1.5))p=q}if(p){a.to=p;a.mode='fly';a.delay=0;a.t=0}else a.t=1.5+rnd()*3}return}
    if(a.mode==='fly'&&!(a.delay>0)&&scared({...a.to,Y:0},others,K.fear)){a.mode='wheel';a.t=4+rnd()*4;a.a=atan2(a.X-f.home.X,-(a.Z-f.home.Z));return}
    const s=a.mode;ground(f,a,dt,others,wind);if(s!=='fly'&&rnd()<dt/110){up(f,a,rnd()*.2);a.solo=true;a.t=14+rnd()*22}};
  const up=(f,a,delay)=>{a.mode='wheel';a.solo=false;a.delay=delay;a.t=7+rnd()*9;a.v=1.5;a.vy=1.8;a.head=a.go=0;a.a=atan2(a.X-f.home.X,-(a.Z-f.home.Z))};
  // they come down again on the quiet side
  const rise=(f,others)=>{f.alarm=false;f.way=rnd()<.5?1:-1;let best=null;for(let i=0;i<14;i++){const p=beside('bank',BANK,60),s=min(...others.map(o=>hypot(o.X-p.X,o.Z-p.Z)),80);if(likes('bank',at(p.X,p.Z))&&(!best||s>best.s))best={...p,s}}if(best)f.home={X:best.X,Z:best.Z};for(const a of f.birds)if(a.mode!=='wheel'&&a.mode!=='fly')up(f,a,rnd()*.9)};
  return{list,flocks,/** the month, 0 to 11 */setMonth(m){if(m!==month){month=m;delete flocks.noddy;delete flocks.sandpiper}},
    /** puts a flock at a place, for tests and pictures */call(kind,home,n){const f=flocks[kind]={kind,home,dir:0,birds:[]};n??=flockSize(kind,month,rnd);for(let i=0;i<n;i++)f.birds.push(born(kind,home,i,n));return f},
    /** eye: {X,Y,Z}; others: [{X,Z,Y?}] whoever moves about; wind: [where it blows to, m/s]; night 0 to 1 */
    step(dt,eye,others=[],{wind=[0,7],night=0}={}){const all=eye.Y<16?[...others,{X:eye.X,Z:eye.Z,Y:eye.Y}]:others;list.length=0;
      for(const k in BIRDS){const K=BIRDS[k];let f=flocks[k];const dark=night>.55&&!K.night;
        if(!f){if((wait[k]-=dt)<0){wait[k]=dark?20:settle(k,eye)?0:1+rnd()*1.5}f=flocks[k];if(!f)continue}
        const o=k!=='bank'&&GROUND[k]?f.birds[0]:f.home;if(hypot(o.X-eye.X,o.Z-eye.Z)>K.far||dark||f.leaving&&hypot(f.birds[0].X-eye.X,f.birds[0].Z-eye.Z)>K.far*.8){delete flocks[k];wait[k]=dark?20:3+rnd()*9;continue}
        if(k==='noddy'){f.dir+=(rnd()-.5)*dt*.8;const X=f.home.X+sin(f.dir)*3*dt,Z=f.home.Z-cos(f.dir)*3*dt;if(likes(k,at(X,Z))){f.home.X=X;f.home.Z=Z}else f.dir+=PI*.6}
        for(const a of f.birds){if(k==='bank')bank(f,a,dt,all,wind);else if(GROUND[k])ground(f,a,dt,all,wind);else if(k==='noddy')swarm(f,a,dt);else hunt(f,a,dt,all,wind);list.push(a)}
        if(f.alarm)k==='bank'?rise(f,all):takeOff(f,all)}
      return list}}}
