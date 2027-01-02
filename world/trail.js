// The white line a kiteboard leaves, and at night the glow of the plankton in it: narrow and sharp where the edge is dug in, wider and soft under a flat board. One strip of triangles; points older than LIFE are dropped.
import * as THREE from './lib/three.module.min.js';
const {sin,cos,min,max,hypot}=Math,N=140,LIFE=7,SKIRT=2.8;   // SKIRT: at night the strip is so many times wider than the foam, for the glow round it
/** how wide the foam is after age seconds, in metres. dig: 0 the board flat, 1 on its edge */
export const widthAt=(age,dig)=>.34-.20*dig+age*(.34-.20*dig);
/** ctx as for wake.js */
export function createTrail(ctx){const P=new Float32Array(N*6),A=new Float32Array(N*8),I=[];for(let i=0;i<N-1;i++){const a=i*2;I.push(a,a+2,a+1,a+1,a+2,a+3)}
  const g=new THREE.BufferGeometry(),set=(k,a,s)=>{const q=new THREE.BufferAttribute(a,s);q.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,q);return q},all=[set('position',P,3),set('aF',A,4)];g.setIndex(I);
  const m=new THREE.Mesh(g,ctx.mat({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vs:'attribute vec4 aF;varying vec3 vP;varying vec4 vF;void main(){vP=position;vF=aF;vec3 e=uCam-position;float r=length(e);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);vec4 b=projectionMatrix*viewMatrix*vec4(position+e/r*min(.18+r*.008,r*.06),1.);gl_Position.z=b.z/b.w*gl_Position.w;}',
    // vF: across (-1 to 1), metres along, seconds old, how strong
    fs:`varying vec3 vP;varying vec4 vF;void main(){float q=abs(vF.x),age=vF.z,l1=texture(tLight,vec2(vF.y*.55,vF.x*.45)/2.3).b,l2=texture(tClouds,vec2(vF.y*.31,vF.x*.3+.4)/1.9).b,lace=l1*.55+l2*.55;
float body=smoothstep(1.,.35,q),fo=body*exp(-age/2.6),white=smoothstep(1.05-fo,1.40-fo*.7,lace+.16),milk=body*.28*exp(-age/4.);
float end=vF.w*(1.-smoothstep(${(LIFE*.6).toFixed(1)},${LIFE.toFixed(1)},age)),al=max(white*.92,milk)*end;vec3 e=vec3(0.);
// a flash right behind the board, then the slower afterglow, which breaks up into threads and single points
if(uNight>.01){float th=threads(vP.xz),young=exp(-age*5.),core=exp(-q*q*(1.3+5.*young)),wide=exp(-q*q*.55)*smoothstep(${SKIRT.toFixed(1)},1.2,q)*(1.-young),flash=exp(-age/.5),after=exp(-age/1.8);float g=core*(flash*(.50+1.0*th)+after*(.14+1.15*th))+wide*after*(.10+.34*th);e=plankton(g*end)+uNight*uGlow*vec3(.10,.42,.85)*sparks(vP.xz,length(uCam-vP)*.0012,after*wide*(.12+.30*th))*end*wide*sat(after*2.);al*=1.-.80*uNight;}
if(al+e.b<.01)discard;
vec3 sun=uSunC*cloudShade(vP.xz),foam=whiteWater(uAmb*.9+sun*.62,vP.xz-uCam.xz),pale=vec3(.20,.62,.60)*(uAmb*.9+sun*.78);gl_FragColor=vec4(finish(haze(mix(pale,foam,white),vP))*al+(e.b>0.?finish(haze(e,vP)):e),al);}`,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}));m.name='Kite_trail';m.frustumCulled=false;m.renderOrder=2.6;m.visible=false;ctx.scene.add(m);
  const pts=[];let now=0,way=0;
  // the glow shines up at board and rider: where it is, and how strong
  const lamp=(k,x,y,z,dt)=>{const l=ctx.day?.uLamp?.value;if(l){const w=l.w+(k-l.w)*min(1,dt*(k>l.w?9:2.5));l.set(x,y-.15,z,w)}};
  return{mesh:m,points:pts,hide(){pts.length=0;m.visible=false;if(ctx.day?.uLamp)ctx.day.uLamp.value.w=0},
    /** the board's tail this picture. on: it is in the water and running; strong 0 to 1; dig 0 to 1; height(X,Z) of the water */
    update(dt,{X,Z,on,strong,dig},height){now+=dt;const e=pts[pts.length-1],d=e?hypot(X-e.X,Z-e.Z):9;
      if(d>12)pts.length=0;if(on&&d>.7){way+=d>12?0:d;pts.push({X,Z,t:now,way,s:strong,dig,cut:d>2.4})}
      while(pts.length&&(now-pts[0].t>LIFE||pts.length>N))pts.shift();const o=ctx.org,dark=ctx.day?.uNight?.value||0,live=on&&dark>.1&&pts.length>0;if(live)pts.push({X,Z,t:now,way:way+min(d,2),s:strong,dig,cut:d>2.4});   // at night it begins right at the board
      m.visible=pts.length>1;if(!m.visible){if(live)pts.pop();lamp(0,0,0,0,dt);return}const far=1+(SKIRT-1)*min(1,dark*4);lamp(on?strong*dark:0,X-o.X,height(X,Z),Z-o.Z,dt);
      for(let i=0;i<N;i++){const k=min(i,pts.length-1),p=pts[k],a=pts[max(0,k-1)],b=pts[min(pts.length-1,k+1)],l=hypot(b.X-a.X,b.Z-a.Z)||1,rx=-(b.Z-a.Z)/l,rz=(b.X-a.X)/l,age=now-p.t,w=widthAt(age,p.dig),y=height(p.X,p.Z)+.05;
        for(let s=0;s<2;s++){const q=s?1:-1,j=i*2+s;P[j*3]=p.X+rx*q*w*far-o.X;P[j*3+1]=y;P[j*3+2]=p.Z+rz*q*w*far-o.Z;A[j*4]=q*far;A[j*4+1]=p.way;A[j*4+2]=age;A[j*4+3]=p.cut||i>=pts.length?0:p.s*min(1,live?1:(pts.length-1-k)/2)}}
      if(live)pts.pop();for(const q of all)q.needsUpdate=true}}}
