// What a reef leaves of the ocean's swell, and the tides, after measurements in the Maldives. No drawing in it. Test: node --test tests/lagoon.test.mjs
// Tides, metres from mean sea level: the gauge at Hanimaadhoo, the nearest one (University of Hawaii Sea Level Center, 2022, given there in feet: MLLW 2.0, MLW 2.5, MSL 3.4, MHW 4.3, MHHW 4.6).
export const TIDE={low:-.27,mid:0,high:.27,lowest:-.43,highest:.37};
/** how large the tides of a day are against the mean: 1.3 near full and new moon (spring), .7 near the half moons (neap), a day and a half after the moon itself. ms: as Date.now() */
export const MOON=29.530588;const ageOf=ms=>{const d=(ms-Date.UTC(2000,0,6,18,14))/864e5%MOON;return d<0?d+MOON:d};
export const springs=ms=>1+.3*Math.cos((ageOf(ms)-1.5)/MOON*4*Math.PI);
/** the tide of a day in words */
export const tideWords=ms=>{const k=springs(ms),a=ageOf(ms)/MOON;return k>1.12?`Spring tide, near ${a>.25&&a<.75?'full':'new'} moon: lower lows and higher highs`:k<.88?'Neap tide, near half moon: the water hardly rises and falls':'An average tide, between spring and neap'};
/** the tide as it moves: two highs a day, one higher than the other. turn: radians, one round is half a day; range: springs() of the day */
export const moving=(turn,range=1)=>range*(.27*Math.sin(turn)+.09*Math.sin(turn/2+.9));
// Waves. Worked out with REEF3D (its SFLOW model, reef3d.com) over the very reef of this game (reefs.js): 24 runs straight in (swell 0.8 to 3 m, 9.5 and 13 s, low to high water) and 3 at a slant of 30, 50 and 67.5 degrees.
// The rules below are lines laid through those runs; for most places they are within some 15% of them. 20 m behind the edge about half of the height is left, 60 m in a third: as measured (Ferrario and others 2014: 37%).
// A swell that comes at a slant brings less over: cos(angle)^0.8. More gets in with the tide and with longer waves; of a big swell a smaller share. The waves over the flat hold on to the water (LIMIT of its depth), and the breakers pile some water up there (setup)
const KEEP=.514,SLANT=.8,LIMIT=.55,PILE=.22;
const {min,max,exp,sqrt}=Math,mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
/** how much a slant leaves: cos is the cosine of the angle between the swell and the way straight in, 1 head on, 0 along the reef. A little always bends in */
export const slant=cos=>max(0,.06+.94*cos)**SLANT;
/** swell: height outside, m. T: seconds. meet: how squarely it runs at the reef (slant). open: 1 ocean side, 0 inside the atoll. wind: m/s, on: 1 when it blows straight in from the reef.
 *  gives the heights 20 m behind the edge, over how many metres coral (to 130 m) and sand wear them down, and the water that the breakers pile up */
export function reefOf({swell,T=12,tide=0,meet=1,open=1,wind=7,on=1}){
  const H=max(.05,swell)*mix(.25,1,open),s=Math.sqrt(slant(meet)**2+.1764*(1-slant(meet)**2)),t=T/12,h=(H/1.5);
  const sea=min(1.6,.0125*wind*wind)*mix(.45,1,open)*sst(-.35,.8,on),coral=135*h**.17*t**-.19*exp(.365*tide);
  return{swell:H*s*min(.9,KEEP*h**-.18*t**.81*exp(.545*tide)),wind:.30*sea,coral,sand:600*exp(-.29*tide),pile:PILE*H*s}}
/** the waves that the wind raises on the lagoon itself: [height m, seconds], for U m/s over F metres of open water, d deep. Measured on Lake George, much like a lagoon in depth (Young and Verhagen 1996). Over less than some 400 m they are only the ripples that the sea has anyway */
export function windSea(U,F,d){if(!(U>0&&F>0&&d>0))return[0,0];const g=9.81,D=g*d/U**2,X=g*F/U**2,th=Math.tanh,a=th(.493*D**.75),b=th(.331*D**1.01);return[.24*U*U/g*(a*th(3.13e-3*X**.57/a))**.87*sst(120,420,F),7.69*U/g*(b*th(5.215e-4*X**.73/b))**.37]}
/** height of swell and wind waves e metres in from the edge, over so much water. r.grown: what the wind has raised since the reef (windSea) */
export function heightAt(e,r,depth){const f=exp(-min(max(e-20,0),110)/r.coral-max(e-130,0)/r.sand),a=r.swell*f,b=Math.hypot(r.wind*f,r.grown??0),l=Math.hypot(a,b),k=min(1,LIMIT*(max(0,depth)+(depth>0?r.pile??0:0))/max(l,1e-3));return[a*k,b*k]}
/** the length of a wave: k for T seconds over d metres */
export function wavenumber(T,d){const w=2*Math.PI/T;let k=w/sqrt(9.81*d);for(let i=0;i<12;i++)k=mix(k,w*w/(9.81*Math.tanh(k*d)),.5);return k}
/** long swell over shallow water does not stay a sine: its crests get narrow and its troughs long and flat (cnoidal waves). How much is told by Ursell's number, H L^2 / d^3.
 *  gives [k, mean, scale] for (exp(k (sin a - 1)) - mean) scale, which is as strong as a sine */
export function peaked(H,L,d){const k=.3+3.9*sst(4,160,H*L*L/d**3),n=256;let m=0,q=0;for(let i=0;i<n;i++){const v=exp(k*(Math.sin(i/n*2*Math.PI)-1));m+=v/n;q+=v*v/n}return[k,m,Math.SQRT1_2/sqrt(q-m*m)]}
// what the sea is made of: a narrow swell, whose few near periods make sets, and short wind waves. [period against T, share, degrees aside] and [period against that of the wind's own waves here (windSea), share, aside]
const SWELL=[[1.10,.45,.10],[1,1,0],[.92,.72,-.12],[.84,.35,.18]],WIND=[[1.35,1,-.16],[1.05,.8,.30],[.8,.5,-.38]];
const even=l=>{const s=4*sqrt(l.reduce((a,q)=>a+q[1]**2,0)/2);return l.map(q=>q[1]/s)};   // so that the significant height is 1
const gS=even(SWELL),gW=even(WIND);
/** the seven waves: {k, w, angle, phase, gain}. dir: where they run to, wdir: where the wind blows to */
export function waves(T,depth,dir,wdir,wind){const own=max(1.1,windSea(max(3,wind),900,depth)[1]);
  return[...SWELL.map(([t,,a],i)=>({T:T*t,angle:dir+a,gain:gS[i],phase:[1.3,3.35,.77,4.85][i]})),...WIND.map(([t,,a],i)=>({T:t*own,angle:wdir+a,gain:gW[i],phase:[4,.25,2.16][i]}))].map(q=>({...q,w:2*Math.PI/q.T,k:wavenumber(q.T,depth)}))}

/** Where the waves in a lagoon run to, as an angle atan2(z, x). They come from the ocean, so the swell decides: it is followed back to the reef it came in over. There it slows down in the shallow water and
 *  turns towards the reef's inner side, but never all the way (Snell: sin after = sin before x speed after / speed before); it keeps that way over the lagoon, and only the last hundred metres before a beach
 *  that lies ahead turn it on to the sand. A beach beside or behind does not draw it. at(X,Z): {sd, e}, metres; swell: [x, z] where it runs to */
export const bearing=(at,X,Z,s)=>arrival(at,X,Z,s).angle;
/** the same, and how squarely the swell ran at that reef: cos, 1 head on, 0 when it came along it or from behind. Where no reef is found on the way, it has come a long way through the lagoon: little is left */
export function arrival(at,X,Z,[sx,sz]){let cos=at(X,Z).e>15?.2:1;const near=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)},l=Math.hypot(sx,sz)||1;sx/=l;sz/=l;let a=Math.atan2(sz,sx);const here=at(X,Z);
  if(here.e>15)for(let d=25;d<=3200;d+=25){const x=X-sx*d,z=Z-sz*d;if(at(x,z).e>=15)continue;let u=0,w=0;for(const q of[40,90]){u+=at(x+q,z).e-at(x-q,z).e;w+=at(x,z+q).e-at(x,z-q).e}
    if(Math.hypot(u,w)>1){const n=Math.atan2(w,u),t=near(a-n);cos=max(0,Math.cos(t));if(Math.abs(t)<1.5)a=n+Math.asin(Math.sin(t)*.55)}break}
  let x=0,z=0;for(const d of[12,40,90]){const g=(p,q)=>Math.max(-125,at(p,q).sd);x+=(g(X+d,Z)-g(X-d,Z))/d;z+=(g(X,Z+d)-g(X,Z-d))/d}
  if(Math.hypot(x,z)>.02){const t=near(Math.atan2(z,x)-a),k=Math.abs(t);a+=t*ease(-120,-20,here.sd)*.85*(1-ease(1.2,1.75,k))}return{angle:near(a),cos}}
