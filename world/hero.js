// The player's body, for a camera that comes close: 31,000 triangles on the same nineteen bones as the others (kitesurfers.js moves them), a photographed skin, and over it a rash guard, board shorts,
// a harness with its spreader bar and hook, a helmet and sunglasses. Built by tools/build-hero.py from MakeHuman's CC0 body. aK: what it is, how much sky it sees, and how far it is to the cloth's edge.
import * as THREE from './lib/three.module.min.js';
const WEAR=/*glsl*/`{
  float k=floor(vK.x*255.+.5),e=(vK.z*255.-128.)*.06/127.;vec3 o=vO,c;float x=abs(o.x);if(e<0.)discard;
  if(uIn>.5&&(k>4.5||k<.5&&o.y>1.46&&x<.14||k>.5&&k<1.5&&o.y>1.445&&x<.10))discard;   // his own head is not in his way
  float wet=smoothstep(.75,.35,o.y)*step(k,2.5);s.ao=vK.y;
  if(k<.5){c=texture(tSkin,vU).rgb*vec3(.80,.72,.66);s.rough=mix(.52,.30,wet);s.spec=.04;s.trans=c*vec3(.16,.05,.03);
    vec3 q=o*900.;s.bend=.05*vec3(sin(q.x+sin(q.y*.7)),sin(q.y*1.1+sin(q.z)),sin(q.z*.9+sin(q.x*1.3)));}
  else if(k<1.5){   // lycra: white with blue sleeves and sides, teal piping, a collar and seams
    bool sleeve=x>.205&&o.y>.95||x>.183&&o.y>1.24;float side=x-.112-(o.y-1.2)*.15;c=sleeve||side>0.?vec3(.018,.17,.47):vec3(.80,.82,.82);
    if(!sleeve&&abs(side)<.0035)c=vec3(.03,.46,.48);float yoke=abs(o.y-1.372-x*.12);if(!sleeve&&yoke<.004)c=vec3(.03,.46,.48);
    if(!sleeve&&o.z>0.&&length(vec2(o.x-.07,(o.y-1.30)*1.7))<.030&&sin((o.y-1.30)*420.+o.x*60.)>-.2)c=vec3(.02,.22,.52);
    float f=sin(o.y*58.+sin(o.x*23.+o.z*11.)*2.6)*sin(o.x*27.+o.z*31.+o.y*9.),g=sin(o.y*131.+o.x*47.+sin(o.z*60.)*2.);s.bend=vec3(.10*f,.16*f+.05*g,.07*g);s.rough=.60;s.spec=.035;s.trans=c*.05;c*=.965+.035*sin(dot(o,vec3(2100.,1900.,1700.)));if(e<.012){c*=.80;if(abs(e-.010)<.0012)c*=.6;}}
  else if(k<2.5){   // board shorts: navy, a pale stripe down the side, a seam at the hem
    c=vec3(.012,.055,.19);float st=abs(o.z-.012)-.018;if(st<0.&&x>.13)c=vec3(.72,.76,.76);else if(st<.006&&x>.13)c=vec3(.03,.42,.46);
    float f=sin(o.y*46.+sin(o.x*19.+o.z*23.)*3.)*sin(atan(o.z,x-.12)*5.+o.y*13.);s.bend=vec3(.16*f,.12*f,.16*sin(o.y*31.+o.z*40.));s.rough=.72;s.spec=.03;c*=.94+.06*sin(o.x*1500.)*sin(o.y*1500.);if(e<.022&&abs(e-.020)<.0012)c*=.55;}
  else if(k<3.5){   // harness: padded, stitched in panels
    c=vec3(.020,.022,.025);float t=vU.x*6.2832,back=.5-.5*cos(t);s.rough=.66;if(vU.y<.09||vU.y>.91)c=vec3(.045,.050,.055);
    float line=min(abs(fract(vU.x*10.)-.5)*.35,abs(vU.y-.5-.22*cos(t*2.))*.30);if(line<.006)c*=.45;s.bend=vec3(0.,.25*smoothstep(.02,.0,line),0.);
    if(back>.93&&abs(vU.y-.55)<.16&&abs(vU.x-.5)<.052){float w=sin((vU.x-.5)*90.+cos((vU.y-.55)*14.)*2.);c=w>0.?vec3(.03,.45,.47):c;}
    if(vU.x<.001&&vU.y<.001)c=vec3(.03);}
  else if(k<4.5){c=vec3(.46,.47,.48);s.rough=.18;s.spec=.55;}
  else if(k<5.5){c=vec3(.82,.47,.055);if(e<.010)c=vec3(.03);float v=length(vec2(abs(o.x)-.035,(o.z-.03)*.45));if(o.y>1.72&&v<.010)c=vec3(.015);if(abs(o.x)<.013&&e>.010)c=vec3(.84,.85,.82);s.rough=.30;s.spec=.05;}
  else if(k<6.5){c=vec3(.010,.011,.013);s.rough=.08;s.spec=.12;}
  else c=vec3(.6);
  s.alb=mix(c,c*.62,wet*(k<.5?.25:1.));if(!gl_FrontFacing)s.alb*=.45;}`;
export async function loadHero(ctx,SKIN,uB){
  const[H,b,skin]=await Promise.all([ctx.json('hero.json'),ctx.bin('hero.bin'),ctx.tex('skin.webp')]),g=new THREE.BufferGeometry(),n=H.n,A=(k,a,z,f)=>g.setAttribute(k,new THREE.BufferAttribute(a,z,f));
  A('position',Float32Array.from(new Int16Array(b,H.p,n*3),v=>v/32767*H.s),3);A('normal',new Int8Array(b,H.nr,n*3),3,true);A('uv',new Uint16Array(b,H.uv,n*2),2,true);A('aB',new Uint8Array(b,H.b,n*4),4,false);A('aW',new Uint8Array(b,H.w,n*4),4,true);A('aK',new Uint8Array(b,H.k,n*4),4,true);g.setIndex(new THREE.BufferAttribute(new Uint16Array(b,H.x,H.i),1));
  const m=new THREE.Mesh(g,ctx.std({double:true,uniforms:{uB:{value:uB},tSkin:{value:skin},uIn:{value:0}},vhead:'attribute vec4 aB,aW,aK;uniform vec4 uB[57];varying vec4 vK;varying vec2 vU;',vobj:SKIN,vtx:'vK=aK;vU=uv;',fhead:'uniform sampler2D tSkin;uniform float uIn;varying vec4 vK;varying vec2 vU;',srf:WEAR}));
  m.name='Kite_player';m.frustumCulled=false;m.matrixAutoUpdate=false;m.visible=false;m.userData.H=H;ctx.scene.add(m);ctx.flag(m,{cast:true});return m}
