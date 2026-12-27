// What is printed on the player's kite: drawn once on a small canvas. Across: from tip to tip; down: from the front tube to the back edge.
import * as THREE from './lib/three.module.min.js';
export function kiteArt(){
  if(typeof document==='undefined')return null;const W=2048,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),blue='#0f3f9e',deep='#0a2558',teal='#0fa7a4',pale='#eef1ee',ink='#0b1424';
  const poly=(col,...p)=>{g.fillStyle=col;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()};
  g.fillStyle=blue;g.fillRect(0,0,W,H);
  for(const s of[0,1]){g.save();if(s){g.translate(W,0);g.scale(-1,1)}
    poly(pale,[1024,0],[690,0],[560,H],[1024,H]);poly(teal,[690,0],[640,0],[510,H],[560,H]);poly(deep,[0,0],[300,0],[180,H],[0,H]);poly('#ff6a36',[300,0],[326,0],[206,H],[180,H]);poly(deep,[0,0],[W/2,0],[W/2,44],[0,30]);
    g.restore()}
  // seams between the panels, the covers of the struts, the band along the back edge
  g.strokeStyle='#00000030';g.lineWidth=2;for(let x=0;x<W;x+=93){g.beginPath();g.moveTo(x,0);g.lineTo(x+14,H);g.stroke()}g.beginPath();g.moveTo(0,H*.52);g.lineTo(W,H*.52);g.stroke();
  for(const a of[-.80,-.42,0,.42,.80]){const x=(a*.5+.5)*W;g.fillStyle='#00000026';g.fillRect(x-15,0,30,H);g.fillStyle=ink;g.fillRect(x-7,H*.82,14,H*.1)}
  g.fillStyle=ink;g.fillRect(0,H-15,W,15);
  g.textAlign='center';g.textBaseline='middle';g.font='italic 900 190px Anton,Impact,"Arial Black",sans-serif';
  // it is read from below, by the one who flies it
  g.save();g.translate(W/2,H*.52);g.fillStyle=deep;g.fillText('KITE',0,0);g.restore();
  g.font='800 58px "Arial Black",Arial,sans-serif';for(const[x,t]of[[W*.29,'SHAVIYANI'],[W*.71,'ATOLL']]){g.save();g.translate(x,H*.45);g.fillStyle=pale;g.fillText(t,0,0,280);g.restore()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;return t}
