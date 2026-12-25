/* 染色大戰: nobody is ever out. Every ball of the other side covers you in a little more of their colour, wherever it lands on you, and one that
   bursts beside you spatters you too. Covered all over, you change sides on the spot and shoot for them. Balls of your own colour wash a team-mate clean.
   The side with fewer people shoots bigger, faster and stronger, so the last ones left are the most dangerous. When time is up the bigger side wins.
   f.hp is how much of your own colour is left (100 = clean). */
import * as THREE from 'three';
import {TEAM_COL,SIZE,LAND,burst} from './paint.js';
import {blocked} from './physics.js';
import {sfx} from './sound.js';
import {goggles,hex} from './hudx.js';

const BODY=16,HEAD=24,SPLASH=8,NEAR=1.25,WASH=17,WSPLASH=8,OVER=30;
let G=null,H=null;
export function initDye(g,h){G=g;H=h;}
export const dyeing=()=>!!G&&G.mode==='dye';
const count=t=>{let n=0;for(const f of G.fighters)if(f.team===t)n++;return n;};
/* what being fewer gives: k = how much more a ball covers, rof = how much faster the marker shoots, take = how much of theirs sticks to you, big = size of the balls */
const NONE={k:1,rof:1,take:1,big:1,r:0};
export function boost(t){if(!dyeing())return NONE;const n=count(t),m=count(1-t),r=Math.max(0,(m-n)/Math.max(1,m+n));return r?{k:1+1.7*r,rof:1+.75*r,take:1-.72*r,big:1+.9*r,r}:NONE;}
const UP=new THREE.Vector3(0,1,0),_v=new THREE.Vector3();
export function startDye(){G.ot=0;SIZE[0]=SIZE[1]=1;LAND.fn=null;document.body.classList.toggle('dyem',dyeing());if(!dyeing())return;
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
  if(att&&att.st&&att!==f){att.dye.wa+=g;while(att.dye.wa>=50){att.dye.wa-=50;att.st.c++;if(att.isPlayer)H.saved(f);}}return 'wash';}
 const gear=f.isPlayer&&G.gear?G.gear.arm.dmg:f.dmgK||1;
 f.hp-=n*gear*boost(t).k*boost(f.team).take*(f.dye&&f.dye.safe>0?.5:1);f.dye.q=0;if(f.hp>0)return 'dye';
 f.hp=0;H.turned(f,att,t);return 'turn';}
/* the oldest foreign paint comes off the suit */
function wipe(f,n){while(n-->0&&f.splats&&f.splats.length){const m=f.splats.shift();m.parent&&m.parent.remove(m);m.geometry.dispose();}}
/* the whole screen in your new colour for a moment, with what to do now */
let bt=0;function banner(t){const e=document.getElementById('dyb');if(!e)return;const n=q=>q?'藍':'紅';e.className=t?'b':'r';e.innerHTML=`<b>你現在是${n(t)}隊</b><span>打${n(1-t)}色的人</span>`;e.hidden=false;void e.offsetWidth;e.classList.add('go');clearTimeout(bt);bt=setTimeout(()=>{e.hidden=true;},2500);}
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
 if(decide&&live())for(const f of G.fighters){f.dye.q+=dt;if(f.dye.safe>0)f.dye.safe-=dt;/* left alone for a while, paint dries and flakes off slowly */if(f.dye.q>5&&f.hp<100&&f.alive)f.hp=Math.min(100,f.hp+4*dt);}}
/* true when the match is over with this change of sides */
export function dyeOver(t){const n=count(1-t);if(!n){H.end(t,'所有人都變成'+H.tname(t)+'了');return true;}if(G.ot){const a=count(0),b=count(1);if(a!==b){H.end(a>b?0:1,'延長賽分出勝負');return true;}}return false;}
export function dyeTime(){const a=count(0),b=count(1);if(a!==b)H.end(a>b?0:1,'時間到，'+H.tname(a>b?0:1)+'人比較多');else if(!G.ot){G.ot=1;G.time=OVER;H.say('人數一樣！延長賽：下一個被染的決定勝負');sfx.horn();}else H.end(-1,'延長賽也沒有人被染，平手');}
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
export function hunch(f){let b=null,bd=1e9;for(const e of G.fighters)if(e.team!==f.team&&e.alive){const d=Math.hypot(e.x-f.x,e.z-f.z)*(.7+.6*Math.random());if(d<bd){bd=d;b=e;}}return b?{x:b.x+(Math.random()-.5)*9,z:b.z+(Math.random()-.5)*9,guess:true}:null;}
/* a player's own points: 100 for everybody won over, 50 for every half person washed clean; they stay when you change sides */
export const points=s=>(s.k|0)*100+(s.c|0)*50;
