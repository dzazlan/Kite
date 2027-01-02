// The wind over the atoll: which way it blows in each month, how strong a riding day is, and the calm behind islands.
import {loss,guess,GRID} from './world/canopy.js';
export const KNOT=.514444;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
// Hanimaadhoo, the nearest weather station (6.75 N, just north of the atoll): the direction the wind came from most often, and its mean speed in mph.
// Maldives Meteorological Service in the Statistical Yearbook of Maldives, table 1.3: the years 2017, 2021, 2022 and 2025. VRB is no fixed direction.
const YEARS={
 2017:[['N',5],['E',5],['NNW',4],['WNW',5],['W',7],['W',7],['W',7],['W',8],['W',8],['W',7],['VRB',4],['E',5]],
 2021:[['E',5],['ENE',4],['E',5],['WSW',4],['W',9],['W',9],['W',9],['WNW',8],['W',8],['W',8],['W',7],['ENE',5]],
 2022:[['N',6],['N',5],['W',4],['WNW',4],['W',9],['WNW',7],['WNW',10],['W',9],['W',8],['W',8],['W',4],['W',6]],
 2025:[['E',7],['N',6],['NW',6],['W',5],['W',9],['W',9],['W',11],['W',10],['WNW',9],['W',9],['NW',5],['E',5]]};
const POINTS=['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
export const MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
/** The swell outside the reef in a month: height (m), where it comes from (compass degrees) and the seconds between waves. From a wave model (Meteo-France MFWAM, by Open-Meteo), the middle value of 2022 to 2025,
 *  at 6 N on both sides of the Maldives (Jazlan's Shaviyani guide, page 11). SWELL: the ocean in the east, 74.25 E, which Funadhoo and Farukolhu look out on. WEST: 71.75 E, for the reefs along the atoll's west side.
 *  The seconds there are the mean of all waves; the larger ones, which make the sets, are some 1.2 times as long. Never under 10: so Jazlan wants it. */
const SWELL=[[.83,67.5,5.8],[.74,157.5,8.6],[.81,157.5,8.8],[.90,157.5,8.9],[.86,157.5,9.2],[1.14,157.5,9.6],[1.37,157.5,9.6],[1.24,157.5,9.6],[1.20,157.5,9.1],[1.00,157.5,9.1],[.88,157.5,8.9],[.84,157.5,8.8]];
const WEST=[[.66,202.5,8.5],[.63,202.5,9.6],[.66,180,9.8],[.85,202.5,10.2],[1.00,202.5,8.9],[1.50,292.5,7.4],[1.70,292.5,7.7],[1.28,292.5,8.0],[1.06,180,8.4],[1.02,180,9.2],[.72,202.5,9.6],[.72,202.5,9.4]];
const swellIn=(l,m)=>({m:l[m][0],from:l[m][1]*Math.PI/180,T:Math.round(Math.max(10,l[m][2]*1.2)*10)/10});
export const swellOf=m=>swellIn(SWELL,m),westOf=m=>swellIn(WEST,m);
/** the sea of a day: the month's swell, a strong wind adding height, shortening it and turning it a little its own way. own: what was set by hand (m in metres, from in degrees, T in seconds) */
export const seaOf=(m,wind,own={})=>{const over=Math.max(0,(wind.knots??0)-14),a=Math.min(.3,over*.02),one=b=>{const x=Math.sin(b.from)*(1-a)+Math.sin(wind.from)*a,z=Math.cos(b.from)*(1-a)+Math.cos(wind.from)*a;
  return{m:own.m??b.m+over*.025,from:own.from!=null?own.from*Math.PI/180:Math.atan2(x,z),T:Math.max(10,own.T??b.T-over*.12)}};
  return{...one(swellOf(m)),west:one(westOf(m))}};
/** what is normal in a month, in words: the wind at the station, the riding day the game makes of it, and the swell */
export const normalOf=m=>{const q=month(m),s=swellOf(m),w=westOf(m);return`Normal for ${MONTHS[m]}: wind from ${[...new Set(q.from.filter(p=>p!=='VRB'))].join(' or ')}, ${Math.round(q.mean)} knots on average day and night (a good riding day: about ${Math.round(q.mean+10.5)}). Swell ${s.m} m from the ${pointOf(s.from)} outside the reef here, ${w.m} m from the ${pointOf(w.from)} on the atoll's west side.`};
/** the compass point of a heading in radians */
export const pointOf=h=>POINTS[Math.round((h/(2*Math.PI)*16+16)%16)%16];
/** How the lagoon is on such a day, for the card: the gusts give the word for the water. water: about how warm the sea is here in that month (C), a rough table, not a measurement */
const WATER=[28,28,29,30,30,29,29,29,28,29,29,28];
export const conditions=(day,m)=>({knots:Math.round(day.knots),low:Math.round(day.knots*(1-day.gust*.5)),high:Math.round(day.knots*(1+day.gust*.5)),point:pointOf(day.from),gusts:day.gust>.1,chop:day.knots<16.5?'Low':day.knots<21?'Medium':'High',water:WATER[m]});
/** The sun of a month (0 to 11, its middle): dec, how far north of the equator it stands (radians), and noon, the clock time in Funadhoo (73.3 E, five hours ahead of Greenwich) at which it is highest.
 *  So it stands in the south in December, in the north in June, and nearly overhead in early April and September. */
export const sunOf=m=>{const n=15+30.44*m,b=2*Math.PI*(n-81)/364;return{dec:-.4091*Math.cos(2*Math.PI*(n+10)/365),noon:12+(75-73.3)/15-(9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b))/60}};
export const STRENGTHS=['light','good','strong'];
/** what the four years say about a month (0 to 11): the directions, and the mean speed in knots over day and night */
export const month=m=>{const l=Object.values(YEARS).map(y=>y[m]);return{from:l.map(q=>q[0]),mean:l.reduce((a,q)=>a+q[1],0)/l.length*.868976}};
/** A day to ride on. The direction is that of one of the four years, give or take 12 degrees; a year that had it from the other side altogether (December 2022) is left out. Monthly means are far too light to ride in, nights and calms being in them,
 *  so a riding day is put 10.5 knots above the mean, 1.8 less when light (the biggest kite needs that much) and 6 more when strong: that step is a choice for the game, not a measurement. */
export function windDay(m,strength='good',rnd=Math.random){const q=month(m),at=p=>POINTS.indexOf(p)/8*Math.PI,all=q.from.filter(p=>p!=='VRB'),known=all.filter(p=>all.filter(o=>Math.abs(wrap(at(p)-at(o)))<1.8).length*2>=all.length),p=known[Math.floor(rnd()*known.length)];
  const knots=q.mean+10.5+(strength==='light'?-1.8:strength==='strong'?6:0)+(rnd()-.5)*1.5;
  // gust: the steady north-east trade against squally westerlies, as the sky's own seasons have it
  return{from:wrap(at(p)+(rnd()-.5)*24*Math.PI/180),knots,ms:knots*KNOT,gust:m<2||m===11?.24:m>3&&m<10?.36:.3,season:m<2||m===11?'North-east monsoon':m<4||m===10?'Between the monsoons':'South-west monsoon'}}
/** What is left of the wind behind land: 1 in the open, less within some 300 m downwind of trees. Bare sand is flat and takes none, and the thicker and wider the trees the more they take.
 *  at(X,Z) gives sd (above 0: land) and veg (0 bare, about .3 a few trees, 1 and more a wood). cover(X,Z): how tall and dense the trees really stand there (world.cover), if that is known. See world/canopy.js */
export function shelter(at,X,Z,from,cover){const dx=Math.sin(from)*GRID,dz=-Math.cos(from)*GRID;
  // the kite flies some 12 m up and more: low bushes and mangroves hardly reach it, palms do
  return 1-.72*loss((k,s)=>{if(k<1)return null;const x=X+dx*k-dz*s*1.5,z=Z+dz*k+dx*s*1.5,g=at(x,z);return g.sd>-8?cover?.(x,z)||(g.sd>2?guess(g.veg):null):null},{low:12})}
/** Where to start for a wind: open water upwind and to both sides, and an island 120 to 250 m downwind. All round Funadhoo. */
export const LAGOONS={E:{X:-26330,Z:-218000},W:{X:-26550,Z:-219650},N:{X:-26650,Z:-218850}};
export const lagoonFor=from=>{const d=k=>Math.abs(wrap(from-{E:Math.PI/2,W:-Math.PI/2,N:0}[k]));return LAGOONS[Object.keys(LAGOONS).reduce((a,k)=>d(k)<d(a)?k:a)]};
