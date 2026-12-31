// What a reef leaves of the ocean's swell, and the tides, after measurements in the Maldives. No drawing in it. Test: node --test tests/lagoon.test.mjs
// Tides, metres from mean sea level: the gauge at Hanimaadhoo, the nearest one (University of Hawaii Sea Level Center, 2022, given there in feet: MLLW 2.0, MLW 2.5, MSL 3.4, MHW 4.3, MHHW 4.6).
export const TIDE={low:-.27,mid:0,high:.27,lowest:-.43,highest:.37};
/** the tide as it moves: two highs a day, one higher than the other. turn: radians, one round is half a day */
export const moving=turn=>.27*Math.sin(turn)+.09*Math.sin(turn/2+.9);
// Waves. At the edge breaking takes some 86% of the energy, so 37% of the height is left (Ferrario and others 2014). Over the flat no more than 0.4 of the depth can stand (Hardy and Young 1996).
// So the tide decides: on Maldivian flats 0.05 m at low water against 0.25 to 0.35 m at high water (Kench and others 2009). Between flat and lagoon 80 to 90% of the energy goes (Kench, Brander, Parnell and McLean 2006).
const EDGE=.37,LIMIT=.4,CREST=.65;                          // CREST: water over the outer flat at mean tide, as in reef.js
const {min,max,exp,sqrt}=Math,mix=(a,b,t)=>a+(b-a)*t,sst=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
/** swell: height outside, m. T: seconds. meet: 1 when it comes straight at this side, -1 from behind. open: 1 ocean side, 0 inside the atoll. wind: m/s, on: 1 when it blows straight in from the reef.
 *  gives the heights just behind the edge, and over how many metres coral and sand wear them down */
export function reefOf({swell,T=12,tide=0,meet=1,open=1,wind=7,on=1}){
  const H=swell*mix(.30,1,sst(-.45,.60,meet))*mix(.25,1,open),h=max(.08,CREST+tide+.2*H),lim=LIMIT*h;       // .2 H: the water that the breakers pile up on the reef, measured at about a quarter of the wave height outside
  const sea=min(1.6,.0125*wind*wind)*mix(.45,1,open)*sst(-.35,.8,on);
  const coral=mix(75,620,sst(-.45,.36,tide))*sqrt(T/12);
  return{swell:min(EDGE*H,lim),wind:min(.30*sea,.55*lim),coral,sand:coral*3}}
/** height of swell and wind waves e metres in from the edge, over so much water */
export function heightAt(e,r,depth){const f=exp(-min(max(e-20,0),110)/r.coral-max(e-130,0)/r.sand),a=r.swell*f,b=r.wind*f,l=Math.hypot(a,b),k=min(1,LIMIT*max(0,depth)/max(l,1e-3));return[a*k,b*k]}
/** the length of a wave: k for T seconds over d metres */
export function wavenumber(T,d){const w=2*Math.PI/T;let k=w/sqrt(9.81*d);for(let i=0;i<12;i++)k=mix(k,w*w/(9.81*Math.tanh(k*d)),.5);return k}
/** long swell over shallow water does not stay a sine: its crests get narrow and its troughs long and flat (cnoidal waves). How much is told by Ursell's number, H L^2 / d^3.
 *  gives [k, mean, scale] for (exp(k (sin a - 1)) - mean) scale, which is as strong as a sine */
export function peaked(H,L,d){const k=.3+3.9*sst(4,160,H*L*L/d**3),n=256;let m=0,q=0;for(let i=0;i<n;i++){const v=exp(k*(Math.sin(i/n*2*Math.PI)-1));m+=v/n;q+=v*v/n}return[k,m,Math.SQRT1_2/sqrt(q-m*m)]}
// what the sea is made of: a narrow swell, whose few near periods make sets, and short wind waves. [period against T, share, degrees aside] and [seconds at 7.5 m/s, share, aside]
const SWELL=[[1.10,.45,.10],[1,1,0],[.92,.72,-.12],[.84,.35,.18]],WIND=[[4.2,1,-.25],[3.4,.8,.35],[2.6,.5,-.1]];
const even=l=>{const s=4*sqrt(l.reduce((a,q)=>a+q[1]**2,0)/2);return l.map(q=>q[1]/s)};   // so that the significant height is 1
const gS=even(SWELL),gW=even(WIND);
/** the seven waves: {k, w, angle, phase, gain}. dir: where they run to, wdir: where the wind blows to */
export function waves(T,depth,dir,wdir,wind){const turn=Math.atan2(Math.sin(wdir-dir),Math.cos(wdir-dir)),wd=dir+max(-1.1,min(1.1,turn*.6)),f=min(1.35,max(.75,(wind/7.5)**.4));
  return[...SWELL.map(([t,,a],i)=>({T:T*t,angle:dir+a,gain:gS[i],phase:[1.3,3.35,.77,4.85][i]})),...WIND.map(([t,,a],i)=>({T:t*f,angle:wd+a,gain:gW[i],phase:[4,.25,2.16][i]}))].map(q=>({...q,w:2*Math.PI/q.T,k:wavenumber(q.T,depth)}))}

/** Where the waves in a lagoon run to, as an angle atan2(z, x). They come from the ocean, so the swell decides: it is followed back to the reef it came in over. There it slows down in the shallow water and
 *  turns towards the reef's inner side, but never all the way (Snell: sin after = sin before x speed after / speed before); it keeps that way over the lagoon, and only the last hundred metres before a beach
 *  that lies ahead turn it on to the sand. A beach beside or behind does not draw it. at(X,Z): {sd, e}, metres; swell: [x, z] where it runs to */
export function bearing(at,X,Z,[sx,sz]){const near=a=>Math.atan2(Math.sin(a),Math.cos(a)),ease=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)},l=Math.hypot(sx,sz)||1;sx/=l;sz/=l;let a=Math.atan2(sz,sx);const here=at(X,Z);
  if(here.e>15)for(let d=25;d<=3200;d+=25){const x=X-sx*d,z=Z-sz*d;if(at(x,z).e>=15)continue;let u=0,w=0;for(const q of[40,90]){u+=at(x+q,z).e-at(x-q,z).e;w+=at(x,z+q).e-at(x,z-q).e}
    if(Math.hypot(u,w)>1){const n=Math.atan2(w,u),t=near(a-n);if(Math.abs(t)<1.5)a=n+Math.asin(Math.sin(t)*.55)}break}
  let x=0,z=0;for(const d of[12,40,90]){const g=(p,q)=>Math.max(-125,at(p,q).sd);x+=(g(X+d,Z)-g(X-d,Z))/d;z+=(g(X,Z+d)-g(X,Z-d))/d}
  if(Math.hypot(x,z)>.02){const t=near(Math.atan2(z,x)-a),k=Math.abs(t);a+=t*ease(-120,-20,here.sd)*.85*(1-ease(1.2,1.75,k))}return near(a)}
