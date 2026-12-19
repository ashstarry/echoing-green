// A conversation belongs to two neighbors who have actually reached the square.
const speakingDistance = 1.85;
const distance = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1]);

function hasArrived(actor, world, event) {
  const guest = world.eventGuests?.[actor.id];
  return actor.mode === 'idle' && !actor.path.length && !actor.manual &&
    !actor.interactionLock && !world.residentActions?.[actor.id]?.requested &&
    !event.protectedIds?.includes(actor.id) && (!guest?.active || guest.phase === 'hold') &&
    Number.isInteger(event.slots?.[actor.id]) && event.slots[actor.id] === actor.node;
}

function canTalk(a, b) {
  return a && b && Math.abs(a.p[2] - b.p[2]) < .35 && distance(a, b) <= speakingDistance;
}

export function advanceConversations(world) {
  const event = world.sceneEvent;
  if (event?.kind !== 'reunion') return;
  if (['bon','shadow','sea'].includes(world.setPiece?.kind) || !['gather', 'active'].includes(event.phase)) {
    delete event.conversations;
    return;
  }
  const present = new Map(world.actors.filter(a => hasArrived(a, world, event)).map(a => [a.id, a]));
  const pairs = (event.conversations || []).filter(pair => canTalk(present.get(pair.first), present.get(pair.second)));
  for (const pair of pairs) {
    present.delete(pair.first);
    present.delete(pair.second);
  }
  const neighbors = [...present.values()];
  const options = [];
  for (let i = 0; i < neighbors.length; i++) {
    for (const b of neighbors.slice(i + 1)) {
      const a = neighbors[i];
      if (canTalk(a, b)) options.push({a, b, gap: distance(a, b)});
    }
  }
  options.sort((lhs, rhs) => lhs.gap - rhs.gap);
  for (const {a, b} of options) {
    if (!present.has(a.id) || !present.has(b.id)) continue;
    pairs.push({first: a.id, second: b.id, since: world.time});
    present.delete(a.id);
    present.delete(b.id);
  }
  event.conversations = pairs;
}

export function partnerPosition(world, id) {
  const pair = world.sceneEvent?.conversations?.find(p => p.first === id || p.second === id);
  if (!pair) return null;
  const partner = world.actors.find(a => a.id === (pair.first === id ? pair.second : pair.first));
  return partner ? [partner.p[0], partner.p[1], partner.p[2] + partner.scale] : null;
}

export function conversationGesture(world, actorId) {
  const event = world.sceneEvent;
  const pair = event?.conversations?.find(p => p.first === actorId || p.second === actorId);
  if (!pair) return null;
  const experience = world.inputSession?.sceneId === event.id
    ? world.inputSession.items.find(item => item.experience)?.experience : null;
  const mood = experience?.theme;
  const elapsed = Math.max(0, world.time - pair.since);
  const turnLength = mood === 'tender' ? 3.6 : mood === 'celebration' ? 2.55 : 3;
  const turn = Math.floor(elapsed / turnLength);
  const fraction = elapsed / turnLength - turn;
  const speaking = (turn % 2 === 0) === (pair.first === actorId);
  const beat = Math.sin(Math.PI * fraction) ** 2;
  const reply = Math.sin(Math.PI * Math.max(0, (fraction - .48) / .52)) ** 2;
  const reach = mood === 'celebration' ? 1.15 : mood === 'tender' ? .58 : .85;
  return {
    speaking,
    arm: speaking ? -.12 - beat * reach : -.10,
    elbow: speaking ? -.18 - beat * .72 : -.16 - reply * .15,
    spread: speaking ? -.08 - beat * .25 : -.05,
    head: speaking ? -.10 * beat : reply * (mood === 'tender' ? .32 : .23),
    torso: speaking ? -.04 * beat : reply * .10,
    leftArm: mood === 'celebration' && speaking ? -.10 - beat * .68 : -.08
  };
}
