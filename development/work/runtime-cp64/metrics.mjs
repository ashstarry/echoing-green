const expected=[
 'market bon_dance reunion fireworks','fireworks bon_dance lantern_night sky_lanterns','sky_lanterns lantern_night paper_note spring',
 'bon_dance music play','umbrella_bloom tea reunion rest music','paper_snow rest','reunion homecoming tea lantern_night music',
 'paper_note sky_lanterns train homecoming','rest paper_snow music tea','morning spring play'
];
const imageryThemes={train:['train'],spring:['flower'],paper_note:['letter'],homecoming:['home'],play:['kite','child','fox'],music:['music'],sky_lanterns:['moon','star'],market:['bread'],tea:['tea'],lantern_night:['lantern'],bon_dance:['dance']};
export function fits(r){
 if(r.error)return false;
 const g=Number(r.id.slice(1,3));
 if(g<=10)return expected[g-1].split(' ').includes(r.show);
 if(g===11)return r.precise;
 if(g===12)return r.show==='shadow_play'||r.imagery.some(n=>imageryThemes[r.show]?.includes(n));
 if(g===13)return r.reading==='greeting';
 if(g===14)return ['noise','greeting'].includes(r.reading);
 return r.reading==='still'?!r.show||r.show==='stillness':!!r.show;
}
const counts=values=>Object.fromEntries([...new Set(values)].sort().map(k=>[k,values.filter(v=>v===k).length]));
const rate=values=>values.length?values.filter(Boolean).length/values.length:null;
const quantile=(values,p)=>values.length?values.toSorted((a,b)=>a-b)[Math.ceil(p*values.length)-1]:null;
export function metrics(rows){
 const first=rows.filter(r=>r.repeat===1),groups=['All',...new Set(first.map(r=>r.group))],groupsData={};
 for(const group of groups){
  const set=first.filter(r=>group==='All'||r.group===group);
  groupsData[group]={n:set.length,staged:rate(set.map(r=>r.staged)),fit:rate(set.map(fits)),shows:counts(set.map(r=>r.show||'none')),readings:counts(set.map(r=>r.reading||'error'))};
 }
 const signatureCounts=counts(first.filter(r=>!r.error).map(r=>r.signature.join('/')));
 let total=0,pairs=0;
 for(const [i,a] of first.entries())for(const b of first.slice(i+1))if(a.group!==b.group&&!a.error&&!b.error){pairs++;total+=a.signature.filter((x,j)=>x!==b.signature[j]).length;}
 const repeated=rows.filter(r=>r.repeat===2),latencies=rows.map(r=>r.ms).filter(Number.isFinite),bytes=rows.map(r=>r.bytes),costs=rows.map(r=>r.cost).filter(Number.isFinite);
 const valid=first.filter(r=>!r.error);
 const palette=r=>r.staging&&['sky','weather','air','glow','wind'].map(k=>r.staging[k]).join('/');
 const palettes=valid.map(palette).filter(Boolean);
 const showDistances={};
 const staged=valid.filter(r=>r.show);
 for(const show of new Set(staged.map(r=>r.show))){
  const own=staged.filter(r=>r.show===show),other=staged.filter(r=>r.show!==show);
  let distance=0;
  for(const a of own)for(const b of other)distance+=a.signature.filter((x,i)=>x!==b.signature[i]).length;
  showDistances[show]={count:own.length,mean:other.length?distance/(own.length*other.length):null};
 }
 return {distinctPalettes:palettes.length?new Set(palettes).size:null,idlePaletteShare:rate(palettes.map(p=>p==='dusk/clear/none/warm/gentle')),showDistances,groups:groupsData,distinct:Object.keys(signatureCounts).length,dominant:first.length?Math.max(0,...Object.values(signatureCounts))/first.length:null,differing:pairs?total/pairs:null,stability:rate(repeated.map(r=>!r.error&&first.some(x=>x.id===r.id&&!x.error&&x.show===r.show))),
 latencyMedian:quantile(latencies,.5),latencyP95:quantile(latencies,.95),requestMedianBytes:quantile(bytes,.5),requestMaxBytes:Math.max(...bytes),reportedCost:costs.length?costs.reduce((a,b)=>a+b,0):null,errors:rows.filter(r=>r.error).length,
 weakest:first.toSorted((a,b)=>Number(fits(a))-Number(fits(b))||(a.confidence??0)-(b.confidence??0)).slice(0,30).map(r=>({id:r.id,text:r.text,show:r.show,confidence:r.confidence,fit:fits(r)}))};
}
export const cell=value=>String(value??'—').replaceAll('|','\\|').replaceAll('\n',' ');
export function summary(m){
 const groupRows=Object.entries(m.groups).map(([id,g])=>'| '+[id,g.n,g.staged.toFixed(3),g.fit.toFixed(3),JSON.stringify(g.shows),JSON.stringify(g.readings)].join(' | ')+' |');
 const details=Object.entries(m).filter(([k])=>!['weakest','groups','showDistances'].includes(k)).map(([k,v])=>k.endsWith('Bytes')?'- '+k.replace('Bytes','MB')+' '+(v/1e6).toFixed(3):'- '+k+' '+cell(typeof v==='number'?Number(v.toFixed(5)):v));
 return ['| Group | N | Staged share | Fit share | Shows | Readings |','|---|---:|---:|---:|---|---|',...groupRows,'',...details,'','| Show | Count | Mean differing channels to every other show |','|---|---:|---:|',...Object.entries(m.showDistances).sort().map(([show,v])=>'| '+[show,v.count,v.mean?.toFixed(3)??'—'].join(' | ')+' |'),'','### Weakest sentences','','| ID | Sentence | Chosen | Confidence | Fit |','|---|---|---|---:|---|',...m.weakest.map(r=>'| '+[r.id,r.text,r.show,r.confidence,r.fit].map(cell).join(' | ')+' |')].join('\n');
}
