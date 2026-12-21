import {joint,tau,ease,clamp} from './paper-props.mjs';
const ink='#172b49',timber='#854a2d',brass='#b68146',wine='#812134',red='#bd3329',orange='#ee7034',gold='#ebb559',
 pearl='#fff1cb',blue='#2d5890',sky='#81ccdf',jade='#388b85',pine='#19535c';
const frac=x=>x-Math.floor(x),rnd=x=>frac(Math.sin(x*782.7+.47)*38179.2);
const sine=(t,s,i=0)=>Math.sin(t*s+i);
function spray(b,x,y,z,r){
 for(let a=0;a<7;a++)b.leaf(x,y,z,a*tau/7,r,.23*r,a%2?pearl:sky);
}
function jelly(b,r,c,p){
 const n=16,m=5;
 const point=(k,j)=>{
  const a=k*tau/n,u=j*Math.PI/(m*2),f=r*Math.sin(u);
  return [f*Math.cos(a),r*Math.cos(u)*.89+(j===m&&k%2?-.13*r:0),f*Math.sin(a)*.71];
 };
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  b.quad(point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1),i%2?c:p,(1.13-.067*j)*(.91+.16*Math.cos(i*.34)));
 }
 for(let j=-3;j<=3;j++)b.disk(j*r*.257,r*(.23+.14*Math.cos(j)),r*.72,.039*r,pearl,7);
 b.line(-.94*r,.04*r,.94*r,.04*r,r*.714,.035,pearl);
}
function reef({root,node,stamp}){
 node(root,b=>{
  const coral=(x,y,z,d,a,size,c)=>{
   const u=x+Math.cos(a)*size,v=y+Math.sin(a)*size;
   b.line(x,y,u,v,z,.044+.027*d,c);
   if(d>0)for(const s of [-1,1])coral(u,v,z+.018,d-1,a*.83+.26+s*.52,size*.70,c);
   else b.disk(u,v,z+.04,.067,c,7);
  };
  for(let i=0;i<8;i++){
   const x=(i%2?1:-1)*(1.76+.39*Math.floor(i/2));
   coral(x,.14,3+.24*i,3,1.4+.39*rnd(i),.43+.37*rnd(i+5),[wine,orange,'#bd5751',gold][i%4]);
  }
  for(let i=0;i<39;i++)b.leaf(6.96*rnd(i)-3.55,.085,4.42+.54*rnd(i+3),1.55+.75*Math.cos(i),.31+.85*rnd(i*3),.129,i%2?jade:pine);
  for(let i=0;i<9;i++)spray(b,6.14*rnd(i+23)-3,.19+.2*rnd(i+4),4.95,.142);
 });
 const bells=[['#ed718c','#ffbda3'],['#4ac0c6','#b9e6dc'],['#926dcc','#d9c0fb']].map(([c,p],i)=>{
  const g=joint(root),cap=node(g,b=>jelly(b,1,c,p));
  const threads=node(g,b=>b.box(0,-.075,0,.041,.202,.029,p),5*9);
  return {g,cap,threads};
 });
 const bubbles=node(root,b=>{b.rim(0,0,0,.073,.082,.015,sky,9);b.disk(-.024,.043,.01,.025,pearl,6);},25);
 const shoal=node(root,b=>{
  b.tri([-.28,0,0],[.019,.139,0],[.257,.023,0],gold);
  b.tri([-.28,0,0],[0,-.103,0],[.257,.023,0],orange);
  b.tri([-.21,0,0],[-.42,.154,.02],[-.42,-.12,.02],gold);
  b.disk(.145,.036,.02,.024,ink,6);
 },10);
 return (t,kick)=>{
  bells.forEach(({g,cap,threads},i)=>{
   const u=t*(2.47-i*.19)+i*2.2,x=[-.15,-1.96,1.87][i]+.57*sine(t,.70,i),
    y=[3.26,2.39,2.35][i]+.64*sine(t,1.04,i*2.14)+.13*Math.sin(u);
   g.position.set(x,y,2.74+i*.30);g.rotation.z=.15*sine(t,1.32,i);
   g.scale.setScalar([1,.69,.72][i]);
   cap.scale.set(.9+.109*Math.sin(u),.92-.139*Math.sin(u)+.08*kick,1);
   for(let s=0;s<5;s++){
    let px=(s-2)*.239,py=.02;
    for(let j=0;j<9;j++){
     const a=.38*Math.sin(j*.69-u+s*.52)+.15*Math.sin(t*.84+i),l=.176*(1+.15*Math.cos(s));
     stamp(threads,s*9+j,px,py,.07*s,1,a,1,l/.15);
     px+=Math.sin(a)*l;py-=Math.cos(a)*l;
    }
   }
  });
  for(let i=0;i<25;i++){
   const p=frac(t*(.14+.09*rnd(i+5))+i*.57);
   stamp(bubbles,i,-3.15+6.17*rnd(i)+.12*sine(t,2,i),.32+p*4.1,2.94+1.49*rnd(i+8),(.42+rnd(i))*Math.sin(p*Math.PI));
  }
  for(let i=0;i<10;i++){
   const dir=i<6?1:-1,p=frac(t*(i<6?.158:.127)+i*.039),x=dir*(7*p-3.5);
   stamp(shoal,i,x,1.06+.41*Math.cos(t*1.92+i*.6)+.26*(i%3),4+i*.07,
    .93*Math.min(1,Math.sin(p*Math.PI)*3),.21*sine(t,5,i),dir*(.82+.17*sine(t,10,i)));
  }
 };
}
function mill({root,node,stamp,house,fir}){
 node(root,b=>{
  for(let i=0;i<13;i++){
   const x=-2.63+.44*i,h=1.83+1.16*rnd(i+3)+.62*Math.sin(i*.5);
   b.box(x,h*.5,1.64,.51,h,.75,i%2?'#516477':'#354756');
   fir(b,x,2.17,h+1.19,i%3?pine:jade);
  }
  b.box(-.96,1.63,2.41,1.73,3.23,.20,blue);
  b.box(-.96,3.27,2.42,1.84,.12,.3,'#bfe2d6');
  b.box(-.96,1.1,2.59,2.06,2.1,.14,'#4d9cb8');
  for(const [x,r] of [[-1.94,1],[.09,-1]]){
   for(let i=0;i<5;i++){
    const y=.27+i*.57;
    b.box(x+.11*Math.cos(i),y,2.73,.55,.59,.33,['#416273','#354c59','#536373'][i%3]);
    b.disk(x-.21*r,y+.25,2.87,.29,i%2?'#618248':'#4c7143',9,.135);
   }
  }
  for(let i=0;i<13;i++){
   const x=-1.82+.14*i;
   b.box(x,1.67,2.723,.089,3.13,.023,i%3?'#73bdd2':'#e5ebe0');
   b.disk(x,.27,2.81,.27,i%2?'#e8efd5':'#91d5e1',9,.25);
  }
  for(let k=0;k<12;k++){
   const x=2.44-1.56*rnd(k);
   b.leaf(x,.11,4.64,1.17+.81*rnd(k+2),.45+.22*rnd(k),.087,k%2?pine:jade);
  }
  house(b,1.69,.04,2.46,2.75,timber,wine);
  for(const k of [-1,1])b.box(-.58+k*.73,.58,4.01,.16,1.17,.14,timber);
  for(let i=0;i<16;i++){
   const x=6.91*rnd(i+5)-3.58;
   b.disk(x,.20,4.73,.34,'#37505d',7,.15+.21*rnd(i));
  }
  for(const [x,z]of [[-2.85,3.42],[2.97,3.23],[2.4,4.26]]){
   b.box(x,1,z,.16,2,.14,timber);
   for(let j=0;j<9;j++)b.disk(x+.52*Math.sin(j*2.3),1.96+.83*rnd(j),z+.17*Math.cos(j),.45,j%3?red:orange,8,.47);
  }
 });
 const wheel=node(root,b=>{
  for(const z of [-.21,.21]){
   for(const r of [1.06,1.24])b.rim(0,0,z,r,r,.09,timber,44);
   for(let j=0;j<12;j++){
    const a=j*tau/12,x=Math.cos(a),y=Math.sin(a);
    b.line(0,0,x*1.21,y*1.21,z,.09,timber);b.disk(x*1.07,y*1.07,z+.032,.057,gold,8);
    if(z>0)b.quad([1.02*x,1.02*y,-.28],[1.35*x,1.35*y,-.28],[1.35*x,1.35*y,.28],[1.02*x,1.02*y,.28],j%2?gold:orange);
   }
  }
  b.rim(0,0,.272,1.29,1.29,.044,gold,48);b.disk(0,0,.27,.33,wine,14);b.disk(0,0,.33,.221,gold,12);
  b.disk(0,0,.39,.12,timber,9);
 });wheel.position.set(-.58,1.43,3.8);
 const curtain=node(root,b=>b.box(0,0,0,.066,.515,.022,'#c1e6de'),45);
 const ripples=node(root,b=>{b.rim(0,0,0,.89,.12,.022,'#bfe6d7',24);},11);
 const foam=node(root,b=>b.disk(0,0,0,.095,pearl,7,.076),26);
 const leaves=node(root,b=>{for(let i=0;i<5;i++)b.leaf(0,0,0,i*.69,.171,.059,i%2?red:orange);},15);
 return (t,kick)=>{
  wheel.rotation.z=t*.96+.151*Math.sin(t*2)+.06*kick;
  for(let i=0;i<45;i++){
   const p=frac(t*(.66+.2*rnd(i))+i*.38);
   stamp(curtain,i,-1.79+1.69*rnd(i),3.12-2.85*p,2.66+.25*p,(.57+.42*rnd(i))*Math.sin(Math.PI*p)**.31,.08*Math.sin(t*3.35+i));
  }
  for(let i=0;i<11;i++){
   const p=frac(t*.67+i*.349);
   stamp(ripples,i,-.58+3.67*Math.sin(i*1.8)*p,.16+.10*Math.sin(i),3.41+p*1.58,.84*Math.sin(p*Math.PI));
  }
  for(let i=0;i<26;i++){
   const p=frac(t*1.16+i*.126);
   stamp(foam,i,-1.96+2.06*rnd(i)-.36*p,.24+4*p*(1-p)*(.45+rnd(i)*.53),4.20+i%5*.121,Math.sin(Math.PI*p));
  }
  for(let i=0;i<15;i++){
   const p=frac(t*.18+i*.149);
   stamp(leaves,i,2.25*Math.cos(i+t*.89)+.87*Math.sin(t+i),3.63*(1-p)+.24,3.12+i%6*.26,Math.sin(p*Math.PI),2*t+i);
  }
 };
}
function band({root,node,stamp}){
 node(root,b=>{
  for(let i=0;i<17;i++){
   const x=(i-8)*.343,h=2.42+1.72*Math.cos(.31*(i-8))+.53*(i%2);
   b.box(x,h*.5,2.03,.216,h,.27,i%2?brass:'#dfab66');
   b.box(x,h,2.03,.302,.106,.314,gold);b.box(x,h-.23,2.178,.106,.16,.03,ink);
   b.box(x,h-.50,2.18,.25,.058,.036,wine);
  }
  for(let i=0;i<19;i++){
   const x=-3.24+i*.36;
   b.box(x,.19,4.34,.32,.27,.99,pearl);
   if(i%7!==0&&i%7!==3)b.box(x-.17,.40,4.15,.15,.15,.51,ink);
  }
  b.box(0,.272,4.98,7.04,.266,.19,wine);
  for(let i=0;i<19;i++)b.disk(-3.23+.36*i,.27,5.09,.044,gold,6);
 });
 const players=[-1.93,0,1.93].map((x,i)=>{
  const stand=joint(root,x,i===1?.48:.15,3.21),head=joint(stand,0,2.06,.10);
  node(root,b=>{b.box(x,.46,3.31,1.31,.86,.75,i===1?wine:blue);b.box(x,.91,3.31,1.43,.12,.82,gold);});
  const coat=['#1e787e',red,'#dc7844'][i],fur=[pearl,'#c98a58','#d76734'][i];
  node(stand,b=>{
   b.box(0,1.15,0,1.11,1.15,.54,coat);
   b.tri([-.46,1.72,.31],[0,1.12,.33],[.46,1.72,.31],pearl);
   b.box(0,1.49,.37,.36,.135,.072,wine);
   b.disk(0,.96,.48,.69,i===1?red:blue,20,.61);
   b.rim(0,.96,.505,.64,.56,.061,gold,21);
   b.disk(0,.96,.55,.49,pearl,17,.39);
   b.disk(0,.96,.585,.19,red,12);
  });
  node(head,b=>{
   for(const d of [-1,1]){
    const x=d*.39;
    if(i===2)b.tri([x-d*.37,.37,-.041],[x+d*.28,.97,-.01],[x+d*.21,.12,-.03],fur);
    else{b.disk(x,.512,-.04,.207,fur,11,i===0?.61:.238);b.disk(x,.54,-.02,.113,'#ec998a',10,i===0?.46:.14);}
   }
   b.disk(0,0,0,.67,fur,15,.635,.11);b.disk(0,-.2,.13,.43,pearl,14,.262,.042);
   for(const d of [-1,1]){
    b.disk(d*.236,.061,.142,.074,ink,8,.095);b.disk(d*.24,.086,.17,.026,pearl,6);
    b.disk(d*.414,-.096,.149,.094,'#e18a72',9,.06);
   }
   b.disk(0,-.115,.187,.079,ink,8,.056);
   b.line(0,-.15,-.096,-.242,.192,.024,timber);b.line(0,-.15,.099,-.242,.192,.024,timber);
   b.line(-.577,.35,.576,.35,.134,.118,i===1?pearl:coat);
   b.disk(0,.35,.16,.108,i===1?red:gold,12);
  });
  const sticks=[-1,1].map(s=>{
   const arm=node(stand,b=>{b.box(0,-.272,0,.166,.585,.161,coat);b.disk(0,-.59,.016,.125,fur,9);b.line(0,-.52,-s*.115,-1.01,.05,.063,gold);b.disk(-s*.115,-1,.08,.104,pearl,8);});
   arm.position.set(s*.628,1.58,.7);return arm;
  });
  return {head,sticks};
 });
 const notes=node(root,b=>{b.disk(0,0,0,.144,gold,9,.092);b.line(.114,0,.114,.468,.02,.037,pearl);b.tri([.11,.468,.02],[.316,.34,.02],[.11,.332,.02],gold);},11);
 const keys=node(root,b=>b.box(0,0,0,.273,.063,.38,gold),5);
 return (t,kick,clock)=>{
  const beat=(clock??t)*1.5;
  players.forEach(({head,sticks},i)=>{
   const a=beat+i*.42;
   head.rotation.z=.129*Math.sin(a*Math.PI);head.position.y=2.055+.105*Math.cos(a*tau);
   sticks.forEach((s,j)=>{const down=Math.pow(.5+.5*Math.cos(Math.PI*(a+j)),3);s.rotation.z=(j?1:-1)*(.68-down*1.19);s.rotation.x=-(1-down)*1.24;});
  });
  for(let i=0;i<11;i++){
   const p=frac(t*.53+i*.293);
   stamp(notes,i,[-2.19,-.1,2.09][i%3]+.59*sine(t,2.15,i),2.32+p*2.16,3.55+i*.077,Math.sin(p*Math.PI)*(.94+.26*kick),sine(t,3,i)*.27);
  }
  for(let i=0;i<5;i++)stamp(keys,i,-3.24+.36*((Math.floor(beat*2+i*4.16)*5)%19),.35,4.65,.82+.25*wave01(t,i));
 };
}
const wave01=(t,i)=>.5+.5*Math.sin(t*9+i);
export const scenesB={mill,reef,band};
