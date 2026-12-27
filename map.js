// The maps, on 2D canvases: a round one of the near waters while riding, and the whole atoll.
import {BOUNDS} from './world.js';
import {within} from './ui/screen.js';
const N=128,DOT=20,mix=(a,b,t)=>a+(b-a)*t;
// colours by what is there: sand, plants, and water that gets bluer with its depth
const DEEP=[[0,[214,232,206]],[1.2,[120,212,204]],[4,[54,170,184]],[12,[24,112,146]],[40,[12,62,92]]];
const colour=g=>{if(g.sd>0||g.y>.15)return g.veg>.3?[74,122,66]:[238,226,190];for(let i=1;i<DEEP.length;i++)if(g.depth<DEEP[i][0]){const[a,p]=DEEP[i-1],[b,q]=DEEP[i],t=(g.depth-a)/(b-a);return p.map((v,k)=>mix(v,q[k],t))}return DEEP[4][1]};

export function createMaps(world){
  const picture=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),SEA='rgb(12,62,92)';
  const c=world.chart(),whole=picture(c.nx,c.nz);whole.getContext('2d').putImageData(new ImageData(c.data,c.nx,c.nz),0,0);
  // the near map is drawn a few lines a picture, and again when one has gone some way
  const near=picture(N,N),pen=near.getContext('2d'),im=new ImageData(N,N);let shown=null,next=null,row=0;
  const survey=(X,Z)=>{if(!next&&(!shown||Math.hypot(X-shown.X,Z-shown.Z)>220)){next={X,Z};row=0}if(!next)return;
    const far=!shown||Math.hypot(X-shown.X,Z-shown.Z)>900;for(let n=far?N:3;n--&&row<N;row++)for(let i=0;i<N;i++){const q=(row*N+i)*4,p=colour(world.at(next.X+(i-N/2+.5)*DOT,next.Z+(row-N/2+.5)*DOT));im.data[q]=p[0];im.data[q+1]=p[1];im.data[q+2]=p[2];im.data[q+3]=255}
    if(row>=N){pen.putImageData(im,0,0);shown=next;next=null}};
  const sizes=new WeakMap(),watch=globalThis.ResizeObserver&&new ResizeObserver(q=>{for(const e of q)sizes.set(e.target,[e.contentRect.width,e.contentRect.height])});
  // often: asked again and again, so the size is remembered, which spares the page a new layout each time
  const fit=(el,often)=>{if(often&&watch&&!sizes.has(el)){watch.observe(el);sizes.set(el,[el.clientWidth,el.clientHeight])}const[w,h]=often&&sizes.get(el)||[el.clientWidth,el.clientHeight];if(!w)return null;const k=Math.min(devicePixelRatio||1,2);if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k)}const g=el.getContext('2d');g.setTransform(k,0,0,k,0,0);if(!often){g.fillStyle=SEA;g.fillRect(0,0,w,h)}g.imageSmoothingQuality='high';return{g,w,h}};
  const arrow=(g,x,y,turn,r=1)=>{g.save();g.translate(x,y);g.rotate(turn);g.beginPath();g.moveTo(0,-8*r);g.lineTo(5*r,6*r);g.lineTo(-5*r,6*r);g.closePath();g.fillStyle='#ffd23f';g.fill();g.lineWidth=1;g.strokeStyle='#182839';g.stroke();g.restore()};
  // the wind on the map: short streaks that run up the dial, the faster the more there is, each fading in and out. Drawn once, then only moved
  const puffs=Array.from({length:18},(_,i)=>({a:(i*.618)%1*2-1,p:(i*.27)%1})),streak=picture(4,48);{const g=streak.getContext('2d'),l=g.createLinearGradient(0,48,0,0);l.addColorStop(0,'#fff0');l.addColorStop(1,'#fff');g.fillStyle=l;g.beginPath();g.roundRect(.6,0,2.8,48,1.4);g.fill()}
  let then=0;const blow=(g,R,ms)=>{const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-then)),L=R*(.16+ms*.03);then=now;for(const q of puffs){q.p+=dt*(.12+ms*.045);if(q.p>=1){q.p%=1;q.a=Math.random()*2-1}const x=q.a*R*.94,y=(1-q.p*2)*R;if(Math.hypot(x,y)>R||Math.hypot(x,y+L)>R)continue;g.globalAlpha=Math.sin(q.p*Math.PI)*.9;g.drawImage(streak,x-1,y,2,L)}g.globalAlpha=1};
  const HEAT=['#4fe39a','#ffd23f','#ff3b2e'],P=Math.PI;
  return{survey,
    /** The dial: the near waters with the wind blowing up it, so that up is downwind, and around them the kite. On the upper half of the ring stands the kite as on a clock, 12 is overhead; the lower
        half fills with its pull. wind: [where to, m/s]. kite: {ka: angle from overhead, low: 0 at the edge of the wind to 1 deep in it, pull: 0 to 1, down} or nothing for the map alone */
    mini(el,{X,Z,turn},buoys=[],at=0,wind=[0,0],kite){survey(X,Z);const f=fit(el,true);if(!f)return;const{g,w}=f,c=w/2,R=w*(kite?.315:.47),s=R*2/1700,up=wind[0];g.clearRect(0,0,w,w);g.save();g.translate(c,c);
      g.save();g.beginPath();g.arc(0,0,R,0,7);g.clip();g.globalAlpha=.78;g.fillStyle=SEA;g.fillRect(-R,-R,R*2,R*2);g.rotate(-up);if(shown){const S=N*DOT*s;g.drawImage(near,(shown.X-X)*s-S/2,(shown.Z-Z)*s-S/2,S,S)}g.globalAlpha=1;
      // the next buoy, at the rim when it is further off
      buoys.forEach((b,i)=>{if(i<at)return;let x=(b.X-X)*s,y=(b.Z-Z)*s;const l=Math.hypot(x,y),E=R-6;if(l>E){if(i>at)return;x*=E/l;y*=E/l}g.beginPath();g.arc(x,y,i===at?4.5:2.5,0,7);g.fillStyle=i===at?'#ff5a36':'#ffd98a';g.fill()});
      g.rotate(up);blow(g,R,wind[1]);g.restore();
      g.lineWidth=1.2;g.strokeStyle='#ffffffa0';g.beginPath();g.arc(0,0,R,0,7);g.stroke();arrow(g,0,0,turn-up,.85);
      g.font=`800 ${w*.085}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.shadowColor='#03202e';g.shadowBlur=4;g.fillStyle='#fff';g.fillText('N',-Math.sin(up)*(R-w*.055),-Math.cos(up)*(R-w*.055));g.shadowBlur=0;
      if(kite){const Q=w*.372,W=w*.046;g.lineCap='round';g.lineWidth=W+2.4;g.strokeStyle='#04202e80';g.beginPath();g.arc(0,0,Q,P,P*2);g.stroke();g.beginPath();g.arc(0,0,Q,P*.12,P*.88);g.stroke();
        // gentle at 12, hard down at the sides
        const h=g.createLinearGradient(0,-Q,0,0);h.addColorStop(0,HEAT[0]);h.addColorStop(.5,HEAT[1]);h.addColorStop(1,HEAT[2]);g.lineWidth=W;g.strokeStyle=h;g.globalAlpha=.85;g.beginPath();g.arc(0,0,Q,P,P*2);g.stroke();g.globalAlpha=1;
        g.strokeStyle='#04202e';g.lineWidth=1.3;g.beginPath();for(let i=-2;i<3;i++){const a=i*P/6;g.moveTo(Math.sin(a)*(Q-W/2),-Math.cos(a)*(Q-W/2));g.lineTo(Math.sin(a)*(Q+W/2),-Math.cos(a)*(Q+W/2))}g.stroke();
        const p=Math.min(1,Math.max(0,kite.pull));if(p>.02){const l=g.createLinearGradient(-Q,0,Q,0);HEAT.forEach((c,i)=>l.addColorStop(.08+i*.42,c));g.strokeStyle=l;g.lineWidth=W;g.beginPath();g.arc(0,0,Q,P*.88,P*(.88-.76*p),true);g.stroke()}
        // the hours of the clock outside the ring; the one the kite is nearest to lights up
        const now=kite.down?9:Math.round(Math.max(-1.57,Math.min(1.57,kite.ka))/(P/6));g.shadowColor='#03202e';g.shadowBlur=w*.03;for(let i=-3;i<4;i++){const a=i*P/6,on=i===now;g.font=`800 ${w*(on?.098:.080)}px system-ui,sans-serif`;g.fillStyle=on?'#ffd23f':'#fff';const x=Math.sin(a)*w*.456,y=-Math.cos(a)*w*.456+w*(Math.abs(i)===3?.012:0);for(let n=0;n<2;n++)g.fillText(String(i>0?i:12+i),x,y)}g.shadowBlur=0;
        // the kite itself, a little further in when it is deep in the wind
        const a=Math.max(-1.57,Math.min(1.57,kite.ka)),k=w*.070;g.rotate(a);g.translate(0,-Q+W*(.75+.9*(kite.low||0)));g.beginPath();g.moveTo(-k,k*.62);g.quadraticCurveTo(-k*.8,-k*.75,0,-k*.8);g.quadraticCurveTo(k*.8,-k*.75,k,k*.62);g.quadraticCurveTo(k*.45,-k*.05,0,-k*.08);g.quadraticCurveTo(-k*.45,-k*.05,-k,k*.62);g.closePath();g.fillStyle=kite.down?'#8fa3ad':'#ff6236';g.strokeStyle='#fff';g.lineWidth=1.8;g.lineJoin='round';g.stroke();g.fill()}
      g.restore()},
    atoll(el,{X,Z,turn},finds){if(!el.clientWidth)return;const{g,w}=fit(el),s=w/(BOUNDS.X1-BOUNDS.X0);g.drawImage(whole,(c.X0-BOUNDS.X0)*s,(c.Z0-BOUNDS.Z0)*s,c.nx*c.mpp*s,c.nz*c.mpp*s);// the islands one has been to with the jet ski, and in rings those still to find
      for(const q of finds?.list||[]){const been=finds.has(q);g.beginPath();g.arc((q.X-BOUNDS.X0)*s,(q.Z-BOUNDS.Z0)*s,been?3.4:3,0,7);g.lineWidth=1.4;g.strokeStyle=been?'#0b3a2a':'#ff8a5c';g.fillStyle='#3fe08f';if(been)g.fill();g.stroke()}
      arrow(g,(X-BOUNDS.X0)*s,(Z-BOUNDS.Z0)*s,turn,1.3)},
    /** the place under a finger on the map of the atoll */
    place(el,e){const p=within(el,e);return{X:BOUNDS.X0+p.x*(BOUNDS.X1-BOUNDS.X0),Z:BOUNDS.Z0+p.y*(BOUNDS.Z1-BOUNDS.Z0)}}}}
