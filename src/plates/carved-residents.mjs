import * as T from 'three';
import {Paper} from './paper-mesh.mjs';

// All surfaces remain attached to their original rigid part. The sculpture and
// paint are computed once while loading the HD cast. Nothing is added to the frame loop.
const tau=Math.PI*2,{sin,cos,abs,max,min}=Math;
const ink=new T.Color('#231b24'),oat=new T.Color('#ffe8bc'),bronze=new T.Color('#b27436');
const dye=h=>new T.Color(h);
function hash(name){let v=21;for(let j=0;j<name.length;j++)v=(31*v+name.charCodeAt(j))>>>0;return v;}
const tint=(base,f)=>base.clone().multiplyScalar(f);
function rings(m,n,rows,point){
 const start=m.vertices.length/3;
 for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
  const [x,y,z,c]=point(j,tau*i/n,i);
  m.vertices.push(x,y,z);m.normals.push(0,0,0);m.colors.push(c.r,c.g,c.b);
  if(j){const a=start+(j-1)*n+i,b=start+(j-1)*n+(i+1)%n;
   m.indices.push(a,b,a+n,a+n,b,b+n);}
 }
}
function lathe(m,rows,n=16){
 rings(m,n,rows.length,(j,t,i)=>{
  const [r,h,c,d=r,off=0,x=0]=rows[j];
  return [x+r*sin(t),h,off+d*cos(t),typeof c==='function'?c(t,i):c];
 });
}
function finished(m){
 const g=m.finish();g.computeVertexNormals();
 return g;
}
function bead(m,x,y,z,w,h,d,c,n=10,v=5){
 m.solid(new T.SphereGeometry(1,n,v).scale(w,h,d).translate(x,y,z),c);
}
function arc(m,fn,steps,c){
 const start=m.vertices.length/3;
 for(let j=0;j<=steps;j++){
  for(let side of [-1,1]){
   const p=fn(j/steps,side);
   m.vertices.push(...p);m.normals.push(0,0,0);m.colors.push(c.r,c.g,c.b);
  }
  if(j){const k=start+(j-1)*2;m.indices.push(k,k+2,k+1,k+1,k+2,k+3);}
 }
}
const ruby=dye('#b04336');
const faceTone=[0xe6ac7f,0xe0a374,0xdba077,0xf0b98a,0xeab086].map(dye);
const shades=[0x42302c,0x392b2e,0x59362c,0x302936,0x483432,0x673d2b].map(dye);
const seated=new Set(['elder','cyclist','listener','musician','waiting_passenger','waiting_passenger_2','quiet_reader']);
const lower=id=>seated.has(id)?-.03:0;
const isChild=name=>name.includes('child')&&!name.includes('parent');
const pigment=name=>faceTone[hash(name)%faceTone.length];
function form(name){
 const child=isChild(name),y=lower(name);
 const rx=child?.145:.142,ry=child?.161:.166,rz=child?.143:.140;
 const cy=y+.110,cz=.009;
 const depth=(x,h)=>cz+rz*Math.sqrt(max(0,1-(x/rx)**2-((h-cy)/ry)**2));
 return {child,y,rx,ry,rz,cy,cz,depth};
}
function eyes(name){
 const m=new Paper(),{child,y,depth}=form(name);
 const wide=(child?.054:.053)+(hash(name)%3-1)*.002;
 const h=y+(child?.133:.136);
 for(const side of [-1,1]){
  const x=side*wide,z=depth(x,h);
  // A painted dark centre and a pinhead of satin. Keep the catchlight inside the eye.
  const r=child?.0168:.0148;
  bead(m,x,h,z-.001,r,r*1.16,.0094,ink,9,5);
  bead(m,x-.0037,h+.0064,z+.006,.0035,.0037,.0027,oat,6,3);
 }
 return m.finish();
}
function face(name,kind,accent){
 const m=new Paper(),{child,rx,ry,rz,cy,cz,y,depth}=form(name);
 const head=pigment(name),blush=dye(child?'#e27561':'#ce785d');
 const seed=hash(name),part=(seed%5-2)*.13;
 const hair=name==='elder'?dye('#ac9984'):shades[seed%shades.length].clone().lerp(dye('#925337'),.09);
 const bob=kind==='bob'||kind==='bun',hairOnly=bob||kind==='short';
 // An oiled wood face with curved temples, rounded cheeks and a shaded neck.
 rings(m,22,15,(j,t)=>{
   const a=Math.PI*(j/14-.5)*.998,dx=rx*sin(t)*cos(a),h=cy+ry*sin(a),dz=rz*cos(t)*cos(a);
   const cheek=Math.exp(-(((abs(dx)-.082)/.038)**2+((h-y-.103)/.024)**2))*max(0,cos(t));
   const c=head.clone().lerp(blush,cheek*.82).multiplyScalar(.92+.07*cos(t)+.026*sin(t*3+a*4)-.225*max(0,-sin(a))**2);
   if(h>cy+.04)c.multiplyScalar(1-.18*min(1,(h-cy-.04)/.04));
   return [dx,h,cz+dz,c];
 });
 const tip=y+.107;
 bead(m,0,tip,depth(0,tip)-.004,.0188,.0167,.0208,head.clone().lerp(blush,.27),10,5);
 for(const side of [-1,1]){
  bead(m,side*.137,cy-.002,.002,.020,.027,.021,head.clone().lerp(blush,.29),8,4);
  // Small eyelid and cheek strokes follow the turning, without a floating decal.
  arc(m,(f,k)=>{const x=.053*side+(f-.5)*.036,h=y+.1625+.004*sin(Math.PI*f)+k*.0022;return [x,h,depth(x,h)+.003]},5,tint(hair,.71));
  for(const off of [-1,1]){
   const x=side*(.082+off*.007),h=y+.100+off*.004;
   bead(m,x,h,depth(x,h)-.0007,.003,.003,.003,tint(blush,.66),5,3);
  }
 }
 const smile=child?.010:(.004+.0015*(seed%4));
 arc(m,(f,k)=>{const x=(f-.5)*(child?.049:.043),h=y+.071+smile*(2*f-1)**2+k*.0029;return[x,h,depth(x,h)+.0026]},7,dye('#843c35'));
 // The fringe is the lower rim of a continuous swept shell. The angular
 // offsets break up the crown highlight and keep the carved direction over the back.
 const count=hairOnly?38:24;
 rings(m,count,8,(j,t,i)=>{
   const w=j/7,th=t+.29*w+(seed%2?.04:-.04)*sin(t*2);
   const front=max(0,cos(th-part)),fringe=cos(th*6+seed%8)*.004+sin(th*3-1)*.003;
   let edge=.085+front*.102-(bob?.049:.011)*(1-front)+fringe;
   if(j===0)edge+=.006;
   const a=Math.asin(Math.max(-.95,Math.min(.85,(edge-.121)/.179)));
   const phi=a+(1.565-a)*Math.max(0,(j-1)/6);
   const ruffle=sin(th*10+seed+2.1*w);
   const r=(.158+(j===0?-.017:0)+.003*ruffle+(bob?.013:0)*(1-front)*(1-w))*cos(phi);
   const tone=.79+.154*sin(2*th+1)+.218*ruffle+.119*cos(th*4+.6)+w*.23;
   return [sin(th)*r,y+.121+.179*sin(phi),.001+cos(th)*r,tint(hair,tone)];
 });
 if(hairOnly){
   for(let k=0;k<6;k++){
    const a=(k-2.5)*.344+part*.34;
    const w=(k===0||k===5)?.206:.224, drop=.019+(seed%3)*.003+.016*sin(k*8+seed);
    const start=m.vertices.length/3;
    for(let j=0;j<=5;j++){
     const t=j/5,mid=a+.20*(1-t),h=.243-(.042+.023*abs(a)+drop)*t;
     const rr=.159*Math.sqrt(max(0,1-((h-.121)/.18)**2));
     for(const s of [-1,0,1]){
      const theta=mid+w*s*(1-.91*t*t);
      const r=rr+(1-abs(s))*.01-.0025;
      const c=tint(hair,.97+.13*cos(k*3)+.15*s);
      m.vertices.push(sin(theta)*r,h+y+.005*abs(s),.004+cos(theta)*r);
      m.normals.push(0,0,0);m.colors.push(c.r,c.g,c.b);
     }
     if(j)for(let a=0;a<2;a++){const n=start+(j-1)*3+a;m.indices.push(n,n+3,n+1,n+1,n+3,n+4);}
    }
   }
 }
 if(kind==='bun')bead(m,-.01,y+.24,-.122,.077,.073,.071,tint(hair,.94),12,7);
 if(['elder','listener','vendor_flower','strolling_parent'].includes(name)){
  const c=dye(name==='elder'?0xa7764c:0xd8533c);
  for(let i=0;i<5;i++)bead(m,.122+.017*cos(i*tau/5),y+.189+.017*sin(i*tau/5),.071,.014,.014,.008,i%2?c:c.clone().lerp(oat,.12),6,3);
  bead(m,.122,y+.189,.082,.008,.008,.006,oat,6,3);
 }
 return finished(m);
}
function sourceColor(g,axis=0){
 const a=g.attributes.color;
 return a?new T.Color().fromBufferAttribute(a,axis):dye('#624339');
}
function hat(name,kind,accent,g){
 const m=new Paper(),y=lower(name),seed=hash(name);
 const top=sourceColor(g),edge=tint(top,.54),tape=dye(accent).lerp(oat,.13);
 const woven=(t,i)=>tint(top,.87+.075*cos(2*t)+.082*cos(t*7+.35*y)+.041*sin(i+seed));
 if(kind==='cap'){
  // A short curved peak leaves the whole upper half of the face in view.
  const levels=[[.149,.196,edge],[.171,.205,edge],[.17,.216,top],[.17,.224,edge],[.171,.233,top],[.17,.246,top],[.184,.269,woven],[.178,.285,woven],[.142,.302,woven],[.081,.314,woven],[.006,.317,top]];
  for(const r of levels)r[1]+=y;
  lathe(m,levels,24);
  const start=m.vertices.length/3;
  for(let j=0;j<=16;j++){
   let a=j*Math.PI/16,x=-.149*cos(a),rise=.009*sin(a),z=.09+.118*sin(a);
   for(const k of [0,1,2]){
    const c=k===2?edge:k===1?tint(top,1.23):top;
    m.vertices.push(x,y+.222-rise-(k===2?.011:0),k===0?.062:z);m.normals.push(0,0,0);m.colors.push(c.r,c.g,c.b);
   }
   if(j)for(let i=0;i<2;i++){let n=start+3*(j-1)+i;m.indices.push(n,n+1,n+3,n+1,n+4,n+3);}
  }
  bead(m,0,y+.318,0,.021,.011,.021,tint(top,.65),8,4);
  for(let i=0;i<16;i++){
   let t=(i-7.5)*.16;
   const x=.1705*sin(t),z=.1705*cos(t);
   m.block([x,y+.240,z],[.014,.004,.003],tape,t);
  }
  if(['station_attendant','postman','courier','customer_two'].includes(name)){
   bead(m,0,y+.252,.176,.021,.022,.01,bronze,9,4);
   m.block([0,y+.253,.185],[.025,.004,.004],oat);
  }
 }else if(kind==='straw'){
   const straw=dye(0xc88c46),dark=dye(0x895526),light=dye(0xedc483);
   const levels=[[.14,.215,dark],[.24,.206,dark],[.268,.213,straw],[.267,.220,light]];
   for(let i=0;i<5;i++)levels.push([.261-.02*i,.222+.004*i,straw],[.251-.02*i,.225+.004*i,i%2?light:dark]);
   levels.push([.164,.237,dark],[.163,.262,dye(name==='gardener'?0x658570:0x854332)],[.164,.267,tape],[.151,.292,straw],[.13,.304,light],[.081,.312,straw],[.002,.314,straw]);
   lathe(m,levels,22);
 }else if(kind==='knit'){
   const c=name==='water_companion'?dye(0x555782):name==='child_listener'?dye(0x276379):dye(0xb54834);
   const warm=tint(c,.68);
   lathe(m,[[.147,.193,warm],[.168,.214,warm],[.17,.224,tape],[.17,.232,c],[.17,.251,c],[.169,.258,tape],[.157,.273,warm],[.144,.315,c],[.096,.36,c],[.046,.376,warm],[.006,.385,c]],20);
   for(let i=0;i<18;i++){
    const a=i*tau/18;
    m.block([.170*sin(a),.242,.170*cos(a)],[.012,.01,.003],oat,a);
   }
   bead(m,0,.394,-.018,.049,.044,.049,tape,9,5);
 }else {
   const hat=({quiet_reader:0xbb6643,water_visitor:0x993b52,customer_one:0xb27255,market_browser:0x635881,waiting_passenger_2:0x718c73,assistant_gardener:0x53817b})[name];
   const c=hat?dye(hat):top;
   const band=tint(c,.55);
   rings(m,20,9,(j,t,i)=>{
    let [r,h,shift]=[[.149,.194,0],[.157,.209,0],[.156,.218,0],[.177,.219,.008],[.193,.238,.014],[.189,.268,.017],[.143,.302,.026],[.087,.323,.033],[.001,.333,.035]][j];
    let tone=j===2?tape:j<3?band:tint(c,.93+.123*cos(7*t+j*.21));
    return [shift+r*sin(t),y+h-.099*r*sin(t),r*cos(t),tone];
   });
   bead(m,.034,y+.334,0,.017,.017,.017,band,9,4);
   for(let i=0;i<5;i++)bead(m,.108+.021*cos(i*tau/5),y+.256+.020*sin(i*tau/5),.155,.016,.016,.009,i%2?ruby:tape,6,3);
   bead(m,.108,y+.256,.168,.012,.012,.006,bronze,6,3);
 }
 return finished(m);
}
function leg(part,g){
 const m=new Paper(),c=sourceColor(g),a=tint(c,.73),b=tint(c,1.055);
 if(part.startsWith('anim_knee'))lathe(m,[[.058,-.18,a],[.067,-.172,a],[.071,-.15,b],[.067,-.144,a],[.066,-.123,c],[.068,-.035,c],[.066,.009,c],[.051,.028,a],[.002,.036,a]],12);
 else lathe(m,[[.003,-.227,a],[.052,-.215,a],[.067,-.189,c],[.073,-.129,b],[.072,-.025,b],[.059,.01,c]],12);
 return finished(m);
}
function shoes(g){
 const m=new Paper(),c=sourceColor(g).lerp(dye(0x56332a),.35),a=tint(c,.54),b=tint(c,1.16);
 lathe(m,[[.002,-.09,a,.003,.058],[.06,-.089,a,.12,.059],[.071,-.083,a,.125,.063],[.071,-.069,dye(0xa87044),.125,.063],[.068,-.062,a,.124,.063],[.069,-.048,c,.124,.064],[.06,-.033,b,.113,.062],[.052,-.027,b,.09,.040],[.054,.008,c,.064,.007],[.03,.012,a,.04,.005]],14);
 m.block([0,-.021,.099],[.098,.009,.021],tint(c,.74));
 return finished(m);
}
export function sculptResident(name,part,g,material,style){
 if(!style)return null;
 if(part==='anim_head'){
  if(material.name==='HD paper'&&g.attributes.position.count===332)return eyes(name);
  if(material.name==='HD figure paint')return face(name,style[0],style[2]);
  if(material.name==='HD figure felt')return hat(name,style[0],style[2],g);
 }
 if(material.name!=='HD figure paint')return null;
 if(/^(anim_ankle|event_ankle|tap_foot)_/.test(part)&&g.attributes.position.count===144){
  const shoe=shoes(g);
  if(part.startsWith('event_'))shoe.scale(.9285,1,1).translate(0,.01,0);
  if(part.startsWith('tap_'))shoe.scale(.9285,1,1).translate(0,.089,.06);
  return shoe;
 }
 if(part.startsWith('event_knee')&&g.attributes.position.count===334){
   const m=new Paper(),c=sourceColor(g),edge=tint(c,.75);
   lathe(m,[[.015,-.321,edge],[.057,-.316,c],[.058,-.298,edge],[.054,-.293,c],[.056,-.124,c],[.059,-.06,c],[.056,.004,c],[.032,.016,edge],[.001,.022,c]],12);
   return finished(m);
 }
 if(/^anim_(knee|leg)_/.test(part)&&g.attributes.position.count===144)return leg(part,g);
 return null;
}
