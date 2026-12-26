// Wind in the ears and water under the board, made from noise. Nothing is loaded.
export function createSound(){
  let A=null,out,wind,water,on=true;
  const start=()=>{if(A){A.resume();return}const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return;A=new C();out=A.createGain();out.gain.value=on?1:0;out.connect(A.destination);
    const n=A.sampleRate*2,b=A.createBuffer(1,n,A.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    const layer=(type,f,q)=>{const s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain();s.buffer=b;s.loop=true;e.type=type;e.frequency.value=f;e.Q.value=q;g.gain.value=0;s.connect(e).connect(g).connect(out);s.start();return{f:e.frequency,g:g.gain}};
    wind=layer('bandpass',420,.6);water=layer('highpass',1500,.3)};
  const to=(p,v,s=.12)=>p.setTargetAtTime(v,A.currentTime,s);
  return{start,get on(){return on},toggle(){on=!on;start();if(A)to(out.gain,on?1:0,.05);return on},
    /** speed and wind in m/s; quiet when paused */
    step(speed,air,blow,paused){if(!A)return;const v=paused?0:1;to(wind.g,v*Math.min(.16,.015+blow*.006+speed*.005));to(wind.f,300+blow*22+speed*18);to(water.g,air||paused?0:Math.min(.09,speed*.009))},
    splash(k){if(!A)return;water.g.cancelScheduledValues(A.currentTime);water.g.setValueAtTime(Math.min(.4,.12+k*.05),A.currentTime);to(water.g,.02,.18)}}}
