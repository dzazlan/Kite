// What the trees take from the wind, by how tall and how dense they really stand. No drawing in it. Used by lee.js (the water) and wind.js (the kite). Test: node --test tests/canopy.test.mjs
const {min,max,exp,round,PI}=Math;
/** the bodies of trees.js: height of the top at size 1 (m), how wide the crown is (radius, m), and how much of the wind a crown with its stem holds: a palm is a tuft on a bare pole, a mangrove is dense down to the water */
export const TREE=[[14.1,2.5,.34],[14.1,2.5,.34],[8.5,2.7,.85],[6.1,3.1,.80],[9.8,1.7,.75],[5.1,2.6,.90],[4.5,2.7,.90],[3.1,2.2,1],[3.2,1.9,1],[5.0,1.6,.55],[4.9,1.8,1]];
export const GRID=12;
/** Tree by tree into squares of 12 m. add(X, Q): as trees.js keeps them (place and size, body in the last of Q); gives back how to take them out again. at(x, z): [height of the tops, density 0 to 1], or null where no tree is known */
export function createCanopy(){const cells=new Map(),key=(x,z)=>(Math.floor(x/GRID)+32768)*65536+Math.floor(z/GRID)+32768;
  const put=(X,Q,sign)=>{for(let i=0;i<X.length;i+=4){const[h,w,l]=TREE[Q[i+3]]||TREE[3],s=X[i+3],k=key(X[i],X[i+2]),a=PI*(w*s)**2*l;let c=cells.get(k);if(!c)cells.set(k,c=[0,0,0]);c[0]+=sign*a;c[1]+=sign*a*h*s;c[2]+=sign;if(c[2]<=0)cells.delete(k)}};
  return{add(X,Q){put(X,Q,1);return()=>put(X,Q,-1)},at(x,z){const c=cells.get(key(x,z));return c?[c[1]/c[0],min(1,c[0]/(GRID*GRID))]:null},get size(){return cells.size}}}
/** where no single trees are known, from the painted green: veg 0 to 1 */
export const guess=veg=>{const t=min(1,max(0,((veg||0)-.08)/.92));return[t?3+7*t:0,t]};
/** What a wood takes from the wind d metres behind its edge. tall: m; deep: 0 to 1, how much of it the wind has to go through. Close behind a dense one a quarter is left; after ten heights half of the loss is made up, after thirty nearly all */
export const cutBy=(tall,deep,d)=>deep>0&&tall>0?.78*deep*exp(-max(0,d)/(14*tall)):0;
/** The loss at a place, 0 to 1. cover(k, side): [height, density] k squares of 12 m upwind, side -1, 0, 1 for three lines beside each other (one tree is not a wood). low: what is asked about flies this high (m), 0 on the water: low trees do not reach it */
export function loss(cover,{far=300,low=0}={}){let sum=0;const n=round(far/GRID);for(const side of[-1,0,1]){let best=0,pass=1,tall=0,edge=0,gap=9;
    for(let k=0;k<=n;k++){const c=cover(k,side);if(c&&c[1]>.03){if(gap>2){pass=1;tall=0;edge=k*GRID-GRID/2}gap=0;pass*=1-.62*c[1];tall=max(tall,c[0]*min(1,.35+c[1]));best=max(best,cutBy(tall,1-pass,edge)*(low?min(1,tall/low):1))}else gap++}sum+=best/3}
  return sum}
