import {WISH_SUGGESTIONS} from './wish-suggestions.mjs';
import {quickWishItems} from './quick-wishes.mjs';

// One winding of the tape. Separate the four carved scenes with wishes
// visitors might write in their own words. Reading a line never submits it.
export const TAPE_PERIOD_MS=4100;
const originals=new Map(WISH_SUGGESTIONS.map(w=>[w.id,w]));
const line=(id,en,zh,tag)=>{
 const entry=originals.get(id);
 if(!entry)throw Error('Unknown wish '+id);
 return {...entry,en,zh,tag};
};
const plaque=(id,en,zh)=>({id,tag:id,en,zh,items:quickWishItems(id)});
const words=(id,en,zh)=>({id,en,zh,words:true});
export const TAPE_LINES=[
 words('sea','Could the sea come to town?','大海能来小镇做客吗？'),
 line('night','Light the lanterns one by one.','让纸灯一盏一盏亮起来。','lantern'),
 line('fox','Little fox, go say hello.','小狐狸，去和街坊打个招呼。'),
 plaque('festival','Fill the sky with fireworks.','在夜空里开一朵花火。'),
 words('missing','I miss my grandmother.','有点想念外婆了。'),
 plaque('snow','Let it snow on the rooftops.','让雪轻轻落在屋顶上。'),
 line('music','Play a tune for the children.','给孩子和小狐狸弹一支曲子。'),
 plaque('market','Open the night market.','今晚，夜市开张吧。'),
 line('homecoming','Leave a light on for me.','等我回家，留一盏灯。'),
 words('dance','Will you dance with me?','愿意陪我跳舞吗？'),
 line('cloud','Send a little cloud for a stroll.','小雨云，去街上散散步。'),
 line('paper','Hang my wish in the tree.','把我的心愿挂上枝头。'),
 words('shadow','A dragon is in my dreams.','梦里飞过一条巨龙。'),
 line('tea','Warm two hands with tea.','用一杯热茶，暖一暖双手。'),
 words('dawn','Let me see the dawn.','让我看看清晨的第一束光。'),
 line('pond','Feed the fish by the bridge.','去桥边喂喂小鱼。'),
 words('hope','I have a wish for the stars.','想对着星星许愿。'),
 line('spring','Let spring unfold here.','让春天在街角舒展开来。'),
 line('parcel','A little gift came by tram.','去接电车捎来的小礼物。'),
 words('friend','I could use a friend.','有点孤单，想找个人说说话。'),
 line('umbrella','Share an umbrella with me.','这把伞，分一半给我吧。'),
 words('quiet','Just a moment of quiet.','让小镇慢慢安静下来。'),
 line('prepare','Give us a reason to celebrate.','一起准备一个值得庆祝的夜晚。'),
 words('wind','A good wind for a kite.','让风筝乘上这阵风。'),
 line('snack','Steam a treat for a friend.','揭开蒸笼，给朋友递一份点心。'),
 words('departure','I hear a distant tram.','听，远处传来了电车声。'),
 line('laundry','Hang the washing in the breeze.','把小布巾晾在风里。'),
 words('storm','Rain, just for a moment.','让小镇下一阵细雨。'),
 line('reopen','Rain is over. Come outside.','雨停了，大家出来吧。'),
 words('good','Come celebrate with me!','陪我放一场花火吧。'),
 line('memory','Save this moment for me.','把这一刻留作纪念。'),
 words('whale','A whale beneath the moon.','月光下，大海里游来一头鲸。'),
 line('leaves','Gather the fallen leaves.','把落叶拢成小小的一堆。'),
 words('tired','I’m so tired today.','今天有点累了。'),
 line('company','Walk a little way with me.','陪我走一小段路吧。'),
 words('lullaby','Sing me a lullaby.','给我唱歌吧，轻轻的。')
];
export const tagForText=new Map(TAPE_LINES.filter(w=>w.tag).flatMap(w=>[[w.en,w.tag],[w.zh,w.tag]]));
