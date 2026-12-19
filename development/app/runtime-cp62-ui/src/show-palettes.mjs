// Columns are tender, joyful, longing, playful, calm and wonder. Each cell
// selects a sky / glow / wind / air combination. Weather belongs to the show.
const colors={
 ember:'dusk soft gentle none', moon:'night soft gentle none', dawn:'dawn soft gentle petals',
 feast:'night bright lively petals', brass:'dusk bright lively none', sun:'day bright lively petals',
 blue:'night soft calm leaves', letter:'dusk soft gentle leaves', mist:'dawn soft calm leaves',
 game:'dusk bright lively petals', paper:'day warm lively leaves', flight:'night warm lively leaves',
 quiet:'dusk soft calm none', sleep:'night soft calm none', dew:'dawn soft calm none',
 stars:'night bright calm none', comet:'night bright gentle leaves', light:'dawn bright gentle petals',
 frost:'day soft calm none', snow:'day bright lively none', shower:'dawn bright lively none',
 glow:'night warm gentle petals', morning:'dawn warm lively petals', gold:'dawn bright lively petals'
};
const rows={
 market:'moon feast letter game quiet stars', fireworks:'moon feast blue flight sleep stars',
 lantern_night:'glow feast blue flight sleep stars',sky_lanterns:'moon feast blue flight sleep comet',
 bon_dance:'ember brass letter sun quiet stars',shadow_play:'moon brass blue game sleep comet',
 umbrella_bloom:'ember shower blue paper quiet stars',paper_snow:'moon snow mist paper frost stars',
 music:'ember feast blue game quiet stars',reunion:'glow brass letter sun quiet stars',
 paper_note:'dawn gold letter paper dew comet',tea:'ember brass mist sun quiet stars',
 homecoming:'glow feast blue game sleep stars',train:'dawn brass mist paper dew comet',
 spring:'dawn gold letter sun dew comet',morning:'dawn gold mist morning dew light',
 rest:'ember shower blue game sleep stars',play:'dawn brass letter sun quiet comet'
};
export const defaultScale={
 market:'town',fireworks:'town',lantern_night:'town',sky_lanterns:'town',bon_dance:'town',
 shadow_play:'town',umbrella_bloom:'town',paper_snow:'town',music:'few',reunion:'few',
 paper_note:'two',tea:'two',homecoming:'two',train:'two',spring:'few',morning:'town',rest:'few',play:'few',stillness:'one'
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
 stillness:'The town holds still and listens.'
};
