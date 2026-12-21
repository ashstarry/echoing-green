// Columns are tender, joyful, longing, playful, calm and wonder. Each cell
// selects a sky / glow / wind / air combination. Weather belongs to the show.
// VF3: seven lighting states. golden (late afternoon), festival (a lit festive night) and moonlit (a clear cold
// night) are refinements of the simulation's day phases: the town lives in `day` or `night`, the light differs.
export const SKY_BASE={dawn:'dawn',day:'day',dusk:'dusk',night:'night',golden:'day',festival:'night',moonlit:'night'};
export const SKY_STATES=Object.keys(SKY_BASE);
export const skyBase=sky=>SKY_BASE[sky]||sky;
const colors={
 rain:'dusk soft gentle none', drizzle:'dusk soft calm none', ember:'dawn soft gentle none', moon:'night warm gentle none', dawn:'dawn soft gentle petals',
 feast:'night bright lively petals', brass:'day bright lively none', sun:'day bright lively petals',
 blue:'night warm calm leaves', letter:'dawn warm gentle leaves', mist:'dawn soft calm leaves',
 game:'night bright lively leaves', paper:'day warm lively leaves', flight:'night warm lively leaves',
 quiet:'day soft gentle none', sleep:'night warm calm none', dew:'dawn soft calm none',
 stars:'night bright calm none', comet:'night bright gentle leaves', light:'dawn bright gentle petals',
 frost:'day soft calm none', snow:'day bright lively none', shower:'dawn bright lively none',
 glow:'night warm gentle petals', morning:'dawn warm lively petals', gold:'dawn bright lively petals',
 // late afternoon
 honey:'golden warm gentle petals', hearth:'golden bright lively petals', harvest:'golden warm lively leaves',
 amber:'golden soft calm none', mellow:'golden warm gentle leaves', sunset:'golden warm calm none', linger:'golden soft gentle none',
 // festive night
 plum:'festival warm gentle petals', lanterns:'festival bright lively petals', bazaar:'festival bright gentle leaves',
 revel:'festival bright lively leaves', stall:'festival warm gentle none', fair:'festival bright gentle none',
 // clear cold night
 silver:'moonlit soft calm none', tide:'moonlit warm calm leaves', moonrise:'moonlit warm gentle none', wish:'moonlit bright gentle petals',
 hush:'moonlit soft gentle none', frostmoon:'moonlit warm lively leaves', lunar:'moonlit bright gentle leaves', still:'moonlit bright calm none', calmmoon:'moonlit warm calm none',
 // weather at dusk and by day
 longrain:'dusk warm calm leaves', snowdusk:'dusk warm calm none', snowmist:'dusk soft calm leaves', snowstar:'dusk bright calm none',
 daywonder:'day bright calm none', daysoft:'day soft gentle petals', dayleaf:'day warm gentle leaves', daybloom:'day bright gentle petals',
 // VF5 far sea: a honeyed shore for the warm moods, a clear moonlit sea for longing, calm and wonder
 seagold:'golden warm gentle none', seabright:'golden bright lively none', seaplay:'golden warm lively none',
 seamoon:'moonlit warm gentle none', seastill:'moonlit warm calm none', seawonder:'moonlit bright gentle none'
};
const rows={
 market:'plum lanterns bazaar revel stall fair', fireworks:'moon feast blue flight sleep stars',
 lantern_night:'glow lanterns blue revel sleep fair',sky_lanterns:'moonrise wish tide frostmoon calmmoon lunar',
 bon_dance:'honey hearth mellow harvest sunset fair',shadow_play:'moon brass blue revel sleep comet',
 umbrella_bloom:'rain shower longrain paper drizzle daywonder',paper_snow:'snowdusk snow snowmist paper frost snowstar',
 music:'ember hearth tide harvest linger stars',reunion:'honey hearth tide harvest amber fair',
 paper_note:'honey hearth tide mellow amber lunar',tea:'linger hearth mist sun dew sunset',
 homecoming:'glow hearth blue harvest sleep stars',train:'dawn hearth mist harvest amber lunar',
 spring:'dawn sun letter daybloom dew daywonder',morning:'dawn gold mist morning dew light',
 rest:'hush moonrise tide frostmoon silver still',play:'daysoft brass dayleaf sun quiet daybloom',
 far_sea:'seagold seabright seamoon seaplay seastill seawonder'
};
// When the model itself asks for night (probability >= .5) and the mood cell is not already a night state,
// these shows refine it: a lit festive night for crowds and food, a clear cold night for quiet or wishes.
export const nightVariant={market:'festival',bon_dance:'festival',lantern_night:'festival',play:'festival',
 sky_lanterns:'moonlit',rest:'moonlit',paper_snow:'moonlit',paper_note:'moonlit',reunion:'moonlit',tea:'moonlit',train:'moonlit',far_sea:'moonlit'};
export const defaultScale={
 market:'town',fireworks:'town',lantern_night:'town',sky_lanterns:'town',bon_dance:'town',
 shadow_play:'town',umbrella_bloom:'town',paper_snow:'town',music:'few',reunion:'few',
 paper_note:'two',tea:'two',homecoming:'two',train:'two',spring:'few',morning:'town',rest:'few',play:'few',far_sea:'few',stillness:'one'
};
const moods=['tender','joyful','longing','playful','calm','wonder'];
export const palettes=Object.fromEntries(Object.entries(rows).map(([show,row])=>[
 show,Object.fromEntries(row.split(' ').map((color,i)=>{
  const [sky,glow,wind,air]=colors[color].split(' ');
  return [moods[i],{sky,glow,wind,air,weather:({umbrella_bloom:'rain',paper_snow:'snow'})[show]||'clear'}];
 }))
]));
export const replyLines={
 market:'The night market opens.',fireworks:'Fireworks open above the town.',
 lantern_night:'Lanterns wake along the street, one by one.',sky_lanterns:'Paper lanterns drift up toward the moon.',
 bon_dance:'A drum rises; the neighbours dance.',shadow_play:'Paper shadows cross the little theatre.',
 umbrella_bloom:'Rain, and the umbrellas open one by one.',paper_snow:'Paper snow settles on the roofs.',
 music:'A guitar under the lantern tree.',reunion:'Doors open; the neighbours find each other.',
 paper_note:'A note is tied to the lantern tree.',tea:'A warm cup crosses the street.',
 homecoming:'A window is lit for someone coming home.',train:'The little tram answers.',
 spring:'Petals unfold along the garden path.',morning:'First light; the town wakes.',
 rest:'The lamps soften. The town rests.',play:'The children and the fox come out to play.',
 far_sea:'The far screen opens onto the sea.',
 stillness:'The town holds still and listens.'
};
// VF2 reply slips for precise single-entity requests: "<The windmill> turns." Built from the entity's English
// name and a short verb per action family; under 40 characters, otherwise "Only that, nothing else."
const slipNames=[
 [/^animal\.garden_fox$/,'The fox'],[/^animal\.doorstep_cat$/,'The cat'],[/^animal\.duck_/,'A duck'],[/^fish\./,'A fish'],
 [/^bird\./,'A paper bird'],[/^windmill\./,'The windmill'],[/^tram\./,'The tram'],[/^boat\./,'The little boat'],
 [/^star\./,'The stars'],[/^moon\./,'The moon'],[/^water_lantern\./,'The water lanterns'],[/^plant\./,'The flowers'],
 [/^tree\.lantern_tree$/,'The lantern tree'],[/^tree\./,'The trees'],[/^ornament\./,'The wind chime'],[/^door\./,'The station door'],
 [/^bicycle\.cp07_parked/,'The parked bicycle'],[/^kite\./,'The kite'],
 [/postman$/,'The postman'],[/courier$/,'The courier'],[/assistant_gardener$/,'The young gardener'],[/gardener$/,'The gardener'],
 [/musician$/,'The musician'],[/(listener|child_listener)$/,'A listener'],[/kite_child$/,'The kite child'],[/(child_runner|garden_child)$/,'A child'],
 [/child_parent|strolling_parent/,'A parent'],[/elder$/,'The elder'],[/vendor_bread$/,'The baker'],[/vendor_flower$/,'The flower seller'],
 [/vendor_lamp$/,'The lamp seller'],[/station_attendant$/,'The station attendant'],[/station_traveler$/,'The traveller'],
 [/waiting_passenger/,'A waiting passenger'],[/water_visitor$/,'The bridge visitor'],[/water_companion$/,'The friend on the bridge'],
 [/quiet_reader$/,'The reader'],[/porch_resident$/,'The neighbour on the porch'],[/returning_resident$/,'The returning neighbour'],
 [/upper_diner/,'A diner upstairs'],[/cyclist$/,'The cyclist'],[/customer_|market_browser/,'A shopper'],[/^resident\./,'A neighbour']
];
const slipVerbs={
 explore:'steps out',sniff:'sniffs the air',look:'looks around',rest:'settles down',play:'comes out to play',greet:'says hello',
 stretch:'stretches',fly:'takes flight',hover:'hovers',glide:'glides',flap:'flaps its wings',swim:'swims',nibble:'nibbles',
 slow:'turns slowly',brisk:'turns',follow_wind:'turns with the wind',stop:'comes to rest',glow:'glows',twinkle:'twinkles',dim:'dims',
 float:'drifts',still:'rests',shine:'shines',sway:'sways',rustle:'rustles',open:'opens',close:'closes',freewheel:'spins its wheels',
 settle:'settles',bob:'bobs on the water',hop:'hops',kite_play:'flies the kite',letter_round:'sets off with a letter',
 check_letter:'checks a letter',water_plants:'waters the flowers',inspect_leaf:'looks at a leaf',offer_food:'offers something warm',
 wipe_counter:'wipes the counter',cover_food:'covers the food',sip_tea:'sips tea',taste_food:'tastes the food',look_pond:'leans over the pond',
 feed_pond:'feeds the fish',play_music:'plays',tap_music:'taps along',rest_music:'rests the guitar',signal_train:'waves the tram on',
 check_time:'checks the time',ride_once:'takes the tram',alight:'steps off',stay:'stays',walk_street:'takes a walk',
 visit_market:'visits the market',listen_music:'listens to the music',seek_neighbor:'finds a neighbour',watch_pond:'watches the pond',
 seek_shelter:'finds shelter',converse:'has a chat',warm_hands:'warms their hands',watch_sky:'looks at the sky',brush_coat:'brushes a coat',
 applaud:'applauds',shade_eyes:'shades their eyes',watch_child:'watches the child',read_pages:'reads',close_book:'closes the book',
 go_window:'goes to the window',return_porch:'returns to the porch',go_terrace:'goes to the terrace',go_street:'walks to the street',
 return_landing:'comes back',umbrella_open:'opens an umbrella',umbrella_close:'folds the umbrella',cycle_trip:'rides off',
 cycle_rest:'stops to rest',inside:'goes inside',dine:'sits down to dine'
};
export const PRECISE_FALLBACK='Only that, nothing else.';
export function preciseLine(items=[],reading){
 const item=items.find(i=>i.kind!=='macro')||items[0];
 if(!item)return reading==='still'?replyLines.stillness:PRECISE_FALLBACK;
 const name=slipNames.find(([re])=>re.test(item.target||''))?.[1],verb=slipVerbs[item.action];
 if(!name||!verb)return PRECISE_FALLBACK;
 const plural=/^The (stars|water lanterns|flowers|trees)$/.test(name);
 const line=`${name} ${plural?verb.replace(/^(\w+?)s\b/,'$1'):verb}.`;
 return line.length<40?line:PRECISE_FALLBACK;
}
