// The sky as things mirror it, and the lace of the foam: two pictures the game makes for itself when it starts.
import * as THREE from './lib/three.module.min.js';

// ---------- a small picture of the sky all round: air, sun and clouds. The sea mirrors it; a softened copy (three's PMREM) lights what shines on the rider, his bar and his kite
// right, up and back of each side of a cube, as the graphics card counts them
const SIDES=[[[0,0,-1],[0,-1,0]],[[0,0,1],[0,-1,0]],[[1,0,0],[0,0,1]],[[1,0,0],[0,0,-1]],[[1,0,0],[0,-1,0]],[[-1,0,0],[0,-1,0]]],SIZE=128;
export function createMirror({R,U,clouds}){
  const cube=new THREE.WebGLCubeRenderTarget(SIZE,{type:THREE.HalfFloatType,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,depthBuffer:false}),back=new THREE.WebGLRenderTarget(SIZE,SIZE,{type:THREE.HalfFloatType,depthBuffer:false});
  const cam=new THREE.PerspectiveCamera(90,1,1,90000),m=new THREE.Matrix4(),v=a=>new THREE.Vector3(...a),pm=new THREE.PMREMGenerator(R);let soft=null,next=0,wait=0;cam.matrixAutoUpdate=false;U.tSky.value=cube.texture;
  const side=(n,sky,eye)=>{const[r,u]=SIDES[n].map(v),b=r.clone().cross(u);cam.position.copy(eye);cam.matrix.makeBasis(r,u,b);cam.matrix.setPosition(eye);cam.matrixWorld.copy(cam.matrix);cam.matrixWorldInverse.copy(cam.matrix).invert();cam.matrixWorldAutoUpdate=false;
    const inv=U.uInv.value.clone(),was=U.tBack.value,on=U.uBack.value,old=R.getRenderTarget(),a=R.getClearAlpha(),c=R.getClearColor(new THREE.Color());R.setClearColor(0,0);
    U.uInv.value.multiplyMatrices(m.makeBasis(r,u,b),cam.projectionMatrixInverse);U.uBack.value=1;R.setRenderTarget(back);R.clear();clouds(cam);
    U.tBack.value=back.texture;U.uRaw.value=1;R.setRenderTarget(cube,n);R.render(sky,cam);
    U.uRaw.value=0;U.uInv.value.copy(inv);U.tBack.value=was;U.uBack.value=on;R.setRenderTarget(old);R.setClearColor(c,a)};
  const soften=()=>{const t=pm.fromCubemap(cube.texture,soft||undefined);if(!soft){soft=t;U.tEnv.value=t.texture}};
  return{/** all at once: a new day, new clouds */all(sky,eye){for(let n=0;n<6;n++)side(n,sky,eye);soften();next=wait=0},
    /** the clouds drift slowly: one side every half second is enough */step(sky,eye){if(++wait<30)return;wait=0;side(next,sky,eye);next=(next+1)%6}}}
/** what a shader needs to read the softened copy */
export const ENV={defines:(()=>{const h=4*SIZE,top=Math.log2(h)-2;return{ENVMAP_TYPE_CUBE_UV:'',CUBEUV_TEXEL_WIDTH:(1/(3*Math.max(2**top,7*16))).toFixed(8),CUBEUV_TEXEL_HEIGHT:(1/h).toFixed(8),CUBEUV_MAX_MIP:top.toFixed(1)}})(),
  glsl:`#define saturate(a) clamp(a,0.,1.)\n#define cubeUV_dummy\n${THREE.ShaderChunk.cube_uv_reflection_fragment}\nuniform sampler2D tEnv;vec3 shine(vec3 d,float rough){return textureCubeUV(tEnv,d,rough).rgb;}`};

// ---------- the lace: foam breaks up into a web of threads round holes of clear water. Cells round scattered points; the threads run where two points are equally far. It repeats without a seam
export function foamPicture(size=512){
  let s=1234567;const rnd=()=>(s=s*48271%2147483647)/2147483647,TAU=Math.PI*2,out=new Uint8Array(size*size*4);
  const web=(n,put)=>{const X=new Float32Array(n*n),Y=new Float32Array(n*n);for(let i=0;i<n*n;i++){X[i]=rnd()*.9+.05;Y[i]=rnd()*.9+.05}
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){const a=x/size*TAU,b=y/size*TAU,u=x/size*n+.34*Math.sin(b*3+1.7*Math.sin(a*2))+.16*Math.sin(b*7+a*5),v=y/size*n+.34*Math.sin(a*3+1.3*Math.sin(b*2)+2)+.16*Math.sin(a*8-b*5),i=Math.floor(u),j=Math.floor(v);let f1=9,f2=9;
      for(let q=-1;q<2;q++)for(let p=-1;p<2;p++){const k=((j+q)%n+n)%n*n+((i+p)%n+n)%n,dx=i+p+X[k]-u,dy=j+q+Y[k]-v,d=dx*dx+dy*dy;if(d<f1){f2=f1;f1=d}else if(d<f2)f2=d}
      put((y*size+x)*4,Math.sqrt(f1),Math.sqrt(f2))}};
  const thread=(d,w)=>{const t=Math.max(0,1-d/w);return t*t*(3-2*t)};
  web(8,(o,a,b)=>{out[o]=255*Math.min(1,.86*thread(b-a,.52)+.14*(1-a))});web(23,(o,a,b)=>{out[o+1]=255*Math.min(1,.8*thread(b-a,.6)+.2*(1-a))});web(5,(o,a)=>{out[o+2]=255*Math.max(0,1-a*1.05);out[o+3]=255});
  const t=new THREE.DataTexture(out,size,size,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t}
