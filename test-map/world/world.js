import {SHORE,createShore,uniforms as shoreUniforms} from './shore.js';
import {createPace} from './pace.js';import {gauge} from './gauge.js';
import {SITE,PROFILES,onSite,sample,onFlat,arriving} from './reef.js';import {openWater,seaOver,read as reachAt,takes,REACH} from './reach.js';
// Shaviyani Atoll as a 3D world of our own, with Funadhoo and Farukolhu drawn in full. Places are the game's own metres (X east, Z south).
// It knows nothing of kites: ../world.js puts the riders into it.
import * as THREE from './lib/three.module.min.js';
import {SKY,SEA,SEA_LAID,LIP,LAND,SPRAY,GLARE} from './shaders.js';
import {createMirror} from './sky.js';
import {createTrees} from './trees.js';import {WET} from './flora.js';
import {createRocks} from './rocks.js';
import {createSolids} from './solids.js';import {createWake} from './boats.js';import {createChop} from './chop.js';
import {createClouds} from './clouds.js';import {breaker,createSampler} from './breaker.js';
import {createTown,slopeOf} from './town.js';
import {openMap,ground,plants,stones,drops,LEVELS,CELL,N,EDGE} from './cells.js';

// the swell() of shaders.js: with the wind or with the ocean's swell, angle to it, length, height
const WAVES=[[0,0,248,.50],[0,.16,210,.34],[0,-.21,189,.26],[1,.27,78,1],[1,-.45,52,.68],[1,.75,36,.46],[1,-.7,14,.20],[1,.2,8.9,.12]];
const sst=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const file=async(name,on)=>{const r=await fetch(new URL((/^((tiles|atoll)\.(json|webp)|home\/(shape|mask|kind|trees|rocks|town)\.png|home\/town\.json|home\/look\.webp|flora\.png|leaves2s?\.webp)$/.test(name)&&name!=='atoll.json'?'world/own/':'../world/data/')+name,document.baseURI));if(!r.ok)throw new Error(name+': '+r.status);const b=await r.blob();on?.(name,b.size);return b};
const picture=b=>createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'});
const numbers=async b=>{const i=await picture(b),c=Object.assign(document.createElement('canvas'),{width:i.width,height:i.height}),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0);const d=x.getImageData(0,0,i.width,i.height).data;c.width=c.height=0;i.close?.();return d};

// plain bytes kept in a picture: a count, then the bytes
const bytes=async b=>{const d=await numbers(b),o=new Uint8Array(d.length/4*3);for(let i=0,k=0;i<d.length;i+=4){o[k++]=d[i];o[k++]=d[i+1];o[k++]=d[i+2]}const n=new DataView(o.buffer).getUint32(0,true)*8;return o.slice(4,4+n).buffer};

export async function createWorld(canvas,{on=()=>{},lite=(navigator.maxTouchPoints||0)>1,maxPixels=lite?1.75e6:2.4e6,shore:waves=true,failed}={}){let share=1;
  const R=new THREE.WebGLRenderer({canvas,antialias:true,stencil:true,powerPreference:'high-performance'});R.outputColorSpace=THREE.LinearSRGBColorSpace;R.toneMapping=THREE.NoToneMapping;R.autoClear=false;
  const map=await openMap({file:n=>file(n,on)}),HB=map.HB,info=HB,CX=HB.X0+HB.nx*5/2,CZ=HB.Z0+HB.nz*5/2,O=map.info.over;
  if(waves&&failed)R.debug.onShaderError=(g,p,v,f)=>failed([g.getProgramInfoLog(p),g.getShaderInfoLog(v),g.getShaderInfoLog(f)].filter(Boolean).join(' ').slice(0,600));
  const [wavesB,lightB,groundB,crownsB,cloudsB,puffsB,leavesB,stonesB,coralB,sandB,floraB]=await Promise.all(['waves.webp','light.webp','ground.webp','crowns.webp','clouds.webp','puffs.webp',lite?'leaves2s.webp':'leaves2.webp','stones.webp','coral.webp','sand.webp','flora.png'].map(n=>file(n,on)));
  // ---------- the map on the graphics card: three rings of 1024 dots, 5, 20 and 80 m each. The first two go with the eye: what leaves on one side is written over by what comes in on the other
  const rings=(type,mips,srgb)=>{const t=new THREE.DataArrayTexture(null,N,N,3);t.format=THREE.RGBAFormat;t.type=type;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=mips?THREE.LinearMipmapLinearFilter:THREE.LinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=mips;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;if(mips)t.anisotropy=Math.min(lite?4:8,R.capabilities.getMaxAnisotropy());t.source.dataReady=false;t.needsUpdate=true;R.initTexture(t);return t};
  const tShape=rings(THREE.HalfFloatType,false),tLook=rings(THREE.UnsignedByteType,true,true),tKind=rings(THREE.UnsignedByteType,true);
  const tex=async(b,{srgb=false,wrap=false}={})=>{const t=new THREE.Texture(await picture(b));t.flipY=false;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=wrap?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.anisotropy=Math.min(8,R.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t};
  const [tWaves,tLight,tGround,tCrowns,tClouds]=[...await Promise.all([wavesB,lightB,groundB,crownsB,cloudsB].map(b=>tex(b,{wrap:true})))];
  const v=x=>({value:x}),U={...(waves&&shoreUniforms()),tShape:v(tShape),tLook:v(tLook),tKind:v(tKind),tWaves:v(tWaves),tLight:v(tLight),tGround:v(tGround),tCrowns:v(tCrowns),tClouds:v(tClouds),tShade:v(null),
    uWin:v(LEVELS.map(m=>new THREE.Vector4(0,0,1,1/(N*m)))),uOff:v(LEVELS.map(()=>new THREE.Vector2())),uCam:v(new THREE.Vector3()),uSun:v(new THREE.Vector3(.4,.75,.5)),uSunC:v(new THREE.Vector3()),uZen:v(new THREE.Vector3()),uHor:v(new THREE.Vector3()),uAmb:v(new THREE.Vector3()),
    uWdir:v(new THREE.Vector2(-1,0)),uTime:v(40),uWind:v(7),uGust:v(new THREE.Vector4()),uBasin:v(info.basin),uTide:v(0),uExpo:v(1),uNight:v(0),uGlow:v(1),uLamp:v(new THREE.Vector4(0,0,0,0)),uDusk:v(0),uWest:v(new THREE.Vector3(-1,0,0)),uCloud:v(new THREE.Vector4(0,0,.3,0)),uInv:v(new THREE.Matrix4()),tWake:v(null),tUnder:v(null),uUnder:v(new THREE.Vector3()),uWakeBox:v(new THREE.Vector3()),uNear:v(new THREE.Vector4(1e9,0,0,0)),uFan:v(new THREE.Vector2(1,0)),uYaw:v(0),tLeaf:v(null),uSwellD:v(new THREE.Vector2(-.94,-.34)),uSwellH:v(1.6),tReach:v(null),uReach:v(new THREE.Vector4()),uPeriod:v(12),uReefAt:v(new THREE.Vector4(SITE.X-CX,SITE.Z-CZ,...SITE.out)),uReefE:v(new Float32Array(7)),uReefD:v(new Float32Array(7)),uReefS:v(new THREE.Vector2()),uDrift:v(new THREE.Vector2()),tCoral:v(await tex(coralB,{wrap:true})),tStones:v(await tex(stonesB,{wrap:true})),tSand:v(await tex(sandB,{wrap:true})),uRip:v([new THREE.Vector4(),new THREE.Vector4()]),tSky:v(null),tEnv:v(null),uRaw:v(0),tShotA:v(null),tShotB:v(null),uBall:v([]),tTown:v(null),uTown:v(new THREE.Vector4()),
    uRun:v(new THREE.Vector4(-26925.4-CX,-217341.8-CZ,-26714.6-CX,-218521.4-CZ))};
  const mat=(s,o={})=>new THREE.ShaderMaterial({uniforms:U,vertexShader:s.vert,fragmentShader:s.frag,defines:{...(lite&&{LITE:1}),...(!waves&&{NOSHORE:1})},...o});
  const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(55,1,.3,120000);cam.rotation.order='YXZ';
  // ---------- sky: one triangle behind everything
  const heaven=new THREE.Scene();{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));const m=new THREE.Mesh(g,mat(SKY,{depthTest:false,depthWrite:false}));m.frustumCulled=false;m.renderOrder=-1;scene.add(m);const k=m.clone();k.frustumCulled=false;heaven.add(k);const l=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat(GLARE,{transparent:true,depthTest:false,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneMinusDstColorFactor,blendDst:THREE.OneFactor}));l.frustumCulled=false;l.renderOrder=20;scene.add(l)}
  // ---------- sea: a fan in front of the camera, finer near by. x is the distance, y -1..1 across; the shader opens it as wide as the view needs
  // two of them: a phone held upright sees only a narrow piece, and there half the columns already lie as close together as all of them do in a wide picture
  const fans=(()=>{const rad=[0];for(let r=.5;r<95000;r*=1+(r>18&&r<(lite?70:130)?lite?.022:.013:lite?.032:.022)+Math.min(.055,r/9000))rad.push(r);
    return[1,.5].map(part=>{const A=(lite?200:300)*part,P=new Float32Array(rad.length*(A+1)*3),I=[];rad.forEach((r,j)=>{for(let i=0;i<=A;i++){const k=(j*(A+1)+i)*3;P[k]=r;P[k+1]=i/A*2-1;if(j&&i<A){const o=(j-1)*(A+1)+i,q=j*(A+1)+i;I.push(o,o+1,q,o+1,q+1,q)}}});
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(I);return g})})();
  const water=new THREE.Mesh(fans[0],mat(SEA,{transparent:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));water.frustumCulled=false;water.renderOrder=2;water.name='sea';scene.add(water);
  // the sea apart, with fewer dots, see SEA_LAID. part: how many of the dots to each side; 1: as ever, straight into the picture
  const apart=(()=>{const own=water.material,here=new THREE.Scene(),twin=new THREE.Mesh(fans[0],mat(SEA,{side:THREE.DoubleSide,blending:THREE.NoBlending}));twin.material.defines.APART=1;twin.frustumCulled=false;here.add(twin);U.tSea=U.tSea||{value:null};U.uSeaPix=U.uSeaPix||{value:new THREE.Vector4()};
    const laid=mat(SEA_LAID,{transparent:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor}),size=new THREE.Vector2(),was=new THREE.Color();let rt=null;
    return{part:1,draw(cam){const k=this.part;R.getDrawingBufferSize(size);if(!water.visible||!(k<.97)||size.x*size.y<4e5){water.material=own;return}
      const w=Math.ceil(size.x*k),h=Math.ceil(size.y*k);if(!rt)rt=new THREE.WebGLRenderTarget(w,h,{depthBuffer:true,generateMipmaps:false,samples:4});/* four samples: far out a single one would look between two crests */else if(rt.width!==w||rt.height!==h)rt.setSize(w,h);water.material=laid;twin.geometry=water.geometry;U.tSea.value=rt.texture;U.uSeaPix.value.set(1/size.x,1/size.y,1/w,1/h);
      const u=U.uUnder.value,x=u.x,y=u.y,a=R.getClearAlpha();R.getClearColor(was);u.x=1/w;u.y=1/h;R.setRenderTarget(rt);R.setClearColor(0,0);R.clear();R.render(here,cam);R.setRenderTarget(null);R.setClearColor(was,a);u.x=x;u.y=y}}})();
  // ---------- what stands on the map, square by square
  on('plants',0);const land=mat(LAND),spray=mat(SPRAY,{transparent:true,depthWrite:false}),drop=new THREE.PlaneGeometry(2,2),trees=await createTrees({lite,R,U,scene,tex:await tex(leavesB,{srgb:true}),data:await bytes(floraB)}),rocks=createRocks({lite,U,scene}),wake=createWake({R,U}),movers=new Set();
  const G=R.getContext(),mod=(a,b)=>((a%b)+b)%b,cells=LEVELS.map(()=>new Map()),key=(i,j)=>i+'_'+j,PART=[CELL,32,32];let dirty=0,tris=0;
  const load=c=>{const x=mod(c.ci,EDGE)*CELL,y=mod(c.cj,EDGE)*CELL;for(const[t,d,ty]of[[tShape,c.shape,G.HALF_FLOAT],[tLook,c.look,G.UNSIGNED_BYTE],[tKind,c.kind,G.UNSIGNED_BYTE]]){R.state.activeTexture(G.TEXTURE0);R.state.bindTexture(G.TEXTURE_2D_ARRAY,R.properties.get(t).__webglTexture);G.pixelStorei(G.UNPACK_FLIP_Y_WEBGL,false);G.pixelStorei(G.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);G.pixelStorei(G.UNPACK_ALIGNMENT,4);G.texSubImage3D(G.TEXTURE_2D_ARRAY,0,x,y,c.l,CELL,CELL,1,G.RGBA,ty,d)}c.shape=c.look=c.kind=null;dirty++};
  const mips=()=>{for(const t of[tLook,tKind]){R.state.activeTexture(G.TEXTURE0);R.state.bindTexture(G.TEXTURE_2D_ARRAY,R.properties.get(t).__webglTexture);G.generateMipmap(G.TEXTURE_2D_ARRAY)}dirty=0};
  const free=function(){this.array=null};   // once it is on the graphics card, it need not be kept twice
  const stand=c=>{c.parts=[];const P=PART[c.l];if(c.top>-1)for(let b=0;b<CELL;b+=P)for(let a=0;a<CELL;a+=P){const q=ground(c,a,b,P,CX,CZ);if(!q)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(q.P,3));g.setIndex(new THREE.BufferAttribute(q.P.length/3>65535?q.I:new Uint16Array(q.I),1));g.computeBoundingSphere();g.boundingSphere.radius+=9;g.attributes.position.onUpload(free);g.index.onUpload(free);const m=new THREE.Mesh(g,land);m.renderOrder=1;scene.add(m);tris+=q.I.length/3;c.parts.push({m,n:q.I.length/3,i:c.ci*CELL/P+a/P,j:c.cj*CELL/P+b/P})}
    c.off=[];if(c.l===0){const p=c.top>0&&plants(c,CX,CZ),s=c.any&&stones(c,CX,CZ),d=c.any&&drops(c,CX,CZ);if(p)c.off.push(trees.add(p));if(s)c.off.push(rocks.add(s));
      if(d){const g=new THREE.InstancedBufferGeometry();g.index=drop.index;g.setAttribute('position',drop.attributes.position);g.setAttribute('iP',new THREE.InstancedBufferAttribute(d,4));g.instanceCount=d.length/4;const m=new THREE.Mesh(g,spray);m.frustumCulled=false;m.renderOrder=3;scene.add(m);c.spray=m;c.off.push(()=>{scene.remove(m);g.index=null;g.deleteAttribute('position');g.dispose()})}}
    c.wave=c.wet=c.mine=null;if(c.l===2)c.veg=c.edge=c.open=c.dark=null;c.done=true};
  const drop_=c=>{for(const p of c.parts||[]){scene.remove(p.m);p.m.geometry.dispose();tris-=p.n}for(const f of c.off||[])f()};
  /** how tall and how dense the trees stand at a place: [m, 0 to 1], or null where no single trees are known */
  const woods=(X,Z)=>trees.canopy(X-CX,Z-CZ);
  const solids=createSolids({plants:(X,Z,r)=>trees.plants(X-CX,Z-CZ,r).map(p=>(p.x+=CX,p.z+=CZ,p)),town:()=>built,ground:(X,Z)=>Z<-217500?Math.max(.8,at(X,Z).y):1.5});
  // Funadhoo and Farukolhu have their own plants, rocks and town. They come when one gets near, and go when one is far away
  let extra=null,busy=false,town=null,built=null,boats=[];
  const furnish=async()=>{if(busy||extra)return;busy=true;try{const [t,k,b,j]=await Promise.all([file('home/trees.png').then(bytes),file('home/rocks.png').then(bytes),file('home/town.png'),file('home/town.json').then(b=>b.text()).then(JSON.parse)]);if(!map.home)return;
    const w=HB.nx*5,h=HB.nz*5,sl=slopeOf(j),list=(data,f)=>{const n=data.byteLength/8,d=new DataView(data),X=new Float32Array(n*4),Q=new Float32Array(n*4);for(let i=0;i<n;i++){const o=i*8,x=d.getUint16(o,true)/65535*w,z=d.getUint16(o+2,true)/65535*h,k=d.getUint8(o+4),r=d.getUint8(o+5),[y,s]=f(x+HB.X0,z+HB.Z0,k,r);X[i*4]=x-w/2;X[i*4+1]=y;X[i*4+2]=z-h/2;X[i*4+3]=s;Q[i*4]=d.getUint8(o+6)/256*6.28319;Q[i*4+1]=d.getUint8(o+7)/255;Q[i*4+2]=k}return{X,Q}};
    // the loose boulders that lay strewn over the reef under water are gone: the reef itself stands there now (reefs.js). Those on the shore stay
    const dry=data=>{const n=data.byteLength/8,d=new DataView(data),o=new Uint8Array(data.byteLength),s=new Uint8Array(data);let m=0;for(let i=0;i<n;i++){const b=i*8,x=d.getUint16(b,true)/65535*w+HB.X0,z=d.getUint16(b+2,true)/65535*h+HB.Z0,k=d.getUint8(b+4);if(k>0&&k<4){const g=at(x,z);if(g.y<-.25&&g.sd<-7)continue}o.set(s.subarray(b,b+8),8*m++)}return o.slice(0,m*8).buffer};
    const o1=trees.add(list(t,(x,z,k,r)=>[Math.max(at(x,z).y,WET.has(k)?-.3:-.1)-.05,r/150])),o2=rocks.add(list(dry(k),(x,z,k,r)=>[((k===0||k>2?sl(x,z):null)??at(x,z).y)-r/80*(k===1?.10:.12),r/80]));
    if(!town)town=createTown({R,U,scene,world:{at:(X,Z)=>at(X,Z)},data:j,tex:await tex(b),origin:{X:CX,Z:CZ}});boats=j.boats;built=j;solids.fresh();extra=()=>{o1();o2()}}finally{busy=false}};
  // which squares are wanted, nearest first; one step of work a picture
  let todo=[],wx=NaN,wz=NaN;
  const want=()=>{todo=[];for(let l=2;l>=0;l--){const S=CELL*LEVELS[l],a=l===2?Math.round(O.X0/S):Math.round(view.X/S)-EDGE/2,b=l===2?Math.round(O.Z0/S):Math.round(view.Z/S)-EDGE/2;U.uOff.value[l].set(mod(CX,N*LEVELS[l]),mod(CZ,N*LEVELS[l]));
      for(const[k,c]of cells[l])if(c.ci<a||c.cj<b||c.ci>=a+EDGE||c.cj>=b+EDGE){drop_(c);cells[l].delete(k)}
      for(let j=b;j<b+EDGE;j++)for(let i=a;i<a+EDGE;i++){const c=cells[l].get(key(i,j));if(!c?.done)todo.push({l,i,j,d:l===2?-1:Math.hypot(Math.max(0,Math.abs((i+.5)*S-view.X)-S/2),Math.max(0,Math.abs((j+.5)*S-view.Z)-S/2))/(l?3:1)})}}
    todo.sort((p,q)=>p.d-q.d)};
  const work=()=>{for(let k=0;k<todo.length;k++){const t=todo[k];let c=cells[t.l].get(key(t.i,t.j));if(c){stand(c);todo.splice(k,1);cover();return true}if(!map.ready(t.l,t.i,t.j))continue;c=map.make(t.l,t.i,t.j);cells[t.l].set(key(t.i,t.j),c);load(c);return true}return false};
  // a ring counts as far as all of its squares are there
  const reach=()=>{for(let l=0;l<3;l++){const S=CELL*LEVELS[l],w=U.uWin.value[l];if(l===2){w.x=(Math.round(O.X0/S)+EDGE/2)*S-CX;w.y=(Math.round(O.Z0/S)+EDGE/2)*S-CZ;w.z=EDGE/2*S;continue}w.x=view.X-CX;w.y=view.Z-CZ;let h=(EDGE/2-.5)*S;for(const t of todo)if(t.l===l&&!cells[l].has(key(t.i,t.j)))h=Math.min(h,Math.max(Math.abs((t.i+.5)*S-view.X),Math.abs((t.j+.5)*S-view.Z))-S/2-LEVELS[l]);w.z=Math.max(h,.001)}};
  // the coarser ground hides where the finer stands
  const cover=()=>{for(const l of[1,2])for(const c of cells[l].values())for(const p of c.parts||[])p.m.visible=!cells[l-1].get(key(p.i,p.j))?.done};
  const follow=()=>{const S=CELL*LEVELS[0]/2,x=Math.floor(view.X/S),z=Math.floor(view.Z/S);if(x!==wx||z!==wz){wx=x;wz=z;want();cover();map.tidy()}
    if(map.near(view.X,view.Z,view.X,view.Z,2600)){if(map.home&&!extra)furnish()}else if(extra&&!map.near(view.X,view.Z,view.X,view.Z,6000)){extra();extra=null}if(!extra&&!busy&&map.home&&!map.near(view.X,view.Z,view.X,view.Z,14000))map.leave();
    if(todo.length)work();if(dirty&&(dirty>7||!todo.length)){mips();if(!todo.length)map.tidy(6)}reach()};
  const sky=createClouds({R,U,scene,cam,tex:await tex(puffsB),lite}),mirror=createMirror({R,U,clouds:c=>sky.only(c)});let fresh=true;
  // ---------- the light of the hour
  const LIGHT=[ // height of the sun in degrees, sun, zenith, horizon, light from the sky, exposure
    [-2,[.55,.17,.05],[.10,.09,.30],[.98,.36,.27],[.16,.17,.25],2.3],[6,[1.65,.70,.24],[.13,.19,.48],[1.08,.56,.34],[.27,.31,.42],1.65],[18,[2.6,1.95,1.32],[.085,.25,.66],[.68,.77,.86],[.36,.47,.66],1.22],[45,[3.3,3.0,2.55],[.014,.074,.34],[.36,.60,.88],[.40,.56,.82],.95],[80,[3.5,3.3,2.95],[.012,.068,.33],[.34,.58,.88],[.42,.60,.88],.91]];
  const MOONLIT=[[.20,.27,.42],[.004,.010,.032],[.022,.040,.080],[.045,.068,.122],2.6];   // the moon, zenith, horizon, light from the sky, exposure
  let hourNow=10.5,dec=-.36,noon=12.15;const setSun=hour=>{hourNow=hour;const t=(hour-noon)/12*Math.PI,lat=6.16*Math.PI/180,sy=Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(t),e=Math.cos(dec)*-Math.sin(t),north=Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(t);
    const el=Math.asin(clamp(sy,-1,1))*57.3;U.uSun.value.set(e,Math.max(sy,.012),-north).normalize();{const u=U.uSun.value,q=Math.hypot(u.x,u.z);if(q<.05){u.x=q>1e-4?u.x*.05/q:.05;u.z=q>1e-4?u.z*.05/q:0}}let i=0;   // never straight overhead: a shadow needs a direction
    // once the sun is well under, the one light is the full moon: it stands opposite the sun, so it rises as the sun sets. Kept lower than it would be, so that it is seen
    const moon=el<-4,night=clamp((-2-el)/8,0,1),shine=clamp(moon?(-4-el)/4:(el+1.5)/4.5,0,1);U.uNight.value=night;{const h=Math.hypot(e,north)||1;U.uWest.value.set(e/h,-north/h,clamp((7-el)/6,0,1)*clamp((el+10)/6,0,1))}U.uDusk.value=clamp((20-el)/12,0,1)*clamp((el+9)/6,0,1);
    if(moon){const my=-Math.sin(lat)*Math.sin(dec)-Math.cos(lat)*Math.cos(dec)*Math.cos(t);U.uSun.value.set(-e,Math.max(my*.6,.12),(Math.cos(lat)*Math.sin(dec)-Math.sin(lat)*Math.cos(dec)*Math.cos(t))*.9).normalize()}while(i<LIGHT.length-2&&el>LIGHT[i+1][0])i++;const a=LIGHT[i],b=LIGHT[i+1],f=clamp((el-a[0])/(b[0]-a[0]),0,1);
    [U.uSunC,U.uZen,U.uHor,U.uAmb].forEach((u,k)=>u.value.set(...a[k+1].map((x,c)=>mix(x,b[k+1][c],f))));U.uExpo.value=mix(a[5],b[5],f);
    if(night>0)[U.uZen,U.uHor,U.uAmb].forEach((u,k)=>{const c=u.value,m=MOONLIT[k+1];c.set(mix(c.x,m[0],night),mix(c.y,m[1],night),mix(c.z,m[2],night))});
    U.uExpo.value=mix(U.uExpo.value,MOONLIT[4],night);if(moon)U.uSunC.value.set(...MOONLIT[0]);U.uSunC.value.multiplyScalar(shine);fresh=true;
    // under heavy clouds: less sun, a greyer sky
    const w=U.uCloud.value.w;if(w>0){const g=c=>{const l=c.x*.25+c.y*.6+c.z*.15;return[l*.92,l,l*1.08]};for(const[u,k,d]of[[U.uZen,.75,.95],[U.uHor,.8,.80],[U.uAmb,.6,.9]]){const c=u.value,q=g(c);c.set(mix(c.x,q[0],k*w)*mix(1,d,w),mix(c.y,q[1],k*w)*mix(1,d,w),mix(c.z,q[2],k*w)*mix(1,d,w))}U.uSunC.value.multiplyScalar(1-.5*w)}};
  /** the sun of the month: {dec, noon}, as sunOf() in wind.js gives it */
  const setSeason=q=>{if(q.dec===dec&&q.noon===noon)return;({dec,noon}=q);setSun(hourNow)};
  // 0 a few fair-weather puffs, 1 tall dark squall clouds
  const setClouds=c=>{U.uCloud.value.z=c;U.uCloud.value.w=clamp((c-.6)/.4,0,1);sky.shadows();setSun(hourNow);fresh=true};
  const setWind=({from,ms})=>{if(from!==undefined)U.uWdir.value.set(-Math.sin(from),Math.cos(from));if(ms!==undefined)U.uWind.value=ms};
  // from: radians, 0 north, clockwise. m: height of the open-sea swell
  let reef='steep';
  const setReef=name=>{const p=PROFILES[reef=PROFILES[name]?name:'steep'];p.depth.forEach(([e,d],i)=>{U.uReefE.value[i]=e;U.uReefD.value[i]=d});U.uReefS.value.set(p.skew,p.hollow)};setReef(reef);
  // the lip of the hollow wave: a strip along the reef, four crests of it
  {const A=240,B=14,P=[],I=[];for(let k=0;k<4;k++){const o=P.length/3;for(let j=0;j<=B;j++)for(let i=0;i<=A;i++){P.push(i/A*2-1,j/B,k);if(i<A&&j<B){const a=o+j*(A+1)+i,b=a+A+1;I.push(a,a+1,b,a+1,b+1,b)}}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);const m=new THREE.Mesh(g,mat(LIP,{transparent:true,side:THREE.DoubleSide}));m.frustumCulled=false;m.renderOrder=2.5;scene.add(m)}
  // the atoll lies between two oceans' worth of swell: which one counts is told by where one looks from. It changes over in the middle of the basin, where neither reaches
  const MIDST=-38000;let seas=null,side=0;const facingSea=()=>{const k=view.X<MIDST-(side<0?-400:400)?-1:1;if(k===side)return;side=k;if(seas)setSwell(k<0&&seas.west||seas)},setSea=s=>{seas=s;side=0;facingSea();stale=true};
  // what of it reaches each reef: worked out anew when the sea or the wind has changed, but not at every turn of a dial (reach.js). In the picture tReach, and here for arrives()
  const atollMap=openWater(map.over,O);let stale=true,reached=-9,told=[0,0];const tReach=new THREE.DataTexture(new Uint8Array(atollMap.nx*atollMap.nz*4),atollMap.nx,atollMap.nz);tReach.minFilter=tReach.magFilter=THREE.LinearFilter;tReach.needsUpdate=true;U.tReach.value=tReach;
  U.uReach.value.set(atollMap.X0-CX,atollMap.Z0-CZ,1/(atollMap.nx*atollMap.cell),1/(atollMap.nz*atollMap.cell));
  const reachAll=()=>{const w=U.uWdir.value,ms=U.uWind.value,from=Math.atan2(-w.x,w.y),now=performance.now();if(!stale&&Math.abs(ms-told[1])<.8&&Math.cos(from-told[0])>.996||now-reached<350)return;
    const own={m:U.uSwellH.value,from:Math.atan2(-U.uSwellD.value.x,U.uSwellD.value.y)},east=seas||own;tReach.image.data.set(seaOver(atollMap,{east,west:east.west||east,wind:{from,ms},mid:MIDST}));tReach.needsUpdate=true;stale=false;told=[from,ms];reached=performance.now()};
  const near_={},arrives=(X,Z,nx,nz)=>{const w=U.uWdir.value;return takes(reachAt(atollMap,tReach.image.data,X+nx*REACH.out,Z+nz*REACH.out,near_),nx,nz,w.x,w.y)};
  const setSwell=({from,m,T})=>{if(T!==undefined)U.uPeriod.value=T;if(from!==undefined)U.uSwellD.value.set(-Math.sin(from),Math.cos(from));if(m!==undefined)U.uSwellH.value=m};
  const view={X:CX,Y:60,Z:CZ,yaw:0,pitch:-.3,fov:55};
  const look=o=>Object.assign(view,o);
  // of any place, from the finest ring that has it: height, distance to the shore (over 0: land), depth, plants (0 to 1), e metres in from the reef's outer edge, dark 0 (bare sand) to 1 (a dark patch in the satellite's picture: reef, coral heads), open 0 (inside the ring of the atoll) to 1 (ocean)
  // the reef's rim as floorAt() in shaders.js paints it on the other islands: 1 where there is certainly coral on the floor, 0 on the sand between
  const reefR=await numbers(coralB).then(d=>Uint8Array.from({length:d.length/4},(_,i)=>d[i*4])),reefN=Math.sqrt(reefR.length),reefAt=(x,z,a,m,o)=>{const s=Math.sin(a),c=Math.cos(a),u=(c*x-s*z)/m+o,v=(s*x+c*z)/m+o;return reefR[Math.floor((v-Math.floor(v))*reefN)*reefN+Math.floor((u-Math.floor(u))*reefN)]/255};
  function rim(X,Z,e){if(e<-150||e>48)return 0;const share=sst(-150,-60,e)*.88*sst(48,4,e)*.62,x=X-CX,z=Z-CZ;return share>.05&&mix(reefAt(x,z,.35,176,0),reefAt(x,z,1.3,61,.4),.22)>1-share+.02?1:0}
  function at(X,Z){const h=map.home;if(h&&X>HB.X0+5&&Z>HB.Z0+5&&X<HB.X0+HB.nx*5-10&&Z<HB.Z0+HB.nz*5-10){const fx=(X-HB.X0)/5-.5,fz=(Z-HB.Z0)/5-.5,i=fx|0,j=fz|0,a=fx-i,b=fz-j,o=j*HB.nx+i,q=f=>mix(mix(f(o),f(o+1),a),mix(f(o+HB.nx),f(o+HB.nx+1),a),b);let y=q(k=>(h.s[k*3]*256+h.s[k*3+1])/65535*70-60);if(y>-58){if(y<0)y*=mix(1,U.uBasin.value/HB.basin,h.m[o*3]/255);return{y,sd:q(k=>h.s[k*3+2]-128),depth:Math.max(0,U.uTide.value-y),veg:h.k[o*3]/60,e:(q(k=>h.k[k*3+2])-100)*2,dark:q(k=>h.m[k*3+2])/255,open:sst(-500,900,X+26700+(Z+218910)*.13)}}}
    for(let l=0;l<3;l++){const m=LEVELS[l],fx=X/m-.5,fz=Z/m-.5,i=Math.floor(fx),j=Math.floor(fz),c=cells[l].get(key(Math.floor(i/CELL),Math.floor(j/CELL)));if(!c)continue;const a=fx-i,b=fz-j,o=(j-c.cj*CELL)*(CELL+1)+i-c.ci*CELL,q=A=>mix(mix(A[o],A[o+1],a),mix(A[o+CELL+1],A[o+CELL+2],a),b),y=q(c.H);return{y,sd:q(c.SD),depth:Math.max(0,U.uTide.value-y),veg:c.veg?c.veg[o]/255:0,e:c.edge?(q(c.edge)-100)*2:y>-12?300:-300,dark:c.dark?Math.max(q(c.dark)/255,rim(X,Z,(q(c.edge)-100)*2)):0,open:c.open?q(c.open)/255:0}}return{y:-60,sd:-128,depth:60,veg:0,dark:0,e:-300,open:1}}
  // how high the water stands at a place just now, with the swell and the wind's waves as SEA in shaders.js draws them (not the breakers on the reef, nor the few centimetres of a lagoon)
  const sea=()=>{const d=U.uSwellD.value;return{m:U.uSwellH.value,from:Math.atan2(-d.x,d.y),T:U.uPeriod.value,tide:U.uTide.value,clean:(U.uWdir.value.x*SITE.out[0]+U.uWdir.value.y*SITE.out[1])*Math.min(1,U.uWind.value/8)}};
  /** the surf reef's wave at a place just now (reef.js), for a surfer to ride */
  const surf=(X,Z)=>sample(PROFILES[reef],X,Z,U.uTime.value,sea());
  // the rolling waves on every other reef (breaker.js), and what of them runs on over the flat, as SEA draws them
  const noise=createSampler(await numbers(cloudsB),512),out=(X,Z)=>{const d=34,e=(x,z)=>at(x,z).e,x=e(X-d,Z)-e(X+d,Z),z=e(X,Z-d)-e(X,Z+d),l=Math.max(Math.hypot(x,z)/510,.02);return[x/510/l,z/510/l]};
  // land between a place and the open sea, as wayOut() in shaders.js looks for it
  const wayOut=(X,Z,nx,nz,e)=>{let o=1;if(e<30)return o;const L=Math.min(e+20,320);for(let i=0;i<10&&o>.02;i++){const d=L*(i+.5)/10;o*=1-sst(-4,5,at(X+nx*d,Z+nz*d).sd)}return o};
  const roll=u=>u<.5?Math.exp(-u*6.5):sst(.945,1,u),wash=(X,Z,g,w)=>{const c=sea(),none={y:0,dx:0,dz:0};if(g.e<=-240||g.e>=320)return none;const[nx,nz]=out(X,Z),d=U.uSwellD.value,H0=arrives(X,Z,nx,nz);
    const b=breaker(noise,X-CX,Z-CZ,{e:g.e,t:U.uTime.value,tide:c.tide,swell:H0,T:c.T}),lee=wayOut(X,Z,nx,nz,g.e),k=(1-w)*lee;let y=b.y*k;
    if(g.e>50&&g.e<300&&g.sd<-4){const clean=(U.uWdir.value.x*nx+U.uWdir.value.y*nz)*Math.min(1,U.uWind.value/8),F=onFlat(g.e,{H0,tide:c.tide,clean});if(w<.5)y+=F*lee*1.3*(roll(b.u)-.2)*sst(-4,-30,g.sd)}
    return{y,dx:-nx*b.push*k,dz:-nz*b.push*k}};
  // the water is carried sideways as well as up: look for the drop of water that is now over (X,Z)
  const height=(X,Z,g=at(X,Z))=>{const k=shore?.lift(X-CX,Z-CZ,g);if(!k)return calmHeight(X,Z,g);return(calmHeight(X,Z,g)+k.add)*(1-k.W)+(U.uTide.value+k.y)*k.W};
  const calmHeight=(X,Z,g)=>{let x=X,z=Z,h=g,v;for(let i=0;i<3;i++){const q=onSite(x,z);v=wash(x,z,h,q.w);if(q.w){const r=surf(x,z),f=r.u<.5?Math.exp(-r.u*6.5):sst(1-.57/U.uPeriod.value,1,r.u),m=r.H*(mix(.5+.5*Math.cos(6.28318*r.u),f,r.steep))**3*r.steep*(.5+.9*PROFILES[reef].hollow)*q.w*sst(130,60,q.e);v.dx+=SITE.out[0]*-m;v.dz+=SITE.out[1]*-m}
      if(i===2||Math.hypot(v.dx,v.dz)<.05)break;x+=(X-v.dx-x)*.7;z+=(Z-v.dz-z)*.7;h=at(x,z)}
    const q=onSite(x,z);if(!q.w)return ocean(X,Z,g)+v.y;const r=surf(x,z),k=q.w*sst(-150,-60,q.e);return ocean(X,Z,g)*(1-k)+U.uTide.value*k+r.y+v.y};
  const ocean=(X,Z,g)=>{const o=(1-sst(-90,45,g.e))*mix(.45,1,g.open);if(o<.01)return U.uTide.value;const t=U.uTime.value,A=.021*U.uWind.value+.01,G=.64*reachAt(atollMap,tReach.image.data,X,Z,near_).m/1.6*(1-sst(-190,-60,g.e)),px=X-CX,pz=Z-CZ;let mx=0,mz=0,y=0;
    for(let n=0;n<2;n++){const x=px-mx*o,z=pz-mz*o;mx=mz=y=0;for(const[wind,a,L,h]of WAVES){const d=(wind?U.uWdir:U.uSwellD).value,c=Math.cos(a),s=Math.sin(a),dx=c*d.x-s*d.y,dz=s*d.x+c*d.y,Lk=wind?L:L*U.uPeriod.value**2/144,k=6.2831853/Lk,p=(dx*x+dz*z)*k-Math.sqrt(9.81*k)*t+Lk,q=h*(wind?A:G);y+=Math.sin(p)*q;mx+=dx*Math.cos(p)*q*.85;mz+=dz*Math.cos(p)*q*.85}}return U.uTide.value+y*o};
  // the lagoon's short waves as SEA draws them near by
  const short=createChop(await numbers(wavesB),512),chop=(X,Z)=>{const g=at(X,Z),k=sst(.10,.90,g.depth);return k&&k*(shore?shore.open(X-CX,Z-CZ)[2]:1)*short(X-CX,Z-CZ,U.uTime.value,U.uWind.value,U.uWdir.value.toArray())};
  // all that is wanted here, before the first picture
  const arrive=async say=>{follow();const all=todo.length;for(let n=0;;n++){let t=performance.now();while(todo.length&&performance.now()-t<40)if(!work())break;say?.(1-todo.length/all);if(!todo.length&&!(map.home&&!extra&&map.near(view.X,view.Z,view.X,view.Z,2600)))break;if(n>1500)break;follow();await new Promise(f=>setTimeout(f,8))}mips();reach()};
  // the whole atoll as a small picture, for the map one flies by
  const chart=()=>map.chart(),sheet=(i,j)=>map.sheet(i,j);
  // ---------- size of the picture follows how fast the device is
  // how sharp and how often: pace.js. cap: dots for each point of the screen, at most
  let cap=2,coarse=1;const clock=createPace({set:()=>size()}),size=()=>{const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,d=Math.min(devicePixelRatio||1,cap,Math.sqrt(maxPixels*share/(w*h)))*clock.scale*coarse;R.setPixelRatio(d);R.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix()};size();
  let slow=0;const pace=dt=>{const ms=clock.step(dt);if(ms>42&&waves&&!SHORE.light){if(++slow>2)SHORE.light=true}else if(ms)slow=0};
  const advance=dt=>wake.step(dt,[...movers].map(m=>({...m,x:m.X-CX,z:m.Z-CZ})),cam.position);
  const inv=new THREE.Matrix4(),rot=new THREE.Matrix4();
  const render=dt=>{follow();facingSea();reachAll();U.uTime.value=(U.uTime.value+dt)%7200;U.uDrift.value.addScaledVector(U.uWdir.value,U.uWind.value*dt);cam.position.set(view.X-CX,view.Y,view.Z-CZ);cam.rotation.set(view.pitch,-view.yaw,view.roll||0);const near=view.near||clamp(view.Y*.12,.12,20);if(cam.fov!==view.fov||cam.near!==near){cam.fov=view.fov;cam.near=near;cam.updateProjectionMatrix()}
    U.uCam.value.copy(cam.position);inv.copy(cam.projectionMatrixInverse);rot.makeRotationFromEuler(cam.rotation);U.uInv.value.multiplyMatrices(rot,inv);
    // how wide the sea has to open: all round when one looks down
    const half=view.fov/114.6,wide=Math.atan(Math.tan(half)*cam.aspect),low=-view.pitch+half;U.uYaw.value=view.yaw;U.uFan.value.x=low>1.30||view.pitch>1?Math.PI:Math.min(Math.PI,wide/Math.max(.25,Math.cos(Math.min(1.35,Math.max(0,low))))+.14);water.geometry=fans[+(U.uFan.value.x<.70)];
    {const low=view.Y<700;for(const c of cells[0].values())if(c.spray)c.spray.visible=low}trees.update(cam.position);rocks.update(cam.position);town?.update(cam.position);if(dt>0)advance(dt);{const o=U.uCloud.value,a=U.uWdir.value,q=U.uWind.value*1.25*dt;o.x=(o.x+a.x*q)%16000;o.y=(o.y+a.y*q)%16000}cam.updateMatrixWorld();sky.render();if(fresh){fresh=false;mirror.all(heaven,cam.position)}else mirror.step(heaven,cam.position);shore?.frame(dt,cam);for(const f of first)f(R,cam);apart.part=globalThis.PART??(lite?.7:1);apart.draw(cam);R.clear();R.render(scene,cam)};
  const shore=waves?createShore({R,U,at,C:{X:CX,Z:CZ},lite,scene,cover:woods}):null;   // the waves in lagoon and on the beach; null for the classic water
  const first=[];   // what has to be painted before the picture itself: (renderer, camera)
  const setGust=q=>U.uGust.value.fromArray(q);   // for the dark patches: stage.js, gusts
  setClouds(.3);setWind({from:Math.PI/3,ms:7});
  return{shore,before:first,look,at,height,chop,setGust,middle:{X:CX,Z:CZ},setReef,surf,get reef(){return reef},
    /** how many dots the picture may have, against the usual 1 */
    sharpness({share:k,cap:c,floor},fewer=1){share=k*fewer;cap=c*Math.sqrt(fewer);slow=0;SHORE.light=false;clock.start({floor});size()},/** measures this device, see gauge.js. Nothing else may draw meanwhile */gauge:say=>{clock.start();return gauge({R,scene,first,shore:waves?SHORE:null,render:()=>render(0),sized:k=>{coarse=k;size()},say})},/** riding again after a pause */resume(){clock.start({keep:true})},get half(){return clock.half},speed:()=>({rate:clock.rate,scale:clock.scale,half:clock.half,dots:[canvas.width,canvas.height]}),get boats(){return boats},cam,advance,scene,movers,trees,rocks,cover:woods,solids,origin:{X:CX,Z:CZ},setWind,setSun,setSeason,get hour(){return hourNow},setBasin:m=>{U.uBasin.value=m},setSwell:setSea,setTide:m=>{U.uTide.value=m},get tide(){return U.uTide.value},setClouds,render,size,pace,view,U,renderer:R,arrive,chart,sheet,bounds:{X0:O.X0,Z0:O.Z0,X1:O.X0+O.nx*O.mpp,Z1:O.Z0+O.nz*O.mpp},lite,stats:()=>({lite,tris,scale:clock.scale,calls:R.info.render.calls,trees:trees.count,rocks:rocks.count,todo:todo.length,win:U.uWin.value.map(w=>Math.round(w.z)),...map.stats(),geo:R.info.memory.geometries})}}
