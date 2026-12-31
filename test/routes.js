// Which ways a kiter can ride from a point in a given wind, for the wind tracker. The water comes from the game's own world as a
// grid (ui/art/water.png): 0 land, 1 shallows, 2 rideable, 3 open ocean outside the reef. No drawing in it. Test: tests/routes.test.mjs
export const GRID={X0:-29000,Z0:-224000,step:20,nx:250,nz:500};
export const waterFrom=cells=>(X,Z)=>{const i=Math.floor((X-GRID.X0)/GRID.step),j=Math.floor((Z-GRID.Z0)/GRID.step);return i<0||j<0||i>=GRID.nx||j>=GRID.nz?3:cells[j*GRID.nx+i]};
/** compass heading (0 north, 90 east) to a step in the game's metres (X east, Z south) */
export const stepOf=deg=>{const r=deg*Math.PI/180;return[Math.sin(r),-Math.cos(r)]};
const wrap=d=>(d%360+360)%360;
/** how far one can go on a heading before the rideable water ends: {metres, stop} where stop is what ended it */
export function reach(water,X,Z,deg,max=1500,step=20){const[x,z]=stepOf(deg);for(let m=step;m<=max;m+=step){const k=water(X+x*m,Z+z*m);if(k!==2)return{metres:m-step,stop:k}}return{metres:max,stop:2}}
/** the nearest rideable water to a point, or null */
export function nearest(water,X,Z,far=800){if(water(X,Z)===2)return[X,Z];for(let r=20;r<=far;r+=20)for(let a=0;a<360;a+=10){const[x,z]=stepOf(a),p=[X+x*r,Z+z*r];if(water(...p)===2)return p}return null}
/** what is downwind: a kiter with trouble drifts there. 'land', 'shallows' or 'ocean' (the dangerous one); 'water' if the lagoon goes on beyond 3 km */
export function drift(water,X,Z,from){const[x,z]=stepOf(from+180);for(let m=20;m<=3000;m+=20){const k=water(X+x*m,Z+z*m);if(k===0)return{to:'land',metres:m};if(k===3)return{to:'ocean',metres:m}}return{to:'water',metres:3000}}
/** the legs from a point: across the wind both ways, and upwind on both tacks (about 45 degrees off the wind). Short ones are left out */
export function routes(water,X,Z,from){return[['Across the wind',from+90,'across'],['Across the wind, back',from-90,'across'],['Upwind tack',from+48,'up'],['Upwind tack, other side',from-48,'up']]
  .map(([name,deg,kind])=>({name,kind,deg:wrap(deg),...reach(water,X,Z,wrap(deg))})).filter(l=>l.metres>=120)}
