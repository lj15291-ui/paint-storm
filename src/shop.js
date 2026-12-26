/* 商城 and the daily reward. Four tabs: markers (each with its own feel), vests (speed against protection), skins (everything that only
   changes the way you look: whole outfits, whole-gun looks, finishes) and charms. The item looked at turns on a lit display stand (drag to
   turn it); the soldier behind it holds that marker or wears that armour. */
import {GUNS,ARMORS,LOOKS,lookOf,lookOn,dressed,gunOf,SAVE,persist,addCoins,onCoins,dailyInfo,claimDaily} from './meta.js';
import {sfx} from './sound.js';
import {loadModel} from './assets.js';
import {openSeason} from './season.js';
import {season} from './seasons.js';
import {SKINS,CHARMS,RAR,skinUrl} from './cosmetics.js';
import {OUTFITS,loadOutfit} from './outfit.js';
/* the marker's own shape is the first of the looks: it takes a look off again */
const BARE={id:'none',n:'原本的樣子',rar:0};
const LISTS={gun:GUNS,arm:ARMORS,charm:CHARMS,outfit:OUTFITS,look:[BARE,...LOOKS],skin:SKINS};
const TABS={gun:['gun'],arm:['arm'],skin:['outfit','look','skin'],charm:['charm']};/* what each tab shows, part by part */
const HEAD={outfit:'人物造型',look:'整把槍造型',skin:'槍皮'};
const nameOf=it=>it.name||it.n;

const $=id=>document.getElementById(id);
let H=null,tab='gun',kind='gun',sel={};/* kind: what sort of thing is being looked at */
const picks=()=>({gun:SAVE.eq.gun,arm:SAVE.eq.arm,skin:SAVE.eq.skin,charm:SAVE.eq.charm,outfit:SAVE.eq.outfit,look:lookOn(SAVE.eq.gun)});
const cos=k=>k!=='gun'&&k!=='arm',owns=(k,id)=>(SAVE.own[k]||(SAVE.own[k]=['none'])).includes(id);
/* on you right now? a look counts when its marker is in your hands */
const isOn=(k,it)=>k==='look'?(it.id==='none'?lookOn(SAVE.eq.gun)==='none':SAVE.eq.gun===it.gun&&lookOn(it.gun)===it.id):SAVE.eq[k]===it.id;
const now=it=>!it.sea||it.sea===(season()||{}).id;
const bar=(label,v,lo,hi,good)=>{const t=Math.max(.04,Math.min(1,(v-lo)/(hi-lo)));return `<div class="sb"><span>${label}</span><i><b style="width:${t*100}%"></b></i><em class="${good>0?'up':good<0?'dn':''}">${good>0?'▲':good<0?'▼':''}</em></div>`;};
const pct=(v,inv)=>{const d=inv?(1/v-1):(v-1);return Math.abs(d)<.005?0:d>0?1:-1;};
function stats(it){
 if(cos(kind))return `<p class="rarl" style="color:${RAR[it.rar].c}">${RAR[it.rar].n}</p>`;
 if(kind==='gun')return bar('射速',it.rof,.7,1.45,pct(it.rof))+bar('精準',1/it.spr,.7,1.75,pct(it.spr,1))+bar('射程',Math.min(it.rng,50),5,50,Math.sign(it.rng-26))+bar('彈匣',it.mag,55,100,Math.sign(it.mag-75))+bar('機動',it.spd,.8,1.05,pct(it.spd))+(it.n?`<p class="rarl" style="color:#ffc21a">一次噴出 ${it.n} 顆漆彈</p>`:'');
 return bar('防護',1/it.dmg,.8,1.45,pct(it.dmg,1))+bar('機動',it.spd,.8,1.15,pct(it.spd));
}
const about=it=>kind==='look'&&it.id==='none'?`把「${gunOf(SAVE.eq.gun).name}」換回原本的樣子，才看得到槍皮。`:kind==='skin'?'套在你現在用的漆彈槍上。只改外觀，不影響數值。':kind==='charm'?'掛在漆彈槍上，跑步和轉身會跟著晃。只改外觀。':it.desc;
const card=(k,it)=>{const o=owns(k,it.id),on=isOn(k,it);
 return `<button class="it${kind===k&&sel[k]===it.id?' on':''}" data-k="${k}" data-id="${it.id}"${cos(k)?` style="--rc:${RAR[it.rar].c}"`:''}>${k==='skin'?`<i class="sw" style="${it.id==='none'?'':`background-image:url(${skinUrl(it)})`}"></i>`:''}<b>${nameOf(it)}${it.isNew&&!o?'<i class="nw">新</i>':''}</b><small>${k==='look'&&it.gun?`<span class="fg">${gunOf(it.gun).name}</span> `:''}${on?'<span class="eq">裝備中</span>':o?'已擁有':it.sea?'<i class="ic chest"></i>季節寶箱':`<span class="c">${it.price}</span>`}</small></button>`;};
function paint(){
 const L=$('shList'),y=L.scrollTop;L.classList.toggle('sm',cos(kind));L.classList.toggle('parts',tab==='skin');
 for(const b of document.querySelectorAll('#shTabs button'))b.classList.toggle('on',b.dataset.t===tab);
 L.innerHTML=TABS[tab].map(k=>{const c=LISTS[k].filter(it=>owns(k,it.id)||now(it)).map(it=>card(k,it)).join('');return HEAD[k]&&TABS[tab].length>1?`<h4>${HEAD[k]}</h4>${c}`:c;}).join('');L.scrollTop=y;
 for(const b of L.querySelectorAll('.it'))b.onclick=()=>{kind=b.dataset.k;sel[kind]=b.dataset.id;const l=kind==='look'&&lookOf(sel.look);if(l&&l.fx==='train')sfx.whistle(.8);paint();preview();};
 const it=LISTS[kind].find(x=>x.id===sel[kind])||LISTS[kind][0],o=owns(kind,it.id);
 $('shName').textContent=kind==='look'&&it.gun?gunOf(it.gun).name+'「'+it.n+'」':nameOf(it);$('shDesc').textContent=about(it);$('shStats').innerHTML=stats(it);
 const go=$('shGo');go.className='big';go.disabled=false;$('shNote').textContent='';
 if(isOn(kind,it)){go.textContent='裝備中';go.disabled=true;go.className='big alt';}
 else if(o)go.textContent='裝備';
 else if(it.sea)go.innerHTML='<i class="ic chest"></i>去開'+(season()||{}).n+'寶箱';
 else{go.innerHTML=`購買 <span class="c">${it.price}</span>`;go.disabled=SAVE.coins<it.price;if(go.disabled)$('shNote').textContent=`還差 ${it.price-SAVE.coins} 金幣：打比賽、故事模式和每日登入都能賺。`;}
 go.onclick=()=>{
  if(!o){if(it.sea){closeShop();openSeason();return;}if(SAVE.coins<it.price)return;addCoins(-it.price);SAVE.own[kind].push(it.id);H.toast(`買下了 ${nameOf(it)}！`);}
  const K=SAVE.eq.look=SAVE.eq.look||{};
  if(kind==='look'){if(it.gun){if(!owns('gun',it.gun))SAVE.own.gun.push(it.gun);SAVE.eq.gun=it.gun;K[it.gun]=it.id;}else delete K[SAVE.eq.gun];}
  else SAVE.eq[kind]=it.id;
  /* a finish cannot be seen under a whole-gun look: the marker goes back to its own shape */
  if(kind==='skin'&&it.id!=='none'&&lookOn(SAVE.eq.gun)!=='none'){delete K[SAVE.eq.gun];H.toast('換回原本的樣子，才看得到槍皮');}
  persist();paint();H.equip();};
}
/* the item looked at goes on the display stand; the lobby soldier behind it holds that marker / wears that armour */
async function preview(){
 const k=kind,id=sel[k],it=LISTS[k].find(x=>x.id===id);if(!it)return;const same=()=>kind===k&&sel[k]===id,mine=gunOf(SAVE.eq.gun);
 H.fit(k==='outfit'?id:null);
 if(k==='outfit'){$('shLoad').hidden=false;H.show(null);H.showArm(null);H.look(null,null);await loadOutfit(id);if(!same())return;if(id==='none')H.stand('arm',(ARMORS.find(a=>a.id===SAVE.eq.arm)||ARMORS[0]).model,'');else H.stand('outfit','',id);$('shLoad').hidden=true;return;}
 if(k==='skin'||k==='charm'){$('shLoad').hidden=true;H.showArm(null);
  if(k==='skin'){H.show(mine);H.look(id,null);H.stand('gun',mine.model,id);}else{H.show(null);H.look(null,id);H.stand('charm','',id);}return;}
 H.look(null,null);$('shLoad').hidden=false;
 const q=k==='gun'?dressed(it,lookOn(id)):k==='look'?(it.gun?dressed(gunOf(it.gun),id):mine):it;
 try{await loadModel(q.model);if(!same())return;
  H.stand(k==='arm'?'arm':'gun',q.model,k!=='arm'&&!q.look?SAVE.eq.skin:'');
  if(k==='arm'){H.showArm(it);H.show(null);}else{H.show(q);H.showArm(null);}
 }catch(e){H.toast('模型載入失敗，再試一次');}
 if(same())$('shLoad').hidden=true;
}
export function initShop(h){
 H=h;
 for(const b of document.querySelectorAll('#shTabs button'))b.onclick=()=>{tab=b.dataset.t;/* the skin tab opens on what you are wearing */kind=tab!=='skin'?tab:sel.look!=='none'?'look':sel.skin!=='none'?'skin':sel.outfit!=='none'?'outfit':'look';$('shList').scrollTop=0;paint();preview();const o=$('shList').querySelector('.it.on');if(o&&o.scrollIntoView)o.scrollIntoView({block:'nearest'});};
 $('shX').onclick=closeShop;
 onCoins(n=>{for(const id of ['coin','shCoin'])$(id).textContent=n;});
 $('dlyGo').onclick=()=>{const n=claimDaily();$('daily').hidden=true;if(n)H.toast(`每日獎勵 +${n} 金幣`);};
}
export function openShop(){sel=picks();tab=kind='gun';$('shop').hidden=false;document.body.classList.add('shopping');H.shopping(true);paint();preview();}
export function closeShop(){$('shop').hidden=true;document.body.classList.remove('shopping');H.shopping(false);H.show(null);H.showArm(null);H.look(null,null);H.fit(null);}
/* the daily reward, offered once a day when the lobby opens */
export function offerDaily(){
 const d=dailyInfo();if(!d.can)return;
 $('dlyDays').innerHTML=d.list.map((a,i)=>`<div class="${i<d.day?'got':i===d.day?'now':''}"><small>第 ${i+1} 天</small><b class="c">${a}</b></div>`).join('');
 $('dlyGo').innerHTML=`領取 <span class="c">${d.amt}</span>`;$('dlyS').textContent=d.streak>1?`連續登入第 ${d.streak} 天`:'每天登入領金幣，連續 7 天越領越多';
 $('daily').hidden=false;
}
