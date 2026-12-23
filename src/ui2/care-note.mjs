// A quiet paper note with real people to call. It stays until it is closed or the visitor says something else.
const copy={
 en:{lead:'I’m glad you said it. Please don’t stay alone with this. Talk to someone now, if you can.',
  rows:[['US and Canada','call or text 988, day or night','tel:988'],['Anywhere else','findahelpline.com','https://findahelpline.com/'],['In immediate danger','call your local emergency number',null]],close:'Close this note'},
 zh:{lead:'谢谢你说出来。别一个人撑着，现在就找个人说说话，好吗？',
  rows:[['中国大陆','拨打 12356 心理援助热线','tel:12356'],['其他地区','findahelpline.com','https://findahelpline.com/'],['如果现在有危险','拨打 110 或 120',null]],close:'关闭'}
};
let note=null;
export function hideCare(){note?.remove();note=null;}
export function showCare(locale){
 hideCare();const c=copy[locale];if(!c)return;
 note=document.createElement('aside');note.className='k2-care';note.lang=locale==='zh'?'zh-CN':'en';note.setAttribute('role','alert');
 const lead=document.createElement('p');lead.className='k2-care__lead';lead.textContent=c.lead;note.append(lead);
 for(const [where,how,href] of c.rows){
  const p=document.createElement('p'),b=document.createElement('span'),a=document.createElement(href?'a':'span');b.textContent=where;a.textContent=how;
  if(href){a.href=href;if(href.startsWith('http')){a.target='_blank';a.rel='noopener noreferrer';}}
  p.append(b,a);note.append(p);
 }
 const x=document.createElement('button');x.type='button';x.className='k2-care__close';x.setAttribute('aria-label',c.close);x.textContent='✕';x.onclick=hideCare;note.append(x);
 document.body.append(note);
}
