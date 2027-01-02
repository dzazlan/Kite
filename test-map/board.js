// The ranking of those who ride online together. It lives only as long as they do: every game tells its own points to the others (online.js), nothing is stored anywhere. No drawing in it. Test: node --test tests/board.test.mjs
/** how many of his landings count, the best ones: so skill decides and not who stays longest. MOST: more than five of the best landings this game can give; whoever tells more is not believed */
export const COUNT=5,MOST=15000;
/** his own points since he went online */
export function createScore(){let best=[];return{
  /** one landing. gives what it added: 0 when it was not among the best */
  add(pts){if(!(pts>0))return 0;const was=this.total;best=[...best,Math.round(pts)].sort((a,b)=>b-a).slice(0,COUNT);return this.total-was},
  get total(){return Math.min(MOST,best.reduce((a,b)=>a+b,0))},get landings(){return best.length},reset(){best=[]}}}
/** points as somebody else tells them: a whole number in reason, or 0 */
export const cleanPoints=p=>Number.isInteger(p)&&p>0&&p<=MOST?p:0;
/** everybody in order: [{..., points, place}]. Equal points share a place; who has none yet stands at the end without a place */
export function rank(list){const l=list.map(p=>({...p,points:p.points||0})).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));let at=0;l.forEach((p,i)=>{if(!p.points){p.place=0;return}if(!i||p.points!==l[i-1].points)at=i+1;p.place=at});return l}
export const ordinal=n=>n+(n%100>10&&n%100<14?'th':['th','st','nd','rd'][n%10]||'th');
/** what is worth a word since last time: somebody else in front, or you. was: the id of the one in front before (undefined at the start, null: you) */
export function lead(list,was){const a=list.filter(p=>p.place===1);if(a.length!==1||list.filter(p=>p.points).length<2)return{id:was};const id=a[0].id;return id===was?{id}:{id,say:id===null?'You are in the lead':a[0].name+' is in the lead'}}
