// The real wind round Funadhoo and Farukolhu, for the wind tracker (wind.html). All of it is weather models' forecasts from Open-Meteo
// (CC BY 4.0, free for non-commercial use), not a reading from a mast on the beach. No drawing in it. Test: tests/livewind.test.mjs
export const PLACES={funadhoo:{name:'Funadhoo',lat:6.151,lon:73.290,spot:'auto'},faru:{name:'Farukolhu',lat:6.177,lon:73.290,spot:'faru'}};
/** the game's metres (X east, Z south) and the globe, anchored at Funadhoo. Good to a few hundred metres, far finer than the forecast */
export const geoOf=(X,Z)=>({lat:6.151+(-217000-Z)/110574,lon:73.290+(X+26700)/110680});
export const metresOf=(lat,lon)=>({X:(lon-73.290)*110680-26700,Z:-217000-(lat-6.151)*110574});
const TAIL='&forecast_hours=168&timeformat=unixtime&timezone=Indian%2FMaldives';
const at=p=>`latitude=${p.map(q=>q.lat.toFixed(3))}&longitude=${p.map(q=>q.lon.toFixed(3))}`;
export const gridUrl=p=>`https://api.open-meteo.com/v1/forecast?${at(p)}&hourly=wind_speed_10m,wind_direction_10m&wind_speed_unit=kn${TAIL}`;
export const airUrl=p=>`https://api.open-meteo.com/v1/forecast?${at([p])}&hourly=wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code,temperature_2m,precipitation_probability,cloud_cover&wind_speed_unit=kn${TAIL}`;
export const seaUrl=p=>`https://marine-api.open-meteo.com/v1/marine?${at([p])}&hourly=wave_height,swell_wave_height,swell_wave_direction,swell_wave_period,sea_surface_temperature,sea_level_height_msl${TAIL}`;
const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
/** one row an hour. An hour without wind is left out; whatever else is missing is null: nothing is ever made up */
export function parse(air,sea){const a=air?.hourly,s=sea?.hourly,out=[];if(!a?.time)return out;
  a.time.forEach((t,i)=>{const knots=num(a.wind_speed_10m?.[i]),from=num(a.wind_direction_10m?.[i]);if(knots===null||from===null)return;
    const k=s?.time?.indexOf(t)??-1,m=key=>k<0?null:num(s[key]?.[k]),h=m('swell_wave_height'),d=m('swell_wave_direction'),T=m('swell_wave_period');
    out.push({t,knots,from,gust:num(a.wind_gusts_10m?.[i])??knots,code:num(a.weather_code?.[i])??0,air:num(a.temperature_2m?.[i]),rain:num(a.precipitation_probability?.[i]),cloud:num(a.cloud_cover?.[i]),
      wave:m('wave_height'),swell:h===null||d===null||T===null?null:{m:h,from:d,T},water:m('sea_surface_temperature'),level:m('sea_level_height_msl')})});
  return out}
/** the wind at every point of a grid, hour by hour, as east and north parts (knots), pointing where it blows to */
export function parseGrid(json){return[].concat(json).map(q=>{const h=q?.hourly;return h?.time?.map((t,i)=>{const v=num(h.wind_speed_10m?.[i]),d=num(h.wind_direction_10m?.[i]);if(v===null||d===null)return null;const r=d*Math.PI/180;return{t,u:-Math.sin(r)*v,v:-Math.cos(r)*v}})??[]})}
/** the hour of the day, and the day, in the Maldives (UTC+5) */
export const hourOf=t=>new Date((t+18000)*1000).getUTCHours();
export const dayOf=t=>['Sun','Mon','Tue','Wed','Thu','Fri','Sat'][new Date((t+18000)*1000).getUTCDay()];
/** what it means for somebody with a kite: [word, level, advice] */
export function rating({knots,gust,code}){
  if(code>=95)return['Stay off the water','bad','Thunderstorm forecast'];
  if(knots>32||gust>38)return['Risky','bad','Very strong: experienced riders, small kite'];
  if(knots<10)return['Too light','low','Not enough to stay up on a twin tip'];
  if(gust-knots>10)return['Gusty','warn','Big jumps between lulls and gusts'];
  if(knots<14)return['Light','low','A big kite, and work it'];
  if(knots<=25)return['Good','good','Kiting wind'];
  return['Strong','warn','Small kite, rig with care']}
/** for each day, the longest run of daylight hours (7 to 17) a kite would enjoy: {day, from, to, low, high} or {day} when there is none */
export function windows(hours){const days=[];
  for(const h of hours){const day=Math.floor((h.t+18000)/86400);let d=days.at(-1);if(d?.key!==day)days.push(d={key:day,day:dayOf(h.t),run:[],best:[]});
    const o=hourOf(h.t),[,level]=rating(h);if(o>=7&&o<=17&&h.knots>=12&&level!=='bad'){d.run.push(h);if(d.run.length>d.best.length)d.best=[...d.run]}else d.run=[]}
  return days.map(({day,best})=>best.length?{day,t:best[0].t,from:hourOf(best[0].t),to:hourOf(best.at(-1).t)+1,low:Math.round(Math.min(...best.map(h=>h.knots))),high:Math.round(Math.max(...best.map(h=>h.knots)))}:{day})}
const reader=get=>async u=>{const r=await get(u,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw new Error('HTTP '+r.status);return r.json()};
export async function load(place,get=globalThis.fetch){const json=reader(get),[a,s]=await Promise.all([json(airUrl(place)),json(seaUrl(place)).catch(()=>null)]),hours=parse(a,s);
  if(!hours.length)throw new Error('empty forecast');return hours}
export const loadGrid=async(points,get=globalThis.fetch)=>parseGrid(await reader(get)(gridUrl(points)));
