// The player's body, for a camera that comes close: 36,000 triangles on the same nineteen bones as the others (kitesurfers.js moves them), a photographed skin, and over it a T-shirt, board shorts, a waist harness
// with webbing, spreader bar and hook, short hair, sunglasses and a watch. Built by tools/build-hero.py from MakeHuman's CC0 body.
// aK: what it is, how much sky it sees, how far it is to the cloth's edge, and how far down the arm it lies (0 for all but the sleeves).
import * as THREE from './lib/three.module.min.js';
const LINE='float line_(float u){float w=max(fwidth(u),.001),d=abs(fract(u+.5)-.5);return (1.-smoothstep(.06,.06+w,d))*clamp(.5/w,0.,1.);}';
const WEAR=/*glsl*/`{
  float k=floor(vK.x*255.+.5),e=(vK.z*255.-128.)*.06/127.;vec3 o=vO,c=vec3(.5);float x=abs(o.x),px=length(fwidth(o));if(e<0.)discard;
  if(uJet>.5&&(k>2.5&&k<4.5||k>10.5&&k<11.5))discard;   // no harness on the jet ski
  if(uIn>.5&&(k>4.5&&k<8.5||k<.5&&o.y>1.44&&x<.16))discard;   // his own head is not in his way
  float wet=smoothstep(.9,.35,o.y),fine=smoothstep(.0022,.0006,px);s.ao=vK.y;
  const vec3 CORAL=vec3(.86,.105,.030),LAGOON=vec3(.010,.42,.44),IVORY=vec3(.80,.78,.70);
  if(k<.5){c=texture(tSkin,vU).rgb;float g=dot(c,vec3(.3,.6,.1));float hand=smoothstep(.37,.46,x)*step(o.y,1.25)*step(.8,o.y);c*=vec3(.76,.69,.64);const vec3 EVEN=vec3(.255,.130,.077);c=mix(c,EVEN,.72*max(smoothstep(.24,.30,x)*step(.8,o.y)*(1.-.5*smoothstep(.42,.47,x)),smoothstep(.02,-.02,o.z)*step(1.42,o.y)*step(o.y,1.66)));c=mix(c,vec3(.016,.012,.010),smoothstep(1.60,1.655,o.y)*smoothstep(.0,-.03,o.z)*step(x,.07));if(o.y>1.655&&x<.03&&o.z<.09||o.y>1.728)c=min(c,vec3(.016,.012,.010));
    c*=mix(1.,clamp(.62+g*2.6,.7,1.12),hand);   // the lines of the hand, a little deeper
    s.rough=mix(mix(.52,.36,wet),.42,hand);s.spec=.04;if(o.y>1.64&&o.z<.09||o.y>1.728){s.rough=.95;s.spec=0.;}s.trans=c*vec3(.18,.05,.03);
    vec3 q=o*900.;s.bend=fine*.06*vec3(sin(q.x+sin(q.y*.7)),sin(q.y*1.1+sin(q.z)),sin(q.z*.9+sin(q.x*1.3)));}
  else if(k<1.5){   // the T-shirt: navy cotton, a ribbed collar, hems sewn twice, a small badge of waves on the chest (his own mark, no maker's)
    float al=vK.w,arm=step(.002,al);c=vec3(.0165,.030,.058);s.rough=.92;s.spec=.008;
    float f=sin(o.y*47.+sin(o.x*21.+o.z*9.)*2.4)*sin(o.x*23.+o.z*27.+o.y*8.);s.bend=vec3(.10,.10,.08)*f+fine*.05*vec3(sin(o.x*3600.),sin(o.y*3600.),sin(o.z*3600.));c*=.95+.07*f;c*=.95+.05*sin(dot(o,vec3(2100.,1900.,1700.)))*fine;
    bool neck=o.y>1.40&&x<.12&&arm<.5;if(neck&&e<.020){c*=.86+.14*sin(atan(o.x,o.z)*150.)*fine;if(e>.0175)c*=.55;}
    if(!neck){float st=min(abs(e-.017),abs(e-.021));if(st<.0009&&fract(dot(o,vec3(170.,170.,0.)))<.7)c=c*1.7+.006;if(e<.019)c*=.94;}
    vec2 w=vec2(o.x-.082,o.y-1.318)/vec2(.027,.034);if(o.z>0.&&arm<.5&&max(abs(w.x),abs(w.y))<1.){vec2 q=w*.5+.5;
      if(max(abs(w.x),abs(w.y)*1.02)>.93)c=vec3(.74,.72,.66);
      else if(q.y<.24){c=vec3(.0165,.030,.058);float u=(q.x-.12)*5.26,v=(q.y-.06)/.14;int n=int(floor(u));vec2 g=vec2(fract(u)/.78,v);if(u>0.&&u<4.&&g.x<1.&&g.y>0.&&g.y<1.){bool on=n==0?g.x<.28||abs(abs(g.y-.5)*1.5+.10-g.x)<.20:n==1?abs(g.x-.5)<.16:n==2?abs(g.x-.5)<.16||g.y>.76:g.x<.28||g.y>.78||g.y<.22||abs(g.y-.5)<.11;if(on)c=vec3(.74,.72,.66);}}
      else{float h=(q.y-.24)/.76;c=mix(vec3(.62,.50,.27),vec3(.16,.40,.56),smoothstep(.45,.95,h));for(int i=0;i<3;i++){float l=.20+.25*float(i),t=q.x*1.25-.1*float(i),cr=l+.20*exp(-pow((t-.30)/.20,2.))-.06*t;if(h<cr&&h>cr-.17*(1.-.8*q.x))c=vec3(.012,.020,.038);else if(h<cr+.03&&h>cr)c=vec3(.76,.72,.62);}}}
    if(e<.004)c*=.7;}
  else if(k<2.5){   // the shorts: bands of light blue, between them navy fields with fans of fine curved stripes, the two legs unlike each other
    const vec3 SKY=vec3(.18,.44,.60),NAVY=vec3(.012,.016,.036),ROSE=vec3(.60,.27,.42),PALE=vec3(.76,.74,.72);
    float side=sign(o.x),a=atan((x-.095)*1.,abs(o.z)+.001)*.085+.13,y=o.y;bool L=o.x>0.;float z=o.z>0.?0.:.035;   // a: metres from the inside of the leg to its outer seam
    c=SKY;float t0=.898,t1=L?.775:.765,t2=t1-.050,t3=.528+.052,ed=1.;
    if(y<t0&&y>t1){vec2 q=L?vec2(a-.0+z,y-t1+.02):vec2(.29-a+z,y-t1+.05);float r=length(q*vec2(1.,.92));if(L){c=NAVY;if(r>.165){float u=(r-.165)/.0125;c=u<.6?PALE:u<2.6?SKY:mix(PALE,ROSE,step(.62,fract(u))*.75);c=mix(c,NAVY,line_(u)*step(2.6,u)*.8);}}
      else{c=NAVY;if(r<.135){float u=(.135-r)/.011;c=mix(PALE,ROSE,step(.5,fract(u))*smoothstep(6.,1.,u)*.9+.1);c=mix(c,NAVY,line_(u)*.8);}}}
    else if(y<t2&&y>t3){c=NAVY;if(!L){float r=length(vec2(.27-a+z,y-t3+.01));if(r<.19){float u=(.19-r)/.0115;c=u<.5?PALE:u<2.4?SKY:mix(PALE,ROSE,step(.55,fract(u))*.7);c=mix(c,NAVY,line_(u)*step(2.4,u)*.8);}}}
    ed=min(min(abs(y-t0),abs(y-t1)),min(abs(y-t2),abs(y-t3)));if(ed<.0022)c=PALE;
    float sm=min(abs(x-.004),abs(o.z+.004)+step(x,.10));if(sm<.0012)c*=.6;if(e<.018&&e>.016)c*=.75;
    float f=sin(o.y*41.+sin(o.x*31.+o.z*17.)*2.)*sin(atan(o.z,x-.10)*5.+o.y*13.);s.bend=vec3(.12,.08,.12)*f+fine*.04*vec3(sin(o.x*3000.),sin(o.y*3000.),0.);c*=.95+.07*f;s.rough=mix(.70,.42,wet);s.spec=.035;if(e<.003)c*=.7;}
  else if(k<3.5){   // the harness: a moulded shell, bound at its edges, stitched in panels
    c=vec3(.020,.022,.026);float t=vU.x*6.2832,back=.5-.5*cos(t),v=vU.y;s.rough=.62;float edge=min(v,1.-v);if(dot(vU,vU)>1e-6&&edge<.085){c=vec3(.052,.056,.062);s.rough=.8;s.bend=vec3(0.,(v<.5?-1.:1.)*.5*smoothstep(.05,.0,edge),0.);if(abs(edge-.07)<.012&&fract(vU.x*150.)<.6)c=vec3(.10);}
    float line=min(abs(fract(vU.x*9.)-.5)*.38,abs(v-.5-.20*cos(t*2.))*.30);if(edge>.085){c*=1.-.5*smoothstep(.007,.003,line);s.bend=vec3(0.,.35*smoothstep(.022,.0,line)*sign(v-.5-.20*cos(t*2.)),0.);if(line>.02&&back>.3)c*=.86+.14*step(.5,fract(o.y*160.+vU.x*60.))*fine;}
    if(back>.93&&abs(v-.60)<.13&&abs(vU.x-.5)<.050){vec2 w=vec2((vU.x-.5)*62.,(v-.60)*8.);if(abs(w.y-.4*sin(w.x))<.26+.1*cos(w.x)||abs(w.y+.75-.3*sin(w.x))<.14&&abs(w.x)<2.)c=CORAL;}
    if(vU.x<.001&&vU.y<.001)c=vec3(.03);}
  else if(k<4.5){c=vec3(.40,.41,.43);s.rough=.20+.10*sin(o.x*2400.)*fine;s.spec=.55;}
  else if(k<6.5){c=vec3(.010,.011,.013);s.rough=.08;s.spec=.12;}
  else if(k<7.5)c=vec3(.6);
  else if(k<8.5){vec4 h=texture(tHair,vU);if(x<.022&&o.y>1.63&&o.z<.105)h=vec4(max(h.r,.36),1.,0.,1.);if(h.g<.42)discard;c=vec3(.020,.0145,.011)*(.25+h.r*2.);s.rough=.88;s.spec=.0;float st=sin(atan(o.x,o.z-.02)*90.+sin(o.y*70.)*1.5+h.r*14.);c*=1.+.35*st*fine;s.bend=vec3(.9,.5,.7)*(h.r-.42)+vec3(.18*st,0.,-.18*st)*fine;s.ao=min(s.ao*1.2,1.)*(.55+.45*smoothstep(.40,.9,h.g));}
  else if(k<9.5){c=vec3(.020,.021,.024);s.rough=.6;if(abs(vU.y-.5)<.18&&abs(fract(vU.x*26.)-.5)<.16)c*=.3;}
  else if(k<10.5){vec2 q=(vU-.5)*50.;float r=max(abs(q.x),abs(q.y)),d=length(q);c=vec3(.05,.052,.058);s.rough=.25;s.spec=.30;
    if(r<14.6&&d<17.){c=vec3(.006,.010,.014);s.rough=.05;s.spec=.06;float a=atan(q.x,q.y);if(d>10.6&&d<12.6&&abs(fract(a*12./6.2832+.5)-.5)<.10)c=vec3(.7);
      if(abs(q.y-1.)<2.6&&abs(q.x)<8.){float ch=floor((q.x+8.)/3.2);vec2 u=vec2(fract((q.x+8.)/3.2),(q.y+1.6)/5.2);bool on=u.x>.14&&u.x<.80&&(u.x<.30||u.x>.64||u.y<.14||u.y>.86||abs(u.y-.5)<.07);if(ch==2.)on=abs(u.x-.5)<.13&&abs(abs(u.y-.5)-.22)<.09;if(ch==0.||ch==4.)on=on&&u.x>.62;if(on)c=vec3(.10,.75,.72);}
      if(abs(q.y+5.6)<.8&&q.x>-7.&&q.x<3.5)c=vec3(.85,.16,.05);}}
  else if(k>11.5){if(uIn<.5)discard;c=vec3(.004,.007,.013);s.rough=1.;s.spec=0.;}
  else{c=vec3(.030,.032,.036);s.rough=.75;float a=abs(vU.y-.5);if(a>.34&&a<.42)c=CORAL*.8;s.bend=fine*vec3(0.,.25*sin(vU.x*420.),0.);c*=.8+.2*sin(vU.x*420.)*fine;}
  s.alb=mix(c,c*.70,wet*(k<.5?.35:k<2.5?.8:0.));if(!gl_FrontFacing&&k<7.5)s.alb*=uIn>.5?.6:.45;}`;
export async function loadHero(ctx,SKIN,uB){
  const[H,b,skin,hair]=await Promise.all([ctx.json('hero.json'),ctx.bin('hero.bin'),ctx.tex('skin.webp'),ctx.tex('hair.webp')]),g=new THREE.BufferGeometry(),n=H.n,A=(k,a,z,f)=>g.setAttribute(k,new THREE.BufferAttribute(a,z,f));
  A('position',Float32Array.from(new Int16Array(b,H.p,n*3),v=>v/32767*H.s),3);A('normal',new Int8Array(b,H.nr,n*3),3,true);A('uv',new Uint16Array(b,H.uv,n*2),2,true);A('aB',new Uint8Array(b,H.b,n*4),4,false);A('aW',new Uint8Array(b,H.w,n*4),4,true);A('aK',new Uint8Array(b,H.k,n*4),4,true);g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,H.x,H.i),1));
  hair.colorSpace=THREE.NoColorSpace;const m=new THREE.Mesh(g,ctx.std({double:true,uniforms:{uB:{value:uB},tSkin:{value:skin},tHair:{value:hair},uIn:{value:0},uJet:{value:0}},vhead:'attribute vec4 aB,aW,aK;uniform vec4 uB[57];varying vec4 vK;varying vec2 vU;',vobj:SKIN,vtx:'vK=aK;vU=uv;',fhead:'uniform sampler2D tSkin,tHair;uniform float uIn,uJet;varying vec4 vK;varying vec2 vU;'+LINE,srf:WEAR}));
  m.name='Kite_player';m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;m.userData.H=H;ctx.scene.add(m);ctx.flag(m,{cast:true});return m}
