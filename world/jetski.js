// The jet ski: how it is drawn, and how a rider sits on it. ski.js says how it moves.
// Its shape is world/data/jetski.glb, made by tools/blender/build_jetski.py from "2012 Sea-Doo GTI SE 130" by boatusfoundation (Sketchfab, CC BY 4.0): 3.5 m long, foot wells, handlebar as a part of its own.
// Its frame: x to the left, y up from the water line, z to the bow. Metres.
import * as THREE from './lib/three.module.min.js';
import {GLTFLoader} from './lib/GLTFLoader.js';
import {daylight,castShadow,PER_POINT} from './player/light.js';
import {createWakeMesh} from './wake.js';import {add,sub,cross,len,unit,fy,fd,mul,rel} from './vec.js';
const {sin,cos,abs,min,max,PI,sign,hypot,sqrt,random}=Math,TAU=PI*2,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
/** where hands and feet belong, for the left side; the right one mirrors x. column: what the handlebar turns about, as in the file; grip: seen from there in the bar's own frame, which leans back by tilt;
    axis: along the grip, outwards; screen: the instrument, its middle, half its size and how far it leans */
export const PLACE={column:[0,.92,.365],tilt:.42,grip:[.300,.084,-.056],axis:[1,-.02,-.16],foot:[.405,.172,.02],seat:[0,.795,-.20],screen:{at:[0,.893,.700],size:[.150,.075],lean:.62}};
/** reads jetski.glb: two meshes as plain arrays, {Body, Bar}: P places, N normals, C colours (linear), R roughness and metalness, I triangles */
export function readJet(gltf){const o={};for(const n of['Body','Bar']){const m=gltf.scene.getObjectByName(n);if(!m)throw Error('jetski.glb: '+n+' is missing');const g=m.geometry,k=m.scale.x,a=(name,size,f=1)=>{const q=g.getAttribute(name),v=new Float32Array(q.count*size);for(let i=0;i<q.count;i++)for(let j=0;j<size;j++)v[i*size+j]=q.getComponent(i,j)*f;return v};
  o[n]={P:a('position',3,k),N:a('normal',3),C:a('color',3),R:a('_rm',2),I:g.index.array}}return o}
/** the frame of the ski in the world: three columns, x to its left */
export const frameOf=({h,pitch,roll})=>{const f=[sin(h)*cos(pitch),sin(pitch),-cos(h)*cos(pitch)],l=[-cos(h),0,-sin(h)],u=cross(f,l),x=add(l.map(v=>v*cos(roll)),u,sin(roll));return[x,cross(f,x),f]};
/** the frame of the handlebar in the ski: turned by a (right is over 0) round the column, which leans back */
export const barOf=a=>{const y=[0,cos(PLACE.tilt),-sin(PLACE.tilt)],x0=[1,0,0],z0=cross(x0,y),c=cos(a),s=sin(a),x=add(x0.map(v=>v*c),z0,s);return[x,y,cross(x,y)]};
/** how far the handlebar of the file is turned: its picture is drawn as it lies straight ahead */
export const turnOf=a=>{const B=barOf(a),Z=barOf(0),t=[0,1,2].map(i=>[Z[0][i],Z[1][i],Z[2][i]]);return t.map(v=>mul(B,v))};
// how the bones lie in the figure as it was drawn, as kitesurfers.js does it
export const bind=j=>{const o={};for(const s of'LR'){const m=[0,1,2].map(i=>(j['ua'+s][i]+j['ha'+s][i])/2),a=unit(sub(j['fa'+s],m));o['ua'+s]=fd(sub(j['fa'+s],j['ua'+s]),a);o['fa'+s]=fd(sub(j['ha'+s],j['fa'+s]),a);o['th'+s]=fd(sub(j['sh'+s],j['th'+s]),[0,0,1]);o['sh'+s]=fd(sub(j['fo'+s],j['sh'+s]),[0,0,1]);o['ha'+s]=fd(unit(j['ax'+s]),unit(sub(j['kn'+s],j['ha'+s])));o.l=[len(sub(j['fa'+s],j['ua'+s])),len(sub(j['ha'+s],j['fa'+s])),len(sub(j['sh'+s],j['th'+s])),len(sub(j['fo'+s],j['sh'+s]))]}return o};
export const elbow=(a,b,l1,l2,pole)=>{const d=sub(b,a),l=min(len(d),(l1+l2)*.9985),u=unit(d),p=unit(add(pole,u,-(pole[0]*u[0]+pole[1]*u[1]+pole[2]*u[2]))),x=(l*l+l1*l1-l2*l2)/(2*l);return add(add(a,u,x),p,sqrt(max(0,l1*l1-x*x)))};
/** The rider, sitting: j the joints of his body. steer: the handlebar's angle, lean -1 to 1 into a turn to the right, fore 0 to 1 bent forward, rise 0 to 1 up from the seat, look: where he looks, right over 0.
    Gives for every bone k its frame and place: [k, R, from, to], in the frame of the ski, and how far a hand or foot is from where it belongs */
export function sit(j,{steer=0,lean=0,fore=.4,rise=0,look=0},BD=bind(j)){const out=[],set=(k,R,from,to)=>out.push([k,R,from,to]),B=barOf(steer),[gx,gy,gz]=PLACE.grip,up=[0,1,0];
  const up1=unit([-lean*.22,1,.10+.22*fore+.18*rise]),up2=unit([-lean*.36,1,.20+.62*max(fore,.9*rise)+.22*rise]),up3=unit([-lean*.10,1,.12+.22*fore]),dir=a=>[-sin(a),0,cos(a)],P=fy(up1,[0,0,1]),Sp=fy(unit(add(up1,up2,1.4)),[0,0,1]),C=fy(up2,dir(steer*.30)),Ne=fy(up3,dir(look*.5)),He=fy(unit(add(up3,up,1.2)),[dir(look)[0],-.05,dir(look)[2]]);
  const go=(R,a,b,o)=>add(o,mul(R,sub(j[b],j[a]))),hand=s=>{const g=s==='L'?1:-1,ax=mul(B,unit([g*PLACE.axis[0],PLACE.axis[1],PLACE.axis[2]])),H=rel(fd(ax,unit(add(mul(B,[0,0,1]),up,-.30))),BD['ha'+s]),gp=add(PLACE.column,mul(B,[g*gx,gy,gz]));return[H,add(gp,mul(H,sub(j['ha'+s],j['grip'+s]))),gp]};
  const pel=add(PLACE.seat,[-lean*.05,.13*rise,.05*rise]);let c0;const trunk=()=>{const sp=go(P,'pelvis','spine',pel);c0=go(Sp,'spine','chest',sp);return sp};
  // his arms are only so long: he moves up to the bar as far as they need
  for(let n=0;n<14;n++){trunk();for(const s of'LR'){const d=sub(hand(s)[1],go(C,'chest','ua'+s,c0)),l=len(d),q=(BD.l[0]+BD.l[1])*.975;if(l>q)for(const i of[0,2])pel[i]+=d[i]/l*(l-q)*1.15}}
  const sp=trunk();set(0,P,j.pelvis,pel);set(1,Sp,j.spine,sp);set(2,C,j.chest,c0);const n0=go(C,'chest','neck',c0);set(3,Ne,j.neck,n0);set(4,He,j.head,go(Ne,'neck','head',n0));let gap=0;
  for(const s of'LR'){const g=s==='L'?1:-1,q=5+(s==='L'?0:3),sh=go(C,'chest','ua'+s,c0),[H,wr]=hand(s),pole=[g*.75,-.75,-.25],el=elbow(sh,wr,BD.l[0],BD.l[1],pole),lw=add(el,unit(sub(wr,el)),BD.l[1]),pk=unit(sub(el,[0,1,2].map(i=>(sh[i]+lw[i])/2)));gap=max(gap,len(sub(lw,wr)));
    set(q,rel(fd(sub(el,sh),pk),BD['ua'+s]),j['ua'+s],sh);set(q+1,rel(fd(sub(lw,el),pk),BD['fa'+s]),j['fa'+s],el);set(q+2,H,j['ha'+s],lw);
    const b=11+(s==='L'?0:3),hip=go(P,'pelvis','th'+s,pel),ya=g*.16,F=[[cos(ya),0,-sin(ya)],[0,1,0],[sin(ya),0,cos(ya)]],[fx,fy_,fz_]=PLACE.foot,an=[g*fx,fy_+j['fo'+s][1],fz_],kp=[g*.42,.55,.85],kn=elbow(hip,an,BD.l[2],BD.l[3],kp),d=sub(an,kn);gap=max(gap,abs(len(d)-BD.l[3]));
    set(b,rel(fd(sub(kn,hip),kp),BD['th'+s]),j['th'+s],hip);set(b+1,rel(fd(sub(an,kn),kp),BD['sh'+s]),j['sh'+s],kn);set(b+2,F,j['fo'+s],an)}
  return{bones:out,gap}}

/** what kitesurfers.js needs: draw(ski, dt, {inside, air, who}) every picture, hide(). who sits on it: {mesh, joints, uB, look}; the player's own rider if nobody is named */
export async function createJet(ctx,{hero,uB,sheet,drop,bead,burst}){const G=readJet(await new GLTFLoader().parseAsync(await ctx.bin('jetski.glb'),'')),o3=ctx.org,wake=createWakeMesh(ctx),self={mesh:hero.mesh,joints:hero.joints,uB,look:o=>{hero.visible=true;hero.look({harness:false,...o})}},binds=new Map();
  const mesh=(q,name)=>{const g=new THREE.BufferGeometry(),A=(k,a,n)=>g.setAttribute(k,new THREE.BufferAttribute(a,n));A('position',q.P,3);A('normal',q.N,3);A('color',q.C,3);A('aRM',q.R,2);g.setIndex(new THREE.BufferAttribute(q.I,1));
    const m=new THREE.Mesh(g,daylight(ctx,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,side:THREE.DoubleSide}),PER_POINT));m.name=name;m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;ctx.scene.add(m);return m},body=mesh(G.Body,'Kite_jet'),bar=mesh(G.Bar,'Kite_jetbar'),shades=[body,bar].map(m=>castShadow(ctx,m));
  // the screen: speed as large figures, and how much gas
  const face=Object.assign(document.createElement('canvas'),{width:256,height:128}),pen=face.getContext('2d'),tex=new THREE.CanvasTexture(face);let shown='',late=0;tex.colorSpace=THREE.SRGBColorSpace;
  const dash=new THREE.Mesh(new THREE.PlaneGeometry(...PLACE.screen.size),ctx.std({double:true,uniforms:{tFace:{value:tex}},vhead:'varying vec2 vU;',vtx:'vU=uv;',fhead:'uniform sampler2D tFace;varying vec2 vU;',srf:'vec3 c=texture(tFace,vU).rgb;s.alb=c*.3;s.trans=vec3(0.);s.rough=.12;s.bend=vec3(0.);s.alb+=c*.9;'}));dash.name='Kite_jetdash';dash.frustumCulled=false;dash.matrixAutoUpdate=false;dash.visible=false;ctx.scene.add(dash);
  const paint=(v,gas)=>{const t=Math.round(v*3.6)+'|'+Math.round(gas*10);if(t===shown)return;shown=t;pen.fillStyle='#04161c';pen.fillRect(0,0,256,128);pen.fillStyle='#eafff8';pen.font='italic 900 84px Anton,Impact,"Arial Black",sans-serif';pen.textAlign='right';pen.textBaseline='middle';pen.fillText(String(Math.round(v*3.6)),168,56);pen.font='700 24px system-ui,sans-serif';pen.textAlign='left';pen.fillText('km/h',178,76);for(let i=0;i<10;i++){pen.fillStyle=i<gas*10?i>7?'#ff6236':'#1fd6c8':'#173a44';pen.fillRect(16+i*23,106,18,12)}tex.needsUpdate=true};
  const to=(m,F,p)=>{m.matrix.set(F[0][0],F[1][0],F[2][0],p[0],F[0][1],F[1][1],F[2][1],p[1],F[0][2],F[1][2],F[2][2],p[2],0,0,0,1);m.matrixWorldNeedsUpdate=true},st={steer:0,lean:0,fore:.4,rise:0,look:0},parts=[body,bar,dash];let own=0,gone=0,many=0,rain=0,flown=0,carve=0;
  const wrapX=(A,B)=>[mul(A,B[0]),mul(A,B[1]),mul(A,B[2])],near=(k,v,q,dt,st)=>st[k]+=(v-st[k])*(1-Math.exp(-dt*q));
  const hide=()=>{for(const m of parts)m.visible=false;for(const m of sheet)m.visible=false;hero.visible=false;wake.hide()};
  // the rider on it, the hull and the handlebar: the same for the player's and for the skis of those who ride online. st: how he sits just now, B, R: hull and bar
  const seat=(s,dt,{inside=false,air=[0,0],who},st,B,R)=>{const j=who.joints,uB=who.uB;if(!binds.has(who))binds.set(who,bind(j));const BD=binds.get(who);const F=frameOf(s),at=[s.X-o3.X,s.y,s.Z-o3.Z],sea=ctx.m.sea.height(s.X,s.Z),v=max(0,s.u),plane=sst(4,13,v);
    // he stands up a little in the air and when it lands hard, bends down at speed, leans into the turn and looks where it goes
    near('steer',clamp(s.steer,-1,1)*.36,14,dt,st);near('lean',clamp(s.turn*v*.060,-.75,.75)*(inside?.3:1),6,dt,st);near('fore',.25+.35*plane+.25*s.gas*(1-plane),3,dt,st);near('rise',s.air>.08?.75:s.slam>.3?.05:.16*plane*(.6+.4*sin(ctx.time*7.3)),s.air>.08?7:10,dt,st);near('look',clamp(s.turn*.75,-.8,.8),4,dt,st);
    const pose=sit(j,st,BD);for(const[k,R,a,b]of pose.bones){const p=mul(R,a);for(let i=0;i<3;i++)uB[k*3+i].set(R[0][i],R[1][i],R[2][i],b[i]-p[i])}
    who.look({ground:sea,inside,wind:[air[0]-(s.vx||0),0,air[1]-(s.vz||0)],time:ctx.time});
    to(B,F,at);to(who.mesh,F,at);to(R,wrapX(F,turnOf(st.steer)),add(at,mul(F,PLACE.column)));B.visible=R.visible=true;return{F,at,sea,v,plane,pose,uB}};
  const draw=(s,dt,{inside=false,air=[0,0],who=self,tow=false}={})=>{const{F,at,sea,v,plane,pose,uB}=seat(s,dt,{inside,air,who},st,body,bar);dash.visible=true;for(const q of shades)q.ground=sea;dash.material.uniforms.uSea.value=sea;
    const L=PLACE.screen.lean,T=[[-1,0,0],[0,cos(L),sin(L)],[0,sin(L),-cos(L)]];to(dash,wrapX(F,T),add(at,mul(F,PLACE.screen.at)));if((late-=dt)<0){late=.12;paint(s.speed,s.gas)}
    const u=uB,e=k=>u[k].y*1.70+u[k].z*.10+u[k].w,eye=mul(F,[e(12),e(13),e(14)]);s.eye=[s.X+eye[0],s.y+eye[1],s.Z+eye[2]];s.gap=pose.gap;
    wake.update(s,dt,{tow});if(!dt)return;
    // ---------- water
    const wet=s.air<.05,f=[s.vx/(s.speed||1),s.vz/(s.speed||1)],r=[cos(s.h),sin(s.h)],b=[sin(s.h),-cos(s.h)],w=(x,z,y)=>[s.X+b[0]*z+r[0]*x,y,s.Z+b[1]*z+r[1]*x];
    if(wet&&s.speed>.6)ctx.m.sea.wake?.({X:s.X-b[0]*.25,Z:s.Z-b[1]*.25,hdg:s.h,spd:s.speed*(s.u<0?-.8:.9),push:.7+.7*min(1,abs(s.turn)),len:3.1,wid:1.12,id:'jet'+(own&1)});else if(!wet&&st.was)own++;st.was=wet;
    // two sheets from under the bow, the one on the outside of a turn is the big one
    gone=(gone+s.speed*dt)%310;sheet.forEach((m,i)=>{const g=i?1:-1,out=max(0,-g*s.turn*v*.055),want=wet&&v>3?sst(3,8,v)*(.13+.0035*v+.50*min(.8,out)):0;m.k=(m.k||0)+(want-(m.k||0))*min(1,dt*(want?8:12));m.visible=m.k>.02;if(!m.visible)return;const q=m.material.uniforms,L=2.1+.13*v,p=w(g*.40,.55-.75*plane,0),y=ctx.m.sea.height(p[0],p[2]);
      q.uAt.value.set(p[0]-o3.X,y-.01,p[2]-o3.Z);q.uF.value.set(f[0],f[1]);q.uO.value.set(r[0]*g,r[1]*g);q.uK.value.set(m.k,clamp(-s.turn/max(3,s.speed)*g,-.25,.25)*0,0,L);q.uGone.value=gone});
    // the jet behind it, white and rising at full gas, and drops from the edge that digs in
    if(wet){many+=dt*(s.gas*46*(.35+sst(0,6,v))+v*1.6);while(many>1){many--;const p=w((random()-.5)*.24,-1.84,s.y+.02),k=.45+.75*s.gas*random(),up=1.1+3.1*s.gas*random()*(.5+.5*plane);drop(p,[s.vx*.35-b[0]*2.6*k+(random()-.5)*1.1,up,s.vz*.35-b[1]*2.6*k+(random()-.5)*1.1],.16+random()*.34)}
      rain+=dt*(v>4?v*(4+26*min(1,abs(s.turn)*1.2)):0);while(rain>1){rain--;const g=random()<.5+.5*clamp(-s.turn*2,-1,1)?1:-1,p=w(g*.52,.4-random()*1.3-.5*plane,s.y+.03),z=.5+random()*(1.1+2.6*min(1,abs(s.turn)));bead(p,[s.vx*(.45+random()*.3)+r[0]*g*z*1.5,.7+z*1.15,s.vz*(.45+random()*.3)+r[1]*g*z*1.5])}}
    // back on the water after a jump, and in a hard turn at speed: more of it goes up
    if(wet&&flown>.3){burst([s.X-b[0]*.5,0,s.Z-b[1]*.5],(24+min(1.5,flown)*30)|0,.7+min(.8,flown*.5),[s.vx,0,s.vz])}flown=wet?0:flown+dt;
    carve-=dt;if(wet&&v>9&&abs(s.turn*v)>7&&carve<0){carve=.16;const g=s.turn>0?-1:1;burst([s.X+r[0]*g*.7-b[0],0,s.Z+r[1]*g*.7-b[1]],7,.55,[s.vx*.5+r[0]*g*3,0,s.vz*.5+r[1]*g*3])}
    if(s.slam>.12&&!st.hit){st.hit=true;burst([s.X+b[0]*.4,0,s.Z+b[1]*.4],(40*s.slam+14)|0,.7+.8*s.slam,[s.vx,0,s.vz])}else if(s.slam<.08)st.hit=false};
  /** one more ski, for somebody who rides online: the same hull and handlebar, no wake of its own mesh, only foam and what its jet throws up */
  const twin=()=>{const two=[body,bar].map(m=>{const q=new THREE.Mesh(m.geometry,m.material);q.name=m.name+'2';q.frustumCulled=false;q.matrixAutoUpdate=false;q.visible=false;ctx.scene.add(q);return q}),shade=two.map(m=>castShadow(ctx,m)),st={steer:0,lean:0,fore:.4,rise:0,look:0},id='jetg'+twins++;let many=0,flown=0;
    return{hide(){for(const m of two)m.visible=false},draw(s,dt,who){const{sea}=seat(s,dt,{who},st,...two);for(const q of shade)q.ground=sea;if(!dt)return;const wet=s.air<.05,b=[sin(s.h),-cos(s.h)],r=[cos(s.h),sin(s.h)];
      if(wet&&s.speed>.6)ctx.m.sea.wake?.({X:s.X-b[0]*.25,Z:s.Z-b[1]*.25,hdg:s.h,spd:s.speed*(s.u<0?-.8:.9),push:.7+.7*min(1,abs(s.turn)),len:3.1,wid:1.12,id});
      if(wet&&hypot(s.X-ctx.view.X,s.Z-ctx.view.Z)<260){many=min(6,many+dt*(s.gas*26*(.35+sst(0,6,s.u))+max(0,s.u)));while(many>1){many--;const k=.45+.75*s.gas*random();drop([s.X-b[0]*1.84+r[0]*(random()-.5)*.24,s.y+.02,s.Z-b[1]*1.84+r[1]*(random()-.5)*.24],[s.vx*.35-b[0]*2.6*k+(random()-.5)*1.1,1.1+3.1*s.gas*random(),s.vz*.35-b[1]*2.6*k+(random()-.5)*1.1],.16+random()*.34)}
        if(flown>.3)burst([s.X-b[0]*.5,0,s.Z-b[1]*.5],(24+min(1.5,flown)*30)|0,.7+min(.8,flown*.5),[s.vx,0,s.vz])}flown=wet?0:flown+dt}}};let twins=0;
  return{draw,hide,parts,wake,twin}}
