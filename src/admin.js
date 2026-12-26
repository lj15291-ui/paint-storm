/* the two passwords in the settings and what they open; saying hello to the game's server now and then; the page somebody sees who has been
   banned. The passwords are checked by the server (server.js, "the two passwords") and are nowhere in these files: all that is kept here is the
   signed pass the server gives for a right one */
import {sawBefore} from './sorry.js';
import {ADM,SAVE,GUNS,ARMORS,LOOKS,persist,PREVIEW} from './meta.js';
import {SKINS,CHARMS} from './cosmetics.js';
import {OUTFITS} from './outfit.js';
import {PERM} from './titles.js';
import {S as SET} from './settings.js';
import {G} from './game.js';
import {SEASONS,season} from './seasons.js';
import {cfg,ident,setMe,signBox,signedIn} from './boards.js';

const $=id=>document.getElementById(id);
let H={toast(){},toLobby(){},busy:()=>false};
const read=(st,k)=>{try{const t=JSON.parse(st().getItem(k)||'null');return t&&typeof t.t==='string'&&t.e>Date.now()?t.t:null;}catch(e){return null;}};
const LS=()=>localStorage,SS=()=>sessionStorage;
/* the admin pass lasts 30 days in this browser; the creator's pass only as long as this tab (12 hours at most) */
export const admPass=()=>read(LS,'ps2_adm'),deskPass=()=>read(SS,'ps2_desk');
const drop=(st,k)=>{try{st().removeItem(k);}catch(e){}};
export function lockDesk(){drop(SS,'ps2_desk');paint();}

/* everything open: all goods, titles, story missions, plenty of coins and snowflakes. This goes into the mode's own save (meta.js) */
export function openAll(){
 const ids=L=>L.map(x=>x.id),o=SAVE.own,add=(k,L)=>{o[k]=[...new Set([...(o[k]||[]),...L])];};
 add('gun',ids(GUNS));add('arm',ids(ARMORS));add('skin',ids(SKINS));add('charm',ids(CHARMS));add('outfit',ids(OUTFITS));add('look',['none',...ids(LOOKS)]);
 SAVE.titles=[...new Set([...(SAVE.titles||[]),...ids(PERM)])];SAVE.coins=Math.max(SAVE.coins,999999);SAVE.sea=SAVE.sea||{};SAVE.sea.n=Math.max(SAVE.sea.n||0,9999);SAVE.sea.s=(season()||{}).id||SAVE.sea.s;
 SAVE.st2={c:5,s:SAVE.st2&&SAVE.st2.s||[]};SAVE.story={...SAVE.story,c:9};persist();
}

/* ---------- the panel in the settings ---------- */
const ERR={off:'伺服器上還沒設定這個密碼。',short:'伺服器上的密碼太短，至少要 8 個字。',same:'兩個密碼一樣，創作者密碼要改成別的。',wait:'試太多次了，過幾分鐘再試。',wrong:'密碼不對。',load:'伺服器剛醒來，等十秒再試。',admin:'管理員模式過期了，請先重新輸入管理員密碼。'};
async function send(r,p){
 let res;try{res=await fetch('api/pass',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({r,p,t:admPass()})});}catch(e){return {e:'net'};}
 try{return await res.json();}catch(e){return {e:'net'};}}
const form=(r,t,n)=>`<form class="st-r adm-f" data-r="${r}"><span class="st-l">${t}<small>${n}</small></span><span class="adm-in"><input type="password" maxlength="100" autocomplete="off" spellcheck="false" placeholder="輸入密碼" aria-label="${t}"><button class="st-btn">解鎖</button></span></form>`;
const line=(t,n,id,b)=>`<div class="st-r adm-f"><span class="st-l">${t}<small>${n}</small></span><span class="adm-in"><button type="button" class="st-btn" id="${id}">${b}</button></span></div>`;
function paint(){
 const el=$('s_adm'),chip=$('lbAdm'),dk=deskPass();
 if(chip){chip.hidden=!ADM;const t=dk?'後台':'管理員';if(chip._t!==t)chip.textContent=chip._t=t;chip.classList.toggle('dk',!!dk);}
 if(!el)return;
 el.innerHTML=!ADM?form('a','管理員密碼','輸入後，槍、造型、稱號和劇情全部解鎖')
  :(admPass()?line('管理員模式','全部解鎖了。關掉以後，你原本的進度會回來','admOff','關掉')+(dk?line('創作者後台','看數據、封禁玩家。關掉這個分頁就會自動鎖上','deskGo','打開後台'):form('c','創作者密碼','可以看後台數據、封禁玩家')):line('管理員模式','這個版本一直是全部解鎖的','admOff','')) ;
 /* any season can be looked at before its time */
 if(ADM){let v='';try{v=localStorage.getItem('ps2_sea')||PREVIEW;}catch(e){}el.insertAdjacentHTML('beforeend',`<div class="st-r adm-f"><span class="st-l">預覽主題季<small>提前看還沒開始的季節，只有你看得到</small></span><span class="adm-in"><select id="admSea" class="st-sel"><option value="date">照日期</option>${SEASONS.map(q=>`<option value="${q.id}"${q.id===v?' selected':''}>${q.n}</option>`).join('')}</select></span></div>`);
  $('admSea').onchange=e=>{try{e.target.value?localStorage.setItem('ps2_sea',e.target.value):localStorage.removeItem('ps2_sea');}catch(x){}location.reload();};}
 el.insertAdjacentHTML('beforeend','<p class="adm-n" role="status"></p>');
 if(ADM&&!admPass())$('admOff').remove();else if($('admOff'))$('admOff').onclick=()=>switchTo(null);
 if($('deskGo'))$('deskGo').onclick=openDesk;
 for(const f of el.querySelectorAll('form'))f.onsubmit=e=>{e.preventDefault();unlock(f);};
}
async function unlock(f){
 const r=f.dataset.r,i=f.querySelector('input'),b=f.querySelector('button'),n=$('s_adm').querySelector('.adm-n'),say=(t,bad)=>{n.textContent=t;n.classList.toggle('bad',!!bad);};
 if(b.disabled)return;if(!i.value.trim()){i.focus();return;}
 if(r==='a'&&H.busy()){say('請先回到大廳（離開房間）再輸入。',1);return;}
 b.disabled=true;say('檢查中…');const c=await cfg(),j=c.ok?await send(r,i.value):{e:'net'};b.disabled=false;
 if(!j.t){i.value='';say(ERR[j.e]||'這裡連不到伺服器，密碼要在遊戲網站上輸入。',1);if(j.e!=='net')i.focus();return;}
 i.value='';
 if(r==='a'){say('密碼正確，重新載入中…');switchTo(j);return;}
 try{sessionStorage.setItem('ps2_desk',JSON.stringify({t:j.t,e:j.e}));}catch(e){}
 paint();openDesk();
}
/* in and out of the mode: another save, so the page starts over */
function switchTo(j){try{if(j)localStorage.setItem('ps2_adm',JSON.stringify({t:j.t,e:j.e}));else localStorage.removeItem('ps2_adm');sessionStorage.setItem('ps2_say',j?'管理員模式開了：全部解鎖':'管理員模式關了，你原本的進度回來了');}catch(e){}if(!j)drop(SS,'ps2_desk');setTimeout(()=>location.reload(),j?500:50);}
export async function openDesk(){if(!MYH)hello();try{const m=await import('./desk.js');$('settings').hidden=true;m.showDesk({pass:deskPass,lock:lockDesk,toast:H.toast,me:()=>MYH});}catch(e){console.warn('desk',e);H.toast('後台載入失敗，再試一次');}}

/* ---------- hello ---------- */
let toldTr=0,MYH=null,last=-1e9,timer=0,banned=null;
export async function hello(){
 const c=await cfg();if(!c.ok)return;last=performance.now();let j=null;
 try{const r=await fetch('api/hi',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({...ident(),n:SET.nick,dv:document.body.classList.contains('touch')?'phone':'pc',md:G.state==='play'||G.state==='pause'?G.mode:'',mp:G.state==='play'||G.state==='pause'?G.map:'',adm:admPass()||undefined,dk:deskPass()||undefined})});if(!r.ok)return;j=await r.json();}catch(e){return;}
 if(j.me){MYH=j.me;setMe(j.me);}if(j.vet)sawBefore();if(j.tr&&j.tr.b>j.tr.of/2&&!toldTr){toldTr=1;setTimeout(()=>H.toast(`注意：伺服器這個月的流量已經用了 ${Math.round(j.tr.b/j.tr.of*100)}%`,9000),2500);}
 /* another password was set on the server since: back to the ordinary game */
 if(j.adm===false&&admPass()){drop(LS,'ps2_adm');drop(SS,'ps2_desk');try{sessionStorage.setItem('ps2_say','管理員密碼換過了，請重新輸入');}catch(e){}if(H.busy())paint();else location.reload();}
 showBan(j.ban||null);
}
/* every four minutes while the page is looked at; every minute for somebody who waits for a ban to end */
const beat=()=>{if(!document.hidden&&performance.now()-last>(banned?55e3:235e3))hello();};

/* ---------- banned ---------- */
const when=u=>{const d=new Date(u),p=n=>String(n).padStart(2,'0');return `${d.getMonth()+1} 月 ${d.getDate()} 日 ${p(d.getHours())}:${p(d.getMinutes())}`;};
export function showBan(b){
 const el=$('ban');if(!el)return;if(!b){if(banned){banned=null;el.hidden=true;H.toast('封禁解除了，歡迎回來');}return;}
 const first=!banned;banned=b;$('banT').textContent=b.u?`到 ${when(b.u)} 為止`:'永久封禁';const w=$('banW');w.hidden=!b.w;w.replaceChildren();if(b.w){const s=document.createElement('span'),t=document.createElement('b');s.textContent='原因：';t.textContent=b.w;t.translate=false;w.append(s,t);}
 el.hidden=false;if(first){try{document.exitPointerLock();}catch(e){}if(G.state!=='lobby')H.toLobby();const g=$('banG');g.hidden=true;/* somebody who shares the computer can play with an account of their own */
  cfg().then(c=>{if(!c.gid||b.g===1||signedIn())return;g.hidden=false;g.innerHTML='<p class="note">這台裝置被封了。如果不是你，可以登入自己的 Google 帳號來玩。</p><div></div>';signBox(g.lastElementChild);});}
}

export function initAdmin(o){
 H={...H,...o};paint();const chip=$('lbAdm');if(chip)chip.onclick=()=>{if(deskPass())openDesk();else{$('settings').hidden=false;$('s_adm').scrollIntoView({block:'center'});}};
 if($('banR'))$('banR').onclick=()=>hello();
 try{const s=sessionStorage.getItem('ps2_say');if(s){sessionStorage.removeItem('ps2_say');setTimeout(()=>H.toast(s,3500),900);}}catch(e){}
 /* on the game's own site: where it says what is kept about players */
 cfg().then(c=>{const e=$('s_priv');if(e)e.hidden=!c.ok;});
 setTimeout(hello,2500);clearInterval(timer);timer=setInterval(beat,2e4);document.addEventListener('visibilitychange',beat);
}
