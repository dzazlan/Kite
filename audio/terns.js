// When the terns call: who, and how excited. The birds themselves are birds.js's. No sound in it. Test: node --test tests/audio.test.mjs
const min=Math.min;
/** calls a second of one bird, and what it says [chit, tsip, chrrut, song, alarm]. rest: on the sand; round: one that flies a turn by itself; up: the flock has been startled; hunt: over the lagoon; eager: it hovers over a fish */
export const MOOD={rest:{often:.055,says:[42,20,14,16,8]},round:{often:.10,says:[35,20,10,35,0]},up:{often:.34,says:[22,10,12,8,48]},hunt:{often:.085,says:[45,20,5,30,0]},eager:{often:.20,says:[30,35,15,20,0]}};
export const SAYS=['chit','tsip','chrrut','song','alarm'],FAR=260,MOST=8;
/** the mood of a bird as birds.js gives it; null for those that are no black-naped terns: others have other voices */
export const mood=b=>b.kind==='bank'?(b.mode==='wheel'||b.mode==='fly'?(b.solo?'round':'up'):'rest'):b.kind==='naped'?(b.mode==='hover'||b.mode==='dive'?'eager':'hunt'):null;
/** The calls of the next dt seconds: [{b, kind, d}]. off(b): metres to a bird. However many there are, never more than MOST a second; those near by are heard first. By night they mostly sleep */
export function chorus(birds,off,dt,night=0,rnd=Math.random){const l=[];let sum=0,near=0;for(const b of birds){const m=mood(b);if(!m)continue;const d=off(b);if(d>FAR)continue;const o=MOOD[m].often*(1-.85*night);l.push({b,m,d,w:o/(1+d/40)});sum+=o;near+=o/(1+d/40)}
  if(!l.length)return l;const out=[];let n=min(MOST,sum)*dt;n=Math.floor(n)+(rnd()<n%1?1:0);while(n-->0){let r=rnd()*near,q=l[l.length-1];for(const e of l)if((r-=e.w)<0){q=e;break}const s=MOOD[q.m].says;let k=rnd()*s.reduce((a,v)=>a+v,0),i=0;while(i<4&&(k-=s[i])>=0)i++;out.push({b:q.b,d:q.d,kind:SAYS[i]})}return out}
