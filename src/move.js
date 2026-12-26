/* while the server stood still people played on the copy of the game on GitHub, with a save of its own. From 1 January 2027 that copy
   offers to carry what was earned there to the first address, where it is added to the old save. The whole tally travels each time, and
   the save remembers how much of it has been added already, so carrying it twice adds nothing twice. */
import {SAVE,persist,GUNS,ARMORS,ADM} from './meta.js';
import {SKINS,CHARMS} from './cosmetics.js';
import {LOOKS} from './meta.js';
import {OUTFITS} from './outfit.js';
import {PERM} from './titles.js';
const $=id=>document.getElementById(id),HOME='https://paint-storm.onrender.com/',BACK=Date.UTC(2026,11,31,16),KEY='ps2_mv';
const LIST={gun:GUNS,arm:ARMORS,skin:SKINS,charm:CHARMS,look:LOOKS,outfit:OUTFITS},n=(v,hi)=>{v=Math.floor(+v);return Number.isFinite(v)?Math.max(0,Math.min(hi,v)):0;};
const b64=s=>btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),un=s=>new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
/* what goes along */
export function parcel(){let id='';try{id=localStorage.getItem('ps2_mvid')||'';if(!id){id=Math.random().toString(36).slice(2,12);localStorage.setItem('ps2_mvid',id);}}catch(e){id='x';}
 return {id,c:Math.max(0,SAVE.coins-300),o:SAVE.own,t:SAVE.titles||[],s:SAVE.st,f:SAVE.sea&&SAVE.sea.n|0,s2:SAVE.st2,t0:SAVE.t0};}
export const moveLink=()=>HOME+'#move='+b64(JSON.stringify(parcel()));
/* what is new in a parcel goes into this save; says how much that was */
export function unpack(p){if(!p||typeof p!=='object'||typeof p.id!=='string'||!/^[a-z0-9]{1,16}$/.test(p.id))return null;
 const M=SAVE.mv&&typeof SAVE.mv==='object'&&!Array.isArray(SAVE.mv)?SAVE.mv:SAVE.mv={},was=M[p.id]||{},now={c:n(p.c,20000),f:n(p.f,2000)},r={c:0,f:0,i:0};const s=p.s&&typeof p.s==='object'?p.s:{};for(const k of ['m','w','k','h'])now[k]=n(s[k],20000);
 const d=k=>Math.max(0,now[k]-n(was[k],1e6));r.c=d('c');r.f=d('f');SAVE.coins+=r.c;for(const k of ['m','w','k','h'])SAVE.st[k]=(SAVE.st[k]|0)+d(k);
 if(r.f){SAVE.sea=SAVE.sea||{};SAVE.sea.n=(SAVE.sea.n|0)+r.f;}
 for(const k in LIST){const L=p.o&&Array.isArray(p.o[k])?p.o[k]:[],own=SAVE.own[k]||(SAVE.own[k]=['none']);for(const x of L)if(!own.includes(x)&&LIST[k].some(q=>q.id===x)){own.push(x);r.i++;}}
 for(const x of Array.isArray(p.t)?p.t:[])if(PERM.some(q=>q.id===x)&&!SAVE.titles.includes(x)){SAVE.titles.push(x);r.i++;}
 {const q=p.s2;if(q&&typeof q==='object'){SAVE.st2.c=Math.max(SAVE.st2.c|0,n(q.c,6));const a=Array.isArray(q.s)?q.s:[];for(let i=0;i<Math.min(6,a.length);i++)SAVE.st2.s[i]=Math.max(SAVE.st2.s[i]|0,n(a[i],3));}}
 const t0=n(p.t0,4e12);if(t0)SAVE.t0=Math.min(SAVE.t0||4e12,t0);for(const k in now)now[k]=Math.max(now[k],n(was[k],1e6));M[p.id]=now;const K=Object.keys(M);if(K.length>6)delete M[K[0]];persist();return r;}
/* arriving: the parcel is in the address. It is kept, because signing in with Google may bring another save in, and then it is added to that one */
export function arrive(){if(ADM)return null;let p=null;const m=/^#move=([\w-]{10,60000})$/.exec(location.hash);
 try{if(m){p=JSON.parse(un(m[1]));localStorage.setItem(KEY,JSON.stringify(p));history.replaceState(null,'',location.pathname+location.search);}else p=JSON.parse(localStorage.getItem(KEY)||'null');}catch(e){p=null;}
 return p?{r:unpack(p),fresh:!!m}:null;}
/* leaving: once a day, from the day the server is back, and only when there is something to carry */
export function offerMove(){if(ADM||!/github\.io$/i.test(location.hostname)||Date.now()<BACK)return false;const day=new Date().toISOString().slice(0,10);
 try{if(localStorage.getItem('ps2_mvday')===day)return false;localStorage.setItem('ps2_mvday',day);}catch(e){return false;}
 if(!(SAVE.st.m>0||SAVE.coins>300))return false;$('mvGo').href=moveLink();$('move').hidden=false;return true;}
export function initMove(toast){$('mvNo').onclick=()=>{$('move').hidden=true;};const a=arrive();if(!a||!a.r)return;const r=a.r;
 if(r.c||r.f||r.i)setTimeout(()=>toast(`進度搬回來了：金幣 +${r.c}${r.f?` · 雪花 +${r.f}`:''}${r.i?` · 物品和稱號 +${r.i}`:''}`,6000),1200);else if(a.fresh)setTimeout(()=>toast('這些進度已經搬回來過了',4000),1200);}
