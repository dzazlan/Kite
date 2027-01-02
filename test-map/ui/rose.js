// The compass in its three sizes, drawn here instead of loaded. A plain script like theme.js.
//   ROSE.dial(box)      the big one of the loading screen: ring, star, rider and the arc that fills (--f on a parent, 0 to 1)
//   ROSE.logo(box)      the small star beside the title
//   ROSE.compass(box)   the wind's compass: letters, ticks and the arrow. The arrow points where the wind goes
//   ROSE.wind(from)     turns every arrow; from: where the wind comes from, radians, 0 north, clockwise
// Flat pictures which only turn or fade: the graphics card does that by itself, also while the game is still loading.
{const {sin,cos,PI}=Math,at=(deg,r)=>`${(sin(deg*PI/180)*r).toFixed(1)} ${(-cos(deg*PI/180)*r).toFixed(1)}`,line=(d,a,b)=>`M${at(d,a)}L${at(d,b)}`,deg=(n,f)=>Array.from({length:n},(_,i)=>f(i*360/n)).join('');
  // one point of the star: the left half is full, the right half dimmer
  const point=(d,r,w)=>{const tip=at(d,r),a=at(d-45,w),b=at(d+45,w);return`<path class="full" d="M0 0L${a}L${tip}Z"/><path class="half" d="M0 0L${b}L${tip}Z"/>`};
  const star=k=>[45,135,225,315].map(d=>point(d,92*k,17*k)).join('')+[90,270,180,0].map(d=>point(d,146*k,23*k)).join('');
  const svg=(name,inside,box='-250 -250 500 500')=>`<svg class="${name}" viewBox="${box}" aria-hidden="true">${inside}</svg>`;
  const letters=(l,r,size,cls='')=>l.map(([t,d])=>{const[x,y]=at(d,r).split(' ');return`<text class="${cls}" x="${x}" y="${(+y+size*.36).toFixed(1)}" font-size="${size}">${t}</text>`}).join(''),MAIN=[['N',0],['E',90],['S',180],['W',270]],SIDE=[['NE',45],['SE',135],['SW',225],['NW',315]];
  let turn=0;
  globalThis.ROSE={
    dial(box){box.innerHTML=svg('fine',`<path d="${deg(72,d=>line(d,d%30?176:172,182))}"/><circle r="104"/>`)+svg('star',`<path class="cross" d="${deg(4,d=>line(d,214,240))}"/>`+star(1)+letters(MAIN,161,25))
      +svg('arc','<defs><linearGradient id="arcInk" x1="0" y1="1" x2="1" y2="0"><stop stop-color="var(--m-sea)"/><stop offset="1" stop-color="var(--m-teal)"/></linearGradient></defs><circle class="way" r="200"/><g transform="rotate(-90)"><circle class="glow" r="200" pathLength="100"/><circle class="fill" r="200" pathLength="100"/></g>')
      +svg('ropes','<path d="M-92 96L-142-236M-90 96L-112-240M-88 96L-72-240M-86 96L-40-236"/>')+'<img class="rider" src="ui/art/rider.webp" alt="">'
      +svg('words',`<path id="wordsWay" d="M${at(20,221)}A221 221 0 0 1 ${at(160,221)}" fill="none"/><text font-size="17"><textPath href="#wordsWay"></textPath></text>`)},
    logo(box){box.innerHTML=svg('star',`<circle class="rim" r="196"/><path class="cross" d="${deg(4,d=>line(d,180,238))}"/>`+star(1.18))},
    compass(box){box.innerHTML=svg('face',`<circle class="rim" r="168"/><circle class="rim thin" r="122"/><path class="ticks" d="${deg(36,d=>line(d,d%90?158:150,168))}"/>`+letters(MAIN,205,32)+letters(SIDE,204,21,'small'))
      +'<div class="vane">'+svg('arrow','<path class="a" d="M0 104L-50-66L0-36Z"/><path class="b" d="M0 104L50-66L0-36Z"/><path class="head" d="M0 180L-22 138L0 146L22 138Z"/>')+'</div>'},
    wind(from){const d=from*180/PI;turn+=((d-turn)%360+540)%360-180;document.documentElement.style.setProperty('--m-wind',turn.toFixed(1)+'deg')}}}
