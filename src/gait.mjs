// CP68 walking: what the legs alone cannot say. Phase 0 is the left heel landing, pi the right heel landing; a stance
// lasts half the cycle (motion.mjs legPose). Every value is a small additive angle (radians) or a length in world units.
import {stableUnit} from './cadence.mjs';
const clip=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),ease=x=>{const t=clip(x);return t*t*(3-2*t);},span=(a,b,x)=>ease((x-a)/(b-a));
// The shoe's pitch against the ground. Positive: toe down. Heel first, flat, then the push from the ball of the foot.
export function footRoll(phase){
 const p=((phase%(2*Math.PI))+2*Math.PI)%(2*Math.PI);
 if(p<Math.PI){const u=p/Math.PI;return -.32*(1-span(0,.24,u))+.66*span(.68,1,u);}
 const v=p/Math.PI-1;return .66*(1-span(0,.48,v))-.32*span(.55,.96,v);
}
// Nobody walks like the neighbour: arms, spring and shoulders differ a little and stay the same for life.
const styles=new Map();
export function walkStyle(id,scale=1){
 if(!styles.has(id)){const u=k=>stableUnit(id,k)*2-1,small=scale<.8;
  styles.set(id,{arms:1+.22*u('arms'),bob:(small?1.35:1)*(1+.25*u('bob')),twist:1+.3*u('twist'),lean:.035+.02*u('lean'),sway:1+.3*u('hips')});}
 return styles.get(id);
}
export function walkPose(a,phase,weight){
 const st=walkStyle(a.id,a.scale),w=clip(weight),scale=a.scale||1;
 // the body is highest over the standing leg, lowest when both feet are down
 const bob=-.019*Math.cos(2*phase)*st.bob*scale*w,left=Math.sin(phase);
 // CP71: no forward lean and no turning of the head while walking. The lean followed the measured speed, which
 // flickers whenever a walker gives way, so the head nodded with it; the turn aimed at a heading that was only kept
 // up to date inside a crowd, so the head stayed cocked to one side for whole walks.
 // CP72b: a calm walk. The upper body used to twist 8°, roll 1.6° and shift sideways with every step, which read as
 // straining and carried the head from side to side; real relaxed walkers keep the chest and head quiet.
// The hips now dip 0.014 as each heel lands (motion.mjs walkDrop); the chest rises 0.008 against it so the head rides
 // about ±0.006, as a real walker's head does.
 return {bob:.008*Math.cos(2*phase)*scale*w,shift:-.007*left*st.sway*scale*w,roll:.010*left*st.sway*w,twist:.055*left*st.twist*w,lean:0,head:0,arms:st.arms};
}
