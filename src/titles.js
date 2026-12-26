/* titles and the elimination notice.
   Match titles: earned during one match by how many players you have eliminated (shown as a banner, gone next match).
   Permanent titles: earned once for a feat, kept in your save; you wear one, and it shows in the lobby, on the leaderboards
   and over your head in online rooms. */
import {SAVE,persist} from './meta.js';
import {sfx} from './sound.js';

export const MATCH_T=[[3,'熱身完畢'],[5,'漆彈獵人'],[8,'彩彈戰神'],[12,'漆彈之王'],[20,'無人能擋']];
export function matchTitle(k){let t='';for(const [n,s] of MATCH_T)if(k>=n)t=s;return t;}

/* r = the finished match, c = {diff, gun} */
export const PERM=[
 {id:'first',n:'初登場',d:'第一次淘汰對手',ok:(r,c,S)=>S.k>=1},
 {id:'hs50',n:'爆頭專家',d:'累積爆頭 50 次',ok:(r,c,S)=>(S.h|0)>=50},
 {id:'k100',n:'百人斬',d:'累積淘汰 100 人',ok:(r,c,S)=>S.k>=100},
 {id:'k500',n:'漆彈傳說',d:'累積淘汰 500 人',ok:(r,c,S)=>S.k>=500},
 {id:'w20',n:'常勝將軍',d:'累積勝利 20 場',ok:(r,c,S)=>S.w>=20},
 {id:'acc',n:'神槍手',d:'一場開 20 槍以上、命中率 60% 以上',ok:r=>(r.stats.shots|0)>=20&&r.stats.hits/(r.stats.shots||1)>=.6},
 {id:'flaw',n:'毫髮無傷',d:'一場都沒被淘汰並贏下比賽',ok:r=>r.win>0&&!(r.stats.deaths|0)&&r.stats.elims>=3},
 {id:'king',n:'漆彈之王',d:'一場淘汰 12 人',ok:r=>r.stats.elims>=12},
 {id:'snp10',n:'狙擊之神',d:'用長距狙擊槍一場淘汰 10 人',ok:(r,c)=>c.gun==='snp'&&r.stats.elims>=10},
 {id:'hell20',n:'地獄屠夫',d:'地獄難度一場淘汰 20 人',ok:(r,c)=>c.diff===2&&r.stats.elims>=20},
 /* the hard ones */
 {id:'hs10',n:'爆頭狂人',d:'一場爆頭 10 次',hard:1,ok:r=>(r.stats.heads|0)>=10},
 {id:'cap3',n:'奪旗大師',d:'一場奪旗賽自己奪旗 3 次',hard:1,ok:r=>r.mode==='ctf'&&(r.stats.caps|0)>=3},
 {id:'clutch',n:'絕地翻盤',d:'隊上只剩你、對面還有 3 人以上時，贏下那個回合',hard:1,ok:r=>(r.stats.clutch|0)>=1},
 {id:'ace',n:'一人團滅',d:'一個回合裡，一個人淘汰對面整隊（5 人以上）',hard:1,ok:r=>(r.stats.ace|0)>=1},
 {id:'st10',n:'殺戮機器',d:'不被淘汰，連續淘汰 10 人',hard:1,ok:r=>(r.stats.best|0)>=10},
 {id:'perfect',n:'完美演出',d:'地獄難度淘汰賽 3:0 獲勝，而且一次都沒被淘汰',hard:1,ok:(r,c)=>c.diff===2&&r.mode==='elim'&&r.win>0&&r.score[c.team]>=3&&!r.score[1-c.team]&&!(r.stats.deaths|0)},
 {id:'giantH',n:'巨人終結者',d:'地獄難度當巨人，打贏 10 個人',hard:1,ok:(r,c)=>c.diff===2&&r.mode==='giant'&&c.side==='giant'&&r.win>0},
 {id:'santa',n:'聖誕老人',d:'2026 聖誕季的寶箱開到',ok:()=>false},
 {id:'teaking',n:'珍奶大王',d:'2027 珍珠奶茶季的寶箱開到',ok:()=>false},
 {id:'hs300',n:'爆頭之神',d:'累積爆頭 300 次',hard:1,ok:(r,c,S)=>(S.h|0)>=300},
 {id:'w100',n:'百戰百勝',d:'累積勝利 100 場',hard:1,ok:(r,c,S)=>S.w>=100},
 {id:'k1000',n:'千人斬',d:'累積淘汰 1000 人',hard:1,ok:(r,c,S)=>S.k>=1000},
];
export const titleName=id=>{const t=PERM.find(x=>x.id===id);return t?t.n:'';};
export function owned(){return SAVE.titles||(SAVE.titles=[]);}
export function worn(){return SAVE.title&&owned().includes(SAVE.title)?SAVE.title:'';}
export function wear(id){SAVE.title=owned().includes(id)?id:'';persist();}
/* after a match (stats already added to the save): the titles earned just now */
export function checkPerm(r,c){
 const got=[],own=owned();
 for(const t of PERM)if(!own.includes(t.id)){let ok=false;try{ok=t.ok(r,c,SAVE.st);}catch(e){}if(ok){own.push(t.id);got.push(t);}}
 if(got.length){if(!SAVE.title)SAVE.title=got[0].id;persist();}
 return got;
}

/* ---- the elimination notice: the drawn badge for what you just did, the name, a dot for everyone taken out in this life, and a match
   title when one is reached. kind: see .kb in ui.css ---- */
const $=id=>document.getElementById(id);
const WHAT={khead:'爆頭',k2:'雙殺',k3:'三殺',k4:'四殺',kace:'一人團滅！',kfire:'停不下來',ksnow:'變雪人'};
let killT=0;const dots=[];
export function killNotice(name,col,head,streak,title,kind='k1',verb='淘汰'){
 const el=$('kill');if(!el)return;clearTimeout(killT);const own=kind!=='kmate';
 if(streak<=1)dots.length=0;if(own)dots.push(head?1:0);while(dots.length>Math.min(10,Math.max(1,streak)))dots.shift();
 const w=kind==='k4'&&streak>4?'連殺 ×'+streak:WHAT[kind]||'';
 el.innerHTML=`<i class="kb ${kind}"></i><div class="kt">${own?(w?`<em>${w}</em>`:'')+verb:'<em>誤傷隊友</em>'} <b style="color:${col}">${esc(name)}</b>${own&&streak>1&&!/×/.test(w)?` <span>連殺 ×${streak}</span>`:''}${own?'':title?` <span>${esc(title)}</span>`:''}</div>`+
  (own&&streak>1?`<div class="kp">${dots.map(h=>`<i${h?' class="h"':''}></i>`).join('')}</div>`:'')+(own&&title?`<div class="ktt">${esc(title)}</div>`:'');
 el.hidden=false;el.classList.remove('go');void el.offsetWidth;el.classList.add('go');
 if(own)sfx.elim&&sfx.elim(head,!!title);
 killT=setTimeout(()=>{el.hidden=true;},title?3200:2200);
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
