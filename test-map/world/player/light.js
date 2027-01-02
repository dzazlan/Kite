// The light of the game's day on ordinary three.js materials.
//
// Rider, board, bar and kite are plain THREE.MeshStandardMaterial. The rest of the world has its own shaders and no lights in the scene, so this file
//   1. puts one sun, one bounce of light from the turquoise water and the picture of the sky (as envMap) into the scene, and lets them follow the time of day;
//   2. adds three things to a material that three.js cannot know: the shadows of the clouds, the haze, and the tone curve everything else is shown with;
//   3. gives a body its shadow, laid flat on the water or the land along the sun's rays: sharp, and one more plain draw call instead of a shadow map.
import * as THREE from '../lib/three.module.min.js';
import {COMMON} from '../shaders.js';

// ---- to be tuned
const SUN=.84;                          // strength of the sun on the four assets; 1 is as strong as on the islands
const SKY=1.1;                          // light and mirrored brightness from the sky
const WATER=[.14,.21,.20];           // what the lagoon throws up from below, as a share of the sun
const SHADE=[.50,.58,.64];              // how dark a shadow on the water is: what is left of red, green and blue

/** takes one function out of the world's shader text, so that there is only one version of it */
const part=name=>{const i=COMMON.search(new RegExp(`(?:float|vec3) ${name}\\(`));let j=COMMON.indexOf('{',i),n=0;do{n+=COMMON[j]==='{'?1:COMMON[j]==='}'?-1:0;j++}while(n);return COMMON.slice(i,j)};
const DAY=`uniform vec3 uCam,uSun,uSunC,uZen,uHor;uniform float uExpo,uDusk;uniform vec3 uWest;uniform vec4 uCloud,uLamp;uniform sampler2D tShade;const float FIELD=16000.,BASE=1150.;varying vec3 vWorld;\n`+['cloudShade','glow','air','haze','finish'].map(part).join('\n')+'\n';

// at night the plankton in the board's wake shines up at whatever is close above it (trail.js sets uLamp)
const LAMP=`if(uLamp.w>.01){vec3 l_=uLamp.xyz-vWorld,n_=inverseTransformDirection(normal,viewMatrix);float d_=dot(l_,l_);totalEmissiveRadiance+=diffuseColor.rgb*vec3(.01,.34,1.)*uLamp.w*(.25+.75*clamp(dot(n_,l_)/sqrt(d_+.01)*.7-n_.y*.3,0.,1.))*2.6/(1.+d_*1.1);}`;

/**
 * Makes a MeshStandardMaterial (or MeshPhysicalMaterial) part of this world.
 * more: {uniforms, vhead, vnormal (may change objectNormal), vmove (may change transformed), vmain, fhead, fcolor, fnormal, frough, fglow} — pieces of shader for the few things an asset does itself.
 */
export function daylight(ctx,material,more={}){
  const U=ctx.day;lights(ctx).push(material);
  // the asset leaves a mark in the stencil, so that no flat shadow is ever drawn over it
  material.stencilWrite=true;material.stencilRef=2;material.stencilZPass=THREE.ReplaceStencilOp;
  material.onBeforeCompile=s=>{Object.assign(s.uniforms,U,more.uniforms);
    s.vertexShader=`varying vec3 vWorld;${more.vhead||''}\n`+s.vertexShader.replace('#include <skinnormal_vertex>',`#include <skinnormal_vertex>\n${more.vnormal||''}`).replace('#include <project_vertex>',`${more.vmove||''}\n#include <project_vertex>\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz;${more.vmain||''}`);
    s.fragmentShader=(s.fragmentShader.includes('precision')?'':'precision highp float;\n')+DAY+(more.fhead||'')+'\n'+s.fragmentShader
      .replace('#include <alphatest_fragment>',`#include <alphatest_fragment>\n${more.fcolor||''}`)
      .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>\n${more.frough||''}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n${more.fnormal||''}`)
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n${more.fglow||''}\n${LAMP}`)
      .replace('#include <lights_fragment_begin>',THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=cloudShade(vWorld.xz);'))
      .replace('#include <tonemapping_fragment>','').replace('#include <colorspace_fragment>','gl_FragColor.rgb=finish(haze(gl_FragColor.rgb,vWorld));')};
  material.customProgramCacheKey=()=>JSON.stringify([more.vhead,more.vnormal,more.vmove,more.vmain,more.fhead,more.fcolor,more.fnormal,more.frough,more.fglow]);
  return material}

/** for a mesh of many small parts: roughness and metalness come with each point (attribute aRM) instead of from a picture */
export const PER_POINT={vhead:'attribute vec2 aRM;varying vec2 vRM;',vmain:'vRM=aRM;',fhead:'varying vec2 vRM;',frough:'roughnessFactor*=vRM.x;metalnessFactor*=vRM.y;'};

/** one sun and one bounce for all four assets, made when the first of them asks */
function lights(ctx){if(ctx.daylight)return ctx.daylight;const list=ctx.daylight=[],U=ctx.day,sun=new THREE.DirectionalLight(0xffffff,1),low=new THREE.HemisphereLight(0,0xffffff,1),at=new THREE.Object3D();
  sun.target=at;ctx.scene.add(sun,at,low);
  // once a picture: the sun moves, clouds take light away, and the sky's own picture is ready only after the start
  ctx.follow=()=>{const c=U.uSunC.value;sun.color.setRGB(c.x*SUN,c.y*SUN,c.z*SUN);sun.intensity=Math.PI;sun.position.copy(U.uSun.value);low.groundColor.setRGB(c.x*WATER[0],c.y*WATER[1],c.z*WATER[2]);low.intensity=Math.PI;
    for(const m of list)if(U.tEnv?.value&&m.envMap!==U.tEnv.value){m.envMap=U.tEnv.value;m.envMapIntensity=SKY*(m.userData.sky??1);m.needsUpdate=true}};
  return list}

const flat=`vec4 w=modelMatrix*vec4(transformed,1.);float up=max(w.y-uGround,0.);w.xz-=uSun.xz/max(uSun.y,.2)*up;w.y=uGround+uLift;gl_Position=projectionMatrix*viewMatrix*w;`;
/**
 * The shadow of a mesh on the flat ground under it. Set shadow.ground to the height of the water or land where it falls.
 * dark 0 to 1: how much of SHADE it gets. A stencil keeps parts that lie over each other from getting darker twice.
 */
export function castShadow(ctx,mesh,{dark=1,lift=.05}={}){
  const uGround={value:0},m=new THREE.ShaderMaterial({uniforms:{uSun:ctx.day.uSun,uGround,uLift:{value:lift},uDark:{value:new THREE.Vector3(...SHADE).lerp(new THREE.Vector3(1,1,1),1-dark)}},side:THREE.DoubleSide,
    vertexShader:`uniform vec3 uSun;uniform float uGround,uLift;\n#include <skinning_pars_vertex>\nvoid main(){\n#include <begin_vertex>\n#include <skinbase_vertex>\n#include <skinning_vertex>\n${flat}}`,
    fragmentShader:`precision highp float;uniform vec3 uSun,uDark;void main(){gl_FragColor=vec4(mix(vec3(1.),uDark,smoothstep(.05,.2,uSun.y)),1.);}`,
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-6,blending:THREE.CustomBlending,blendSrc:THREE.ZeroFactor,blendDst:THREE.SrcColorFactor,stencilWrite:true,stencilRef:2,stencilFunc:THREE.NotEqualStencilFunc,stencilZPass:THREE.ReplaceStencilOp});
  const s=mesh.isSkinnedMesh?new THREE.SkinnedMesh(mesh.geometry,m):new THREE.Mesh(mesh.geometry,m);if(mesh.isSkinnedMesh){s.bindMode='detached';s.bind(mesh.skeleton,new THREE.Matrix4())}
  s.name=mesh.name+'_shadow';s.frustumCulled=false;s.matrixAutoUpdate=false;s.renderOrder=3;mesh.add(s);
  return{mesh:s,set ground(y){uGround.value=y}}}

/** puts a mesh somewhere: F three columns (x, y, z of its frame), p its place, k its size */
export const place=(m,F,p,k=1)=>{m.matrix.set(F[0][0]*k,F[1][0]*k,F[2][0]*k,p[0],F[0][1]*k,F[1][1]*k,F[2][1]*k,p[1],F[0][2]*k,F[1][2]*k,F[2][2]*k,p[2],0,0,0,1);m.matrixWorldNeedsUpdate=true};
