// Reads rider.glb without a browser: its meshes, its bones where they rest, and where its joints are.
import {readFileSync} from 'node:fs';import * as THREE from '../world/lib/three.module.min.js';import {jointsOf} from '../world/player/rider.js';
const b=readFileSync(new URL('../world/data/rider.glb',import.meta.url)),n=b.readUInt32LE(12),J=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n),KIND={5126:Float32Array,5123:Uint16Array,5121:Uint8Array,5125:Uint32Array},SIZE={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const read=i=>{const a=J.accessors[i],v=J.bufferViews[a.bufferView],T=KIND[a.componentType],at=(v.byteOffset||0)+(a.byteOffset||0),c=a.count*SIZE[a.type];return new T(new Uint8Array(bin.subarray(at,at+c*T.BYTES_PER_ELEMENT)).buffer)};
const skin=J.skins[0],inv=read(skin.inverseBindMatrices);export const bones=skin.joints.map(i=>J.nodes[i].name);
const at=name=>{const e=new THREE.Matrix4().fromArray(inv,bones.indexOf(name)*16).invert().elements,l=Math.hypot(e[4],e[5],e[6]);return{p:[e[12],e[13],e[14]],y:[e[4]/l,e[5]/l,e[6]/l]}};
export const joints=jointsOf(at),meshes=J.meshes.map(m=>({name:m.name,...Object.fromEntries(Object.entries({p:'POSITION',w:'WEIGHTS_0',j:'JOINTS_0',cloth:'_CLOTH'}).filter(([,a])=>a in m.primitives[0].attributes).map(([k,a])=>[k,read(m.primitives[0].attributes[a])])),index:read(m.primitives[0].indices)}));
