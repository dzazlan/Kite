// The shader parts of shore.js that the sea and the sand use too. After three-waterworks (MIT, lib/three-waterworks-LICENSE.txt)
export const INC=/*glsl*/`uniform vec4 uIw[7];uniform float uIg[7];uniform vec4 uIn,uShR;uniform vec3 uPk;uniform float uGrow;   // the waves that come in: direction*k, speed, phase; height; and the point they are counted from. uShR: see lagoon.js, reefOf(); uIn.w: its pile
float incAt(float d){return smoothstep(.08,.35,d);}
// heights of swell and wind waves e metres behind the reef's edge, over d metres of water: heightAt() in lagoon.js
uniform sampler2D tOpen;uniform vec4 uOpBox;   // what land keeps off (lee.js): share of the swell and of the wind waves
vec4 shLee(vec2 p){if(uOpBox.z<=0.)return vec4(1.,1.,1.,0.);vec2 q=(p-uOpBox.xy)*uOpBox.z,a=abs(q-.5);return mix(vec4(1.,1.,1.,0.),vec4(textureLod(tOpen,q,0.).rgb,1.),smoothstep(.5,.46,max(a.x,a.y)));}   // the last: 1 where the map reaches
vec2 shOpen(vec2 p){return shLee(p).xy;}
float th_(float x){float e=exp(-2.*min(x,9.));return (1.-e)/(1.+e);}
// the waves the wind raises on the lagoon itself: windSea() in lagoon.js. uOpBox.w: the wind, m/s
float shWind(float F,float d){float U=uOpBox.w;if(U<1.||F<5.||d<.05)return 0.;float g=9.81/(U*U),a=th_(.493*pow(g*d,.75));return .24/g*pow(a*th_(3.13e-3*pow(g*F,.57)/a),.87)*smoothstep(120.,420.,F);}
vec2 shA(vec2 p,float e,float d){vec2 o=shOpen(p),a=uShR.xy*o.x*exp(-clamp(e-20.,0.,110.)*uShR.z-max(e-130.,0.)*uShR.w);a.y=length(vec2(a.y,shWind(o.y*o.y*1500.,d)*uGrow));return a*min(1.,.55*(max(d,0.)+step(0.,d)*uIn.w)/max(length(a),.001))*incAt(d);}
vec3 incSea(vec2 p,float cell,vec2 A){p-=uIn.xy;vec3 r=vec3(0.);for(int i=0;i<7;i++){vec4 w=uIw[i];float a=dot(p,w.xy)-uIn.z*w.z+w.w,s=sin(a),g=uIg[i]*(i<4?A.x:A.y)*smoothstep(3.2,1.3,cell*length(w.xy));if(i<4){float q=exp(uPk.x*(s-1.))*uPk.z;r+=g*vec3(q-uPk.y*uPk.z,w.xy*cos(a)*uPk.x*q);}else r+=g*vec3(s+.20*(2.*s*s-1.),w.xy*cos(a)*(1.+.80*s));}return r;}
`;
const V=INC+/*glsl*/`uniform sampler2D tSh;uniform vec4 uShBox;uniform float uShOn;
// the simulated water, three pictures side by side in one, for a phone allows a shader no more than 16 textures. 0: surface, slope, depth. 1: foam. 2: speed, wetness
vec4 shAt(vec2 q,float l){q.x=clamp(q.x,.21*uShBox.z,1.-.21*uShBox.z);return textureLod(tSh,vec2((q.x+l)/3.,q.y),0.);}
// how much of the simulated water counts at a place
float shIn(vec2 p,float e,float sd){if(uShOn<.5||uShBox.z<=0.||sd<-72.)return 0.;vec2 q=abs((p-uShBox.xy)*uShBox.z-.5);return smoothstep(.49,.41,max(q.x,q.y))*smoothstep(12.,45.,e)*smoothstep(-72.,-40.,sd);}
// and how much of the waves that are only a formula: they take over where the reef's own breakers (onFlat) have run out, some 250 m in, and by the beaches
float shFar(vec2 p,float e,float sd){return uShOn*smoothstep(25.,90.,e)*smoothstep(700.,300.,distance(p,uCam.xz));}
// the swell among them only there: nearer to the reef onFlat still draws it. The wind's own waves are everywhere
float shSw(float e,float sd){return max(smoothstep(195.,290.,e),smoothstep(12.,45.,e)*smoothstep(-72.,-40.,sd));}
`;
const F=/*glsl*/`uniform sampler2DArray tFoam;   // 0 the round pores, 1 the torn froth, four times over in each direction
#define CELLS(q,x,y) textureGrad(tFoam,vec3(q,0.),x,y)
#define FROTH(q,x,y) textureGrad(tFoam,vec3((q)*.25,1.),(x)*.25,(y)*.25)
// the foam: rafts that ride with the water, torn into strands, with round pores. gives cover, light and dark, thickness
vec3 shFoam(vec2 p,vec4 a,float h,float pitch,vec2 sun){vec2 label=p-a.yz;vec2 dx=dFdx(label),dy=dFdy(label);float pixel=max(length(dx),length(dy));
  float lip=smoothstep(.003,.011,h)*(1.-smoothstep(.012,.026,h))*smoothstep(.016,.19,a.x),surge=max(pitch,smoothstep(.24,.85,a.w)),load=a.x;if(load+surge+lip<.004)return vec3(0.);
  vec2 island=FROTH(.128*label,.128*dx,.128*dy).rg-.5,eddy=FROTH(.51*label+.065*island,.51*dx,.51*dy).rg-.5,q=(label+.046*island+.009*eddy)*.202;
  vec4 holes=CELLS(q,.146*dx,.146*dy),up=CELLS(q+.0028*sun,.177*dx,.177*dy);mat2 t=mat2(.8,.6,-.6,.8)*.393;vec4 beads=CELLS(t*label,.69*t*dx,.69*t*dy);
  float voids=dot(holes.rg,vec2(.48,.28))+dot(beads.rg,vec2(.21,.1)),pore=.56-holes.b+.82*(holes.a-.21),rim=.55-beads.b+.79*(beads.a-.23),relief=dot(up.rg-holes.rg,vec2(.47,.28))+.56*pore+.53*rim+.46*eddy.x;
  float film=smoothstep(.027,.19,h),wake=.92*load*mix(.86,1.,film),noise=.81*island.x+.49*eddy.y+.24*pore+.17*rim,height=max(wake+.52*surge*film,.99*lip)+noise-1.25*voids-.16,aa=.07+min(.30,3.8*pixel);
  float cover=mix(.61+.33*pore+.26*rim,1.,film)*smoothstep(-aa,aa,height)*smoothstep(.021,.175,load+surge+lip)*smoothstep(.002,.012,h),shelter=sat(.67*(holes.r-up.r));
  // between the rafts the finest bubbles make the water milky
  float milk=.26*smoothstep(.05,.8,load)*film*(.7+.9*island.y);
  return vec3(sat(max(cover*(.80+.35*pore),milk)),1.5*relief+.55*clamp(height,-.34,.27)-.5*shelter,sat(.30*cover+.55*surge));}
`;
// NOSHORE: the classic water. The same names, but no textures and nothing added
const NONE=/*glsl*/`vec4 shAt(vec2 q,float l){return vec4(0.);}float shIn(vec2 p,float e,float sd){return 0.;}float shFar(vec2 p,float e,float sd){return 0.;}vec2 shA(vec2 p,float e,float d){return vec2(0.);}float shSw(float e,float sd){return 0.;}vec4 shLee(vec2 p){return vec4(1.,1.,1.,0.);}vec3 incSea(vec2 p,float c,vec2 A){return vec3(0.);}uniform vec4 uShBox;const vec4 uIw[2]=vec4[2](vec4(1.),vec4(1.));
`;
export const VERT='#ifdef NOSHORE\n'+NONE+'#else\n'+V+'#endif\n';
export const FRAG=VERT+'#ifdef NOSHORE\nvec3 shFoam(vec2 p,vec4 a,float h,float k,vec2 s){return vec3(0.);}\n#else\n'+F+'#endif\n';
