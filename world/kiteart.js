// What is printed on the player's kite: drawn once on a small canvas. Across: from tip to tip; down: from the front tube to the back edge.
// Coral sail, ivory and lagoon tips, a dark edge all round, a manta over the middle, and a band of small leaves as turners cut them into Maldivian lacquer.
import * as THREE from './lib/three.module.min.js';
export function kiteArt(){
  if(typeof document==='undefined')return null;const W=2048,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),coral='#ee4a20',deep='#c9330f',teal='#0fa39d',ivory='#ece6d6',ink='#10151d',gold='#d79c22',red='#a81c14';
  const poly=(col,...p)=>{g.fillStyle=col;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()};
  g.fillStyle=coral;g.fillRect(0,0,W,H);
  for(const s of[0,1]){g.save();if(s){g.translate(W,0);g.scale(-1,1)}
    poly(deep,[430,0],[594,0],[594,H],[520,H]);
    poly(ivory,[0,0],[392,0],[262,H],[0,H]);poly(teal,[0,0],[232,0],[112,H],[0,H]);poly(ink,[0,0],[58,0],[26,H],[0,H]);
    // the lacquer band
    g.save();g.beginPath();[[392,0],[446,0],[316,H],[262,H]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.clip();g.fillStyle='#14100d';g.fillRect(200,0,300,H);g.fillStyle=red;
    for(let y=-10;y<H;y+=46){const x=419-130*(y+23)/H;g.beginPath();g.moveTo(x+6,y);g.quadraticCurveTo(x+24,y+22,x-5,y+42);g.quadraticCurveTo(x-22,y+20,x+6,y);g.fill()}g.restore();
    g.strokeStyle=gold;g.lineWidth=5;for(const d of[4,50]){g.beginPath();g.moveTo(392+d,0);g.lineTo(262+d,H);g.stroke()}
    // small waves on the teal
    g.strokeStyle='#ffffff55';g.lineWidth=5;for(let i=0;i<4;i++){g.beginPath();for(let x=0;x<=90;x+=6){const X=70+x-i*9,Y=130+i*30+9*Math.sin(x*.14);x?g.lineTo(X,Y):g.moveTo(X,Y)}g.stroke()}
    g.restore()}
  // the manta, seen from above, swimming to the front tube
  g.save();g.translate(W/2,H*.40);g.scale(1.75,1.12);g.fillStyle=ink;g.beginPath();g.moveTo(-10,-66);g.quadraticCurveTo(-26,-58,-34,-40);g.quadraticCurveTo(-76,-26,-122,22);g.quadraticCurveTo(-62,12,-28,34);g.quadraticCurveTo(-10,52,0,132);g.quadraticCurveTo(10,52,28,34);g.quadraticCurveTo(62,12,122,22);g.quadraticCurveTo(76,-26,34,-40);g.quadraticCurveTo(26,-58,10,-66);g.quadraticCurveTo(14,-50,0,-48);g.quadraticCurveTo(-14,-50,-10,-66);g.fill();
  g.fillStyle=ivory;for(const s of[-1,1])for(let i=0;i<3;i++){g.beginPath();g.ellipse(s*(13+i*2),-22+i*11,8,2.2,s*.35,0,7);g.fill()}g.restore();
  // seams between the panels, the reinforced patches where the struts end, the band along the back edge and along the tube
  g.strokeStyle='#00000038';g.lineWidth=2;for(let x=0;x<W;x+=93){g.beginPath();g.moveTo(x,0);g.quadraticCurveTo(x+(x<W/2?10:-10),H*.5,x,H);g.stroke()}g.beginPath();g.moveTo(0,H*.36);g.lineTo(W,H*.36);g.moveTo(0,H*.70);g.lineTo(W,H*.70);g.stroke();
  for(const a of[-.80,-.42,0,.42,.80]){const x=(a*.5+.5)*W;g.fillStyle='#00000030';g.fillRect(x-13,0,26,H);g.fillStyle='#ffffff30';g.fillRect(x-13,0,2,H);g.fillRect(x+11,0,2,H);poly(ink,[x-30,H],[x-9,H*.78],[x+9,H*.78],[x+30,H])}
  g.fillStyle=ink;g.fillRect(0,H-20,W,20);g.fillRect(0,0,W,26);g.fillStyle='#ffffff50';for(let x=0;x<W;x+=9)g.fillRect(x,H-24,5,2);
  g.textAlign='center';g.textBaseline='middle';
  g.font='italic 900 178px Anton,Impact,"Arial Black",sans-serif';g.fillStyle=ivory;for(const x of[W*.352,W*.648])g.fillText('KITE',x,H*.52,250);
  g.font='800 40px "Arial Black",Arial,sans-serif';g.fillText('SHAVIYANI ATOLL',W/2,H*.80,330);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;t.flipY=false;return t}
