// Plants one by one: Jazlan's own models of 22 species (flora.js). Right beside the eye stands the full shape, farther off a lighter one, and beyond that a picture of that same shape, taken when the page starts.
// Where each one stands and of which body it is, comes from the map (cells.js, data/home/trees.png) and is not touched here. This file only says how they are drawn.
import {createCanopy} from './canopy.js';import * as THREE from './lib/three.module.min.js';import {BODIES,SHRUB,shapeOf} from './flora.js';
import {TREE,FAR,SHOT,SHADE} from './shaders.js';
const {sin,cos,PI,sqrt,min,max,floor,hypot,abs}=Math;
/** one line for each body of flora.js. tint: its colour over the painted leaves; mix: how much one plant differs from the next, 0 to 1; vary: larger or smaller by chance, .15 is that part; far: how far off it is still drawn as a plant (m), beyond that the land itself carries the green */
export const PLANTS=BODIES.map((b,k)=>({name:b.name,shapes:[k],size:1,vary:k<3?.16:.14,tint:k<3?[.74,.98,.80]:/casuarina|heliotropium/.test(b.species)?[1.05,1.08,1.05]:[.90,1,.86],mix:k<3?.55:.7,far:SHRUB.has(k)?1300:1900}));
/** near: up to where shapes stand (m); close: up to where the full ones do; faces: how many triangles of shapes at once; shade: how far shadows lie on the ground. The first of each two for a tablet or phone */
export const LOD={near:[46,85],close:[13,30],faces:[170e3,620e3],shade:480,most:150};
const KINDS=BODIES.length,V=(x,y,z)=>new THREE.Vector3(x,y,z),chance=(a,b)=>{const v=sin(a*91.7+b*13.37+3.1)*4375.5;return v-floor(v)};
const geometry=q=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(q.position,3));g.setAttribute('normal',new THREE.BufferAttribute(q.normal,3,true));g.setAttribute('uv',new THREE.BufferAttribute(q.uv,2));g.setAttribute('aK',new THREE.BufferAttribute(q.aK,4,true));g.setIndex(new THREE.BufferAttribute(q.index,1));return g};
/** the bodies out of the file, each twice: full and light */
export const createShapes=buffer=>BODIES.map((_,k)=>[0,1].map(l=>geometry(shapeOf(buffer,k,l))));

export async function createTrees({lite,R,U,scene,tex,data}){
  const shapes=createShapes(data),tLeaf=tex;tLeaf.anisotropy=4;U.tLeaf.value=tLeaf;const P=q=>PLANTS.map(q);
  U.uTint={value:P(p=>new THREE.Vector4(...p.tint,p.mix))};U.uEnd={value:P(p=>p.far)};U.uShade={value:LOD.shade};
  // ---------- their pictures: 8 sides, 3 heights; colour, and which way each leaf faces
  const C=lite?80:128,cols=32,rows=24,opt={minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true,depthBuffer:false},A=new THREE.WebGLRenderTarget(C*cols,C*rows,opt),B=new THREE.WebGLRenderTarget(C*cols,C*rows,opt),balls=[];
  // each body is taken on a small sheet with smooth edges, which is then laid into the large one: so the large ones need no depth buffer, and the small one is thrown away
  {const sheet=new THREE.WebGLRenderTarget(C*8,C*3,{samples:4,depthBuffer:true,generateMipmaps:false}),cam=new THREE.OrthographicCamera(-1,1,1,-1,.1,60),sc=new THREE.Scene(),m=new THREE.ShaderMaterial({uniforms:{...U,uMode:{value:0}},vertexShader:SHOT.vert,fragmentShader:SHOT.frag,side:THREE.DoubleSide}),old=R.getClearColor(new THREE.Color()),oa=R.getClearAlpha(),auto=R.autoClear;R.setClearColor(0,0);R.autoClear=false;
    const lay=new THREE.ShaderMaterial({uniforms:{t:{value:sheet.texture}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=texture2D(t,v);}',depthTest:false,depthWrite:false,blending:THREE.NoBlending}),all=new THREE.Mesh(new THREE.PlaneGeometry(2,2),lay),flat=new THREE.Scene();all.frustumCulled=false;flat.add(all);
    for(let k=0;k<KINDS;k++){const g=shapes[k][0];g.computeBoundingBox();const b=g.boundingBox,cy=(b.min.y+b.max.y)/2,q=g.attributes.position;let rad=0;for(let i=0;i<q.count;i++)rad=max(rad,hypot(q.getX(i),q.getY(i)-cy,q.getZ(i)));rad*=1.03;balls.push([cy,rad]);
      const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;sc.add(mesh);cam.left=cam.bottom=-rad;cam.right=cam.top=rad;cam.updateProjectionMatrix();
      for(let mode=0;mode<2;mode++){m.uniforms.uMode.value=mode;sheet.scissorTest=false;R.setRenderTarget(sheet);R.clear();sheet.scissorTest=true;
        for(let e=0;e<3;e++)for(let a=0;a<8;a++){const el=[.12,.72,1.36][e],az=a*PI/4;cam.position.set(cos(az)*cos(el)*30,cy+sin(el)*30,sin(az)*cos(el)*30);cam.up.set(0,1,0);cam.lookAt(0,cy,0);cam.updateMatrixWorld();sheet.viewport.set(a*C,e*C,C,C);sheet.scissor.set(a*C,e*C,C,C);R.setRenderTarget(sheet);R.render(sc,cam)}
        const t=mode?B:A;t.texture.generateMipmaps=k===KINDS-1;t.viewport.set(floor(k/8)*8*C,k%8*3*C,C*8,C*3);R.setRenderTarget(t);R.render(flat,cam);t.viewport.set(0,0,C*cols,C*rows)}
      sc.remove(mesh)}
    R.setRenderTarget(null);R.setClearColor(old,oa);R.autoClear=auto;m.dispose();lay.dispose();all.geometry.dispose();sheet.dispose()}
  U.tShotA.value=A.texture;U.tShotB.value=B.texture;U.uBall.value=balls.map(b=>new THREE.Vector2(...b));
  const card=new THREE.PlaneGeometry(2,2),far=new THREE.ShaderMaterial({uniforms:U,vertexShader:FAR.vert,fragmentShader:FAR.frag,alphaToCoverage:true}),shade=new THREE.ShaderMaterial({uniforms:U,vertexShader:SHADE.vert,fragmentShader:SHADE.frag,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4});
  let squares=[],total=0;const S=160,canopy=createCanopy();
  // a square of the map brings its plants (X: place and size, Q: turn, tint, kind), sorted here into squares of 160 m that are drawn or left out together
  const add=({X:X0,Q:Q0})=>{const n=X0.length/4,keys=new Int32Array(n),order=new Uint32Array(n),X=new Float32Array(n*4),Q=new Float32Array(n*4),cells=new Map();for(let i=0;i<n;i++){keys[i]=floor(X0[i*4+2]/S)*4096+floor(X0[i*4]/S);order[i]=i}order.sort((a,b)=>keys[a]-keys[b]);
    for(let i=0;i<n;i++){const o=order[i]*4;for(let k=0;k<4;k++){X[i*4+k]=X0[o+k];Q[i*4+k]=Q0[o+k]}{const p=PLANTS[Q[i*4+2]],h=chance(Q[i*4],X[i*4]),g=chance(X[i*4+2],Q[i*4+1]);Q[i*4+3]=p.shapes[floor(h*p.shapes.length)];X[i*4+3]*=p.size*(1+p.vary*(g*2-1))}const c=keys[order[i]];let q=cells.get(c);if(!q)cells.set(c,q={a:i,b:i});q.b=i+1}
    const own=[];for(const c of cells.values()){const g=new THREE.InstancedBufferGeometry();g.index=card.index;g.setAttribute('position',card.attributes.position);g.setAttribute('iP',new THREE.InstancedBufferAttribute(X.subarray(c.a*4,c.b*4),4));g.setAttribute('iQ',new THREE.InstancedBufferAttribute(Q.subarray(c.a*4,c.b*4),4));g.instanceCount=c.b-c.a;
      let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9;for(let i=c.a;i<c.b;i++){x0=min(x0,X[i*4]);x1=max(x1,X[i*4]);z0=min(z0,X[i*4+2]);z1=max(z1,X[i*4+2])}const mid=V((x0+x1)/2,5,(z0+z1)/2);g.boundingSphere=new THREE.Sphere(mid,hypot(x1-x0,z1-z0)/2+30);
      const m=new THREE.Mesh(g,far),h=new THREE.Mesh(g,shade);m.renderOrder=1.4;h.renderOrder=1.2;scene.add(m,h);own.push({m,h,mid,g,a:c.a,b:c.b,X,Q})}
    const fell=canopy.add(X,Q);squares.push(...own);total+=n;last.x=1e9;return()=>{fell();const gone=new Set(own);squares=squares.filter(s=>!gone.has(s));for(const s of own){scene.remove(s.m,s.h);s.g.index=null;s.g.deleteAttribute('position');s.g.dispose()}total-=n;last.x=1e9}};
  // ---------- the near ones
  const near=new THREE.ShaderMaterial({uniforms:U,vertexShader:TREE.vert,fragmentShader:TREE.frag,side:THREE.DoubleSide,alphaToCoverage:true}),CAP=LOD.most,part=lite?0:1,sets=[0,1].map(l=>shapes.map((b,k)=>{const s=b[l],g=new THREE.InstancedBufferGeometry();g.index=s.index;for(const a in s.attributes)g.setAttribute(a,s.attributes[a]);const p=new THREE.InstancedBufferAttribute(new Float32Array(CAP*4),4),q=new THREE.InstancedBufferAttribute(new Float32Array(CAP*4),4);p.setUsage(THREE.DynamicDrawUsage);q.setUsage(THREE.DynamicDrawUsage);g.setAttribute('iP',p);g.setAttribute('iQ',q);g.instanceCount=0;const m=new THREE.Mesh(g,near);m.frustumCulled=false;m.renderOrder=1.3;scene.add(m);return{g,p,q,m,faces:s.index.count/3}}));
  const last=V(1e9,0,0),NEAR=LOD.near[part],CLOSE=LOD.close[part];let reach=NEAR;
  const update=cam=>{
    const hi=cam.y>1500;for(const s of squares){const dx=max(0,hypot(s.mid.x-cam.x,s.mid.z-cam.z)-120),D=hypot(dx,cam.y);s.m.visible=D<2500;s.h.visible=D<LOD.shade+40&&U.uSun.value.y>.05}
    if(last.distanceToSquared(cam)<(lite?16:36)&&!hi)return;last.copy(cam);const cnt=[0,1].map(()=>new Array(KINDS).fill(0)),found=[];let r=reach;
    if(cam.y<NEAR+24)for(const s of squares){if(hypot(s.mid.x-cam.x,s.mid.z-cam.z)>NEAR+150)continue;const X=s.X;for(let i=s.a;i<s.b;i++){const x=X[i*4]-cam.x,y=X[i*4+1]-cam.y,z=X[i*4+2]-cam.z,q=sqrt(x*x+y*y+z*z);if(q<NEAR)found.push([s,i,q])}}
    // as far out as the count of triangles allows, the same for all, so that near and far always fit together
    found.sort((a,b)=>a[2]-b[2]);let faces=0;r=NEAR;for(const f of found){const k=f[0].Q[f[1]*4+3],l=f[2]<CLOSE?0:1,s=sets[l][k];faces+=s.faces;if(faces>LOD.faces[part]||cnt[l][k]>=CAP){r=f[2]-.01;break}cnt[l][k]++}
    for(const c of cnt)c.fill(0);for(const[w,i,q]of found){if(q>=r)break;const k=w.Q[i*4+3],l=q<CLOSE?0:1,s=sets[l][k],o=cnt[l][k]++;s.p.array.set(w.X.subarray(i*4,i*4+4),o*4);s.q.array.set(w.Q.subarray(i*4,i*4+4),o*4)}
    sets.forEach((L,l)=>L.forEach((s,k)=>{s.g.instanceCount=cnt[l][k];s.m.visible=cnt[l][k]>0;if(cnt[l][k])s.p.needsUpdate=s.q.needsUpdate=true}));reach=r;U.uNear.value.set(cam.x,cam.y,cam.z,r)};
  /** the plants within r metres of a place: x, y, z, size, turn, body (for solids.js) */
  const plants=(x,z,r)=>{const out=[];for(const s of squares){if(abs(s.mid.x-x)>S+r||abs(s.mid.z-z)>S+r)continue;for(let i=s.a;i<s.b;i++){const dx=s.X[i*4]-x,dz=s.X[i*4+2]-z;if(dx*dx+dz*dz<r*r)out.push({x:s.X[i*4],y:s.X[i*4+1],z:s.X[i*4+2],size:s.X[i*4+3],turn:s.Q[i*4],body:s.Q[i*4+3]})}}return out};
  return{update,add,plants,/** how tall and how dense they stand at a place, or null */canopy:canopy.at,get count(){return total},stats:()=>({near:sets[0].map((s,k)=>s.g.instanceCount+sets[1][k].g.instanceCount),reach:Math.round(U.uNear.value.w)}),shots:A}}
