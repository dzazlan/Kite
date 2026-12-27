// createRider(): the player's body. World-class shape comes from Blender (world/data/rider.glb, see docs/blender-rider.md); this file loads it, gives it the day's light and moves its bones.
//
// Who moves him: the stance is worked out in world/kitesurfers.js (pose) and world/jetski.js (sit) from what the physics say: speed, edge, pull, turn. They write 17 bones as 3x4 matrices into uB.
// Hands and feet are set by two-bone inverse kinematics there: the hand is put on the bar and the foot into the strap first, elbow and knee follow. So neither ever leaves its place.
// Here six more bones are laid between them (spine, elbows, knees) so that joints keep their thickness.
import * as THREE from '../lib/three.module.min.js';
import {GLTFLoader} from '../lib/GLTFLoader.js';
import {daylight,castShadow} from './light.js';

// ---- to be tuned
export const RIDER={
  file:'rider.glb',      // in world/data; a file of your own with the same bone names works as well
  roughness:1.0,         // times the roughness baked in Blender: T-shirt .82, shorts .72, skin .56, spreader bar .28
  folds:1.15,            // how strongly the folds of the cloth show (0 none)
  hollows:.9,            // how dark it is under the arms and in folds
  sky:1.0,               // light from the sky on him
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

export async function createRider(ctx,{uB}){
  const data=await ctx.bin(RIDER.file),loader=new GLTFLoader(),text=new TextDecoder().decode(new Uint8Array(data,20,new DataView(data).getUint32(12,true)));
  // its pictures are unpacked here, straight from the file: three.js would ask for them by blob: addresses, which some pages do not allow
  loader.register(g=>({name:'EXT_texture_webp',async loadTexture(i){const j=g.json,t=j.textures[i],im=j.images[t.extensions?.EXT_texture_webp?.source??t.source],b=await createImageBitmap(new Blob([await g.getDependency('bufferView',im.bufferView)],{type:im.mimeType}),{premultiplyAlpha:'none',colorSpaceConversion:'none'}),x=new THREE.Texture(b);x.flipY=false;x.wrapS=x.wrapT=THREE.RepeatWrapping;x.minFilter=THREE.LinearMipmapLinearFilter;x.needsUpdate=true;return x}}));
  if(text.includes('KHR_draco_mesh_compression')){const{DRACOLoader}=await import('../lib/DRACOLoader.js');loader.setDRACOLoader(new DRACOLoader().setDecoderPath(new URL('../lib/draco/',import.meta.url).href))}   // the unpacker is fetched only for a packed file
  const gltf=await loader.parseAsync(data,''),find=n=>gltf.scene.getObjectByName(n),body=find('Rider'),harness=find('Harness');if(!body?.isSkinnedMesh)throw Error(RIDER.file+': no skinned mesh "Rider"');
  const bones=body.skeleton.bones,rest=body.skeleton.boneInverses.map(m=>m.clone().invert()),index=n=>{const i=bones.findIndex(b=>b.name===n);if(i<0)throw Error(`${RIDER.file}: the bone ${n} is missing`);return i};
  const joints=jointsOf(n=>{const e=rest[index(n)].elements,l=Math.hypot(e[4],e[5],e[6]);return{p:[e[12],e[13],e[14]],y:[e[4]/l,e[5]/l,e[6]/l]}});

  // ---- the look
  const own={uInside:{value:0}},m=daylight(ctx,body.material,{uniforms:own,vhead:'uniform float uInside;varying float vHide;',
    // seen through his own eyes, his head is not in the way
    vmain:`vHide=0.;if(uInside>.5)for(int i=0;i<4;i++){float k=skinIndex[i];if(abs(k-${index('Head')}.)<.5||abs(k-${index('Neck')}.)<.5)vHide+=skinWeight[i];}`,fhead:'varying float vHide;',fcolor:'if(vHide>.55)discard;if(!gl_FrontFacing)diffuseColor.rgb*=.35;'});
  m.roughness*=RIDER.roughness;m.normalScale.setScalar(RIDER.folds);m.aoMapIntensity=RIDER.hollows;m.color.set(RIDER.tint);m.userData.sky=RIDER.sky;m.side=THREE.DoubleSide;for(const t of[m.map,m.normalMap,m.roughnessMap])if(t)t.anisotropy=8;if(harness)harness.material=m;

  // ---- the bones: whatever draws first asks for them, once a picture
  const S=body.skeleton,slot=BONES.map(index),mid=Object.entries(BETWEEN).map(([n,[a,b]])=>[index(n),index(a),index(b)]),A=new THREE.Matrix4(),q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),p1=new THREE.Vector3(),p2=new THREE.Vector3(),s=new THREE.Vector3(),J=new THREE.Vector3(),out=bones.map(()=>new THREE.Matrix4());
  S.update=()=>{slot.forEach((to,i)=>{const[a,b,c]=[uB[i*3],uB[i*3+1],uB[i*3+2]];out[to].set(a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w,c.x,c.y,c.z,c.w,0,0,0,1)});
    for(const[to,a,b]of mid){J.setFromMatrixPosition(rest[to]);p1.copy(J).applyMatrix4(out[a]);p2.copy(J).applyMatrix4(out[b]);out[a].decompose(s,q1,s);out[b].decompose(s,q2,s);q1.slerp(q2,.5);p1.lerp(p2,.5);A.compose(s.set(0,0,0),q1,p2.setScalar(1));s.copy(J).applyMatrix4(A);out[to].copy(A).setPosition(p1.sub(s))}
    out.forEach((x,i)=>x.toArray(S.boneMatrices,i*16));if(S.boneTexture)S.boneTexture.needsUpdate=true};
  S.computeBoneTexture();
  for(const o of[body,harness])if(o){o.removeFromParent();o.bindMode='detached';o.bind(S,new THREE.Matrix4());o.frustumCulled=false;o.matrixAutoUpdate=false;o.matrix.identity()}
  body.name='Kite_player';body.visible=false;if(harness)body.add(harness);ctx.scene.add(body);const shade=castShadow(ctx,body);
  return{mesh:body,joints,
    /** ground: height of the water under him; inside: seen through his own eyes; harness: worn or not */
    look({ground=0,inside=false,harness:worn=true}){shade.ground=ground;own.uInside.value=inside?1:0;if(harness)harness.visible=worn},
    get visible(){return body.visible},set visible(v){body.visible=v},triangles:[body,harness].reduce((n,o)=>n+(o?o.geometry.index.count/3:0),0)}}
