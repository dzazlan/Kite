// The replay after a jump. The tape keeps what was drawn of the rider, his gear and his lines over the last seconds as plain numbers, never a picture:
// one block of memory, made with the first ride, that is written over and over. Knows nothing of the screen or of three.js. Test: node --test tests/replay.test.mjs
const {min,max,floor,sin,PI}=Math,clamp=(x,a=0,b=1)=>min(b,max(a,x)),smooth=x=>(x=clamp(x))*x*(3-2*x);
export const SECS=12,RATE=30,HEAD=12;   // seconds kept, pictures a second, exact numbers in front of each (time, place and the like)
/** floats: numbers a picture takes. The tape: put() while he rides, at() while it is played */
export function createTape(floats,{secs=SECS,rate=RATE}={}){const N=Math.ceil(secs*rate);let head=null,data=null,n=0,last=-1,now=0,due=0;
  const slot=i=>(i%N+N)%N;
  return{get now(){return now},get bytes(){return data?data.byteLength+head.byteLength:0},get from(){return n?head[slot(last-n+1)*HEAD]:0},get to(){return n?head[slot(last)*HEAD]:0},
    clear(){n=0;last=-1;due=0},
    /** goes on by dt; write(head,data,h,d) puts one picture down when it is time for one */
    put(dt,write){now+=dt;if((due-=dt)>0)return false;due=max(0,due+1/rate);head??=new Float64Array(N*HEAD);data??=new Float32Array(N*floats);last++;const s=slot(last);write(head,data,s*HEAD,s*floats);head[s*HEAD]=now;n=min(N,n+1);return true},
    /** the two pictures round a time and how far it is between them: [head, data, place in head, in data, the same of the next one, part] */
    at(t){if(!n)return null;let a=last-n+1,b=last;while(b-a>1){const m=floor((a+b)/2);head[slot(m)*HEAD]<=t?a=m:b=m}const p=slot(a),q=slot(b),u=head[p*HEAD],v=head[q*HEAD];return{head,data,h:p*HEAD,d:p*floats,h2:q*HEAD,d2:q*floats,k:v>u?clamp((t-u)/(v-u)):0}}}}
/** is it worth a replay: every crash, a trick, a real jump. e: what rider.js says of the landing */
export const worth=e=>!!e&&(e.k==='wipe'||e.tricks?.length>0||e.height>1.5);
/** plays one jump: a run-up in real time, the air slowly (never longer than some 7 s), and the landing; after a crash longer, till the splash is down */
export function createReplay({off,land,from,to,crash=false}){const start=max(from,off-.9),end=min(to,land+(crash?1.7:.7)),air=max(.01,land-off),slow=clamp(air/5.5,.5,1);let t=start;
  return{start,end,slow,get t(){return t},get done(){return t>=end},/** 0 to 1 */get part(){return(t-start)/max(.01,end-start)},
    step(dt){const k=min(smooth((t-off+.35)/.35),smooth((land+(crash?.6:.1)-t)/.35));t=min(end,t+dt*(1+(slow-1)*k));return t}}}
/** where the camera stands: down the wind and low, so that he is seen from in front, and slowly round him. part: 0 to 1, side: which way he rides (1, -1) */
export const shot=(wind,side,part,{upright=false}={})=>({heading:wind+PI+side*(.95-1.15*smooth(part)),far:(upright?6.6:5.6)-.7*sin(PI*clamp(part)),el:.04+.05*part,fov:upright?66:52});
