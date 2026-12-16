import * as THREE from 'three';

// One small repeating stock atlas. R holds woodgrain, G woven cloth, B paper.
// Local coordinates are captured before batching so a moving sleeve retains
// the weave. Mip filtering averages the grain at the overview distance.
export function miniatureStock(){
  const size=256, pixels=new Uint8Array(size*size*4);
  let seed=542933;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296-.5;}
  const byte=v=>Math.max(0,Math.min(255,Math.round(v)));
  const fibres=Array.from({length:size},()=>random());
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x*Math.PI*2/size,v=y*Math.PI*2/size,i=4*(y*size+x);
    const cross=Math.sin(u*32)*Math.cos(v*32);
    const grain=v*18+Math.sin(2*u+.38*Math.sin(v*3))*.74+.90*Math.cos(v*4+u);
    const paper=random()*110+fibres[(y+Math.round(3*Math.sin(u)))&255]*40;
    pixels[i]=byte(128+Math.sin(grain)*27+Math.sin(grain*2.0)*11+Math.cos(grain*5.0)*8+paper*.40);
    pixels[i+1]=byte(128+cross*37+Math.sin(u*16+v*2)*13+Math.cos(v*16)*18+paper*.63);
    pixels[i+2]=byte(128+paper+Math.sin(u*9.+v*3.)*14+Math.sin(v*5.-u*4.)*11);
    pixels[i+3]=255;
  }
  const stock=new THREE.DataTexture(pixels,size,size,THREE.RGBAFormat);
  stock.wrapS=stock.wrapT=THREE.RepeatWrapping;
  stock.magFilter=THREE.LinearFilter;
  stock.generateMipmaps=true;
  stock.minFilter=THREE.LinearMipmapLinearFilter;
  stock.needsUpdate=true;
  return stock;
}

export function grainProfile(material){
  const name=material.name;
  if(/HD tram (roof|body)/.test(name))return new THREE.Vector3(.02,.0,.23);
  if(/HD wood/.test(name))return new THREE.Vector3(.84,.0,.08);
  if(/parasol silk/.test(name))return new THREE.Vector3(.01,.38,.36);
  if(/fox felt/.test(name))return new THREE.Vector3(.0,.32,.58);
  if(/tailored coat|figure felt/.test(name))return new THREE.Vector3(0,.66,.28);
  if(/carved linden/.test(name))return new THREE.Vector3(.224,.0,.086);
  if(/figure paint/.test(name))return new THREE.Vector3(.09,.0,.18);
  if(/HD paper|Folded lotus/.test(name))return new THREE.Vector3(.03,.0,.54);
  return new THREE.Vector3();
}
