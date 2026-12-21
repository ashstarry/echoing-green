// Local rotations above the base gait. The caller restores these before
// the next sample. A catch, for example, leads with the eyes, follows
// with the palms and ends with the gaze down in the hands.
const ease=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
export function playReply(r,bend,arm){
 const {action,t,u,side,walking}=r;
 const wave=Math.sin(t*6.7),beat=Math.sin(t*4.2),sweep=Math.sin(Math.PI*u);
 const up=ease((u-.16)/.36),down=ease((u-.59)/.28);
 const near=side?'left':'right',far=side?'right':'left',sign=side?1:-1;
 const pair=(x,z,k)=>{arm('left',x,z,k);arm('right',x,-z,k);};
 const waist=(pitch,turn=0,roll=0)=>bend('torso',walking?.32*pitch:pitch,turn,roll);
 switch(action){
  case 'signalTrain':
   bend('head',-.06,sign*.38);waist(-.05,.16*sign);
   arm(near,-1.44-.45*beat,-sign*.62,-.60);break;
  case 'acceptBox':
   waist(.18*(1-r.phase.drawBack));bend('head',.32*r.phase.drawBack);
   pair(-.78+.49*r.phase.drawBack,.18,-.58-.57*r.phase.drawBack);
   break;
  case 'offerBox':
   waist(.2*(1-r.phase.handover));bend('head',.14+.14*beat);
   pair(-.70+.5*r.phase.drawBack,.14,-.54);
   break;
  case 'catch':
   bend('head',-.5+.83*down,.12*beat);waist(.14*down);
   pair(-.27-.68*up+.52*down,.14+.15*up,-.42-.55*down);
   break;
  case 'warm':
   bend('head',.28+.065*beat);waist(.13);
   pair(-.42,.34+.055*wave,-1.20+.09*wave);break;
  case 'dustOff':
  case 'wipeSleeve':
   bend('head',.32,sign*.32);waist(.12,-sign*.12);
   arm(far,-.72,-sign*.06,-.47);arm(near,-.61,sign*(.53+.16*wave),-.89+.18*wave);break;
  case 'shelter':
  case 'cover':
   bend('head',.22,0,-sign*.12);waist(.15,0,sign*.08);
   arm(near,-1.38,sign*.22,-1.06);arm(far,-.18,sign*.4,-.54);break;
  case 'choose':
   waist(.14,sign*.16);bend('head',.18,sign*(.36-.69*up));
   arm(near,-.87-.29*sweep,-sign*.28,-.41+.26*beat);break;
  case 'callOver':
  case 'beckon':
   bend('head',-.07+.11*beat,-sign*.25);waist(-.07,-sign*.25);
   arm(near,-1.09,-sign*.67,-1.05+.44*wave);break;
  case 'fan':
   bend('head',.08*beat,-sign*.14);arm(near,-.59-.23*beat,-sign*.63,-.86+.29*wave);break;
  case 'peek':
   waist(.29,.16*sign,-.11*sign);bend('head',.08,.41*sign);
   arm(far,-.29,-sign*.11,-.38);break;
  case 'salute':
   waist(.17*(1-up),sign*.14);bend('head',.16*(1-up)-.10*up);
   arm(near,-1.13-.11*sweep,-sign*(.62+.21*wave),-1.02+.17*wave);break;
  case 'waveBoth':
   bend('head',-.24,0,.12*beat);waist(-.1,0,.085*beat);
   arm('left',-1.55-.21*wave,-.82-.22*beat,-.83);
   arm('right',-1.55+.21*wave,.82-.22*beat,-.83);break;
  case 'pointUp':
   bend('head',-.41,.3*sign);waist(-.14,sign*.15);
   arm(near,-1.16-.83*up,-sign*.32,-.13);break;
  case 'shade':
   bend('head',-.28,.39*beat);waist(-.06,sign*.12);
   arm(near,-1.15,sign*.16,-1.02);break;
  case 'shieldFlame':
   bend('head',.12,.21*sign);waist(.12);
   arm(near,-.53,.18*sign,-.79);arm(far,-.76,-.29*sign,-.97);break;
  case 'lookBack':
   waist(.04,-sign*.32);bend('head',-.08,-sign*.45);arm(near,-.36,0,-.54);break;
  case 'feelWind':
   waist(-.11,0,.05*beat);bend('head',-.36,.12*beat);
   pair(-.38,-1.15*sweep,-.16);break;
  case 'stretch':
   waist(-.16,0,.13*beat);bend('head',-.29,0,.09*beat);
   pair(-1.86*sweep,-.86,-.68*sweep);break;
  case 'sigh':
   waist(-.16+.4*up);bend('head',-.18+.44*up);pair(-.31,-.28*(1-up),-.51*(1-up));break;
  case 'heart':
   waist(.13);bend('head',.28,0,.1*sign);pair(-.42,.31,-1.29);break;
  case 'clap':
   bend('head',.1*wave);pair(-.61,.27+.21*wave,-.74);break;
  case 'keepTime':
   waist(.08,0,.16*beat);bend('head',.14*wave);arm(near,-.67-.35*wave,-sign*.48,-.62);break;
 }
}
