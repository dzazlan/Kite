// Between the game and its sound: reads what the game knows of rider, kite, wind, sea and camera, and tells sound.js. It changes nothing in the game. Test: node --test tests/audio.test.mjs
// What the game does not know is estimated, always on the careful side: speeds from two places (pace), the edge in the water is the one towards the wind, a ski of someone else has the gas that fits its speed.
import {createPlaces,apparent} from './places.js';
import {seaside} from '../sound.js';
const {sin,cos,abs,min,max,hypot,exp,sign,atan2}=Math,clamp=(v,a=0,b=1)=>min(b,max(a,v)),num=(v,d=0)=>Number.isFinite(v)?v:d;
/** how fast something goes, from where it was. A jump of the game to another place counts as standing still */
export function createPace(){let was=null,vx=0,vz=0;return(X,Z,dt)=>{if(was&&dt>.001){const x=(X-was[0])/dt,z=(Z-was[1])/dt,k=1-exp(-dt*9);if(hypot(x,z)>60)vx=vz=0;else{vx+=(x-vx)*k;vz+=(z-vz)*k}}was=[X,Z];return[vx,vz]}}
/** how close he is heard when the camera stands d metres away: all of it up to 12 m, half at 40 */
export const closeness=d=>1/(1+(max(0,d-12)/28)**1.25);
/** world: see world.js. wind(): [heading it blows to, m/s]. near: what the world has for ears only: plants(X,Z,r), boats(), chop(X,Z), night() */
export function createEars({world,sound,wind,near}){const places=createPlaces({at:world.at,plants:near.plants,boats:near.boats}),pace=createPace(),theirs=new Map();let who=null,path=0,wet=0,told=null;
  const info={};
  /** how those who drive about move, from one time to the next */
  const motors=(people,dt)=>{const seen=new Set(),out=[];for(const p of people){if(p.kind!=='ski'&&p.kind!=='tow')continue;seen.add(p.id);let q=theirs.get(p.id);if(!q)theirs.set(p.id,q=createPace());const[vx,vz]=q(p.X,p.Z,dt);out.push({id:p.id,X:p.X,Z:p.Z,kind:p.kind,speed:hypot(vx,vz)})}for(const id of theirs.keys())if(!seen.has(id))theirs.delete(id);return out};
  return{info,places,/** his head is in the water for so many seconds */dunk(s){wet=s},
    /**
     * Once a picture. G: me, ski, tow, quad of main.js; eye: the camera; inside: seen with his own eyes; people: the others; paused; look: the camera flies alone; swell in m; birds
     */
    step(dt,{G,eye,inside=false,people=[],paused=false,look=false,swell=1.2,birds=[]}){dt=clamp(num(dt),0,.1);const m=G.quad||G.me||G.ski||G.tow,w=wind(),ms=num(w[1]),to=num(w[0]),night=num(near.night()),side=sin(to+Math.PI-eye.yaw);
      if(look){const g=world.at(eye.X,eye.Z),high=max(0,eye.Y);who=null;sound.updateAudio(dt,0,0,0,{...seaside(g,{swell,wind:ms,high}),wind:ms*.6,blow:ms*.55,windSide:side,dry:true,down:true,paused:false,close:1});sound.around(dt,{at:eye,places:places.listen(eye.X,eye.Z,dt),windTo:to,ms,swell,night,close:0,motors:motors(people,dt),birds});return}
      if(!m){sound.updateAudio(dt,0,0,0,{wind:ms,paused:true});sound.around(dt,{at:eye,places:places.listen(eye.X,eye.Z,dt),paused:true});return}
      if(m!==who){who=m;path=0}const[vx,vz]=pace(m.X,m.Z,dt),d=hypot(eye.X-m.X,eye.Z-m.Z,num(eye.Y)-num(m.y??m.Y)),near_=G.quad?1:closeness(d),g=world.at(m.X,m.Z),felt=apparent(to,ms,vx,vz),sea={...seaside(g,{swell,wind:ms,high:G.quad?m.Y:0})},
        // the wind that the listener hears is his own at the board, and the plain wind where the camera stands far off
        blow=felt.ms*near_+ms*.7*(1-near_),windSide=sin(felt.from-eye.yaw),base={...sea,wind:ms,blow,close:near_,windSide,paused};
      if(G.quad){const f=apparent(to,num(G.day?.ms,ms)*.6,vx,vz);sound.updateAudio(dt,0,0,0,{...base,wind:min(16,f.ms),blow:f.ms*.75,down:true,jet:true,dry:true})}
      else if(G.tow)sound.updateAudio(dt,num(m.speed),0,0,{...base,edge:m.mode==='ride'?.45+.5*abs(num(m.lean)):.4,turn:abs(num(m.cross))*.03,height:m.mode==='air'?1:0,down:['ready','swim','fall'].includes(m.mode),drag:m.mode==='swim'||m.mode==='fall'?clamp(num(m.speed)/4):0,edgeSide:windSide,jet:true});
      else if(G.ski)sound.updateAudio(dt,num(m.speed),0,0,{...base,edge:.55+min(.45,abs(num(m.roll))*.8),height:m.air>.05?1:0,jet:true});
      else{const air=m.mode==='air',walk=m.mode==='walk',down=walk||m.mode==='sit'||m.mode==='wipe'||m.mode==='off',lies=!!(m.kd||m.released),v=hypot(vx,vz),rides=!down&&!air,kiteSide=m.D?sin(atan2(m.D[0],-m.D[2])-eye.yaw)*hypot(m.D[0],m.D[2]):0;
        sound.updateAudio(dt,walk?0:num(m.speed),num(m.in?.pow,.6),num(m.ka),{...base,load:lies?0:num(m.E),height:air?num(m.y):0,edge:down?0:clamp(num(m.edg)),turn:down||air?0:num(m.od),slide:down||air?0:num(m.skid),side:down?0:sign(num(m.u))||num(m.side),down:lies,lift:m.kd?num(m.kdp):0,kiteSide,edgeSide:windSide,
          dry:walk&&g.depth<.08,drag:!walk&&down?clamp((v-.25)/3.2):walk&&g.depth>.08?clamp(v*.25):0,rough:rides?near.chop(m.X,m.Z):undefined});
        // his steps, by the way he walks
        if(walk&&!paused){path+=v*dt;if(path>.72){path=0;sound.step(g.depth)}}else path=0;info.board=rides?'on the water':air?'in the air':m.lost?'lost':'off';info.edge=down?0:num(m.edg)}
      // with his own eyes he sees his head go under in a crash: then he hears it too. Otherwise the camera stays over the water, and so do the ears
      if(inside&&G.me?.mode==='wipe'&&told!==G.me.mode)wet=1.15;told=G.me?.mode;wet=max(0,wet-(paused?0:dt));sound.under(wet>0&&!paused);
      const here=places.listen(eye.X,eye.Z,dt);sound.around(dt,{at:eye,places:here,windTo:to,ms:G.quad?num(G.day?.ms,ms):ms,swell,night,close:near_,motors:motors(people,dt),birds,paused});
      Object.assign(info,{zone:here.zone,reef:here.reef[0]?.d??null,shore:here.shore?.d??(g.sd<0?'over 110':0),speed:num(m.speed),felt:felt.ms,from:felt.from,wind:ms,close:near_})}}}
