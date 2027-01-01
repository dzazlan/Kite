// The sound in the settings: ready-made mixes, a slider for each group, quality and switches. Looks like the other settings; the kit's own sliders (ui/menu.js).
import {BUSES,PRESETS,clean,choose} from './desk.js';import {createSlider} from '../ui/menu.js';
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e};
/** box: where it goes. read(), write(mix): what is kept on the device. best(): the quality that suits it just now, for Auto */
export function createSoundPanel({box,sound,read,write,best}){let mix=clean(read());const sliders={},rows=[];
  const use=()=>{sound.mix(mix,mix.quality==='auto'?best():mix.quality);sound.mixed_=mix},keep=()=>{write(mix);use();show()};
  const choices=(title,key,list,note)=>{const s=el('div','setting'),c=el('div','choices'),n=el('small');if(list.length>4)c.style.cssText='flex-wrap:wrap;border-radius:18px';s.append(el('div','name',title),c);if(note)s.append(n);c.setAttribute('role','group');c.setAttribute('aria-label',title);for(const[v,name]of list){const b=el('button','choice',name);b.type='button';b.onclick=()=>{sound.start();mix=key==='preset'?choose(mix,v):{...mix,[key]:v,...(key==='small'||key==='calm'||key==='space'?{preset:'own'}:{})};keep()};c.append(b);rows.push([b,()=>mix[key]===v])}box.append(s);if(note)rows.push([n,note]);return s};
  const show=()=>{for(const[e,f]of rows){if(e.tagName==='SMALL'){e.textContent=f();continue}const on=f();e.classList.toggle('active',on);e.setAttribute('aria-pressed',on)}for(const k in sliders)sliders[k].put(mix[k])};
  choices('Ready-made mix','preset',Object.entries(PRESETS).map(([k,p])=>[k,p.name]),()=>PRESETS[mix.preset]?.say||'Your own mix.');
  for(const[k,name]of BUSES){const s=el('div','setting'),l=el('label','',name),i=el('input');i.type='range';i.min=0;i.max=150;i.step=5;i.id='mix_'+k;l.htmlFor=i.id;l.append(el('output'));s.append(l,i);box.append(s);sliders[k]=createSlider(i,{value:mix[k],text:v=>v?v+'%':'Off',live:v=>{mix={...mix,[k]:v,preset:'own'};use()},done:()=>{sound.start();keep();sound.taste(k)}})}
  choices('Wind noise','calm',[[0,'Real'],[1,'Reduced']]);choices('Directions','space',[[0,'Off'],[1,'Left and right'],[2,'Headphones']],()=>mix.space>1?'As two ears hear it. Wear headphones. Not with sound quality Lite.':'');choices('Head under water','dive',[[1,'Muffled'],[0,'No change']]);
  choices('Sound quality','quality',[['auto','Auto'],['lite','Lite'],['balanced','Medium'],['high','High']],()=>mix.quality==='auto'?'Auto chose '+{lite:'Lite',balanced:'Medium',high:'High'}[best()]+' for this device.':'');choices('All sound','mute',[[0,'On'],[1,'Muted']]);
  show();
  return{use(){use();show()},get mix(){return mix}}}
