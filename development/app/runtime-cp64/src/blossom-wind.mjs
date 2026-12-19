import {stableUnit} from './cadence.mjs';

export const TREE = 'tree.lantern_tree';
export const PETAL_LIMIT = 24;

// Release petals only when the tree, a gust, or the spring activity supplies a cause.
// Petals already aloft finish their fall when the wind or the request stops.
export function advanceBlossoms(world, dt) {
  const drift = world.blossomDrift ??= {next: 0, credit: 0, petals: []};
  while (drift.petals.length && world.time - drift.petals[0].born >= 3.8) drift.petals.shift();
  const control = world.objectControls?.[TREE];
  const spring = world.sceneEvent?.kind === 'spring' && ['gather','active'].includes(world.sceneEvent.phase);
  let rate = spring ? 3.4 : world.breeze === 'lively' ? 2.6 : 0;
  if (control?.action === 'rustle' && world.time - control.started < 3.3) rate = Math.max(rate, 3.8);
  if (control?.action === 'sway' && world.time - control.started < 2.8) rate = Math.max(rate, 1.1);
  if (control?.action === 'still' || world.weather !== 'clear') rate = 0;
  const staging=world.inputSession?.phase==='running'&&world.inputSession.staging;
  if(staging?.show&&!staging.precise?.length&&!(world.time<world.inputSession.showStartsAt)&&staging.show!=='stillness'&&!staging.guard.othersUnchanged){
    rate=staging.air==='petals'?Math.max(rate,2.6):0;
  }
  if (!rate) { drift.credit = 0; return; }
  drift.credit += dt * rate;
  if (drift.credit >= 1 && drift.petals.length < PETAL_LIMIT) {
    drift.credit -= 1;
    const seed = drift.next++;
    drift.petals.push({born: world.time, seed, wind: world.windSpeed,
      branch: Math.floor(stableUnit('sakura-branch', seed) * 9)});
  }
}
