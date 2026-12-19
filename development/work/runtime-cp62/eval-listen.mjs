// Offline CP62 recompile. The original requests, answers and timing stay in the source run.
import {parseArgs} from 'node:util';
import {readFile,writeFile,rename,mkdir,readdir} from 'node:fs/promises';
import {join,relative,resolve,isAbsolute} from 'node:path';
import {parseSheet} from '../../app/runtime-cp62/decision-api.mjs';
import {metrics,summary} from '../runtime-cp61/metrics.mjs';
const {values:{recompile,out}}=parseArgs({options:{recompile:{type:'string'},out:{type:'string'}}});
if(!recompile||!out)throw Error('Expected --recompile saved-run --out new-directory');
const rel=relative(resolve(recompile),resolve(out));
if(!rel||(!rel.startsWith('..')&&!isAbsolute(rel)))throw Error('Choose a separate output directory');
await mkdir(out,{recursive:true});
if((await readdir(out)).length&&!(await readFile(join(out,'summary.md'),'utf8')).startsWith('# v2 · offline recompile'))throw Error('Output already in use');
const input=(await readFile(join(recompile,'results.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
const rows=[];
for(const row of input){
 const {id,repeat,text}=row;
 if(row.listen!=='v2'||row.dry||!/^G\d\d-\d\d$/.test(id)||!Number.isInteger(repeat)||repeat<1)throw Error('Expected saved live sheet');
 const {request,response,ms,error}=JSON.parse(await readFile(join(recompile,'raw',id+'-'+repeat+'.json')));
 if(JSON.parse(request.state).user_utterance!==text)throw Error('Mismatched utterance '+id);
 const record={id,repeat,text,group:row.group,dry:false,listen:'v2',ms,bytes:Buffer.byteLength(JSON.stringify(request)),cost:response?.usage?.cost??null};
 if(error)record.error=error;
 else{
  const {staging:s,items,event,pieceKind}=parseSheet(response,request);
  Object.assign(record,{staging:s,items,event,pieceKind,reading:s.reading,show:s.show,precise:!!s.precise.length,
   staged:!!s.precise.length||!!s.show&&s.show!=='stillness',imagery:s.imagery,confidence:s.confidence,source:s.source,
   signature:[s.show,s.sky,s.weather,s.air,s.glow,pieceKind||'none',s.place]});
  if(s.source!=='model')record.error='Invalid provider answers';
 }
 rows.push(record);
}
for(const [name,body] of [['results.jsonl',rows.map(r=>JSON.stringify(r)).join('\n')],['summary.md','# v2 · offline recompile of saved live K3b answers with CP62 rules. Timing, usage and cost describe the original exchanges.\n\n'+summary(metrics(rows))]]){
 const path=join(out,name);
 await writeFile(path+'.partial',body+'\n');await rename(path+'.partial',path);
}
console.log(rows.length+' saved observations recompiled');
