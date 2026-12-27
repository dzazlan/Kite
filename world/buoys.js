// The buoys of a course: blown-up cones on the water, the next one red and larger, the others yellow.
import * as THREE from './lib/three.module.min.js';
import {BOAT} from './shaders.js';
const {sin}=Math;
const shape=(main,band)=>{const g=new THREE.LatheGeometry([[0,-.35],[.8,-.3],[.92,0],[.84,.5],[.62,1.15],[.36,1.8],[.12,2.2],[0,2.25]].map(p=>new THREE.Vector2(...p)),20),p=g.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++)c.set(p.getY(i)>.45&&p.getY(i)<1.2?band:main,i*3);g.setAttribute('aC',new THREE.BufferAttribute(c,3));return g};
export function createBuoys(world){const next=shape([.80,.035,.01],[.9,.9,.86]),rest=shape([.85,.42,.02],[.85,.85,.8]),m=new THREE.ShaderMaterial({uniforms:world.U,vertexShader:BOAT.vert,fragmentShader:BOAT.frag,side:THREE.DoubleSide});let list=[];
  return{/** puts them out; null takes them in */set(l){for(const o of list)world.scene.remove(o.mesh);list=(l||[]).map(b=>{const mesh=new THREE.Mesh(rest,m);mesh.frustumCulled=false;world.scene.add(mesh);return{...b,mesh}})},
    step(time,at){list.forEach((b,i)=>{const o=b.mesh,k=i===at?2:1.2;o.visible=i>=at;o.geometry=i===at?next:rest;o.scale.setScalar(k);o.position.set(b.X-world.origin.X,world.height(b.X,b.Z)+.04*sin(time*1.6+i),b.Z-world.origin.Z);o.rotation.set(.07*sin(time*1.3+i*2),0,.07*sin(time*1.1+i))})}}}
