// Keep the baked district meshes separate from the live cast and props. Only
// reuse immutable hits while the original geometry and camera pose still match.
import {liveSightlines} from './live-sightlines.mjs';
import {Vector3} from 'three';
export function preparedSightlines(scene,camera){
 const fixed=new Map(),screens=new Map(),rings=new Map();
 let baseline,baselineLayers,staticView;
 const stageKey=s=>[...s.center,...s.right,s.width,s.height].join('/');
 const pointKey=p=>p.x+','+p.y+','+p.z;
 function ordinary(){return liveSightlines(scene,camera);}
 async function prepare(nav,wait){
  scene.updateMatrixWorld(true);
  scene.traverseVisible(o=>{
   if(!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh)return;
   for(let n=o;n;n=n.parent){
    if(n.userData.entity_id)return;
    if((n.userData.name||n.name).startsWith('district/')){
     const materials=Array.isArray(o.material)?o.material:[o.material];
     fixed.set(o,{matrix:o.matrixWorld.clone(),layers:o.layers.mask,
      geometry:o.geometry,version:o.geometry.attributes.position.version,
      materials:materials.map(m=>({m,visible:m.visible,side:m.side,transparent:m.transparent,hidden:m.opacity<=.001}))});
     break;
    }
   }
  });
  baseline=camera.matrixWorld.clone();baselineLayers=camera.layers.mask;
  staticView=liveSightlines(scene,camera,new Set(),o=>fixed.has(o));
  for(const {stage} of nav.theatreSites){
   screens.set(stageKey(stage),staticView.screen(stage));await wait();
  }
  for(const site of nav.bonSites??[]){
   for(let i=0;i<36;i++){
    const a=2*Math.PI*i/36,p=new Vector3(site.center[0]+site.radius*Math.cos(a),site.center[2]+(site.tree ? .55 : 1),-site.center[1]-site.radius*Math.sin(a));
    rings.set(pointKey(p),staticView.blocker(p));
   }
   await wait();
  }
 }
 function current(){
  if(!staticView)return ordinary();
  // Building the live broad phase updates all world matrices once.
  const live=liveSightlines(scene,camera,new Set(),o=>!fixed.has(o));
  if(!camera.matrixWorld.equals(baseline)||camera.layers.mask!==baselineLayers)return ordinary();
  for(const [obj,original] of fixed){
   if(!obj.matrixWorld.equals(original.matrix)||obj.layers.mask!==original.layers)return ordinary();
   if(obj.geometry!==original.geometry||obj.geometry.attributes.position.version!==original.version)return ordinary();
   const materials=Array.isArray(obj.material)?obj.material:[obj.material];
   if(materials.length!==original.materials.length||original.materials.some(({m,visible,side,transparent,hidden},i)=>
    m!==materials[i]||m.visible!==visible||m.side!==side||m.transparent!==transparent||(m.opacity<=.001)!==hidden))return ordinary();
   let parent=obj;while(parent&&parent.visible&&parent!==scene)parent=parent.parent;
   if(parent!==scene)return ordinary();
  }
  return {
   screen(stage,all,exempt){
    if(all||!stage.right)return ordinary().screen(stage,all,exempt);
    const key=stageKey(stage);
    return (screens.get(key)??staticView.screen(stage))&&live.screen(stage,false,exempt);
   },
   blocker(p){const key=pointKey(p);return (rings.has(key)?rings.get(key):staticView.blocker(p))||live.blocker(p);}
  };
 }
 return {prepare,current};
}
