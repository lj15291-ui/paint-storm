/* online play with friends. The host's browser runs the match (bots, hits, rounds, flags); the players' browsers talk to it
   directly (p2p.js). Each friend takes over a bot's place: their browser moves their own player and sends where they are and the
   shots they fire; the host fires those shots for real, decides every hit, and sends everyone the state 20 times a second
   with the shots, hits, outs and round events since the last one. */
import * as THREE from 'three';
import {titleName,worn} from './titles.js';
import {G,HOOK,MODES,countdown,mvp,showPing,obeyPing,spawn,msg,feed,bodyOf,dab,newRound,stepPlayer,stepFlags,hud,bot,flashDmg,hitMarker,finish,css,playerKill,playerDied,teamKill,clutchCheck,roundStats,newStats,turned,saved} from './game.js';
import {startDye,stepDye,changeSide,dyeResult} from './dye.js';
import {fire,updatePaint,resetPaint,setBallSize,setWind,WIND,TEAM_COL} from './paint.js';
import {clearHud} from './hudx.js';
import {FEST,fest,festStart,festStep,festLoad} from './fest.js';
import {freeze,stepSnow,thaw,clearSnow,SNOW_COL} from './snow.js';
import {sfx} from './sound.js';
import {gunShot} from './gunfx.js';
import {RL} from './reload.js';
import {loadModel,loadLight} from './assets.js';
import {gear,ARMORS,GUNS,LOOKS,dressed,balNo,FXOF} from './meta.js';
import {SKINS,CHARMS} from './cosmetics.js';
import {OUTFITS} from './outfit.js';
import {MAPS,HX,HZ} from './world.js';
import {S,saveSettings} from './settings.js';
import {NAME} from './lang.js';
import {ident} from './boards.js';
import {deskPass,showBan} from './admin.js';
import {P2P,openRoom,joinRoom} from './p2p.js';

const $=id=>document.getElementById(id);
const OK_MODES=['dye','elim','ctf','arcade','snow',...Object.keys(FEST)];
export const NET={names:{},on:false,role:null,id:-1,ws:null,code:'',peers:[],loads:{},name:'',slots:[0,'ai','ai','ai','ai','ai','ai','ai','ai','ai'],sel:-1,ff:true,gs:{},fx:[],ev:[],tickAt:0,sendAt:0,busy:false,snap:null,shots:[],me:-1,inMatch:false};
const host=()=>NET.on&&NET.role==='host',guest=()=>NET.on&&NET.role==='guest';
/* friendly fire: the host switches it for the whole room (and the game remembers it for the next one) */
const ffOn=()=>host()?S.ff:NET.ff;
const r2=v=>Math.round(v*100)/100,r3=v=>Math.round(v*1000)/1000;
let UI={};
/* someone else's shot with a marker that has effects of its own */
const lookShot=(f,b,o,d)=>{const x=b&&f.s&&f.s.gun&&FXOF[f.s.gun.userData.model];if(!x)return;b.fx=x;gunShot(x,f.s.gun,o,d,false,{x:f.vx||0,z:f.vz||0});sfx.gunfx(x,o);};

/* ---------- nothing from outside is taken as it comes ----------
   anybody's browser can send anything into a room: every message is checked and brought into range before the game uses it */
const nm=(s,n=12)=>String(s==null||typeof s==='object'?'':s).replace(/[<>&"'`\\\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/g,'').trim().slice(0,n);
const num=(v,lo,hi,d=0)=>{v=typeof v==='number'?v:NaN;return Number.isFinite(v)?v<lo?lo:v>hi?hi:v:d;},arr=v=>Array.isArray(v)?v:[],idOf=(v,n=99)=>Number.isInteger(v)&&v>=0&&v<n?v:-1;
/* a line for the feed: plain words, with only the game's own bold names and badges let through */
const plain=(h,n=400)=>String(h==null?'':h).slice(0,n).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
 .replace(/&amp;(lt|gt|amp|quot|#39);/g,'&$1;').replace(/&lt;(b|small|span)( style=&quot;color:(#[0-9a-f]{3,8}|rgba?\([\d., ]+\))&quot;)?&gt;/gi,(m,t,s,c)=>c?`<${t} style="color:${c}">`:`<${t}>`).replace(/&lt;\/(b|small|span|i)&gt;/gi,'</$1>').replace(/&lt;i class=&quot;([a-z0-9 ]{1,24})&quot;&gt;/gi,'<i class="$1">');
const hue=c=>typeof c==='string'&&/^#[0-9a-f]{3,8}$/i.test(c)?c:null;
/* what somebody wears: only things that exist; what a vest does comes from the game's own list */
function kit(d){d=d&&typeof d==='object'?d:{};let g=GUNS.find(q=>q.model===d.gun);if(!g){const l=LOOKS.find(q=>q.model===d.gun);if(l)g=dressed(GUNS.find(q=>q.id===l.gun),l.id);}g=g||GUNS[0];
 const a=ARMORS.find(q=>q.model===d.arm)||ARMORS[0],has=(L,id)=>L.some(q=>q.id===id)?id:'none';
 return {name:nm(d.name),title:nm(d.title,10),gun:g.model,gripL:g.gripL||null,arm:a.model,plates:a.plates||0,dmg:a.dmg||1,sk:has(SKINS,d.sk),ch:has(CHARMS,d.ch),of:has(OUTFITS,d.of)};}
/* a friend's own place and look, 30 times a second */
const spot=d=>({x:num(d.x,-HX,HX),y:num(d.y,0,3),z:num(d.z,-HZ,HZ),yaw:num(d.yaw,-1e6,1e6),pitch:num(d.pitch,-1.6,1.6),cr:num(d.cr,0,1),vx:num(d.vx,-12,12),vz:num(d.vz,-12,12),ad:d.ad?1:0,sl:d.sl?1:0,lh:d.lh?1:0,rl:num(d.rl,0,4),rf:num(d.rf,0,1)});
/* everybody's state from the host */
function okSnap(s){if(!Array.isArray(s.f)||s.f.length>60)return null;
 const f=s.f.map(a=>{a=arr(a);return [num(a[0],-HX,HX),num(a[1],0,4),num(a[2],-HZ,HZ),num(a[3],-1e6,1e6),num(a[4],-1.6,1.6),num(a[5],0,1),num(a[6],-12,12),num(a[7],-12,12),a[8]?1:0,a[9]?1:0,num(a[10],0,4),num(a[11],0,1),a[12]?1:0,num(a[13],-1,99,-1),a[14]?1:0,num(a[15],0,100,100),a[16]?1:0,num(a[17],0,999)|0,num(a[18],0,99999)];});
 const fl=Array.isArray(s.fl)?s.fl.slice(0,2).map(a=>{a=arr(a);return [num(a[0],0,2),idOf(a[1],f.length),num(a[2],-HX,HX),num(a[3],-HZ,HZ)];}):null,sc=arr(s.sc);
 return {f,fl,xf:s.xf&&typeof s.xf==='object'?s.xf:null,cw:idOf(s.cw,f.length),tm:num(s.tm,0,9999),sc:[num(sc[0],0,9999),num(sc[1],0,9999)],rd:num(s.rd,1,99,1),it:num(s.it,0,30),cd:s.cd==null?null:num(s.cd,0,9),fx:arr(s.fx).slice(0,120).filter(x=>Array.isArray(x)&&x.slice(0,7).every(Number.isFinite)),ev:arr(s.ev).slice(0,160).filter(e=>e&&typeof e==='object')};}

/* ---------- connection ---------- */
/* everywhere but in the preview, which is not allowed to reach anybody */
const onServer=()=>!!location.host&&!/claude|anthropic|usercontent|localhost:87/i.test(location.host);
/* the game's own server: the page's own address, or the known one when the page is the copy on GitHub */
P2P.relay=!onServer()?null:/github\.io$/i.test(location.host)?'wss://paint-storm.onrender.com':(location.protocol==='https:'?'wss://':'ws://')+location.host;
function send(d,to){if(NET.ws&&NET.ws.readyState===1)NET.ws.send({t:'msg',to:to===undefined?'all':to,d});}
function hook(ws){NET.ws=ws;ws.onmessage=onMsg;ws.onclose=()=>{if(NET.ws===ws)leave(true);};}
export function leave(remote){
 const was=NET.on,playing=NET.inMatch;
 try{if(NET.ws){const w=NET.ws;NET.ws=null;w.onclose=null;w.close();}}catch(e){}
 Object.assign(NET,{on:false,role:null,id:-1,code:'',peers:[],loads:{},gs:{},snap:null,me:-1,names:{},slots:[0,'ai','ai','ai','ai','ai','ai','ai','ai','ai'],sel:-1});
 matchDone();
 if(was&&remote){UI.toast&&UI.toast('連線中斷了');if(playing&&(G.state==='play'||G.state==='pause'))UI.toLobby&&UI.toLobby();}
 info();
}
function onMsg(e){
 const m=e.obj;if(!m||typeof m!=='object')return;
 if(m.t==='created'){Object.assign(NET,{on:true,role:'host',id:0,code:m.code,peers:[0]});note('');info();}
 else if(m.t==='joined'){Object.assign(NET,{on:true,role:'guest',id:m.id,code:m.code,peers:m.peers});note('');info();sendLoad();}
 else if(m.t==='peer+'){if(!NET.peers.includes(m.id))NET.peers.push(m.id);info();shareCfg();}
 else if(m.t==='peer-'){NET.peers=NET.peers.filter(i=>i!==m.id);delete NET.loads[m.id];info();shareCfg();
  if(host()){const f=G.fighters.find(x=>x.net===m.id);if(f){f.net=null;feed(`<b style="color:${css(f.team)}">${f.name}</b> 離線了，由電腦接手`,'#ddd');}}}
 else if(m.t==='closed')leave(true);
 else if(m.t==='error'&&m.m==='ban'){leave(true);note('你被封禁了，不能連線');showBan({u:+m.u||0,w:String(m.w||'').slice(0,60)});}
 else if(m.t==='error')note(m.m==='no_room'?'找不到這個房間碼：請確認房主還開著遊戲，4 個字母沒打錯':m.m==='full'?'房間滿了（最多 10 人）':m.m==='busy'?'伺服器太忙了，等一下再試':m.m==='slow'?'按太快了，等一秒再試':'出錯了，請再試一次');
 else if(m.t==='msg'&&m.d&&typeof m.d==='object'){try{recv(m.from,m.d);}catch(x){console.warn('message',x);}}/* one bad message never stops the match */
}
/* what I look like: marker and armour, so everyone sees the right ones */
function sendLoad(){if(!guest())return;const g=gear();send({t:'load',name:NET.name||'',title:titleName(worn()),gun:g.gun.model,gripL:g.gun.gripL||null,arm:g.arm.model,plates:g.arm.plates||0,dmg:g.arm.dmg||1,sk:g.skin,ch:g.charm,of:g.fit},'host');}
function recv(from,d){
 if(host()){
  if(d.t==='load'){const n=performance.now(),t=NET.lt||(NET.lt={});if(n-(t[from]||-1e9)<400)return;t[from]=n;const k=NET.loads[from]=kit(d);loadLight(k.gun).catch(()=>{});loadModel(k.arm).catch(()=>{});info();shareCfg();}
  else if(d.t==='st'){NET.gs[from]=spot(d);for(const s of arr(d.fx).slice(0,12))if(Array.isArray(s)&&s.slice(0,6).every(Number.isFinite))shotFrom(from,s);if(d.pg&&typeof d.pg==='object')friendPing(from,d.pg);}
  return;
 }
 if(from!==0)return;/* only the host tells what happens */
 if(d.t==='cfg'){NET.ff=d.ff!==0;if(Array.isArray(d.slots)&&d.slots.length===10)NET.slots=d.slots.map(v=>v==='ai'||v===null?v:idOf(v,10)>=0?v:'ai');NET.names={};if(d.names&&typeof d.names==='object')for(let i=0;i<10;i++)if(d.names[i])NET.names[i]=nm(d.names[i]);info();}
 else if(d.t==='start')guestStart(d);
 else if(d.t==='s'){const s=okSnap(d);if(s)onSnap(s);}
 else if(d.t==='lobby'){if(NET.inMatch){matchDone();UI.toLobby&&UI.toLobby();}}
}

/* ---------- host ---------- */
/* the room's settings and everyone's names, to every friend */
function shareCfg(){if(!host())return;fixSlots();const names={0:nm(NET.name)||'房主'};for(const id of NET.peers)if(id)names[id]=(NET.loads[id]||{}).name||'朋友 '+id;NET.names=names;send({t:'cfg',slots:NET.slots,names,ff:S.ff?1:0});info();}
/* the slot board: 10 places, 0-4 red, 5-9 blue. A place holds a player (room id, 0 = host), 'ai' (a computer player) or
   null (left empty). Everyone in the room has exactly one place; people who left give theirs back to the computer. */
function fixSlots(){const S=NET.slots;
 for(let i=0;i<10;i++)if(typeof S[i]==='number'&&!NET.peers.includes(S[i]))S[i]='ai';
 for(const id of NET.peers)if(!S.includes(id)){let i=S.findIndex((v,k)=>k<5&&typeof v!=='number');if(i<0)i=S.findIndex(v=>typeof v!=='number');if(i>=0)S[i]=id;}}
const humansOn=t=>NET.slots.slice(t*5,t*5+5).filter(v=>typeof v==='number').length;
/* friends on both sides = a friendly match: no coins, titles or leaderboard */
const friendly=()=>humansOn(0)>0&&humansOn(1)>0;
/* before 開戰: everyone's marker and armour loaded */
export async function hostPrepare(){
 if(!OK_MODES.includes(G.mode)){UI.toast&&UI.toast('這個模式不能連線：選染色大戰、淘汰賽、奪旗賽、街機或季節模式');return false;}
 fixSlots();
 for(const t of [0,1])if(!NET.slots.slice(t*5,t*5+5).some(v=>v!=null)){UI.toast&&UI.toast((t?'藍隊':'紅隊')+'一個人都沒有：放個人或電腦進去');return false;}
 const ps=[];for(const L of Object.values(NET.loads)){ps.push(loadLight(L.gun).catch(()=>{}),loadModel(L.arm).catch(()=>{}));}
 await Promise.all(ps);G.duel=false;G.net={host:true};
 G.lineup=NET.slots.map((v,i)=>({team:i<5?0:1,who:v===0?'host':v}));G.friendly=friendly();G.ff=S.ff;return true;
}
/* after the match is built: each friend takes a bot's place, then everyone gets the roster */
export function hostStarted(){
 const L=G.fighters,ids=NET.peers.filter(i=>i!==0).sort((a,b)=>a-b);
 G.player.name=nm(NET.name)||'房主';
 ids.forEach(id=>{const f=L.find(x=>x.wantNet===id);if(!f)return;const d=NET.loads[id]||{};
  f.net=id;f.name0=f.name0||f.name;f.name=d.name||('朋友 '+id);f.title=d.title||'';f.plates0=d.plates||0;f.dmgK=d.dmg||1;
  if(d.gun)f.s.setGun(d.gun,d.gripL);if(d.arm)f.s.setArmor(d.arm);f.s.setLook(String(d.sk||'none'),String(d.ch||'none'));f.s.setOutfit(String(d.of||'none'),f.team);spawn(f,true);});
 const g=G.gear||gear();
 const roster=L.map(f=>f.isPlayer?{team:f.team,slot:f.slot,n:f.nTeam,name:f.name,title:titleName(worn()),gun:g.gun.model,gripL:g.gun.gripL||null,arm:g.arm.model,net:0,sk:g.skin,ch:g.charm,of:g.fit}
  :{team:f.team,slot:f.slot,n:f.nTeam,name:f.name,title:f.net!=null?f.title||'':'',gun:f.net!=null?(NET.loads[f.net]||{}).gun:f.gun&&!f.giant?f.gun.model:null,gripL:f.net!=null?(NET.loads[f.net]||{}).gripL:f.gun&&!f.giant?f.gun.gripL||null:null,arm:f.net!=null?(NET.loads[f.net]||{}).arm:null,net:f.net==null?-1:f.net,sk:f.net!=null?(NET.loads[f.net]||{}).sk:null,ch:f.net!=null?(NET.loads[f.net]||{}).ch:null,of:f.net!=null?(NET.loads[f.net]||{}).of:f.s&&f.s.fit||null});
 for(const id of ids){const me=L.findIndex(f=>f.net===id);if(me>=0)send({t:'start',mode:G.mode,map:G.map,duel:G.duel,fr:G.friendly?1:0,ff:G.ff?1:0,diff:G.diff,roster,me,wd:[r2(WIND.bx),r2(WIND.bz)]},id);}
 for(const f of L)f.wantNet=undefined;
 NET.fx=[];NET.ev=[];NET.inMatch=true;installHost();ffSay();
}
/* only when it differs from the usual rules: everybody is told once, at the start */
const ffSay=()=>{if(!G.ff)feed('友方誤傷：關','#9fe0ff',true);};
function installHost(){
 HOOK.fire=(f,o,d,bal)=>{NET.fx.push([f.id,r3(o.x),r3(o.y),r3(o.z),r3(d.x),r3(d.y),r3(d.z),bal?bal.i:0]);};
 HOOK.hit=(f,a,P,ball,head,plate,safe)=>{const v=ball.v.clone().normalize();NET.ev.push({k:'h',v:f.id,a:a?a.id:-1,p:[r3(P.x),r3(P.y),r3(P.z)],d:[r3(v.x),r3(v.y),r3(v.z)],tm:ball.team,c:ball.col,h:head?1:0,pl:plate?1:0,hp:Math.round(f.hp),n:f.plates||0,z:safe?1:undefined});};
 HOOK.elim=(f,a,head)=>{NET.ev.push({k:'e',v:f.id,a:a?a.id:-1,h:head?1:0,x:r2(f.x),z:r2(f.z)});};
 HOOK.turn=(f,a,t,q)=>{NET.ev.push({k:'t',v:f.id,a:a?a.id:-1,tm:t,q:q?1:undefined});};
 HOOK.feed=(html,col)=>{NET.ev.push({k:'f',html,col:col||null});};
 HOOK.round=n=>{NET.ev.push({k:'r',n});};
 HOOK.rend=w=>{NET.ev.push({k:'re',w});};
 HOOK.over=(w,why)=>{NET.ev.push({k:'o',w,why});};
 HOOK.pinged=q=>{NET.ev.push({k:'p',q:pingOut(q)});};
 HOOK.drive=drive;HOOK.tick=tick;
}
const pingOut=q=>({kind:q.kind,x:r2(q.x),z:r2(q.z),e:q.e==null?-1:q.e,team:q.team,by:q.by,name:String(q.name||'').slice(0,12)});
/* a friend's fighter on the host follows what their own browser reports */
function drive(f,dt){
 const g=NET.gs[f.net];if(!g)return;
 const hard=Math.hypot(g.x-f.x,g.z-f.z)>3,k=hard?1:Math.min(1,20*dt);
 f.x+=(g.x-f.x)*k;f.z+=(g.z-f.z)*k;f.y=Math.max(0,g.y||0);
 let da=((g.yaw-f.yaw)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;f.yaw+=da*Math.min(1,25*dt);
 f.pitch=g.pitch;f.cr=g.cr;f.vx=g.vx;f.vz=g.vz;f.aiming=!!g.ad;f.lh=!!g.lh;f.slide=g.sl?.5:0;
 if(g.rl>0&&!(f.reload>0)){f.reload=g.rl;f.rlFrac=g.rf||0;}else if(!(g.rl>0))f.reload=0;else f.reload=Math.max(0,f.reload-dt);
}
/* a friend marks a place or an opponent for their side: only their own team is told */
function friendPing(id,q){const f=G.fighters.find(x=>x.net===id);if(!f||!NET.inMatch||!Number.isFinite(q.x)||!Number.isFinite(q.z)||performance.now()-(f.pingAt||-1e9)<600)return;f.pingAt=performance.now();
 const p={kind:q.kind==='foe'?'foe':'go',x:num(q.x,-HX,HX),z:num(q.z,-HZ,HZ),e:idOf(q.e,60),team:f.team,by:f.id,name:f.name};obeyPing(p);if(f.team===G.player.team)showPing(p);NET.ev.push({k:'p',q:pingOut(p)});}
/* a shot a friend fired: the host makes the real ball (so it decides the hit) */
function shotFrom(id,s){
 const f=G.fighters.find(x=>x.net===id);if(!f||!f.alive||G.state==='over'||G.inter>0||G.cd>0||!NET.inMatch)return;
 const now=performance.now(),q=f.nb||(f.nb={n:40,t:now});q.n=Math.min(40,q.n+(now-q.t)/1000*34);q.t=now;if(q.n<1)return;q.n--;/* no marker fires faster than this */
 const o=new THREE.Vector3(s[0],s[1],s[2]),d=new THREE.Vector3(s[3],s[4],s[5]);if(!(d.length()>.01))return;d.normalize();
 if(Math.hypot(o.x-f.x,o.z-f.z)>4||!(o.y>-.5&&o.y<4.5))o.set(f.x+d.x*.4,1.35,f.z+d.z*.4);
 const bal=balNo(s[6]);/* a friend's shot flies the way their marker shoots */
 f.shotAt=G.time;lookShot(f,fire(f.team,f.id,o,d,null,bal,f.col),o,d);NET.fx.push([f.id,r3(o.x),r3(o.y),r3(o.z),r3(d.x),r3(d.y),r3(d.z),bal?bal.i:0]);
 sfx.shoot(.62,gunId(bal),o);
}
const gunId=bal=>bal&&GUNS[bal.i-1]?GUNS[bal.i-1].id:'std';
/* 20 times a second: where everyone is, the flags, the clock and score, and what happened since the last one */
function tick(dt){
 if(!host()||!NET.inMatch)return;
 NET.tickAt+=dt;if(NET.tickAt<.05)return;NET.tickAt=0;
 const f=G.fighters.map(f=>[r2(f.x),r2(f.y||0),r2(f.z),r3(f.yaw),r2(f.pitch),r2(f.cr||0),r2(f.vx||0),r2(f.vz||0),f.alive?1:0,f.aiming||f.ads>.5?1:0,r2(f.reload||0),r2(f.rlFrac||0),f.slide>0?1:0,f.frozen?r2(f.thaw||0):-1,f.lh?1:0,...(G.mode==='dye'?[r2(f.hp),f.team,f.st?f.st.c|0:0,Math.round(f.pts||0)]:[])]);
 const fl=G.mode==='ctf'?G.flags.map(F=>[F.state==='home'?0:F.state==='carried'?1:2,F.carrier?F.carrier.id:-1,r2(F.pos.x),r2(F.pos.z)]):null;
 send({t:'s',f,fl,xf:fest()?fest().pack():undefined,cw:G.mode==='dye'?G.crown:undefined,tm:r2(G.time),sc:G.score,rd:G.round,it:r2(G.inter),cd:r2(G.cd||0),fx:NET.fx,ev:NET.ev});
 NET.fx=[];NET.ev=[];
}

/* ---------- friend (guest) ---------- */
async function guestStart(d){
 if(!OK_MODES.includes(d.mode)||!Array.isArray(d.roster)||!d.roster.length||d.roster.length>60||idOf(d.me,d.roster.length)<0)return;
 d={mode:d.mode,map:MAPS[d.map]?d.map:'arena',duel:!!d.duel,fr:d.fr?1:0,ff:d.ff!==0,diff:num(d.diff,0,2,1)|0,me:d.me,wd:Array.isArray(d.wd)?[num(d.wd[0],-6,6),num(d.wd[1],-6,6)]:null,
  roster:d.roster.map((R,i)=>{R=R&&typeof R==='object'?R:{};const k=kit(R);return {team:R.team?1:0,slot:num(R.slot,0,59,i)|0,n:num(R.n,1,60,5)|0,name:R.net===-1?NAME(k.name||'電腦'):k.name||'玩家',title:k.title,gun:R.gun?k.gun:null,gripL:R.gun?k.gripL:null,arm:R.arm?k.arm:null,net:R.net==null?-1:idOf(R.net,10),sk:k.sk,ch:k.ch,of:k.of};})};
 note('房主開戰了，載入中…');
 const ps=[];for(const R of d.roster){if(R.gun)ps.push(loadLight(R.gun).catch(()=>{}));if(R.arm)ps.push(loadModel(R.arm).catch(()=>{}));}
 ps.push(festLoad(d.mode));await Promise.all(ps);if(UI.useMap)await UI.useMap(d.map||'arena');
 resetPaint();clearSnow();setBallSize(d.mode==='snow'?2.1:1);
 if(d.wd)setWind(d.wd[0],d.wd[1]);else setWind(0,0);
 G.mode=d.mode;G.duel=!!d.duel;G.friendly=!!d.fr;G.ff=d.ff;G.lineup=null;G.diff=d.diff;G.net={guest:true};G.gear=gear();
 /* my own fighter is where the host put me; everyone else is a body that follows the host */
 const P=G.player,list=[],cnt=[0,0];
 d.roster.forEach((R,i)=>{
  let f;if(i===d.me){f=P;P.giant=false;P.scale=1;}
  else{f=bot(R.team,cnt[R.team]++);f.net=null;f.name0=f.name0||f.name;
   if(R.gun)f.s.setGun(R.gun,R.gripL);else f.s.setGun('mk_std',null);f.s.setArmor(R.arm||'ar_std');f.s.setLook(R.sk||'none',R.ch||'none');f.s.setOutfit(R.of||'none',R.team);}
  f.team=R.team;f.slot=R.slot;f.nTeam=R.n;f.name=R.name;f.id=i;f.inMatch=true;f.st={k:0,d:0,h:0,c:0};f.frozen=false;f.col=d.mode==='snow'?SNOW_COL[R.team]:null;f.htag=i!==d.me&&R.net!=null&&R.net>=0;f.title=R.title||'';list.push(f);
 });
 P.name=nm(NET.name)||'你';
 G.fighters=list;G.score=[0,0];G.round=1;G.inter=0;G.over=null;G.stats=newStats();G.lives=15;clearHud();
 for(const F of G.flags){F.state='home';F.carrier=null;F.g.visible=G.mode==='ctf';F.ring.visible=G.mode==='ctf';}
 NET.me=d.me;NET.snap=null;NET.shots=[];NET.inMatch=true;NET.overT=0;
 P.arms.setTeam(P.team);startDye();festStart(list);installGuest();newRound();
 feed(MODES[G.mode].name+' 開始！','#ffd23f',true);ffSay();note('');
 UI.startUI&&UI.startUI();
}
function installGuest(){
 for(const k of Object.keys(HOOK))delete HOOK[k];
 HOOK.guest=guestStep;
 HOOK.fire=(f,o,d,bal)=>{if(f===G.player)NET.shots.push([r3(o.x),r3(o.y),r3(o.z),r3(d.x),r3(d.y),r3(d.z),bal?bal.i:0]);};
 HOOK.ping=q=>{NET.pg={kind:q.kind,x:r2(q.x),z:r2(q.z),e:q.e==null?-1:q.e};};
 HOOK.back=p=>!!(NET.snap&&NET.snap.f[NET.me]&&NET.snap.f[NET.me][8]);/* come back when the host has brought me back */
}
/* the host's news, in order */
function onSnap(s){
 if(!NET.inMatch)return;
 NET.snap=s;
 G.time=s.tm;G.score=s.sc;G.inter=s.it;if(s.cd!=null&&(s.cd>0||G.cd>0)){G.cd=s.cd;if(!(G.cd>0))countdown();}
 for(const e of s.ev)event(e);if(s.xf&&fest())fest().unpack(s.xf,num);
 for(const x of s.fx){if(x[0]===NET.me)continue;const f=G.fighters[x[0]];if(!f)continue;
  {const o=new THREE.Vector3(x[1],x[2],x[3]),d=new THREE.Vector3(x[4],x[5],x[6]);lookShot(f,fire(f.team,f.id,o,d,null,balNo(x[7]),f.col),o,d);}f.shotAt=G.time;
  sfx.shoot(.62,gunId(balNo(x[7])),{x:x[1],y:x[2],z:x[3]});}
 if(s.fl)s.fl.forEach((a,i)=>{const F=G.flags[i];if(!F)return;F.state=a[0]===0?'home':a[0]===1?'carried':'dropped';F.carrier=a[1]>=0?G.fighters[a[1]]:null;F.pos.set(a[2],0,a[3]);});
 for(const f of G.fighters)f.carry=null;for(const F of G.flags)if(F.state==='carried'&&F.carrier)F.carrier.carry=F;
}
function event(e){
 const P=G.player,V=G.fighters[idOf(e.v)],A=G.fighters[idOf(e.a)];
 if(e.k==='h'){if(!V)return;
  const col=typeof e.c==='number'||hue(e.c)?e.c:TEAM_COL[e.tm?1:0],ok=q=>Array.isArray(q)&&q.length===3&&q.every(Number.isFinite),paint=max=>{if(ok(e.p)&&ok(e.d))dab(V,new THREE.Vector3(...e.p),new THREE.Vector3(...e.d),col,e.h,max);};
  if(e.z){if(V!==P)paint(8);return;}/* friendly fire is off: paint on a teammate, nothing more */
  if(G.mode==='dye'){paint(16);const own=(e.tm?1:0)===V.team;if(V===P){if(own)sfx.wash();else{sfx.hurt();flashDmg(A,col,1);}}if(A===P){hitMarker(own?'w':e.h?'h':'b');if(!own)G.stats.hits++;}return;}
  e.hp=num(e.hp,0,2000);e.n=num(e.n,0,9)|0;if(V===P){sfx.hurt();flashDmg(A,col,e.hp<=0?4:2);P.hp=e.hp;P.plates=e.n;if(e.pl)msg('護板擋下一發！剩 '+e.n+' 片','#ffd23f',1.4);}
  else if(V.s){V.hp=e.hp;paint();}
  if(A===P){hitMarker(e.pl?'p':e.hp<=0&&A.team!==V.team?'k':e.h?'h':'b');if(A.team!==V.team)G.stats.hits++;}}
 else if(e.k==='t'){if(V&&G.mode==='dye'&&V.team!==(e.tm?1:0)){if(e.q)changeSide(V,e.tm?1:0);else turned(V,A||null,e.tm?1:0);}}
 else if(e.k==='p'){const q=e.q;if(q&&typeof q==='object'&&q.team===P.team&&q.by!==P.id&&Number.isFinite(q.x)&&Number.isFinite(q.z))showPing({kind:q.kind==='foe'?'foe':'go',x:num(q.x,-HX,HX),z:num(q.z,-HZ,HZ),e:idOf(q.e,60),team:q.team,by:idOf(q.by,60),name:nm(q.name)});}
 else if(e.k==='e'){if(!V)return;V.alive=false;V.rt=0;V.hp=0;if(G.mode==='snow'){V.x=num(e.x,-HX,HX,V.x);V.z=num(e.z,-HZ,HZ,V.z);freeze(V);}if(V.st)V.st.d++;if(A&&A.st&&A.team!==V.team){A.st.k++;if(e.h)A.st.h++;}
  if(A===P){if(A.team===V.team)teamKill(V);else playerKill(V,e.h);}if(V===P)playerDied();clutchCheck();
  if(V===P)msg(G.mode==='snow'?'你變成雪人了！等隊友來救':G.mode==='arcade'||fest()?'你被淘汰了':'你被淘汰了，觀戰中','#ff6b7a',2.4);}
 else if(e.k==='f')feed(plain(e.html),hue(e.col)||undefined,true);
 else if(e.k==='r'){G.round=num(e.n,1,99,1)|0;if(G.round>1)newRound();}
 else if(e.k==='re'){const w=e.w===0||e.w===1?e.w:-1;roundStats(w);const tn=w===0?'紅隊':'藍隊';msg(w<0?'這回合平手':tn+' 贏下第 '+G.round+' 回合',w<0?'#fff':w===0?'#ff6b7a':'#5cc0ff',2.6);}
 else if(e.k==='o'){const w=e.w===0||e.w===1?e.w:-1,dr=G.mode==='dye'?dyeResult({}):null,win=dr?dr.win:w<0?0:(w===P.team?1:-1);
  G.over={w,why:nm(e.why,40),win,mode:G.mode,...dr,score:G.score.slice(),stats:{...G.stats},mvp:dr?null:mvp()};setTimeout(()=>win>0?sfx.win():win<0?sfx.lose():0,250);
  if(dr)msg(dr.rank===1?'你是冠軍！':'第 '+dr.rank+' 名',dr.rank===1?'#ffd23f':'#fff',2.2);else msg(win>0?'勝利！':win<0?'落敗':'平手',win>0?'#ffd23f':win<0?'#ff6b7a':'#fff',2.2);NET.overT=2.2;}
}
/* each frame on a friend's browser: my own player moves and shoots; everyone else glides to where the host says */
function guestStep(dt){
 const s=NET.snap,P=G.player;
 if(G.over){NET.overT-=dt;if(NET.overT<=0){NET.inMatch=false;finish();return;}}
 if(s){for(let i=0;i<G.fighters.length;i++){const f=G.fighters[i],a=s.f[i];if(!a||f===P)continue;
  const hard=Math.hypot(a[0]-f.x,a[2]-f.z)>4||!f.alive&&a[8],k=hard?1:Math.min(1,14*dt);
  if(!f.alive&&a[8]){if(f.frozen)thaw(f,null);else spawn(f,true);}/* back in play (respawn, next round, thawed) */
  if(f.frozen&&a[13]>=0)f.thaw=a[13];
  f.x+=(a[0]-f.x)*k;f.z+=(a[2]-f.z)*k;f.y=a[1];
  let da=((a[3]-f.yaw)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;f.yaw+=da*(hard?1:Math.min(1,18*dt));
  f.pitch=a[4];f.cr=a[5];f.vx=a[6];f.vz=a[7];f.aiming=!!a[9];f.reload=a[10];f.rlFrac=a[11];f.slide=a[12]?.5:0;f.lh=!!a[14];
  if(!a[8]&&f.alive){f.alive=false;f.rt=0;}
  if(!f.alive)f.rt+=dt;}
  /* my own place only when the host moved me (round start, respawn) */
  const me=s.f[NET.me];if(me&&P.alive&&Math.hypot(me[0]-P.x,me[2]-P.z)>6&&G.inter>0){P.x=me[0];P.z=me[2];}}
 if(s&&G.mode==='dye'){G.crown=s.cw;G.fighters.forEach((f,i)=>{const a=s.f[i];if(!a)return;f.pts=a[18];if(a[16]!==f.team)changeSide(f,a[16]);const h=f.hp;f.hp=a[15];if(f.st&&a[17]>f.st.c){if(f===P)for(let q=f.st.c;q<a[17];q++)saved();f.st.c=a[17];}if(f===P&&NET.me===i&&h-a[15]>1&&h<100)P.shake=Math.max(P.shake||0,.4);});stepDye(dt,false);}
 if(G.cd>0){G.cd=Math.max(0,G.cd-dt);countdown();}
 /* my own snowman: the host says when I am free */
 if(P.frozen&&s&&s.f[NET.me]){const a=s.f[NET.me];if(a[13]>=0)P.thaw=a[13];if(a[8]&&P.fz>.5)thaw(P,null);}
 stepPlayer(P,dt);
 if(G.mode==='ctf')stepFlags(dt);if(G.mode==='snow')stepSnow(dt,false);festStep(dt,false);
 updatePaint(dt,G.fighters.map(bodyOf),()=>{});/* the host decides hits; here a ball that meets a body just ends */
 for(const f of G.fighters)if(f.s){const vis=f.alive||f.rt<2.5&&!f.frozen;f.s.setVisible(vis);if(vis)f.s.update(dt,f,G.cam);}
 hud(dt);
 NET.sendAt+=dt;
 if(NET.sendAt>=1/30){NET.sendAt=0;
  send({t:'st',x:r2(P.x),y:r2(P.y),z:r2(P.z),yaw:r3(P.yaw),pitch:r2(P.pitch),cr:r2(P.cr||0),vx:r2(P.vx),vz:r2(P.vz),ad:P.ads>.5?1:0,sl:P.slide>0?1:0,lh:P.lh?1:0,rl:r2(P.reload>0?P.reload:0),rf:r2(P.rlFrac||0),fx:NET.shots,pg:NET.pg||undefined},'host');NET.pg=null;
  NET.shots=[];}
}

/* after a match (or leaving): bots get their own names, markers and vests back */
export function matchDone(){
 if(host()&&NET.inMatch)send({t:'lobby'});
 NET.inMatch=false;
 for(const k of Object.keys(HOOK))delete HOOK[k];
 for(const f of G.fighters){if(f.isPlayer)continue;if(f.name0){f.name=f.name0;}if(f.net!=null||G.net&&G.net.guest){f.s.setGun('mk_std',null);f.s.setArmor('ar_std');f.s.setLook('none','none');f.s.setOutfit('none');}f.net=null;f.htag=false;f.title='';f.plates0=0;f.dmgK=1;}
 if(G.player)G.player.name='你';
 G.net=null;G.duel=false;G.lineup=null;G.ff=true;
}
export const netGuestWaiting=()=>guest();
export const netHosting=()=>host();

/* ---------- the 連線 panel ---------- */
/* the slot board: red row and blue row, like a friendly-match lobby; the host drags people between places */
function board(){
 const el=$('netBoard');if(!el)return;el.hidden=!NET.on;
 {const q=$('netFF'),c=$('netFFc'),on=ffOn();q.hidden=!NET.on;q.classList.toggle('off',!host());c.disabled=!host();if(c.checked!==on)c.checked=on;const t=(on?'打到隊友，隊友也會受傷':'打到隊友，隊友不會受傷')+(host()?'':'（房主決定）'),m=$('netFFt');if(m._t!==t)m.textContent=m._t=t;}
 if(!NET.on)return;
 const name=id=>NET.names[id]||(id===0?'房主':'朋友 '+id),H=host();
 const cell=i=>{const v=NET.slots[i],hum=typeof v==='number';
  return `<div class="sl${NET.sel===i?' sel':''}${H?' can':''}" data-i="${i}">${hum?`<span class="ch hu${v===NET.id?' me':''}">${esc(name(v))}</span>`:v==='ai'?'<span class="ch ai">電腦</span>':'<span class="ch em">空</span>'}</div>`;};
 const row=t=>`<div class="nbr"><div class="nbt ${t?'b':'r'}">${t?'藍隊':'紅隊'}</div><div class="nbs">${[0,1,2,3,4].map(k=>cell(t*5+k)).join('')}</div></div>`;
 const fr=friendly();
 const anyAI=NET.slots.some(v=>v==='ai');
 el.innerHTML=row(0)+'<div class="nbline"></div>'+row(1)+`<div class="nbai"><p class="nbn ${fr?'fr':'ok'}">${fr?'友誼賽：兩邊都有真人，不計金幣、稱號和排行榜':'大家同一隊對抗電腦：照常拿金幣和稱號'}</p>`+(H?`<button data-ai="${anyAI?0:1}">${anyAI?'不要電腦（只有真人）':'空位都補電腦'}</button>`:'')+'</div>';
}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function swap(a,b){const S=NET.slots;[S[a],S[b]]=[S[b],S[a]];NET.sel=-1;shareCfg();}
/* drag a name onto a place (mouse or finger); a short tap selects, a second tap on another place swaps;
   tapping an empty or computer place with nothing selected switches it between 電腦 and 空 */
function boardInput(){
 const el=$('netBoard');if(!el)return;let drag=null;
 /* one switch for all of them: every computer place emptied, or every empty place given a computer */
 el.addEventListener('click',e=>{const b=e.target.closest('.nbai button');if(!b||!host())return;const on=b.dataset.ai==='1';
  for(let i=0;i<10;i++)if(typeof NET.slots[i]!=='number')NET.slots[i]=on?'ai':null;NET.sel=-1;shareCfg();});
 el.addEventListener('pointerdown',e=>{if(!host())return;const c=e.target.closest('.sl');if(!c)return;e.preventDefault();
  drag={i:+c.dataset.i,x:e.clientX,y:e.clientY,moved:false,ghost:null,id:e.pointerId};});
 addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>6&&NET.slots[drag.i]!=null){drag.moved=true;
   const src=el.querySelector(`.sl[data-i="${drag.i}"] .ch`);if(src){const g=src.cloneNode(true);g.classList.add('ghost');document.body.appendChild(g);drag.ghost=g;}}
  if(drag.ghost){drag.ghost.style.left=e.clientX+'px';drag.ghost.style.top=e.clientY+'px';
   const over=document.elementFromPoint(e.clientX,e.clientY);for(const s of el.querySelectorAll('.sl'))s.classList.toggle('over',!!over&&s===over.closest('.sl'));}});
 const up=e=>{if(!drag||e.pointerId!==drag.id)return;const d=drag;drag=null;if(d.ghost)d.ghost.remove();
  if(d.moved){const ov=document.elementFromPoint(e.clientX,e.clientY),t=ov&&ov.closest('#netBoard .sl');if(t&&+t.dataset.i!==d.i)swap(d.i,+t.dataset.i);else board();return;}
  const v=NET.slots[d.i];
  if(NET.sel>=0&&NET.sel!==d.i){swap(NET.sel,d.i);return;}
  if(NET.sel===d.i){NET.sel=-1;board();return;}
  if(typeof v==='number'){NET.sel=d.i;board();return;}
  NET.slots[d.i]=v==='ai'?null:'ai';shareCfg();};
 addEventListener('pointerup',up);addEventListener('pointercancel',e=>{if(drag&&drag.ghost)drag.ghost.remove();drag=null;board();});
}
function note(t){const e=$('netMsg');if(e)e.textContent=t||'';}
function info(){
 const el=$('netInfo');if(!el)return;
 const name=id=>NET.names[id]||(id===0?'房主':'朋友 '+id);
 if(!NET.on)el.innerHTML='<p class="dim">建立房間，把 4 個字母的房間碼給同學；或輸入同學的房間碼加入。</p>';
 else el.innerHTML=`<div class="nc">房間碼 <b>${NET.code}</b><button id="netInv" type="button">複製邀請連結</button></div><div class="np">${NET.peers.map(i=>`<span>${i===NET.id?'★ ':''}${esc(name(i))}</span>`).join('')}</div>`
  +`<p class="dim">${host()?'把名字拖到想要的位置（或點一下名字、再點位置）。點空位可以切換「電腦／空著」。模式用大廳選的。':'房主正在分隊，等房主按開戰。'}</p>`;
 {const b=$('netInv');if(b)b.onclick=()=>{const u=location.origin+location.pathname+'?room='+NET.code,ok=()=>{b.textContent='已複製，貼給同學！';setTimeout(()=>{b.textContent='複製邀請連結';},2200);};
  const old=()=>{const t=document.createElement('textarea');t.value=u;t.style.cssText='position:fixed;opacity:0';document.body.appendChild(t);t.select();let k=false;try{k=document.execCommand('copy');}catch(e){}t.remove();if(k)ok();else note('連結：'+u);};
  if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(ok,old);else old();};}
 board();
 $('netLeave').hidden=!NET.on;$('netCreate').hidden=$('netJoinRow').hidden=NET.on;
 $('navNet').classList.toggle('live',NET.on);
 const pb=$('play');if(pb){pb.disabled=guest();pb.classList.toggle('wait',guest());const sp=pb.lastChild;if(sp&&sp.nodeType===3)sp.textContent=guest()?'等房主開戰':'開戰';}
}
export function initNet(ui){
 UI=ui;
 NET.name=S.nick||'';
 const connect=async first=>{
  if(NET.busy)return;
  if(!onServer()){note('連線要在遊戲網站上玩（lj15291-ui.github.io/paint-storm），這個預覽頁連不出去。');return;}
  NET.name=nm($('netName').value);$('netName').value=NET.name;S.nick=NET.name;saveSettings();
  NET.busy=true;note('連線中…');
  const who={...ident(),n:NET.name,dk:deskPass()||undefined},tell=()=>note('換另一條路試試…最多要等 1 分鐘');
  try{if(NET.on)leave(false);hook(first.t==='create'?await openRoom(who,tell):await joinRoom(first.code,who,tell));setTimeout(shareCfg,300);}
  catch(e){if(e.more&&e.more.m==='ban')onMsg({obj:{...e.more,t:'error'}});else note(e.message==='wall'?'找到房間了，但你們的網路不讓兩台電腦直接連。換家裡的 Wi-Fi 或手機熱點再試試':e.message==='no_room'?'找不到這個房間碼：請確認房主還開著遊戲，4 個字母沒打錯':e.message==='full'?'房間滿了（最多 10 人）':'現在連不上，可能是這裡的網路擋住了。換一個網路再試試');}
  NET.busy=false;
 };
 $('navNet').onclick=()=>{NET.name=S.nick||NET.name;$('netName').value=NET.name;info();if(!onServer())note('連線要在遊戲網站上玩（lj15291-ui.github.io/paint-storm），這個預覽頁連不出去。');$('net').hidden=false;sendLoad();};
 $('netDone').onclick=()=>{$('net').hidden=true;};
 $('netCreate').onclick=()=>connect({t:'create'});
 $('netJoin').onclick=()=>{const c=$('netCode').value.trim().toUpperCase();if(c.length!==4){note('請輸入 4 個字母的房間碼');return;}connect({t:'join',code:c});};
 $('netCode').addEventListener('keydown',e=>{if(e.key==='Enter')$('netJoin').click();});
 $('netLeave').onclick=()=>{leave(false);note('');};
 $('netFFc').onchange=e=>{if(!host())return;S.ff=e.target.checked;saveSettings();shareCfg();};
 boardInput();
 info();
 /* opened from an invite link: the room code is already filled in, only the name is left */
 const rm=(new URLSearchParams(location.search).get('room')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,4);
 if(rm.length===4&&onServer()){try{history.replaceState(null,'',location.pathname);}catch(e){}$('daily').hidden=true;$('navNet').click();$('netCode').value=rm;note('同學邀請你加入房間 '+rm+'：輸入名字，按「加入」');setTimeout(()=>{$('daily').hidden=true;(S.nick?$('netJoin'):$('netName')).focus();},900);}
}
export {sendLoad};
