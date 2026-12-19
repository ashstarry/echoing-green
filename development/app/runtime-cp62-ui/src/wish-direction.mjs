// One independent question in the existing Jev request. A narrow reading can
// supersede an inferred atmosphere only when it explains the entire request.
export const DIRECTION_QUESTION = {
  type: 'choice',
  instructions: 'Which of these describes the entire positive request, including its scale? Choose other for mixed independent actions, a hypothetical, pure negation, keeping things unchanged, or if someone or something else is specifically named. A private solitary pause watching a pond, fish, or water means waterside. Feeding, pointing fish out to another person, and two people walking by water are other. Only the flowering tree shedding or stirring petals with other residents carrying on is blossoms. General spring decorating, or wind throughout town, is other. A request for the neighborhood at large to talk and keep each other company means conversations, including no one standing alone. Two people talking or a personal wish for company is other. Explicitly wanting everyone to share good news or comfort can be conversations if people are meant to meet. Do not infer a gathering from happiness, sadness or kindness alone.',
  criteria: {
    other: 'Other meaning, more than one independent request, or preserve the current scene',
    waterside: 'One person having a solitary quiet moment at the water',
    blossoms: 'Only the flowering tree stirs or sheds petals',
    conversations: 'Neighbors throughout town should meet and talk to one another'
  }
};
const descriptions = {
  waterside: '桥上的街坊俯身看水，目光跟着游鱼慢慢移动。',
  blossoms: '风只拂过灯树，几片折纸花瓣从枝头落下。',
  conversations: '街坊来到广场，转向身边的人，轮流说话和倾听。'
};

export function bridgeObserverReady(world, id) {
  return world.weather === 'clear' && !world.eventGuests?.[id]?.active &&
    !world.residentActions[id]?.requested && !world.residentActions[id]?.queuedByUser &&
    !world.localWalkers?.[id]?.clip && !(world.residents[id]?.umbrellaOpen > .08);
}

export function directWish(plan, answers, state) {
  const decision = answers.scene_direction;
  if (!state.scene_direction || plan.status !== 'change' || answers.intent_status?.choice !== 'change' ||
      !decision || !(decision.probabilities?.[decision.choice] >= .68) || !descriptions[decision.choice]) return plan;
  const choice = decision.choice;
  const item = choice === 'waterside'
    ? {kind:'resident',target:'resident.water_visitor',action:'watch_ripples'}
    : choice === 'blossoms' ? {kind:'object',target:'tree.lantern_tree',action:'rustle'}
    : {kind:'macro',target:'occasion',action:'reunion'};
  if (state.selected_entity && state.selected_entity !== item.target) return plan;
  let summary = descriptions[choice];
  if (choice === 'waterside' && !state.shore_ready) {
    if (!state.shore_companion || state.selected_entity) return {...plan,status:'no_change',items:[],summary:'水边这会儿不方便停留，等一会儿再来。'};
    item.target = 'resident.water_companion';
  }
  if (choice === 'conversations' && plan.resolution?.scopeGuard) return plan;
  if (plan.items.some(i => i.kind !== 'macro' && i.target !== item.target)) return plan;
  if (plan.items.some(i => i.kind === 'resident' && !['look_pond','watch_pond','watch_ripples'].includes(i.action))) return plan;
  if (plan.items.some(i => i.kind === 'object' && !['sway','rustle'].includes(i.action))) return plan;
  const compatible = {
    occasion: ['quiet','reunion','ordinary'], neighborhood:['spring','rest','homecoming'],
    craft:['company','tea'], street:['quiet'], light:['warm','soft'], breeze:['gentle','calm','lively'],
    paper:['share']
  };
  if (plan.items.some(i => i.kind === 'macro' && !compatible[i.target]?.includes(i.action))) return plan;
  if (choice === 'conversations' && plan.items.some(i => i.target === 'occasion' && i.action === 'reunion')) return plan;
  const theme = answers.atmosphere?.choice;
  if (choice === 'conversations' && ['together','tender','celebration'].includes(theme)) {
    item.experience = {variant:'company_meet',theme};
  }
  return {...plan, summary, items:[{...item,field:item.target,label:summary,target_label:'氛围'}],
    resolution:{source:'jev-scene-direction',choice,...(choice !== 'conversations' ? {scopeGuard:'explicit-others-unchanged'} : {})}};
}
