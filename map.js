// The round map of the near waters while riding, on a 2D canvas. The large one to choose on is ui/chart.js.
import {shelter} from './wind.js';
const N=128,DOT=20,mix=(a,b,t)=>a+(b-a)*t;
// the wind shadow of an island: how dark the map gets where only a part (lee, 0 to 1) of the wind is left. A hint, no more
const SHADOW=[255,28,20],FAINT=.52;export const shadeOf=lee=>FAINT*Math.min(1,Math.max(0,(.93-lee)/.36));
// colours by what is there: sand, plants, and water that gets bluer with its depth
const DEEP=[[0,[214,232,206]],[1.2,[120,212,204]],[4,[54,170,184]],[12,[24,112,146]],[40,[12,62,92]]];
const colour=g=>{if(g.sd>0||g.y>.15)return g.veg>.3?[74,122,66]:[238,226,190];for(let i=1;i<DEEP.length;i++)if(g.depth<DEEP[i][0]){const[a,p]=DEEP[i-1],[b,q]=DEEP[i],t=(g.depth-a)/(b-a);return p.map((v,k)=>mix(v,q[k],t))}return DEEP[4][1]};

/** one wind line of the dial: points from its tail to its head, on a dial of radius R. q: {a: how far to the side (-1 to 1), p: how far through its life (0 to 1)}; turn: where the wind blows to as seen on the dial, 0 up and clockwise. It winds a little, as a stream does */
export function flow(q,R,ms,t,turn,N=8){const L=R*Math.min(.62,.14+ms*.034)*Math.sin(q.p*Math.PI),head=(q.p*2-1)*R*1.15,c=Math.cos(turn),s=Math.sin(turn),out=[];
  for(let i=0;i<=N;i++){const v=head-L*(1-i/N),w=q.a*R+R*.06*Math.sin(v/R*3.4+q.a*9+t*.9)+R*.025*Math.sin(v/R*7.1-t*1.7+q.a*4);out.push([w*c+v*s,w*s-v*c])}return out}

export function createMaps(world){
  const picture=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h}),SEA='rgb(12,62,92)';
  // the near map is drawn a few lines a picture, and again when one has gone some way
  const near=picture(N,N),pen=near.getContext('2d'),im=new ImageData(N,N);let shown=null,next=null,row=0;
  // over it lies the shade of the calm water, made from the land that the map has just read, some lines a picture, and again when the wind has turned
  const lee=picture(N,N),leePen=lee.getContext('2d'),li=new ImageData(N,N),sd=new Float32Array(N*N),veg=new Float32Array(N*N),land={sd:-99,veg:0};let line=N,from=null,shade=null;
  const read=(x,z)=>{const i=Math.floor(x),j=Math.floor(z);if(i<0||j<0||i>N-2||j>N-2){land.sd=-99;return land}const a=x-i,b=z-j,o=j*N+i;land.sd=mix(mix(sd[o],sd[o+1],a),mix(sd[o+N],sd[o+N+1],a),b);land.veg=veg[Math.round(z)*N+Math.round(x)];return land},step=(X,Z)=>read(X/DOT,Z/DOT);
  const woods=(x,z)=>world.cover?.(shown.X+(x/DOT-N/2+.5)*DOT,shown.Z+(z/DOT-N/2+.5)*DOT)||null;
  const calm=()=>{for(let n=8;n--&&line<N;line++)for(let i=0;i<N;i++){const o=line*N+i,q=o*4;li.data[q]=SHADOW[0];li.data[q+1]=SHADOW[1];li.data[q+2]=SHADOW[2];li.data[q+3]=sd[o]>0?0:shadeOf(shelter(step,i*DOT,line*DOT,from,woods))*255}if(line>=N){leePen.putImageData(li,0,0);shade=shown}};
  const survey=(X,Z,wind=null)=>{if(wind!==from){from=wind;shade=null;if(shown&&!next)line=0}if(line<N&&!next&&from!==null)calm();if(!next&&(!shown||Math.hypot(X-shown.X,Z-shown.Z)>220)){next={X,Z};row=0}if(!next)return;
    const far=!shown||Math.hypot(X-shown.X,Z-shown.Z)>900;for(let n=far?N:3;n--&&row<N;row++)for(let i=0;i<N;i++){const q=(row*N+i)*4,at=world.at(next.X+(i-N/2+.5)*DOT,next.Z+(row-N/2+.5)*DOT),p=colour(at);sd[q/4]=at.sd;veg[q/4]=at.veg;im.data[q]=p[0];im.data[q+1]=p[1];im.data[q+2]=p[2];im.data[q+3]=255}
    if(row>=N){pen.putImageData(im,0,0);shown=next;next=null;line=0}};
  const sizes=new WeakMap(),watch=globalThis.ResizeObserver&&new ResizeObserver(q=>{for(const e of q)sizes.set(e.target,[e.contentRect.width,e.contentRect.height])});
  // often: asked again and again, so the size is remembered, which spares the page a new layout each time
  const fit=(el,often)=>{if(often&&watch&&!sizes.has(el)){watch.observe(el);sizes.set(el,[el.clientWidth,el.clientHeight])}const[w,h]=often&&sizes.get(el)||[el.clientWidth,el.clientHeight];if(!w)return null;const k=Math.min(devicePixelRatio||1,2);if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k)}const g=el.getContext('2d');g.setTransform(k,0,0,k,0,0);if(!often){g.fillStyle=SEA;g.fillRect(0,0,w,h)}g.imageSmoothingQuality='high';return{g,w,h}};
  // the rider on the dial: the white dart of the menu's compass, one half in shade
  const dart=(g,turn,k)=>{g.save();g.rotate(turn);g.shadowColor='#03202e';g.shadowBlur=4;for(const s of[-1,1]){g.beginPath();g.moveTo(0,-k*1.25);g.lineTo(s*k*.82,k);g.lineTo(0,k*.5);g.closePath();g.fillStyle=s<0?'#fff':'#a9cfd4';g.fill();g.shadowBlur=0}g.restore()};
  // the wind on the map: a stream of thin lines that run the way it blows, the faster and longer the more there is, fine at the tail and bright at the head
  const puffs=Array.from({length:30},(_,i)=>({a:(i*.7548777)%1*2-1,p:(i*.5698403)%1,k:.75+(i*.29)%.5}));
  let then=0;const blow=(g,R,ms,turn)=>{const now=performance.now()/1000,dt=Math.min(.1,Math.max(0,now-then));then=now;if(!(ms>.5))return;for(const q of puffs){q.p+=dt*(.07+ms*.028)*q.k;if(q.p>=1){q.p%=1;q.a=Math.random()*2-1}}
    // all the tails in one stroke, then the next piece, and so to the heads: few strokes for many lines
    const lines=puffs.filter(q=>Math.sin(q.p*Math.PI)>.12).map(q=>flow(q,R,ms,now,turn));g.lineCap='butt';g.strokeStyle='#eafffa';
    for(let i=1;i<=8;i++){g.globalAlpha=.06+.82*(i/8)**1.7;g.lineWidth=.4+1.5*i/8;g.beginPath();for(const l of lines){g.moveTo(...l[i-1]);g.lineTo(...l[i])}g.stroke()}g.globalAlpha=1};
  const HEAT=['#3ee6a6','#ffd06b','#ff6150'],FONT='Figtree,system-ui,sans-serif',P=Math.PI;
  return{survey,
    /** The dial: the near waters with the wind blowing up it, so that up is downwind, and around them the kite. On the upper half of the ring stands the kite as on a clock, 12 is overhead; the lower
        half fills with its pull. wind: [where to, m/s]. up: in the rider's place, which way is up on the dial when that is not downwind. kite: {ka: angle from overhead, low: 0 at the edge of the wind to 1 deep in it, pull: 0 to 1, down} or nothing for the map alone. from: where the day's wind comes from, for the shade behind the islands */
    mini(el,{X,Z,turn,up:top,people=[]},buoys=[],at=0,wind=[0,0],kite,trail=[],from=null){survey(X,Z,from);const f=fit(el,true);if(!f)return;const{g,w}=f,c=w/2,R=w*(kite?.315:.47),s=R*2/1700,up=top??wind[0];g.clearRect(0,0,w,w);g.save();g.translate(c,c);
      g.save();g.beginPath();g.arc(0,0,R,0,7);g.clip();g.globalAlpha=.78;g.fillStyle=SEA;g.fillRect(-R,-R,R*2,R*2);g.rotate(-up);if(shown){const S=N*DOT*s;g.drawImage(near,(shown.X-X)*s-S/2,(shown.Z-Z)*s-S/2,S,S);if(shade){g.globalAlpha=1;g.drawImage(lee,(shade.X-X)*s-S/2,(shade.Z-Z)*s-S/2,S,S)}}g.globalAlpha=1;
      // where he has been: a dotted track from the oldest place to here
      if(trail.length>1){g.beginPath();for(const[x,z,jump]of trail)g[jump?'moveTo':'lineTo']((x-X)*s,(z-Z)*s);g.lineTo(0,0);g.setLineDash([.1,3.4]);g.lineCap='round';g.lineWidth=1.9;g.strokeStyle='#fff';g.stroke();g.setLineDash([])}
      // the next buoy, at the rim when it is further off
      buoys.forEach((b,i)=>{if(i<at)return;let x=(b.X-X)*s,y=(b.Z-Z)*s;const l=Math.hypot(x,y),E=R-6;if(l>E){if(i>at)return;x*=E/l;y*=E/l}g.beginPath();g.arc(x,y,i===at?4.5:2.5,0,7);g.fillStyle=i===at?'#ff5a36':'#ffd98a';g.fill()});
      // the others who are online
      for(const p of people){const x=(p.X-X)*s,y=(p.Z-Z)*s;if(Math.hypot(x,y)>R-6)continue;g.beginPath();g.arc(x,y,2.5,0,7);g.fillStyle='#ffd98a';g.fill()}
      g.rotate(up);blow(g,R,wind[1],wind[0]-up);g.restore();
      // a thin white rim with fine marks, as on the menu's compass
      g.lineWidth=1.4;g.strokeStyle='#ffffffd9';g.beginPath();g.arc(0,0,R,0,7);g.stroke();g.lineWidth=1;g.strokeStyle='#ffffff8c';g.beginPath();for(let i=0;i<24;i++){const a=i*P/12-up,l=i%6?w*.018:w*.032;g.moveTo(Math.sin(a)*(R-2),-Math.cos(a)*(R-2));g.lineTo(Math.sin(a)*(R-2-l),-Math.cos(a)*(R-2-l))}g.stroke();dart(g,turn-up,w*.062);
      g.font=`800 ${w*.085}px ${FONT}`;g.textAlign='center';g.textBaseline='middle';g.shadowColor='#03202e';g.shadowBlur=4;g.fillStyle='#fff';g.fillText('N',-Math.sin(up)*(R-w*.072),-Math.cos(up)*(R-w*.072));g.shadowBlur=0;
      if(kite){const Q=w*.372,W=w*.046;g.lineCap='round';g.lineWidth=W+2.4;g.strokeStyle='#04202e80';g.beginPath();g.arc(0,0,Q,P,P*2);g.stroke();g.beginPath();g.arc(0,0,Q,P*.12,P*.88);g.stroke();
        // gentle at 12, hard down at the sides
        const h=g.createLinearGradient(0,-Q,0,0);h.addColorStop(0,HEAT[0]);h.addColorStop(.5,HEAT[1]);h.addColorStop(1,HEAT[2]);g.lineWidth=W;g.strokeStyle=h;g.globalAlpha=.85;g.beginPath();g.arc(0,0,Q,P,P*2);g.stroke();g.globalAlpha=1;
        g.strokeStyle='#04202e';g.lineWidth=1.3;g.beginPath();for(let i=-2;i<3;i++){const a=i*P/6;g.moveTo(Math.sin(a)*(Q-W/2),-Math.cos(a)*(Q-W/2));g.lineTo(Math.sin(a)*(Q+W/2),-Math.cos(a)*(Q+W/2))}g.stroke();
        const p=Math.min(1,Math.max(0,kite.pull));if(p>.02){const l=g.createLinearGradient(-Q,0,Q,0);HEAT.forEach((c,i)=>l.addColorStop(.08+i*.42,c));g.strokeStyle=l;g.lineWidth=W;g.beginPath();g.arc(0,0,Q,P*.88,P*(.88-.76*p),true);g.stroke()}
        // the hours of the clock outside the ring; the one the kite is nearest to lights up
        const now=kite.down?9:Math.round(Math.max(-1.57,Math.min(1.57,kite.ka))/(P/6));g.shadowColor='#03202e';g.shadowBlur=w*.03;for(let i=-3;i<4;i++){const a=i*P/6,on=i===now;g.font=`800 ${w*(on?.098:.080)}px ${FONT}`;g.fillStyle=on?HEAT[0]:'#fff';const x=Math.sin(a)*w*.456,y=-Math.cos(a)*w*.456+w*(Math.abs(i)===3?.012:0);for(let n=0;n<2;n++)g.fillText(String(i>0?i:12+i),x,y)}g.shadowBlur=0;
        // the kite itself, a little further in when it is deep in the wind
        const a=Math.max(-1.57,Math.min(1.57,kite.ka)),k=w*.070;g.rotate(a);g.translate(0,-Q+W*(.75+.9*(kite.low||0)));g.beginPath();g.moveTo(-k,k*.62);g.quadraticCurveTo(-k*.8,-k*.75,0,-k*.8);g.quadraticCurveTo(k*.8,-k*.75,k,k*.62);g.quadraticCurveTo(k*.45,-k*.05,0,-k*.08);g.quadraticCurveTo(-k*.45,-k*.05,-k,k*.62);g.closePath();g.fillStyle=kite.down?'#8fa3ad':'#ff6236';g.strokeStyle='#fff';g.lineWidth=1.8;g.lineJoin='round';g.stroke();g.fill()}
      g.restore()}}}
