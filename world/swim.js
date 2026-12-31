// How he lies in the water without his board, and hangs over it. No drawing in it; kitesurfers.js asks for it. Test: node --test tests/swim.test.mjs
// After what kiters are taught for body dragging:
//   floating   kite overhead: he leans back against it, chest out, knees up, both hands on the bar
//   downwind   on his belly behind the kite, arms stretched, back hollow so that the face stays out, legs straight behind him
//   upwind     to fetch the board: on his side, stretched out stiff, head first; the lower arm straight ahead into the water as a fin, the upper hand in the middle of the bar, legs closed
//   pulled out too much bar: the harness goes first. He is lifted at the hook, chest and head behind it, arms long, legs trailing and dripping
import {add,sub,cross,dot,len,unit,lerp3,fy,fd,mul,rel} from './vec.js';import {elbow} from './jetski.js';
const {sin,cos,min,max,abs,sqrt,PI}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)},UP=[0,1,0],flat=v=>unit([v[0],0,v[2]]);
/** one frame on the way to another */
export const between=(A,B,t)=>fy(lerp3(A[1],B[1],t),lerp3(A[2],B[2],t));
const spin=(v,a,t)=>{const c=cos(t),s=sin(t),k=dot(a,v)*(1-c),x=cross(a,v);return v.map((q,i)=>q*c+x[i]*s+a[i]*k)};
/**
 * j: joints of his body, BD: how the bones lie in it (bind() in kitesurfers.js). All in metres from (X, sea level, Z). D: to the kite, one long.
 * wind: where the wind blows to, go: where he moves to, both level, one long; v: how fast (m/s). lie 0 upright to 1 flat; fin 0 to 1: upwind; side: 1 pulled to the right of the wind, -1 to the left; hoist 0 to 1 how far he is pulled out, hop: metres he hangs over the water;
 * skip 0 to 1: so fast that he planes on his chest; prop 0 to 1 how well the kite holds him; bed: depth; dip: metres he has gone under after dropping in; slide: the bar, 0 out to 1 in; steer; T: his clock; rx, ry: tumbling; limp 0 to 1
 * board: [x, y, z] of the board when he can reach it, reach 0 to 1
 * gives {bones: [k, frame, from, to], bar, BB, hook, MF, low: his lowest point, head, open: how far each hand is open}
 */
export function float(j,BD,{D,go,wind=null,v=0,lie=0,fin=0,side=1,hoist=0,hop=0,skip=0,prop=1,bed=9,dip=0,slide=.5,steer=0,T=0,rx=0,ry=0,limp=0,board=null,reach=0,look=0}){
  const K=len([D[0],0,D[2]])>.05?flat(D):go,W=wind||K,out=clamp(max(hoist*.75,sst(0,.25,hop))),F=lie*(1-out),rt=cross(W,UP),lat=dot(go,rt),out_side=(abs(lat)>.2?lat:side)>0?1:-1,edge=max(fin,sst(.26,.52,abs(lat))*sst(.5,1.4,v)),S=F*edge,B=F*(1-edge),   // edge: dragged across the wind he lies on his side, not only on the way up it
    leg=BD.l[2]+BD.l[3],arm=BD.l[0]+BD.l[1],kick=sin(T*5.2),rock=sin(T*1.9);
  // ---------- where his body points: from hips to chest (A), and where his front looks (Z)
  const ahead=unit(add(go,K,.22)),up=(q,k)=>unit(add(q,UP,k)),swing=clamp(v/5),sup=out*sst(.86,.55,D[1]),   // sup: the kite low before him, he flies behind it stretched out
    
    // on his side: a little higher up the wind than he goes, or he would not get there
    along=unit(add(add(go,W,-.36),rt,.30*out_side*(1-fin))),
    A=unit([0,1,2].map(i=>(1-F-out*(1-F))*up(K.map(q=>-q),2.4)[i]+B*up(ahead,.30+.16*skip)[i]+S*up(along,.62)[i]+out*unit(lerp3(unit(add(add(UP,K,-.60),go,-.40*swing)),up(K,.38),sup))[i])),
    Z0=[0,1,2].map(i=>(1-F)*(K[i]*(1-sup*.8)-UP[i]*sup)+B*(ahead[i]*.18-UP[i])+S*(W[i]*.93-UP[i]*.34)),Z=unit(add(Z0,A,-dot(Z0,A)));
  // ---------- how high: his hips under the water, out of it when he is hoisted
  const bob=.022*rock+(F?.05*F*sin(T*3.1)*clamp(v/3):0)+skip*.05*abs(sin(T*6.3)),deep=mix(mix(-.34-.24*(1-prop),-.075,B),-.075,S)-(1-out)*limp*.14;
  let pel=[0,mix(deep,.50,hoist*(1-.80*F))+hop+bob+skip*.10*B-dip,0];pel[1]=max(pel[1],-bed+.16);
  // ---------- the trunk: hollow back on his belly, stiff on his side, hanging back from the hook when he is pulled out
  const hollow=.20*B+.10*S-.10*out*(1-sup)+.16*sup,up2=unit(add(add(add(A,Z,-hollow*1.6-.05*limp),UP,.10*B),W,-.22*S)),face=unit(add(add(lerp3(K,S>.5?along:go,.75*F),UP,mix(-.03,.10,F)-.35*limp),cross(UP,go),look*.5)),up3=unit(add(lerp3(up2,UP,.30+.35*F),face,-.12)),
    P=fy(A,Z),Sp=fy(add(A,up2),Z),C=fy(up2,add(Z,face,.16*B)),Ne=fy(up3,add(lerp3(Z,face,.5),UP,.1*F)),he0=unit(add(UP,A,.55*F)),He=fy(unit(add(he0,face,-dot(he0,face)*.85)),face);
  const out_=[],set=(k,R,from,to)=>out_.push([k,R,from,to]),step=(R,a,b,o)=>add(o,mul(R,sub(j[b],j[a])));
  // his face stays out of the water, unless he has just gone under
  let sp,c0,n0,h0;const trunk=()=>{sp=step(P,'pelvis','spine',pel);c0=step(Sp,'spine','chest',sp);n0=step(C,'chest','neck',c0);h0=step(Ne,'neck','head',n0)};trunk();{const low=.10+hop-dip-.25*limp*(1-out);if(h0[1]<low){pel=add(pel,UP,low-h0[1]);trunk()}}
  set(0,P,j.pelvis,pel);set(1,Sp,j.spine,sp);set(2,C,j.chest,c0);set(3,Ne,j.neck,n0);set(4,He,j.head,h0);
  // ---------- the bar: on the line from the hook to the kite, as far out as his arms and the slider let it
  const hook=step(P,'pelvis','hook',pel),side_=C[0],xb=unit(add(side_,D,-dot(side_,D))),t=steer*.8,x2=xb.map((q,i)=>q*cos(t)+D[i]*sin(t)),y2=unit(add(D,x2,-dot(D,x2))),BB=[x2,y2,cross(x2,y2)],hd=unit(add(D,UP,-.4)),
    finArm=out_side>0?'R':'L',free=clamp(S*1.15),   // dragged to the right his right arm is out to his right, to the left his left; the other hand flies the kite from the middle of the bar
    HA=s=>rel(fd(x2.map(q=>s==='L'?q:-q),hd),BD['ha'+s]),wide=s=>mix(.165,s===finArm?.165:.045,free),grip=s=>add(mul(HA(s),sub(j['ha'+s],j['grip'+s])),x2,(s==='L'?1:-1)*wide(s));
  let far=mix(.62,.30,clamp(slide));for(const s of'LR'){if(s===finArm&&free>.5||limp>.6)continue;const p=sub(add(hook,grip(s)),step(C,'chest','ua'+s,c0)),h=dot(p,D),q=arm*.965,e=h*h-dot(p,p)+q*q;far=min(far,e>0?-h+sqrt(e):-h)}far=max(.10,far);
  const bar=add(hook,D,far);set(17,BB,[0,0,0],bar);
  for(const s of'LR'){const g=s==='L'?1:-1,q=5+(s==='L'?0:3),sh=step(C,'chest','ua'+s,c0),own=s===finArm?free:0;let wr=add(bar,grip(s)),R=HA(s);
    // the fin: straight ahead of his shoulder, down into the water, a little up the wind; the flat of the hand stands in the way of the water
    const w=max(own,limp*.9);if(w>.01){const n=own>=limp*.9?(d=>{const y=clamp((.035+.02*sin(T*3.7)-sh[1])/(arm*.985),-.75,.2),h=sqrt(1-y*y);return[d[0]*h,y,d[2]*h]})(flat(add(add(go,W,-.42),rt,.85*out_side))):unit(add(add(side_.map(q=>q*g),UP,-.10+.25*sin(T*4+g)),K,.35));let to=add(sh,n,arm*.985);
      // the board is near: he reaches for it
      if(board&&reach>0&&s===finArm){const d=sub(add(board,UP,.03),sh),l=len(d);to=lerp3(to,add(sh,d,min(1,arm*.985/l)),reach)}
      const dn=unit(sub(to,sh));wr=lerp3(wr,to,sst(0,1,w));// flat on the water: across the hand lies up and down the wind, and of the two ways that leaves, the one with the palm down
      const v0=sub(j['grip'+s],j['ha'+s]),a0=unit(j['ax'+s]),d0_=unit(sub(j['kn'+s],j['ha'+s])),sg=dot(v0,cross(a0,d0_))<0?-1:1,x0=unit(add(W,dn,-dot(W,dn))),down=cross(x0,dn)[1]*sg<0?1:-1,H=rel(fd(x0.map(q=>q*down),dn),BD['ha'+s]);R=w>.98?H:between(R,H,sst(0,1,w))}
    const d=sub(wr,sh),l=len(d);if(l>arm*.99)wr=add(sh,d,arm*.99/l);
    const pole=unit(add(add(UP.map(q=>q*-(.9-.6*F)),side_,g*.55),Z,-.25)),el=elbow(sh,wr,BD.l[0],BD.l[1],pole),lw=add(el,unit(sub(wr,el)),BD.l[1]),pk=unit(sub(el,lerp3(sh,lw,.5)));
    set(q,rel(fd(sub(el,sh),pk),BD['ua'+s]),j['ua'+s],sh);set(q+1,rel(fd(sub(lw,el),pk),BD['fa'+s]),j['fa'+s],el);set(q+2,R,j['ha'+s],lw);
    // ---------- legs. Floating they hang and tread water; dragged they are long behind him and beat a little; pulled out they trail where he comes from
    const b=11+(s==='L'?0:3),hp=step(P,'pelvis','th'+s,pel),ph=kick*g,hang=add(add(UP.map(q=>q*-leg*.70),K,.40+.10*sin(T*2.2+g)),P[0],g*.07),trail=add(add(A.map(q=>q*-leg*mix(.975,.955,skip)),Z,(.055+.05*B)*ph*clamp(v/2+.3)+.05*B),P[0],g*mix(.035,-.03,S)),
      loose=lerp3(add(add(add(UP.map(q=>q*-leg*(.90-.10*(s==='L'?1:0))),go,-.36*swing-.10+.13*sin(T*3.3+g)),K,s==='L'?.16:.02),P[0],g*.05),add(add(A.map(q=>q*-leg*.93),UP,-.10+.07*sin(T*6+g*1.4)),P[0],g*.07),sup);
    let an=add(hp,[0,1,2].map(i=>hang[i]*(1-F)*(1-out)+trail[i]*F+loose[i]*out*(1-F)));an[1]=max(an[1],-bed+.09);
    const d0=sub(an,hp),l0=len(d0);if(l0>leg*.992)an=add(hp,d0,leg*.992/l0);{ // on his side: the legs lie back along the surface, the upper one bent, its foot out of the water
      if(S>.01){const top=s!==finArm,bk=flat(along).map(q=>-q),q=top?add(add(bk.map(q=>q*leg*.76),UP,.17+.05*sin(T*3.3)),W,.10):add(add(bk.map(q=>q*leg*.965),UP,-.14+.05*sin(T*4.1)),W,.02),k=sst(0,1,S);an=lerp3(an,add(hp,q),k);an[1]=max(an[1],-bed+.09);const e=sub(an,hp),m=len(e);if(m>leg*.992)an=add(hp,e,leg*.992/m)}}
    const dl=unit(sub(an,hp)),kp=unit(lerp3(add(add(Z,P[0],g*.10),K,.4*(1-F)),add(W.map(q=>q*.5),UP,-1),s!==finArm?S:0)),kn=elbow(hp,an,BD.l[2],BD.l[3],kp),pt=mix(mix(.35,1.25,F),.9,out),shin=unit(sub(an,kn)),fr=unit(add(kp,shin,-dot(kp,shin))),toe=fr.map((q,i)=>q*cos(pt)+shin[i]*sin(pt)),fu=shin.map((q,i)=>-q*cos(pt)+fr[i]*sin(pt)),pq=unit(add(kp,dl,-dot(kp,dl)));
    set(b,rel(fd(sub(kn,hp),pq),BD['th'+s]),j['th'+s],hp);set(b+1,rel(fd(sub(an,kn),pq),BD['sh'+s]),j['sh'+s],kn);set(b+2,fy(fu,toe),j['fo'+s],an)}
  const mx=unit(add(xb,D,-dot(xb,D)));let MF=[mx,D,cross(mx,D)],r={bones:out_,bar,BB,hook,MF};
  if(abs(rx)+abs(ry)>.002){const s=cross(UP,K),t=q=>spin(spin(q,s,rx),UP,ry),at=p=>add(pel,t(sub(p,pel)));for(const o of out_){o[1]=o[1].map(t);o[3]=at(o[3])}r={...r,bar:at(bar),BB:BB.map(t),hook:at(hook),MF:MF.map(t)}}
  r.head=out_[4][3];r.pel=out_[0][3];r.chest=out_[2][3];r.feet=[out_.find(o=>o[0]===13)[3],out_.find(o=>o[0]===16)[3]];r.hands={L:out_.find(o=>o[0]===7)[3],R:out_.find(o=>o[0]===10)[3]};r.axis=A;r.open={L:0,R:0};r.open[finArm]=free;return r}   // open: the hand on the water is flat
