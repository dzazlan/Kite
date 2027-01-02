// The wake of the jet ski: a surface of its own that lies over the lagoon along the way it has gone, some 250 m long.
// What it is built on. Rabaud and Moisy (2013, "Ship wakes: Kelvin or Mach angle?") measured from the air that a fast boat's V gets narrower the faster it goes: its half angle is about
// 1/(2 sqrt(2 pi) Fr), with Fr = speed / sqrt(9.81 length). For a hull of 3.1 m on the water that means: the two arms run apart by some 1.1 m each second, whatever the speed.
// The arms are not two walls but feathers: short waves one behind the other, standing across the arm at an angle. In the middle the jet leaves white water, which tears into lace within seconds;
// then the finest bubbles stay as a pale band, and in it the water lies smoother than around it.
import * as THREE from './lib/three.module.min.js';
import {wakeAt,crestAt,highAt} from '../wakeboard.js';
const {sin,cos,min,max,abs,hypot,exp,sqrt,PI}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const WAKE={
  secs:34,                       // so long something of it can be seen
  far:250,                       // and so many metres behind the ski it ends
  hull:3.1,start:.60,            // the hull's length on the water; how far from the middle the arms begin, metres
  high:.30,                      // how high the arms stand close behind the ski at full speed
  lace:12,milk:18,                // seconds until the white in the middle, and the pale band, have lost two thirds
};
const APART=sqrt(9.81*WAKE.hull)/(2*sqrt(2*PI));
/** how far from the middle an arm is after so many seconds, in metres */
export const armAt=age=>WAKE.start+APART*max(0,age);
/** the half angle of the V in degrees, at v m/s */
export const angleAt=v=>Math.atan2(APART,v)*180/PI;
/** half the width of the band in the middle: it grows ever more slowly */
export const bandAt=age=>.34+.62*Math.cbrt(max(0,age));
/** how high the arms stand: they rise behind the stern and then lose height slowly, for the water passes the wave on to its neighbours */
export const armHigh=(age,d,v)=>WAKE.high*sst(2,7,v)*(1-.22*sst(12,22,v))*sst(.3,5,d)/sqrt(1+age/2.2)*(1-sst(WAKE.secs*.6,WAKE.secs,age));

/** The way the ski has gone: where, when, how fast, how hard it turned. Where it flew or stood there is no wake */
export function createTrack(){const l=[];let way=0;const T={list:l,get way(){return way},clear(){l.length=0},
  add(X,Z,h,t,v,turn,wet=true){const e=l[l.length-1],q=e?hypot(X-e.X,Z-e.Z):0;if(q>9)l.length=0;if(!e||q>9||q>=(l.length>40?.6:.35)){way+=q>9?0:q;l.push({X,Z,h,t,way,v,turn,on:wet?1:0})}
    let n=0;while(n<l.length&&(t-l[n].t>WAKE.secs||way-l[n].way>WAKE.far+5))n++;if(n)l.splice(0,n)},
  /** calls put(n, point, d) for each distance behind (X, Z) in list d, which grows; between two points it is mixed. Past the end the last point stands, with on 0 */
  walk(X,Z,h,t,v,turn,ds,put){let i=l.length-1,a={X,Z,h,t,v,turn,on:1,way:way+(i>=0?hypot(X-l[i].X,Z-l[i].Z):0)};const top=a.way,o={};let b=l[i];
    ds.forEach((d,n)=>{while(b&&top-b.way<d){a=b;b=l[--i]}if(!b){Object.assign(o,a,{on:0});return put(n,o,d)}const u=clamp((top-d-a.way)/((b.way-a.way)||-1));for(const k of['X','Z','t','v','turn','on'])o[k]=mix(a[k],b[k],u);o.h=a.h+Math.atan2(sin(b.h-a.h),cos(b.h-a.h))*u;put(n,o,d)})}};return T}

const ROWS=112,HALF=24,COLS=HALF*2;
/** metres behind the stern of each row: close together where one looks from near, far apart at the end */
export const DIST=Array.from({length:ROWS+1},(_,n)=>.36*n+.0168*n*n);
/** where the points of a row stand, for an arm at c: most of them on the arm */
export const spread=(k,c)=>{const t=(k-HALF)/HALF,s=t<0?-1:1,a=abs(t),i=max(c*.30,c-3.4),w=c+2.4;return s*(a<.38?i*a/.38:mix(i,w,(a-.38)/.62))};

export function createWakeMesh(ctx){const n=(ROWS+1)*(COLS+1),P=new Float32Array(n*3),N=new Float32Array(n*3),F=new Float32Array(n*4),G=new Float32Array(n*4),R=new Float32Array(n*2),I=[];for(let i=0;i<ROWS;i++)for(let k=0;k<COLS;k++){const a=i*(COLS+1)+k,b=a+COLS+1;I.push(a,b,a+1,b,b+1,a+1)}
  const g=new THREE.BufferGeometry(),A=(k,a,s)=>{const q=new THREE.BufferAttribute(a,s);q.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,q);return q},all=[A('position',P,3),A('normal',N,3),A('aF',F,4),A('aG',G,4),A('aR',R,2)];g.setIndex(I);
  const m=new THREE.Mesh(g,ctx.mat({uniforms:{uWay:{value:0}},transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vs:'attribute vec4 aF,aG;attribute vec2 aR;varying vec3 vP,vN;varying vec4 vF,vG;varying vec2 vR;void main(){vP=position;vN=normal;vF=aF;vG=aG;vR=aR;vec3 e=uCam-position;float r=length(e);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);vec4 b=projectionMatrix*viewMatrix*vec4(position+e/r*min(.18+r*.008,r*.06),1.);gl_Position.z=b.z/b.w*gl_Position.w;}'   // a little nearer for the depth test only, so that no ripple of the sea cuts through it
    ,
    // vF: metres behind the ski, metres to the side, how much of a wave, seconds old. vG: where the arm is, how strong all of it is, height of the arm, the turn (-1 to 1)
    fs:`varying vec3 vP,vN;varying vec4 vF,vG;varying vec2 vR;uniform float uWay;float rise(float a,float b,float x){return smoothstep(a,b,x);}
void main(){float d=vF.x,q=vF.y,w=vF.z,age=vF.w,c=vG.x,on=vG.y,a=abs(q),sd=q<0.?-1.:1.,run=uWay-d,px=length(uCam-vP);if(on<.01)discard;
vec3 V=normalize(uCam-vP),side=vec3(vR.x,0.,vR.y),along=vec3(vR.y,0.,-vR.x);
vec2 u1=vec2(run*.80,q*1.1)/3.1,u2=vec2(run*.50,q*.80)/2.6,u3=vec2(run*.23,q*.40+.3)/1.7;float l1=texture(tLight,u1).b,l2=texture(tClouds,u2).b,l3=texture(tLight,u3).b,lace=l1*.45+l2*.40+l3*.25,big=texture(tClouds,vec2(run*.045,q*.11+.37)).g;
// the feathers: short waves across the arm, longer the older they are; between the arms they thin out
float in_=c-a,ln=1.25+.085*age,ph=6.2832*(in_*.86+run*.42)/ln+big*2.4,feath=rise(-1.1,.1,in_)*exp(-max(in_,0.)/(1.5+.16*age))*rise(5.,13.,d)*(.55+.9*big),k=6.2832/ln*.085*feath*clamp(vG.z/.12,.0,1.25)/(1.+px*.012);
vec3 N=normalize(vN+cos(ph)*k*2.2*(side*sd*.86-along*.42)+vec3(l1-.5,0.,l3-.5)*.34/(1.+px*.05));float nv=max(dot(N,V),.03);vec3 sun=uSunC*cloudShade(vP.xz);
// white water: dense behind the jet, then lace; the arms' lips break while they are young, and more on the outside of a turn
float band=.34+.62*pow(max(age,0.),.3333),core=rise(band*1.25,band*.30,a),hard=exp(-age/${WAKE.lace.toFixed(1)}),turn=clamp(1.+vG.w*sd,.35,2.);
float trail=core*(.52+.62*exp(-age/1.7))*mix(hard,1.,.0)*1.08,lip=exp(-pow((a-c+.10)/(.22+.02*age),2.))*exp(-age/(2.3+1.5*turn))*rise(.5,3.,d)*min(1.,.55+.45*turn)*rise(.03,.12,vG.z),crumb=exp(-pow((a-c+.25)/.8,2.))*exp(-age/11.)*rise(.40,.62,big)*rise(.35,.95,sin(ph))*.74;
float fo=max(max(trail,lip*.92),crumb),white=rise(1.02-fo*.95,1.42-fo*.80,lace+.18)*rise(.015,.10,fo);
// the finest bubbles: a pale band that the lagoon shines through
float milk=rise(band*1.7,band*.2,a)*exp(-age/${WAKE.milk.toFixed(1)})*(.45+.75*big)*rise(.3,3.,d);
float back=pow(max(dot(-V,normalize(vec3(uSun.x,.2,uSun.z))),0.),2.);vec3 glass=vec3(.012,.30,.30)*(sun*(.42+.55*back)+uAmb*.9)*mix(.55,1.25,smoothstep(.2,1.,N.y*N.y))+env(reflect(-V,N),1.5)*(.03+.75*pow(1.-nv,4.))+sun*pow(max(dot(N,normalize(V+uSun)),0.),180.)*1.6;
vec3 foam=whiteWater(uAmb*.9+sun*(.40+.42*max(dot(N,uSun),0.)),vP.xz-uCam.xz),pale=vec3(.20,.62,.60)*(uAmb*.9+sun*.78);
float wave=max(rise(.03,.42,w)*.74,min(.5,abs(cos(ph))*k*3.2)),slick=core*.16*rise(2.,6.,age)*exp(-age/20.);vec3 col=glass;float al=max(wave,slick);
float am=milk*.38;col=mix(col,pale,am/max(am+al*(1.-am),.001));al=am+al*(1.-am);col=mix(col,foam,white);al=max(al,white*.95);
al*=on*rise(0.,1.1,d);vec3 e=vec3(0.);
// at night the plankton in it glows: a flash behind the jet and along the arms, then threads that fade
if(uNight>.01){float th=threads(vP.xz),flash=exp(-age/.55),after=exp(-age/2.6),mid=exp(-pow(a/(band*1.1),2.)),arm=exp(-pow((a-c)/(.30+.05*age),2.))*rise(.03,.14,vG.z),g=mid*(flash*(.50+1.0*th)+after*(.14+1.15*th))+arm*(.18+.95*th)*exp(-age/3.)+rise(band*3.,0.,a)*after*.04;e=(plankton(g)+uNight*uGlow*vec3(.10,.42,.85)*sparks(vP.xz,px*.0012,after*max(mid,arm)*(.12+.30*th))*max(mid,arm)*sat(after*2.))*on*rise(0.,1.1,d);al*=1.-.65*uNight;}
if(al+e.b<.008)discard;gl_FragColor=vec4(finish(haze(col,vP))*al+(e.b>0.?finish(haze(e,vP)):e),al);}`,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));m.name='Kite_wake';m.frustumCulled=false;m.renderOrder=2.5;m.visible=false;ctx.scene.add(m);
  const track=createTrack();let who=null,now=0;
  return{mesh:m,track,hide(){m.visible=false;track.clear();who=null},
    /** s: the ski. tow: true while it pulls somebody; then the first metres are the very wave that wakeboard.js lets him jump from */
    update(s,dt,{tow=false}={}){const v=abs(s.u),o=ctx.org,sea=ctx.m.sea.height;if(who!==s){track.clear();who=s}now+=dt;const X0=s.X-sin(s.h)*1.7,Z0=s.Z+cos(s.h)*1.7,turn=clamp((s.turn||0)*v*.09,-1,1);
      if(v>1.2)track.add(X0,Z0,s.h,now,v,turn,(s.air||0)<.05);else track.list.length&&track.add(track.list.at(-1).X,track.list.at(-1).Z,s.h,now,0,0,false);m.visible=track.list.length>2;if(!m.visible)return;m.material.uniforms.uWay.value=track.way+hypot(X0-track.list.at(-1).X,Z0-track.list.at(-1).Z);
      track.walk(X0,Z0,s.h,now,v,turn,DIST,(n,e,d)=>{const age=max(0,now-e.t),rx=cos(e.h),rz=sin(e.h),c=tow?max(crestAt(d),mix(crestAt(d),armAt(age),sst(18,60,d))):armAt(age),near=tow?1-sst(18,40,d):0,H=mix(armHigh(age,d,e.v),highAt(d,e.v),near),end=(1-sst(WAKE.far*.55,WAKE.far*.97,d))*(1-sst(WAKE.secs*.6,WAKE.secs,age)),on=e.on*sst(1.2,3,e.v)*end,ys=[];
        const W=spread(COLS,c);for(let i=0;i<5;i++){const q=(i/2-1)*W;ys.push(sea(e.X+rx*q,e.Z+rz*q))}
        const wave=q=>{const a=abs(q),s=a>c?.80:.55,own=H*exp(-(((a-c)/s)**2))-.10*H*exp(-((q/(c*.6))**2)),y=near?mix(own,wakeAt(d,q,e.v),near):own;return y*e.on*mix(1,clamp(1+e.turn*Math.sign(q)*.6,.4,1.6),1-near)};
        for(let k=0;k<=COLS;k++){const q=spread(k,c),t=clamp((q/W+1)*2,0,3.999),i=t|0,y0=mix(ys[i],ys[i+1],t-i),w=wave(q),sl=(wave(q+.04)-wave(q-.04))/.08,nl=hypot(sl,1),j=n*(COLS+1)+k;
          P[j*3]=e.X+rx*q-o.X;P[j*3+1]=y0+max(-.02,w)+.05+d*.0004;P[j*3+2]=e.Z+rz*q-o.Z;N[j*3]=-sl*rx/nl;N[j*3+1]=1/nl;N[j*3+2]=-sl*rz/nl;
          F[j*4]=d;F[j*4+1]=q;F[j*4+2]=min(1,w/.40)*(k===0||k===COLS?0:1);F[j*4+3]=age;G[j*4]=c;G[j*4+1]=on*(k===0||k===COLS?0:1);G[j*4+2]=H;G[j*4+3]=e.turn;R[j*2]=rx;R[j*2+1]=rz}});
      for(const q of all)q.needsUpdate=true}}}
