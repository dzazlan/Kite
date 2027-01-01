// The shape of every reef, drawn from two things the satellite gives for all islands: how many metres a place lies in from the reef's outer edge (e, below 0: out to sea) and how open that side is to the ocean.
// After pictures of Shaviyani's reefs from above and measured Maldivian ones: a steep slope combed by short spurs and grooves; a hard, nearly level pavement, some 85 m wide towards the ocean and far narrower inside the atoll,
// half a metre under mean sea level (0.46 to 0.41 m on the south of Huvadhoo) with shallow pools; then a field of low coral; then sand, which comes forward in tongues. shaders.js paints the same bands (REEFBAND). Test: node --test tests/reefs.test.mjs
import {noise} from './noise.js';
const {min,max}=Math,mix=(a,b,t)=>a+(b-a)*t,step=(a,b,x)=>{const t=min(1,max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
export const BAND={inner:30,ocean:85,top:.55};
/** how wide the pavement is, by how open the side is (0 inside the atoll, 1 to the ocean) */
export const pavement=open=>mix(BAND.inner,BAND.ocean,step(.15,.75,open));
/** 1 on the back of a spur, 0 in a groove. (nx, nz): the way out to sea. Every place asks at the point of the edge it lies behind, so the ridges stand square to the reef */
export function spurAt(x,z,e,nx,nz){const a=x+nx*e,b=z+nz*e,w=(noise(x/23,z/23+4)-.5)*.9;return step(.34,.56,noise(a/8+w,b/8+w)*.70+noise(a/19+5,b/19)*.30)}
/** y: the ground as the map has it (m, below 0 under water), sd: metres to the shore (below 0: water). Gives [y, spur] */
export function shapeReef(x,z,y,e,sd,open,nx,nz){if(e<-125||e>190||y>=-.05||sd>-6)return[y,0];const off=step(-6,-24,sd),W=pavement(open);
  if(e<0){const o=-e,sp=spurAt(x,z,e,nx,nz),deep=mix(.8,1.9,step(.2,.7,open))*(.55+.9*noise(x/60,z/60+8)),
      slope=-(.50+.10*min(o,26)+.42*max(0,o-26)),ground=min(mix(slope,min(y,slope),step(6,24,o)),-.45);
    return[mix(y,ground-(1-sp)*deep*step(0,12,o)*step(74,34,o)+.35*sp*step(3,12,o)*step(50,26,o),off*step(-125,-95,e)),sp*step(-90,-60,e)]}
  const level=-BAND.top+.07*step(0,4,e)*step(18,7,e)+.16*(noise(x/17,z/17)-.5)+.12*(noise(x/7+3,z/7)-.5)-.34*step(.70,.82,noise(x/25+9,z/25))*step(12,24,e),
    k=step(W*1.9,W*.95,e)*mix(.95,.6,step(W*.8,W*1.3,e));
  return[mix(y,level,k*off),step(8,0,e)*spurAt(x,z,e,nx,nz)]}
