import * as THREE from 'three';

export class Paper {
  constructor(original) {
    this.vertices=[];this.normals=[];this.colors=[];this.indices=[];
    if(!original)return;
    const {position,normal,color:paint}=original.attributes;
    for(let i=0;i<position.count;i++){
      this.vertices.push(position.getX(i),position.getY(i),position.getZ(i));
      this.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      this.colors.push(paint.getX(i),paint.getY(i),paint.getZ(i));
    }
    if(original.index)this.indices.push(...original.index.array);
    else for(let j=0;j<position.count;j++)this.indices.push(j);
  }
  face(a,b,c,paint,both=true) {
    const n=new THREE.Triangle(...[a,b,c].map(v=>new THREE.Vector3(...v))).getNormal(new THREE.Vector3());
    if(both && n.y<0)n.negate();
    const offset=this.vertices.length/3;
    this.vertices.push(...a,...b,...c);
    for(let i=0;i<3;i++){
      this.normals.push(n.x,n.y,n.z);
      this.colors.push(paint.r,paint.g,paint.b);
    }
    this.indices.push(offset,offset+1,offset+2);
    if(both)this.indices.push(offset,offset+2,offset+1);
  }
  quad(a,b,c,d,paint) {
    this.face(a,b,c,paint);this.face(a,c,d,paint);
  }
  solid(g,paint) {
    const {position,normal}=g.attributes;
    const start=this.vertices.length/3;
    for(let i=0;i<position.count;i++){
      this.vertices.push(position.getX(i),position.getY(i),position.getZ(i));
      this.normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      this.colors.push(paint.r,paint.g,paint.b);
    }
    if(g.index)for(const id of g.index.array)this.indices.push(start+id);
    else for(let i=0;i<position.count;i++)this.indices.push(start+i);
    g.dispose();
  }
  bead(pos,radii,paint,segments=8) {
    this.solid(new THREE.SphereGeometry(1,segments,5).scale(...radii).translate(...pos),paint);
  }
  block(pos,size,paint,angle=0) {
    this.solid(new THREE.BoxGeometry(...size).rotateY(angle).translate(...pos),paint);
  }
  finish() {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.vertices,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(this.normals,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colors,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(this.vertices.length/3*2),2));
    g.setIndex(this.indices);g.computeBoundingBox();g.computeBoundingSphere();
    return g;
  }
}
