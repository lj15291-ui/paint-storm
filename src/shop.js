/* 商城 and the daily reward. Markers: the user's four models, each with its own feel; vests: speed against protection.
   The item looked at turns on a lit display stand (drag to turn it); the soldier behind it holds that marker or wears that armour. */
import {GUNS,ARMORS,SAVE,persist,addCoins,onCoins,dailyInfo,claimDaily} from './meta.js';
import {loadModel} from './assets.js';

const $=id=>document.getElementById(id);
let H=null,tab='gun',sel={gun:SAVE.eq.gun,arm:SAVE.eq.arm};
const bar=(label,v,lo,hi,good)=>{const t=Math.max(.04,Math.min(1,(v-lo)/(hi-lo)));return `<div class="sb"><span>${label}</span><i><b style="width:${t*100}%"></b></i><em class="${good>0?'up':good<0?'dn':''}">${good>0?'▲':good<0?'▼':''}</em></div>`;};
const pct=(v,inv)=>{const d=inv?(1/v-1):(v-1);return Math.abs(d)<.005?0:d>0?1:-1;};
function stats(it){
 if(tab==='gun')return bar('射速',it.rof,.7,1.45,pct(it.rof))+bar('精準',1/it.spr,.7,1.75,pct(it.spr,1))+bar('射程',Math.min(it.rng,50),5,50,Math.sign(it.rng-26))+bar('彈匣',it.mag,55,100,Math.sign(it.mag-75))+bar('機動',it.spd,.8,1.05,pct(it.spd));
 return bar('防護',1/it.dmg,.8,1.45,pct(it.dmg,1))+bar('機動',it.spd,.8,1.15,pct(it.spd));
}
function paint(){
 const list=tab==='gun'?GUNS:ARMORS,own=SAVE.own[tab],eq=SAVE.eq[tab];
 for(const b of document.querySelectorAll('#shTabs button'))b.classList.toggle('on',b.dataset.t===tab);
 $('shList').innerHTML=list.map(it=>{const o=own.includes(it.id);
  return `<button class="it${sel[tab]===it.id?' on':''}" data-id="${it.id}"><b>${it.name}</b><small>${eq===it.id?'<span class="eq">裝備中</span>':o?'已擁有':`<span class="c">${it.price}</span>`}</small></button>`;}).join('');
 for(const b of $('shList').children)b.onclick=()=>{sel[tab]=b.dataset.id;paint();preview();};
 const it=list.find(x=>x.id===sel[tab])||list[0],o=own.includes(it.id);
 $('shName').textContent=it.name;$('shDesc').textContent=it.desc;$('shStats').innerHTML=stats(it);
 const go=$('shGo');
 if(eq===it.id){go.textContent='裝備中';go.disabled=true;go.className='big alt';}
 else if(o){go.textContent='裝備';go.disabled=false;go.className='big';}
 else{go.innerHTML=`購買 <span class="c">${it.price}</span>`;go.disabled=SAVE.coins<it.price;go.className='big';}
 $('shNote').textContent=!o&&SAVE.coins<it.price?`還差 ${it.price-SAVE.coins} 金幣：打比賽、故事模式和每日登入都能賺。`:'';
 go.onclick=()=>{
  if(!o){if(SAVE.coins<it.price)return;addCoins(-it.price);SAVE.own[tab].push(it.id);H.toast(`買下了 ${it.name}！`);}
  SAVE.eq[tab]=it.id;persist();paint();H.equip();};
}
/* the item looked at goes on the display stand; the lobby soldier behind it holds that marker / wears that armour */
async function preview(){
 const list=tab==='gun'?GUNS:ARMORS,it=list.find(x=>x.id===sel[tab]);if(!it)return;
 $('shLoad').hidden=false;
 try{await loadModel(it.model);if(sel[tab]!==it.id)return;
  H.stand(tab,it.model);
  if(tab==='gun'){H.show(it);H.showArm(null);}else{H.showArm(it);H.show(null);}
 }catch(e){H.toast('模型載入失敗，再試一次');}
 $('shLoad').hidden=true;
}
export function initShop(h){
 H=h;
 for(const b of document.querySelectorAll('#shTabs button'))b.onclick=()=>{tab=b.dataset.t;paint();preview();};
 $('shX').onclick=closeShop;
 onCoins(n=>{for(const id of ['coin','shCoin'])$(id).textContent=n;});
 $('dlyGo').onclick=()=>{const n=claimDaily();$('daily').hidden=true;if(n)H.toast(`每日獎勵 +${n} 金幣`);};
}
export function openShop(){sel={gun:SAVE.eq.gun,arm:SAVE.eq.arm};tab='gun';$('shop').hidden=false;document.body.classList.add('shopping');H.shopping(true);paint();preview();}
export function closeShop(){$('shop').hidden=true;document.body.classList.remove('shopping');H.shopping(false);H.show(null);H.showArm(null);}
/* the daily reward, offered once a day when the lobby opens */
export function offerDaily(){
 const d=dailyInfo();if(!d.can)return;
 $('dlyDays').innerHTML=d.list.map((a,i)=>`<div class="${i<d.day?'got':i===d.day?'now':''}"><small>第 ${i+1} 天</small><b class="c">${a}</b></div>`).join('');
 $('dlyGo').innerHTML=`領取 <span class="c">${d.amt}</span>`;$('dlyS').textContent=d.streak>1?`連續登入第 ${d.streak} 天`:'每天登入領金幣，連續 7 天越領越多';
 $('daily').hidden=false;
}
