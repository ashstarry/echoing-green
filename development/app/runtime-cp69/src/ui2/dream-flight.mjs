import {tooth} from './box-audio.mjs';

// Positions in the actual film every third frame. From a paper wing by
// the pillow to the brass catch. The film always runs independently.
const path=[
 [0.3385,0.4802],[0.3379,0.4807],[0.3372,0.4806],[0.3379,0.4775],[0.3468,0.4679],[0.3627,0.4544],
 [0.3793,0.44],[0.3926,0.4257],[0.4039,0.4101],[0.4131,0.3953],[0.4192,0.3849],[0.4219,0.3797],
 [0.422,0.378],[0.4206,0.3781],[0.4188,0.379],[0.4164,0.3815],[0.4132,0.3851],[0.4089,0.3887],
 [0.4033,0.3919],[0.3963,0.3952],[0.3889,0.3979],[0.382,0.399],[0.3755,0.3981],[0.3693,0.3965],
 [0.3638,0.3957],[0.3589,0.3971],[0.3549,0.3992],[0.352,0.3993],[0.3502,0.3949],[0.3502,0.3883],
 [0.3523,0.3826],[0.3548,0.3771],[0.3607,0.3717],[0.3732,0.3665],[0.3932,0.3593],[0.4176,0.3548],
 [0.4429,0.36],[0.4708,0.3784],[0.4991,0.3997],[0.5239,0.4117],[0.5442,0.4136],[0.5619,0.405],
 [0.5783,0.3721],[0.5867,0.3475],[0.5781,0.355],[0.5346,0.3913],[0.4885,0.4475],[0.45,0.5236],
 [0.4273,0.5712],[0.4225,0.5908],[0.4405,0.583],[0.4688,0.5608],[0.5007,0.5295],[0.5346,0.4955],
 [0.5669,0.473],[0.5945,0.4611],[0.5924,0.4697],[0.5619,0.4842],[0.5168,0.4641],[0.4654,0.4339],
 [0.4165,0.4061],[0.3717,0.3809],[0.3542,0.3816],[0.3631,0.4083],[0.3895,0.4615],[0.4272,0.5074],
 [0.4731,0.5307],[0.5112,0.5407],[0.5406,0.5433],[0.5542,0.5551],[0.5573,0.5613],[0.5562,0.5629],
 [0.5557,0.5631],[0.5531,0.5653],[0.5429,0.564],[0.5238,0.5542],[0.5146,0.5431],[0.5105,0.5364]
];
export function craneAt(f){
 if(!Number.isFinite(f)||f<0||f>222)return null;
 const n=Math.floor(f/3),t=f/3-n;
 const [x,y]=path[n],[u,v]=path[n+1];return [x+t*(u-x),y+t*(v-y)];
}

// One audible touch adds a counterpoint to the clock. A spark leaves the
// visitor's touch and joins the bird in flight, or the glow at the catch.
export function playAlong({film,frame,start,from,ctx,held=false}){
 if(!from||document.hidden)return;
 const b=frame.getBoundingClientRect(),a=from;
 const ahead=start<220?Math.min(220,start+(held?0:16)):start;
 const bird=craneAt(ahead);
 const z=bird?[b.left+bird[0]*b.width,b.top+bird[1]*b.height]:[a[0],a[1]-33];
 const length=Math.hypot(z[0]-a[0],z[1]-a[1]);
 const dy=Math.min(95,Math.max(26,length*.2)),time=bird?540:405;
 if(ctx){
  const at=performance.now();
  const reply=()=>{
   if(ctx.state!=='running'||document.hidden||performance.now()-at>460)return;
   tooth(ctx,ctx.destination,493.88,{level:.052,duration:.71});
   if(start<199)tooth(ctx,ctx.destination,739.99,{delay:.16,level:.023,duration:.54});
  };
  if(ctx.state==='running')reply();else ctx.resume().then(reply,()=>{});
 }
 if(!film.animate)return;
 const w=document.createElement('span');
 w.className='k2-film__trace';w.setAttribute('aria-hidden','true');
 film.append(w);
 for(let i=0;i<5;i++){
  const dot=document.createElement('i');w.append(dot);
  const frames=Array.from({length:20},(_,k)=>{
   const t=k/19,u=1-(1-t)**1.65;
   const x=a[0]+(z[0]-a[0])*u,y=a[1]+(z[1]-a[1])*u-4*u*(1-u)*dy;
   const scale=i===0?.85+.65*u:1-.14*i;
   return {transform:'translate3d('+x+'px,'+y+'px,0) scale('+scale+') rotate('+(u*80)+'deg)',opacity:(1-.15*i)*(1-t**4)};
  });
  dot.animate(frames,{duration:time-i*19,delay:i*22,fill:'both'});
 }
 // A tiny answering glimmer at the wing, kept short so it never hides
 // the moving bird or obscures the latch.
 if(bird){
  for(let j=0;j<7;j++){
   const s=document.createElement('i');w.append(s);
   s.className='k2-film__mote';
   const arc=j*2.399,span=18+(j%3)*10;
   const offset=u=>'translate3d('+(z[0]+Math.cos(arc)*span*u)+'px,'+(z[1]+(Math.sin(arc)*span-17)*u)+'px,0)';
   s.animate([{opacity:0,transform:offset(.12)},{opacity:.97,offset:.21,transform:offset(.47)},{opacity:0,transform:offset(1.1)}],
    {delay:time*.7+j*10,duration:410,fill:'both',easing:'ease-out'});
  }
 }
 setTimeout(()=>w.remove(),time+460);
}
