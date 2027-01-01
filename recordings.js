// Real recordings for the sound: water along a hull, wind, waves, splashes, cloth. sound.js makes all its noises itself and plays those at once; when a recording has come in it takes
// over from the made noise, softly. Without a connection, or where one cannot be read, the made noise simply goes on. Who recorded them: README.md, "Sounds". Cut by tools/sound/build.py.

/** each loop: how long one round is (s). In the file it begins PAD seconds in and has some more behind it, so that it runs round without a gap even where a browser starts an mp3 a little late */
export const PAD=.25,LOOPS={hull:18,stream:11,wind:13.2,waves:30,spray:6.2,chop:8.8,canopy:8};
/** hits.mp3: where each short sound begins and how long it is (s) */
export const HITS={fall1:[.2,1],fall2:[1.4,1.069],fall3:[2.669,1.243],land1:[4.112,1.2],land2:[5.512,1.1],land3:[6.812,.667],land4:[7.679,1.1],slap1:[8.979,.6],slap2:[9.779,.7],slap3:[10.679,.55],out1:[11.429,.674],out2:[12.303,.748],swish1:[13.251,.356],swish2:[13.807,.55],swish3:[14.557,.556]};
/**
 * What of LAYERS (sound.js) is different when a recording plays: volume, low, high and breath as there, and
 *   loop   which recording
 *   rate   how fast it runs [at no drive, at full drive]: water that goes by faster sounds higher
 * A recording already has its own gusts and waves, so its breath is shallow.
 */
export const REAL={
  wind_rumble:{loop:'wind',  volume:.36,low:[30,45],   high:[220,620],  breath:.12,rate:[.80,1.10]},
  wind_rush:  {loop:'wind',  volume:.62,low:[170,260], high:[900,3600], breath:.15,rate:[1.25,1.9]},
  water_run:  {loop:'hull',  volume:.66,low:[150,260],high:[1700,9500],breath:.10,rate:[.82,1.22]},
  spray:      {loop:'spray', volume:.60,low:[700,1000],high:[4200,11000],breath:.22,rate:[.95,1.35]},
  water_drops:{loop:'stream',volume:.36,low:[350,500], high:[2600,8000],breath:.15,rate:[.90,1.20]},
  water_chop: {loop:'chop',  volume:.46,low:[80,110],  high:[700,2400], breath:.35,rate:[.75,1.10]},
  canopy:     {loop:'canopy',volume:.24,low:[130,170], high:[700,2600], breath:.45,rate:[.75,1.25]},
  reef:       {loop:'waves', volume:.95,low:[40,45],  high:[500,1900], breath:.15,rate:[.62,.68]},
  reef_wash:  {loop:'waves', volume:.42,low:[240,300], high:[1600,6000],breath:.20,rate:[.78,.84]},
  beach:      {loop:'waves', volume:.36,low:[200,240], high:[2600,8000],breath:.15,rate:[1.02,1.08]},
};
/** Reads them one after the other (a phone has little room). on(name, sound) for each that came in; resolves to how many did */
export async function loadRecordings(A,on,get=f=>fetch(new URL('world/data/sound/'+f+'.mp3',import.meta.url)).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.arrayBuffer()})){
  if(!A.decodeAudioData)return 0;let n=0;
  for(const f of['hull','hits','wind','spray','chop','stream','canopy','waves'])try{const b=await get(f),s=await new Promise((ok,no)=>{const p=A.decodeAudioData(b,ok,no);p?.then?.(ok,no)});on(f,s);n++}catch(e){console.warn('sound',f,e?.message||e)}
  return n}
