/* progress kept in this browser: coins, what you own and wear, the daily reward streak, story stars, the training range.
   Also the shop's goods: the four markers (the user's own models) and the vests. */
/* a right password in the settings opens everything (admin.js). The game then uses a save of its own beside the player's real one, which stays
   as it was and is back as soon as that mode is switched off */
const admPass=()=>{try{const t=JSON.parse(localStorage.getItem('ps2_adm')||'null');return !!t&&typeof t.t==='string'&&t.e>Date.now();}catch(e){return false;}};
export const ADM=admPass();
export const PREVIEW='';/* a season to open in without choosing one */
const MINE='ps2_save',KEY=ADM?'ps2_save_adm':MINE,DAILY=[50,60,70,80,100,120,200];
export const GUNS=[
 {id:'std',model:'mk_std',name:'標準款',price:0,rof:1,spr:1,mag:75,spd:1,rng:26,far:4,zero:15,desc:'比賽標準槍，各項均衡，新手最好上手。有效射程 26 公尺，再遠子彈會慢慢往下掉。'},
 {id:'rapid',model:'mk_rapid',name:'霓虹速射',price:600,rof:1.35,spr:1.12,mag:90,spd:1,vel:.92,drop:1.1,rng:16,far:6,zero:12,desc:'近距離專用：射速 +35%、彈匣 90 發，但準度 -12%。有效射程只有 16 公尺，再遠子彈很快沒力、直接掉下去。'},
 {id:'tact',model:'mk_tact',name:'戰術長槍',price:800,gripL:[0,-.155,-.346,-.1,.6],rof:1.15,spr:.75,mag:80,spd:.95,vel:1.15,drop:.8,rng:36,far:3,zero:22,desc:'中遠距離：長槍管加槍托，射速 +15%、準度 +25%、彈匣 80 發，移動 -5%。子彈飛得比較平，有效射程 36 公尺。'},
 {id:'snp',model:'mk_snp',name:'長距狙擊槍',price:1200,gripL:[0,-.15,-.076,-.1,.6],rof:.32,spr:.35,mag:40,spd:.88,scope:4,vel:1.6,drop:.4,dmg:1.8,rng:60,far:1,zero:30,desc:'全場都打得到。狙擊型：一瞄準就開鏡放大 4 倍，子彈幾乎不偏、飛最快最遠，一發傷害 +80%。但射速很慢、彈斗 40 發、移動 -12%。'},
 {id:'heavy',model:'mk_heavy',name:'重裝雙瓶',price:500,gripL:[0,-.15,-.267,-.1,.6],rof:1.2,spr:1.25,mag:100,spd:.88,rng:22,far:3.5,wob:45,zero:15,desc:'近中距離壓制：100 發、射速 +20%，但準度 -25%、移動 -12%。有效射程 22 公尺，再遠子彈會亂飄。'},
 {id:'shot',model:'mk_shot',name:'橡木三管',price:900,isNew:1,gripL:[0,-.054,-.3,-.1,1.3,1,.0275],n:5,cone:.052,rof:.15,spr:1.5,mag:60,spd:1.02,vel:.88,drop:1.25,dmg:.8,rng:11,far:7,zero:10,desc:'新槍！近距離噴射型：一次噴出 5 顆漆彈，打完自動拉一下木頭護木。貼臉一槍就能淘汰，超過 11 公尺就散掉、掉下去。60 發等於 12 次噴射，適合樹林和衝鋒。'}];
/* how a marker's balls fly (used by paint.js): v, g = muzzle speed and drop / drag / wind as multipliers; r = effective range in
   metres; past it drop and drag grow to k times over the next 8 m, and w pushes each ball off to a random side.
   i = its number in the list + 1, which is what an online room sends with a shot */
/* whole-gun looks: another model for one marker, with its own attack effects; the numbers stay the marker's own */
export const LOOKS=[{id:'xmas',gun:'std',model:'mk_xmas',n:'聖誕雪球槍',rar:3,sea:'xmas26',fx:'snow',desc:'糖果手杖槍管，加上裡面真的會下雪的雪花球彈斗。開槍時會噴出雪花。數值和原本的標準款一模一樣。'},
 {id:'train',gun:'tact',model:'mk_train',n:'聖誕特快',rar:3,sea:'xmas26',fx:'train',desc:'一整列聖誕小火車！開槍時煙囪會噴蒸汽、車輪會轉，漆彈拖著星光和雪花飛出去。數值和原本的戰術長槍一模一樣。'},
 {id:'tea',gun:'std',model:'mk_tea',n:'黑糖珍奶槍',rar:3,sea:'tea27',fx:'tea',desc:'彈斗是一整杯珍珠奶茶，氣瓶也是，吸管就是槍管。開槍時奶茶會噴出來，漆彈後面跟著珍珠。數值和原本的標準款一模一樣。'},
 {id:'boba',gun:'rapid',model:'mk_boba',n:'奶蓋連發',rar:3,sea:'tea27',fx:'tea',desc:'紅白吸管粗槍管，焦糖從槍身流下來，上面插著一大杯珍奶。開槍時會噴奶蓋。數值和原本的霓虹速射一模一樣。'}];
export const lookOf=id=>LOOKS.find(l=>l.id===id)||null;
/* a marker the way you have it: with its look, if one is on */
const DR={};export function dressed(g,look){const l=lookOf(look);if(!l||!g||l.gun!==g.id)return g;return DR[l.id]=DR[l.id]||{...g,model:l.model,look:l.id,fx:l.fx};}
/* which marker models have attack effects */
export const FXOF={};for(const g of [...GUNS,...LOOKS])if(g.fx)FXOF[g.model]=g.fx;
const BAL=GUNS.map((g,i)=>({v:g.vel||1,g:g.drop||1,dmg:g.dmg||1,r:g.rng,k:g.far,w:g.wob||0,i:i+1}));
export const balOf=gun=>BAL[GUNS.indexOf(gun)]||BAL[GUNS.findIndex(g=>gun&&g.id===gun.id)]||null;
export const balNo=i=>BAL[(i|0)-1]||null;
export const ARMORS=[
 {id:'std',model:'ar_std',plates:0,name:'標準戰術背心',price:0,dmg:1,spd:1,desc:'比賽用的基本背心，各項均衡。'},
 {id:'lite',model:'ar_lite',plates:0,name:'輕便胸帶',price:400,dmg:1.15,spd:1.12,desc:'只有背帶和彈管袋：移動 +12%，但被打中時多受 15% 傷害。適合跑位繞側翼。'},
 {id:'plate',model:'ar_plate',plates:1,name:'複合護板背心',price:600,dmg:.85,spd:.94,desc:'前胸裝護板：受到的傷害 -15%，移動 -6%。比賽規則（淘汰賽、奪旗賽）：護板可擋 1 發。'},
 {id:'heavy',model:'ar_heavy',plates:2,name:'重裝突擊護甲',price:900,dmg:.72,spd:.85,desc:'全身護板加肩甲：受到的傷害 -28%，但移動 -15%。比賽規則（淘汰賽、奪旗賽）：護板可擋 2 發。'}];
const def=()=>({v:1,coins:300,own:{gun:['std'],arm:['std'],skin:['none'],charm:['none'],outfit:['none'],look:['none']},eq:{gun:'std',arm:'std',skin:'none',charm:'none',outfit:'none',look:{}},login:{last:'',streak:0},story:{c:0,s:[0,0,0]},st2:{c:0,s:[]},tut:0,st:{m:0,w:0,k:0,h:0},titles:[],title:''});
/* whatever a save holds (an older version's, one from the cloud, one somebody fiddled with), the game gets one that makes sense */
const num=(v,lo,hi)=>{v=Math.round(+v);return Number.isFinite(v)?Math.max(lo,Math.min(hi,v)):lo;},obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{},strs=v=>Array.isArray(v)?[...new Set(v.filter(x=>typeof x==='string'&&x.length<40))]:[];
function tidy(j){const d=def(),s=Object.assign({},d,obj(j)),o=obj(s.own),e=obj(s.eq);s.v=1;s.coins=num(s.coins,0,1e8);
 s.own={};for(const k of new Set([...Object.keys(d.own),...Object.keys(o)]))s.own[k]=[...new Set([...(d.own[k]||[]),...strs(o[k])])];
 s.eq={};for(const k in d.eq)s.eq[k]=k==='look'?{}:typeof e[k]==='string'?e[k]:d.eq[k];for(const [k,v] of Object.entries(obj(e.look)))if(typeof v==='string')s.eq.look[k]=v;
 /* the Christmas snowball marker was a marker of its own once: now it is a look of the standard one */
 if(s.own.gun.includes('xmas')){s.own.gun=s.own.gun.filter(g=>g!=='xmas');if(!s.own.look.includes('xmas'))s.own.look.push('xmas');}
 if(s.eq.gun==='xmas'){s.eq.gun='std';s.eq.look.std='xmas';}
 s.own.gun=s.own.gun.filter(g=>GUNS.some(q=>q.id===g));s.own.arm=s.own.arm.filter(a=>ARMORS.some(q=>q.id===a));
 for(const k of ['gun','arm','skin','charm','outfit'])if(!s.own[k].includes(s.eq[k]))s.eq[k]=d.eq[k];
 for(const g in s.eq.look){const l=lookOf(s.eq.look[g]);if(!l||l.gun!==g||!s.own.look.includes(l.id))delete s.eq.look[g];}
 {const l=obj(s.login);s.login={last:typeof l.last==='string'?l.last.slice(0,10):'',streak:num(l.streak,0,1e5)};}
 {const t=obj(s.story);s.story={...t,c:num(t.c,0,99),s:(Array.isArray(t.s)?t.s:d.story.s).slice(0,20).map(x=>num(x,0,3))};}
 {const t=obj(s.st2);s.st2={...t,c:num(t.c,0,99),s:(Array.isArray(t.s)?t.s:[]).slice(0,20).map(x=>num(x,0,3))};}
 {const t=obj(s.st);s.st={...t};for(const k of ['m','w','k','h'])s.st[k]=num(t[k],0,1e8);}
 if(s.sea!==undefined){s.sea={...obj(s.sea)};if('n' in s.sea)s.sea.n=num(s.sea.n,0,1e6);if('p' in s.sea)s.sea.p=num(s.sea.p,0,24);}
 if('t0' in s)s.t0=num(s.t0,1,4e12);s.titles=strs(s.titles);s.title=typeof s.title==='string'?s.title:'';s.tut=s.tut?1:0;return s;}
export let SAVE=def();
try{const j=JSON.parse(localStorage.getItem(KEY)||ADM&&localStorage.getItem(MINE)||'null');if(j&&j.v===1){SAVE=tidy(j);if(!SAVE.t0)SAVE.t0=1;}}catch(e){SAVE=def();}
if(!SAVE.t0)SAVE.t0=Date.now();/* when this save began; 1 = before saves had a date */
/* progress from the old version (v1.x, saved as pb_save1 on the same site) comes across once: coins, markers and vests,
   the daily streak, story stars and stats. Markers that no longer exist and the old cosmetic parts are paid back in coins.
   The old save itself is left alone. */
export let MIGRATED=null;
try{
 const o=JSON.parse(localStorage.getItem('pb_save1')||'null');
 if(o&&o.coins!=null&&!ADM&&!localStorage.getItem('ps2_migrated')){
  const GMAP={std:'std',rapid:'rapid',heavy:'heavy',prec:'tact'},GREF={light:400},AIDS=['std','lite','plate','heavy'];
  const PR={skin:[0,150,150,300,300,400,350,500,600,650,700,900,1000,1200,1200,1500],hop:[0,100,100,180,300,400,650],tank:[0,100,200,200,350,450,600],cap:[0,60,60,100,100,250],charm:[0,80,80,150,200,300,350,600]};
  let refund=0;const own=o.own||{};
  for(const g of own.gun||[]){if(GMAP[g]){if(!SAVE.own.gun.includes(GMAP[g]))SAVE.own.gun.push(GMAP[g]);}else refund+=GREF[g]||0;}
  for(const i of own.arm||[]){const id=AIDS[i];if(id&&!SAVE.own.arm.includes(id))SAVE.own.arm.push(id);}
  for(const k in PR)for(const i of own[k]||[])if(i>0)refund+=PR[k][i]||0;
  const eq=o.eq||{};if(GMAP[eq.gun]&&SAVE.eq.gun==='std')SAVE.eq.gun=GMAP[eq.gun];if(AIDS[eq.arm]&&SAVE.eq.arm==='std')SAVE.eq.arm=AIDS[eq.arm];
  /* coins: the old balance, plus anything earned here already beyond the starting 300, plus the pay-back */
  SAVE.coins=Math.round((o.coins|0)+Math.max(0,SAVE.coins-300)+refund);
  if(o.login&&o.login.last&&(!SAVE.login.last||o.login.last>SAVE.login.last))SAVE.login={last:o.login.last,streak:o.login.streak|0};
  if(o.story){SAVE.story.c=Math.max(SAVE.story.c|0,o.story.c|0);SAVE.story.s=(SAVE.story.s||[0,0,0]).map((v,i)=>Math.max(v|0,(o.story.s||[])[i]|0));}
  if(o.st)for(const k of ['m','w','k'])SAVE.st[k]=(SAVE.st[k]|0)+(o.st[k]|0);
  MIGRATED={coins:SAVE.coins,refund,guns:SAVE.own.gun.length-1,arms:SAVE.own.arm.length-1};
  localStorage.setItem('ps2_migrated','1');localStorage.setItem(KEY,JSON.stringify(SAVE));
 }
}catch(e){}
if(!GUNS.some(g=>g.id===SAVE.eq.gun))SAVE.eq.gun='std';if(!ARMORS.some(a=>a.id===SAVE.eq.arm))SAVE.eq.arm='std';
/* progress from the cloud (signed in with Google) replaces this browser's, field by field */
export function replaceSave(o){if(!o||typeof o!=='object'||o.v!==1)return false;const t=tidy(o);t.t0=Math.min(t.t0||1,SAVE.t0||4e12);for(const k of Object.keys(SAVE))delete SAVE[k];Object.assign(SAVE,t);persist();return true;}
export function persist(){try{localStorage.setItem(KEY,JSON.stringify(SAVE));}catch(e){}}
const coinListeners=[];export function onCoins(fn){coinListeners.push(fn);fn(SAVE.coins);}
export function addCoins(n){SAVE.coins=Math.max(0,Math.round(SAVE.coins+n));persist();for(const fn of coinListeners)fn(SAVE.coins);}
export const gunOf=id=>GUNS.find(g=>g.id===id)||GUNS[0],armOf=id=>ARMORS.find(a=>a.id===id)||ARMORS[0];
export const lookOn=gun=>(SAVE.eq.look&&typeof SAVE.eq.look==='object'&&SAVE.eq.look[gun])||'none';
export function gear(){const g0=gunOf(SAVE.eq.gun);return {gun:dressed(g0,lookOn(g0.id)),arm:armOf(SAVE.eq.arm),skin:SAVE.eq.skin||'none',charm:SAVE.eq.charm||'none',fit:SAVE.eq.outfit||'none'};}

/* the daily reward: one claim per calendar day; a missed day starts the 7-day ladder again */
const dayStr=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export function dailyInfo(){
 const now=new Date(),today=dayStr(now),y=dayStr(new Date(now.getTime()-864e5)),last=SAVE.login.last;
 const can=last!==today,streak=can?(last===y?SAVE.login.streak+1:1):SAVE.login.streak;
 return {can,streak,day:(streak-1)%7,amt:DAILY[(streak-1)%7],list:DAILY,today};
}
export function claimDaily(){const d=dailyInfo();if(!d.can)return 0;SAVE.login={last:d.today,streak:d.streak};addCoins(d.amt);return d.amt;}

/* coins after a match: taking part, the result, eliminations, flags */
export function matchReward(r){
 const rows=[['參賽',20]];
 if(r.mode==='dye'){if(r.rank<=3)rows.push([r.rank===1?'冠軍':`第 ${r.rank} 名`,[50,30,15][r.rank-1]]);}
 else if(r.win>0)rows.push(['勝利',40]);else if(r.win===0)rows.push(['平手',15]);
 if(r.stats.elims)rows.push([`${r.mode==='dye'?'染到':'淘汰'} ${r.stats.elims} 人`,r.stats.elims*5]);
 if(r.fest&&r.fest.n)rows.push([r.fest.row,Math.min(60,r.fest.n*r.fest.pay)]);
 if(r.stats.caps)rows.push([`奪旗 ${r.stats.caps} 次`,r.stats.caps*10]);
 if(r.mode==='dye'&&r.stats.saves)rows.push([`洗回隊友 ${r.stats.saves} 次`,r.stats.saves*3]);
 const total=rows.reduce((a,b)=>a+b[1],0);
 SAVE.st.m++;if(r.win>0)SAVE.st.w++;SAVE.st.k+=r.stats.elims;SAVE.st.h=(SAVE.st.h|0)+(r.stats.heads|0);addCoins(total);
 return {rows,total};
}
