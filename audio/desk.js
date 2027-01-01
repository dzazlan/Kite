// The mixing desk of the player: what can be turned in the settings, the ready-made mixes, and how much sound a device gets. No sound in it. Test: node --test tests/audio.test.mjs
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
/** the groups, each with its own slider: [key, name]. under and ui have none of their own: under has a switch, ui a slider of taps and chimes */
export const BUSES=[['env','Sea and islands'],['wind','Wind'],['water','Water and board'],['kite','Kite and gear'],['life','Birds and insects'],['motor','Jet ski and drones'],['ui','Game sounds']];
export const ALL=[...BUSES.map(b=>b[0]),'under'];
const even={env:100,wind:100,water:100,kite:100,life:100,motor:100,ui:100};
/** ready-made mixes. calm: less hiss and rumble in the wind; space: 1 directions by left and right, 2 as two ears hear them (for headphones); small: for the speaker of a phone, which has no low notes */
export const PRESETS={
  maldives:{name:'Authentic',say:'How it sounds out there. The mix it comes with.',...even,calm:0,space:1,small:0},
  lagoon:{name:'Relaxing',say:'Soft wind and quiet motors, more of the sea and the islands.',...even,wind:40,water:75,kite:70,motor:45,env:125,life:120,calm:1,space:1,small:0},
  ride:{name:'Full ride',say:'Everything he does is heard: wind, board and kite in front.',...even,wind:115,water:120,kite:145,calm:0,space:1,small:0},
  phones:{name:'Headphones',say:'Directions as two ears hear them, on devices that can do it.',...even,env:115,wind:90,calm:0,space:2,small:0},
  speaker:{name:'Phone speaker',say:'Without the low notes that a small speaker cannot play.',...even,env:115,wind:80,kite:120,life:115,calm:0,space:1,small:1}};
export const START={preset:'maldives',quality:'auto',...PRESETS.maldives,dive:1,mute:0};delete START.name;delete START.say;
/** what was saved, with everything that is missing or broken put right */
export function clean(m){const o={...START};if(m&&typeof m==='object')for(const k in START){const v=m[k];if(k==='preset')o[k]=PRESETS[v]||v==='own'?v:START[k];else if(k==='quality')o[k]=['auto','lite','balanced','high'].includes(v)?v:'auto';else if(Number.isFinite(+v)&&v!==null&&v!=='')o[k]=clamp(+v,0,150)}return o}
export const choose=(m,id)=>{const{name,say,...p}=PRESETS[id];return{...m,...p,preset:id}};
/** how loud each group is, 0 to about 2. An ear hears steps evenly when they are not even */
export function gains(m){const o={};for(const k of ALL)o[k]=m.mute?0:k==='under'?1:(clamp(m[k]??100,0,150)/100)**1.5;if(m.calm)o.wind*=.62;return o}
/**
 * How much there is at once. others: motors of others; reefs, palms: how many places of each are heard; rest: s after which a silent place is let go; ears: may it sound as two ears hear it
 *   rate: how finely the recordings are kept in memory (dots a second); steps: how often places are followed (times a second)
 */
export const QUALITY={lite:{others:1,reefs:1,palms:1,ears:0,rate:24000,steps:10,night:0},balanced:{others:2,reefs:2,palms:2,ears:1,rate:32000,steps:15,night:1},high:{others:3,reefs:2,palms:3,ears:1,rate:44100,steps:20,night:1}};
/** Chooses for 'auto': phones and tablets balanced, computers high; one step down if the pictures stay slow for 20 s, and then it stays so. So it can never go to and fro */
export function createChooser({phone=false}={}){let now=phone?'balanced':'high',slow=0;return{get now(){return now},
  step(dt,rate){if(now==='lite'||!(rate>0))return now;slow=rate<(phone?38:45)?slow+dt:Math.max(0,slow-dt*2);if(slow>20){slow=0;now=now==='high'?'balanced':'lite'}return now}}}
