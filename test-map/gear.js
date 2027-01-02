// The boards and kites to choose from, and what each does on the water. No drawing in it. Test: node --test tests/setup.test.mjs
import {SIZES,KNOT,kiteFor,pullOf} from './rider.js';
/** speed, pop and stable are what the rules use (rider.js), 1 is the usual: top speed, height of a jump, and how much pull or how hard a landing it forgives. look: its print (world/player/board.js) */
export const BOARDS=[
  {id:'funadhoo',name:'Teal',kind:'142 cm twin-tip, all-round',text:'Holds its edge and forgives. The one to start on.',speed:1,pop:1,stable:1,look:{deck:'#12dba2',dark:'#07434b',under:'#f1fbf8',tint:'#bdeee0',name:'FUNADHOO',size:'142 x 43'}},
  {id:'shaviyani',name:'Orange',kind:'138 cm twin-tip, freestyle',text:'Stiff and springy: higher jumps, harder landings.',speed:1,pop:1.14,stable:.85,look:{deck:'#f25c19',dark:'#131c2b',under:'#f4f8fb',tint:'#c5e1f0',name:'SHAVIYANI',size:'138 x 41'}},
  {id:'farukolhu',name:'Blue',kind:'134 cm twin-tip, speed',text:'Narrow and fast. It wants a firm heel edge.',speed:1.13,pop:.94,stable:.88,look:{deck:'#2f8fe8',dark:'#0c2250',under:'#f3f7fd',tint:'#bcd6f6',name:'FARUKOLHU',size:'134 x 38'}},
  {id:'vagaru',name:'Yellow',kind:'152 cm twin-tip, light wind',text:'A big calm board. Slower, and hard to throw off.',speed:.93,pop:.86,stable:1.35,look:{deck:'#f4c542',dark:'#3a2a63',under:'#fdfaf0',tint:'#f6e4a8',name:'VAGARU',size:'152 x 46'}}];
export const boardOf=id=>BOARDS.find(b=>b.id===id)||BOARDS[0];
const part=(v,a,b)=>Math.min(1,Math.max(.06,(v-a)/(b-a)));
/** 0 to 1, for the bars on its card */
export const boardBars=b=>({Speed:part(b.speed,.85,1.18),Pop:part(b.pop,.75,1.2),Stability:part(b.stable,.6,1.45)});
/** a kite by its size: small ones turn quickly, big ones pull more (as in rider.js: sqrt(9 / size), and size squared) */
export const kiteBars=s=>({Speed:part(Math.sqrt(9/s),.6,1.18),Power:part(s,3,18),Stability:part(s,1,19)});
/** the designs of the kite; the first is the usual one */
export const KITE_LOOKS=[{id:'teal',name:'Teal swell'},{id:'blue',name:'Blue'}];
/** kites are called by their size and design */
export const kiteName=(size,look)=>`${size} m² ${(KITE_LOOKS.find(l=>l.id===look)??KITE_LOOKS[0]).name}`;
export const KITES=SIZES.map(size=>({size,name:kiteName(size),kind:'3-strut inflatable',text:size<8?'For strong wind. Quick, wants steady hands.':size<10?'For fresh wind. Lively, good for tricks.':size<13?'The one for most days here.':size<16?'For moderate wind. Calm, with a long pull.':'For light wind. Slow to turn, pulls early.'}));
/** how a size fits a wind of so many knots: {level: good, small, big, text} */
export function fit(size,knots){const p=pullOf(knots*KNOT,size,.6),best=kiteFor(knots*.92);return p<.55?{level:'small',text:`Too small for ${Math.round(knots)} knots`}:p>1.7?{level:'big',text:`Too big for ${Math.round(knots)} knots`}:{level:'good',text:size===best?'Best for this wind':'Fits this wind'}}
