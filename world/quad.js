// The drone another player flies, as one sees it from the water: a small camera drone or a racer. drawn larger than life, or nobody would find it in the sky.
import * as THREE from './lib/three.module.min.js';
import {daylight,castShadow,place} from './player/light.js';import {cross,unit} from './vec.js';
const SIZE=2.3,ARM=[[.115,.098],[-.115,.098],[.115,-.098],[-.115,-.098]],shapes={};
const join=l=>{const P=[],N=[],C=[],I=[];for(const[g,c]of l){const b=P.length/3,p=g.getAttribute('position'),n=g.getAttribute('normal'),q=new THREE.Color(c);for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(q.r,q.g,q.b)}for(const i of g.index.array)I.push(i+b);g.dispose()}
  const g=new THREE.BufferGeometry();for(const[k,a]of[['position',P],['normal',N],['color',C]])g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(a),3));g.setIndex(I);return g};
/** nose to z, y up, metres */
const shape=racer=>shapes[racer]??=join([
  [new THREE.BoxGeometry(racer?.055:.075,racer?.045:.055,racer?.15:.19),racer?'#15181b':'#dfe4e6'],[new THREE.BoxGeometry(.05,.022,.10).translate(0,racer?.034:.036,-.01),racer?'#ff5a26':'#b9c2c6'],[new THREE.SphereGeometry(.022,10,8).translate(0,racer?.02:-.012,.10),'#0a0d10'],
  ...ARM.flatMap(([x,z])=>{const l=Math.hypot(x,z);return[[new THREE.BoxGeometry(l*2*.5,.014,.022).translate(l*.5,0,0).rotateY(-Math.atan2(z,x)),racer?'#1c2024':'#c9d0d3'],[new THREE.CylinderGeometry(.015,.017,.036,10).translate(x,.012,z),'#23282c'],[new THREE.SphereGeometry(.010,8,6).translate(x,-.016,z),z>0?'#ff2a1a':'#21ff66']]})]);
const blades=()=>shapes.blades??=join(ARM.map(([x,z])=>[new THREE.CylinderGeometry(.074,.074,.002,20).translate(x,.034,z),'#5d6970']));
export function createQuad(ctx){const make=racer=>{const m=new THREE.Mesh(shape(racer),daylight(ctx,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.5,metalness:.1}))),b=new THREE.Mesh(blades(),daylight(ctx,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6,transparent:true,opacity:.38,depthWrite:false})));
    for(const q of[m,b]){q.name='Kite_quad';q.frustumCulled=false;q.matrixAutoUpdate=false;q.visible=false}m.add(b);b.visible=true;ctx.scene.add(m);return{m,shade:castShadow(ctx,m,{dark:.7})}};
  const all={};let now=null;
  return{draw({X,Z,f,up,racer=false},y,ground){const q=all[racer]??=make(racer);if(now&&now!==q)now.m.visible=false;now=q;const x=unit(cross(up,f)),u=cross(f,x);place(q.m,[x,u,f],[X-ctx.org.X,y,Z-ctx.org.Z],SIZE);q.shade.ground=ground;q.m.visible=true},hide(){if(now)now.m.visible=false}}}
