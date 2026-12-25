/* 染色大戰: nobody is ever out. Every ball of the other side covers you in a little more of their colour, wherever it lands on you, and one that
   bursts beside you spatters you too. Covered all over, you change sides on the spot and shoot for them. Balls of your own colour wash a team-mate clean.
   The side with fewer people shoots bigger, faster and stronger, so the last ones left are the most dangerous. When time is up the bigger side wins.
   f.hp is how much of your own colour is left (100 = clean). */
import * as THREE from 'three';
import {TEAM_COL,SIZE,LAND,burst} from './paint.js';
import {blocked} from './physics.js';
import {sfx} from './sound.js';
import {goggles,hex} from './hudx.js';

const BODY=16,HEAD=24,SPLASH=8,NEAR=1.25,WASH=17,WSPLASH=8;
let G=null,H=null;
export function initDye(g,h){G=g;H=h;}
export const dyeing=()=>!!G&&G.mode==='dye';
const count=t=>{let n=0;for(const f of G.fighters)if(f.team===t)n++;return n;};
/* what being fewer gives: k = how much more a ball covers, rof = how much faster the marker shoots, take = how much of theirs sticks to you, big = size of the balls */
const NONE={k:1,rof:1,take:1,big:1,r:0};
export function boost(t){if(!dyeing())return NONE;const n=count(t),m=count(1-t),r=Math.max(0,(m-n)/Math.max(1,m+n));return r?{k:1+1.7*r,rof:1+.75*r,take:1-.72*r,big:1+.9*r,r}:NONE;}
const UP=new THREE.Vector3(0,1,0),_v=new THREE.Vector3();
export function startDye(){G.crown=-1;last=0;lk='';lt=0;for(const f of G.fighters)f.pts=0;SIZE[0]=SIZE[1]=1;LAND.fn=null;document.body.classList.toggle('dyem',dyeing());if(!dyeing())return;
 for(const f of G.fighters)f.dye={wa:0,q:99,w:null,t:0,side:f.team};G.score=[count(0),count(1)];if(!(G.net&&G.net.guest))LAND.fn=landed;}
export function stopDye(){clearTimeout(bt);{const e=document.getElementById('dyb');if(e)e.hidden=true;}LAND.fn=null;SIZE[0]=SIZE[1]=1;document.body.classList.remove('dyem');}
const live=()=>!(G.inter>0)&&!(G.cd>0)&&!G.over;
/* a ball on somebody (the game has already put its paint on the suit). Returns 'wash' | 'dye' | 'turn' | '' */
export function dyeHit(f,att,ball,head){return cover(f,att,ball.team,(ball.team===f.team?WASH:head?HEAD:BODY)*(ball.dmg||1));}
/* a ball that burst on something: whoever is right beside it, with nothing in between, gets some of it */
function landed(b,P){if(!live())return;const R=NEAR*SIZE[b.team],l=Math.hypot(b.v.x,b.v.z)||1,x=P.x-b.v.x/l*.12,z=P.z-b.v.z/l*.12;
 for(const f of G.fighters){if(!f.alive||f.inv>0||f.id===b.owner)continue;const dx=f.x-P.x,dz=f.z-P.z;if(dx*dx+dz*dz>R*R)continue;
  const y=Math.max(.15,Math.min(1.6-.45*(f.cr||0),P.y)),d=Math.hypot(dx,P.y-y-(f.y||0),dz);if(d>=R||blocked(x,z,f.x,f.z,Math.max(.35,Math.min(1.1,P.y))))continue;
  const own=b.team===f.team;if(own&&f.hp>=100)continue;const att=G.fighters[b.owner],r=cover(f,att,b.team,(own?WSPLASH:SPLASH)*(1-.55*d/R)*Math.min(1.5,b.dmg||1));
  if(r&&att&&att.isPlayer)H.mark(r==='wash'?'w':r==='turn'?'k':'s');}}
function cover(f,att,t,n){
 if(!live()||!f.alive)return '';
 if(t===f.team){if(f.hp>=100)return '';const g=Math.min(100-f.hp,n);f.hp+=g;wipe(f,1);if(att&&!att.dye)att=null;
  if(att&&att.st&&att!==f){att.dye.wa+=g;while(att.dye.wa>=50){att.dye.wa-=50;att.st.c++;att.pts=(att.pts||0)+WASHED;if(att.isPlayer)H.saved(f);}}return 'wash';}
 const gear=f.isPlayer&&G.gear?G.gear.arm.dmg:f.dmgK||1;
 f.hp-=n*gear*boost(t).k*boost(f.team).take*(f.dye&&f.dye.safe>0?.5:1);f.dye.q=0;if(f.hp>0)return 'dye';
 f.hp=0;H.turned(f,att,t);return 'turn';}
/* the oldest foreign paint comes off the suit */
function wipe(f,n){while(n-->0&&f.splats&&f.splats.length){const m=f.splats.shift();m.parent&&m.parent.remove(m);m.geometry.dispose();}}
/* the whole screen in your new colour for a moment, with what to do now */
let bt=0;function banner(t){const e=document.getElementById('dyb');if(!e)return;const n=q=>q?'藍':'紅';e.className=t?'b':'r';e.innerHTML=`<b>你現在是${n(t)}隊</b><span>打${n(1-t)}色的人，繼續搶第一名</span>`;e.hidden=false;void e.offsetWidth;e.classList.add('go');clearTimeout(bt);bt=setTimeout(()=>{e.hidden=true;},2500);}
/* a team-mate under the crosshair */
export function mateAt(p,cam){if(!dyeing())return null;const cp=Math.cos(p.pitch),fx=-Math.sin(p.yaw)*cp,fy=Math.sin(p.pitch),fz=-Math.cos(p.yaw)*cp;
 for(const m of G.fighters){if(m===p||m.team!==p.team||!m.alive)continue;const dx=m.x-p.x,dz=m.z-p.z,d=Math.hypot(dx,dz);if(d>30||d<.5||dx*fx+dz*fz<=0)continue;
  const o=Math.abs(dx*fz-dz*fx)/Math.max(.05,cp),y=cam.position.y+fy/Math.max(.05,cp)*d;if(o<.34&&y>.1&&y<1.95-.45*(m.cr||0)&&!blocked(p.x,p.z,m.x,m.z,1.2))return m;}
 return null;}
/* f belongs to the other side from now on: colours, thoughts, scores (host and friends' browsers alike) */
export function changeSide(f,t){
 if(f.team===t)return;const man=f.isPlayer||f.net!=null;f.team=t;f.hp=100;f.inv=man?2.6:1.6;f.dye={wa:0,q:99,w:null,t:0,side:t,safe:man?10:0};/* people get a moment to look round, and then some seconds in which paint sticks less: not one colour after the other */
 if(f.s){wipe(f,99);f.s.setTeam(t);}else f.arms.setTeam(t);
 if(f.ai){const a=f.ai;a.tgt=a.mem=a.goal=a.via=a.route=null;a.rkey=null;a.peek=false;a.spot={};a.bad=[];a.recent=[];a.think=.35;a.burst=0;a.order=0;}
 for(const m of G.fighters){if(m.dye&&m.dye.w===f)m.dye.w=null;if(m.ai){if(m.ai.tgt===f)m.ai.tgt=null;if(m.ai.spot)m.ai.spot[f.id]=0;}}
 const c=TEAM_COL[t];for(const y of [.45,1,1.5]){_v.set(f.x,y,f.z);burst(_v,UP,c,14,3.6);}
 sfx.dye&&sfx.dye(f.isPlayer?null:{x:f.x,y:1,z:f.z});
 if(f.isPlayer){banner(t);f.shake=.8;}
 G.score=[count(0),count(1)];}
/* every frame, for everybody */
export function stepDye(dt,decide){
 const c=document.body.classList,b=G.player.team===1;if(c.contains('sideb')!==b||c.contains('sider')===b){c.toggle('sideb',b);c.toggle('sider',!b);}
 for(const t of [0,1])SIZE[t]=boost(t).big;
 if(decide&&live())for(const f of G.fighters){f.dye.q+=dt;if(f.dye.safe>0)f.dye.safe-=dt;/* left alone for a while, paint dries and flakes off slowly */if(f.dye.q>5&&f.hp<100&&f.alive)f.hp=Math.min(100,f.hp+4*dt);}
 if(decide&&live())scoring(dt);pop();table(dt);}
/* everybody plays for a place of their own: your side only lends a hand until you are dyed again. Points: 100 for everybody dyed (twice that for the one
   with the crown) and some of theirs on top, 50 for every half person washed clean, and a little every second for each person on your side */
const HIT=100,ROB=50,WASHED=50;
export const ranking=()=>G.fighters.slice().sort((a,b)=>(b.pts||0)-(a.pts||0)||((a.st||{}).d|0)-((b.st||{}).d|0)||a.id-b.id);
export const rankOf=f=>ranking().indexOf(f)+1;
export const crowned=f=>!!f&&dyeing()&&G.crown===f.id;
export function gain(by,f){const c=crowned(f)?2:1,rob=Math.min(f.pts||0,ROB*c);f.pts=(f.pts||0)-rob;if(by&&by!==f)by.pts=(by.pts||0)+HIT*c+rob;}
function scoring(dt){for(const f of G.fighters)f.pts=(f.pts||0)+dt*G.score[f.team]/5;
 const T=ranking()[0],C=G.fighters[G.crown];/* the crown goes over only with a clear lead */if(T&&T.pts>=100&&T!==C&&(!C||T.pts>(C.pts||0)+10)){G.crown=T.id;H.say((T.isPlayer&&!G.net?'你':T.name)+' 拿到皇冠！染到他分數加倍');}}
/* your own points going up or down, under the crosshair */
let last=0,pt=0,lt=0,lk='';
function pop(){const P=G.player,d=Math.round((P.pts||0)-last);if(Math.abs(d)<20){if(d<0||d>4)last=P.pts||0;return;}last=P.pts||0;const e=document.getElementById('dyp');if(!e)return;e.textContent=(d>0?"+":"−")+Math.round(Math.abs(d)/5)*5;e.className=d>0?'up':'dn';void e.offsetWidth;e.classList.add('go');clearTimeout(pt);pt=setTimeout(()=>{e.textContent='';},1100);}
/* the first three and you */
function table(dt){lt-=dt;if(lt>0)return;lt=.4;const e=document.getElementById('dyl');if(!e)return;const L=ranking(),P=G.player,me=L.indexOf(P);const row=(f,i)=>[i+1,f.isPlayer?'你':f.name||'',Math.floor(f.pts||0),f.team,f===P,crowned(f)];
 const R=L.slice(0,3).map(row);if(me>2)R.push(row(P,me));const k=JSON.stringify(R);if(k===lk)return;lk=k;e.replaceChildren(...R.map(([n,name,p,t,m,c])=>{const d=document.createElement('div');d.className=(t?'b':'r')+(m?' me':'')+(c?' cr':'');for(const [g,x] of [['i',n],['span',name],['b',p]]){const q=document.createElement(g);q.textContent=x;d.append(q);}return d;}));}
/* everybody has the same colour: there is nobody left to dye, so half of them change over and it goes on */
export function dyeOver(t){if(count(1-t))return;const L=ranking();L.forEach((f,i)=>{if((i%4===1||i%4===2)&&L.length>1)HOOKED(f,1-t);else f.inv=2.6;});H.say('全部同一隊！重新分隊');}
const HOOKED=(f,t)=>{H.shift(f,t);changeSide(f,t);};
export function dyeTime(){const T=ranking()[0];H.end(-1,T.isPlayer&&!G.net?'你的分數最高':T.name+' 的分數最高');}
/* what the result shows: places instead of sides */
export function dyeResult(o){const L=ranking(),P=G.player,r=L.indexOf(P)+1;o.rank=r;o.win=r===1?1:r<=3?0:-1;o.pts=Math.floor(P.pts||0);o.top=L.slice(0,3).map(f=>({name:f.isPlayer?'你':f.name,me:f===P,team:f.team,p:Math.floor(f.pts||0)}));return o;}
/* a computer player with nobody to shoot at washes the dirtiest team-mate it can see nearby (two on one person at most) */
export function washing(f,dt){
 const D=f.dye;if(!dyeing()||!D||f.ai.tgt){if(D)D.w=null;return null;}
 const ok=(m,h)=>m.alive&&m!==f&&m.team===f.team&&m.hp<h&&Math.hypot(m.x-f.x,m.z-f.z)<13&&!blocked(f.x,f.z,m.x,m.z,1.2);
 D.t-=dt;if(D.t>0)return D.w&&D.w.hp<99.5&&D.w.team===f.team?D.w:D.w=null;D.t=.3+Math.random()*.2;
 if(D.w&&ok(D.w,99.5))return D.w;let b=null,bh=101;
 for(const m of G.fighters){if(!ok(m,68)||m.hp>=bh)continue;let n=0;for(const q of G.fighters)if(q!==f&&q.dye&&q.dye.w===m)n++;if(n<2){b=m;bh=m.hp;}}
 return D.w=b;}
/* everybody is mixed up after a while, so "forward" is not a matter of the colour but of where the nearest opponent is */
export function sideOf(f){if(!dyeing())return f.team;let b=null,bd=1e9;for(const e of G.fighters)if(e.team!==f.team&&e.alive){const d=Math.hypot(e.x-f.x,e.z-f.z);if(d<bd){bd=d;b=e;}}
 const D=f.dye;if(!D)return f.team;if(b&&Math.abs(b.z-f.z)>2.5)D.side=b.z<f.z?0:1;return D.side;}
/* where the others roughly are, for somebody who sees nobody */
export function hunch(f){let b=null,bd=1e9;for(const e of G.fighters)if(e.team!==f.team&&e.alive){const d=Math.hypot(e.x-f.x,e.z-f.z)*(.7+.6*Math.random())*(crowned(e)?.6:1);if(d<bd){bd=d;b=e;}}return b?{x:b.x+(Math.random()-.5)*9,z:b.z+(Math.random()-.5)*9,guess:true}:null;}
