/* 商城 and the daily reward. Markers: the user's four models, each with its own feel; vests: speed against protection.
   The item looked at turns on a lit display stand (drag to turn it); the soldier behind it holds that marker or wears that armour. */
import {GUNS,ARMORS,LOOKS,lookOf,lookOn,dressed,SAVE,persist,addCoins,onCoins,dailyInfo,claimDaily} from './meta.js';
import {sfx} from './sound.js';
import {loadModel} from './assets.js';
import {season,openSeason} from './season.js';
import {SKINS,CHARMS,RAR,skinUrl} from './cosmetics.js';
import {OUTFITS,loadOutfit} from './outfit.js';
const LISTS={gun:GUNS,arm:ARMORS,skin:SKINS,charm:CHARMS,outfit:OUTFITS};
const nameOf=it=>it.name||it.n;

const $=id=>document.getElementById(id);
/* the whole-gun look being looked at in the marker tab */
let lk='none';const looksOf=g=>LOOKS.filter(l=>l.gun===g&&(!l.sea||SAVE.own.look.includes(l.id)||l.sea===(season()||{}).id));
let H=null,tab='gun',sel={gun:SAVE.eq.gun,arm:SAVE.eq.arm,skin:SAVE.eq.skin,charm:SAVE.eq.charm,outfit:SAVE.eq.outfit};
const bar=(label,v,lo,hi,good)=>{const t=Math.max(.04,Math.min(1,(v-lo)/(hi-lo)));return `<div class="sb"><span>${label}</span><i><b style="width:${t*100}%"></b></i><em class="${good>0?'up':good<0?'dn':''}">${good>0?'▲':good<0?'▼':''}</em></div>`;};
const pct=(v,inv)=>{const d=inv?(1/v-1):(v-1);return Math.abs(d)<.005?0:d>0?1:-1;};
function stats(it){
 if(tab==='skin'||tab==='charm'||tab==='outfit')return `<p class="rarl" style="color:${RAR[it.rar].c}">${RAR[it.rar].n}</p>`;
 if(tab==='gun')return bar('射速',it.rof,.7,1.45,pct(it.rof))+bar('精準',1/it.spr,.7,1.75,pct(it.spr,1))+bar('射程',Math.min(it.rng,50),5,50,Math.sign(it.rng-26))+bar('彈匣',it.mag,55,100,Math.sign(it.mag-75))+bar('機動',it.spd,.8,1.05,pct(it.spd))+(it.n?`<p class="rarl" style="color:#ffc21a">一次噴出 ${it.n} 顆漆彈</p>`:'');
 return bar('防護',1/it.dmg,.8,1.45,pct(it.dmg,1))+bar('機動',it.spd,.8,1.15,pct(it.spd));
}
function paint(){
 const list=LISTS[tab],own=SAVE.own[tab]||(SAVE.own[tab]=['none']),eq=SAVE.eq[tab],cos=tab==='skin'||tab==='charm'||tab==='outfit';$('shList').classList.toggle('sm',cos);
 for(const b of document.querySelectorAll('#shTabs button'))b.classList.toggle('on',b.dataset.t===tab);
 $('shList').innerHTML=list.filter(it=>!it.sea||own.includes(it.id)||it.sea===(season()||{}).id).map(it=>{const o=own.includes(it.id);
  return `<button class="it${sel[tab]===it.id?' on':''}" data-id="${it.id}"${cos?` style="--rc:${RAR[it.rar].c}"`:''}>${tab==='skin'?`<i class="sw" style="${it.id==='none'?'':`background-image:url(${skinUrl(it)})`}"></i>`:''}<b>${nameOf(it)}${it.isNew&&!o?'<i class="nw">新</i>':''}${tab==='gun'&&looksOf(it.id).length?'<i class="nw lk">造型</i>':''}</b><small>${eq===it.id?'<span class="eq">裝備中</span>':o?'已擁有':it.sea?'聖誕寶箱':`<span class="c">${it.price}</span>`}</small></button>`;}).join('');
 for(const b of $('shList').children)b.onclick=()=>{sel[tab]=b.dataset.id;lk=tab==='gun'?lookOn(b.dataset.id):'none';paint();preview();};
 const it=list.find(x=>x.id===sel[tab])||list[0],o=own.includes(it.id);
 $('shName').textContent=nameOf(it);$('shDesc').textContent=cos?(tab==='outfit'?it.desc:tab==='skin'?'套在你現在用的漆彈槍上。只改外觀，不影響數值。':'掛在漆彈槍上，跑步和轉身會跟著晃。只改外觀。'):it.desc;$('shStats').innerHTML=stats(it);
 /* the looks of this marker: its own, and the ones that change the whole of it */
 let lb=$('shLook');if(!lb){lb=document.createElement('div');lb.id='shLook';$('shList').after(lb);}
 const LL=tab==='gun'?looksOf(it.id):[],L=lookOf(lk),hasL=!L||SAVE.own.look.includes(lk);lb.hidden=!LL.length;
 lb.innerHTML=LL.length?[{id:'none',n:'原版',rar:0},...LL].map(l=>`<button data-l="${l.id}" class="${lk===l.id?'on':''}" style="--rc:${RAR[l.rar].c}"><b>${l.n}</b><i>${l.id==='none'?'':RAR[l.rar].n+(SAVE.own.look.includes(l.id)?'':' · 聖誕寶箱')}</i></button>`).join(''):'';
 for(const b of lb.querySelectorAll('button'))b.onclick=()=>{lk=b.dataset.l;paint();preview();if(lk!=='none')sfx.whistle(.8);};
 if(L){$('shName').textContent=nameOf(it)+'「'+L.n+'」';$('shDesc').textContent=L.desc;}
 const go=$('shGo');
 if(L&&!hasL){go.textContent='去開聖誕寶箱';go.disabled=false;go.className='big';$('shNote').textContent='';go.onclick=()=>{closeShop();openSeason();};return;}
 if(eq===it.id&&(tab!=='gun'||lookOn(it.id)===lk)){go.textContent='裝備中';go.disabled=true;go.className='big alt';}
 else if(o){go.textContent='裝備';go.disabled=false;go.className='big';}
 else if(it.sea){go.textContent='去開聖誕寶箱';go.disabled=false;go.className='big';}
 else{go.innerHTML=`購買 <span class="c">${it.price}</span>`;go.disabled=SAVE.coins<it.price;go.className='big';}
 $('shNote').textContent=!o&&!it.sea&&SAVE.coins<it.price?`還差 ${it.price-SAVE.coins} 金幣：打比賽、故事模式和每日登入都能賺。`:'';
 go.onclick=()=>{
  if(!o&&it.sea){closeShop();openSeason();return;}
  if(!o){if(SAVE.coins<it.price)return;addCoins(-it.price);SAVE.own[tab].push(it.id);H.toast(`買下了 ${nameOf(it)}！`);}
  SAVE.eq[tab]=it.id;if(tab==='gun'){SAVE.eq.look=SAVE.eq.look||{};SAVE.eq.look[it.id]=lk;}
  /* a finish cannot be seen under a whole-gun look: the marker goes back to its own shape */
  if(tab==='skin'&&it.id!=='none'&&lookOn(SAVE.eq.gun)!=='none'){SAVE.eq.look[SAVE.eq.gun]='none';H.toast('換回原版造型，才看得到槍皮');}
  persist();paint();H.equip();};
}
/* the item looked at goes on the display stand; the lobby soldier behind it holds that marker / wears that armour */
async function preview(){
 const list=LISTS[tab],it=list.find(x=>x.id===sel[tab]);if(!it)return;
 H.fit(tab==='outfit'?it.id:null);
 if(tab==='outfit'){$('shLoad').hidden=false;H.show(null);H.showArm(null);H.look(null,null);await loadOutfit(it.id);if(it.id==='none')H.stand('arm',(ARMORS.find(a=>a.id===SAVE.eq.arm)||ARMORS[0]).model,'');else H.stand('outfit','',it.id);$('shLoad').hidden=true;return;}
 if(tab==='skin'||tab==='charm'){const g=GUNS.find(x=>x.id===SAVE.eq.gun)||GUNS[0];$('shLoad').hidden=true;H.show(null);H.showArm(null);
  if(tab==='skin'){H.look(it.id,null);H.stand('gun',g.model,it.id);}else{H.look(null,it.id);H.stand('charm','',it.id);}return;}
 H.look(null,null);
 $('shLoad').hidden=false;const me=lk,q=tab==='gun'?dressed(it,lk):it;
 try{await loadModel(q.model);if(sel[tab]!==it.id||me!==lk)return;
  H.stand(tab,q.model,tab==='gun'&&!q.look?SAVE.eq.skin:'');
  if(tab==='gun'){H.show(q);H.showArm(null);}else{H.showArm(it);H.show(null);}
 }catch(e){H.toast('模型載入失敗，再試一次');}
 $('shLoad').hidden=true;
}
export function initShop(h){
 H=h;
 for(const b of document.querySelectorAll('#shTabs button'))b.onclick=()=>{tab=b.dataset.t;lk=lookOn(sel.gun);paint();preview();};
 $('shX').onclick=closeShop;
 onCoins(n=>{for(const id of ['coin','shCoin'])$(id).textContent=n;});
 $('dlyGo').onclick=()=>{const n=claimDaily();$('daily').hidden=true;if(n)H.toast(`每日獎勵 +${n} 金幣`);};
}
export function openShop(){sel={gun:SAVE.eq.gun,arm:SAVE.eq.arm,skin:SAVE.eq.skin,charm:SAVE.eq.charm,outfit:SAVE.eq.outfit};tab='gun';lk=lookOn(SAVE.eq.gun);$('shop').hidden=false;document.body.classList.add('shopping');H.shopping(true);paint();preview();}
export function closeShop(){$('shop').hidden=true;document.body.classList.remove('shopping');H.shopping(false);H.show(null);H.showArm(null);H.look(null,null);H.fit(null);}
/* the daily reward, offered once a day when the lobby opens */
export function offerDaily(){
 const d=dailyInfo();if(!d.can)return;
 $('dlyDays').innerHTML=d.list.map((a,i)=>`<div class="${i<d.day?'got':i===d.day?'now':''}"><small>第 ${i+1} 天</small><b class="c">${a}</b></div>`).join('');
 $('dlyGo').innerHTML=`領取 <span class="c">${d.amt}</span>`;$('dlyS').textContent=d.streak>1?`連續登入第 ${d.streak} 天`:'每天登入領金幣，連續 7 天越領越多';
 $('daily').hidden=false;
}
