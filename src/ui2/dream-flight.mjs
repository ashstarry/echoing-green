import {tooth} from './box-audio.mjs';

// Positions in the actual film every third frame. From a paper wing by
// the pillow to the brass catch. The film always runs independently.
const path=[[0.256,0.467],[0.256,0.467],[0.256,0.467],[0.256,0.466],[0.259,0.462],[0.265,0.449],[0.279,0.43],[0.298,0.406],[0.32,0.383],[0.346,0.367],[0.379,0.358],[0.413,0.355],[0.444,0.36],[0.473,0.378],[0.5,0.4],[0.524,0.412],[0.544,0.414],[0.562,0.405],[0.578,0.372],[0.587,0.348],[0.578,0.355],[0.535,0.391],[0.489,0.447],[0.45,0.524],[0.427,0.571],[0.422,0.591],[0.44,0.583],[0.469,0.561],[0.501,0.529],[0.535,0.495],[0.567,0.473],[0.595,0.461],[0.592,0.47],[0.562,0.484],[0.517,0.464],[0.465,0.434],[0.416,0.406],[0.372,0.381],[0.354,0.382],[0.363,0.408],[0.39,0.462],[0.427,0.507],[0.473,0.531],[0.511,0.541],[0.541,0.543],[0.554,0.555],[0.557,0.561],[0.556,0.563],[0.556,0.563],[0.553,0.565],[0.543,0.564],[0.524,0.554],[0.515,0.543],[0.51,0.536]];
export function craneAt(f){
 if(!Number.isFinite(f)||f<0||f>150)return null;
 const n=Math.floor(f/3),t=f/3-n;
 const [x,y]=path[n],[u,v]=path[n+1];return [x+t*(u-x),y+t*(v-y)];
}

// One audible touch adds a counterpoint to the clock. A spark leaves the
// visitor's touch and joins the bird in flight, or the glow at the catch.
export function playAlong({film,frame,start,from,ctx,held=false}){
 if(!from||document.hidden)return;
 const b=frame.getBoundingClientRect(),a=from;
 const ahead=start<148?Math.min(148,start+(held?0:16)):start;
 const bird=craneAt(ahead);
 const z=bird?[b.left+bird[0]*b.width,b.top+bird[1]*b.height]:[a[0],a[1]-33];
 const length=Math.hypot(z[0]-a[0],z[1]-a[1]);
 const dy=Math.min(95,Math.max(26,length*.2)),time=bird?540:405;
 if(ctx?.state==='running'){
  tooth(ctx,ctx.destination,493.88,{level:.042,duration:.66});
  if(start<127)tooth(ctx,ctx.destination,739.99,{delay:.16,level:.018,duration:.5});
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
 setTimeout(()=>w.remove(),time+160);
}
