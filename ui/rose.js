// The compass rose and the title, drawn here instead of loaded. A plain script like theme.js.
//   ROSE.draw(box)      puts the compass into a box: a ring that turns slowly, the points, and the arrow with its gusts
//   ROSE.title(h1)      writes THEME.title, every line as wide as the title itself
//   ROSE.wind(from)     turns every arrow to the wind; from: where it comes from, radians, 0 north, clockwise
// Three flat pictures which only turn: the graphics card does that by itself, also while the game is still loading.
{const {sin,cos,PI}=Math,at=(deg,r)=>`${(sin(deg*PI/180)*r).toFixed(1)} ${(-cos(deg*PI/180)*r).toFixed(1)}`;
  // one point of the star: the left half is full, the right half only an outline
  const point=(deg,r,w)=>{const tip=at(deg,r),a=at(deg-45,w),b=at(deg+45,w);return`<path class="full" d="M0 0L${a}L${tip}Z"/><path class="open" d="M0 0L${b}L${tip}Z"/>`};
  const needle=(deg,r)=>`<path class="full" d="M${at(deg-3,46)}L${at(deg-.7,r)}L${at(deg+.7,r)}L${at(deg+3,46)}Z"/>`;
  const arc=(r,a,b,w)=>`<path d="M${at(a,r)}A${r} ${r} 0 0 1 ${at(b,r)}" stroke-width="${w}"/>`;
  const svg=(name,inside)=>`<svg class="${name}" viewBox="-250 -250 500 500" aria-hidden="true">${inside}</svg>`;
  const RING=[[16,34,2],[52,78,1],[104,122,2.4],[141,172,1],[196,211,2],[226,262,1.2],[283,300,2.4],[322,347,1]].map(([a,b,w])=>arc(212,a,b,w)).join('')+[[4,20],[96,118],[187,200],[275,291]].map(([a,b])=>arc(224,a,b,3)).join('');
  const STAR=[22.5,67.5,112.5,157.5,202.5,247.5,292.5,337.5].map(d=>needle(d,d%90===67.5?186:166)).join('')+[45,135,225,315].map(d=>point(d,128,22)).join('')+[90,270,180,0].map(d=>point(d,182,30)).join('')
    +[['N',0],['E',90],['S',180],['W',270]].map(([t,d])=>{const[x,y]=at(d,202).split(' ');return`<text x="${x}" y="${+y+9}">${t}</text>`}).join('');
  // as on the drawing: a long line down through the south, with a heavy head
  const ARROW='<path class="shaft" d="M0-60V186"/><path class="head" d="M-17 178Q0 190 17 178L0 244Z"/><circle r="7"/>';
  let turn=0;
  globalThis.ROSE={
    draw(box){box.innerHTML=svg('ring',RING)+svg('star',STAR)+`<div class="vane"><div class="sway">${svg('arrow',ARROW)}</div>${'<i></i>'.repeat(5)}</div>`},
    title(h){h.innerHTML='';for(const t of THEME.title)h.append(Object.assign(document.createElement('span'),{textContent:t}));
      // how wide a line is at a letter height of 1; from then on the style sheet keeps every line as wide as the title
      const fit=()=>{const g=document.createElement('canvas').getContext('2d');g.font='100px '+THEME.fonts.display;[...h.children].forEach((s,i)=>s.style.setProperty('--k',(g.measureText(THEME.title[i].toUpperCase()).width/100).toFixed(4)));h.classList.add('set')};
      const f=document.fonts?.load?.('100px Anton');f?Promise.race([f,new Promise(r=>setTimeout(r,900))]).then(fit,fit):fit()},
    wind(from){const d=from*180/PI;turn+=((d-turn)%360+540)%360-180;document.documentElement.style.setProperty('--m-wind',turn.toFixed(1)+'deg')}}}
