// Render the same floating-point score and existing firework buffers as the page.
// The final EFX bus is gain .30 and an RBJ lowpass (Web Audio lowpass Q is in dB).
import fs from 'node:fs';
import {signatureScores,synthesizeScore,marketBell,bellScore} from '../../app/runtime-cp64/src/show-signatures.mjs';
import {renderFirework} from '../../app/runtime-cp64/src/firework-timbre.mjs';
import {FIREWORK_FLIGHT} from '../../app/runtime-cp64/src/firework-score.mjs';
const rate=24000,dir=new URL('../../../outputs/koyoi-2.0-kernel/k6/sound-previews/',import.meta.url);
fs.mkdirSync(dir,{recursive:true});
function mixBus(input){
 const w=2*Math.PI*3800/rate,cos=Math.cos(w),alpha=Math.sin(w)/(2*10**(.5/20)),a0=1+alpha,b0=(1-cos)/(2*a0);
 let x1=0,x2=0,y1=0,y2=0;
 return input.map(sample=>{
  const x=.30*sample,y=b0*(x+2*x1+x2)+2*cos/a0*y1-(1-alpha)/a0*y2;
  x2=x1;x1=x;y2=y1;y1=y;return y;
 });
}
function fireworks(){
 const launch=renderFirework('firework_launch',0,rate),bloom=renderFirework('firework_bloom',0,rate);
 const offset=Math.round(FIREWORK_FLIGHT*rate);
 return launch.channels.map((left,k)=>{
  const dst=new Float32Array(offset+bloom.channels[k].length);
  left.forEach((v,i)=>dst[i]+=v*1.6);bloom.channels[k].forEach((v,i)=>dst[i+offset]+=v*1.15);return dst;
 });
}
// Magnitude-weighted centroid over Hann-windowed frames, including the tail.
function metrics(channels){
 let peak=0,square=0,clipped=0,magnitude=0,moment=0;
 const N=512;
 for(const channel of channels){
  for(const x of channel){peak=Math.max(peak,Math.abs(x));square+=x*x;clipped+=Number(Math.abs(x)>=1);}
  for(let k=0;k<=N/2;k++){
   const w=2*Math.PI*k/N,c=2*Math.cos(w);
   for(let start=0;start<channel.length;start+=N/2){
    let a=0,b=0;
    for(let i=0;i<N;i++){
     const next=(channel[start+i]??0)*(.5-.5*Math.cos(2*Math.PI*i/(N-1)))+c*a-b;
     b=a;a=next;
    }
    const amplitude=Math.sqrt(Math.max(0,a*a+b*b-c*a*b));
    magnitude+=amplitude;moment+=amplitude*k*rate/N;
   }
  }
 }
 return {duration:channels[0].length/rate,peak,rms:Math.sqrt(square/(channels.length*channels[0].length)),centroid:magnitude?moment/magnitude:null,clipped};
}
function wav(name,channels){
 const frames=channels[0].length,width=channels.length*2,file=Buffer.alloc(44+frames*width);
 file.write('RIFF');file.writeUInt32LE(file.length-8,4);file.write('WAVEfmt ',8);file.writeUInt32LE(16,16);
 file.writeUInt16LE(1,20);file.writeUInt16LE(channels.length,22);file.writeUInt32LE(rate,24);
 file.writeUInt32LE(rate*width,28);file.writeUInt16LE(width,32);file.writeUInt16LE(16,34);
 file.write('data',36);file.writeUInt32LE(frames*width,40);
 for(let i=0;i<frames;i++)for(const [k,ch] of channels.entries())file.writeInt16LE(Math.round(ch[i]*32767),44+i*width+2*k);
 fs.writeFileSync(new URL(name+'.wav',dir),file);
}
const result={};
const reference=mixBus(synthesizeScore(bellScore(marketBell),rate)),threshold=metrics([reference]).peak;
for(const [show,score] of Object.entries(signatureScores)){
 const dry=show==='fireworks'?fireworks():[score.length?synthesizeScore(score,rate):new Float32Array(rate*.6)];
 const wet=dry.map(mixBus);result[show]=metrics(wet);
 if(result[show].clipped||score.length&&result[show].peak>threshold)throw Error(show+' level');
 wav(show,wet);
}
fs.writeFileSync(new URL('metrics.json',dir),JSON.stringify({rate,referenceMarketBellPeak:threshold,shows:result},null,2)+'\n');
