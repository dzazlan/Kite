// Talking to each other in the open lagoon. Off until somebody turns it on. It goes over the connections that online.js has anyway, straight from one device to the other, and is kept nowhere.
// 1 near: one hears and is heard by those within RANGE who have voice on too. 2 everybody: also farther away, by those who chose the same. Who is out of reach is not sent anything: his sound is taken off the line, not only turned down.
export const CLOSE=40,RANGE=300;
/** do these two hear each other? d: metres between them. was: they did a moment ago, then it lasts a little longer, so that it does not chop at the edge */
export const hears=(a,b,d,was=false)=>a>0&&b>0&&(a===2&&b===2||d<RANGE*(was?1.12:1));
/** how loud he is, 0 to 1. An iPhone does not let a page turn a voice down: there it is full until RANGE */
export const loudAt=(a,b,d)=>a===2&&b===2?1:Math.max(.06,Math.min(1,1-(d-CLOSE)/(RANGE-CLOSE)))**1.4;
/** room: from online.js. on(): something changed. mic: how to get the microphone, sound: makes what plays a stream */
export function createVoice({room,on=()=>{},mic=()=>navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}}),sound=()=>new Audio()}){
  const all=new Map();let mode=0,state='off',track=null,stream=null,muted=false,away=false,shut=false,turn=0;
  const peer=id=>{let p=all.get(id);if(!p)all.set(id,p={live:false,line:null,busy:false,sent:undefined,stream:null,audio:null});return p};
  const set=()=>{if(track)track.enabled=!muted&&!away},play=a=>a.play?.()?.catch?.(()=>{}),wake=()=>{for(const p of all.values())if(p.audio?.paused)play(p.audio)};globalThis.addEventListener?.('pointerdown',wake);
  const quiet=p=>{if(!p.audio)return;p.audio.pause?.();p.audio.srcObject=null;p.audio=null},drop=()=>{for(const t of stream?.getTracks()||[]){t.onended=null;t.stop()}stream=track=null};
  // my sound on his line: put there the first time it is wanted, later only the track is taken off and put back, which needs no new agreement between the two
  const feed=async(id,p)=>{const want=p.live?track:null;if(p.busy||p.sent===want||!p.line&&!want)return;p.busy=true;try{if(p.line)await p.line.replaceTrack(want);else{await room.addStream(stream,{target:id});p.line=room.getPeers()[id]?.connection?.getSenders?.().find(s=>s.track===want)||null;if(!p.line){room.removeStream(stream,{target:id});throw Error('no line')}}p.sent=want}catch(e){console.warn('Voice',e?.name||e);p.sent=want}finally{p.busy=false}};
  const hear=p=>{if(!p.live||!p.stream){quiet(p);return}if(p.audio?.srcObject!==p.stream){quiet(p);const a=p.audio=sound();a.autoplay=true;a.playsInline=true;a.srcObject=p.stream;play(a)}try{p.audio.volume=p.loud}catch{}};
  room.onPeerStream((s,{peerId})=>{if(shut||!s.getAudioTracks().length)return;const p=peer(peerId);p.stream=s;hear(p)});
  return{get mode(){return mode},get state(){return state},get muted(){return muted},get talking(){return[...all].filter(([,p])=>p.live).map(([id])=>id)},
    /** 0 off, 1 near, 2 everybody. Asks for the microphone when it is turned on; without one he can listen */
    async set(m){if(shut||m===mode)return;const was=mode;mode=m;if(!m){turn++;state='off';muted=false;for(const p of all.values()){p.live=false;hear(p)}await Promise.all([...all].map(([id,p])=>feed(id,p)));if(!mode)drop();return on()}
      if(was)return on();const mine=++turn;state='starting';on();let s=null;try{s=await mic()}catch(e){console.warn('Microphone',e?.name)}
      if(shut||mine!==turn){for(const t of s?.getTracks()||[])t.stop();return}
      drop();stream=s;track=s?.getAudioTracks()[0]||null;if(track)track.onended=()=>{drop();state='listening';on()};set();state=track?'on':'listening';on()},
    mute(v){muted=v;set();on()},
    /** the page is not in front: nothing is sent */
    away(v){away=v;set();if(!v)wake()},
    /** a few times a second. list: people() of online.js: {id, voice, away} */
    step(list){if(shut)return;const now=new Set();let news=false;for(const q of list){now.add(q.id);if(!q.voice&&!all.has(q.id))continue;const p=peer(q.id),live=state!=='off'&&hears(mode,q.voice,q.away,p.live);if(live!==p.live){p.live=live;news=true}p.loud=loudAt(mode,q.voice,q.away);hear(p);feed(q.id,p)}
      const there=room.getPeers();for(const[id,p]of all)if(!now.has(id)){if(p.live){p.live=false;news=true}hear(p);feed(id,p);if(!there[id])all.delete(id)}if(news)on()},
    leave(){if(shut)return;shut=true;turn++;mode=0;state='off';globalThis.removeEventListener?.('pointerdown',wake);for(const p of all.values())quiet(p);all.clear();drop()}}}
