// node tools/make-test.mjs [folder]: a copy of the game's code in test/, to be opened beside the live game. The big files in world/data are not copied but taken from the live game.
import {cpSync,rmSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';import {join} from 'node:path';
const root=new URL('..',import.meta.url).pathname,out=process.argv[2]||join(root,'test');rmSync(out,{recursive:true,force:true});mkdirSync(out,{recursive:true});
for(const f of readdirSync(root,{withFileTypes:true}))if(f.isFile()&&/\.(js|html|webmanifest)$/.test(f.name))cpSync(join(root,f.name),join(out,f.name));
for(const d of['ui','lib'])cpSync(join(root,d),join(out,d),{recursive:true});
cpSync(join(root,'world'),join(out,'world'),{recursive:true,filter:p=>!p.startsWith(join(root,'world/data'))});
for(const[f,n]of[['world/world.js',1],['world/stage.js',1]]){const p=join(out,f),t=readFileSync(p,'utf8'),q=t.split("new URL('world/data/'");if(q.length!==n+1)throw Error(f+': the place of world/data has changed');writeFileSync(p,q.join("new URL('../world/data/'"))}
{const p=join(out,'index.html');writeFileSync(p,readFileSync(p,'utf8').replace('<meta charset="utf-8">','<meta charset="utf-8">\n<meta name="robots" content="noindex">'))}
