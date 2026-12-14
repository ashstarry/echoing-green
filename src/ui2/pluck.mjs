// Tiny Web Audio voice for the ledge: one plucked pentatonic note per punched hole,
// two soft mechanical clicks when the tape is drawn in, and a breath from the horn.
import {instrument,tooth} from './box-audio.mjs';
const SCALE=[587.33,659.25,783.99,880,987.77,1174.66,1318.51]; // D major pentatonic, D5–E6
export function createPluck({enabled=()=>true}={}){
 let ctx=null,out=null,noise=null;
 function ensure(){
  if(ctx)return ctx;
  ctx=instrument();if(!ctx)return null;
  const lp=ctx.createBiquadFilter();lp.type='lowpass';lp.frequency.value=3400;lp.Q.value=.3;
  out=ctx.createGain();out.gain.value=.55;out.connect(lp).connect(ctx.destination);
  const len=Math.floor(ctx.sampleRate*.4),buf=ctx.createBuffer(1,len,ctx.sampleRate),d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=Math.random()*2-1;noise=buf;
  return ctx;
 }
 function gesture(){if(!enabled())return;const c=ensure();if(c&&c.state==='suspended')c.resume().catch(()=>{});}
 document.addEventListener('pointerdown',gesture,{capture:true,passive:true});
 document.addEventListener('pointerup',gesture,{capture:true,passive:true});
 document.addEventListener('keydown',gesture,{capture:true});
 const ready=()=>enabled()&&ctx&&ctx.state==='running';
 function note(index,{accent=false}={}){
  if(!ready())return;
  const t=ctx.currentTime,f=SCALE[((index%SCALE.length)+SCALE.length)%SCALE.length]*(accent?.5:1);
  const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(accent?.05:.036,t+.004);g.gain.exponentialRampToValueAtTime(.0008,t+(accent?.9:.62));
  const a=ctx.createOscillator();a.type='triangle';a.frequency.value=f;
  const b=ctx.createOscillator();b.type='sine';b.frequency.value=f*2.005;const bg=ctx.createGain();bg.gain.value=.22;
  a.connect(g);b.connect(bg).connect(g);g.connect(out);a.start(t);b.start(t);a.stop(t+1);b.stop(t+1);
 }
 function burst({at=0,freq=2200,q=4,dur=.022,gain=.05,type='bandpass'}={}){
  if(!ready())return;const t=ctx.currentTime+at;
  const s=ctx.createBufferSource();s.buffer=noise;const f=ctx.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;
  const g=ctx.createGain();g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.002);g.gain.exponentialRampToValueAtTime(.0005,t+dur);
  s.connect(f).connect(g).connect(out);s.start(t,Math.random()*.2,dur+.05);
 }
 return{
  note,
  tooth(hz,options){if(enabled()&&ensure()&&ready())tooth(ctx,out,hz,options);},
  clicks(){burst({at:0,freq:2400,gain:.05});burst({at:.16,freq:1700,gain:.042});},
  puff(){burst({freq:700,q:.4,dur:.2,gain:.028,type:'lowpass'});},
  // UI6a: one pawl tick of the winding crank's ratchet (soft, wooden-brass; `at` seconds from now)
  tick(at=0,{accent=false}={}){burst({at,freq:accent?2600:3100,q:7,dur:.014,gain:accent?.03:.019});burst({at:at+.006,freq:900,q:2,dur:.03,gain:.012,type:'bandpass'});},
  allowed:()=>ready()
 };
}
