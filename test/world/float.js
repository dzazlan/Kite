// How any craft sits on the water and leaves it: kiteboard, jet ski, and boats to come. No drawing in it. Test: node --test tests/float.test.mjs
// h: where the bow points, 0 north and clockwise. Metres, seconds, radians.
const {sin,cos,min,max,abs}=Math,G=9.81,clamp=(x,a,b)=>min(b,max(a,x));

/** The water under a craft at four points: bow, stern, left and right. y: how high it rests, along: rise towards the bow, side: rise towards the right (both metres a metre) */
export function probe(height,X,Z,h,len,wid,out={}){const fx=sin(h),fz=-cos(h),rx=cos(h),rz=sin(h);
  const bow=height(X+fx*len,Z+fz*len),aft=height(X-fx*len,Z-fz*len),right=height(X+rx*wid,Z+rz*wid),left=height(X-rx*wid,Z-rz*wid);
  out.bow=bow;out.aft=aft;out.left=left;out.right=right;out.y=(bow+aft+left+right)/4;out.along=(bow-aft)/(2*len);out.side=(right-left)/(2*wid);return out}

/** gravity along the water's slope, m/s²: up a swell's face it holds a craft back, down it pushes it on. k: how much of it is felt */
export const slopePush=(along,k=1)=>-G*clamp(along,-.35,.35)*k;

/** A wave as a ramp. Give it the water's rise along the way the craft runs and its speed, every step. Once it has climbed a steep enough face and reaches the top,
    it returns the speed upwards (m/s) the craft leaves with; else 0. From: the slowest climb that throws it (m/s), keep: how much of the climb it keeps */
export function createCrest({from=1.3,keep=1,most=7}={}){let peak=0,wait=0;
  return{reset(){peak=0;wait=0},step(dt,along,speed){const climb=along*speed;wait-=dt;
    if(climb>peak)peak=climb;
    else if(peak>from&&climb<peak*.35&&wait<0){const v=min(most,peak*keep);peak=0;wait=1;return v}
    else peak=max(0,peak-dt*(climb<=0?8:2.5));
    return 0}}}
