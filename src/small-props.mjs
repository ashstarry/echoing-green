import {canopy as foldingCanopy} from './plates/folding-umbrella.mjs';
import * as THREE from 'three';
const caches=new WeakMap();
export function smallProps(scene){if(caches.has(scene))return caches.get(scene);let map=null;scene.traverse(o=>{if(o.isMesh&&o.material?.name==='WEB paper'&&!map)map=o.material.map;});const mat=(color,extra={})=>new THREE.MeshStandardMaterial({color,roughness:.97,map,...extra});
 const materials={wood:mat('#95673c'),cream:mat('#e8d7ae'),ink:mat('#655344'),blue:mat('#95aab8'),indigo:mat('#566b87'),pink:mat('#d5a1a5'),sage:mat('#9ba987'),gold:mat('#d4a268'),leaf:mat('#bd8354',{side:THREE.DoubleSide}),cloth:mat('#e9ddbf',{side:THREE.DoubleSide})};
 const boxGeo=new THREE.BoxGeometry(1,1,1),cylinder=new THREE.CylinderGeometry(1,1,1,12),cone=new THREE.ConeGeometry(1,1,10),sphere=new THREE.IcosahedronGeometry(1,0),ring=new THREE.TorusGeometry(1,.10,4,12),sheet=new THREE.PlaneGeometry(1,1,4,4);const leafGeo=new THREE.BufferGeometry();leafGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,-.14,-.085,.01,0,0,.03,0,0,0,-.14,0,.03,0,.085,.01,0,-.085,.01,0,0,0,.15,0,.03,0,0,.03,0,0,0,.15,.085,.01,0],3));leafGeo.computeVertexNormals();
 function box(g,x,y,z,w,h,d,m){const o=new THREE.Mesh(boxGeo,m);o.position.set(x,y,z);o.scale.set(w,h,d);o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
 function round(g,x,y,z,r,h,m){const o=new THREE.Mesh(cylinder,m);o.position.set(x,y,z);o.scale.set(r,h,r);o.castShadow=true;g.add(o);return o;}
 function make(type,color=0){const g=new THREE.Group();g.userData.kind=type;
  if(type==='parcel'){box(g,0,.15,0,.32,.28,.25,materials.blue);box(g,0,.294,0,.035,.012,.26,materials.cream);box(g,0,.15,.128,.035,.28,.01,materials.cream);for(const side of[-1,1]){const bow=new THREE.Mesh(ring,materials.cream);bow.scale.set(.055,.032,.035);bow.rotation.x=-Math.PI/2;bow.rotation.z=side*.35;bow.position.set(side*.047,.314,0);g.add(bow);}}
  if(type==='tea_cup'){round(g,0,.08,0,.105,.14,materials.cream);round(g,0,.153,0,.085,.008,materials.gold);const h=new THREE.Mesh(ring,materials.cream);h.scale.setScalar(.065);h.position.set(.12,.09,0);g.add(h);round(g,0,.015,0,.15,.018,materials.blue);}
  if(type==='snack_plate'){round(g,0,.025,0,.20,.025,materials.cream);for(let i=0;i<3;i++){const bun=new THREE.Mesh(sphere,i===1?materials.pink:materials.cream);bun.scale.set(.065,.045,.065);bun.position.set((i-1)*.10,.08,(i%2)*.06);g.add(bun);}}
  if(type==='steamer'){round(g,0,.12,0,.29,.22,materials.wood);for(const y of[.02,.10,.19,.23])round(g,0,y,0,.301,.018,materials.gold);for(let i=0;i<5;i++){const bun=new THREE.Mesh(sphere,i%2?materials.cream:materials.sage);bun.scale.set(.075,.05,.075);bun.position.set(Math.sin(i*1.25)*.16,.25,Math.cos(i*1.25)*.16);g.add(bun);}const lid=new THREE.Group();lid.name='lid';lid.position.y=.25;round(lid,0,.025,0,.32,.05,materials.wood);const top=new THREE.Mesh(cone,materials.gold);top.scale.set(.3,.08,.3);top.position.y=.08;lid.add(top);box(lid,0,.14,0,.10,.035,.04,materials.wood);g.add(lid);g.userData.lid=lid;}
  if(type==='teapot'){round(g,0,.12,0,.13,.20,materials.sage);round(g,0,.23,0,.12,.025,materials.wood);const spout=new THREE.Mesh(cone,materials.sage);spout.scale.set(.045,.20,.045);spout.position.set(.17,.14,0);spout.rotation.z=-.8;g.add(spout);const h=new THREE.Mesh(ring,materials.wood);h.scale.setScalar(.14);h.position.set(-.10,.15,0);g.add(h);}
  if(type==='umbrella'){
   const shaft=round(g,0,.388,0,.015,1.019,materials.wood);
   const canopy=new THREE.Group();canopy.name='canopy';canopy.position.y=.786;
   const geom=foldingCanopy(.676,.109,-.091,'cinnabar',22);
   const m=mat('#ffffff',{vertexColors:true,flatShading:true,side:THREE.DoubleSide});
   m.name='HD parasol silk';
   const roof=new THREE.Mesh(geom,m);roof.castShadow=true;roof.receiveShadow=true;canopy.add(roof);g.add(canopy);
   g.userData.canopy=canopy;g.userData.ownResources=[geom,m];
   round(g,0,.009,0,.024,.219,materials.wood);round(g,0,-.089,0,.026,.018,materials.gold);
  }
  if(type==='broom'){box(g,0,.3,0,.022,.64,.022,materials.wood);for(let i=-3;i<=3;i++){const straw=box(g,i*.035,.025,0,.032,.15,.042,materials.gold);straw.rotation.z=-i*.06;}}
  if(type==='leaf_basket'||type==='basket'){round(g,0,.1,0,.20,.20,materials.wood);for(let i=0;i<(type==='leaf_basket'?8:0);i++){const leaf=new THREE.Mesh(leafGeo,materials.leaf);leaf.position.set(Math.sin(i*2.4)*.13,.22+Math.cos(i)*.025,Math.cos(i*2.4)*.13);leaf.rotation.y=i;g.add(leaf);}}
  if(type==='cloth'){const fabric=new THREE.Mesh(sheet,color%2?materials.indigo:materials.cloth);fabric.scale.set(.40,.26,1);fabric.position.y=-.13;fabric.castShadow=true;g.add(fabric);const fold=new THREE.Group();fold.name='fold';fold.position.set(0,-.26,.004);const lower=new THREE.Mesh(sheet,color%2?materials.indigo:materials.cloth);lower.scale.set(.40,.26,1);lower.position.y=-.13;fold.add(lower);g.add(fold);g.userData.fold=fold;g.userData.fabric=fabric;}
  if(type==='keepsake'){box(g,0,.008,0,.17,.012,.12,color%2?materials.blue:materials.cream);const seal=new THREE.Mesh(sphere,materials.pink);seal.scale.set(.028,.012,.025);seal.position.set(.04,.02,.02);g.add(seal);}
  return g;
 }
 const kit={make,materials,geometries:{box:boxGeo,cylinder,sphere,leaf:leafGeo,sheet},box,round,disposeObject(g){for(const r of g.userData.ownResources||[])r.dispose?.();}};caches.set(scene,kit);return kit;
}
