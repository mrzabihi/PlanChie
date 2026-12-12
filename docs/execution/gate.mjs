import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const base=read('stories.json'), rows=read('progress.json'), issues=[], ids=new Set();
const nonblank=v=>typeof v==='string'&&v.trim().length>0;
const exists=f=>{if(!nonblank(f)||path.isAbsolute(f))return false;try{const p=fs.realpathSync(path.resolve(root,f));return p.startsWith(fs.realpathSync(root)+path.sep)&&fs.statSync(p).isFile()&&fs.statSync(p).size>0}catch{return false}};
const stories=new Map(base.map(v=>[v.id,v]));
if(!base.length||base.length!==stories.size)issues.push('Missing or duplicate story definitions');
for(const row of rows){
 const id=row.id,s=stories.get(id);
 if(!s||ids.has(id)||!nonblank(id))issues.push('Invalid or duplicate '+id);
 ids.add(id);
 if(!['open','active','untested','blocked','verified'].includes(row.status))issues.push(id+' invalid status');
 if(row.status==='blocked'&&!nonblank(row.reason))issues.push(id+' no blocker');
 if(row.status!=='verified')continue;
 for(const key of ['owner','reviewer','build','route','change','reviewNote'])if(!nonblank(row[key]))issues.push(id+' missing '+key);
 if(row.owner?.trim().toLowerCase()===row.reviewer?.trim().toLowerCase())issues.push(id+' no independent review');
 if(row.review!=='pass')issues.push(id+' review pending');
 for(const tag of s?.checks||[]){
  const x=row.proof?.[tag];
  if(!x||x.result!=='pass'||!nonblank(x.test)||!exists(x.file)||x.build!==row.build)issues.push(id+' missing or invalid '+tag+' proof');
 }
 if(process.env.PLANCHIE_BUILD&&row.build!==process.env.PLANCHIE_BUILD)issues.push(id+' stale build');
}
for(const id of stories.keys())if(!ids.has(id))issues.push('Missing '+id);
const open=rows.filter(v=>v.status!=='verified').map(v=>v.id);
if(process.argv.includes('--release')&&open.length)issues.push('Unverified: '+open.join(', '));
console.log(JSON.stringify({total:base.length,claimedVerified:rows.length-open.length,pending:open.length,issues},null,2));
process.exitCode=issues.length?1:0;
