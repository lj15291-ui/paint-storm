/* world leaderboards (淘汰王 / 勝王 / 精準王), the titles panel, and signing in with Google.
   The boards and Google sign-in live on the game's own server (the Render site); anywhere else the panel says so. */
import {SAVE,ADM,persist,replaceSave,gear} from './meta.js';
import {PERM,owned,worn,wear,titleName} from './titles.js';
import {S as SET} from './settings.js';
import {LANG} from './lang.js';
import {G} from './game.js';
import {deskPass,hello,showBan} from './admin.js';

const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let CFG=null,TOKEN=null,ME=null,toast=()=>{};
const pid=()=>{let v='';try{v=localStorage.getItem('ps2_pid')||'';}catch(e){}
 if(!/^p:[a-z0-9]{8,32}$/.test(v)){v='p:'+Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>b.toString(16).padStart(2,'0')).join('');try{localStorage.setItem('ps2_pid',v);}catch(e){}}return v;};
/* who I am, for the server only; ME: the short form of it that others see on the boards */
export const ident=()=>({id:pid(),token:TOKEN}),setMe=h=>{ME=h;},signedIn=()=>!!TOKEN;
export async function cfg(){if(CFG)return CFG;try{const r=await fetch('api/config',{cache:'no-store'});if(!r.ok)throw 0;CFG=await r.json();CFG.ok=true;}catch(e){CFG={ok:false,gid:''};}return CFG;}

/* after every match (not the training range): this match's numbers go to the boards. nb: a friendly match, it is only counted as played */
export async function lbSubmit(r,nb){
 if(!r||!r.stats||r.mode==='tut')return;const x={md:r.mode||G.mode,mp:r.map||G.map,g:gear().gun.id,s:Math.round(r.sec||0),on:G.net?1:0,nb:nb?1:0,dk:deskPass()||undefined},c=await cfg();if(!c.ok)return;
 try{const res=await fetch('api/lb',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...ident(),...x,n:SET.nick||'玩家',t:titleName(worn()),k:r.stats.elims|0,w:r.win>0,hi:r.stats.hits|0,sh:r.stats.shots|0})});
  const j=await res.json();if(j.me)ME=j.me;if(j.ban)showBan(j.ban);}catch(e){}
 if(TOKEN&&!nb)upload();
}

/* ---------- leaderboards panel ---------- */
const TABS=[['elim','淘汰王','累積淘汰人數',v=>v+' 人'],['win','勝王','累積勝場',v=>v+' 勝'],['acc','精準王','命中率（至少開 150 槍）',v=>(v*100).toFixed(1)+'%']];
let tab='elim',timer=0,last=null;
async function refresh(){
 const c=await cfg(),L=$('lbList');
 if(!c.ok){L.innerHTML=`<p class="lb-off">排行榜在正式網站上才看得到：<b>paint-storm.onrender.com</b></p>`;return;}
 try{const r=await fetch('api/lb',{cache:'no-store'});if(!r.ok)throw 0;last=await r.json();}catch(e){if(!last){L.innerHTML='<p class="lb-off">連不上排行榜，等一下再試</p>';return;}}
 draw();
}
function draw(){
 const L=$('lbList'),T=TABS.find(t=>t[0]===tab),rows=(last&&last[tab])||[],me=ME;
 $('lbSub').textContent=T[2]+(last?` · ${last.n} 位玩家 · 每 5 秒更新`:'');
 L.innerHTML=rows.length?rows.map((r,i)=>`<div class="lbr${r.id===me?' me':''}${i<3?' top'+(i+1):''}"><span class="rk">${i+1}</span><span class="nm">${r.t?`<em>${esc(r.t)}</em>`:''}<span${r.n==='玩家'?'':' translate="no"'}>${esc(r.n)}</span></span><span class="vl">${T[3](r.v)}</span></div>`).join('')
  :'<p class="lb-off">還沒有人上榜，打一場就能上去！</p>';
}
function openBoards(){
 $('boards').hidden=false;for(const b of document.querySelectorAll('#lbTabs button'))b.classList.toggle('on',b.dataset.t===tab);
 $('lbList').innerHTML='<p class="lb-off">載入中…</p>';refresh();clearInterval(timer);timer=setInterval(()=>{if($('boards').hidden){clearInterval(timer);return;}refresh();},5000);
 account();
}

/* ---------- titles panel ---------- */
function openTitles(){
 const own=owned(),w=worn();
 $('ttList').innerHTML=PERM.map(t=>{const has=own.includes(t.id);return `<button class="ttr${has?'':' lock'}${w===t.id?' on':''}" data-id="${t.id}" ${has?'':'disabled'}><b>${t.n}${t.hard?'<em class="hard">困難</em>':''}</b><span>${t.d}</span><i>${w===t.id?'配戴中':has?'配戴':'未解鎖'}</i></button>`;}).join('')+
  `<button class="ttr${w?'':' on'}" data-id=""><b>不配戴</b><span>名字前面不顯示稱號</span><i>${w?'選擇':'目前'}</i></button>`;
 $('ttCount').textContent=`已解鎖 ${own.length} / ${PERM.length}`;
 for(const b of $('ttList').querySelectorAll('button[data-id]'))b.onclick=()=>{wear(b.dataset.id);openTitles();lobbyTitle();};
 $('titlesOv').hidden=false;
}
export function lobbyTitle(){const el=$('lbTitle');if(!el)return;const n=titleName(worn());el.textContent=n;el.hidden=!n;}

/* ---------- Google sign-in (only when the server has a Google client id) ---------- */
let gisP=null;
function gis(){return gisP||(gisP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=ok;s.onerror=no;document.head.appendChild(s);}));}
async function account(){
 const box=$('acct');if(!box)return;const c=await cfg();
 if(!c.ok||!c.gid){box.innerHTML=c.ok?'<p class="note">Google 登入還沒開通</p>':'';return;}
 if(TOKEN){box.innerHTML=`<p class="acct-in">已用 Google 登入${ACCT_NAME?`：<b translate="no">${esc(ACCT_NAME)}</b>`:''} · 進度會存到雲端</p><button id="acctOut" class="big alt">登出</button>`;$('acctOut').onclick=signOut;return;}
 box.innerHTML='<p class="note">用 Google 登入：換電腦、手機也能接著玩，排行榜成績也跟著你</p><div id="gBtn"></div>';signBox($('gBtn'),box);
}
/* Google's own button, in this box */
export async function signBox(at,box=at){const c=await cfg();if(!c.ok||!c.gid)return;
 try{await gis();google.accounts.id.initialize({client_id:c.gid,callback:onCred,auto_select:true});google.accounts.id.renderButton(at,{theme:'filled_black',size:'large',text:'signin_with',locale:LANG.en?'en':'zh-TW'});}
 catch(e){box.innerHTML='<p class="note">Google 登入載入失敗，等一下再試</p>';}}
/* Google's token ends after an hour, the server's own pass lasts the evening */
const keep=j=>{if(j&&typeof j.s==='string'&&TOKEN){TOKEN=j.s;try{sessionStorage.setItem('ps2_gt',TOKEN);}catch(e){}}};
let ACCT_NAME='';
async function onCred(resp){
 TOKEN=resp.credential;try{sessionStorage.setItem('ps2_gt',TOKEN);}catch(e){}
 try{const r=await fetch('api/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:TOKEN})});if(r.status===401){TOKEN=null;toast('登入失敗，再試一次');return;}if(!r.ok)throw 0;
  const j=await r.json();keep(j);ACCT_NAME=j.name||'';/* the name in the Google account stays here: the boards show only the nickname somebody chose */
  if(ADM)toast('已登入。管理員模式的進度不會存到雲端',3000);
  else if(j.save&&replaceSave(j.save)){toast('已載入雲端進度',3000);setTimeout(()=>location.reload(),900);}
  else{await upload();toast('已登入，這台的進度存到雲端了',3000);}}catch(e){toast('連不上伺服器');}
 account();hello();
}
async function upload(){if(!TOKEN||ADM)return;/* everything unlocked is not what you earned: it never replaces your own save */try{const r=await fetch('api/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:TOKEN,save:SAVE})});if(r.ok)keep(await r.json());}catch(e){}}
function signOut(){TOKEN=null;ACCT_NAME='';try{sessionStorage.removeItem('ps2_gt');google.accounts.id.disableAutoSelect();}catch(e){}account();toast('已登出');hello();}

export function initBoards(o){
 toast=o.toast||toast;
 try{const t=sessionStorage.getItem('ps2_gt');if(t)TOKEN=t;}catch(e){}
 $('navLb').onclick=openBoards;$('navTitle').onclick=openTitles;
 $('lbX').onclick=()=>{$('boards').hidden=true;clearInterval(timer);};
 $('ttX').onclick=()=>{$('titlesOv').hidden=true;};
 for(const b of document.querySelectorAll('#lbTabs button'))b.onclick=()=>{tab=b.dataset.t;for(const x of document.querySelectorAll('#lbTabs button'))x.classList.toggle('on',x===b);draw();};
 lobbyTitle();
 if(TOKEN)fetch('api/save',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:TOKEN})}).then(r=>r.ok?r.json():r.status===401?null:{}).then(j=>{if(!j)TOKEN=null;else{keep(j);ACCT_NAME=j.name||'';}}).catch(()=>{});
}
