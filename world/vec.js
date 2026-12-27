// Small vectors as plain arrays, and frames of three columns. kitesurfers.js and jetski.js move their bodies with them.
const {sin,cos,hypot}=Math,mix=(a,b,t)=>a+(b-a)*t;
export const V3=()=>[0,0,0],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],len=a=>hypot(a[0],a[1],a[2]),unit=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]},lerp3=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
// a frame: three columns. fr(z,y): z kept, y made square to it. frame along d with a side towards p
export const fz=(z,y)=>{z=unit(z);const x=unit(cross(y,z));return[x,cross(z,x),z]},fy=(y,z)=>{y=unit(y);const x=unit(cross(y,z));return[x,y,cross(x,y)]},fd=(d,p)=>{d=unit(d);const z=unit(add(p,d,-dot(p,d)));return[d,cross(z,d),z]};
export const mul=(m,v)=>[m[0][0]*v[0]+m[1][0]*v[1]+m[2][0]*v[2],m[0][1]*v[0]+m[1][1]*v[1]+m[2][1]*v[2],m[0][2]*v[0]+m[1][2]*v[1]+m[2][2]*v[2]];
export const rel=(P,B)=>[0,1,2].map(c=>[0,1,2].map(r=>P[0][r]*B[0][c]+P[1][r]*B[1][c]+P[2][r]*B[2][c]));   // P * B transposed
export const dirOf=(h,y=0)=>[sin(h),y,-cos(h)];
