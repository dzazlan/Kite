// What land keeps off the water: how much of the swell that crosses the reef, and of the longer wind waves, gets to a place. No drawing in it. Test: node --test tests/lee.test.mjs
// Farukolhu's inner lagoon has forest all round it: no swell comes in there, and the wind has some 300 m of water. After the rule for a short fetch (H = .0016 sqrt(g F) U / g) 20 knots
// raise about 10 cm on that, waves of a second or less: these are the ripples the sea has anyway (tWaves). Waves of 3 to 4 s need a kilometre and more.
const {sin,cos,min,max,round}=Math,sst=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
export const N=128,CELL=12,FAR=1500;
const SWELL=[-1.2,-.8,-.4,0,.4,.8,1.2].map(a=>[a,cos(a)]),WIND=[-.5,-.25,0,.25,.5];
/** share 0 to 1 of the swell, from how much of the view towards it is free */
export const swellOf=free=>sst(.18,.62,free);
/** the same for wind waves of some seconds, from the metres of free water upwind */
export const windOf=fetch=>sst(300,1150,fetch);
/** what is left of the wind on the water itself: a wood upwind takes most of it for the first hundred metres or two (as shelter() in wind.js, which is for the kite above the trees), and ripples need some way to grow */
export const calmBy=(t,d)=>t>0?.72*t*Math.exp(-d/((5+7*t)*13)):0;
export const grown=f=>max(.12,min(1,Math.sqrt(f/900)));   // their height goes with the root of the way the wind has over the water
/** at(X,Z): {sd, e, veg}. A square of N cells round a place, worked out a few lines at a time: begin(), then step(lines) until it says true. out: bytes, four a cell: swell, wind waves, ripples */
export function createLee(at){const sd=new Float32Array(N*N),e=new Float32Array(N*N),veg=new Float32Array(N*N),out=new Uint8Array(N*N*4);let ox=0,oz=0,line=0,rays=null;
  // metres to the next land, or FAR when the open sea (or the end of the square) comes first. The ground under the place itself and next to it does not count
  const ray=(i,j,dx,dz)=>{for(let k=1;k*CELL<FAR;k++){const a=round(i+dx*k),b=round(j+dz*k);if(a<0||b<0||a>=N||b>=N)return FAR;const o=b*N+a;if(sd[o]>(k>2?-6:14))return k*CELL;if(e[o]<40)return FAR}return FAR};
  // the trees upwind, on three lines beside each other: one tree is not a wood
  const wood=(i,j,[dx,dz])=>{let cut=0;for(let k=1;k<26;k++){let thick=0;for(const s of[-1.5,0,1.5]){const a=round(i+dx*k-dz*s),b=round(j+dz*k+dx*s);if(a<0||b<0||a>=N||b>=N)continue;const o=b*N+a;if(sd[o]>2)thick+=min(1,max(0,(veg[o]-.08)/.92))/3}cut=max(cut,calmBy(thick,k*CELL))}return cut};
  return{out,N,
    /** X, Z: the middle. swell, wind: where they run to, [x, z] of length 1 */
    begin(X,Z,swell,wind){ox=X-N*CELL/2;oz=Z-N*CELL/2;line=0;const from=([x,z],a)=>[-(x*cos(a)-z*sin(a)),-(x*sin(a)+z*cos(a))];rays={s:SWELL.map(([a,w])=>[...from(swell,a),w]),w:WIND.map(a=>from(wind,a))};return[ox,oz]},
    step(lines=6){for(;lines-->0&&line<N*2;line++){const j=line%N;for(let i=0;i<N;i++){const o=j*N+i;if(line<N){const g=at(ox+(i+.5)*CELL,oz+(j+.5)*CELL);sd[o]=g.sd;e[o]=g.e;veg[o]=g.veg||0;continue}
        let s=0,q=0,f=0;for(const[x,z,w]of rays.s){q+=w;if(ray(i,j,x,z)>=FAR)s+=w}for(const[x,z]of rays.w)f+=ray(i,j,x,z)/WIND.length;out[o*4]=swellOf(s/q)*255;out[o*4+1]=windOf(f)*255;out[o*4+2]=(sd[o]>0?1:(1-wood(i,j,rays.w[2]))*grown(f))*255;out[o*4+3]=255}}return line>=N*2}}}
