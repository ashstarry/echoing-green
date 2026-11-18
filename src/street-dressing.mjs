import * as THREE from 'three';
import {stageStrength} from './wish-scenery.mjs?v=cp54-town-wishes-4cdab763f408';
import {CRAFT_PLACES} from './craft-design.mjs?v=cp54-town-wishes-4cdab763f408';

// The hinges sit on the same ropes that carry the twelve permanent street lamps.
export const STREET_ROPES=[
  [[-5.8,-2.65,2.85],[-2.6,-3.3,2.75]],
  [[2.15,2.0,3.20],[5.05,.15,2.9]]
];

function foldedPennant() {
  const xyz=[],rgb=[];
  const tri=(a,b,c,ink)=>{xyz.push(...a,...b,...c);const tint=new THREE.Color(ink);for(let i=0;i<3;i++)rgb.push(tint.r,tint.g,tint.b);};
  const mid=[0,-.71,.095];
  tri([-.24,0,0],[0,0,.055],mid,'#fff2dc');
  tri([0,0,.055],[.24,0,0],mid,'#d6c5b2');
  // A printed ivory lozenge follows the fold down both faces.
  tri([0,-.12,.068],[-.106,-.22,.041], [0,-.34,.080],'#fffbed');
  tri([0,-.12,.068],[0,-.34,.080],[.106,-.22,.041],'#fff1d4');
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.computeVertexNormals();
  return g;
}

function steamRibbon(){
  const xyz=[],indices=[];
  for(let i=0;i<=10;i++){
    const t=i/10,x=Math.sin(t*7.5)*.16,half=.075*Math.sin(Math.PI*t);
    xyz.push(x-half,t*1.65,t*.26,x+half,t*1.65,t*.26);
    if(i){const j=i*2;indices.push(j-2,j-1,j,j-1,j+1,j);}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));g.setIndex(indices);
  return g;
}

export function createStreetDressing(scene) {
  const flags=new THREE.InstancedMesh(foldedPennant(),new THREE.MeshStandardMaterial({
    side:THREE.DoubleSide,vertexColors:true,roughness:1,flatShading:true
  }),10);
  flags.name='Folded pennants on the two lamp ropes';flags.frustumCulled=false;
  const points=[],colors=['#b34f40','#315f6a','#e6a251','#b65051','#739187'];
  for(const [a,b] of STREET_ROPES)for(let j=1;j<=5;j++){
    const u=j/6;
    points.push([a[0]+(b[0]-a[0])*u,a[2]+(b[2]-a[2])*u-.23*Math.sin(Math.PI*u),-a[1]-(b[1]-a[1])*u,
      -Math.atan2(a[1]-b[1],b[0]-a[0])]);
    flags.setColorAt(points.length-1,new THREE.Color(colors[(points.length-1)%5]));
  }
  const steam=new THREE.InstancedMesh(steamRibbon(),new THREE.MeshBasicMaterial({
    color:0xffe6bd,side:THREE.DoubleSide,transparent:true,opacity:.63,depthWrite:false
  }),9);
  steam.name='Steam rising from the restaurant counters';steam.frustumCulled=false;
  scene.add(flags,steam);
  const stamp=new THREE.Object3D();
  const counters=[CRAFT_PLACES.tea.steamer,...[2,4].map(i=>CRAFT_PLACES.memory.spots[i].anchor)];
  let folded=false;
  return {frame(s){
    const style=s.inputSession?.scenery?.style;
    const flying=['running','closing'].includes(s.inputSession?.phase)&&['festivalCloth','kitchen','salute'].includes(style);
    const time=s.time;
    if(flying||!folded){
      for(let i=0;i<points.length;i++){
        const [x,y,z,yaw]=points[i];
        const open=flying?stageStrength(s,(i%5)*.28+Math.floor(i/5)*.54):0;
        stamp.position.set(x,y,z);
        stamp.rotation.order='YXZ';
        stamp.rotation.set(open*(.16+.19*Math.sin(time*2.8-i*.8)),yaw,open*.10*Math.sin(time*2-i*.74));
        stamp.scale.set(1.04,.055+1.18*open,.25+.75*open);
        stamp.updateMatrix();flags.setMatrixAt(i,stamp.matrix);
      }
      flags.instanceMatrix.needsUpdate=true;
      folded=!flying;
    }
    const heat=style==='kitchen'?stageStrength(s):0;
    steam.visible=heat>.005;
    if(!steam.visible)return;
    steam.material.opacity=.64*heat;
    for(let i=0;i<9;i++){
      const at=counters[Math.floor(i/3)],u=(time*.41+i*.317)%1;
      const width=Math.sin(Math.PI*u);
      stamp.position.set(at[0]+(i%3-1)*.18+.2*u,at[2]+.12+u*.75,-at[1]+.20+u*.43);
      stamp.rotation.set(.25, -.32+(i%3)*.26, .16*Math.sin(time+i));
      stamp.scale.set(width*1.5,.62+.42*u,1);stamp.updateMatrix();steam.setMatrixAt(i,stamp.matrix);
    }
    steam.instanceMatrix.needsUpdate=true;
  },flags,steam};
}
