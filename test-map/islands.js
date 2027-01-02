// The islands to find with the jet ski: every piece of land on the small picture of the atoll, and which ones somebody has been to. No drawing in it. Test: node --test tests/ski.test.mjs
const REACH=130;   // how near its beach one has to come (m)
/** picture: {nx, nz, mpp, X0, Z0, data} as world.chart() gives it. Gives [{X, Z, r, n}]: middle, radius to its furthest point, dots */
export function findIslands({nx,nz,mpp,X0,Z0,data}){const land=i=>data[i*4]===74&&data[i*4+1]===122||data[i*4]===238&&data[i*4+1]===226,seen=new Uint8Array(nx*nz),out=[];
  for(let i=0;i<nx*nz;i++){if(seen[i]||!land(i))continue;const l=[i];seen[i]=1;for(let k=0;k<l.length;k++){const x=l[k]%nx,z=l[k]/nx|0;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const u=x+a,w=z+b,j=w*nx+u;if(u>=0&&w>=0&&u<nx&&w<nz&&!seen[j]&&land(j)){seen[j]=1;l.push(j)}}}
    const p=l.map(j=>[X0+(j%nx+.5)*mpp,Z0+((j/nx|0)+.5)*mpp]),X=p.reduce((a,q)=>a+q[0],0)/p.length,Z=p.reduce((a,q)=>a+q[1],0)/p.length;out.push({X,Z,r:Math.max(...p.map(q=>Math.hypot(q[0]-X,q[1]-Z)))+mpp/2,n:l.length,p})}
  return out}
const id=q=>Math.round(q.X)+','+Math.round(q.Z),away=(q,X,Z)=>q.p?Math.min(...q.p.map(([x,z])=>Math.hypot(x-X,z-Z)))-40:Math.hypot(q.X-X,q.Z-Z)-q.r;
/** saved: what .saved gave the last time */
export function createFinds(list,saved=[]){const been=new Set(saved);const far=(q,X,Z)=>Math.hypot(q.X-X,q.Z-Z)-q.r;
  return{list,get count(){return list.filter(q=>been.has(id(q))).length},get saved(){return[...been]},has:q=>been.has(id(q)),
    /** metres from a place to the nearest beach of an island */
    away:(q,X,Z)=>Math.max(0,away(q,X,Z)),
    /** the island one has just come to for the first time, or null */
    step(X,Z){for(const q of list)if(far(q,X,Z)<REACH&&!been.has(id(q))&&away(q,X,Z)<REACH){been.add(id(q));return q}return null},
    /** the nearest one still to find */
    next(X,Z){let b=null,d=1e9;for(const q of list){const e=far(q,X,Z);if(e<d&&!been.has(id(q))){d=e;b=q}}return b}}}
