// The buoy course: six buoys to pass one after the other, across the wind and slowly down it. No drawing in it. Test: node --test tests/course.test.mjs
const {sin,cos,hypot}=Math;
export const NEAR=8;   // how close one has to pass (m)
/** Buoys left and right across the wind, the first some way off. ok(X, Z): can one ride there, with a little room. null when the lagoon is too small */
export function layCourse(X,Z,from,ok,n=6){const to=from+Math.PI,at=(a,d)=>[X+cos(to)*a+sin(to)*d,Z+sin(to)*a-cos(to)*d],clear=(p,q)=>{for(let i=0;i<=10;i++)if(!ok(p[0]+(q[0]-p[0])*i/10,p[1]+(q[1]-p[1])*i/10))return false;return true};
  for(const wide of[85,65,48])for(const down of[14,9,5])for(const start of[12,0,-20,-45])for(const first of[1,-1]){const l=Array.from({length:n},(_,k)=>at((k%2?-1:1)*first*wide,start+k*down));if(l.every((p,k)=>clear(k?l[k-1]:[X,Z],p)))return l.map(([x,z])=>({X:x,Z:z}))}
  return null}
export function createCourse(buoys){let next=0,time=0,done=false;
  return{buoys,get next(){return next},get time(){return time},get done(){return done},
    /** says 'buoy' or 'finish' when one has just been passed. The clock starts with the first metres ridden */
    step(dt,r){if(done)return null;if(time||r.speed>1.5)time+=dt;const b=buoys[next];if(hypot(b.X-r.X,b.Z-r.Z)>NEAR)return null;next++;done=next===buoys.length;return done?'finish':'buoy'}}}
