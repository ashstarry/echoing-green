// Decoder distributed with CP61 Three; run via plain Node without npm installation.
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import assert from 'node:assert/strict';
export async function checkWitnesses(file,g,batches,world,expected,decoderDir){
  const wrapper=fs.readFileSync(path.join(decoderDir,'draco_wasm_wrapper.js'),'utf8');
  const factory=vm.runInNewContext(wrapper+';DracoDecoderModule',{WebAssembly,TextDecoder,console,setTimeout,clearTimeout});
  const m=await factory({wasmBinary:fs.readFileSync(path.join(decoderDir,'draco_decoder.wasm'))});
  const raw=fs.readFileSync(file),start=28+raw.readUInt32LE(12),eps=.001;
  const byBatch=new Map();
  for(const [root,w] of Object.entries(expected.witnesses)){
    if(!byBatch.has(w.batch))byBatch.set(w.batch,[]);
    for(const p of w.world)byBatch.get(w.batch).push({root,p:[p[0],p[2],-p[1]]});
  }
  assert(byBatch.size>0,'empty witness list');
  for(const [key,probes] of byBatch){
    const n=batches.get(key),mat=world.get(n),bins=new Map();
    for(const probe of probes){
      const k=probe.p.map(v=>Math.floor(v/eps)).join(',');
      if(!bins.has(k))bins.set(k,[]);bins.get(k).push(probe);
    }
    for(const p of g.meshes[n.mesh].primitives){
      const ext=p.extensions.KHR_draco_mesh_compression,bv=g.bufferViews[ext.bufferView];
      const bytes=raw.subarray(start+(bv.byteOffset||0),start+(bv.byteOffset||0)+bv.byteLength);
      const d=new m.Decoder(),mesh=new m.Mesh();let ptr;
      try{
        assert(d.DecodeArrayToMesh(bytes,bytes.length,mesh).ok(),key);
        const a=d.GetAttributeByUniqueId(mesh,ext.attributes.POSITION),len=mesh.num_points()*3;
        ptr=m._malloc(len*4);assert(d.GetAttributeDataArrayForAllPoints(mesh,a,m.DT_FLOAT32,len*4,ptr));
        const vs=new Float32Array(m.HEAPU8.buffer,ptr,len);
        for(let i=0;i<len;i+=3){
          const w=[0,1,2].map(k=>mat[k]*vs[i]+mat[k+4]*vs[i+1]+mat[k+8]*vs[i+2]+mat[k+12]);
          const [x,y,z]=w.map(v=>Math.floor(v/eps));
          for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++)for(let dz=-1;dz<=1;dz++){
            for(const probe of bins.get([x+dx,y+dy,z+dz].join(','))??[])
              if(probe.p.every((v,k)=>Math.abs(v-w[k])<eps))probe.hit=true;
          }
        }
      }finally{if(ptr)m._free(ptr);m.destroy(mesh);m.destroy(d);}
    }
    for(const p of probes)assert(p.hit,'Missing moved geometry: '+p.root+' in '+key);
  }
  console.log('Matched decoded triangle witnesses for',Object.keys(expected.witnesses).length,'visible moved roots.');
}
