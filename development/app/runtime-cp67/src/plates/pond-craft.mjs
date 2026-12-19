import {Paper} from './paper-mesh.mjs';
import * as THREE from 'three';

// Bake the small pieces into their owner's indexed buffers once. Reuse the
// existing pivots, material batches and depth tests for the live plate.
const tau=2*Math.PI;
const color = hex => new THREE.Color(hex);
const ivory = color('#f3e4c1');
const ink = color('#302329');

function lily(index) {
  const paper=new Paper();
  const angle=index*2.39996, radius=.23+.017*(index%3);
  const point=(t,r,h)=>[Math.sin(t)*r,h,Math.cos(t)*r];
  const leaf=[0x426654,0x56765e,0x648359,0x415f52].map(color);
  for(let i=0;i<14;i++){
    const a=angle+i*.415,b=a+.415;
    const lip=point(a,radius,.013+.012*Math.sin(a*3)),edge=point(b,radius,.013+.012*Math.sin(b*3));
    const crest=point(a+.2075,radius*.8,.019);
    const pigment=leaf[(i+index)%leaf.length];
    paper.face([0,.002,0],lip,crest,pigment);
    paper.face([0,.002,0],crest,edge,pigment.clone().multiplyScalar(.76));
    paper.face(lip,edge,crest,pigment.clone().lerp(ivory,.10));
    paper.quad(lip,point(a,radius,-.007),point(b,radius,-.007),edge,color(0x354b3b));
  }
  const flower=[0,1,3,5,7].includes(index);
  if(flower){
    const palette=[0xeb9e9d,0xffdfc9,0xd08482,0xffebd6].map(color);
    const center=[0,.027,0];
    for(let i=0;i<11;i++){
      const t=angle+i*tau/7+(i>6?.42:0),outer=i<7;
      const r=outer?.16:.093,h=outer?.105:.15;
      const left=point(t-.65,r*.64,h*.62),right=point(t+.65,r*.64,h*.62);
      const tip=point(t,r,h),crease=point(t,.6*r,h*.40);
      const shade=palette[(i+index)%4];
      paper.face(center,left,crease,shade);
      paper.face(crease,left,tip,shade.clone().lerp(ivory,.20));
      paper.face(crease,tip,right,shade.clone().multiplyScalar(.79));
      paper.face(center,crease,right,shade.clone().multiplyScalar(.68));
    }
    paper.bead([0,.118,0],[.052,.038,.052],color(0xe6a348));
  }
  return paper.finish();
}

function duck(paper,head,variant){
  for(const sign of [-1,1]){
    if(head){
      paper.bead([-.067,.114,sign*.063],[.012,.012,.008],ink);
      paper.bead([-.070,.118,sign*.070],[.0037,.004,.002],ivory,5);
      paper.bead([-.050,.086,sign*.069],[.018,.007,.003],color('#dfa184'),6);
    }else{
      // Three overlapping folded feathers, including a light cut edge.
      for(let layer=0;layer<3;layer++){
        const y=.115+layer*.034,z=sign*(.115-layer*.008);
        const a=[-.112,y+.002,z*.83],b=[.015,y-.040,z*1.13],c=[.21-layer*.026,y+.014,z*.57];
        const d=[.027,y+.049,z*.98],ridge=[.023,y+.011,z*1.20];
        const tint=color(variant?'#eacda5':'#f1e2c9');
        paper.face(a,b,ridge,tint.clone().multiplyScalar(.82));
        paper.face(b,c,ridge,tint.clone().multiplyScalar(.76));
        paper.face(a,ridge,d,ivory);paper.face(d,ridge,c,tint);
        paper.quad(b,c,[c[0],c[1]-.007,c[2]],[b[0],b[1]-.009,b[2]],color('#aa7752'));
      }
    }
  }
  // A pair of folded shoulders reads from above even when the ducks swim away.
  if(!head)for(const side of [-1,1]){
    for(let i=0;i<3;i++){
     const x=-.086+.044*i,h=.248-.008*i;
     const a=[x,h,.026*side],b=[x-.032,h-.020,.086*side];
     const tip=[.137+i*.032,h-.049,.055*side],edge=[x+.032,h-.044,.119*side];
     const p=[x+.055,h+.006,.057*side];
     const warm=color(variant?0xd9b375:0xdab991);
     paper.face(a,b,p,ivory);paper.face(b,edge,p,warm.clone().lerp(ivory,.45));
     paper.face(p,edge,tip,warm);paper.face(p,tip,a,ivory);
    }
  }
  if(head){
    const orange=color('#d3793e'),rim=color('#964325');
    paper.quad([-.095,.118,-.042],[-.095,.118,.042],[-.202,.105,.037],[-.202,.105,-.037],orange);
    paper.block([-.189,.087,0],[.035,.006,.081],rim);
  }else{
    paper.face([.105,.15,-.069],[.105,.15,.069],[.265,.214,.018],ivory);
    paper.face([.105,.15,.069],[.265,.214,.018],[.16,.10,.01],color('#c4986e'));
  }
}

// Both fish used to swim under the opaque .585 pond bed. Keep the swim paths,
// entity IDs and tail hinges, carving their visible skins between bed and water.
export function koi(index,tail=false){
  const paper=new Paper(),low=.585,high=.635;
  const dy=(low+high)*.5-[.570,.535][index];
  const cream=color(0xffe4b5),red=color(0xd95026),burnt=color(0xa63d24),gold=color(0xe9a13e);
  const skin=index?gold:cream;
  const pt=(x,y,z)=>[x,dy+y,z];
  if(tail){
    for(const side of [-1,1]){
      const pivot=pt(-.013,.005,0),tip=pt(-.218,.013,.098*side);
      const inside=pt(-.145,.009,0),edge=pt(-.122,.011,.079*side);
      paper.face(pivot,inside,tip,skin);
      paper.face(pivot,edge,tip,index?burnt:red);
      paper.face(pivot,pt(-.205,.014,.094*side),pt(-.19,.014,.076*side),cream);
    }
    return paper.finish();
  }
  // Turned body with vermilion inlay. Leave a blue channel for the water
  // overlay even above the crown, so the fish read beneath the ducks.
  const sections=[[-.182,.014],[-.096,.047],[-.032,.068],[.052,.079],[.136,.063],[.199,.032],[.212,.003]];
  const at=([x,r],t)=>pt(x,.242*r*Math.cos(t),r*Math.sin(t));
  for(let j=1;j<sections.length;j++)for(let k=0;k<12;k++){
    const u=tau*k/12,v=tau*(k+1)/12;
    const a=at(sections[j-1],u),b=at(sections[j-1],v),c=at(sections[j],v),d=at(sections[j],u);
    const pigment=(j===2&&(k<3||k>10)||j===4&&(k<1||k>8))?(index?cream:red):skin;
    const tone=pigment.clone().multiplyScalar(.82+.16*Math.cos(u)+.07*Math.sin(4*j+k));
    paper.face(a,b,c,tone,false);paper.face(a,c,d,tone,false);
  }
  for(const side of [-1,1]){
    paper.face(pt(.074,.006,.053*side),pt(.011,.01,.122*side),pt(-.045,.004,.096*side),skin);
    paper.face(pt(.083,.006,.052*side),pt(.012,.012,.124*side),pt(.061,.008,.095*side),index?burnt:red);
    paper.bead(pt(.146,.011,.04*side),[.009,.006,.008],ink,6);
  }
  paper.face(pt(-.085,.012,0),pt(.04,.022,0),pt(-.036,.022,.015),index?cream:gold);
  return paper.finish();
}

function boat(paper){
  const wood=color('#ae693a'),dark=color('#5d3928'),cut=color('#d9ae79');
  for(let i=0;i<paper.colors.length;i+=3){
    const x=paper.vertices[i],y=paper.vertices[i+1],z=paper.vertices[i+2];
    const density=.68+.11*Math.cos(40*z+2*x)+.04*Math.sin(93*x+.6*z);
    const stain=y<.16?density*.62:y>.34?.94:density;
    paper.colors[i]*=stain;paper.colors[i+1]*=stain;paper.colors[i+2]*=stain;
  }
  for(const side of [-1,1]){
    for(const x of [-.38,.28]){
      paper.block([x+.072,.275,0],[.014,.009,.522],cut);
      paper.block([x-.073,.273,0],[.011,.007,.524],wood);
      paper.bead([x,.278,side*.204],[.012,.006,.012],dark,6);
    }
    for(const x of [-.51,-.24,.04,.42]){
      paper.block([x,.225,side*.279],[.028,.172,.025],dark);
    }
  }
  // Small pegs and a binding at the gunwales. The hull and oars keep their existing poses.
  for(let i=0;i<6;i++){
   const x=-.483+.167*i;
   for(const side of [-1,1])paper.block([x,.306,.283*side],[.04,.012,.025],color('#704127'));
  }
  // Indigo cloth folded over the stern thwart, with a selvedge and two small pleats.
  paper.block([-.38,.29,.045],[.204,.031,.286],color('#2d4258'));
  for(let j=0;j<6;j++){
    const z=-.096+j*.046;
    const a=[-.49,.309,z],b=[-.27,.309,z],c=[-.27,.309,z+.046],d=[-.49,.309,z+.046];
    const crease=[-.378,.325,z+.018];
    const dye=color(j===1||j===4?'#eddab3':'#6787a4');
    paper.face(a,b,crease,dye);paper.face(b,c,crease,dye);
    paper.face(c,d,crease,dye.clone().multiplyScalar(.78));paper.face(d,a,crease,dye);
  }
  for(let i=0;i<6;i++)paper.block([-.489,.28,-.095+i*.046],[.012,.057,.045],color(i===1||i===4?'#b9ac91':'#374c60'));
}

// Three nested, die-cut silhouettes. The bevel is real geometry; a restrained
// gradient keeps the shaded paper visible against the changing sky behind it.
function cloudPaper(){
  const paper=new Paper();
  const profiles=[
   [[-1.4,.15],[-1.35,-.15],[-1.18,-.37],[-.97,-.47],[-.84,-.69],[-.57,-.86],[-.34,-.85],[-.12,-1.01],[.14,-1.02],[.43,-.86],[.72,-.84],[.96,-.62],[1.07,-.45],[1.33,-.27],[1.41,.06],[1.26,.32],[.97,.39],[.57,.29],[.06,.27],[-.52,.32],[-1.01,.4],[-1.27,.35]],
   [[-1.3,.24],[-1.17,-.17],[-.88,-.32],[-.66,-.31],[-.4,-.6],[-.13,-.68],[.13,-.63],[.35,-.44],[.56,-.48],[.85,-.37],[1.05,-.14],[1.27,-.07],[1.29,.2],[1.14,.35],[.7,.25],[-.1,.20],[-.85,.37]],
   [[-.96,.29],[-.85,.06],[-.55,-.10],[-.34,-.06],[-.19,-.26],[.14,-.32],[.42,-.18],[.58,-.03],[.77,-.02],[1.05,.15],[1.09,.34],[.62,.33],[.04,.18],[-.38,.24],[-.8,.38]]
  ];
  const paints=[['#97a6ba','#455775'],['#8697b4','#435575'],['#7284a5','#36476b']];
  for(const [layer,profile] of profiles.entries()){
    const path=new THREE.CatmullRomCurve3(profile.map(([x,z])=>new THREE.Vector3(x,.05+layer*.056,z)),true,'catmullrom',.40);
    const rim=path.getPoints(66).slice(0,-1);
    const face=THREE.ShapeUtils.triangulateShape(rim.map(v=>new THREE.Vector2(v.x,v.z)),[]);
    const top=color(paints[layer][0]),foot=color(paints[layer][1]);
    for(const [a,b,c] of face){
      const y=(rim[a].z+rim[b].z+rim[c].z)/3;
      paper.face(rim[a].toArray(),rim[b].toArray(),rim[c].toArray(),top.clone().lerp(foot,THREE.MathUtils.clamp(.60+y*.65,0,1)));
    }
    for(let j=0;j<rim.length;j++){
      const a=rim[j],b=rim[(j+1)%rim.length],dir=b.clone().sub(a).normalize();
      const shift=new THREE.Vector3(dir.z*.016,-.014,-dir.x*.016);
      const outer=a.clone().add(shift),next=b.clone().add(shift);
      const rimPaint=dir.x>0?color('#b6b8bd'):color('#52617b');
      paper.quad(a.toArray(),b.toArray(),next.toArray(),outer.toArray(),rimPaint);
      paper.quad(outer.toArray(),next.toArray(),[next.x,next.y-.036,next.z],[outer.x,outer.y-.036,outer.z],color('#303f5d'));
    }
  }
  return paper.finish();
}

export function enrichPond(entities,parts){
  const lilyPaper=new THREE.MeshStandardMaterial({name:'Folded lotus and pad',roughness:.96,vertexColors:true});
  function firstMesh(root,accept){
    let found=null;
    root?.traverse(o=>{if(!found&&o.isMesh&&o.visible&&accept(o))found=o;});
    return found;
  }
  const cloud=firstMesh(entities.get('weather.cp02_paper_cloud'),o=>o.material.name.includes('Cloud'));
  if(cloud){
    cloud.geometry=cloudPaper();
    cloud.material=new THREE.MeshBasicMaterial({name:'Cut-paper rain cloud',vertexColors:true});
  }
  for(let i=0;i<8;i++){
    const root=entities.get('plant.water_lily_'+i);
    if(!root)continue;
    const mesh=firstMesh(root,()=>true);if(!mesh)continue;
    root.traverse(o=>{if(o!==mesh&&o.isMesh)o.visible=false;});
    mesh.geometry=lily(i);mesh.material=lilyPaper;
    mesh.userData.foldedLotus=true;
    mesh.castShadow=false;
  }
  for(let i=0;i<2;i++){
    const fish='fish.pond_fish_'+i;
    const pivot=parts.get(fish+'/tail');
    const body=firstMesh(entities.get(fish),o=>!pivot?.getObjectById(o.id));
    const fin=firstMesh(pivot,()=>true);
    if(body&&fin){
      body.geometry=koi(i);fin.geometry=koi(i,true);
    }
    const id='animal.duck_'+i;
    for(const head of [false,true]){
      const root=head?parts.get(id+'/head'):entities.get(id);
      const mesh=firstMesh(root,o=>head||!parts.get(id+'/head')?.getObjectById(o.id));
      if(!mesh)continue;
      const paper=new Paper(mesh.geometry);duck(paper,head,i);mesh.geometry=paper.finish();
    }
  }
  const hull=firstMesh(entities.get('boat.pond_boat'),o=>o.material.name==='HD wood'&&Math.abs(o.geometry.boundingBox?.max.x-.955)<.02);
  if(hull){const paper=new Paper(hull.geometry);boat(paper);hull.geometry=paper.finish();}
}
