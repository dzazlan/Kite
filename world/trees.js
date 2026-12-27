// Plants one by one. Close by each is a real shape of leaves and wood; farther off it is a picture of that same shape, taken when the page starts.
import * as THREE from './lib/three.module.min.js';
import {TREE,FAR,SHOT,SHADE} from './shaders.js';
const {sin,cos,PI,sqrt,min,max,floor,hypot}=Math,TAU=PI*2,KINDS=7,CAP=[420,120,420,520,260,220,220];
const rnd=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

// ---------- building blocks. k: shade inside the crown, sway, flutter, how much light shines through
class Shape{constructor(){this.p=[];this.n=[];this.u=[];this.k=[];this.i=[]}
  v(p,n,u,v,k){this.p.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.u.push(u/2048,v/1024);this.k.push(...k);return this.p.length/3-1}
  quad(a,b,c,d){this.i.push(a,b,c,b,d,c)}
  // a round stem along points; the bark runs along u
  stem(pts,rad,uv,sides=6,sway=t=>t*t){const N=pts.length,len=pts.reduce((s,p,i)=>i?s+p.distanceTo(pts[i-1]):0,0);let run=0,old=null;
    for(let i=0;i<N;i++){if(i)run+=pts[i].distanceTo(pts[i-1]);const d=pts[min(N-1,i+1)].clone().sub(pts[max(0,i-1)]).normalize(),x=V(0,0,1).cross(d).lengthSq()>.01?V(0,0,1).cross(d).normalize():V(1,0,0),y=d.clone().cross(x),row=[];
      for(let s=0;s<=sides;s++){const a=s/sides*TAU,n=x.clone().multiplyScalar(cos(a)).add(y.clone().multiplyScalar(sin(a)));row.push(this.v(pts[i].clone().add(n.clone().multiplyScalar(rad(i/(N-1)))),n,uv[0]+run/len*uv[2],uv[1]+2+s/sides*(uv[3]-4),[.55+.45*min(1,i/2),sway(i/(N-1)),0,0]))}
      if(old)for(let s=0;s<sides;s++)this.quad(old[s],old[s+1],row[s],row[s+1]);old=row}}
  // a card with a bunch of leaves, facing n, lit as part of a round crown
  card(c,n,size,cell,turn,k,lit){const x=V(0,1,0).cross(n).lengthSq()>.01?V(0,1,0).cross(n).normalize():V(1,0,0),y=n.clone().cross(x),a=x.clone().multiplyScalar(cos(turn)).add(y.clone().multiplyScalar(sin(turn))),b=n.clone().cross(a),h=size/2,q=[[-1,-1],[1,-1],[-1,1],[1,1]].map(([i,j])=>this.v(c.clone().addScaledVector(a,i*h).addScaledVector(b,j*h).addScaledVector(n,-h*.22),lit,cell*512+256+i*250,512+j*250,k));this.quad(...q)}
  // a long blade that bends down under its own weight: three points across, so that it is a shallow roof
  blade(o,az,el,len,wid,uv,{seg=6,droop=1.1,roof=.35,sway=1,ao=1,from=0}={}){let p=o.clone(),e=el,old=null;const side=V(-sin(az),0,cos(az));
    for(let i=0;i<=seg;i++){const t=i/seg,d=V(cos(az)*cos(e),sin(e),sin(az)*cos(e)),up=side.clone().cross(d).normalize();if(up.y<0&&e<1.4)up.negate();const w=wid/2,u=uv[0]+uv[2]*(from+(1-from)*t),k=[ao*(.60+.40*min(1,t*2.2)),sway,t*t,1],drop=up.clone().multiplyScalar(-roof*w),l=p.clone().addScaledVector(side,w).add(drop),r=p.clone().addScaledVector(side,-w).add(drop);
      const nl=up.clone().addScaledVector(side,roof).normalize(),nr=up.clone().addScaledVector(side,-roof).normalize(),row=[this.v(l,nl,u,uv[1]+2,k),this.v(p,up,u,uv[1]+uv[3]/2,k),this.v(r,nr,u,uv[1]+uv[3]-2,k)];
      if(old){this.quad(old[0],old[1],row[0],row[1]);this.quad(old[1],old[2],row[1],row[2])}old=row;p=p.clone().addScaledVector(d,len/seg);e-=droop/seg*(.55+.9*t)}}
  done(){const g=new THREE.BufferGeometry(),A=(n,a,s)=>g.setAttribute(n,new THREE.BufferAttribute(new Float32Array(a),s));A('position',this.p,3);A('normal',this.n,3);A('uv',this.u,2);A('aK',this.k,4);g.setIndex(this.i);return g}}

const FROND=[0,0,1020,256],PAND=[1026,0,1016,128],PBARK=[1024,128,1023,128],WOOD=[0,768,511,256],PALE=[513,768,510,256];
function palm(lean,seed){const s=new Shape(),r=rnd(seed),H=11.5,pts=[];for(let i=0;i<=9;i++){const t=i/9;pts.push(V(lean*(t**1.5)*(1.25-.25*t),H*t-(t?0:.3),.25*sin(t*5+seed)*t))}
  s.stem(pts,t=>.155+.13*max(0,1-t*9)+.03*max(0,t-.92)*6-.045*t,PBARK,7,t=>t*t);const top=pts[9];
  for(let i=0;i<14;i++){const t=i/13,az=i*2.39996+r()*.3,el=1.22-1.62*t**.95+(r()-.5)*.24;s.blade(top.clone().add(V(cos(az)*.12,.1-.25*t,sin(az)*.12)),az,el,(4.7+.9*sin(PI*min(1,t+.25)))*(.95+.2*r()),1.95,FROND,{seg:8,droop:1.55+.45*r()-.55*t,roof:.55,ao:.98-.42*t,from:.02})}
  for(let i=0;i<7;i++){const a=i*.9+r()*.4,c=top.clone().add(V(cos(a)*.27,-.30-.12*(i%2),sin(a)*.27)),q=[];for(const d of[V(1,0,0),V(0,0,1),V(-1,0,0),V(0,0,-1),V(0,1,0),V(0,-1,0)])q.push(s.v(c.clone().addScaledVector(d,d.y?.17:.135),d,1300,30,[.55,1,0,.2]));for(let j=0;j<4;j++)s.i.push(q[j],q[4],q[(j+1)%4],q[(j+1)%4],q[5],q[j])}return s.done()}
// a crown of lobes, each a shell of cards
function crown(s,r,lobes,cards,size,cell,sway=.6){let low=1e9,high=-1e9,R=0;for(const[c,q]of lobes){low=min(low,c.y-q.y);high=max(high,c.y+q.y);R=max(R,hypot(c.x,c.z)+q.x)}
  for(const[c,q]of lobes)for(let i=0;i<cards;i++){const y=1-1.62*(i+.5)/cards,a=i*2.39996+r(),h=sqrt(max(0,1-y*y)),d=V(cos(a)*h,y,sin(a)*h),k=.86+.2*r(),p=V(c.x+d.x*q.x*k,c.y+d.y*q.y*k,c.z+d.z*q.x*k),n=d.clone().add(V(r()-.5,r()*.7,r()-.5).multiplyScalar(.8)).normalize(),lit=V(p.x/R,(p.y-(low+high)/2)/(high-low)*1.7+.35,p.z/R).add(d).normalize(),t=(p.y-low)/(high-low);
    s.card(p,n,size*(.8+.4*r()),cell,r()*TAU,[(.42+.58*t)*(.80+.2*r()),sway*t,.35,.75],lit)}}
function broad(){const s=new Shape(),r=rnd(3),L=[[V(0,6.1,0),V(2.3,1.9,0)]];for(let i=0;i<5;i++){const a=i*1.2566+.3;L.push([V(cos(a)*1.95,4.7+.5*(i%2),sin(a)*1.95),V(1.75,1.5,0)])}
  for(let i=0;i<4;i++){const a=i*1.6+.5;s.stem([V(0,-.2,0),V(cos(a)*.12,1.5,sin(a)*.12),V(cos(a)*.65,3.1,sin(a)*.65),V(cos(a)*1.5,4.7,sin(a)*1.5)],t=>.17-.11*t,WOOD,5,t=>t*t*.4)}crown(s,r,L,30,1.75,0);return s.done()}
function magoo(){const s=new Shape(),r=rnd(4);crown(s,r,[[V(0,.75,0),V(1.45,1.0,0)],[V(.9,.55,.5),V(.95,.75,0)],[V(-.7,.6,-.7),V(1.0,.8,0)],[V(.2,.5,-1.0),V(.8,.6,0)]],24,1.05,1,.35);return s.done()}
// kuredhi: many pale stems from one foot, bent and forked, bare below, small leaves only on top; most of it leans off the sea wind
function kuredhi(){const s=new Shape(),r=rnd(16),tips=[],grow=(p,az,el,len,rad,lvl)=>{const pts=[p.clone()];let q=p.clone(),a=az,e=el;const n=lvl?4:6;for(let i=0;i<n;i++){q=q.clone().add(V(cos(a)*cos(e),sin(e),sin(a)*cos(e)).multiplyScalar(len/n));pts.push(q);a+=(r()-.5)*.75;e+=(r()-.42)*.42;e=min(1.35,max(.05,e))}
    s.stem(pts,t=>rad*(1-.62*t),PALE,lvl?4:6,t=>.10*lvl+.10*t);if(lvl<2){const m=lvl?2:4;for(let i=0;i<m;i++){const k=lvl?2+i:2+i;grow(pts[min(k,n)],a+(i%2?1:-1)*(.35+.6*r()),min(1.2,e*.6+.5*r()+.18),len*(.42+.18*r()),rad*.50,lvl+1)}}if(lvl||r()<.8)tips.push(q)};
  for(let i=0;i<8;i++){const a=i*.785+r()*.5;grow(V(cos(a)*.16,-.15,sin(a)*.16),a,.50+.62*r(),3.3+1.1*r(),.105,0)}
  for(const t of tips){const c=t.clone();c.y=max(c.y,1.9);for(let i=0;i<2;i++){const d=V((r()-.5)*1.1,.12+r()*.55,(r()-.5)*1.1),p=c.clone().add(d),n=V(p.x*.35+(r()-.5),.9+r()*.6,p.z*.35+(r()-.5)).normalize(),h=min(1,max(0,(p.y-1.6)/2.6));s.card(p,n,1.25+.35*r(),2,r()*TAU,[.52+.48*h,.35*h+.1,.3,.8],V(p.x*.28,.9,p.z*.28).normalize())}}return s.done()}
function pandanus(){const s=new Shape(),r=rnd(8);s.stem([V(0,.9,0),V(.1,1.7,0),V(0,2.5,.1)],()=>.12,WOOD,6,t=>.2*t);for(let i=0;i<8;i++){const a=i*.785;s.stem([V(cos(a)*.8,-.2,sin(a)*.8),V(cos(a)*.4,.6,sin(a)*.4),V(0,1.25,0)],()=>.04,WOOD,4,()=>0)}
  for(let b=0;b<5;b++){const a=b*1.2566+.4,e=b?V(cos(a)*1.25,3.0+.5*(b%2),sin(a)*1.25):V(.1,4.0,0);s.stem([V(0,2.3,.1),V(e.x*.6,2.7,e.z*.6),e],t=>.10-.02*t,WOOD,5,t=>.3*t+.2);for(let i=0;i<22;i++){const t=i/21;s.blade(e.clone(),i*2.39996+b,1.35-1.75*t,1.5+.25*r(),.17,PAND,{seg:4,droop:1.5,roof:.7,ao:.95-.4*t,sway:.6})}}return s.done()}
function mangrove(){const s=new Shape(),r=rnd(9);for(let i=0;i<11;i++){const a=i*2.4,R=.7+.7*r(),h=.9+.7*r();s.stem([V(cos(a)*R,-.9,sin(a)*R),V(cos(a)*R*.86,h*.55,sin(a)*R*.86),V(cos(a)*R*.35,h*.98,sin(a)*R*.35),V(0,h+.25,0)],()=>.038,WOOD,4,()=>0)}for(let i=0;i<4;i++){const a=i*1.6;s.stem([V(0,.8,0),V(cos(a)*.3,2,sin(a)*.3),V(cos(a)*1.1,3,sin(a)*1.1)],t=>.09-.05*t,WOOD,5,t=>.2*t)}
  crown(s,r,[[V(0,3.5,0),V(1.6,1.15,0)],[V(1.1,2.8,.4),V(1.25,.95,0)],[V(-.9,2.9,.7),V(1.25,.95,0)],[V(-.1,2.75,-1.1),V(1.25,.95,0)]],20,1.3,3,.4);return s.done()}

export async function createTrees({lite,R,U,scene,tex}){
  const shapes=[palm(.35,1),palm(4.1,2),broad(),magoo(),kuredhi(),pandanus(),mangrove()],tLeaf=tex;tLeaf.anisotropy=4;U.tLeaf.value=tLeaf;
  // ---------- their pictures: 8 sides, 3 heights; colour, and which way each leaf faces
  const C=128,cols=8,rows=KINDS*3,opt={minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,depthBuffer:true},A=new THREE.WebGLRenderTarget(C*cols,C*rows,opt),B=new THREE.WebGLRenderTarget(C*cols,C*rows,opt),balls=[];
  {const cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,60),sc=new THREE.Scene(),m=new THREE.ShaderMaterial({uniforms:{...U,uMode:{value:0}},vertexShader:SHOT.vert,fragmentShader:SHOT.frag,side:THREE.DoubleSide}),old=R.getClearColor(new THREE.Color()),oa=R.getClearAlpha();R.setClearColor(0,0);
    for(let mode=0;mode<2;mode++){const t=mode?B:A;m.uniforms.uMode.value=mode;R.setRenderTarget(t);R.clear();
      for(let k=0;k<KINDS;k++){const g=shapes[k];if(!mode){g.computeBoundingBox();const b=g.boundingBox,c=b.getCenter(V(0,0,0)),q=g.attributes.position;c.x=c.z=0;let r=0;for(let i=0;i<q.count;i++)r=max(r,hypot(q.getX(i),q.getY(i)-c.y,q.getZ(i)));balls.push([c.y,r*1.03])}
        const[cy,rad]=balls[k],mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;sc.add(mesh);cam.left=cam.bottom=-rad;cam.right=cam.top=rad;cam.updateProjectionMatrix();
        for(let e=0;e<3;e++)for(let a=0;a<8;a++){const el=[.12,.72,1.36][e],az=a*PI/4;cam.position.set(cos(az)*cos(el)*30,cy+sin(el)*30,sin(az)*cos(el)*30);cam.up.set(0,1,0);cam.lookAt(0,cy,0);cam.updateMatrixWorld();t.viewport.set(a*C,(k*3+e)*C,C,C);t.scissor.set(a*C,(k*3+e)*C,C,C);t.scissorTest=true;R.setRenderTarget(t);R.render(sc,cam)}
        sc.remove(mesh)}
      t.scissorTest=false;t.viewport.set(0,0,C*cols,C*rows)}
    R.setRenderTarget(null);R.setClearColor(old,oa);m.dispose()}
  U.tShotA.value=A.texture;U.tShotB.value=B.texture;U.uBall.value=balls.map(b=>new THREE.Vector2(...b));
  const card=new THREE.PlaneGeometry(2,2),far=new THREE.ShaderMaterial({uniforms:U,vertexShader:FAR.vert,fragmentShader:FAR.frag,alphaToCoverage:true}),shade=new THREE.ShaderMaterial({uniforms:U,vertexShader:SHADE.vert,fragmentShader:SHADE.frag,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  let squares=[],total=0;const S=160;
  // a square of the map brings its plants (X: place and size, Q: turn, tint, kind), sorted here into squares of 160 m that are drawn or left out together
  const add=({X:X0,Q:Q0})=>{const n=X0.length/4,keys=new Int32Array(n),order=new Uint32Array(n),X=new Float32Array(n*4),Q=new Float32Array(n*4),cells=new Map();for(let i=0;i<n;i++){keys[i]=floor(X0[i*4+2]/S)*4096+floor(X0[i*4]/S);order[i]=i}order.sort((a,b)=>keys[a]-keys[b]);
    for(let i=0;i<n;i++){const o=order[i]*4;for(let k=0;k<4;k++){X[i*4+k]=X0[o+k];Q[i*4+k]=Q0[o+k]}const c=keys[order[i]];let q=cells.get(c);if(!q)cells.set(c,q={a:i,b:i});q.b=i+1}
    const own=[];for(const c of cells.values()){const g=new THREE.InstancedBufferGeometry();g.index=card.index;g.setAttribute('position',card.attributes.position);g.setAttribute('iP',new THREE.InstancedBufferAttribute(X.subarray(c.a*4,c.b*4),4));g.setAttribute('iQ',new THREE.InstancedBufferAttribute(Q.subarray(c.a*4,c.b*4),4));g.instanceCount=c.b-c.a;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=c.a;i<c.b;i++){x0=min(x0,X[i*4]);x1=max(x1,X[i*4]);z0=min(z0,X[i*4+2]);z1=max(z1,X[i*4+2])}const mid=V((x0+x1)/2,5,(z0+z1)/2);g.boundingSphere=new THREE.Sphere(mid,hypot(x1-x0,z1-z0)/2+16);
      const m=new THREE.Mesh(g,far),h=new THREE.Mesh(g,shade);m.renderOrder=1.4;h.renderOrder=1.2;scene.add(m,h);own.push({m,h,mid,g,a:c.a,b:c.b,X,Q})}
    squares.push(...own);total+=n;last.x=1e9;return()=>{const gone=new Set(own);squares=squares.filter(s=>!gone.has(s));for(const s of own){scene.remove(s.m,s.h);s.g.index=null;s.g.deleteAttribute('position');s.g.dispose()}total-=n;last.x=1e9}};
  // ---------- the near ones
  const near=new THREE.ShaderMaterial({uniforms:U,vertexShader:TREE.vert,fragmentShader:TREE.frag,side:THREE.DoubleSide,alphaToCoverage:true}),sets=shapes.map((s,k)=>{const g=new THREE.InstancedBufferGeometry();g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);const p=new THREE.InstancedBufferAttribute(new Float32Array(CAP[k]*4),4),q=new THREE.InstancedBufferAttribute(new Float32Array(CAP[k]*4),4);p.setUsage(THREE.DynamicDrawUsage);q.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iP',p);g.setAttribute('iQ',q);g.instanceCount=0;const m=new THREE.Mesh(g,near);m.frustumCulled=false;m.renderOrder=1.3;scene.add(m);return{g,p,q,m}});
  const last=V(1e9,0,0);const NEAR=lite?50:80;let reach=NEAR;
  const update=cam=>{
    const hi=cam.y>1500;for(const s of squares){const dx=max(0,hypot(s.mid.x-cam.x,s.mid.z-cam.z)-120),D=hypot(dx,cam.y);s.m.visible=D<2300;s.h.visible=D<520&&U.uSun.value.y>.05}
    if(last.distanceToSquared(cam)<49&&!hi)return;last.copy(cam);const cnt=new Array(KINDS).fill(0),r2=reach*reach,found=[];
    if(cam.y<reach+8)for(const s of squares){if(hypot(s.mid.x-cam.x,s.mid.z-cam.z)>reach+150)continue;const X=s.X;for(let i=s.a;i<s.b;i++){const x=X[i*4]-cam.x,y=X[i*4+1]-cam.y,z=X[i*4+2]-cam.z,q=x*x+y*y+z*z;if(q<r2)found.push([s,i])}}
    // too many: a shorter reach, the same for all kinds, so that near and far always fit together
    const per=new Array(KINDS).fill(0);for(const[s,i]of found)per[s.Q[i*4+2]]++;const over=per.reduce((m,c,k)=>max(m,c/CAP[k]),0);if(over>1){reach*=max(.6,sqrt(.94/over));last.x=1e9;return update(cam)}
    for(const[w,i]of found){const k=w.Q[i*4+2],s=sets[k],o=cnt[k]++;s.p.array.set(w.X.subarray(i*4,i*4+4),o*4);s.q.array.set(w.Q.subarray(i*4,i*4+4),o*4)}
    sets.forEach((s,k)=>{s.g.instanceCount=cnt[k];s.m.visible=cnt[k]>0;s.p.needsUpdate=s.q.needsUpdate=true});U.uNear.value.set(cam.x,cam.y,cam.z,reach);reach=min(NEAR,reach*1.15)};
  return{update,add,get count(){return total},stats:()=>({near:sets.map(s=>s.g.instanceCount),reach:Math.round(U.uNear.value.w)}),shots:A}}
