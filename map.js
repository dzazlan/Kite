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
  const fit=el=>{const w=el.clientWidth,h=el.clientHeight,k=Math.min(devicePixelRatio||1,2);if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k)}const g=el.getContext('2d');g.setTransform(k,0,0,k,0,0);g.fillStyle=SEA;g.fillRect(0,0,w,h);g.imageSmoothingQuality='high';return{g,w,h}};
  const arrow=(g,x,y,turn,r=1)=>{g.save();g.translate(x,y);g.rotate(turn);g.beginPath();g.moveTo(0,-8*r);g.lineTo(5*r,6*r);g.lineTo(-5*r,6*r);g.closePath();g.fillStyle='#ffd23f';g.fill();g.lineWidth=1;g.strokeStyle='#182839';g.stroke();g.restore()};
  return{survey,
    mini(el,{X,Z,turn},buoys=[],at=0){survey(X,Z);if(!el.clientWidth)return;const{g,w,h}=fit(el),s=w/1700;if(shown){const S=N*DOT*s;g.drawImage(near,w/2+(shown.X-X)*s-S/2,h/2+(shown.Z-Z)*s-S/2,S,S)}
      // the next buoy, at the rim when it is further off
      buoys.forEach((b,i)=>{if(i<at)return;let x=(b.X-X)*s,y=(b.Z-Z)*s;const l=Math.hypot(x,y),R=w/2-6;if(l>R){if(i>at)return;x*=R/l;y*=R/l}g.beginPath();g.arc(w/2+x,h/2+y,i===at?4.5:2.5,0,7);g.fillStyle=i===at?'#ff5a36':'#ffd98a';g.fill()});
      arrow(g,w/2,h/2,turn)},
    atoll(el,{X,Z,turn}){if(!el.clientWidth)return;const{g,w}=fit(el),s=w/(BOUNDS.X1-BOUNDS.X0);g.drawImage(whole,(c.X0-BOUNDS.X0)*s,(c.Z0-BOUNDS.Z0)*s,c.nx*c.mpp*s,c.nz*c.mpp*s);arrow(g,(X-BOUNDS.X0)*s,(Z-BOUNDS.Z0)*s,turn,1.3)},
    /** the place under a finger on the map of the atoll */
    place(el,e){const p=within(el,e);return{X:BOUNDS.X0+p.x*(BOUNDS.X1-BOUNDS.X0),Z:BOUNDS.Z0+p.y*(BOUNDS.Z1-BOUNDS.Z0)}}}}
