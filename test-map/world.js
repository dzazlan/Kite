// The world of the game: Shaviyani Atoll (world/), with the kitesurfers and the wind in it.
// Coordinates are metres, X east, Z south, the same numbers as in Lyzal Air.
import {createWorld as createAtoll} from './world/world.js';
import {SHORE} from './world/shore.js';
import {createStage} from './world/stage.js';
import {createBuoys} from './world/buoys.js';
import {kitesurfers} from './world/kitesurfers.js';
import {createSeaDrawing} from './world/sealife.js';
import {createBirdDrawing} from './world/birds.js';
import {swellOf,sunOf} from './wind.js';

export const START={X:-26230,Y:9,Z:-217620,yaw:-.12,pitch:.02};   // in the lagoon east of Funadhoo
export const BOUNDS={X0:-77000,X1:-18900,Z0:-255700,Z1:-195750};     // beyond it is open sea
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),TAU=Math.PI*2;

export async function createWorld(canvas,{start=START,on=()=>{},progress=()=>{},shore=true,failed}={}){
  on('files');const land=await createAtoll(canvas,{shore,failed}),stage=createStage(land),kites=kitesurfers(stage.ctx),buoys=createBuoys(land);
  land.look(start);land.setBasin(4.8);land.setSeason(sunOf(new Date().getMonth()));land.setSun(10.5);on('isles');await land.arrive(progress);
  // water to start in near a place: wide enough on every side, not too shallow. null if there is none within 1.6 km
  const water=(X,Z)=>{const ok=(x,z,sd)=>{const g=land.at(x,z);return g.sd<sd&&g.depth>.5&&stage.calm(g)};
    for(let r=0;r<=1600;r+=40)for(let i=0,n=Math.max(1,Math.round(r/14));i<n;i++){const x=X+Math.sin(i/n*TAU)*r,z=Z-Math.cos(i/n*TAU)*r;if(!ok(x,z,-60))continue;let free=true;for(let k=0;k<8&&free;k++)for(const d of[50,110])if(!ok(x+Math.sin(k*TAU/8)*d,z-Math.cos(k*TAU/8)*d,-14)){free=false;break}if(free)return{X:x,Z:z}}return null};
  // the animals come when everything else is there: nobody has to wait for them, and without their file there are none
  let gusts=false,life=null,birds=null,season=new Date().getMonth();setTimeout(()=>createSeaDrawing(stage.ctx,land,{burst:kites.burst}).then(l=>{life=l;l.life.setMonth(season)}).catch(e=>console.warn('No animals: '+e.message)),1500);
  setTimeout(()=>{stage.ctx.wind_=()=>kites.wind;createBirdDrawing(stage.ctx,land,{burst:kites.burst}).then(b=>{birds=b;b.birds.setMonth(season)}).catch(e=>console.warn('No birds: '+e.message))},2200);
  return{shore:land.shore,/** the new waves, or the calm water of before */waterIs:on=>{SHORE.on=+on},kites,water,buoys,setSun:land.setSun,look:land.look,cam:land.cam,origin:land.origin,sharpness:land.sharpness,resume:land.resume,gauge:land.gauge,
    /** can one ride here: deep enough, and not where the ocean breaks */
    rideable:(X,Z)=>{const g=land.at(X,Z);return g.sd<-14&&g.depth>.35&&stage.calm(g)},
    /** height of the ground or sea floor, distance to the shore (below 0: water), depth and plants at a place */
    at:land.at,
    /** how tall (m) and how dense (0 to 1) the trees stand there, or null */
    cover:land.cover,
    /** what one flies into at a place: 'tree', 'house', 'boat' or null */
    hit:(X,Y,Z)=>land.solids.hit(X,Y,Z)||(stage.ctx.m.isles.hit(X,Y,Z)?'boat':null),
    /** for the ears only (audio/ears.js): the plants round a place, the moored boats, the short waves, and how much it is night. It only reads */
    near:{stones:(X,Z,r)=>land.rocks.within(X-land.origin.X,Z-land.origin.Z,r).map(p=>(p.x+=land.origin.X,p.z+=land.origin.Z,p)),plants:(X,Z,r)=>land.trees.plants(X-land.origin.X,Z-land.origin.Z,r).map(p=>(p.x+=land.origin.X,p.z+=land.origin.Z,p)),boats:()=>land.boats,chop:land.chop,night:()=>land.U.uNight.value},
    /** how high the water stands at a place just now */
    height:land.height,
    /** the same with the short waves and the wakes on it: what a hull feels. id: whose it is */
    feel:(X,Z,id)=>stage.ctx.m.sea.feel(X,Z,id),
    /** the whole atoll from above as a small picture */
    chart:land.chart,/** a 5 km square of it close up, see sheet() in world/cells.js */sheet:land.sheet,size:land.size,pace:land.pace,speed:land.speed,get half(){return land.half},stats:land.stats,renderer:land.renderer,get time(){return stage.ctx.time},
    /** the wind of a day: from in radians, ms in m/s as it is over the water. Sea, clouds and kitesurfers follow it */
    setWind({from,ms,gust=.24,sea}){Object.assign(stage.wind,{from,ms,gust});land.setWind({from,ms});
      const west=clamp(.5-Math.sin(from)*.7,0,1);land.setClouds(.42+.2*west);land.setSwell(sea??swellOf(season));kites.reset()},   // the south-west monsoon brings more clouds; the swell comes from the south-east all year
    /** the surf reef: which shape it has ('steep', 'gradual', 'channel'), the tide in metres, and its wave at a place */
    setReef:land.setReef,setTide:land.setTide,surf:land.surf,get tide(){return land.tide},
    /** the month, 0 to 11: mantas change sides with the monsoon */
    setMonth(m){season=m;land.setSeason(sunOf(m));life?.life.setMonth(m);birds?.birds.setMonth(m)},get life(){return life},get birds(){return birds},
    /** after a jump to another place: waits for the islands there */
    arrive:land.arrive,
    /** moves the kitesurfers on; then the camera can be put where they are now, and render draws it */
    /** the gusts of the wind to be seen on the water, or not */
    showGusts(on){gusts=on;if(!on)land.setGust([0,0,0,0])},
    step(dt){if(gusts)land.setGust(stage.gusts(land.middle.X,land.middle.Z));stage.before(dt=clamp(dt,0,.05));kites(dt);life?.step(dt,stage.others());birds?.step(dt,stage.others());stage.after(kites)},render(dt){land.render(clamp(dt,0,.05))}}}
