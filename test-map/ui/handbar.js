// The picture of the control bar: the one in his hands (world/player/bar.js) seen from where he looks, with the kite up the screen. The loop at the bottom, in his harness, is the safety release and a button of its own (index.html); the depower line runs up
// from it through the middle of the bar to the cleat with the depower trim, and from both ends the leaders with their floats go up to the kite. Nothing of it is stiff: the bar slides, tilts and swings after the hands as a thing with weight
// on lines, a little further than it should and back, and the lines point to where the kite is. `Swing` is the movement and knows nothing of the page. Test: node --test tests/handbar.test.mjs
const {sin,cos,PI,min,max,abs}=Math,mix=(a,b,t)=>a+(b-a)*t,clamp=(v,a=0,b=1)=>max(a,min(b,v));
/** sizes in pixels, the tilt in radians. half: from the middle of the bar to its end */
export const SHAPE={half:92,travel:78,aside:64,tilt:.66,lean:46};
export class Swing{
  constructor(){Object.assign(this,{s:.6,a:0,r:0,k:0,vs:0,va:0,vr:0,vk:0,t:0})}
  /** to: {sheet 0 out to 1 in, steer -1 to 1, aside -1 to 1, held: how many hands, kite: where it stands, -1 left to 1 right, pull 0 to 1.6, rough: how much the water shakes him, 0 to 1} */
  step(dt,to){dt=min(dt,.05);const n=max(1,Math.ceil(dt/.012)),h=dt/n,held=to.held||0;
    for(let i=0;i<n;i++){this.t+=h;const t=this.t,q=(to.rough||0),pull=to.pull||0,w=held?24:12,z=held?.62:.34,
      // hands never hold quite still: the sea comes through the board, the gusts through the lines
      bob=(sin(t*7.1)+.6*sin(t*11.3+1))*.010*q+sin(t*2.3)*.006*pull,roll=(sin(t*5.3+2)+.5*sin(t*8.9))*.022*q,sway=sin(t*1.7+1)*.03*(held?.5:1)+(to.kite||0)*.08*min(1,pull);
      const go=(p,v,goal,w,z)=>{this[v]+=((goal-this[p])*w*w-2*z*w*this[v])*h;this[p]+=this[v]*h};
      go('s','vs',clamp(to.sheet)+bob,w,z);go('a','va',(to.aside||0)+sway+(to.steer||0)*.22,w*.7,z);go('r','vr',(to.steer||0)+roll,w*.86,z*.9);go('k','vk',to.kite||0,6,.6)}
    return this}
}
const NS='http://www.w3.org/2000/svg',ORANGE='#f25c19',GREY='#8d9297',DARK='#17181a',SOFT='#2c3036';
const half=g=>{const x=v=>v*g,H=SHAPE.half;return`<rect x="${min(x(9),x(H-14))}" y="-5.6" width="${H-23}" height="11.2" rx="4.6" fill="url(#hbGrip)"/>
 ${[12,28,31.5,H-20].map((v,i)=>`<rect x="${x(v)-(i===0||i===3?2.4:1)}" y="-6" width="${i===0||i===3?4.8:2}" height="12" rx="1" fill="url(#hbOrange)"/>`).join('')}
 <path d="M${x(H-17)} -6.4C${x(H-6)} -7 ${x(H-3)} -12 ${x(H-2.4)} -19C${x(H)} -22 ${x(H+3)} -21 ${x(H+3.4)} -17C${x(H+4)} -7 ${x(H+4)} 5 ${x(H+2)} 14C${x(H)} 17 ${x(H-3)} 16 ${x(H-4)} 12C${x(H-6)} 7 ${x(H-10)} 6.4 ${x(H-17)} 6.4Z" fill="url(#hbOrange)"/>
 <circle cx="${x(H)}" cy="-18" r="2" fill="#5d6166"/>`};
const PICTURE=`<defs><linearGradient id="hbGrip" x2="0" y2="1"><stop stop-color="#54585e"/><stop offset=".3" stop-color="${SOFT}"/><stop offset="1" stop-color="#0b0c0d"/></linearGradient>
 <linearGradient id="hbOrange" x2="0" y2="1"><stop stop-color="#ff9a5e"/><stop offset=".4" stop-color="${ORANGE}"/><stop offset="1" stop-color="#b43c08"/></linearGradient>
 <linearGradient id="hbFloat" x2="1" y2="0"><stop stop-color="#ff9a5e"/><stop offset=".5" stop-color="${ORANGE}"/><stop offset="1" stop-color="#b43c08"/></linearGradient>
 <linearGradient id="hbFade" gradientUnits="userSpaceOnUse" x1="0" y1="-112" x2="0" y2="-52"><stop stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient>
 <mask id="hbMask" maskUnits="userSpaceOnUse" x="-260" y="-130" width="520" height="340"><rect x="-260" y="-130" width="520" height="340" fill="url(#hbFade)"/></mask></defs>
<g fill="none" stroke-linecap="round" mask="url(#hbMask)"><path data-p="mid" stroke="${GREY}" stroke-width="3.4"/><path data-p="mid2" stroke="#d9dee2" stroke-width="1" stroke-dasharray="3 3"/><path data-p="left" stroke="${ORANGE}" stroke-width="2.2"/><path data-p="right" stroke="${ORANGE}" stroke-width="2.2"/>
 <g data-p="cleat" stroke="none"><rect x="-7" y="-13" width="14" height="26" rx="6" fill="${DARK}"/><rect x="-10" y="-3" width="20" height="5" rx="2.5" fill="${GREY}"/><path data-p="tail" d="M8 4V12" fill="none" stroke="#c9ced2" stroke-width="2"/><g data-p="pull"><rect x="2" y="0" width="13" height="21" rx="6" fill="url(#hbOrange)"/><rect x="2" y="8" width="13" height="4" fill="#fff"/></g></g>
 ${['fl','fr'].map(k=>`<g data-p="${k}" stroke="none"><path d="M0-19C5-15 6-4 5 6C4 14 2 18 0 19C-2 18-4 14-5 6C-6-4-5-15 0-19Z" fill="url(#hbFloat)"/><path d="M-5.3 3H5.3V7H-5.3ZM-4.8 9.500H4.800V11H-4.800Z" fill="#fff"/></g>`).join('')}</g>
<g data-p="bar">${half(-1)}${half(1)}<rect x="-15" y="-8.500" width="30" height="17" rx="7" fill="url(#hbGrip)"/><rect x="-5.500" y="-13" width="11" height="26" rx="4" fill="${DARK}"/><path d="M-5.500-10.500H5.500M-5.500 10.500H5.500" stroke="${GREY}" stroke-width="2.200"/><circle cx="-10.500" r="1.700" fill="${GREY}"/><circle cx="10.500" r="1.700" fill="${GREY}"/></g>`;
/** draws into el, whose middle is the middle of the way of the bar. top: where the bar is when it is right out; travel: how far it comes down */
export function handBar(el){const svg=document.createElementNS(NS,'svg'),swing=new Swing();svg.setAttribute('class','hand-bar');svg.setAttribute('aria-hidden','true');svg.innerHTML=PICTURE;el.appendChild(svg);
  const p={};for(const e of svg.querySelectorAll('[data-p]'))p[e.dataset.p]=e;const f=v=>v.toFixed(1),at=(e,x,y,a=0)=>e.setAttribute('transform',`translate(${f(x)} ${f(y)}) rotate(${f(a*57.3)})`);
  const api={swing,step(dt,to,{top=34,travel=SHAPE.travel,slack=0,trim=0,turn=0}={}){const q=swing.step(dt,to),H=SHAPE.half*cos(turn),y=top+travel*q.s,x=q.a*SHAPE.aside,a=q.r*SHAPE.tilt,foot=top+travel+34,far=q.k*SHAPE.lean,UP=-124;
    // the bar rides on the depower line, which it pushes to its side: the line bends there
    p.mid.setAttribute('d',`M0 ${f(foot)}L${f(x)} ${f(y)}L${f(x*.6+far)} ${UP}`);p.mid2.setAttribute('d',p.mid.getAttribute('d'));at(p.bar,x,y,a);if(turn)p.bar.setAttribute('transform',p.bar.getAttribute('transform')+` scale(${(Math.abs(cos(turn))<.03?.03:cos(turn)).toFixed(3)} 1)`);   // spun round its line (twist.js): seen from behind it gets narrow and wide again
    
    const high=top-74,t=clamp((y-high)/(y-UP)),cx=mix(x,x*.6+far,t);at(p.cleat,cx,high,(x*.6+far-x)/(y-UP));
    // the trim: pulled down, the rope hangs further out of the cleat
    const out=6+trim*20;p.tail.setAttribute('d',`M8 4V${f(out+3)}`);at(p.pull,0,out);api.cleat=[cx,high];
    for(const g of[-1,1]){const ex=x+cos(a)*H*g+sin(a)*18,ey=y+sin(a)*H*g-cos(a)*18,tx=x*.6+far+g*H*.60,
      // the end that is let out hangs a little loose
      loose=clamp(slack+max(0,-g*q.r)*.55)*20,mx=(ex+tx)/2+g*loose,my=(ey+UP)/2+loose*.5;p[g<0?'left':'right'].setAttribute('d',`M${f(ex)} ${f(ey)}Q${f(mx)} ${f(my)} ${f(tx)} ${UP}`);
      const u=min(.6,34/(ey-UP)),i=1-u;at(p[g<0?'fl':'fr'],i*i*ex+2*i*u*mx+u*u*tx,i*i*ey+2*i*u*my+u*u*UP,Math.atan2(mx-ex,ey-my))}}};return api}
