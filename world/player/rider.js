// createRider(): the player's body. World-class shape comes from Blender (world/data/rider.glb, see docs/blender-rider.md); this file loads it, gives it the day's light and moves its bones.
//
// Who moves him: the stance is worked out in world/kitesurfers.js (pose) and world/jetski.js (sit) from what the physics say: speed, edge, pull, turn. They write 17 bones as 3x4 matrices into uB.
// Hands and feet are set by two-bone inverse kinematics there: the hand is put on the bar and the foot into the strap first, elbow and knee follow. So neither ever leaves its place.
// Here six more bones are laid between them (spine, elbows, knees) so that joints keep their thickness.
import * as THREE from '../lib/three.module.min.js';
import {GLTFLoader} from '../lib/GLTFLoader.js';
import {daylight,castShadow} from './light.js';import {openHand,thumbUp} from './openhand.js';

// ---- to be tuned
export const RIDER={
  file:'rider.glb',      // in world/data; a file of your own with the same bone names works as well
  roughness:.78,         // times the roughness baked in Blender: T-shirt .82, shorts .72, skin .56, spreader bar .28
  folds:1.15,            // how strongly the folds of the cloth show (0 none)
  hollows:.9,            // how dark it is under the arms and in folds
  sky:1.0,               // light from the sky on him
  flutter:.85,          // how much shirt and shorts move in the wind (0 stiff). Where the cloth is loose is told by the attribute _CLOTH from Blender
  tint:'#ffffff',        // times all his colours; the colours themselves stand at the top of tools/blender/build_rider.py
};
/** the 17 bones the stance is made of, in the order of uB */
export const BONES=['Hips','Spine_02','Chest','Neck','Head','UpperArm_L','LowerArm_L','Hand_L','UpperArm_R','LowerArm_R','Hand_R','UpperLeg_L','LowerLeg_L','Foot_L','UpperLeg_R','LowerLeg_R','Foot_R'];
/** bones that go half the way between two others */
export const BETWEEN={Spine_01:['Hips','Spine_02'],Spine_03:['Spine_02','Chest'],Elbow_L:['UpperArm_L','LowerArm_L'],Elbow_R:['UpperArm_R','LowerArm_R'],Knee_L:['UpperLeg_L','LowerLeg_L'],Knee_R:['UpperLeg_R','LowerLeg_R']};

/** where his joints are while he stands still, in metres: read from the bones, so that another body brings its own. at(name) gives {p: place, y: the way the bone points} */
export function jointsOf(at){const o={},len=(a,b)=>a.map((v,i)=>v+b[i]);
  for(const[k,n]of Object.entries({pelvis:'Hips',spine:'Spine_02',chest:'Chest',neck:'Neck',head:'Head',hook:'Hook'}))o[k]=at(n).p;
  for(const s of'LR'){for(const[k,n]of Object.entries({ua:'UpperArm',fa:'LowerArm',ha:'Hand',th:'UpperLeg',sh:'LowerLeg',fo:'Foot',grip:'Grip'}))o[k+s]=at(`${n}_${s}`).p;
    o['ax'+s]=at('Grip_'+s).y;o['kn'+s]=len(o['ha'+s],at('Hand_'+s).y.map(v=>v*.1));o['toe'+s]=len(o['fo'+s],[0,-.05,.17])}   // ax: along the bar through the closed hand; kn: the knuckles
  return o}

/**
 * Cloth in the wind: the side the wind hits is pressed on to him, the other side fills, and waves run along it to the hem.
 * The vertex shader moves the cloth. The folds one sees are the slope of the same waves, worked out for every dot, so that they are fine even where the mesh is coarse.
 */
const CLOTH={head:'attribute float _cloth;uniform vec4 uBlow;uniform float uFlap;varying vec4 vFold;',
  normal:`vec3 clothMove=vec3(0.);vFold=vec4(dot(vec3(9.,-38.,17.),position)+uFlap,dot(vec3(-31.,-22.,26.),position)+uFlap*1.37,dot(vec3(55.,-15.,-40.),position)+uFlap*2.11,0.);if(_cloth>.01&&uBlow.w>.001){
  vec3 n0=normalize(objectNormal);float lee=dot(n0,uBlow.xyz),amp=_cloth*uBlow.w*(.60+.40*smoothstep(-.35,.85,lee));vFold.w=amp;
  float high=amp*(.0110*sin(vFold.x)+.0075*sin(vFold.y)+.0040*sin(vFold.z)+.013)+_cloth*uBlow.w*(.020*smoothstep(.0,1.,lee)-.004*smoothstep(.2,1.,-lee));
  clothMove=n0*high+uBlow.xyz*_cloth*_cloth*uBlow.w*(.014+.009*sin(vFold.x*.5+vFold.y*.5));}`,
  fhead:'varying vec4 vFold;',
  fnormal:`if(vFold.w>.004){vec3 g=vec3(.0130*cos(vFold.x+.6*sin(vFold.y*.5)),.0095*cos(vFold.y),.0050*cos(vFold.z))*vFold.w,X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),A=cross(Y,normal),B=cross(normal,X);
  float d=dot(X,A);vec3 s=sign(d)*(dot(g,dFdx(vFold.xyz))*A+dot(g,dFdy(vFold.xyz))*B);normal=normalize(abs(d)*normal-s);}`};

export async function createRider(ctx,{uB}){
  const data=await ctx.bin(RIDER.file),loader=new GLTFLoader(),text=new TextDecoder().decode(new Uint8Array(data,20,new DataView(data).getUint32(12,true)));
  // its pictures are unpacked here, straight from the file: three.js would ask for them by blob: addresses, which some pages do not allow
  loader.register(g=>({name:'EXT_texture_webp',async loadTexture(i){const j=g.json,t=j.textures[i],im=j.images[t.extensions?.EXT_texture_webp?.source??t.source],b=await createImageBitmap(new Blob([await g.getDependency('bufferView',im.bufferView)],{type:im.mimeType}),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),x=new THREE.Texture(b);x.flipY=false;x.wrapS=x.wrapT=THREE.RepeatWrapping;x.minFilter=THREE.LinearMipmapLinearFilter;x.needsUpdate=true;return x}}));
  if(text.includes('KHR_draco_mesh_compression')){const{DRACOLoader}=await import('../lib/DRACOLoader.js');loader.setDRACOLoader(new DRACOLoader().setDecoderPath(new URL('../lib/draco/',import.meta.url).href))}   // the unpacker is fetched only for a packed file
  const gltf=await loader.parseAsync(data,''),find=n=>gltf.scene.getObjectByName(n),body=find('Rider'),harness=find('Harness');if(!body?.isSkinnedMesh)throw Error(RIDER.file+': no skinned mesh "Rider"');
  const bones=body.skeleton.bones,rest=body.skeleton.boneInverses.map(m=>m.clone().invert()),index=n=>{const i=bones.findIndex(b=>b.name===n);if(i<0)throw Error(`${RIDER.file}: the bone ${n} is missing`);return i};
  const joints=jointsOf(n=>{const e=rest[index(n)].elements,l=Math.hypot(e[4],e[5],e[6]);return{p:[e[12],e[13],e[14]],y:[e[4]/l,e[5]/l,e[6]/l]}});

  // the eyes of this body are tied to its chest: they stayed behind when the head turned, and hung before him when the view was through them. What lies above the head joint is head
  {const g=body.geometry,P=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,head=index('Head'),neck=index('Neck');
    for(let i=0;i<P.count;i++){if(P.getY(i)<joints.head[1]+.04)continue;let h=0;for(let k=0;k<4;k++){const b=J.getComponent(i,k);if(b===head||b===neck)h+=W.getComponent(i,k)}
      if(h<.5){J.setXYZW(i,head,0,0,0);W.setXYZW(i,1,0,0,0)}}J.needsUpdate=W.needsUpdate=true}
  // an athlete's build: waist, chest and hips drawn in towards the spine; arms, head and legs keep their size
  for(const o of[body,harness])if(o){const g=o.geometry,P=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,part=new Map([['Hips',.9],['Spine_01',1],['Spine_02',1],['Spine_03',.7],['Chest',.35],['UpperLeg_L',.3],['UpperLeg_R',.3]].map(([n,k])=>[bones.findIndex(b=>b.name===n),k]));
    for(let i=0;i<P.count;i++){let w=0;for(let k=0;k<4;k++)w+=(part.get(J.getComponent(i,k))||0)*W.getComponent(i,k);const leg=P.getY(i)<joints.pelvis[1]-.1,cx=leg?Math.sign(P.getX(i))*Math.abs(joints.thL[0]):joints.pelvis[0],cz=joints.spine[2];
      P.setX(i,cx+(P.getX(i)-cx)*(1-.12*w));P.setZ(i,cz+(P.getZ(i)-cz)*(1-.10*w))}P.needsUpdate=true}
  // the hands: closed round the bar as modelled, or open and flat, each by itself
  {const g=body.geometry,p=g.attributes.position,q=g.attributes.normal,J=g.attributes.skinIndex,W=g.attributes.skinWeight,n=p.count,flat=a=>{const o=new Float32Array(n*3);for(let i=0;i<n;i++)for(let c=0;c<3;c++)o[i*3+c]=a.getComponent(i,c);return o},P=flat(p),N=flat(q),M=new Float32Array(n*4),F=new Float32Array(n*3);
    for(const[S,s]of[['L',1],['R',-1]]){const h=index('Hand_'+S),r=openHand({P,N,I:g.index.array,is:i=>{let w=0;for(let k=0;k<4;k++)if(J.getComponent(i,k)===h)w+=W.getComponent(i,k);return w>.5},grip:joints['grip'+S],wrist:joints['ha'+S],axis:joints['ax'+S],s});for(let i=0;i<n;i++){if(!(r.move[i*3]||r.move[i*3+1]||r.move[i*3+2]))continue;for(let c=0;c<3;c++){M[i*4+c]=r.move[i*3+c];F[i*3+c]=r.face[i*3+c]}M[i*4+3]=s}}
    g.setAttribute('aOpen',new THREE.BufferAttribute(M,4));g.setAttribute('aOpenN',new THREE.BufferAttribute(F,3))}
  // ---- the look
  // and the right one with its thumb up (landlaunch.js)
  const up=(()=>{const g=body.geometry,p=g.attributes.position,J=g.attributes.skinIndex,W=g.attributes.skinWeight,n=p.count,P=new Float32Array(n*3),h=index('Hand_R');for(let i=0;i<n;i++)for(let c=0;c<3;c++)P[i*3+c]=p.getComponent(i,c);const r=thumbUp({P,I:g.index.array,is:i=>{let w=0;for(let k=0;k<4;k++)if(J.getComponent(i,k)===h)w+=W.getComponent(i,k);return w>.5},grip:joints.gripR,wrist:joints.haR,axis:joints.axR});g.setAttribute('aThumb',new THREE.BufferAttribute(r.w,1));return r})();
  const own={uThumb:{value:0},uThumbAt:{value:new THREE.Vector3(...up.joint)},uThumbAx:{value:new THREE.Vector3(...up.axis)},uInside:{value:0},uOpen:{value:new THREE.Vector2()},uBlow:{value:new THREE.Vector4(0,0,1,0)},uFlap:{value:0}},m=daylight(ctx,body.material,{uniforms:own,vhead:'attribute float aThumb;uniform float uThumb;uniform vec3 uThumbAt,uThumbAx;vec3 thumbed(vec3 v){float a=uThumb*aThumb,c=cos(a),s=sin(a);return v*c+cross(uThumbAx,v)*s+uThumbAx*dot(uThumbAx,v)*(1.-c);}uniform float uInside;varying float vHide;attribute vec4 aOpen;attribute vec3 aOpenN;uniform vec2 uOpen;'+CLOTH.head,vnormal:'if(uThumb*aThumb>.001){vec3 n_=inverse(mat3(skinMatrix))*objectNormal;objectNormal=mat3(skinMatrix)*thumbed(n_);}float opened=aOpen.w>.5?uOpen.x:aOpen.w<-.5?uOpen.y:0.;objectNormal=normalize(objectNormal+mat3(skinMatrix)*aOpenN*opened);'+CLOTH.normal,vmove:'if(uThumb*aThumb>.001)transformed+=mat3(skinMatrix)*(thumbed(position-uThumbAt)-position+uThumbAt);transformed+=clothMove+mat3(skinMatrix)*aOpen.xyz*opened;',
    // seen through his own eyes, his head is not in the way
    vmain:`vHide=0.;if(uInside>.5)for(int i=0;i<4;i++){float k=skinIndex[i];if(abs(k-${index('Head')}.)<.5||abs(k-${index('Neck')}.)<.5)vHide+=skinWeight[i];}`,fhead:'varying float vHide;'+CLOTH.fhead,fnormal:CLOTH.fnormal,fcolor:'if(vHide>.55)discard;if(!gl_FrontFacing)diffuseColor.rgb*=.35;',fglow:'{float rim=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);totalEmissiveRadiance+=mix(uHor,uZen,.45)*rim*.08;}'});
  m.roughness*=RIDER.roughness;m.normalScale.setScalar(RIDER.folds);m.aoMapIntensity=RIDER.hollows;m.color.set(RIDER.tint);m.userData.sky=RIDER.sky;m.side=THREE.DoubleSide;for(const t of[m.map,m.normalMap,m.roughnessMap])if(t)t.anisotropy=8;if(harness)harness.material=m;

  // ---- the bones: whatever draws first asks for them, once a picture
  const S=body.skeleton,slot=BONES.map(index),mid=Object.entries(BETWEEN).map(([n,[a,b]])=>[index(n),index(a),index(b)]),A=new THREE.Matrix4(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),p1=new THREE.Vector3(),p2=new THREE.Vector3(),s=new THREE.Vector3(),J=new THREE.Vector3(),out=bones.map(()=>new THREE.Matrix4());
  S.update=()=>{slot.forEach((to,i)=>{const[a,b,c]=[uB[i*3],uB[i*3+1],uB[i*3+2]];out[to].set(a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w,c.x,c.y,c.z,c.w,0,0,0,1)});
    for(const[to,a,b]of mid){J.setFromMatrixPosition(rest[to]);p1.copy(J).applyMatrix4(out[a]);p2.copy(J).applyMatrix4(out[b]);out[a].decompose(s,q1,s);out[b].decompose(s,q2,s);q1.slerp(q2,.5);p1.lerp(p2,.5);A.compose(s.set(0,0,0),q1,p2.setScalar(1));s.copy(J).applyMatrix4(A);out[to].copy(A).setPosition(p1.sub(s))}
    out.forEach((x,i)=>x.toArray(S.boneMatrices,i*16));if(S.boneTexture)S.boneTexture.needsUpdate=true};
  S.computeBoneTexture();
  for(const o of[body,harness])if(o){o.removeFromParent();o.bindMode='detached';o.bind(S,new THREE.Matrix4());o.frustumCulled=false;o.matrixAutoUpdate=false;o.matrix.identity()}
  body.name='Kite_player';body.visible=false;if(harness)body.add(harness);ctx.scene.add(body);const shade=castShadow(ctx,body);
  let then=0;const e=body.matrix.elements,blow=([x,y,z],now)=>{const dt=Math.min(.1,Math.max(0,now-then)),v=Math.hypot(x,y,z);then=now;if(v>.01)own.uBlow.value.set((e[0]*x+e[1]*y+e[2]*z)/v,(e[4]*x+e[5]*y+e[6]*z)/v,(e[8]*x+e[9]*y+e[10]*z)/v,0);
    own.uBlow.value.w=RIDER.flutter*Math.min(1.35,v/13)*(.86+.14*Math.sin(now*.9)*Math.sin(now*.37+1));own.uFlap.value=(own.uFlap.value+dt*(4+v*1.5))%(200*Math.PI)};   // faster air: larger and quicker waves
  return{mesh:body,joints,
    /** ground: height of the water under him; wind: the air that hits him, [x, y, z] in m/s: the wind less his own speed; time: the game's clock; inside: seen through his own eyes; harness: worn or not; open: {L, R} 0 to 1, how far each hand is open */
    look({ground=0,inside=false,harness:worn=true,wind=null,time=0,open=null,thumb=0}){own.uThumb.value=up.angle*thumb;own.uOpen.value.set(open?.L||0,open?.R||0);if(wind)blow(wind,time);shade.ground=ground;own.uInside.value=inside?1:0;if(harness)harness.visible=worn},
    get visible(){return body.visible},set visible(v){body.visible=v},triangles:[body,harness].reduce((n,o)=>n+(o?o.geometry.index.count/3:0),0)}}
