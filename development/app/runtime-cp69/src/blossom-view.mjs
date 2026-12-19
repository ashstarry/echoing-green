import {stageStrength} from './wish-scenery.mjs';
import * as THREE from 'three';
import {PETAL_LIMIT, TREE} from './blossom-wind.mjs';
import {stableUnit} from './cadence.mjs';

// Two planes meet along a raised crease. Both faces keep their own paper tint.
function foldedPaper(points, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  const pigment = colors.flatMap(hex => new THREE.Color(hex).toArray());
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(pigment, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function deepenCanopy(foliage) {
  foliage?.traverse(mesh => {
    const original = mesh.geometry;
    if (!original?.attributes.color) return;
    const geometry = original.clone();
    mesh.geometry = geometry;
    const {position, color} = geometry.attributes;
    geometry.computeBoundingBox();
    const {min, max} = geometry.boundingBox;
    for (let i = 0; i < color.count; i++) {
      const height = (position.getY(i) - min.y) / Math.max(.001, max.y - min.y);
      const shade = 1 - THREE.MathUtils.smoothstep(height, .1, .85);
      color.setXYZ(i, color.getX(i) * (1.03 - shade * .25),
        color.getY(i) * (1 - shade * .30), color.getZ(i) * (1.02 - shade * .18));
    }
    color.needsUpdate = true;
  });
}

// Pick outward-facing points on the actual crown for small five-petal blossoms.
function attachBlossoms(foliage, geometry, material) {
  if (!foliage) return null;
  const samples = [];
  const point = new THREE.Vector3();
  foliage.updateWorldMatrix(true,true);
  foliage.traverse(mesh => {
    const positions = mesh.geometry?.attributes.position;
    if (!positions) return;
    for (let i = 0; i < positions.count; i += 7) {
      point.fromBufferAttribute(positions,i);
      foliage.worldToLocal(mesh.localToWorld(point));
      samples.push(point.clone());
    }
  });
  if (!samples.length) return null;
  const bounds = new THREE.Box3().setFromPoints(samples);
  const center = bounds.getCenter(new THREE.Vector3());
  const chosen = [];
  for (let i = 0; i < 18; i++) {
    const angle = i * 2.39996;
    const radius = i % 3 === 0 ? .54 : .91;
    const target = new THREE.Vector3(center.x + Math.cos(angle)*radius*(bounds.max.x-center.x),
      bounds.max.y - (i % 4)*.10, center.z + Math.sin(angle)*radius*(bounds.max.z-center.z));
    let nearest = samples[0];
    for (const p of samples) if (p.distanceToSquared(target) < nearest.distanceToSquared(target)) nearest = p;
    if (chosen.every(p => p.distanceToSquared(nearest) > .075)) chosen.push(nearest);
  }
  const flowers = new THREE.InstancedMesh(geometry,material,chosen.length*5);
  flowers.name = 'Hand-folded blossoms on the existing crown';
  const stamp = new THREE.Object3D();
  chosen.forEach((position, index) => {
    for (let petal = 0; petal < 5; petal++) {
      stamp.position.copy(position);
      stamp.rotation.order='YXZ';
      stamp.rotation.set(.8 + .25*Math.cos(index), index + petal*Math.PI*2/5, .09);
      stamp.scale.setScalar(.86 + .16*Math.sin(index));
      stamp.updateMatrix();
      flowers.setMatrixAt(index*5+petal,stamp.matrix);
    }
  });
  foliage.add(flowers);
  return flowers;
}

export function createBlossomView({scene, entities, parts}) {
  deepenCanopy(parts.get(TREE + '/foliage'));
  const lanterns = [...entities].filter(([id]) => id.startsWith('light.hanging_light_tree_hanging_lantern_washi'))
    .sort(([a], [b]) => a.localeCompare(b)).map(([, lamp]) => lamp);
  const anchors = lanterns.map(lamp => lamp.getWorldPosition(new THREE.Vector3()));
  const crepe = new THREE.MeshStandardMaterial({vertexColors:true, side:THREE.DoubleSide, roughness:1, flatShading:true});
  const strip = foldedPaper([
    -.048,0,0, 0,-.38,.025, 0,0,.018, -.048,0,0, -.05,-.36,0, 0,-.38,.025,
    0,0,.018, 0,-.38,.025, .044,-.355,-.012, 0,0,.018, .044,-.355,-.012, .046,0,0
  ], [...Array(6).fill('#cf9576'), ...Array(6).fill('#f0d6a2')]);
  const tags = lanterns.filter((_, i) => i % 2 === 0);
  const streamers = new THREE.InstancedMesh(strip, crepe, tags.length);
  streamers.name = 'Creased paper streamers under the lantern tree';
  scene.add(streamers);
  const petal = foldedPaper([
    0,0,0, -.096,.085,0, -.06,.172,.016, 0,0,0, -.06,.172,.016, 0,.14,.055,
    0,0,0, 0,.14,.055, .055,.165,.008, 0,0,0, .055,.165,.008, .09,.075,-.012
  ], [...Array(6).fill('#e397a1'), ...Array(6).fill('#ffd5bf')]);
  attachBlossoms(parts.get(TREE+'/foliage'),petal,crepe);
  const petals = new THREE.InstancedMesh(petal, crepe, PETAL_LIMIT);
  petals.name = 'Folded blossoms carried from the crown';
  petals.count = 0;
  petals.frustumCulled = false;
  scene.add(petals);
  const groves = [entities.get(TREE),entities.get('tree.terrace_sakura_0'),entities.get('tree.terrace_sakura_2')]
    .filter(Boolean).map(tree=>{
      const bounds=new THREE.Box3().setFromObject(tree),center=bounds.getCenter(new THREE.Vector3());
      center.y=bounds.max.y-.24;
      return {point:center,id:tree.userData.entity_id};
    });
  // Keep the shaded side warm when a petal turns away from the lamps.
  // One shared paper stock, still a single instanced draw for the whole gust.
  const airPaper=crepe.clone();
  airPaper.emissive.set(0xf8b8a3);airPaper.emissiveIntensity=.27;
  const gust=new THREE.InstancedMesh(petal,airPaper,66);
  gust.name='Blossoms sweeping through the square and terrace';
  gust.frustumCulled=false;scene.add(gust);
  const blossomTints=['#fff7ee','#ffbecd','#ffdfdc','#fff6da'].map(hex=>new THREE.Color(hex));
  const dummy = new THREE.Object3D();
  const point = new THREE.Vector3();
  return {frame(world) {
    const time = world.time;
    const treeWind = world.windSpeed * (world.objectControls?.[TREE]?.value ?? 1);
    tags.forEach((lamp, i) => {
      // Use the modeled paper lantern's lower cap as the hinge.
      lamp.localToWorld(point.set(0,-.15,0));
      dummy.position.copy(point);
      dummy.rotation.set(Math.sin(time * 1.7 + i) * treeWind * .38, .38 + i * .7,
        treeWind * (.30 + .52 * Math.sin(time * 1.9 - i * .65)));
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      streamers.setMatrixAt(i,dummy.matrix);
    });
    streamers.instanceMatrix.needsUpdate = true;
    let count = 0;
    for (const blossom of world.blossomDrift?.petals || []) {
      const source = anchors[blossom.branch];
      if (!source || count >= PETAL_LIMIT) continue;
      const t = THREE.MathUtils.clamp((time - blossom.born) / 3.8, 0, 1);
      const phase = stableUnit('petal-tumble', blossom.seed) * Math.PI * 2;
      const distance = 1.6 + blossom.wind * 2.8;
      dummy.position.set(source.x + distance*t + Math.sin(t*8 + phase)*.19*t,
        THREE.MathUtils.lerp(source.y + .56, .65, t) + .12*Math.sin(t*9)*Math.sin(t*Math.PI),
        source.z + .7*t + Math.sin(t*7 + phase)*.40*t);
      dummy.rotation.set(phase + t*4, t*5.3 + phase, t*7 + phase);
      const taper = Math.min(1, t*16, (1-t)*10);
      dummy.scale.setScalar(taper * (1.04 + .25*Math.sin(phase)));
      dummy.updateMatrix();
      petals.setMatrixAt(count++,dummy.matrix);
    }
    let drifting=0;
    // VF3: a lively wind carrying petals borrows a third of the spring gust so the wind reads from the whole town.
    const q=world.inputSession,st=q?.staging,windy=!!st&&['running','closing'].includes(q.phase)&&st.wind==='lively'&&!st.guard?.othersUnchanged&&world.weather==='clear',fewer=windy&&st.air!=='petals';
    const windStrength=delay=>{if(!windy)return 0;const clock=q.phase==='closing'?q.closingAt:time,o=THREE.MathUtils.smoothstep((clock-q.activeAt-1-delay)/.85,0,1);return o*(q.phase==='closing'?1-THREE.MathUtils.smoothstep((time-q.closingAt)/1.8,0,1):1);};
    const spring=world.inputSession?.scenery?.style==='spring';
    if(spring||windy){
      const age=time-world.inputSession.activeAt;
      for(let i=0;i<(spring?66:fewer?24:30)&&groves.length;i++){
        const grove=groves[i%groves.length],source=grove.point;
        if(world.objectControls?.[grove.id]?.action==='still')continue;
        const delay=i%groves.length*.40+(i*.618%1)*3.1;
        if(age<=delay)continue;
        const strength=spring?stageStrength(world,delay):windStrength(delay);
        const w=THREE.MathUtils.clamp(world.windSpeed??.35,0,.95);
        // A stronger wind moves the folded paper farther, never stretches
        // the mesh. Vary the speed and lift so the petals do not align.
        const phase=i*2.399,side=i%groves.length===0?1:-1;
        const t=((age-delay)*((windy?.396:.292)+.061*Math.sin(phase)))%1;
        const size=Math.min(1,t*10,(1-t)*9)*strength;
        if(size<.01)continue;
        const arc=Math.sin(t*Math.PI),swirl=phase+9*t;
        const drift=side*t*(3.25+4.95*w+.65*Math.cos(phase));
        dummy.position.set(source.x+.88*Math.cos(phase)+drift+.32*arc*Math.cos(swirl),
          source.y*(1-t)+.72*t+(.82+.44*Math.cos(phase)+.35*Math.sin(swirl))*arc,
          source.z+Math.sin(phase)*.81+t*(1.65+.99*Math.sin(phase))+.64*arc*Math.sin(swirl));
        const turn=phase+t*(5.9+1.8*Math.cos(phase));
        dummy.rotation.set(-.54+.94*Math.sin(turn),.8*Math.cos(swirl),side*(.66+turn));
        dummy.scale.setScalar(size*(1.13+.32*Math.sin(phase))*(spring?1.12:1));
        dummy.updateMatrix();
        gust.setColorAt(drifting,blossomTints[i%4]);gust.setMatrixAt(drifting++,dummy.matrix);
      }
    }
    gust.count=drifting;gust.visible=drifting>0;if(gust.instanceColor&&drifting)gust.instanceColor.needsUpdate=true;gust.instanceMatrix.needsUpdate=drifting>0;
    petals.count = count;
    petals.visible = count > 0;
    petals.instanceMatrix.needsUpdate = count > 0;
  }};
}
