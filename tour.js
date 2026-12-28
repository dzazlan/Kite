// The film behind the main menu: drone shots high over Funadhoo and Farukolhu, one after another. No drawing in it. Test: node --test tests/tour.test.mjs
// Change the shots here. from and to: where the drone is at the start and at the end, look: what it looks at (the same two), each [X, Z, height in metres]; turn: it flies an arc round what it looks at, so many radians instead of a straight line.
export const SHOTS=[
  {name:'Funadhoo lagoon',secs:17,from:[-25900,-217250,330],look:[[-26640,-217750,0]],turn:.62},
  {name:'Farukolhu sandbank',secs:16,from:[-26020,-219330,300],look:[[-26600,-219800,0]],turn:-.62},
  {name:'Down on the lagoon',secs:14,from:[-26380,-217050,430],to:[-26380,-218250,430],look:[[-26430,-217330,0],[-26430,-218530,0]]},
  {name:'Both islands',secs:18,from:[-25300,-216500,900],to:[-25000,-217500,760],look:[[-26650,-218500,0],[-26650,-218900,0]]},
  {name:'Farukolhu from the ocean',secs:16,from:[-27080,-220050,390],look:[[-26560,-219880,0]],turn:.62}];
/** seconds the picture is dark on each side of a cut */
export const CUT=.7;
const {sin,cos,PI}=Math,mix=(a,b,t)=>a+(b-a)*t,LONG=SHOTS.reduce((a,s)=>a+s.secs,0);
/** Where the camera is after t seconds: {X, Y, Z, yaw, pitch, dark: 0 to 1, name}. up: how far above the middle of the picture (radians) what it looks at stands; the menu's cards cover the lower part */
export function film(t,up=0){t=(t%LONG+LONG)%LONG;let i=0;while(t>=SHOTS[i].secs)t-=SHOTS[i++].secs;const s=SHOTS[i],f=t/s.secs,q=f-.12*sin(2*PI*f)/(2*PI),[a,b=a]=s.look,L=a.map((v,k)=>mix(v,b[k],q));let[X,Z,Y]=s.from;
  if(s.turn){const w=s.turn*q,x=X-L[0],z=Z-L[1];X=L[0]+x*cos(w)-z*sin(w);Z=L[1]+x*sin(w)+z*cos(w)}else if(s.to)[X,Z,Y]=s.from.map((v,k)=>mix(v,s.to[k],q));
  const d=Math.hypot(L[0]-X,L[1]-Z);return{X,Y,Z,yaw:Math.atan2(L[0]-X,-(L[1]-Z)),pitch:Math.max(-1.52,-Math.atan2(Y-L[2],d)-up),dark:Math.max(0,1-Math.min(t,s.secs-t)/CUT),name:s.name}}
