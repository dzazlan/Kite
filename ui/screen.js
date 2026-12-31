// How the game stands on the screen. A phone plays upright, a tablet lying down, a computer as its window is; the settings can say otherwise.
// A web page cannot lock the way a device turns its picture, so when the device is held the other way, #stage is turned against it. Then x and y of a finger have to be turned too: within() and turned() do.
const stage=()=>document.getElementById('stage');let quarter=0,shrunk=1;
/** what device this is: by touch and by the shorter side of its screen */
export const kindOf=(touch,w,h)=>touch<2?'computer':Math.min(w,h)<600?'phone':'tablet';
export const usual=kind=>kind==='phone'?'upright':kind==='tablet'?'lying':'follow';
/** quarter turns (-1, 0, 1) that bring a window of w x h to what is wanted. angle: how far the device says it has turned its own picture */
export const turnFor=(want,w,h,angle)=>{const tall=h>=w;if(want==='follow'||want==='upright'&&tall||want==='lying'&&!tall)return 0;return want==='upright'?angle===270||angle===-90?1:-1:angle===180?-1:1};
/** how many times too wide the page is on a phone: Safari's page zoom at 50% (it remembers it for the site), or "desktop website". Then the menu came out as a tablet's, half as big. sw, sh: the screen itself */
export const shrunkBy=(kind,w,h,sw,sh)=>{const across=w>h?Math.max(sw,sh):Math.min(sw,sh),k=kind==='phone'&&across>0?w/across:1;return k>1.08?Math.min(k,4):1};
const back=(dx,dy)=>quarter===1?[dy,-dx]:quarter===-1?[-dy,dx]:[dx,dy];
/** a movement on the glass, as the turned picture sees it */
export const turned=(dx,dy)=>back(dx/shrunk,dy/shrunk);
/** where in an element the finger is, 0 to 1 */
export function within(el,e){const r=el.getBoundingClientRect(),[x,y]=back(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2),w=quarter?r.height:r.width,h=quarter?r.width:r.height;return{x:x/Math.max(1,w)+.5,y:y/Math.max(1,h)+.5}}
export function createScreen({changed}){let want='follow';const kind=kindOf(navigator.maxTouchPoints||0,screen.width,screen.height);
  const lay=()=>{const W=innerWidth,H=innerHeight,z=shrunk=shrunkBy(kind,W,H,screen.width,screen.height),w=W/z,h=H/z,s=stage(),angle=screen.orientation?.angle??globalThis.orientation??0;quarter=turnFor(want,w,h,angle);const q=quarter;
    Object.assign(s.style,{width:(q?h:w)+'px',height:(q?w:h)+'px',left:(W-(q?h:w))/2+'px',top:(H-(q?w:h))/2+'px',transform:(q?`rotate(${q*90}deg)`:'')+(z>1?` scale(${z})`:'')});
    // the notch stays where it is when the picture turns
    const side=['top','right','bottom','left'];side.forEach((k,i)=>s.style.setProperty('--s'+k[0],`env(safe-area-inset-${side[(i+q+4)%4]},0px)`));changed()};
  addEventListener('resize',lay);screen.orientation?.addEventListener?.('change',lay);
  return{kind,set(mode){want=mode==='auto'?usual(kind):mode;lay()},get upright(){const s=stage();return s.clientHeight>=s.clientWidth}}}
