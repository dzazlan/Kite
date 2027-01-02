// What of the sea reaches each part of Shaviyani. The atoll is no shut ring but a chain of reefs with wide gaps, so a swell comes in between them, spreads out behind, and meets reef after reef;
// and the wind raises waves of its own over the open water in the middle (Jazlan's Shaviyani guide, page 4, and atlas, page 2).
// Every direction a swell comes from is followed over the map, one row after the other: over deep water it goes on, a reef takes it away. No drawing in it. Test: node --test tests/reach.test.mjs
const {min,max,abs,sin,cos,hypot,sqrt,round,floor,PI}=Math,clamp=(x,a,b)=>min(b,max(a,x));
export const REACH={
  cell:320,        // metres a square of the map is wide
  ways:24,         // directions that are followed
  spread:7,        // how narrow a swell is: its strength goes with cos(half the angle)^(2 spread). 7 is some 29 degrees to each side
  round:.05,       // share of it that comes from all round: old swells, and waves thrown back by reefs
  out:600,         // so far outside its edge a reef is asked what arrives (m)
  lee:.55,         // what bends round a reef to the side that looks away, as a share of the height
  fetch:40e3,      // open water beyond the map (m)
  top:4,wind:2.5,  // heights that fill the picture's red and alpha (m)
};
/** land and reef as squares: 1 open water, 0 shut. over: the picture of the whole atoll (its second plane is the depth, its fourth the reef's edge), O: what it covers */
export function openWater(over,O){const k=round(REACH.cell/O.mpp),nx=floor(O.nx/k),nz=floor(O.nz/k),on=O.nx*O.nz,T=new Float32Array(nx*nz);
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let n=0;for(let b=0;b<k;b++)for(let a=0;a<k;a++){const o=(j*k+b)*O.nx+i*k+a;if(over[on+o]<115||over[o]>120)n++}T[j*nx+i]=1-n/(k*k)}   // 115: some 6 m of water
  return{T,nx,nz,X0:O.X0,Z0:O.Z0,cell:REACH.cell}}
/** one direction across the map. a: where it runs to, atan2(z,x). edge(i,j): what comes in from outside; grow: metres of fetch gained with each step, in place of a share */
function cross(g,a,edge,grow,E){const{T,nx,nz}=g,dx=cos(a),dz=sin(a),flat=abs(dx)>=abs(dz),slope=flat?dz/abs(dx):dx/abs(dz),N=flat?nx:nz,M=flat?nz:nx,back=(flat?dx:dz)<0,len=grow?g.cell/max(abs(dx),abs(dz)):0,one=flat?nx:1,row=flat?1:nx;
  for(let n=0;n<N;n++){const p=back?N-1-n:n,q=back?p+1:p-1,from=c=>n===0||c<0||c>=M?edge(flat?q:c):E[c*one+q*row];
    for(let m=0;m<M;m++){const f=m-slope,c=floor(f),t=f-c,o=m*one+p*row,v=from(c)*(1-t)+(t>0?from(c+1)*t:0);E[o]=grow?min(REACH.fetch,v+len)*T[o]:v*T[o]}}
  return E}
/** evened out a little, over open water only: no shadow has a hard edge */
function even(g,A){const{T,nx,nz}=g,B=A.slice();for(let j=1;j<nz-1;j++)for(let i=1;i<nx-1;i++){let v=0,w=0;for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const o=(j+b)*nx+i+a,k=T[o]*(a&&b?.5:a||b?1:2);v+=B[o]*k;w+=k}if(w>.3)A[j*nx+i]=v/w}return A}
/** the whole sea. east, west: {m, from} the swell outside on either side; wind: {from, ms}. mid: X of the middle of the atoll. Gives data (RGBA, a byte each: height of the swell, where it runs to, height of the wind's waves) */
export function seaOver(g,{east,west,wind,mid=-38000}){const{nx,nz}=g,n=nx*nz,e=new Float32Array(n),x=new Float32Array(n),z=new Float32Array(n),E=new Float32Array(n),F=new Float32Array(n),W=REACH.ways,toward=d=>((1+cos(d))/2)**REACH.spread;let sum=0;
  for(let k=0;k<W;k++)sum+=toward((k+.5)/W*2*PI);
  const split=(mid-g.X0)/g.cell;
  for(const[s,side]of[[east,1],[west,-1]])for(let k=0;k<W;k++){const from=(k+.5)/W*2*PI,w=(1-REACH.round)*toward(from-s.from)/sum+REACH.round/W;if(w<.002)continue;
    const a=Math.atan2(cos(from),-sin(from)),c=cos(a),d=sin(a),q=w*s.m*s.m;cross(g,a,i=>clamp(.5+side*(i-split)/40,0,1),0,E);for(let o=0;o<n;o++){const v=E[o]*q;e[o]+=v;x[o]+=v*c;z[o]+=v*d}}
  const wa=Math.atan2(cos(wind.from),-sin(wind.from));for(const[a,w]of[[-.55,.14],[-.27,.22],[.03,.28],[.29,.22],[.56,.14]]){cross(g,wa+a,()=>REACH.fetch,1,E);for(let o=0;o<n;o++)F[o]+=w*E[o]}
  for(const A of[e,x,z,F,e,F])even(g,A);
  const data=new Uint8Array(n*4),blow=.0016*wind.ms/sqrt(9.81);for(let o=0;o<n;o++){const l=hypot(x[o],z[o])||1;data[o*4]=round(clamp(sqrt(e[o])/REACH.top,0,1)*255);data[o*4+1]=round((x[o]/l*.5+.5)*255);data[o*4+2]=round((z[o]/l*.5+.5)*255);data[o*4+3]=round(clamp(blow*sqrt(F[o])/REACH.wind,0,1)*255)}
  return data}
/** at one place: {m, x, z, wind}: height of the swell, where it runs to, height of the wind's waves */
export function read(g,data,X,Z,out={}){const fx=clamp((X-g.X0)/g.cell-.5,0,g.nx-1.001),fz=clamp((Z-g.Z0)/g.cell-.5,0,g.nz-1.001),i=floor(fx),j=floor(fz),a=fx-i,b=fz-j,o=(j*g.nx+i)*4,r=g.nx*4,q=c=>((data[o+c]*(1-a)+data[o+4+c]*a)*(1-b)+(data[o+r+c]*(1-a)+data[o+r+4+c]*a)*b)/255;
  const x=q(1)*2-1,z=q(2)*2-1,l=max(hypot(x,z),.05);out.m=q(0)*REACH.top;out.x=x/l;out.z=z/l;out.wind=q(3)*REACH.wind;return out}
/** what of it a side of a reef takes, in metres. r: read() REACH.out metres outside; n: the way out to sea; wind: where the wind blows to [x, z] */
export const takes=(r,nx,nz,wx,wz)=>{const f=c=>max(0,.06+.94*c)**.8,s=f(-(r.x*nx+r.z*nz)),L=REACH.lee**2;return hypot(r.m*sqrt(s*s+L*(1-s*s)),r.wind*f(-(wx*nx+wz*nz)))};
