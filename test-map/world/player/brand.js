// The game's logo, as it is printed on kite and board: the compass and rider of the loading screen, nothing round it.
const load=()=>new Promise(done=>{const i=new Image();i.onload=()=>done(i);i.onerror=()=>done(null);i.src=new URL('../../ui/art/logo.webp',import.meta.url).href});
export const LOGO=typeof Image==='undefined'?null:await load();
/** the logo, h high, its middle at (x,y) */
export function logo(g,x,y,h){if(!LOGO)return;const w=h*LOGO.width/LOGO.height;g.drawImage(LOGO,x-w/2,y-h/2,w,h)}
