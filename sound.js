// Wind in the ears and water under the board, made from noise. Nothing is loaded.
export function createSound(){
  let A=null,out,wind,water,motor,on=true;
  const start=()=>{if(A){A.resume();return}const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)return;A=new C();out=A.createGain();out.gain.value=on?1:0;out.connect(A.destination);
    const n=A.sampleRate*2,b=A.createBuffer(1,n,A.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;
    const layer=(type,f,q)=>{const s=A.createBufferSource(),e=A.createBiquadFilter(),g=A.createGain();s.buffer=b;s.loop=true;e.type=type;e.frequency.value=f;e.Q.value=q;g.gain.value=0;s.connect(e).connect(g).connect(out);s.start();return{f:e.frequency,g:g.gain}};
    wind=layer('bandpass',420,.6);water=layer('highpass',1500,.3);
    // the jet ski's motor: two rough tones through a filter that opens with the gas, and its exhaust in the water
    const g=A.createGain(),e=A.createBiquadFilter(),l=[['sawtooth',1],['square',.5]].map(([t,k])=>{const o=A.createOscillator();o.type=t;o.frequency.value=40*k;o.connect(e);o.start();return[o.frequency,k]});e.type='lowpass';e.frequency.value=200;e.Q.value=1.2;g.gain.value=0;e.connect(g).connect(out);motor={g:g.gain,l,e:e.frequency,n:layer('bandpass',240,.8)}};
  const to=(p,v,s=.12)=>p.setTargetAtTime(v,A.currentTime,s);
  return{start,get on(){return on},set(v){on=v;if(A){A.resume();to(out.gain,on?1:0,.05)}},
    /** speed and wind in m/s; quiet when paused */
    step(speed,air,blow,paused){if(!A)return;const v=paused?0:1;to(wind.g,v*Math.min(.16,.015+blow*.006+speed*.005));to(wind.f,300+blow*22+speed*18);to(water.g,air||paused?0:Math.min(.09,speed*.009))},
    /** gas 0 to 1, speed in m/s; in the air the jet has nothing to push and the motor races */
    engine(gas,runs,speed=0,air=false){if(!A)return;const v=runs?1:0,r=42+Math.min(1,gas*.62+speed/28*.38+(air?.25*gas:0))*92;to(motor.g,v*(.028+.050*gas),.08);for(const[f,k]of motor.l)to(f,r*k,.09);to(motor.e,170+gas*620+speed*9,.09);to(motor.n.g,v*(.02+.09*gas),.1);to(motor.n.f,180+gas*320)},
    /** two soft notes: something was found */
    chime(){if(!A)return;[659,988].forEach((f,i)=>{const o=A.createOscillator(),g=A.createGain(),t=A.currentTime+i*.13;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+.02);g.gain.exponentialRampToValueAtTime(.0006,t+.8);o.connect(g).connect(out);o.start(t);o.stop(t+.85)})},
    splash(k){if(!A)return;water.g.cancelScheduledValues(A.currentTime);water.g.setValueAtTime(Math.min(.4,.12+k*.05),A.currentTime);to(water.g,.02,.18)}}}
