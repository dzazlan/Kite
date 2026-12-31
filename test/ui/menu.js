// The menu's views over the lagoon, the tabs, the compass one can turn, and the sliders of the settings. What the buttons start is main.js's business; look, words and speeds are in theme.js.
//   const menu=createMenu(document.getElementById('menu'));   menu.show('setup');   menu.back() is false on the first page
import {within} from './screen.js';
export function createMenu(box,{shown=()=>{}}={}){const pages=[...box.querySelectorAll('.page')],way=['home'];
  const put=()=>{const now=way[way.length-1];box.dataset.page=now;for(const p of pages)p.hidden=p.dataset.page!==now;shown(now)};
  const menu={get page(){return way[way.length-1]},
    show(page){if(page===menu.page)return;if(page==='home')way.length=1;else way.push(page);put()},
    back(){if(way.length<2)return false;way.pop();put();return true}};
  for(const b of box.querySelectorAll('[data-page-to]'))b.onclick=()=>menu.show(b.dataset.pageTo);for(const b of box.querySelectorAll('[data-page-back]'))b.onclick=()=>menu.back();put();return menu}
/** tabs with their pages: buttons [data-tab] in a tablist, pages [data-tab-page] */
export function createTabs(box,{shown=()=>{}}={}){const tabs=[...box.querySelectorAll('[role=tab]')],pages=[...box.querySelectorAll('[data-tab-page]')];let now='';
  const show=id=>{now=id;tabs.forEach((t,i)=>{const on=t.dataset.tab===id;t.setAttribute('aria-selected',on);t.tabIndex=on?0:-1;if(on)box.style.setProperty('--tab',i)});for(const p of pages)p.hidden=p.dataset.tabPage!==id;shown(id)};
  tabs.forEach((t,i)=>{t.onclick=()=>show(t.dataset.tab);t.onkeydown=e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(!d)return;const q=tabs[(i+d+tabs.length)%tabs.length];show(q.dataset.tab);q.focus();e.preventDefault();e.stopPropagation()}});
  return{show,get now(){return now}}}
/** a compass to be turned with a finger or the arrow keys. The finger holds the arrow's head, so it says where the wind goes. turned(from, done): degrees where it comes from */
export function createCompass(el,{from,turned}){let on=null;const put=(a,done)=>turned(((Math.round(a/5)*5)%360+360)%360,done),at=e=>{const p=within(el,e);return Math.atan2(p.x-.5,.5-p.y)*180/Math.PI+180};
  el.addEventListener('pointerdown',e=>{if(on!==null)return;on=e.pointerId;el.setPointerCapture?.(on);el.classList.add('held');put(at(e),false);e.preventDefault()});el.addEventListener('pointermove',e=>{if(e.pointerId===on)put(at(e),false)});
  for(const n of['pointerup','pointercancel'])el.addEventListener(n,e=>{if(e.pointerId!==on)return;on=null;el.classList.remove('held');put(from(),true)});
  el.addEventListener('keydown',e=>{const d={ArrowRight:5,ArrowUp:5,ArrowLeft:-5,ArrowDown:-5}[e.key];if(!d)return;e.preventDefault();e.stopPropagation();put(from()+d,true)})}
/** a slider: text(v) is what stands beside it, live(v) hears every step, done(v) the value when the finger leaves */
export function createSlider(input,{value,text=v=>v+'%',live=()=>{},done=()=>{}}){const out=(input.closest('label')||input.parentElement).querySelector('output'),draw=()=>{const v=+input.value;input.style.setProperty('--v',(v-input.min)/((input.max||100)-input.min));out.textContent=text(v);input.setAttribute('aria-valuetext',text(v))};
  input.value=value;draw();input.oninput=()=>{draw();live(+input.value)};input.onchange=()=>done(+input.value);return{put(v){if(+input.value!==v){input.value=v;draw()}}}}
/** control sensitivity, 0 to 100, as the pixels a thumb moves from let out to pulled in. 50 is 130 pixels, 0 is 226, 100 is 75 */
export const travelOf=v=>130*2**((50-v)/62.5);
export const senseOf=px=>Math.round(Math.min(100,Math.max(0,50-62.5*Math.log2(px/130))));
