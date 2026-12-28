// The menu's pages over the lagoon, and the sliders of the settings. What the buttons start is main.js's business; look, words and speeds are in theme.js.
//   const menu=createMenu(document.getElementById('menu'));   menu.show('play');   menu.back() is false on the first page
export function createMenu(box){const pages=[...box.querySelectorAll('.page')],way=['home'];
  const put=()=>{const now=way[way.length-1];box.dataset.page=now;for(const p of pages)p.hidden=p.dataset.page!==now};
  const menu={get page(){return way[way.length-1]},
    show(page){if(page===menu.page)return;if(page==='home')way.length=1;else way.push(page);put()},
    back(){if(way.length<2)return false;way.pop();put();return true}};
  for(const b of box.querySelectorAll('[data-page-to]'))b.onclick=()=>menu.show(b.dataset.pageTo);for(const b of box.querySelectorAll('[data-page-back]'))b.onclick=()=>menu.back();put();return menu}
/** a slider: text(v) is what stands beside it, live(v) hears every step, done(v) the value when the finger leaves */
export function createSlider(input,{value,text=v=>v+'%',live=()=>{},done=()=>{}}){const out=input.parentElement.querySelector('output'),draw=()=>{const v=+input.value;input.style.setProperty('--v',v/(input.max||100));out.textContent=text(v);input.setAttribute('aria-valuetext',text(v))};
  input.value=value;draw();input.oninput=()=>{draw();live(+input.value)};input.onchange=()=>done(+input.value)}
/** control sensitivity, 0 to 100, as the pixels a thumb moves from let out to pulled in. 50 is 130 pixels, 0 is 226, 100 is 75 */
export const travelOf=v=>130*2**((50-v)/62.5);
export const senseOf=px=>Math.round(Math.min(100,Math.max(0,50-62.5*Math.log2(px/130))));
