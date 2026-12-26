/* what you see over the field: the radar, both line-ups, the crosshair, where a hit came from, paint on your goggles,
   the countdown, team pings and the scoreboard. game.js hands over the match (init) and calls hudStep every frame. */
import * as THREE from 'three';
import {HX,HZ,OBS} from './layout.js';
import {blocked} from './physics.js';
import {blobURL,TEAM_COL} from './paint.js';

import {fest} from './fest.js';
const $=id=>document.getElementById(id);
const CSS=t=>t===0?'#ff4d86':'#3cc4ff';
export const hex=c=>'#'+(c>>>0).toString(16).padStart(6,'0').slice(-6);
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let G=null,blobs=[];
export function initHud(g){
 G=g;for(let i=1;i<=4;i++)blobs.push(blobURL(i+4));
 /* phones: a tap on the score opens and closes the scoreboard (Tab on a keyboard) */
 $('score').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();tapBoard=!tapBoard;});
}

/* ---------- radar: the field turned so that ahead is up; your team always, opponents while someone on your team sees them
   (or for a moment after they shoot close by) ---------- */
const RANGE=21;let mapC=null,rc=null,rT=0,sT=0;
const SPOT=new Map();
export function radarMap(style){
 const k=8,w=Math.round((2*HX+2)*k),h=Math.round((2*HZ+2)*k),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');
 g.scale(k,k);g.translate(HX+1,HZ+1);
 g.fillStyle=style==='forest'?'rgba(74,96,52,.55)':style==='shop'?'rgba(120,76,40,.55)':'rgba(48,92,58,.5)';g.fillRect(-HX,-HZ,2*HX,2*HZ);
 g.fillStyle='rgba(255,77,134,.16)';g.fillRect(-HX,HZ-5,2*HX,5);g.fillStyle='rgba(60,196,255,.16)';g.fillRect(-HX,-HZ,2*HX,5);
 g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=.25;g.strokeRect(-HX,-HZ,2*HX,2*HZ);
 for(const o of OBS){g.beginPath();if(o.shape==='can')g.arc(o.x,o.z,o.r,0,7);else if(o.poly){for(let i=0;i<o.poly.length;i+=2)i?g.lineTo(o.poly[i],o.poly[i+1]):g.moveTo(o.poly[i],o.poly[i+1]);g.closePath();}
  g.fillStyle=o.h>1.3?'rgba(236,242,250,.92)':'rgba(190,202,218,.62)';g.fill();}
 mapC=c;
}
function spot(T){
 const P=G.player;for(const e of G.fighters){if(e.team===P.team||!e.alive)continue;let see=false;
  for(const m of G.fighters){if(m.team!==P.team||!m.alive)continue;const dx=e.x-m.x,dz=e.z-m.z,d=Math.hypot(dx,dz);if(d>36)continue;
   let a=Math.atan2(-dx,-dz)-m.yaw;a=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));if(a>1&&d>3)continue;if(!blocked(m.x,m.z,e.x,e.z,1.25)){see=true;break;}}
  if(!see&&e.shotAt!=null&&e.shotAt-G.time>=0&&e.shotAt-G.time<.7&&Math.hypot(e.x-P.x,e.z-P.z)<18)see=true;
  if(see)SPOT.set(e,{x:e.x,z:e.z,t:T});}
}
function radar(dt,T){
 const cv=$('radar');if(!cv)return;const show=G.S&&G.S.radar===false?false:!!mapC&&!document.body.classList.contains('tutm');if(cv.hidden===show)cv.hidden=!show;if(!show)return;
 sT-=dt;if(sT<=0){sT=.18;spot(T);}
 rT-=dt;if(rT>0)return;rT=1/24;
 if(!rc)rc=cv.getContext('2d');const g=rc,S=cv.width,R=S/2,P=G.player,W=P.alive?P:(P.spec&&P.spec.alive?P.spec:P),z=S/(2*RANGE);
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,S,S);g.save();g.beginPath();g.arc(R,R,R-3,0,7);g.clip();g.fillStyle='rgba(9,13,20,.66)';g.fillRect(0,0,S,S);
 g.translate(R,R);g.save();g.rotate(W.yaw);g.scale(z,z);g.translate(-W.x,-W.z);g.drawImage(mapC,-HX-1,-HZ-1,2*HX+2,2*HZ+2);g.restore();
 /* the way you look */
 {const gr=g.createRadialGradient(0,0,2,0,0,R);gr.addColorStop(0,'rgba(255,255,255,.26)');gr.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,0);g.arc(0,0,R,-Math.PI/2-.62,-Math.PI/2+.62);g.closePath();g.fill();}
 const c=Math.cos(W.yaw),s=Math.sin(W.yaw),to=(x,zz)=>{const dx=x-W.x,dz=zz-W.z;return [(dx*c-dz*s)*z,(dx*s+dz*c)*z];};
 const edge=(p,m)=>{const d=Math.hypot(p[0],p[1]),M=R-m;if(d>M){p[0]*=M/d;p[1]*=M/d;return true;}return false;};
 if(G.mode==='ctf'&&G.flags)for(const F of G.flags){const p=to(F.pos.x,F.pos.z);edge(p,12);g.fillStyle=CSS(F.team);g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(p[0]-3,p[1]+9);g.lineTo(p[0]-3,p[1]-9);g.lineTo(p[0]+9,p[1]-4);g.lineTo(p[0]-3,p[1]+1);g.fill();g.stroke();}
 {const M=fest();if(M&&M.radar)for(const q of M.radar()){const p=to(q.x,q.z);if(edge(p,q.r+3)&&!q.k)continue;g.fillStyle=q.c;g.strokeStyle=q.k?'#fff':'#ffd98a';g.lineWidth=q.k?3:2;g.beginPath();g.arc(p[0],p[1],q.r,0,7);g.fill();g.stroke();}}
 for(const q of PINGS){if(q.team!==P.team)continue;const p=to(q.x,q.z);edge(p,10);const r=6+((T*1.6)%1)*12;g.strokeStyle=q.kind==='foe'?'#ff5a4d':'#ffd23f';g.lineWidth=3;g.globalAlpha=1-((T*1.6)%1);g.beginPath();g.arc(p[0],p[1],r,0,7);g.stroke();g.globalAlpha=1;g.fillStyle=g.strokeStyle;g.beginPath();g.arc(p[0],p[1],4,0,7);g.fill();}
 for(const f of G.fighters){if(!f.alive||f===W)continue;
  if(f.team===P.team){const p=to(f.x,f.z);const far=edge(p,9);g.save();g.translate(p[0],p[1]);g.rotate(W.yaw-f.yaw);g.globalAlpha=far?.5:1;g.fillStyle=CSS(f.team);g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(0,-10);g.lineTo(7,7);g.lineTo(0,3);g.lineTo(-7,7);g.closePath();g.fill();g.stroke();g.restore();}
  else{const q=SPOT.get(f);if(!q)continue;const a=T-q.t;if(a>2.4)continue;const p=to(a<.3?f.x:q.x,a<.3?f.z:q.z);if(Math.hypot(p[0],p[1])>R-6)continue;g.globalAlpha=a<.3?1:Math.max(0,1-(a-.3)/2.1);g.fillStyle=CSS(f.team);g.strokeStyle='#10141c';g.lineWidth=2;g.beginPath();g.arc(p[0],p[1],7.5,0,7);g.fill();g.stroke();g.globalAlpha=1;}}
 /* you */
 g.fillStyle='#fff';g.strokeStyle='#10141c';g.lineWidth=2.5;g.beginPath();g.moveTo(0,-12);g.lineTo(9,9);g.lineTo(0,4);g.lineTo(-9,9);g.closePath();g.fill();g.stroke();
 g.restore();g.strokeStyle='rgba(255,255,255,.32)';g.lineWidth=3;g.beginPath();g.arc(R,R,R-3,0,7);g.stroke();
}

/* ---------- both line-ups beside the score: a mark for everyone still in ---------- */
let lineKey='';
function lineup(){
 let k='';for(const f of G.fighters)k+=f.team+(f.alive?'1':'0')+(f.isPlayer?'p':'');if(k===lineKey)return;lineKey=k;
 for(const t of [0,1]){const el=$(t?'pb':'pr'),L=G.fighters.filter(f=>f.team===t);if(!el)continue;
  el.classList.toggle('many',L.length>5);el.innerHTML=L.map(f=>`<i class="${f.alive?'':'x'}${f.isPlayer?' me':''}"></i>`).join('');}
}

/* ---------- where a hit came from, and paint on the goggles ---------- */
const DIRS=[];
export function hitFrom(x,z,col){
 const el=document.createElement('div');el.className='hd';el.innerHTML=`<svg viewBox="0 0 300 300"><path d="M112 43A114 114 0 0 1 188 43L181.5 60A95 95 0 0 0 118.5 60Z" fill="${col||'#ff3b57'}"/></svg>`;
 $('hdir').appendChild(el);DIRS.push({x,z,t:0,el});while(DIRS.length>5){DIRS.shift().el.remove();}
}
export function goggles(col,n=2,big=1){
 const box=$('gog');if(!box||G.S&&G.S.gog===false)return;while(box.children.length>9)box.firstChild.remove();
 for(let i=0;i<n;i++){const d=document.createElement('i'),side=Math.random()<.5,x=side?2+Math.random()*24:74+Math.random()*24,y=6+Math.random()*74,s=(16+Math.random()*16)*big,u=`url(${blobs[Math.random()*blobs.length|0]})`;
  d.style.cssText=`left:${x}%;top:${y}%;width:${s}vmin;height:${s}vmin;background:${col};-webkit-mask-image:${u};mask-image:${u};rotate:${Math.random()*360|0}deg`;box.appendChild(d);setTimeout(()=>d.remove(),2700);}
}
export function clearHud(){for(const d of DIRS)d.el.remove();DIRS.length=0;const g=$('gog');if(g)g.innerHTML='';PINGS.length=0;for(const el of PEL)el.hidden=true;big('');tapBoard=false;boardKey='';const b=$('sbd');if(b)b.hidden=true;document.body.classList.remove('boardon');SPOT.clear();lineKey='';}

/* ---------- crosshair: opens up while you move, jump or keep shooting; turns red on an opponent ---------- */
let cg=-1,ch=null;
export function crosshair(gap,hot){const el=$('cross');if(!el)return;if(Math.abs(gap-cg)>.4){cg=gap;el.style.setProperty('--g',gap.toFixed(1)+'px');}if(hot!==ch){ch=hot;el.classList.toggle('hot',!!hot);}}
/* your ball on someone: b body, h head, p armour plate, k taken out */
let hmT=0;
export function marker(kind){const h=$('hitm');if(!h)return;h.className='';void h.offsetWidth;h.className='on '+kind;clearTimeout(hmT);hmT=setTimeout(()=>{h.className='';},kind==='k'?420:240);}

/* ---------- the big number before a round ---------- */
export function big(t,c){const el=$('bigm');if(!el||el.dataset.t===String(t))return;el.dataset.t=t;el.className=c||'';el.textContent=t;if(t!==''){el.classList.remove('go');void el.offsetWidth;el.classList.add('go');}}

/* ---------- pings: a place or an opponent marked for your team ---------- */
export const PINGS=[];const PEL=[];const _p=new THREE.Vector3();
export function addPing(q){const T=performance.now()/1000;for(let i=PINGS.length-1;i>=0;i--)if(PINGS[i].by===q.by)PINGS.splice(i,1);PINGS.push({...q,end:T+(q.kind==='foe'?5:8)});if(PINGS.length>6)PINGS.shift();}
function pings(T){
 const box=$('pings');if(!box)return;const cam=G.cam,W=innerWidth,H=innerHeight;let n=0;
 for(let i=PINGS.length-1;i>=0;i--){const q=PINGS[i];if(T>q.end){PINGS.splice(i,1);continue;}if(q.team!==G.player.team)continue;
  let el=PEL[n];if(!el){el=document.createElement('div');el.className='png';el.innerHTML='<i></i><span></span>';box.appendChild(el);PEL.push(el);}n++;
  _p.set(q.x,q.kind==='foe'?2.05:.9,q.z).project(cam);let x=_p.x,y=_p.y;if(_p.z>1){x=-x;y=-1;}/* behind: along the bottom edge */
  x=Math.max(-.92,Math.min(.92,x));y=Math.max(-.86,Math.min(.8,y));
  const d=Math.hypot(q.x-G.player.x,q.z-G.player.z),txt=(q.name?q.name+'：':'')+(q.kind==='foe'?'這裡有人':'去這裡')+' '+d.toFixed(0)+'m';
  el.className='png '+q.kind;const s=el.lastChild;if(el._t!==txt)s.textContent=el._t=txt;el.style.transform=`translate(${((x+1)/2*W).toFixed(1)}px,${((1-y)/2*H).toFixed(1)}px)`;el.hidden=false;}
 for(let i=n;i<PEL.length;i++)PEL[i].hidden=true;
}

/* ---------- scoreboard: hold Tab, or tap the score on a phone ---------- */
let tapBoard=false,boardT=0,boardKey='';
function board(dt,held){
 const el=$('sbd');if(!el)return;const on=(held||tapBoard)&&G.state==='play';if(el.hidden===on){el.hidden=!on;document.body.classList.toggle('boardon',on);}if(!on){boardKey='';return;}
 boardT-=dt;if(boardT>0&&boardKey)return;boardT=.4;
 const FM=fest(),ctf=G.mode==='ctf'||!!FM&&!!FM.unit,dy=G.mode==='dye',row=f=>{const s=f.st||{};return `<tr class="${f.isPlayer?'me':''}${f.alive?'':' out'}"><td><i style="background:${CSS(f.team)}"></i>${esc(f.name||'')}${f.isPlayer||f.net!=null&&f.net>=0||f.htag?'<em>玩家</em>':''}</td><td>${s.k|0}</td><td>${s.d|0}</td><td>${dy?s.c|0:s.h|0}</td>${ctf?`<td>${s.c|0}</td>`:dy?`<td>${Math.floor(f.pts||0)}</td>`:''}</tr>`;};
 const tab=t=>{const L=G.fighters.filter(f=>f.team===t).sort((a,b)=>((b.st||{}).k|0)-((a.st||{}).k|0)||((a.st||{}).d|0)-((b.st||{}).d|0));
  return `<div class="sbt ${t?'b':'r'}"><h4>${t?'藍隊':'紅隊'}<b>${G.score[t]}</b></h4><table><tr><th>名字</th><th>淘汰</th><th>出局</th><th>爆頭</th>${ctf?`<th>${FM?FM.unit:'奪旗'}</th>`:''}</tr>${L.map(row).join('')}</table></div>`;};
 const half=q=>{const A=G.fighters.slice().sort((a,b)=>(b.pts||0)-(a.pts||0)),n=Math.ceil(A.length/2),o=q?n:0,L=A.slice(o,o+n);return `<div class="sbt pl"><h4>第 ${o+1} – ${o+L.length} 名</h4><table><tr><th>名字</th><th>染到</th><th>被染</th><th>洗回</th><th>分數</th></tr>${L.map(row).join('')}</table></div>`;};
 const h=`<div class="sbh">${esc(G.boardTitle?G.boardTitle():'')}</div><div class="sbw">${dy?half(0)+half(1):tab(0)+tab(1)}</div>`;if(h!==boardKey){boardKey=h;el.innerHTML=h;}
}

/* ---------- every frame ---------- */
export function hudStep(dt,held){
 const T=performance.now()/1000,P=G.player;
 radar(dt,T);lineup();pings(T);board(dt,held);
 if(DIRS.length){const c=Math.cos(P.yaw),s=Math.sin(P.yaw);for(let i=DIRS.length-1;i>=0;i--){const q=DIRS[i];q.t+=dt;if(q.t>1.5){q.el.remove();DIRS.splice(i,1);continue;}
  const dx=q.x-P.x,dz=q.z-P.z,a=Math.atan2(dx*c-dz*s,-dx*s-dz*c);q.el.style.transform=`rotate(${a.toFixed(3)}rad)`;q.el.style.opacity=Math.min(1,(1.5-q.t)*1.4).toFixed(2);}}
}
