const {floor}=Math;
// noise without seams, 0 to 1, from one small table
const NT=256,noiseT=new Float32Array(NT*NT);{let s=7;for(let i=0;i<NT*NT;i++){s=Math.imul(s^s>>>15,2246822519)+i|0;s=Math.imul(s^s>>>13,3266489917);noiseT[i]=((s^s>>>16)>>>0)/4294967296}}
export const noise=(x,z)=>{const i=floor(x),j=floor(z);let a=x-i,b=z-j;a=a*a*(3-2*a);b=b*b*(3-2*b);const p=(j&255)*NT,q=(j+1&255)*NT,m=i&255,n=i+1&255;return(noiseT[p+m]*(1-a)+noiseT[p+n]*a)*(1-b)+(noiseT[q+m]*(1-a)+noiseT[q+n]*a)*b};
