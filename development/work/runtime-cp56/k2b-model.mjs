// Offline import of the shipped GLB. Decode positions and faces; no image requests or renderer.
import fs from 'node:fs';
import vm from 'node:vm';
import * as T from '../../app/runtime-cp56/node_modules/three/build/three.module.js';
const asset=new URL('../../app/runtime-cp56/public/assets/',import.meta.url);
const raw=fs.readFileSync(new URL('town.glb',asset)),n=raw.readUInt32LE(12);
const gltf=JSON.parse(raw.toString('utf8',20,20+n)),data=raw.subarray(28+n);
const lib=new URL('../../app/runtime-cp56/node_modules/three/examples/jsm/libs/draco/gltf/',import.meta.url);
const decoder=vm.runInNewContext(fs.readFileSync(new URL('draco_wasm_wrapper.js',lib),'utf8')+';DracoDecoderModule',{console,WebAssembly,TextDecoder,setTimeout,clearTimeout});
const m=await decoder({wasmBinary:fs.readFileSync(new URL('draco_decoder.wasm',lib))});
const meshes=gltf.meshes.map(mesh=>mesh.primitives.map(p=>{
 const d=new m.Decoder(),body=new m.Mesh(),info=p.extensions.KHR_draco_mesh_compression,b=gltf.bufferViews[info.bufferView],bytes=data.subarray(b.byteOffset,b.byteOffset+b.byteLength);
 const status=d.DecodeArrayToMesh(bytes,bytes.length,body);if(!status.ok())throw Error(status.error_msg());
 const attr=d.GetAttributeByUniqueId(body,info.attributes.POSITION),count=body.num_points()*3,ptr=m._malloc(count*4);
 d.GetAttributeDataArrayForAllPoints(body,attr,m.DT_FLOAT32,count*4,ptr);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(m.HEAPF32.buffer,ptr,count).slice(),3));m._free(ptr);
 const indexes=body.num_faces()*3,ip=m._malloc(indexes*4);d.GetTrianglesUInt32Array(body,indexes*4,ip);
 g.setIndex(new T.BufferAttribute(new Uint32Array(m.HEAPU32.buffer,ip,indexes).slice(),1));m._free(ip);
 m.destroy(body);m.destroy(d);g.computeBoundingBox();return [g,gltf.materials[p.material].name];
}));
export function model(){
 const nodes=gltf.nodes.map(row=>{
  const o=row.camera!=null?new T.OrthographicCamera(-12,12,8,-8):new T.Group();o.userData={...row.extras};o.name=row.name||'';
  if(row.matrix)o.applyMatrix4(new T.Matrix4().fromArray(row.matrix));
  if(row.translation)o.position.fromArray(row.translation);if(row.rotation)o.quaternion.fromArray(row.rotation);if(row.scale)o.scale.fromArray(row.scale);
  if(row.mesh!=null)for(const [geo,name] of meshes[row.mesh]){const material=new T.MeshStandardMaterial();material.name=name;const child=new T.Mesh(geo,material);child.name=o.name;o.add(child);}
  return o;
 });gltf.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
 const scene=new T.Scene(),parts=new Map(),entities=new Map();for(const i of gltf.scenes[gltf.scene].nodes)scene.add(nodes[i]);
 for(const o of nodes){if(o.userData.entity_id)entities.set(o.userData.entity_id,o);if(o.userData.part_id)parts.set(o.userData.owner_entity+'/'+o.userData.part_id,o);}
 scene.updateMatrixWorld(true);return {scene,parts,entities,camera:nodes.find(o=>o.isCamera),registry:JSON.parse(fs.readFileSync(new URL('runtime-registry.json',asset))),weatherSupport:JSON.parse(fs.readFileSync(new URL('weather-support.json',asset))),renderer:{getPixelRatio:()=>1},lights:[],atlas:new T.Texture()};
}
