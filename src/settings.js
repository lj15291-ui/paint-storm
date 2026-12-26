/* settings: one saved object the game reads (G.S), and the panel that edits it. Everything takes effect at once except
   graphics quality, which reloads the page. */
import {G} from './game.js';
import {mouse,releaseAll} from './input.js';
import {ACTS,setBinds,binds,rebind,canUse,label,codeOf,paintKeys} from './binds.js';
import {setVolume,setAmbience} from './sound.js';
import {setLang,LANG} from './lang.js';

const KEY='ps2_set',VER='5.3.1',BUILD='12-26 20:10';
export const S={lang:0,nick:'',sens:1,inv:false,adsm:0,assist:false,af:0,bright:1,fov:75,recoil:1,shake:true,lh:0,keys:{},ff:true,sfx:.8,tbs:1,tbo:.85,fire2:true,tbl:{},touchInit:false,lobg:0,radar:true,gog:true,fps:false,amb:.7};
const $=id=>document.getElementById(id);
const DEF={...S};
function load(){
 try{const j=JSON.parse(localStorage.getItem(KEY)||'{}');if(j&&typeof j==='object'&&!Array.isArray(j))Object.assign(S,j);}catch(e){}
 try{const old=localStorage.getItem('ps2_sens');if(old&&!localStorage.getItem(KEY))S.sens=+old||1;}catch(e){}
 try{if(!S.nick)S.nick=localStorage.getItem('ps2_name')||'';}catch(e){}
 /* whatever was stored, every setting ends up as something its control could have set (a wrong number here could black out the picture) */
 for(const r of ROWS){const k=r.k;if(!k||!(k in DEF))continue;const v=S[k];
  if(r.type==='range')S[k]=typeof v==='number'&&isFinite(v)?Math.max(r.min,Math.min(r.max,v)):DEF[k];
  else if(r.type==='check')S[k]=typeof v==='boolean'?v:DEF[k];
  else if(r.type==='seg')S[k]=r.opts.some(o=>o[0]===v)?v:DEF[k];
  else if(r.type==='text')S[k]=typeof v==='string'?v.replace(/[<>&"'`\\]/g,'').trim().slice(0,r.max):DEF[k];}
 setBinds(S.keys);S.keys=binds();S.ff=S.ff!==false;/* the player's own keys; friendly fire in the rooms they open */
 if(!S.tbl||typeof S.tbl!=='object'||Array.isArray(S.tbl))S.tbl={};
 for(const k of Object.keys(S.tbl)){const q=S.tbl[k];if(!q||typeof q!=='object'||Object.values(q).some(x=>typeof x==='number'&&!isFinite(x)||typeof x==='string'))delete S.tbl[k];}
}
export function saveSettings(){save();}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S));localStorage.setItem('ps2_name',S.nick);}catch(e){}}
let R=null;
/* push the values to where they act */
function apply(){
 G.S=S;G.saveS=save;G.sens=S.sens;
 mouse.adsToggle=S.adsm===1;if(!mouse.adsToggle)mouse.ads=false;
 if(R)R.toneMappingExposure=S.bright;
 setVolume(S.sfx);setAmbience(S.amb);
}

/* the rows of the panel */
const ROWS=[
 {k:'lang',t:'語言 Language',type:'seg',opts:[[0,'中文'],[1,'English']],ic:'lang'},
 {h:'玩家'},
 {k:'nick',t:'暱稱',type:'text',ph:'連線時大家看到的名字',max:12},
 {h:'操作'},
 {k:'sens',t:'靈敏度',type:'range',min:.3,max:2.5,step:.05,fmt:v=>v.toFixed(2)+'x'},
 {k:'inv',t:'反轉上下',type:'check'},
 {k:'adsm',t:'瞄準方式',type:'seg',opts:[[0,'按住'],[1,'點一下切換']]},
 {k:'lh',t:'拿槍的手',type:'seg',opts:[[0,'右手'],[1,'左手']],note:'比賽中按 {hand} 也能換手'},
 {k:'assist',t:'自動瞄準',type:'check',note:'準星靠近對手時放慢、輕輕吸過去'},
 {k:'af',t:'自動開火',type:'seg',opts:[[0,'關'],[1,'瞄準時'],[2,'一直']],note:'準星對到對手時自己開槍'},
 {h:'鍵位',pc:1},
 {type:'keys'},
 {h:'觸控按鍵',touch:1},
 {k:'tbs',t:'按鍵大小',type:'range',min:.6,max:1.6,step:.05,fmt:v=>Math.round(v*100)+'%',touch:1},
 {k:'tbo',t:'按鍵透明度',type:'range',min:.25,max:1,step:.05,fmt:v=>Math.round(v*100)+'%',touch:1},
 {k:'fire2',t:'第二個射擊鍵',type:'check',touch:1,note:'左上角再多一個，位置可以自己拖'},
 {k:'tbed',t:'按鍵位置',type:'tbed',touch:1},
 {h:'畫面'},
 {k:'q',t:'畫質',type:'qual'},
 {k:'bright',t:'亮度',type:'range',min:.6,max:1.6,step:.05,fmt:v=>v.toFixed(2)},
 {k:'fov',t:'視角',type:'range',min:60,max:100,step:1,fmt:v=>v+'°'},
 {k:'recoil',t:'後座力',type:'range',min:0,max:2,step:.1,fmt:v=>v.toFixed(1)+'x',note:'開槍時畫面上跳的幅度'},
 {k:'shake',t:'畫面震動',type:'check',note:'被打中時畫面晃動'},
 {k:'radar',t:'雷達',type:'check'},
 {k:'gog',t:'護目鏡沾漆',type:'check',note:'被打中時畫面邊緣沾到漆'},
 {k:'fps',t:'顯示幀數',type:'check'},
 {k:'lobg',t:'大廳背景',type:'seg',opts:[[0,'準備室'],[1,'球場入口']]},
 {k:'fs',t:'全螢幕',type:'fs'},
 {h:'聲音'},
 {k:'sfx',t:'音效',type:'range',min:0,max:1,step:.05,fmt:v=>Math.round(v*100)+'%'},
 {k:'amb',t:'環境音',type:'range',min:0,max:1,step:.05,fmt:v=>Math.round(v*100)+'%'},
 {h:'管理員'},
 {type:'adm'},
 {h:'關於'},
 {type:'about'}
];
function row(r,qname){
 const tc=r.touch?' t-only':r.pc?' k-only':'';
 if(r.h)return `<div class="st-h${tc}">${r.h}</div>`;
 if(r.type==='adm')return '<div id="s_adm" class="adm"></div>';/* admin.js */
 if(r.type==='about')return `<div class="st-about"><b>漆彈風暴 Paint Storm</b> · v${VER} · ${BUILD}<br>3D 模型：作者購買授權與自製 · 3D 引擎：three.js（MIT 授權）<br>音效全部用程式即時合成。<span id="s_priv" hidden><br>遊戲會記下暱稱、比賽成績和這個瀏覽器的隨機代號，給排行榜和管理用。<a href="privacy.html" target="_blank" rel="noopener">隱私權說明</a></span></div>`;
 if(r.type==='keys')return `<div class="st-keys k-only" id="s_keys">${ACTS.map(a=>`<button type="button" data-a="${a.id}"><span>${a.t}</span><kbd></kbd></button>`).join('')}</div><div class="st-kf k-only"><small id="s_keysN"></small><button type="button" class="st-btn" id="s_keysR">恢復預設</button></div>`;
 const n=!r.note?'':r.note.includes('{')?`<small data-kt="${r.note}"></small>`:`<small>${r.note}</small>`;
 const lab=`<span class="st-l">${r.ic?`<span><i class="ic ${r.ic}"></i>${r.t}</span>`:r.t}${n}</span>`;
 if(r.type==='tbed')return `<div class="st-r${tc}">${lab}<button class="st-btn" id="s_tbed">調整</button></div>`;
 if(r.type==='range')return `<label class="st-r${tc}">${lab}<input type="range" id="s_${r.k}" min="${r.min}" max="${r.max}" step="${r.step}"><output id="o_${r.k}"></output></label>`;
 if(r.type==='check')return `<label class="st-r${tc}">${lab}<span class="st-sw"><input type="checkbox" id="s_${r.k}"><i></i></span></label>`;
 if(r.type==='text')return `<label class="st-r">${lab}<input type="text" id="s_${r.k}" maxlength="${r.max}" placeholder="${r.ph}"></label>`;
 if(r.type==='seg')return `<div class="st-r">${lab}<div class="st-seg" id="s_${r.k}"${r.k==='lang'?' translate="no"':''}>${r.opts.map(([v,t])=>`<button data-v="${v}">${t}</button>`).join('')}</div></div>`;
 if(r.type==='qual')return `<div class="st-r">${lab}<div class="st-seg" id="s_q">${[['low','低'],['mid','中'],['high','高']].map(([v,t])=>`<button data-v="${v}" class="${v===qname?'on':''}">${t}</button>`).join('')}</div></div>`;
 if(r.type==='fs')return `<div class="st-r">${lab}<button class="st-btn" id="s_fs">進入全螢幕</button></div>`;
 return '';
}
export function initSettings({renderer,qname,onQuality}){
 R=renderer;load();apply();
 $('setBody').innerHTML=ROWS.map(r=>row(r,qname)).join('');
 keysPanel($('s_keys'));paintKeys();
 for(const r of ROWS){if(!r.k)continue;const el=$('s_'+r.k);if(!el)continue;
  if(r.type==='range'){const out=$('o_'+r.k),show=()=>{out.textContent=r.fmt(+el.value);};el.value=S[r.k];show();el.oninput=()=>{S[r.k]=+el.value;show();apply();save();dispatchEvent(new Event('ps2set'));};}
  else if(r.type==='tbed'){el.onclick=()=>{$('settings').hidden=true;dispatchEvent(new Event('ps2tbedit'));};}
  else if(r.type==='check'){el.checked=!!S[r.k];el.onchange=()=>{S[r.k]=el.checked;apply();save();dispatchEvent(new Event('ps2set'));};}
  else if(r.type==='text'){el.value=S[r.k]||'';el.oninput=()=>{S[r.k]=el.value.trim().slice(0,r.max);save();};}
  else if(r.type==='seg'){const paint=()=>{for(const b of el.children)b.classList.toggle('on',+b.dataset.v===S[r.k]);};paint();el.onclick=e=>{const b=e.target.closest('button');if(!b)return;S[r.k]=+b.dataset.v;paint();apply();save();if(r.k==='lang'&&LANG.en!==(S.lang===1))setLang(S.lang===1).catch(()=>{});};}
  else if(r.type==='qual'){el.onclick=e=>{const b=e.target.closest('button');if(!b)return;for(const q of el.children)q.classList.toggle('on',q===b);onQuality(b.dataset.v);};}
  else if(r.type==='fs'){const lbl=()=>{el.textContent=document.fullscreenElement?'離開全螢幕':'進入全螢幕';};lbl();document.addEventListener('fullscreenchange',lbl);
   el.onclick=()=>{try{if(document.fullscreenElement)document.exitFullscreen();else{const p=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen();if(p&&p.catch)p.catch(()=>{el.textContent='這裡不能全螢幕';});}}catch(e){el.textContent='這裡不能全螢幕';}};}
 }
}
/* 鍵位: press a cell, then the key or mouse button it should have. A key that another action has: the two change places */
function keysPanel(el){
 const nt=$('s_keysN'),rs=$('s_keysR');let on=null,eat=false,hush=false;/* on: the cell that waits for its key */
 const paint=()=>{for(const b of el.children){const id=b.dataset.a,k=b.lastElementChild,t=b===on?'按一個鍵…':label(codeOf(id));if(k._t!==t)k.textContent=k._t=t;b.classList.toggle('on',b===on);b.classList.toggle('own',id in S.keys);}rs.disabled=!Object.keys(S.keys).length;};
 const say=t=>{nt.textContent=t||'點一格，再按你想用的鍵，滑鼠鍵也可以。';};
 const end=()=>{on=null;paint();say();};
 const keep=()=>{S.keys=binds();save();releaseAll();paintKeys();};
 const take=c=>{if(!canUse(c)){say('這個鍵瀏覽器自己要用，請換一個。');return;}
  const id=on.dataset.a,o=rebind(id,c);keep();end();if(o)say(`${label(c)} 本來是「${o.t}」，兩個互換了。`);else if(/^Control/.test(c)&&!/Mac/.test(navigator.platform||''))say('小心：按著 Ctrl 再按 W，瀏覽器會關掉分頁。');};
 addEventListener('keydown',e=>{if(!on)return;e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return;if(e.code==='Escape')end();else take(e.code);},true);
 /* the left button counts on the cell itself; anywhere else it is an ordinary click */
 addEventListener('mousedown',e=>{eat=hush=false;if(!on)return;if(e.button===0&&!on.contains(e.target)){end();return;}
  e.preventDefault();e.stopImmediatePropagation();if(e.button===0)eat=true;else hush=true;take('Mouse'+e.button);},true);
 /* the button just taken does not also open a menu or leave the page */
 for(const q of ['contextmenu','auxclick','mouseup'])addEventListener(q,e=>{if(hush&&(q!=='mouseup'||e.button>2))e.preventDefault();},true);
 el.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(eat){eat=false;return;}if(!b)return;on=b;b.blur();paint();say('按一個鍵，或在這一格按滑鼠鍵。Esc 取消。');});
 rs.onclick=()=>{setBinds({});keep();end();say('全部改回原本的鍵了。');};
 end();
}
export function settingsOpen(){const n=$('s_nick');if(n)n.value=S.nick||'';const h=$('s_lh');if(h)for(const b of h.children)b.classList.toggle('on',+b.dataset.v===S.lh);/* Q may have changed it */}
