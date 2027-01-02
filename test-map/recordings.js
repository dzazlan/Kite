// Real recordings for the sound: breaking sea, wind, splashes, palms, a reef under water. sound.js makes all its noises itself and plays those at once; when a recording has come in it takes
// over from the made noise, softly. Without a connection, or where one cannot be read, the made noise simply goes on. Who recorded them: AUDIO_CREDITS.md. Cut by tools/sound/build.py.

/** each loop: how long one round is (s). In the file it begins PAD seconds in and has some more behind it, so that it runs round without a gap even where a browser starts an mp3 a little late */
export const PAD=.25,LOOPS={water:18,wind:41,spray:7,chop:9.5,lap:10.5,reef:31,shore:24,palms:15,night:11,under:20};
/** hits.mp3: where each short sound begins and how long it is (s) */
export const HITS={fall1:[0.200,2.500],fall2:[2.900,2.300],fall3:[5.400,2.400],fall4:[8.000,2.100],land1:[10.300,1.500],land2:[12.000,1.300],land3:[13.500,1.600],land4:[15.300,1.350],land5:[16.850,1.500],slap1:[18.550,0.550],slap2:[19.300,0.700],slap3:[20.200,0.600],slap4:[21.000,0.500],slap5:[21.700,0.650],out1:[22.550,0.900],out2:[23.650,0.900],out3:[24.750,0.900],swish1:[25.850,0.356],swish2:[26.406,0.550],swish3:[27.156,0.556],step1:[27.912,0.350],step2:[28.462,0.350],step3:[29.012,0.350],step4:[29.562,0.350],step5:[30.112,0.350],wade1:[30.662,0.280],wade2:[31.142,0.391],wade3:[31.733,0.378],flap1:[32.311,0.450],flap2:[32.961,0.450],flap3:[33.611,0.450],flap4:[34.261,0.450],flap5:[34.911,0.359],craw1:[35.470,0.399],craw2:[36.069,0.440],craw3:[36.709,0.468],craw4:[37.376,0.483],bubble1:[38.059,2.200],bubble2:[40.459,2.200]};
/** terns.mp3: the calls of the black-naped tern. Not recorded: made by tools/sound/terns.py after descriptions of its voice, and approved by Jazlan, who knows them */
export const TERNS={chit1:[0.200,0.141],chit2:[0.461,0.144],chit3:[0.725,0.151],chit4:[0.996,0.147],chit5:[1.262,0.145],chit6:[1.527,0.147],tsip1:[1.794,0.123],tsip2:[2.037,0.123],tsip3:[2.280,0.133],tsip4:[2.532,0.125],chrrut1:[2.777,0.223],chrrut2:[3.120,0.228],chrrut3:[3.467,0.214],chrrut4:[3.801,0.267],song1:[4.188,0.543],song2:[4.851,0.547],song3:[5.518,0.536],song4:[6.174,0.516],song5:[6.810,0.578],alarm1:[7.508,0.625],alarm2:[8.252,0.657],alarm3:[9.029,0.736],alarm4:[9.885,0.767],alarm5:[10.771,0.651]};
/**
 * What of LAYERS (sound.js) is different when a recording plays: volume, low, high and breath as there, and
 *   loop   which recording
 *   rate   how fast it runs [at no drive, at full drive]: water that goes by faster sounds higher
 * A recording already has its own gusts and waves, so its breath is shallow.
 */
export const REAL={
  wind_rumble:{loop:'wind',  volume:.52,low:[35,45],   high:[200,560],  breath:.10,rate:[.84,1.12]},
  wind_rush:  {loop:'wind',  volume:.62,low:[190,280], high:[800,3000], breath:.14,rate:[1.12,1.55]},
  water_run:  {loop:'water', volume:.66,low:[150,260], high:[1500,6200],breath:.05,rate:[.84,1.16]},
  spray:      {loop:'spray', volume:.58,low:[600,850],high:[3200,7200],breath:.08,rate:[.95,1.25]},
  water_chop: {loop:'chop',  volume:.46,low:[80,110],  high:[700,2400], breath:.35,rate:[.75,1.10]},
  slosh:      {loop:'lap',   volume:.54,low:[180,230], high:[2400,5200],breath:.30,rate:[.74,.98]},
};
/** what is read at the start, in this order; the others when they are first needed: palms near trees, night after dark, under when his head goes under, terns where there are some */
export const FIRST=['water','hits','wind','spray','chop','lap','reef','shore'];
const fetched=f=>fetch(new URL('../world/data/sound/'+f+'.mp3',import.meta.url)).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.arrayBuffer()});
/** Reads recordings one after the other, for a phone has little room and Safari falls over when many are unpacked at once. rate: how finely they are kept in memory. on(name, sound) for each that came in, lost(name, why) for each that did not. Resolves to how many did */
export async function loadRecordings(A,on,{list=FIRST,rate=0,lost=(f,e)=>console.warn('sound',f,e?.message||e),get=fetched}={}){
  if(!A.decodeAudioData)return 0;let n=0,D=A;const O=globalThis.OfflineAudioContext;if(rate&&O&&rate<A.sampleRate)try{D=new O(1,1,rate)}catch{}
  const read=(C,b)=>new Promise((ok,no)=>{const p=C.decodeAudioData(b,ok,no);p?.then?.(ok,no)});
  for(const f of list)try{const b=await get(f);let s;if(D===A)s=await read(A,b);else{const copy=b.slice(0);try{s=await read(D,b)}catch{D=A;s=await read(A,copy)}}on(f,s);n++}catch(e){lost(f,e)}
  return n}
