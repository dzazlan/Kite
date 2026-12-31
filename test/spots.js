// Where one can ride, and what the islands are called. Metres east (X) and south (Z), as everywhere in the game. No drawing in it. Test: node --test tests/setup.test.mjs
import {LAGOONS} from './wind.js';
/** Islands by name: [name, X, Z, people live there]. Inhabited ones: Wikipedia; the others: Atolls of Maldives (atollsofmaldives.gov.mv). Matched with the shapes on the map by their coordinates and size */
export const ISLANDS=[['Funadhoo',-26700,-217000,1],['Kanditheemu',-68025,-248643,1],['Goidhoo',-66501,-247512,1],['Noomaraa',-51055,-247965,1],['Feydhoo',-53325,-239809,1],['Feevah',-35501,-238540,1],['Bileffahi',-61526,-237291,1],['Foakaidhoo',-42165,-236070,1],['Milandhoo',-31589,-231591,1],['Narudhoo',-34538,-229181,1],['Maroshi',-51946,-223118,1],['Lhaimagu',-30833,-218095,1],['Komandoo',-52708,-205950,1],['Maaungoodhoo',-27202,-204021,1],
  ['Farukolhu',-26700,-219900,0],['Bis Huraa',-26257,-217108,0],['Nalandhoo',-33318,-235866,0],['Madidhoo',-46638,-233415,0],['Sirru Fen Fushi',-57383,-231638,0],['Migoodhoo',-31942,-225252,0],['Vagaru',-36148,-209856,0],['Ekasdhoo',-27203,-207766,0],['Dhiguvelidhoo',-48973,-202093,0]].map(([name,X,Z,lived])=>({name,X,Z,lived:!!lived}));
/** Riding points. All but auto and own were tried in the game: water that carries a board for at least 140 m to every side. depth: about how deep it is there (m) */
export const SPOTS=[{id:'auto',name:'Best lagoon for the wind'},
  {id:'east',name:'Funadhoo Lagoon',note:'East side, off the beach',at:LAGOONS.E,depth:1.5},{id:'south',name:'Funadhoo South',note:'Between the two islands',at:LAGOONS.N,depth:1.5},{id:'faru',name:'Farukolhu Lagoon',note:'West side, long and shallow',at:LAGOONS.W,depth:1.5},
  {id:'vagaru',name:'Vagaru',note:'Out in the middle of the atoll',at:{X:-36152,Z:-209600},depth:2},{id:'sirru',name:'Sirru Fen Fushi',note:'The resort in the west',at:{X:-57500,Z:-231300},depth:2},
  {id:'milandhoo',name:'Milandhoo Flats',note:'Shallow on the west side',at:{X:-32109,Z:-231591},depth:.9},{id:'narudhoo',name:'Narudhoo',note:'East side, near the edge of the reef',at:{X:-34018,Z:-229181},depth:3.4},{id:'lhaimagu',name:'Lhaimagu',note:'South side',at:{X:-30833,Z:-217575},depth:2.8},
  {id:'foakaidhoo',name:'Foakaidhoo',note:'North-east side',at:{X:-41670,Z:-236565},depth:2.5},{id:'feydhoo',name:'Feydhoo',note:'East side',at:{X:-52678,Z:-240077},depth:1.1},{id:'noomaraa',name:'Noomaraa',note:'East side',at:{X:-50519,Z:-248187},depth:3},
  {id:'goidhoo',name:'Goidhoo',note:'South-west side',at:{X:-67536,Z:-247084},depth:.6},{id:'kanditheemu',name:'Kanditheemu',note:'South-west side',at:{X:-68563,Z:-248105},depth:.6},{id:'bileffahi',name:'Bileffahi Lagoon',note:'A wide lagoon south of the island',at:{X:-61909,Z:-236367},depth:1},
  {id:'maroshi',name:'Maroshi Flats',note:'Shallow on the west side',at:{X:-52537,Z:-223363},depth:.8},{id:'komandoo',name:'Komandoo Lagoon',note:'A wide lagoon south of the island',at:{X:-52708,Z:-204830},depth:1.3},{id:'ekasdhoo',name:'Ekasdhoo',note:'North-west side',at:{X:-27655,Z:-208219},depth:1.2},{id:'maaungoodhoo',name:'Maaungoodhoo',note:'West side',at:{X:-27662,Z:-204021},depth:2},
  {id:'own',name:'Your own spot',note:'Marked by you'}];
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
/** the island nearest to a place, as {name, X, Z, away} */
export const islandNear=(X,Z)=>ISLANDS.reduce((b,q)=>{const away=Math.hypot(q.X-X,q.Z-Z);return away<b.away?{...q,away}:b},{away:Infinity});
/** How the wind meets the shore for somebody who stands on that island's beach and looks at the water. from: where the wind comes from, radians */
export function shoreWind({X,Z},from,isle=islandNear(X,Z)){if(isle.away>2600)return'Open water';const out=Math.atan2(X-isle.X,-(Z-isle.Z)),d=Math.abs(wrap(from-out));
  return d<.45?'Onshore':d<1.2?'Side-onshore':d<1.95?'Side-shore':d<2.7?'Side-offshore':'Offshore'}
