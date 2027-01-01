// Real recordings for the sound: breaking sea, wind, splashes, palms, a reef under water. sound.js makes all its noises itself and plays those at once; when a recording has come in it takes
// over from the made noise, softly. Without a connection, or where one cannot be read, the made noise simply goes on. Who recorded them: AUDIO_CREDITS.md. Cut by tools/sound/build.py.

/** each loop: how long one round is (s). In the file it begins PAD seconds in and has some more behind it, so that it runs round without a gap even where a browser starts an mp3 a little late */
export const PAD=.25,LOOPS={water:18,wind:41,spray:7,chop:9.5,lap:8,reef:31,shore:24,palms:15,night:11,under:20};
/** hits.mp3: where each short sound begins and how long it is (s) */
export const HITS={fall1:[0.200,1.000],fall2:[1.400,1.069],fall3:[2.669,1.243],land1:[4.112,1.200],land2:[5.512,1.100],land3:[6.812,0.665],land4:[7.677,1.100],slap1:[8.977,0.550],slap2:[9.727,0.700],slap3:[10.627,0.600],slap4:[11.427,0.500],slap5:[12.127,0.650],out1:[12.977,0.675],out2:[13.852,0.747],swish1:[14.799,0.356],swish2:[15.355,0.550],swish3:[16.105,0.556],step1:[16.861,0.350],step2:[17.411,0.350],step3:[17.961,0.350],step4:[18.511,0.350],step5:[19.061,0.350],wade1:[19.611,0.280],wade2:[20.091,0.391],wade3:[20.682,0.378],flap1:[21.260,0.450],flap2:[21.910,0.450],flap3:[22.560,0.450],flap4:[23.210,0.450],flap5:[23.860,0.359],craw1:[24.419,0.399],craw2:[25.018,0.440],craw3:[25.658,0.468],craw4:[26.325,0.483],bubble1:[27.008,2.200],bubble2:[29.408,2.200]};
/**
 * What of LAYERS (sound.js) is different when a recording plays: volume, low, high and breath as there, and
 *   loop   which recording
 *   rate   how fast it runs [at no drive, at full drive]: water that goes by faster sounds higher
 * A recording already has its own gusts and waves, so its breath is shallow.
 */
export const REAL={
  wind_rumble:{loop:'wind',  volume:.52,low:[35,45],   high:[200,560],  breath:.10,rate:[.84,1.12]},
  wind_rush:  {loop:'wind',  volume:.62,low:[190,280], high:[800,3000], breath:.14,rate:[1.12,1.55]},
  water_run:  {loop:'water', volume:.66,low:[150,260], high:[1700,9500],breath:.10,rate:[.84,1.16]},
  spray:      {loop:'spray', volume:.58,low:[700,1000],high:[4200,11000],breath:.22,rate:[.95,1.25]},
  water_drops:{loop:'spray', volume:.12,low:[1500,2200],high:[4500,11000],breath:.35,rate:[1.1,1.4]},
  water_chop: {loop:'chop',  volume:.46,low:[80,110],  high:[700,2400], breath:.35,rate:[.75,1.10]},
  slosh:      {loop:'lap',   volume:.78,low:[180,230], high:[2400,5200],breath:.30,rate:[.74,.98]},
};
/** what is read at the start, in this order; the others when they are first needed: palms near trees, night after dark, under when his head goes under */
export const FIRST=['water','hits','wind','spray','chop','lap','reef','shore'];
const fetched=f=>fetch(new URL('world/data/sound/'+f+'.mp3',import.meta.url)).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.arrayBuffer()});
/** Reads recordings one after the other, for a phone has little room and Safari falls over when many are unpacked at once. rate: how finely they are kept in memory. on(name, sound) for each that came in, lost(name, why) for each that did not. Resolves to how many did */
export async function loadRecordings(A,on,{list=FIRST,rate=0,lost=(f,e)=>console.warn('sound',f,e?.message||e),get=fetched}={}){
  if(!A.decodeAudioData)return 0;let n=0,D=A;const O=globalThis.OfflineAudioContext;if(rate&&O&&rate<A.sampleRate)try{D=new O(1,1,rate)}catch{}
  const read=(C,b)=>new Promise((ok,no)=>{const p=C.decodeAudioData(b,ok,no);p?.then?.(ok,no)});
  for(const f of list)try{const b=await get(f);let s;if(D===A)s=await read(A,b);else{const copy=b.slice(0);try{s=await read(D,b)}catch{D=A;s=await read(A,copy)}}on(f,s);n++}catch(e){lost(f,e)}
  return n}
