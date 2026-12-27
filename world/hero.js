// The player's body, for a camera that comes close: 36,000 triangles on the same nineteen bones as the others (kitesurfers.js moves them), a photographed skin, and over it a long suit, a waist harness
// with webbing, spreader bar and hook, short hair (or a helmet), sunglasses and a watch. Built by tools/build-hero.py from MakeHuman's CC0 body.
// aK: what it is, how much sky it sees, how far it is to the cloth's edge, and how far down the arm it lies (0 for all but the sleeves).
import * as THREE from './lib/three.module.min.js';
const WEAR=/*glsl*/`{
  float k=floor(vK.x*255.+.5),e=(vK.z*255.-128.)*.06/127.;vec3 o=vO,c=vec3(.5);float x=abs(o.x),px=length(fwidth(o));if(e<0.)discard;
  if(k>4.5&&k<5.5?uHelm<.5:k>7.5&&k<8.5&&uHelm>.5)discard;
  if(uIn>.5&&(k>4.5&&k<8.5||k<.5&&o.y>1.44&&x<.16))discard;   // his own head is not in his way
  float wet=smoothstep(.9,.35,o.y),fine=smoothstep(.0022,.0006,px);s.ao=vK.y;
  const vec3 CORAL=vec3(.86,.105,.030),LAGOON=vec3(.010,.42,.44),IVORY=vec3(.80,.78,.70);
  if(k<.5){c=texture(tSkin,vU).rgb;float g=dot(c,vec3(.3,.6,.1));bool hand=x>.40&&o.y<1.2&&o.y>.8;c*=vec3(.76,.69,.64);if(o.y>1.62&&x<.03&&o.z<.09)c=min(c,vec3(.016,.012,.010));
    if(hand)c*=clamp(.62+g*2.6,.7,1.12);   // the lines of the hand, a little deeper
    s.rough=hand?.42:mix(.50,.30,wet);s.spec=.04;s.trans=c*vec3(.18,.05,.03);
    vec3 q=o*900.;s.bend=fine*.06*vec3(sin(q.x+sin(q.y*.7)),sin(q.y*1.1+sin(q.z)),sin(q.z*.9+sin(q.x*1.3)));}
  else if(k<1.5){   // the suit: graphite neoprene, navy panels under the arms and inside the legs, a coral band over the shoulders. Left sleeve coral, right sleeve lagoon, like the ends of his bar
    float al=vK.w,arm=step(.002,al),seam=1.;vec3 base=vec3(.017,.020,.026),navy=vec3(.010,.034,.085);c=base;s.rough=mix(.72,.48,wet);s.spec=.04;
    if(arm<.5&&o.y>.93){float side=x-.112-(o.y-1.2)*.15,yoke=o.y-1.372-x*.13+.03*step(o.z,0.);if(side>0.)c=navy;seam=min(seam,abs(side));
      if(abs(yoke)<.0085)c=CORAL;seam=min(seam,abs(abs(yoke)-.0125));
      if(o.z<0.)seam=min(seam,max(x,1.30-o.y));
      vec2 w=vec2((o.x-.075)*26.,(o.y-1.312)*40.);if(o.z>0.&&abs(w.x)<1.&&abs(w.y-.35*sin(w.x*3.1416))<.17+.1*cos(w.x*1.5)||o.z>0.&&abs(w.x-.15)<.62&&abs(w.y+.62-.30*sin(w.x*3.1416))<.13)c=IVORY;}
    else if(arm>.5){vec3 main=o.x>0.?CORAL:LAGOON;float p=al-.30;
      if(abs(p)<.085){c=main;float q=abs(p)-.058;if(q>0.){   // edged like Maldivian lacquer: yellow lines on black, small red leaves between them
          c=vec3(.012);float a=atan(o.z-.02,o.y-1.30)*13.,r=q/.027;if(r<.16||r>.84)c=vec3(.74,.40,.03);else{float l=abs(fract(a/3.1416)-.5)*2.;if(abs(r-.5)*2.<.75*(1.-l*l))c=vec3(.62,.022,.012);}}}
      seam=min(seam,abs(abs(p)-.089)*.48);if(al>.90)c=base*1.5;seam=min(seam,abs(al-.90)*.48);
      float el=al-.50;if(abs(el)<.07&&abs(fract(al*90.)-.5)<.22)c*=.7;}
    else{float side=x-.150-(o.y-.60)*.04,in_=.055+(.93-o.y)*.10-x;if(o.z<.0&&o.y>.62)c=mix(c,navy,.0);if(in_>0.)c=navy;seam=min(seam,abs(in_));
      float st=abs(o.z-.006-(.80-o.y)*.10);if(x>.12&&o.y>.52&&o.y<.90){if(st<.006)c=CORAL;seam=min(seam,abs(st-.0095));}
      float kn=length(vec2((x-.165)*1.0,(o.y-.485)*.62));if(o.z>.03&&kn<.052){c=base*1.7;if(abs(fract(o.y*95.)-.5)<.2)c*=.55;}if(o.z>.03)seam=min(seam,abs(kn-.054));
      if(o.y<.185)c=base*1.5;seam=min(seam,abs(o.y-.185));}
    float thread=smoothstep(.0022,.0010,seam);c=mix(c,c*.35+vec3(.012),thread*.8);if(seam<.0030&&seam>.0012&&fine>.2)c+=vec3(.03)*step(.5,fract(dot(o,vec3(160.))));
    float f=sin(o.y*58.+sin(o.x*23.+o.z*11.)*2.6)*sin(o.x*27.+o.z*31.+o.y*9.),jt=arm>.5?exp(-pow((al-.50)/.10,2.)):max(exp(-pow((o.y-.49)/.09,2.)),max(exp(-pow((o.y-.90)/.07,2.)),.6*exp(-pow((o.y-1.24)/.07,2.))));
    vec3 ax=arm>.5?normalize(vec3(sign(o.x)*.62,-.72,.3)):vec3(0.,1.,0.);float l=dot(o,ax);s.bend=ax*(.28*jt*sin(l*210.+sin(atan(o.z,o.x-sign(o.x)*.15)*2.)*2.2))+vec3(.05*f,.07*f,.04*f)+fine*.05*vec3(sin(o.y*4200.),sin(o.x*4200.),sin(o.z*4200.));
    c*=.94+.06*sin(dot(o,vec3(2100.,1900.,1700.)))*fine;if(e<.012){c*=.75;s.bend+=vec3(0.,.3*smoothstep(.004,.0,e),0.);}}
  else if(k<3.5){   // the harness: a moulded shell, bound at its edges, stitched in panels
    c=vec3(.020,.022,.026);float t=vU.x*6.2832,back=.5-.5*cos(t),v=vU.y;s.rough=.62;float edge=min(v,1.-v);if(dot(vU,vU)>1e-6&&edge<.085){c=vec3(.052,.056,.062);s.rough=.8;s.bend=vec3(0.,(v<.5?-1.:1.)*.5*smoothstep(.05,.0,edge),0.);if(abs(edge-.07)<.012&&fract(vU.x*150.)<.6)c=vec3(.10);}
    float line=min(abs(fract(vU.x*9.)-.5)*.38,abs(v-.5-.20*cos(t*2.))*.30);if(edge>.085){c*=1.-.5*smoothstep(.007,.003,line);s.bend=vec3(0.,.35*smoothstep(.022,.0,line)*sign(v-.5-.20*cos(t*2.)),0.);if(line>.02&&back>.3)c*=.86+.14*step(.5,fract(o.y*160.+vU.x*60.))*fine;}
    if(back>.93&&abs(v-.60)<.13&&abs(vU.x-.5)<.050){vec2 w=vec2((vU.x-.5)*62.,(v-.60)*8.);if(abs(w.y-.4*sin(w.x))<.26+.1*cos(w.x)||abs(w.y+.75-.3*sin(w.x))<.14&&abs(w.x)<2.)c=CORAL;}
    if(vU.x<.001&&vU.y<.001)c=vec3(.03);}
  else if(k<4.5){c=vec3(.40,.41,.43);s.rough=.20+.10*sin(o.x*2400.)*fine;s.spec=.55;}
  else if(k<5.5){c=vec3(.030,.034,.042);if(e<.010)c=vec3(.015);float v=length(vec2(abs(o.x)-.035,(o.z-.03)*.45));if(o.y>1.72&&v<.010)c=vec3(.004);float st=abs(abs(o.x)-.030);if(st<.0045&&e>.012)c=CORAL;s.rough=.34;s.spec=.05;}
  else if(k<6.5){c=vec3(.010,.011,.013);s.rough=.08;s.spec=.12;}
  else if(k<7.5)c=vec3(.6);
  else if(k<8.5){vec4 h=texture(tHair,vU);if(x<.022&&o.y>1.63&&o.z<.105)h=vec4(max(h.r,.36),1.,0.,1.);if(h.g<.42)discard;c=vec3(.020,.0145,.011)*(.25+h.r*2.);s.rough=.88;s.spec=.0;float st=sin(atan(o.x,o.z-.02)*90.+sin(o.y*70.)*1.5+h.r*14.);c*=1.+.35*st*fine;s.bend=vec3(.9,.5,.7)*(h.r-.42)+vec3(.18*st,0.,-.18*st)*fine;s.ao=min(s.ao*1.2,1.)*(.55+.45*smoothstep(.40,.9,h.g));}
  else if(k<9.5){c=vec3(.020,.021,.024);s.rough=.6;if(abs(vU.y-.5)<.18&&abs(fract(vU.x*26.)-.5)<.16)c*=.3;}
  else if(k<10.5){vec2 q=(vU-.5)*50.;float r=max(abs(q.x),abs(q.y)),d=length(q);c=vec3(.05,.052,.058);s.rough=.25;s.spec=.30;
    if(r<14.6&&d<17.){c=vec3(.006,.010,.014);s.rough=.05;s.spec=.06;float a=atan(q.x,q.y);if(d>10.6&&d<12.6&&abs(fract(a*12./6.2832+.5)-.5)<.10)c=vec3(.7);
      if(abs(q.y-1.)<2.6&&abs(q.x)<8.){float ch=floor((q.x+8.)/3.2);vec2 u=vec2(fract((q.x+8.)/3.2),(q.y+1.6)/5.2);bool on=u.x>.14&&u.x<.80&&(u.x<.30||u.x>.64||u.y<.14||u.y>.86||abs(u.y-.5)<.07);if(ch==2.)on=abs(u.x-.5)<.13&&abs(abs(u.y-.5)-.22)<.09;if(ch==0.||ch==4.)on=on&&u.x>.62;if(on)c=vec3(.10,.75,.72);}
      if(abs(q.y+5.6)<.8&&q.x>-7.&&q.x<3.5)c=vec3(.85,.16,.05);}}
  else{c=vec3(.030,.032,.036);s.rough=.75;float a=abs(vU.y-.5);if(a>.34&&a<.42)c=CORAL*.8;s.bend=fine*vec3(0.,.25*sin(vU.x*420.),0.);c*=.8+.2*sin(vU.x*420.)*fine;}
  s.alb=mix(c,c*.70,wet*(k<.5?.35:k<1.5?1.:0.));if(!gl_FrontFacing&&k<7.5)s.alb*=uIn>.5?.8:.45;}`;
export async function loadHero(ctx,SKIN,uB){
  const[H,b,skin,hair]=await Promise.all([ctx.json('hero.json'),ctx.bin('hero.bin'),ctx.tex('skin.webp'),ctx.tex('hair.webp')]),g=new THREE.BufferGeometry(),n=H.n,A=(k,a,z,f)=>g.setAttribute(k,new THREE.BufferAttribute(a,z,f));
  A('position',Float32Array.from(new Int16Array(b,H.p,n*3),v=>v/32767*H.s),3);A('normal',new Int8Array(b,H.nr,n*3),3,true);A('uv',new Uint16Array(b,H.uv,n*2),2,true);A('aB',new Uint8Array(b,H.b,n*4),4,false);A('aW',new Uint8Array(b,H.w,n*4),4,true);A('aK',new Uint8Array(b,H.k,n*4),4,true);g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,H.x,H.i),1));
  hair.colorSpace=THREE.NoColorSpace;const m=new THREE.Mesh(g,ctx.std({double:true,uniforms:{uB:{value:uB},tSkin:{value:skin},tHair:{value:hair},uIn:{value:0},uHelm:{value:0}},vhead:'attribute vec4 aB,aW,aK;uniform vec4 uB[57];varying vec4 vK;varying vec2 vU;',vobj:SKIN,vtx:'vK=aK;vU=uv;',fhead:'uniform sampler2D tSkin,tHair;uniform float uIn,uHelm;varying vec4 vK;varying vec2 vU;',srf:WEAR}));
  m.name='Kite_player';m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;m.userData.H=H;ctx.scene.add(m);ctx.flag(m,{cast:true});return m}
