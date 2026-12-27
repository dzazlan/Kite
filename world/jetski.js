// The jet ski: 3.2 m long, our own design in the colours of the board and the kite, and how the player's rider sits on it. ski.js says how it moves.
// Its frame: x to the left, y up from the water line, z to the bow. Metres. aM: 0 hull, 1 deck, 2 seat, 3 rubber and dark plastic, 4 metal, 5 screen, 6 mirror, 7 coral, 8 grips
import * as THREE from './lib/three.module.min.js';
import {add,sub,cross,len,unit,fy,fd,mul,rel} from './vec.js';
const {sin,cos,abs,min,max,PI,sign,hypot,sqrt,random}=Math,TAU=PI*2,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const STERN=-1.55,BOW=1.65,FLOOR=.25;
/** half the width at the rail, the rail's height and the keel, z metres before the middle */
export const wide=z=>z>.35?.60*(1-clamp((z-.35)/1.32)**2.3*.93):.60-.11*clamp((-.5-z)/1.05)**2,rail=z=>.34-.075*sst(-.55,-1.5,z)+.21*clamp((z-.3)/1.35)**1.8,keel=z=>-.22+(rail(z)-.05+.22)*clamp((z-.55)/1.10)**2.2;
const hood=z=>.985-.36*clamp((z-.55)/1.1)**1.25;
// the deck from the rail (s 0) to the middle (s 1): foot wells beside the seat, the hood before it, a flat step behind it
const SEC=[0,1,2,3,4,5,6,7,8];
const deckAt=(z,s)=>{const W=wide(z),r=rail(z),q=s*8,i=min(7,q|0),f=q-i,kb=sst(.36,.74,z),kc=1-sst(-1.14,-.98,z),
   A=[[W,r],[W-.03,r+.055],[W-.095,r+.05],[W-.135,FLOOR+.02],[.275,FLOOR],[.235,FLOOR+.05],[.205,.58],[.165,.66],[0,.67]],B=[1,.965,.89,.77,.63,.47,.31,.155,0].map((x,n)=>[x*W,r+(hood(z)-r)*[0,.10,.22,.42,.62,.79,.91,.98,1][n]]),C=[1,.965,.90,.77,.63,.47,.31,.155,0].map((x,n)=>[x*W,r+[0,.05,.055,.045,.045,.045,.045,.045,.045][n]]);
   const p=n=>[0,1].map(k=>mix(mix(A[n][k],C[n][k],kc),B[n][k],kb)),a=p(i),b=p(i+1);return[mix(a[0],b[0],f),mix(a[1],b[1],f)]};
/** where hands and feet belong, for the left side; the right one mirrors x */
export const PLACE={grip:[.335,.012,-.045],column:[0,1.075,.445],tilt:.42,foot:[.365,FLOOR+.012,.03],seat:[0,.905,-.20]};
/** all of it as plain arrays: the body, and the handlebar in its own frame round the column */
export function buildJet(){const make=()=>{const P=[],N=[],M=[],I=[];
    const grid=(a,b,at,code,flip=false)=>{const o=P.length/3,q=[];for(let i=0;i<=a;i++)for(let j=0;j<=b;j++)q.push(at(i/a,j/b));for(const p of q){P.push(...p);M.push(code)}const n=q.map(()=>[0,0,0]);
      for(let i=0;i<a;i++)for(let j=0;j<b;j++){const k=i*(b+1)+j,T=[k,k+1,k+b+2,k,k+b+2,k+b+1];for(let t=0;t<6;t+=3){let[x,y,z]=[T[t],T[t+1],T[t+2]];if(flip)[y,z]=[z,y];const c=cross(sub(q[y],q[x]),sub(q[z],q[x]));if(len(c)<1e-12)continue;for(const v of[x,y,z])n[v]=add(n[v],c);I.push(o+x,o+y,o+z)}}
      for(let i=0;i<=a;i++){const x=i*(b+1),y=x+b;if(len(sub(q[x],q[y]))<1e-6)n[x]=n[y]=add(n[x],n[y])}
      for(const v of n){const l=len(v);N.push(...(l>1e-14?unit(v):[0,1,0]))}};
    // a round body along points, with radius r(t), flattened by sq in its second direction, closed at the ends
    const tube=(line,r,code,m=12,sq=1,ref=[.03,.98,.05])=>{const n=line.length-1,L=[line[0],...line,line[n]];grid(n+2,m,(u,v)=>{const i=Math.round(u*(n+2)),k=clamp(i-1,0,n),d=unit(sub(line[min(n,k+1)],line[max(0,k-1)])),s=unit(cross(d,ref)),w=cross(d,s),a=v*TAU,R=i===0||i===n+2?1e-4:r(k/n);return add(add(L[i],s,cos(a)*R),w,sin(a)*R*sq)},code)};
    return{P,N,M,I,grid,tube}},body=make(),bar=make(),{grid,tube}=body;
  const Z=u=>mix(STERN,BOW,u);
  for(const g of[1,-1]){const f=g<0;
    // hull: from the keel to the chine, the side, and the edge under the rail, each a surface of its own so that the creases stay sharp
    const K=z=>[0,keel(z)],Q=z=>[wide(z)*.70,mix(keel(z)+.13,rail(z)-.04,clamp((z-.9)/.75)**2)],S=z=>[wide(z)*.955,rail(z)-.055],T=z=>[wide(z),rail(z)-.015];
    for(const[a,b,n]of[[K,Q,6],[Q,S,6],[S,T,2]])grid(44,n,(u,v)=>{const z=Z(u),p=a(z),q=b(z);return[g*mix(p[0],q[0],v),mix(p[1],q[1],v)+(a===K?-.012*sin(v*PI*3)**2*(1-sst(.8,1.4,z)):0),z]},0,f);
    grid(1,10,(u,v)=>{const p=v<.5?[K,Q]:[Q,T],w=v<.5?v*2:v*2-1,a=p[0](STERN),b=p[1](STERN);return u?[g*mix(a[0],b[0],w),mix(a[1],b[1],w),STERN]:[0,mix(a[1],b[1],w),STERN]},0,f);
    grid(1,8,(u,v)=>{const p=deckAt(STERN,v);return u?[g*p[0],p[1],STERN]:[g*p[0],rail(STERN)-.02,STERN]},1,f);
    grid(76,40,(u,v)=>{const z=Z(u),p=deckAt(z,v);return[g*p[0],p[1],z]},1,f);
    // rail bumper, sponson, mirror on its arm, the vent beside the hood
    tube(Array.from({length:40},(_,i)=>{const z=mix(STERN,BOW-.01,i/39);return[g*(wide(z)+.004),rail(z)-.004,z]}),()=>.017,3,8,1.35);
    tube([-1.42,-1.2,-.9,-.62,-.5].map(z=>[g*(wide(z)*.93),.065,z]),t=>.030*sqrt(max(0,1-(2*t-1)**4)),3,10,2);
    tube([[g*.27,.87,.90],[g*.36,.95,.88],[g*.43,1.0,.86]],()=>.013,3,8);
    grid(14,8,(u,v)=>{const a=u*TAU,e=(1-v)*PI/2;return[g*.475+cos(a)*.085*cos(e*1)*1.0,1.03+sin(a)*.048*cos(e),.835+.055*sin(e)]},3,false);
    grid(14,2,(u,v)=>{const a=u*TAU;return[g*.475+cos(a)*.083*v,1.03+sin(a)*.046*v,.834]},6,true);
    grid(10,4,(u,v)=>{const z=mix(.62,1.02,u),p=deckAt(z,.50+.10*v),e=min(1,4*u*(1-u)*1.4)*sin(PI*v);return[g*(p[0]+.014*e),p[1]+.018*e,z]},3,!f)}
  // seat: one long cushion, the back half higher, for two
  const top=z=>.79+.045*sst(-.42,-.60,z)+.05*sst(.15,.45,z),base=.60;
  grid(48,24,(u,v)=>{const z=mix(-1.06,.46,u),e=sqrt(max(0,1-abs(2*u-1)**9)),W=mix(.205,.135,sst(-.1,.45,z))*(.35+.65*e),a=v*2-1,x=sign(a)*(1-(1-abs(a))**1.0),c=abs(x),k=c<.62?1-.10*(c/.62)**2.5:mix(.90,0,(c-.62)/.38);return[W*(c<.62?sign(x)*c/.62*.93:sign(x)*(.93+.10*sin((c-.62)/.38*PI))),base+(top(z)-base)*k*(.3+.7*e),z]},2,true);
  // the console before the rider: a pod that carries the column, and the screen
  grid(18,20,(u,v)=>{const a=v*TAU,e=u*PI/2;return[cos(a)*.185*cos(e)**.55,.93+.115*sin(e)-(sin(a)*.10*cos(e)**.55)*.35,.60+sin(a)*.13*cos(e)**.55]},3,true);
  // grab handle behind the seat, nozzle and its ring, tow eye, drain plugs, step
  tube([[-.17,.60,-1.10],[-.17,.70,-1.17],[-.10,.735,-1.20],[.10,.735,-1.20],[.17,.70,-1.17],[.17,.60,-1.10]],()=>.016,3,8);
  tube([[0,.0,-1.50],[0,.0,-1.58],[0,-.004,-1.66],[0,-.012,-1.72]],t=>.105-.025*t,3,18);tube([[0,-.012,-1.715],[0,-.013,-1.735]],()=>.066,4,16);
  tube([[0,.40,1.60],[0,.42,1.66],[0,.47,1.67],[0,.50,1.63]],()=>.010,4,8);
  for(const x of[-.20,.20])tube([[x,.10,-1.545],[x,.10,-1.562]],()=>.020,4,10);
  tube([[-.24,.16,-1.55],[-.24,.10,-1.63],[.24,.10,-1.63],[.24,.16,-1.55]],()=>.013,4,8);
  // the handlebar, round the middle of its column: a padded bridge, two arms that sweep back to the grips, levers, a wrist cord
  const[gx,gy,gz]=PLACE.grip;
  bar.tube([[0,-.16,.05],[0,-.06,.02],[0,.0,0]],t=>.045-.006*t,3,14);
  bar.tube([[-.12,.012,.002],[-.06,.020,.006],[0,.022,.008],[.06,.020,.006],[.12,.012,.002]],t=>.034*sqrt(max(.04,1-(2*t-1)**6)),7,14,.75);
  for(const g of[1,-1]){bar.tube([[g*.06,.008,.004],[g*.15,.012,-.002],[g*.24,gy,gz+.022]],()=>.0135,3,10);
    const axis=[g,-.02,-.16],a=unit(axis),at=d=>add([g*gx,gy,gz],a.map(v=>v),d);
    bar.tube([-.085,-.08,-.04,0,.04,.08,.085].map(at),t=>.0165+(t<.03||t>.97?.0045:0),8,14);bar.tube([.086,.094,.098].map(at),t=>.018-.006*t,7,12);
    bar.tube([-.098,-.112].map(at),()=>.024,3,12);
    bar.tube([add(at(-.10),[0,-.004,.022]),add(at(-.05),[0,-.004,.052]),add(at(.0),[0,-.006,.058]),add(at(.045),[0,-.008,.052])],t=>.0072-.002*t,g>0?7:4,8,.7)}
  bar.tube([[.17,.0,.01],[.185,-.07,.0],[.16,-.16,.02],[.10,-.20,.06],[.05,-.17,.08]],()=>.004,7,6);
  const pack=({P,N,M,I})=>({P,N,M,I});return{body:pack(body),bar:pack(bar)}}
/** the frame of the ski in the world: three columns, x to its left */
export const frameOf=({h,pitch,roll})=>{const f=[sin(h)*cos(pitch),sin(pitch),-cos(h)*cos(pitch)],l=[-cos(h),0,-sin(h)],u=cross(f,l),x=add(l.map(v=>v*cos(roll)),u,sin(roll));return[x,cross(f,x),f]};
/** the frame of the handlebar in the ski: turned by a (right is over 0) round the column, which leans back */
export const barOf=a=>{const y=[0,cos(PLACE.tilt),-sin(PLACE.tilt)],x0=[1,0,0],z0=cross(x0,y),c=cos(a),s=sin(a),x=add(x0.map(v=>v*c),z0,s);return[x,y,cross(x,y)]};
// how the bones lie in the figure as it was drawn, as kitesurfers.js does it
const bind=j=>{const o={};for(const s of'LR'){const m=[0,1,2].map(i=>(j['ua'+s][i]+j['ha'+s][i])/2),a=unit(sub(j['fa'+s],m));o['ua'+s]=fd(sub(j['fa'+s],j['ua'+s]),a);o['fa'+s]=fd(sub(j['ha'+s],j['fa'+s]),a);o['th'+s]=fd(sub(j['sh'+s],j['th'+s]),[0,0,1]);o['sh'+s]=fd(sub(j['fo'+s],j['sh'+s]),[0,0,1]);o['ha'+s]=fd(unit(j['ax'+s]),unit(sub(j['kn'+s],j['ha'+s])));o.l=[len(sub(j['fa'+s],j['ua'+s])),len(sub(j['ha'+s],j['fa'+s])),len(sub(j['sh'+s],j['th'+s])),len(sub(j['fo'+s],j['sh'+s]))]}return o};
const elbow=(a,b,l1,l2,pole)=>{const d=sub(b,a),l=min(len(d),(l1+l2)*.9985),u=unit(d),p=unit(add(pole,u,-(pole[0]*u[0]+pole[1]*u[1]+pole[2]*u[2]))),x=(l*l+l1*l1-l2*l2)/(2*l);return add(add(a,u,x),p,sqrt(max(0,l1*l1-x*x)))};
/** The rider, sitting: j the joints of his body. steer: the handlebar's angle, lean -1 to 1 into a turn to the right, fore 0 to 1 bent forward, rise 0 to 1 up from the seat, look: where he looks, right over 0.
    Gives for every bone k its frame and place: [k, R, from, to], in the frame of the ski, and how far a hand or foot is from where it belongs */
export function sit(j,{steer=0,lean=0,fore=.4,rise=0,look=0},BD=bind(j)){const out=[],set=(k,R,from,to)=>out.push([k,R,from,to]),B=barOf(steer),[gx,gy,gz]=PLACE.grip,up=[0,1,0];
  const up1=unit([-lean*.22,1,.10+.22*fore+.18*rise]),up2=unit([-lean*.36,1,.20+.62*max(fore,.9*rise)+.22*rise]),up3=unit([-lean*.10,1,.12+.22*fore]),dir=a=>[-sin(a),0,cos(a)],P=fy(up1,[0,0,1]),Sp=fy(unit(add(up1,up2,1.4)),[0,0,1]),C=fy(up2,dir(steer*.30)),Ne=fy(up3,dir(look*.5)),He=fy(unit(add(up3,up,1.2)),[dir(look)[0],-.05,dir(look)[2]]);
  const go=(R,a,b,o)=>add(o,mul(R,sub(j[b],j[a]))),hand=s=>{const g=s==='L'?1:-1,ax=mul(B,unit([g,-.02,-.16])),H=rel(fd(ax,unit(add(mul(B,[0,0,1]),up,-.30))),BD['ha'+s]),gp=add(PLACE.column,mul(B,[g*gx,gy,gz]));return[H,add(gp,mul(H,sub(j['ha'+s],j['grip'+s]))),gp]};
  const pel=add(PLACE.seat,[-lean*.05,.13*rise,.05*rise]);let c0;const trunk=()=>{const sp=go(P,'pelvis','spine',pel);c0=go(Sp,'spine','chest',sp);return sp};
  // his arms are only so long: he moves up to the bar as far as they need
  for(let n=0;n<14;n++){trunk();for(const s of'LR'){const d=sub(hand(s)[1],go(C,'chest','ua'+s,c0)),l=len(d),q=(BD.l[0]+BD.l[1])*.975;if(l>q)for(const i of[0,2])pel[i]+=d[i]/l*(l-q)*1.15}}
  const sp=trunk();set(0,P,j.pelvis,pel);set(1,Sp,j.spine,sp);set(2,C,j.chest,c0);const n0=go(C,'chest','neck',c0);set(3,Ne,j.neck,n0);set(4,He,j.head,go(Ne,'neck','head',n0));let gap=0;
  for(const s of'LR'){const g=s==='L'?1:-1,q=5+(s==='L'?0:3),sh=go(C,'chest','ua'+s,c0),[H,wr]=hand(s),pole=[g*.75,-.75,-.25],el=elbow(sh,wr,BD.l[0],BD.l[1],pole),lw=add(el,unit(sub(wr,el)),BD.l[1]),pk=unit(sub(el,[0,1,2].map(i=>(sh[i]+lw[i])/2)));gap=max(gap,len(sub(lw,wr)));
    set(q,rel(fd(sub(el,sh),pk),BD['ua'+s]),j['ua'+s],sh);set(q+1,rel(fd(sub(lw,el),pk),BD['fa'+s]),j['fa'+s],el);set(q+2,H,j['ha'+s],lw);
    const b=11+(s==='L'?0:3),hip=go(P,'pelvis','th'+s,pel),ya=g*.16,F=[[cos(ya),0,-sin(ya)],[0,1,0],[sin(ya),0,cos(ya)]],[fx,fy_,fz_]=PLACE.foot,an=[g*fx,fy_+j['fo'+s][1],fz_],kp=[g*.42,.55,.85],kn=elbow(hip,an,BD.l[2],BD.l[3],kp),d=sub(an,kn);gap=max(gap,abs(len(d)-BD.l[3]));
    set(b,rel(fd(sub(kn,hip),kp),BD['th'+s]),j['th'+s],hip);set(b+1,rel(fd(sub(an,kn),kp),BD['sh'+s]),j['sh'+s],kn);set(b+2,F,j['fo'+s],an)}
  return{bones:out,gap}}

// letters and the manta, white on black, laid on the hull's sides
function print(){const c=Object.assign(document.createElement('canvas'),{width:1024,height:256}),g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,1024,256);g.fillStyle='#fff';g.font='italic 900 200px Anton,Impact,"Arial Black",sans-serif';g.textBaseline='middle';g.fillText('KITE',300,140,430);g.font='800 40px "Arial Black",Arial,sans-serif';g.fillText('SHAVIYANI',760,190,240);
  g.translate(150,132);g.scale(1.15,1.15);g.beginPath();g.moveTo(-34,-9);g.quadraticCurveTo(-26,-22,-10,-30);g.quadraticCurveTo(6,-62,34,-96);g.quadraticCurveTo(34,-48,26,-20);g.quadraticCurveTo(40,-8,96,0);g.quadraticCurveTo(40,8,26,20);g.quadraticCurveTo(34,48,34,96);g.quadraticCurveTo(6,62,-10,30);g.quadraticCurveTo(-26,22,-34,9);g.quadraticCurveTo(-48,12,-54,18);g.quadraticCurveTo(-48,0,-54,-18);g.quadraticCurveTo(-48,-12,-34,-9);g.fill();
  const t=new THREE.CanvasTexture(c);t.anisotropy=8;t.flipY=false;return t}
const LOOK=/*glsl*/`{vec3 o=vO,c;float k=floor(vM+.5),px=length(fwidth(o)),fine=smoothstep(.0030,.0008,px),x=abs(o.x);s.ao=1.;s.spec=.05;s.rough=.22;
  const vec3 IVORY=vec3(.74,.73,.67),CORAL=vec3(.86,.105,.030),LAGOON=vec3(.010,.42,.44),NAVY=vec3(.010,.030,.075),DARK=vec3(.020,.022,.027);
  if(k<.5){float line=.045+.10*smoothstep(-.4,1.5,o.z)+.09*smoothstep(-.95,-1.45,o.z);c=o.y<line?NAVY:IVORY;float w=o.y-line;if(w>0.&&w<.020)c=LAGOON;
    vec2 u=vec2(o.x>0.?(.72-o.z)/1.55:(o.z+.83)/1.55,1.-(o.y-line-.022)/.20);if(x>.40&&u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)c=mix(c,NAVY,texture(tPrint,u).r);
    if(o.z<-1.548)c=DARK;}
  else if(k<1.5){c=IVORY;float side=o.y-(.60+.24*(o.z-.62)),st=o.z+.35*x;   // the hood: a coral sweep from the bow back to the console, a lacquered band down its middle as on the island's boxes
    if(o.z>.40){float q=x-(.115+.16*smoothstep(1.55,.55,o.z));if(q>0.&&q<.16*smoothstep(1.62,.9,o.z)+.01)c=CORAL;if(q>-.016&&q<-.004)c=LAGOON;
      if(x<.045){c=vec3(.012);if(x>.034)c=vec3(.74,.40,.03);else{float l=abs(fract(o.z*11.)-.5)*2.;if(x<.026*(1.-l*l))c=vec3(.62,.022,.012);}}}
    if(o.y<.42&&o.z<.62&&x<wide_(o.z)-.075&&(vR.y>.55||o.y<.36)){   // mats one stands on
      c=o.z<-1.10?vec3(.060,.066,.076):DARK*1.4;s.rough=.88;s.spec=.02;float g=o.z<-1.10?o.x*26.:(o.z+x*.6)*26.;float l=abs(fract(g)-.5);c*=mix(1.,l<.10?.45:1.,fine);s.bend=fine*vec3(0.,0.,.25*sin(g*6.2832));if(o.z<-1.10&&abs(x-.30)<.012)c=LAGOON;}
    else if(o.z<.42&&x<.24&&o.y>.30)c=mix(DARK,NAVY,.5);
    s.ao=mix(.55,1.,smoothstep(.24,.50,o.y));}
  else if(k<2.5){c=vec3(.022,.026,.034);s.rough=.62;s.spec=.035;float seam=min(min(abs(x-.118),abs(o.z+.50)),abs(o.z-.12));if(x>.128||o.y<.72)c=vec3(.050,.056,.066);if(abs(x-.123)<.004)c=CORAL;
    float th=smoothstep(.0045,.002,seam);c*=1.-.6*th;if(seam<.009&&seam>.006&&fract((o.z+o.x)*70.)<.6)c=mix(c,vec3(.5),.6*fine);s.bend=vec3(0.,0.,.10*sin(o.z*38.)*step(x,.112))+fine*.10*vec3(sin(o.x*2200.),0.,sin(o.z*2200.));}
  else if(k<3.5){c=DARK;s.rough=.55;s.spec=.04;}
  else if(k<4.5){c=vec3(.42,.43,.45);s.rough=.2;s.spec=.55;}
  else if(k<6.5){c=vec3(.02);s.rough=.03;s.spec=.85;}
  else if(k<7.5){c=CORAL;s.rough=.28;}
  else{c=vec3(.018);s.rough=.8;float l=o.x*380.,a=atan(o.y,o.z)*8.;c*=1.+fine*.5*sin(l+a)*sin(l-a);s.bend=fine*.2*vec3(cos(l+a)*sin(l-a),sin(l+a)*cos(l-a),0.);}
  s.alb=c;if(!gl_FrontFacing)s.alb*=.4;}`;

/** what kitesurfers.js needs: draw(ski, dt, inside) every picture, hide() */
export function createJet(ctx,{hero,uB,sheet,drop,bead,burst}){const G=buildJet(),o3=ctx.org,j=hero.joints,BD=bind(j);
  const mesh=(q,name)=>{const g=new THREE.BufferGeometry(),A=(k,a,n)=>g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),n));A('position',q.P,3);A('normal',q.N,3);A('aM',q.M,1);g.setIndex(q.I);
    const m=new THREE.Mesh(g,ctx.std({double:true,uniforms:{tPrint:{value:PR}},vhead:'attribute float aM;varying float vM;varying vec3 vR;',vobj:'vM=aM;vR=n;',fhead:'uniform sampler2D tPrint;varying float vM;varying vec3 vR;float wide_(float z){return z>.35?.60*(1.-pow(clamp((z-.35)/1.32,0.,1.),2.3)*.93):.60;}',srf:LOOK}));m.name=name;m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;ctx.scene.add(m);ctx.flag(m,{cast:true});return m},PR=print(),body=mesh(G.body,'Kite_jet'),bar=mesh(G.bar,'Kite_jetbar');
  // the screen: speed as large figures, and how much gas
  const face=Object.assign(document.createElement('canvas'),{width:256,height:128}),pen=face.getContext('2d'),tex=new THREE.CanvasTexture(face);let shown='',late=0;tex.colorSpace=THREE.SRGBColorSpace;
  const dash=new THREE.Mesh(new THREE.PlaneGeometry(.20,.10),ctx.std({double:true,uniforms:{tFace:{value:tex}},vhead:'varying vec2 vU;',vtx:'vU=uv;',fhead:'uniform sampler2D tFace;varying vec2 vU;',srf:'vec3 c=texture(tFace,vU).rgb;s.alb=c*.3;s.trans=vec3(0.);s.rough=.12;s.bend=vec3(0.);s.alb+=c*.9;'}));dash.name='Kite_jetdash';dash.frustumCulled=false;dash.matrixAutoUpdate=false;dash.visible=false;ctx.scene.add(dash);
  const paint=(v,gas)=>{const t=Math.round(v*3.6)+'|'+Math.round(gas*10);if(t===shown)return;shown=t;pen.fillStyle='#04161c';pen.fillRect(0,0,256,128);pen.fillStyle='#eafff8';pen.font='italic 900 84px Anton,Impact,"Arial Black",sans-serif';pen.textAlign='right';pen.textBaseline='middle';pen.fillText(String(Math.round(v*3.6)),168,56);pen.font='700 24px system-ui,sans-serif';pen.textAlign='left';pen.fillText('km/h',178,76);for(let i=0;i<10;i++){pen.fillStyle=i<gas*10?i>7?'#ff6236':'#1fd6c8':'#173a44';pen.fillRect(16+i*23,106,18,12)}tex.needsUpdate=true};
  const to=(m,F,p)=>{m.matrix.set(F[0][0],F[1][0],F[2][0],p[0],F[0][1],F[1][1],F[2][1],p[1],F[0][2],F[1][2],F[2][2],p[2],0,0,0,1);m.matrixWorldNeedsUpdate=true},st={steer:0,lean:0,fore:.4,rise:0,look:0},parts=[body,bar,dash];let own=0,gone=0,many=0,rain=0;
  const wrapX=(A,B)=>[mul(A,B[0]),mul(A,B[1]),mul(A,B[2])],near=(k,v,q,dt)=>st[k]+=(v-st[k])*(1-Math.exp(-dt*q));
  const hide=()=>{for(const m of parts)m.visible=false;for(const m of sheet)m.visible=false;hero.visible=false};
  const draw=(s,dt,inside,air=[0,0])=>{const F=frameOf(s),at=[s.X-o3.X,s.y,s.Z-o3.Z],sea=ctx.m.sea.height(s.X,s.Z),v=max(0,s.u),plane=sst(4,13,v);
    // he stands up a little in the air and when it lands hard, bends down at speed, leans into the turn and looks where it goes
    near('steer',clamp(s.steer,-1,1)*.36,14,dt);near('lean',clamp(s.turn*v*.060,-.75,.75)*(inside?.3:1),6,dt);near('fore',.25+.35*plane+.25*s.gas*(1-plane),3,dt);near('rise',s.air>.08?.75:s.slam>.3?.05:.16*plane*(.6+.4*sin(ctx.time*7.3)),s.air>.08?7:10,dt);near('look',clamp(s.turn*.75,-.8,.8),4,dt);
    const pose=sit(j,st,BD);for(const[k,R,a,b]of pose.bones){const p=mul(R,a);for(let i=0;i<3;i++)uB[k*3+i].set(R[0][i],R[1][i],R[2][i],b[i]-p[i])}
    for(const m of parts){m.visible=true;m.material.uniforms.uSea.value=sea}hero.visible=true;hero.look({ground:sea,inside,harness:false,wind:[air[0]-(s.vx||0),0,air[1]-(s.vz||0)],time:ctx.time});
    to(body,F,at);to(hero.mesh,F,at);const B=barOf(st.steer);to(bar,wrapX(F,B),add(at,mul(F,PLACE.column)));const T=[[-1,0,0],[0,cos(.62),sin(.62)],[0,sin(.62),-cos(.62)]];to(dash,wrapX(F,T),add(at,mul(F,[0,1.018,.512])));if((late-=dt)<0){late=.12;paint(s.speed,s.gas)}
    const u=uB,e=k=>u[k].y*1.70+u[k].z*.10+u[k].w,eye=mul(F,[e(12),e(13),e(14)]);s.eye=[s.X+eye[0],s.y+eye[1],s.Z+eye[2]];s.gap=pose.gap;
    if(!dt)return;
    // ---------- water
    const wet=s.air<.05,f=[s.vx/(s.speed||1),s.vz/(s.speed||1)],r=[cos(s.h),sin(s.h)],b=[sin(s.h),-cos(s.h)],w=(x,z,y)=>[s.X+b[0]*z+r[0]*x,y,s.Z+b[1]*z+r[1]*x];
    if(wet&&s.speed>.6)ctx.m.sea.wake?.({X:s.X-b[0]*.25,Z:s.Z-b[1]*.25,hdg:s.h,spd:s.speed*(s.u<0?-.8:.9),push:1.5+1.2*min(1,abs(s.turn)),len:2.9,wid:1.05,id:'jet'+(own&1)});else if(!wet&&st.was)own++;st.was=wet;
    // two sheets from under the bow, the one on the outside of a turn is the big one
    gone=(gone+s.speed*dt)%310;sheet.forEach((m,i)=>{const g=i?1:-1,out=max(0,-g*s.turn*v*.055),want=wet&&v>3?sst(3,8,v)*(.13+.0035*v+.50*min(.8,out)):0;m.k=(m.k||0)+(want-(m.k||0))*min(1,dt*(want?8:12));m.visible=m.k>.02;if(!m.visible)return;const q=m.material.uniforms,L=2.1+.13*v,p=w(g*.40,.55-.75*plane,0),y=ctx.m.sea.height(p[0],p[2]);
      q.uAt.value.set(p[0]-o3.X,y-.01,p[2]-o3.Z);q.uF.value.set(f[0],f[1]);q.uO.value.set(r[0]*g,r[1]*g);q.uK.value.set(m.k,clamp(-s.turn/max(3,s.speed)*g,-.25,.25)*0,0,L);q.uGone.value=gone});
    // the jet behind it, white and rising at full gas, and drops from the edge that digs in
    if(wet){many+=dt*(s.gas*46*(.35+sst(0,6,v))+v*1.6);while(many>1){many--;const p=w((random()-.5)*.24,-1.70,s.y+.02),k=.45+.75*s.gas*random(),up=1.1+3.1*s.gas*random()*(.5+.5*plane);drop(p,[s.vx*.35-b[0]*2.6*k+(random()-.5)*1.1,up,s.vz*.35-b[1]*2.6*k+(random()-.5)*1.1],.16+random()*.34)}
      rain+=dt*(v>4?v*(4+26*min(1,abs(s.turn)*1.2)):0);while(rain>1){rain--;const g=random()<.5+.5*clamp(-s.turn*2,-1,1)?1:-1,p=w(g*.52,.4-random()*1.3-.5*plane,s.y+.03),z=.5+random()*(1.1+2.6*min(1,abs(s.turn)));bead(p,[s.vx*(.45+random()*.3)+r[0]*g*z*1.5,.7+z*1.15,s.vz*(.45+random()*.3)+r[1]*g*z*1.5])}}
    if(s.slam>.12&&!st.hit){st.hit=true;burst([s.X+b[0]*.4,0,s.Z+b[1]*.4],(40*s.slam+14)|0,.7+.8*s.slam,[s.vx,0,s.vz])}else if(s.slam<.08)st.hit=false};
  return{draw,hide,parts}}
