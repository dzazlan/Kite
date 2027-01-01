// What there is to hear round a place, and from where: the breaking reef, the beach, palms, moored boats, birds. It only reads the map that the game has. No sound in it. Test: node --test tests/audio.test.mjs
const {sin,cos,abs,min,max,hypot,exp,atan2,PI}=Math,TAU=PI*2,clamp=(v,a=0,b=1)=>min(b,max(a,v)),sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const far=[30,70,130,210,320,460,640,860,1150];
/** the heading from a to b, 0 north and clockwise, as everywhere in the game */
export const heading=(X,Z,x,z)=>atan2(x-X,-(z-Z));
/** where the sea breaks: near the edge of a reef that lies open to the ocean. 0 to 1. g: as world.at() gives it */
export const breaks=g=>clamp((g.open??0)*1.7-.25)*exp(-((((g.e??1e4)-12)/42)**2))*(g.sd<-4?1:0);
/** names the place, for the eye of whoever tests it */
export function zone(g,{high=0}={}){if(g.sd>12&&g.veg>.25)return'island, among the trees';if(g.sd>0)return g.veg>.2?'palm shore':'beach or sandbank';if(breaks(g)>.25)return'breaking reef';if((g.e??0)<-30||g.depth>18&&(g.open??0)>.5)return'open ocean';if(g.sd>-20)return'shoreline';if((g.e??1e4)<160)return'reef flat';return g.depth<2.2?'shallow lagoon':'deep lagoon'}
/** How loud something is d metres away, and how dull it has become (the highest note, Hz): far off a reef is a low murmur. near: where it begins to fade; with: -1 to 1, 1 when the wind carries it here */
export const carry=(d,near,wind=0)=>({v:(1+.30*wind)/(1+(d/near)**1.35),hi:250+12500*exp(-d/380)*(1+.25*wind)});
/** at(X,Z): the map. plants(X,Z,r): trees round a place; boats(): [[X,Z],...] moored boats */
export function createPlaces({at,plants=()=>[],boats=()=>[]}){let mark=null,found={reef:[],shore:null,palms:[],boats:[]},treeMark=null,age=9;
  const look=(X,Z)=>{const reef=[];let shore=null;
    for(let i=0;i<20;i++){const a=i/20*TAU,dx=sin(a),dz=-cos(a);let best=null;
      for(const r of far){const g=at(X+dx*r,Z+dz*r),k=breaks(g);if(k>.18&&(!best||k/(1+r/170)>best.w))best={X:X+dx*r,Z:Z+dz*r,d:r,k,w:k/(1+r/170),a};if(r<=130&&g.sd>0&&(!shore||r<shore.d))shore={X:X+dx*r,Z:Z+dz*r,d:r}}
      if(best)reef.push(best)}
    const here=at(X,Z);if(breaks(here)>.2)reef.push({X,Z,d:0,k:breaks(here),w:breaks(here),a:0});
    // the water's edge, more exactly: along the way the land rises
    if(abs(here.sd)<110){const e=6,gx=at(X+e,Z).sd-at(X-e,Z).sd,gz=at(X,Z+e).sd-at(X,Z-e).sd,l=hypot(gx,gz);if(l>.5){const k=-here.sd/l;shore={X:X+gx*k,Z:Z+gz*k,d:abs(here.sd)}}}
    reef.sort((a,b)=>b.w-a.w);const two=[];for(const r of reef){if(two.length===2)break;if(!two.length||abs(atan2(sin(r.a-two[0].a),cos(r.a-two[0].a)))>.7)two.push(r)}
    return{reef:two,shore}};
  // the plants near by, put together to a few clumps
  const trees=(X,Z)=>{const l=plants(X,Z,55);if(!l.length)return[];const clumps=new Map();for(const p of l){const k=Math.round(p.x/26)+','+Math.round(p.z/26),c=clumps.get(k)||clumps.set(k,{X:0,Z:0,n:0,y:0}).get(k),w=p.body<3?1:.45;c.X+=p.x*w;c.Z+=p.z*w;c.y+=(p.y||0)*w;c.n+=w}
    return[...clumps.values()].map(c=>({X:c.X/c.n,Z:c.Z/c.n,n:min(1,c.n/7),d:hypot(c.X/c.n-X,c.Z/c.n-Z)})).sort((a,b)=>b.n/(8+b.d)-a.n/(8+a.d)).slice(0,3)};
  return{/** dt: since the last time. Looks again only after 12 m or 4 s, so it costs next to nothing */
    listen(X,Z,dt=0){age+=dt;const moved=mark?hypot(X-mark[0],Z-mark[1]):1e9;if(moved>12||age>4){const q=look(X,Z);found={...found,...q};mark=[X,Z];age=0;
        if(!treeMark||hypot(X-treeMark[0],Z-treeMark[1])>8){const near=at(X,Z).sd>-70;found.palms=near?trees(X,Z):[];treeMark=near?[X,Z]:null}
        found.boats=(boats()||[]).map(b=>({X:b[0],Z:b[1],d:hypot(b[0]-X,b[1]-Z)})).filter(b=>b.d<45).sort((a,b)=>a.d-b.d).slice(0,1)}
      const g=at(X,Z);return{...found,g,zone:zone(g)}},forget(){mark=treeMark=null}}}
/** The wind as he feels it: the true wind less his own way. to: heading the wind blows to; ms; vx, vz: his speed (x east, z south). Gives how strong (m/s) and where it comes from (heading) */
export function apparent(to,ms,vx=0,vz=0,vy=0){const x=sin(to)*ms-vx,z=-cos(to)*ms-vz,l=hypot(x,z);return{ms:hypot(l,vy),from:atan2(-x,z)}}
/** a sound that comes nearer is higher, by this much. closing: m/s towards the ear. Held back a little, for a game's cameras jump */
export const doppler=closing=>clamp(343/(343-clamp(closing,-30,30)),.92,1.09);
/** a motor's turns a minute from gas, speed and load, as far as the game knows them: it revs up quickly and falls slowly. top: m/s */
export function revs(was,{gas=0,speed=0,air=false,top=25.5},dt){const want=1250+(air?6400*gas+900:6100*clamp(gas*.55+speed/top*.55)),k=1-exp(-dt*(want>was?4.2:2.4));return was+(want-was)*k}
