import {upstairs} from './dining-figures.mjs';
import {tailor} from './figure-tailoring.mjs';
import * as T from 'three';
import {Paper} from './paper-mesh.mjs';
import {tau,ink,oat,bronze,dye,hash,tint,rings,lathe,finished,bead,arc,clothGrid,blossom,lower,pigment,form,sourceColor,thread,milk} from './figure-workshop.mjs';
const {sin,cos,abs,max,min}=Math;

const ruby=dye('#b04336');
const shades=[0x42302c,0x392b2e,0x59362c,0x302936,0x483432,0x673d2b].map(dye);
function eyes(name){
 const m=new Paper(),{child,y,depth}=form(name);
 const wide=(child?.054:.053)+(hash(name)%3-1)*.002;
 const h=y+(child?.133:.136);
 for(const side of [-1,1]){
  const x=side*wide,z=depth(x,h);
  // A painted dark centre and a pinhead of satin. Keep the catchlight inside the eye.
  const r=child?.0176:.0156;
  bead(m,x,h,z-.001,r,r*1.16,.0094,ink,9,5);
  bead(m,x-.0037,h+.0064,z+.006,.0035,.0037,.0027,oat,6,3);
 }
 return m.finish();
}
function face(name,kind){
 const m=new Paper(),{child,rx,ry,rz,cy,cz,y,depth}=form(name);
 const head=pigment(name),blush=dye(child?'#e96f57':'#d26959');
 const seed=hash(name),part=(seed%5-2)*.13;
 const hair=name==='elder'?dye('#ac9984'):shades[seed%shades.length].clone().lerp(dye('#925337'),.09);
 const bob=kind==='bob'||kind==='bun',hairOnly=bob||kind==='short';
 // An oiled wood face with curved temples, rounded cheeks and a shaded neck.
 rings(m,22,15,(j,t)=>{
   const a=Math.PI*(j/14-.5)*.998,dx=rx*sin(t)*cos(a),h=cy+ry*sin(a),dz=rz*cos(t)*cos(a);
   const cheek=Math.exp(-(((abs(dx)-.082)/.042)**2+((h-y-.102)/.032)**2))*max(0,cos(t));
   const c=head.clone().lerp(blush,cheek*.92).multiplyScalar(.92+.07*cos(t)+.026*sin(t*3+a*4)-.225*max(0,-sin(a))**2);
   if(h>cy+.04)c.multiplyScalar(1-.18*min(1,(h-cy-.04)/.04));
   // Keep soft cheeks in the lowest third and avoid a perfectly spherical jaw.
   const jaw=1-(child?.036:.064)*max(0,-sin(a))**2;
   return [dx*jaw,h,cz+dz*jaw,c];
 });
 const tip=y+.107;
 bead(m,0,tip,depth(0,tip)-.004,.0188,.0167,.0208,head.clone().lerp(blush,.36),10,5);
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
 const count=hairOnly?40:32;
 rings(m,count,8,(j,t,i)=>{
   const w=j/7,th=t+.29*w+(seed%2?.04:-.04)*sin(t*2);
   const front=max(0,cos(th-part)),fringe=cos(th*6+seed%8)*.008+sin(th*3-1)*.005;
   let edge=.085+front*.102-(bob?.049:.011)*(1-front)+fringe;
   if(j===0)edge+=.006;
   const a=Math.asin(Math.max(-.95,Math.min(.85,(edge-.121)/.179)));
   const phi=a+(1.565-a)*Math.max(0,(j-1)/6);
   const ruffle=sin(th*10+seed+2.1*w);
   const r=(.158+(j===0?-.017:0)+.003*ruffle+(bob?.013:0)*(1-front)*(1-w))*cos(phi);
   const tone=.79+.154*sin(2*th+1)+.218*ruffle+.119*cos(th*4+.6)+w*.23;
   return [sin(th)*r,y+.121+.179*sin(phi),.001+cos(th)*r,tint(hair,tone)];
 });
 carvedLocks(m,name,kind,hair,y,seed);
 if(kind==='bun')bead(m,-.01,y+.24,-.122,.077,.073,.071,tint(hair,.94),12,7);
 if(['elder','listener','vendor_flower','strolling_parent'].includes(name)){
  const c=dye(name==='elder'?0xc48e4b:0xd8533c);
  for(let i=0;i<5;i++)bead(m,.132+.016*cos(i*tau/5),y+.198+.016*sin(i*tau/5),.086,.014,.014,.012,i%2?c:c.clone().lerp(oat,.12),6,3);
  bead(m,.122,y+.189,.082,.008,.008,.006,oat,6,3);
 }
 return finished(m);
}
function hat(name,kind,accent,g){
 const m=new Paper(),y=lower(name),seed=hash(name);
 const top=sourceColor(g),edge=tint(top,.54),tape=dye(accent).lerp(oat,.13);
 const woven=(t,i)=>tint(top,.87+.075*cos(2*t)+.082*cos(t*7+.35*y)+.041*sin(i+seed));
 if(kind==='cap'){
  capFinish(m,name,top,y);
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
  wovenHat(m,kind,y,accent,name);
   const straw=dye(0xc88c46),dark=dye(0x895526),light=dye(0xedc483);
   const levels=[[.14,.215,dark],[.24,.206,dark],[.268,.213,straw],[.267,.220,light]];
   for(let i=0;i<5;i++)levels.push([.261-.02*i,.222+.004*i,straw],[.251-.02*i,.225+.004*i,i%2?light:dark]);
   levels.push([.164,.237,dark],[.163,.262,dye(name==='gardener'?0x658570:0x854332)],[.164,.267,tape],[.151,.292,straw],[.13,.304,light],[.081,.312,straw],[.002,.314,straw]);
   lathe(m,levels,22);
 }else if(kind==='knit'){
  wovenHat(m,kind,y,accent,name);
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
   blossom(m,-.070,y+.292,.139,.041,name==='assistant_gardener'?milk:ruby,thread);
   bead(m,-.041,y+.299,.135,.028,.012,.016,dye('#6a8964'),7,4);
 }
 return finished(m);
}
function tiltHead(g,name){
 const y=.11+lower(name);
 return g.translate(0,-y,0).rotateX(-.098).translate(0,y,0);
}

// The camera looks down on hair and headwear. Give the wood a parting,
// uneven temple locks and a swept nape, even under a hat.
function carvedLocks(m,name,kind,hair,y,seed){
 const bob=kind==='bob'||kind==='bun',free=bob||kind==='short';
 const swish=seed%2?1:-1;
 const fringe=free?7:5;
 for(let k=0;k<fringe;k++){
  const a=(k-(fringe-1)/2)*(free?.324:.461);
  const w=(free?.26:.296)*(1-.22*abs(a));
  const end=.180-.024*abs(a)+.008*sin(k*8+seed);
  const top=free?.256:.209;
  clothGrid(m,3,6,(u,v)=>{
   const t=1-v,s=2*u-1;
   const theta=a+swish*(.21*v-.08*t*t)+w*s*(1-.945*t*t);
   const h=end+(top-end)*v+.006*cos(theta*4+seed)*v;
   const shell=.159*Math.sqrt(max(.05,1-((h-.121)/.179)**2));
   const r=shell+.003+.007*(1-s*s)*Math.sin(v*Math.PI*.73+.24)-.005*v**8-.008*t**5;
   const val=.93+.20*cos(3*k+seed)+.22*s+.15*sin(v*3.7)-.18*t;
   return [r*sin(theta),y+h,.004+r*cos(theta),tint(hair,val)];
  });
 }
 for(const side of [-1,1]){
  // A rolled curl behind the ear leaves the painted cheeks open.
  const stop=bob?.041:.074+(seed%4)*.006;
  clothGrid(m,4,6,(u,v)=>{
   const h=stop+(.205-stop)*v;
   const t=side*(1.152+side*(u-.5)*(.068+.608*v)+.11*sin(v*4+side));
   const r=(.152+.018*sin(Math.PI*u)-.011*v*v+.008*(bob?1:0))*Math.sqrt(1-((h-.121)/.208)**2);
   return [r*sin(t),y+h,r*cos(t),tint(hair,.78+.46*u+.21*v)];
  });
 }
 if(free){
  for(let k=0;k<9;k++){
   const a=(k-4)*.641;
   clothGrid(m,2,4,(u,v)=>{
    const t=a+.42*v*swish+(u-.5)*(.22*(1-v)+.043);
    const b=.52+v*.966,brim=.161+.003*cos(a*10+seed+v*2)-.002*abs(u-.5);
    return [sin(t)*brim*cos(b),y+.121+.181*sin(b),.001+cos(t)*brim*cos(b),tint(hair,.88+.31*sin(a*5)+.65*u)];
   });
  }
 }
 if(['quiet_reader','elder'].includes(name)){
  const gold=dye(name==='elder'?'#936742':'#6d5132');
  for(const side of [-1,1]){
   m.solid(new T.TorusGeometry(.041,.0042,4,16).rotateY(.27*side).translate(.055*side,y+.132,.159),gold);
   m.block([.111*side,y+.139,.097],[.006,.007,.123],gold,side*-.265);
  }
  m.block([0,y+.135,.172],[.034,.006,.007],gold);
 }
 if(['assistant_gardener','water_visitor','customer_one','market_browser'].includes(name)){
  const cord=dye(name==='water_visitor'?'#d29443':'#8a4b39');
  bead(m,-.032,y+.074,-.146,.074,.076,.059,tint(hair,.91),11,6);
  bead(m,-.039,y+.105,-.15,.073,.013,.058,cord,9,3);
 }else if(name==='garden_child'||name==='child_listener'){
  for(let side of [-1,1]){
   bead(m,.135*side,y+.082,-.1,.058,.061,.057,hair,9,5);
   bead(m,.144*side,y+.103,-.118,.059,.015,.05,side<0?ruby:oat,8,4);
  }
 }
}
function capFinish(m,name,top,y){
 // Six seams meet just under the cap button. Each follows the crown.
 const rows=[[.184,.27],[.178,.285],[.142,.302],[.081,.314],[.014,.317]];
 for(let k=0;k<6;k++){
  const angle=k*tau/6+.52;
  clothGrid(m,1,4,(u,v,i,j)=>{
   const [r,h]=rows[j],a=angle+(u-.5)*.0045/r;
   return [(r+.0016)*sin(a),y+h+.001,(r+.0016)*cos(a),tint(top,.62)];
  });
 }
 const line=top.clone().lerp(oat,.29);
 for(let k=0;k<13;k++){
  const x=(k-6)/6*.13,r=Math.sqrt(1-(x/.15)**2);
  m.block([x,y+.224+.009*r,.087+.112*r],[.010,.0025,.0035],line,.69*x/.135);
 }
 if(['musician','child_listener','kite_child'].includes(name)){
  const c=dye('#b95842');
  bead(m,-.12,y+.272,.142,.018,.015,.016,c,8,4);
  bead(m,-.127,y+.276,.153,.009,.009,.008,oat,6,3);
 }
}
function wovenHat(m,kind,y,accent,name){
 if(kind==='straw'){
  for(let i=0;i<21;i++){
   const a=i*tau/21;
   clothGrid(m,1,5,(u,v)=>{
    const r=.26-.092*v,theta=a+u*.018;
    return [r*sin(theta),y+.224+.023*v,r*cos(theta),dye(i%2?'#cb9353':'#af7939')];
   });
  }
  const c=dye(name==='gardener'?'#547574':accent);
  for(let side of [-1,1])bead(m,side*.038,y+.259,-.166,.056,.021,.031,c,8,4);
  bead(m,0,y+.259,-.178,.024,.024,.023,tint(c,.64),8,4);
 }else if(kind==='knit'){
  const wool=dye(name==='water_companion'?0x555782:name==='child_listener'?0x276379:0xb54834);
  const thread=wool.clone().lerp(dye(accent),.235);
  for(let j=0;j<14;j++){
   const a=j*tau/14;
   clothGrid(m,2,4,(u,v,i,k)=>{
    const [r,h]=[[.160,.274],[.15,.306],[.13,.329],[.097,.359],[.049,.378]][k],t=a+(u-.5)*.096+.19*v;
    return [(r+.004)*sin(t),y+h,(r+.004)*cos(t),tint(thread,.67+.38*u)];
   });
  }
  for(let i=0;i<8;i++)bead(m,.026*cos(i*Math.PI/4),y+.389+.004*sin(i),.026*sin(i*Math.PI/4),.022,.024,.022,i%2?oat:thread,7,4);
 }
}

export function sculptResident(name,part,g,material,style){
 if(name==='upper_diner_0'||name==='upper_diner_1')return upstairs(name,part,face);
 if(!style)return null;
 if(part!=='anim_head')return tailor(name,part,g,material,style);
 if(material.name==='HD paper'&&g.attributes.position.count===332)return tiltHead(eyes(name),name);
 if(material.name==='HD figure paint')return tiltHead(face(name,style[0]),name);
 if(material.name==='HD figure felt')return tiltHead(hat(name,style[0],style[2],g),name);
 return null;
}
