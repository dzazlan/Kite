// Shaviyani Atoll as a 3D world: starts the engine in world/ and draws it.
// Coordinates are metres, X east, Z south, the same numbers as in Lyzal Air.
import {core} from './world/kandu-weather-preview-core.js';

export const START={X:-26230,Y:9,Z:-217620,yaw:-.12,pitch:.02};   // in the kitesurfers' lagoon, east of Funadhoo
export const BOUNDS={X0:-77000,X1:-18900,Z0:-255700,Z1:-195750};     // the cut (tools/cut-map.py); beyond it is open sea

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

export async function createWorld(canvas,{start=START,tier,on=()=>{}}={}){
  const ctx=await core(canvas,tier===undefined?{}:{tier}),T=ctx.THREE,angle=new T.Euler(0,0,0,'YXZ');
  ctx.lightSky=true;   // clouds as pictures, the lighter of the two skies
  ctx.game={phase:'flight',paused:false,stunt:false};
  ctx.wx={preset:'fair',hour:10.5,day:356,windFrom:Math.PI/3,windSpd:7,gust:.2,hs:.35,cover:.3,base:650,top:2200,rain:0,vis:35,sun:new T.Vector3(.4,.75,.5).normalize(),night:0,flash:0};
  ctx.ac={X:start.X,Y:500,Z:start.Z,q:new T.Quaternion(),v:new T.Vector3(),w:new T.Vector3(),onWater:false,floats:[],hdg:0};   // the engine asks for an aircraft: there is none, only its place
  ctx.sites=await ctx.json('data/sites.json');
  const look=({X,Y,Z,yaw,pitch,fov=55})=>{Object.assign(ctx.view,{X,Y,Z,fov});ctx.view.q.setFromEuler(angle.set(pitch,-yaw,0));ctx.ac.X=ctx.focus.X=X;ctx.ac.Z=ctx.focus.Z=Z;ctx.focus.Y=0};
  look(start);ctx.tick=()=>{};
  for(const name of['sky','sea','isles']){on(name);ctx.m[name]=await(await import(`./world/${name}.js`)).make(ctx)||{};
    if(name==='sky')ctx.m.sky.set('fair',{cu:-400,ci:.18,vis:108,base:1450,top:1350,fwd:.58,windFrom:ctx.wx.windFrom,windSpd:ctx.wx.windSpd,now:true})}
  for(const k in ctx.skyU||{})ctx.U[k]??=ctx.skyU[k];
  ctx.place();ctx.running=true;on('map');
  await Promise.race([Promise.allSettled(ctx.load.list),new Promise(r=>setTimeout(r,20000))]);
  await ctx.chart.fill();ctx.P.sharp=.2;ctx.P.daylight=1.25;ctx.P.exposure=1.35;   // brighter than Lyzal Air, whose exposure is made for cockpits
  return{ctx,look,
    /** height of the ground or sea floor, distance to the shore (below 0: water) and depth at a place */
    at:(X,Z)=>ctx.chart.at(X,Z,{}),
    /** the kitesurfers, from Lyzal Air: ride(X, Z, {easy}), leave(), trick(name), riders, wind [where to, m/s], spot */
    get kites(){return ctx.m.isles.life.kites},
    /** the wind of a day: from in radians, ms in m/s as it is over the water. Sky, waves and kitesurfers follow it */
    setWind({from,ms,gust}){const spd=ms/.816;   // the sky's own number is that of the free wind; 8 m up .816 of it is left
      ctx.wx.windFrom=from;ctx.wx.windSpd=spd;ctx.m.sky.set('fair',{cu:-400+ms*22,ci:.18,vis:108,base:1450,top:1350,fwd:.58,windFrom:from,windSpd:spd,gust:gust??.2+ms*.01,hs:ms*.055,chop:clamp(ms/20,.2,.8),foam:clamp((ms-5)*.05,.03,.6),now:true});ctx.m.isles.life.kites.reset()},
    /** after a jump to another place: waits for the map there */
    arrive:()=>ctx.chart.fill(),
    render(dt){ctx.time+=Math.min(.05,Math.max(0,dt));ctx.U.uTime.value=ctx.time%3600;ctx.m.sky.update(dt);ctx.place();ctx.chart.update();ctx.m.sea.update(dt);ctx.m.isles.update(dt);ctx.render(dt)}};
}
