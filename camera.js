// Where the cameras stand and what they look at. Knows nothing of the screen or the game. Test: node --test tests/camera.test.mjs
// A phone held upright sees only half as far to the side as up and down, and the kite is more than 20 m away from the rider. So a camera first turns until both are in the picture, and when that is not enough it draws back and sees wider
const {sin,cos,tan,atan,atan2,hypot,min,max,sign,PI}=Math,clamp=(x,a,b)=>min(b,max(a,x)),wrap=a=>atan2(sin(a),cos(a)),fade=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
/** far: metres from him. el: how high above him, as an angle. turn: how far round from the wind's way to where he rides */
export const CAMS={side:{far:8.6,el:.07,turn:1.2,lag:.8},behind:{far:11.5,el:.17,turn:.6,lag:.45,steady:{far:13.5,el:.19,tilt:.75,low:.34,air:.6}},above:{far:17,el:.60,turn:.6,lag:.4},close:{far:3.45,el:.13,turn:.62,lag:.45,both:0,low:.02}};
/** CALM: behind and above stay straight behind his back while he rides and jumps. They turn when he turns and never for the kite, which may leave the picture to the side (the dial shows it). far, el: where they stand; tilt: how much of the way they look up to the kite; low: how far under the middle he is; air: how much further back they go for a jump.
 * With the kite in the water, and while he sits, swims, lies or walks, they look for the kite as the others do: he needs it then. gives 0 or 1 */
export const calmly=(m,C)=>C.steady&&!m.kd&&RIDES.has(m.mode)?1:0;
const RIDES=new Set(['ride','load','air','carve','turn','off']);   // load: about to jump; turn, off: he changes direction and gets going again; carve: he rides round on his edge
/** THE SWING. One calm movement takes the camera through everything he does on the water: riding, a change of direction (it begins with his turn), a jump, a crash, lying there with the kite down. It always goes round where the
 * wind blows to, so it never comes to stand in front of him. s: {a,v}, kept by the caller: how far the camera is turned from the wind's way, and how quickly it turns. gives a. lag: as in CAMS. down: where it looks while the kite is down */
export const SWING={pull:2.6,most:2.1,wide:2};   // pull: how eagerly it follows; most: rad/s at the quickest; wide: further up the wind than this it does not go along
export function swing(s,m,wind,dt,{lag=0,fresh=false,down=0}={}){const side=m.side<0?-1:1,v=hypot(m.vx,m.vz),way=clamp(wrap(atan2(m.vx,-m.vz)-wind),-SWING.wide,SWING.wide),new_=fresh||!Number.isFinite(s.a),stay=new_?side*1.35:s.a+side*lag;
    const to=m.kd?down:(m.mode==='turn'?side*.35:m.mode==='wipe'?stay:m.mode==='sit'?side:m.mode==='off'?side*1.35:v>3?way:m.mode==='air'||m.mode==='carve'?stay:side*1.35)-side*lag;
  if(new_){s.a=to;s.v=0;return to}
  for(let left=dt;left>1e-6;left-=1/60){const h=min(left,1/60),w=SWING.pull;s.v=clamp(s.v+(w*w*(to-s.a)-2*w*s.v)*h,-SWING.most,SWING.most);s.a+=s.v*h}return s.a}
/** ABOVE. It never turns by itself: it looks the way the wind blows, to where the kite flies, whichever way he rides, so right on the bar is always right on the screen. Only a finger turns it, and then it stays so. To keep him and the kite
 * both in the picture it slides to the side instead, half of the way to the kite. far: how far back, by how narrow the picture is; el: how high; tilt, low: as in the steady cameras; room: metres to each side that have to be seen; slide, soft: how quickly */
export const ABOVE={el:.60,tilt:.45,low:.34,room:15,least:29,most:38,part:.5,slide:2.8,air:.22};
export const aboveFar=(aspect,fov=68)=>clamp(ABOVE.room/(tan(fov/114.592)*aspect)-7,ABOVE.least,ABOVE.most);
/** how far to the right of him the middle of the picture should lie. heading: the way the camera looks; kite: from him to the kite, in metres */
export const aboveSlide=(heading,kite)=>(kite[0]*cos(heading)+kite[2]*sin(heading))*ABOVE.part;
/** HIS OWN ANGLE. Who turned the camera with a finger, say to look at the island from the side, still looks at it when he rides back: the angle is mirrored, in step with the swing. Kept without that, the view would go right round.
 * s: {k}, kept by the caller. gives 1 riding to the right, -1 to the left, and what lies between while he changes over: what the finger's angle is multiplied with */
export function mirror(s,m,wind,dt,fresh=false){const side=m.side<0?-1:1;if(fresh||!Number.isFinite(s.k)){s.k=side;s.v=0;return side}if(m.kd||m.mode==='wipe'||m.mode==='walk')return s.k;
  const to=m.mode==='turn'?side*.26:m.mode==='carve'?clamp(wrap(atan2(m.vx,-m.vz)-wind)/1.35,-1,1):side,w=SWING.pull,most=SWING.most/1.5;
  for(let left=dt;left>1e-6;left-=1/60){const h=min(left,1/60);s.v=clamp(s.v+(w*w*(to-s.k)-2*w*s.v)*h,-most,most);s.k+=s.v*h}return s.k}
/** the way the camera looks. still: where it stands while he does; moving, it goes round with the way he travels, lag short of it on the kite's side */
export const follow=(m,still,side,lag)=>still+wrap(atan2(m.vx,-m.vz)-side*lag-still)*fade(1,3.5,hypot(m.vx,m.vz));
/** where a point [x,y,z] is in the picture: across and up from -1 to 1, and how far in front */
export function project(e,aspect,p){const x=p[0]-e.X,y=p[1]-e.Y,z=p[2]-e.Z,a=x*cos(e.yaw)+z*sin(e.yaw),f=x*sin(e.yaw)-z*cos(e.yaw),d=f*cos(e.pitch)+y*sin(e.pitch),u=y*cos(e.pitch)-f*sin(e.pitch),t=tan(e.fov/114.592);return[a/(d*t*aspect),u/(d*t),d]}
// held upright, the map hangs in the upper right corner: a kite on that side stays below it (roof)
/** turns the eye: he a little under the middle, the kite in the picture too. both: 0 looks only at him, 1 at both */
export function aim(e,{aspect,rider,kite,both=1,low=.24,calm=0,tilt=1}){const to=p=>{const x=p[0]-e.X,z=p[2]-e.Z;return[atan2(x,-z),atan2(p[1]-e.Y,hypot(x,z))]},[ry,rp]=to(rider),[ky,kp]=to(kite),t=tan(e.fov/114.592),edge=atan(.62*t*aspect),b=both*(1-fade(.9,1.3,-rp)),dy=wrap(ky-ry)*b*(1-calm);
  e.yaw=ry+sign(dy)*min(abs(dy)*.5,edge);const roof=.58-(aspect<.8?.27*fade(.05,.35,tan(clamp(dy*.5,-1,1))/(t*aspect)):0),top=atan(tan(kp)/max(.5,cos(dy*.5)))-atan(roof*t),rest=rp+atan(low*t);e.pitch=rest+(clamp(top,rest,rp+atan((aspect<.8?.50:.36)*t))-rest)*b*(1-calm+calm*tilt);return e}
const abs=Math.abs,inside=(e,o)=>{const k=project(e,o.aspect,o.kite),r=project(e,o.aspect,o.rider);return k[2]>1&&abs(k[0])<.70&&k[1]<(o.aspect<.8&&k[0]>.32?.47:.68)&&abs(r[0])<.68&&r[1]>(o.aspect<.8?-.56:-.42)};
/** the whole picture. heading: the way the camera looks. zoom: over 1 nearer. k: how much it had to draw back; once he has zoomed himself it never does */
export function frame(o){const{heading,far,el,fov=68,rider,zoom=1,most=3.1}=o,both=(o.both??1)*(1-fade(1.15,1.8,zoom)),at=k=>{const r=far*k/zoom,h=cos(el)*r;return aim({X:rider[0]-sin(heading)*h,Y:rider[1]+sin(el)*r,Z:rider[2]+cos(heading)*h,fov:fov+18*clamp((k-1)/1.1,0,1),yaw:0,pitch:0},{...o,both})};
  let k=1,e=at(1);if(both>.5&&Math.abs(zoom-1)<.03)while(k<most&&!inside(e,o))e=at(k+=.08);e.k=k;return e}
/** what the player's fingers did to one camera */
export class Lens{static MIN=.4;static MAX=2.6;
  constructor(zoom=1){this.zoom=clamp(+zoom||1,Lens.MIN,Lens.MAX);this.yaw=this.pitch=this.px=this.py=0}
  pinch(from,to){if(from>0)this.zoom=clamp(this.zoom*to/from,Lens.MIN,Lens.MAX)}
  turn(dx,dy){this.yaw=wrap(this.yaw+dx*.005);this.pitch=clamp(this.pitch+dy*.0035,-.7,1.4)}
  /** two fingers push the picture: dx, dy in pixels of a picture `high` pixels high */
  slide(dx,dy,high){this.px=clamp(this.px+2*dx/high,-.8,.8);this.py=clamp(this.py+2*dy/high,-.8,.8)}
  /** what was pushed, put on the eye after it has been aimed: the picture goes along with the fingers */
  shift(e){const t=tan(e.fov/114.592);e.yaw-=atan(this.px*t);e.pitch=clamp(e.pitch+atan(this.py*t),-1.5,1.5);return e}
  settle(dt){const k=Math.exp(-dt*.9);this.yaw*=k;this.pitch*=k;this.px*=k;this.py*=k}
  reset(){this.zoom=1;this.yaw=this.pitch=this.px=this.py=0}
  get moved(){return abs(this.zoom-1)>.03||abs(this.yaw)>.03||abs(this.pitch)>.03||abs(this.px)>.03||abs(this.py)>.03}}
