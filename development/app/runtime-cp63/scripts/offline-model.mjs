// Offline import of the shipped GLB. Decode positions and faces; no image requests or renderer.
import fs from 'node:fs';
import vm from 'node:vm';
import * as T from '../node_modules/three/build/three.module.js';
const asset=new URL('../public/assets/',import.meta.url);
const raw=fs.readFileSync(new URL('town.glb',asset)),n=raw.readUInt32LE(12);
const gltf=JSON.parse(raw.toString('utf8',20,20+n)),data=raw.subarray(28+n);
const lib=new URL('../node_modules/three/examples/jsm/libs/draco/gltf/',import.meta.url);
const decoder=vm.runInNewContext(fs.readFileSync(new URL('draco_wasm_wrapper.js',lib),'utf8')+';DracoDecoderModule',{console,WebAssembly,TextDecoder,setTimeout,clearTimeout});
const m=await decoder({wasmBinary:fs.readFileSync(new URL('draco_decoder.wasm',lib))});
// GLTFLoader owns scene construction, naming, materials and transforms exactly as on the page.
// Replace only its worker transport and image IO for the offline CPU checks.
import {GLTFLoader} from '../node_modules/three/examples/jsm/loaders/GLTFLoader.js';
const loader=new GLTFLoader();
loader.register(()=>({name:'offline_images',loadTexture:()=>Promise.resolve(new T.Texture())}));
loader.setDRACOLoader({preload(){},decodeDracoFile(buffer,resolve,attributes,types){
 const d=new m.Decoder(),body=new m.Mesh(),bytes=new Uint8Array(buffer);
 const status=d.DecodeArrayToMesh(bytes,bytes.length,body);
 if(!status.ok())throw Error(status.error_msg());
 const g=new T.BufferGeometry();
 for(const [key,id] of Object.entries(attributes)){
  const attr=d.GetAttributeByUniqueId(body,id),dim=attr.num_components(),count=body.num_points()*dim;
  const Type=globalThis[types[key]],size=count*Type.BYTES_PER_ELEMENT,ptr=m._malloc(size);
  const dt={Float32Array:'DT_FLOAT32',Uint8Array:'DT_UINT8',Uint16Array:'DT_UINT16'}[Type.name];
  if(!dt)throw Error(Type.name);
  d.GetAttributeDataArrayForAllPoints(body,attr,m[dt],size,ptr);
  g.setAttribute(key,new T.BufferAttribute(new Type(m.HEAPU8.buffer,ptr,count).slice(),dim));m._free(ptr);
 }
 const count=body.num_faces()*3,ip=m._malloc(count*4);
 d.GetTrianglesUInt32Array(body,count*4,ip);
 g.setIndex(new T.BufferAttribute(new Uint32Array(m.HEAPU8.buffer,ip,count).slice(),1));m._free(ip);
 m.destroy(body);m.destroy(d);resolve(g);
}});
const parsed=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length),'');
export function model(){
 const scene=new T.Scene(),parts=new Map(),entities=new Map();scene.add(parsed.scene.clone(true));
 let camera;scene.traverse(o=>{if(o.isCamera)camera=o;if(o.userData.entity_id)entities.set(o.userData.entity_id,o);if(o.userData.part_id)parts.set(o.userData.owner_entity+'/'+o.userData.part_id,o);});
 // The page builds OrbitControls before it sets the target; the constructor's update() aims the camera
 // at the world origin, so the live view direction is the origin direction, not the authored one.
 scene.updateMatrixWorld(true);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);return {scene,parts,entities,camera,registry:JSON.parse(fs.readFileSync(new URL('runtime-registry.json',asset))),weatherSupport:JSON.parse(fs.readFileSync(new URL('weather-support.json',asset))),renderer:{getPixelRatio:()=>1},lights:[],atlas:new T.Texture()};
}
