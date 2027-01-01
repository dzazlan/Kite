// WHAT MAKES IT SLOW ON THIS DEVICE? (Settings, Graphics, Test my phone.) Draws the picture as it stands several times, each time with something left out, and waits after each until the graphics chip has really finished.
// So the numbers are the work itself, whatever the browser does to hold a warm phone back. That is measured on its own: beat, pictures a second with nothing to draw.
const middle=a=>[...a].sort((x,y)=>x-y)[a.length>>1],beat=()=>new Promise(f=>requestAnimationFrame(f));
export async function gauge({R,scene,first,shore,render,sized,say=()=>{}}){const gl=R.getContext(),dot=new Uint8Array(4),sea=scene.children.find(o=>o.name==='sea'),out={};
  const draw=()=>{const t=performance.now();render();const js=performance.now()-t;gl.bindFramebuffer(gl.FRAMEBUFFER,null);R.state?.bindFramebuffer?.(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,dot);return[performance.now()-t,js]};
  const time=async(name,n=14)=>{say(name);const a=[],b=[];for(let i=0;i<n;i++){await beat();const[x,y]=draw();if(i>3){a.push(x);b.push(y)}}out[name]=middle(a);return middle(b)};
  const without=async(name,hide,show)=>{const back=hide();try{await time(name)}finally{show(back)}};
  const veil=test=>()=>{const l=scene.children.filter(o=>o.visible&&test(o));for(const o of l)o.visible=false;return l},bare=l=>{for(const o of l)o.visible=true};
  try{const g=[];say('beat');let was=await beat();for(let i=0;i<40;i++){const t=await beat();g.push(t-was);was=t}out.beat=1000/middle(g);
    out.js=await time('whole');
    await without('noSea',veil(o=>o===sea),bare);
    await without('onlySea',veil(o=>o!==sea&&o.renderOrder!==-1),bare);
    await without('noExtra',()=>{const l=first.splice(0),was=shore?shore.on:0;if(shore)shore.on=0;return[l,was]},([l,was])=>{first.push(...l);if(shore)shore.on=was});
    sized(.5);await time('quarter')}
  finally{sized(1)}
  return out}
/** in words, and short enough for one look */
export const told=(q,dots)=>{const n=v=>v.toFixed(v<10?1:0);return`${dots.join(' × ')} dots: ${n(q.whole)} ms each (60 a second needs 16). A quarter of the dots: ${n(q.quarter)}. Without the sea: ${n(q.noSea)}. Only the sea: ${n(q.onlySea)}. Without beach waves and sea life: ${n(q.noExtra)}. Game itself: ${n(q.js)}. Your browser allows ${Math.round(q.beat)} a second now.`};
