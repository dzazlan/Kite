// Real recordings for the sound: breaking sea, wind, splashes. sound.js makes all its noises itself and plays those at once; when a recording has come in it takes
// over from the made noise, softly. Without a connection, or where one cannot be read, the made noise simply goes on. Who recorded them: README.md, "Sounds". Cut by tools/sound/build.py.

/** each loop: how long one round is (s). In the file it begins PAD seconds in and has some more behind it, so that it runs round without a gap even where a browser starts an mp3 a little late */
export const PAD=.25,LOOPS={water:18,wind:13.2,waves:30,spray:7,chop:9.5};
/** hits.mp3: where each short sound begins and how long it is (s) */
export const HITS={fall1:[0.200,1.000],fall2:[1.400,1.069],fall3:[2.669,1.243],land1:[4.112,1.200],land2:[5.512,1.100],land3:[6.812,0.665],land4:[7.677,1.100],slap1:[8.977,0.550],slap2:[9.727,0.700],slap3:[10.627,0.600],slap4:[11.427,0.500],out1:[12.127,0.675],out2:[13.002,0.747],swish1:[13.949,0.356],swish2:[14.505,0.550],swish3:[15.255,0.556]};
/**
 * What of LAYERS (sound.js) is different when a recording plays: volume, low, high and breath as there, and
 *   loop   which recording
 *   rate   how fast it runs [at no drive, at full drive]: water that goes by faster sounds higher
 * A recording already has its own gusts and waves, so its breath is shallow.
 */
export const REAL={
  wind_rumble:{loop:'wind',  volume:.36,low:[30,45],   high:[220,620],  breath:.12,rate:[.80,1.10]},
  wind_rush:  {loop:'wind',  volume:.62,low:[170,260], high:[900,3600], breath:.15,rate:[1.25,1.9]},
  water_run:  {loop:'water', volume:.66,low:[150,260],high:[1700,9500],breath:.10,rate:[.82,1.22]},
  spray:      {loop:'spray', volume:.60,low:[700,1000],high:[4200,11000],breath:.22,rate:[.95,1.35]},
  water_drops:{loop:'spray', volume:.14,low:[1500,2200],high:[4500,11000],breath:.35,rate:[1.1,1.5]},
  water_chop: {loop:'chop',  volume:.46,low:[80,110],  high:[700,2400], breath:.35,rate:[.75,1.10]},
  reef:       {loop:'waves', volume:.95,low:[40,45],  high:[500,1900], breath:.15,rate:[.62,.68]},
  reef_wash:  {loop:'waves', volume:.42,low:[240,300], high:[1600,6000],breath:.20,rate:[.78,.84]},
  beach:      {loop:'waves', volume:.36,low:[200,240], high:[2600,8000],breath:.15,rate:[1.02,1.08]},
};
/** Reads them one after the other (a phone has little room). on(name, sound) for each that came in; resolves to how many did */
export async function loadRecordings(A,on,get=f=>fetch(new URL('world/data/sound/'+f+'.mp3',import.meta.url)).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.arrayBuffer()})){
  if(!A.decodeAudioData)return 0;let n=0;
  for(const f of['water','hits','wind','spray','chop','waves'])try{const b=await get(f),s=await new Promise((ok,no)=>{const p=A.decodeAudioData(b,ok,no);p?.then?.(ok,no)});on(f,s);n++}catch(e){console.warn('sound',f,e?.message||e)}
  return n}
