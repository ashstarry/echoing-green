import {model} from '../../app/runtime-cp64/scripts/offline-model.mjs';
import {Vector3} from '../../app/runtime-cp64/node_modules/three/build/three.module.js';
import fs from 'node:fs';
const {scene,camera,parts}=model(), right=new Vector3(1,0,0).applyQuaternion(camera.quaternion),up=new Vector3(0,1,0).applyQuaternion(camera.quaternion),p=new Vector3();
const bins=Array(160).fill(null),rows=[];
scene.traverse(o=>{
 if(!o.isMesh)return;
 for(let q=o;q;q=q.parent)if(!q.visible||/^(bird|weather|star|sun|moon|tram)\./.test(q.userData.entity_id||''))return;
 const row={name:o.name,lo:Infinity,hi:-Infinity,top:-Infinity,bottom:Infinity,ymin:Infinity,ymax:-Infinity};
 for(let i=0;i<o.geometry.attributes.position.count;i++){
 p.fromBufferAttribute(o.geometry.attributes.position,i).applyMatrix4(o.matrixWorld);
 const x=p.dot(right),y=p.dot(up),k=Math.floor((x+16)/.2);
 if(k>=0&&k<bins.length)bins[k]=Math.max(bins[k]??-Infinity,y);
 row.lo=Math.min(row.lo,x);row.hi=Math.max(row.hi,x);row.top=Math.max(row.top,y);row.bottom=Math.min(row.bottom,y);row.ymin=Math.min(row.ymin,p.y);row.ymax=Math.max(row.ymax,p.y);
 }
 rows.push(row);
});
const groups={};for(const [name,re] of Object.entries({all:/.*/,detail:/20_DETAIL/,trees:/20_DETAIL.*TREE/,roof:/02_Teahouse|20_DETAIL.*ROOF/,rim:/districtScene_Collection|20_DETAIL.*(RIM|SHOULDER)/,track:/district04_Station_Tram/})){
 const a=rows.filter(o=>re.test(o.name));if(!a.length)continue;
 groups[name]={};for(const k of ['lo','hi','top','bottom']){const b=a.reduce((v,w)=>(['hi','top'].includes(k)?v[k]>w[k]:v[k]<w[k])?v:w);groups[name][k]=[b[k],b.name];}
}
console.log(groups,rows.filter(o=>o.name.includes('DETAIL')).map(o=>[o.name,o.ymin,o.ymax]));parts.get('animal.garden_fox/tail')?.traverse(o=>{if(o.isMesh)console.log('Tail',o.material.name)});
fs.writeFileSync(new URL('./measurements-p3.json',import.meta.url),JSON.stringify({groups,bins:bins.map(n=>n==null?null:Math.ceil(n*100)/100)},null,2));
