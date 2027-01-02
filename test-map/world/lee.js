// What land keeps off the water: how much of the swell that crosses the reef, and of the longer wind waves, gets to a place. No drawing in it. Test: node --test tests/lee.test.mjs
// Farukolhu's inner lagoon has forest all round it: no swell comes in there, and the wind has some 300 m of water. After the rule for a short fetch (H = .0016 sqrt(g F) U / g) 20 knots
// raise about 10 cm on that, waves of a second or less: these are the ripples the sea has anyway (tWaves). Waves of 3 to 4 s need a kilometre and more.
import {loss,guess} from './canopy.js';
const {sin,cos,min,max,round,exp}=Math,sst=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
export const N=128,CELL=12,FAR=1500;
// many directions close together: with a few, the calm behind an island had hard edges like slices of a cake
const SWELL=[-1.3,-1.08,-.86,-.64,-.42,-.2,0,.2,.42,.64,.86,1.08,1.3].map(a=>[a,cos(a)**1.5]),WIND=[-.6,-.42,-.26,-.12,0,.12,.26,.42,.6].map(a=>[a,exp(-a*a*4)]);
/** share 0 to 1 of the swell, from how much of the view towards it is free */
export const swellOf=free=>sst(.18,.62,free);
/** the metres of open water upwind, in which the wind's waves have grown, kept in one byte: 0 to 1 for 0 to 1500 m, finer for the short ones. It begins at the last land or at the reef, for there the sea's own waves break */
export const windOf=fetch=>Math.sqrt(min(1,max(0,fetch)/FAR));
export const fetchOf=v=>v*v*FAR;
/** the ripples on the water: what the trees upwind leave of the wind (canopy.js), and the way they need to grow */
export const grown=f=>max(.12,min(1,Math.sqrt(f/900)));   // their height goes with the root of the way the wind has over the water
/** at(X,Z): {sd, e, veg}. A square of N cells round a place, worked out a few lines at a time: begin(), then step(lines) until it says true. out: bytes, four a cell: swell, wind waves, ripples */
/** cover(X,Z): [height, density] of the trees there, or null where none are known: then the painted green decides */
export function createLee(at,cover=()=>null){const sd=new Float32Array(N*N),e=new Float32Array(N*N),sea=new Float32Array(N*N),tall=new Float32Array(N*N),dense=new Float32Array(N*N),raw=new Float32Array(N*N*3),pair=[0,0],out=new Uint8Array(N*N*4);let ox=0,oz=0,line=0,rays=null;
  // metres to the next land, or FAR when the end of the square comes first; for the swell also when the reef on the ocean side does, for there it comes in. The ground under the place itself and next to it does not count
  let edge=0;const ray=(i,j,dx,dz,swell)=>{const in_=e[j*N+i]>25;edge=0;for(let k=1;k*CELL<FAR;k++){const a=round(i+dx*k),b=round(j+dz*k);if(a<0||b<0||a>=N||b>=N)return FAR;const o=b*N+a;if(sd[o]>(k>2?-6:14))return k*CELL;if(in_&&!edge&&e[o]<12)edge=k*CELL;if(swell&&e[o]<40&&sea[o]>.4)return FAR}return FAR};
  // the trees upwind, on three lines beside each other
  const wood=(i,j,[dx,dz])=>loss((k,s)=>{const a=round(i+dx*k-dz*s*1.5),b=round(j+dz*k+dx*s*1.5);if(a<0||b<0||a>=N||b>=N)return null;const o=b*N+a;if(!dense[o])return null;pair[0]=tall[o];pair[1]=dense[o];return pair});
  return{out,N,
    /** X, Z: the middle. swell, wind: where they run to, [x, z] of length 1 */
    begin(X,Z,swell,wind){ox=X-N*CELL/2;oz=Z-N*CELL/2;line=0;const from=([x,z],a)=>[-(x*cos(a)-z*sin(a)),-(x*sin(a)+z*cos(a))];rays={s:SWELL.map(([a,w])=>[...from(swell,a),w]),w:WIND.map(([a,w])=>[...from(wind,a),w])};return[ox,oz]},
    step(lines=6){for(;lines-->0&&line<N*2+1;line++){const j=line%N;
      // last, all of it is softened a little, water with water only: waves bend round a corner
      if(line===N*2){for(let b=0;b<N;b++)for(let a=0;a<N;a++){const o=b*N+a;for(let c=0;c<3;c++){let v=raw[o*3+c]*4,n=4;if(sd[o]<=0)for(const[x,y]of[[1,0],[-1,0],[0,1],[0,-1],[2,0],[-2,0],[0,2],[0,-2]]){const u=a+x,w=b+y;if(u<0||w<0||u>=N||w>=N)continue;const q=w*N+u;if(sd[q]<=0){v+=raw[q*3+c];n++}}out[o*4+c]=v/n*255}out[o*4+3]=255}continue}
      for(let i=0;i<N;i++){const o=j*N+i;if(line<N){const X=ox+(i+.5)*CELL,Z=oz+(j+.5)*CELL,g=at(X,Z),c=g.sd>-8&&cover(X,Z)||(g.sd>2?guess(g.veg):null);sd[o]=g.sd;e[o]=g.e;sea[o]=g.open??1;tall[o]=c?c[0]:0;dense[o]=c?c[1]:0;continue}
        let s=0,q=0,f=0,z=0,F=0;for(const[x,y,w]of rays.s){q+=w;if(ray(i,j,x,y,true)>=FAR)s+=w}for(const[x,y,w]of rays.w){z+=w;const r=ray(i,j,x,y);f+=r*w;F+=(edge||r)*w}f/=z;F/=z;raw[o*3]=swellOf(s/q);raw[o*3+1]=windOf(F);raw[o*3+2]=sd[o]>0?1:(1-wood(i,j,rays.w[4]))*grown(f)}}return line>=N*2+1}}}
