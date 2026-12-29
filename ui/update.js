// "Check for update": GitHub Pages lets a browser keep its files for ten minutes. This asks for the newest main.js past that cache,
// and if it is newer, fetches the page and its code afresh and starts the game again
export const newer=(a,b)=>{const x=a.split('.'),y=b.split('.');for(let i=0;i<Math.max(x.length,y.length);i++){const d=(+x[i]||0)-(+y[i]||0);if(d)return d>0}return false};
export const versionIn=text=>/const VERSION='([\d.]+)'/.exec(text)?.[1];
export const codeOf=(page,loaded)=>[...new Set([page,...loaded.filter(u=>u.startsWith(new URL('.',page).href)&&/\.(js|css|json|webmanifest)(\?|$)/.test(u))])];
export async function checkUpdate({version,page,loaded,fetch,say,reload}){
  const get=async(u,cache)=>{const r=await fetch(u,{cache});if(!r.ok)throw new Error(u);return r};
  try{say('Checking…');const there=versionIn(await(await get(new URL('main.js?at='+Date.now(),page).href,'no-store')).text());
    if(!there)throw new Error('no version');if(!newer(there,version)){say("You're up to date");return'same'}
    say(`Getting v${there}…`);await Promise.all(codeOf(page,loaded).map(async u=>(await get(u,'reload')).arrayBuffer()));reload();return'new'}
  catch{say("Couldn't check. Try again");return'failed'}}
