// HOW SHARP, HOW OFTEN. 60 pictures a second is the aim. Too slow: a coarser picture, but only as long as that really makes it quicker. Where it does not (a warm phone that Safari holds back, a busy moment), the picture stays
// sharp. What was taken away comes back when there is time again. 30 even pictures look calmer than 40 uneven ones, so then every second one is left out (half).
// No drawing in it. Test: node --test tests/pace.test.mjs
const {min,max}=Math;
/** window: pictures that are measured together, or secs, whatever is over first: a phone that lags must not wait for help. hot: from so many ms a picture on it may also go below the floor, down to deep times it: a phone that has got warm. cut: one step coarser; helps: a cut has to make it at least so much quicker; floor: never coarser than this; rest: windows without a new try after one that did not help */
export const PACE={window:60,secs:1.2,hot:45,deep:.72,cut:.84,up:1.07,helps:.92,rest:30,good:6,leave:25};
export function createPace({floor=.62,set=()=>{}}={}){
  let scale=1,half=false,rate=60,sum=0,num=0,good=0,rest=0,tried=null,raised=0,wait=1,low=floor,skip=0;const put=k=>{scale=k;set(k)},clean=()=>{sum=num=good=0;tried=null;raised=0};
  return{get scale(){return scale},get half(){return half},get rate(){return rate},
    /** begins anew: another quality, or riding again after a pause (then what it had learnt stays). The first second counts for nothing */
    start({floor:f,keep=false}={}){if(f)low=f;clean();skip=1;if(!keep){half=false;rest=0;wait=1;put(1)}},
    /** once a picture, dt in seconds since the one before. gives the ms of a full window, else 0 */
    step(dt){if(!(dt<.2))return 0;sum+=dt;if(++num<PACE.window&&sum<PACE.secs)return 0;const ms=sum/num*1000;sum=num=0;if(skip){skip--;return 0}rate=1000/ms;const slow=ms>(half?38:18.4);
      if(tried){const t=tried;tried=null;if(ms>t.ms*PACE.helps){put(t.from);rest=PACE.rest;if(!half&&ms>18.4&&ms<31)half=true;return ms}}
      if(!slow){rest=max(0,rest-1);good++;
        if(raised&&good>PACE.good){raised=0;wait=1}
        if(scale<1&&good>PACE.good*wait){raised=scale;good=0;put(min(1,scale*PACE.up))}
        else if(half&&scale>=1&&good>PACE.leave*wait){half=false;good=0;raised=-1}
        return ms}
      good=0;
      if(raised){if(raised<0)half=true;else put(raised);raised=0;wait=min(8,wait*2);return ms}   // it was too much: back, and wait longer before the next try
      if(rest>0){rest--;return ms}
      const least=ms>PACE.hot?low*PACE.deep:low;if(scale>least+.001){tried={from:scale,ms};put(max(least,scale*(ms>PACE.hot?.76:PACE.cut)))}else if(!half&&ms<31)half=true;
      return ms}}}
