/* match: four modes (elimination rounds, capture the flag, arcade, giant 10v1), the player (first person) and the computer players */
import {season} from './seasons.js';
import {FEST,fest,initFest,festStart,festClear,festStep} from './fest.js';
import {HUE} from './outfit.js';
import * as THREE from 'three';
import {HX,HZ} from './world.js';
import {OBS} from './layout.js';
import {SN} from './snowfeet.js';
import {Body,FPArms,MUZZLE,muzzleOf} from './soldier.js';
import {gunShot} from './gunfx.js';
import {collide,blocked} from './physics.js';
import {findPath,clear} from './nav.js';
import {watch,watchStart,watchStop,watchKill,watchDeath,watchSpawn,spotValue,likelyFoe,styleOf} from './brain.js';
import {fire,muzzleClear,updatePaint,paintMat,TEAM_COL,resetPaint,setBallSize,setWind,EAR,WIND,WK,flight,GRAV,aimPoint} from './paint.js';
import {keys,mouse,takeMouse,tapped,stick} from './input.js';
import {DETAIL,loadLight,lightOf} from './assets.js';
import {GUNS,balOf,dressed} from './meta.js';
import {SKINS} from './cosmetics.js';
import {matchTitle,killNotice} from './titles.js';
import {sfx,listener,ambience} from './sound.js';
import {initSnow,stepSnow,freeze,unfreezeQuiet,clearSnow,readySnow,rescue,SNOW_COL} from './snow.js';
import {initDye,startDye,stopDye,stepDye,dyeing,dyeHit,changeSide,dyeOver,dyeTime,washing,sideOf,hunch,boost,mateAt,gain,rankOf,crowned,dyeResult} from './dye.js';
import {initHud,radarMap,hudStep,hitFrom,goggles,clearHud,crosshair,marker,big,addPing,PINGS,hex} from './hudx.js';
import {RL,ammoAt,ballsOut,podCount} from './reload.js';
import {NAME} from './lang.js';

const EYE=1.62,SPEED=6,MAG=75,ROF=11,GIANT=1.6,RESPAWN=4,LIVES=15;
const $=id=>document.getElementById(id);

export const MODES={
 elim:{name:'淘汰賽',tag:'5v5 · 回合制',art:'official',info:'不會重生。把對方整隊淘汰就贏下一回合，先贏 3 回合的隊伍獲勝。'},
 ctf:{name:'奪旗賽',tag:'5v5 · 搶旗',art:'ctf',info:'一定要奪旗：搶到對方的旗子、跑回自己的旗台，才贏下這回合。把對方整隊淘汰不算贏，還是要去把旗子搶回來；時間到沒人奪旗就算平手。不會重生，先贏 3 回合獲勝（最多 5 回合）。'},
 dye:{name:'染色大戰',tag:'被染就換隊 · 搶第一名',art:'dye',info:'大家都是為自己搶分數，3 分鐘後分數最高的人是冠軍。漆噴到對手身上哪裡都算，染滿了他就變成你的隊友，你拿 100 分，還搶走他一些分數。對隊友噴可以把他洗乾淨，也有 50 分。自己這隊人越多，分數加得越快。第一名有皇冠，染到他分數加倍。人少的那隊漆彈更強。'},
 arcade:{name:'街機',tag:'5v5 · 即時重生',art:'arcade',info:'3 分鐘內不停重生，淘汰對手比較多的隊伍獲勝。'},
 snow:{name:'雪人大作戰',tag:'5v5 · 聖誕限定',art:'snow',sea:'xmas26',info:'被雪球打中就會變成雪人。隊友站在旁邊 2 秒就能把你解凍，同一回合被打中越多次，解凍越久；整隊都變成雪人就輸掉這回合。先贏 3 回合獲勝。'},
 mis:{name:'故事任務',tag:'',art:'official',info:'',hidden:1},
 giant:{name:'巨人 10v1',tag:'10v1 · 巨人戰',art:'giant',info:'10 個人對抗 1 個巨人。打倒巨人就贏；隊友的重生次數用完，或時間到，巨人就贏。巨人很耐打，要大家一起集火。'}
};
for(const k in FEST)MODES[k]=FEST[k].card;
/* computer players: aim spread, reaction time, rest between bursts, turn speed */
/* lead: how much of a runner's movement they aim ahead for (a ball takes a quarter of a second to cross 20 m) */
export const DIFFS=[{name:'新手',err:2.4,think:.6,rest:2.3,turn:3.2,react:.9,lead:.15},{name:'標準',err:1.12,think:.3,rest:1.05,turn:6,react:.45,lead:.6},{name:'地獄',err:.52,think:.15,rest:.55,turn:9,react:.22,lead:.95}];
const TIME={snow:150,elim:120,ctf:150,arcade:180,giant:180,dye:180};for(const k in FEST)TIME[k]=FEST[k].time;
/* match rules (the round modes play like real paintball): one hit and you're out; armour plates stop a hit or two.
   Arcade and Giant keep health. Reloading is endless everywhere (a pods: n entry here would limit it again). */
const RULES={elim:{oneHit:1},ctf:{oneHit:1},snow:{oneHit:1,freeze:1}};
/* a story mission (mission.js) brings its own people, places, goals and rules */
export const MISSION={cur:null};
export const ruleOf=m=>m==='mis'&&MISSION.cur?MISSION.cur.rule||{}:RULES[m]||{};
const WIN_AT={elim:3,ctf:3,snow:3};

/* extra modes (training range) plug in here: setup(list), step(dt), hit(f,head,att,ball), bot(f,dt), line() */
const CUSTOM={};export function registerMode(name,impl){CUSTOM[name]=impl;}
/* online play (net.js) listens here: shots, hits, outs, the feed and the round flow; it also drives friends' fighters */
export const HOOK={};
export const G={state:'menu',mode:'arcade',diff:1,side:'team',score:[0,0],time:180,fighters:[],player:null,sens:1,
 round:1,inter:0,cd:0,cdN:0,slow:0,map:'arena',ff:true,over:null,flags:null,stats:{elims:0,hits:0,caps:0},onOver:null,winAt:null,gear:null};
const winAt=()=>G.winAt||WIN_AT[G.mode];
/* what a match counts for you: also the best streak, a round where you took out the whole other side alone (ace), and
   rounds won as the last one standing against three or more (clutch) - for the hard permanent titles */
export const newStats=()=>({elims:0,hits:0,caps:0,heads:0,shots:0,deaths:0,streak:0,best:0,rk:0,ace:0,clutch:0,tk:0,mt:''});
/* the player's gear from the shop: marker (rate, spread, magazine, speed) and armour (damage taken, speed) */
const GG=()=>G.gear||{gun:{rof:1,spr:1,mag:MAG,spd:1},arm:{dmg:1,spd:1}};const PMAG=()=>GG().gun.mag;

/* ---------------- player ---------------- */
function makePlayer(scene){
 const p={id:0,team:0,isPlayer:true,name:'你',x:0,z:HZ-3,y:0,vy:0,vx:0,vz:0,yaw:0,pitch:0,hp:100,maxHp:100,alive:true,ammo:MAG,reload:0,cd:0,cr:0,slide:0,slideCD:0,rt:0,bob:0,ads:0,kick:0,scale:1};
 /* first person: the soldier's own arms and hands on the marker */
 p.arms=new FPArms(scene);p.vmPos=new THREE.Vector3();
 return p;
}

/* ---------------- computer players (made when a mode first needs them, then kept) ---------------- */
const NAMES=[['小紅','阿朱','火焰','楓葉','櫻桃','番茄','珊瑚','烈日','赤狐','紅豆'],['雷霆','藍鯨','閃電','海浪','冰山','藍莓','深海','天空','寒冰','藍鷹']];
const POOL=[[],[]];let GIANT_BOT=null;
function makeBot(team,name,giant){
 const s=new Body(team,G.scene,giant?1.8*GIANT:1.8,true);G.scene.add(s.root);s.setVisible(false);s.setArmor('ar_std');/* everyone on the field wears the standard vest */
 return {id:0,team,isPlayer:false,nz:name,name:NAME(name),s,giant:!!giant,scale:giant?GIANT:1,x:0,z:0,y:0,vx:0,vz:0,yaw:0,pitch:0,hp:100,maxHp:100,alive:true,ammo:9999,cd:0,cr:0,rt:0,
  ai:{goal:null,wait:0,think:0,tgt:null,burst:0,stuck:0,det:0,role:'def'},splats:[]};
}
/* everybody who is asked for comes in the colours of the side they are asked for (a match of 染色大戰 may have left them in the other ones) */
const home=(b,t)=>{if(b.team!==t){b.team=t;b.s.setTeam(t);}return b;};
function bot(team,k){while(POOL[team].length<=k){const n=POOL[team].length,N=NAMES[team];POOL[team].push(makeBot(team,N[n%N.length]+(n<N.length?'':1+(n/N.length|0))));}return home(POOL[team][k],team);}
function giantBot(){if(!GIANT_BOT)GIANT_BOT=makeBot(1,'巨人',true);return GIANT_BOT;}

/* cover spots: just behind each bunker as seen from the enemy end, for each team */
let COVER=[[],[]];
function buildCover(){
 COVER=[[],[]];
 for(const o of OBS){for(let t=0;t<2;t++){const dir=t===0?1:-1;/* team 0 (red) comes from +z, hides on the +z side */
  /* the snake is a row of touching low tubes along the side: a spot 'behind' one segment would be inside the next one, and the
     row would hold a third of all spots (bots kept drifting to the side wall). One spot on every other segment, on the field side of it */
  if(o.tag==='snake'){if(Math.round(o.z/3)%2===0)continue;const x=o.x-Math.sign(o.x)*(o.w/2+.7);COVER[t].push({x,z:o.z,o,low:1});continue;}
  for(const ox of [-.6,.6]){const x=o.x+ox*o.w*.5,z=o.z+dir*(o.d/2+.75);if(Math.abs(x)<HX-1&&Math.abs(z)<HZ-1)COVER[t].push({x,z,o});}}}
 /* a spot jammed against another bunker is moved to the nearest place a body fits */
 for(const L of COVER)L.forEach((c,k)=>{c.k=k;const p={x:c.x,z:c.z};collide(p,.42);c.x=p.x;c.z=p.z;});
}

export function initGame(scene,cam){
 buildCover();
 G.scene=scene;G.cam=cam;
 G.player=makePlayer(scene);
 /* the 5v5 roster up front, so the first match starts without a hitch */
 for(let k=0;k<5;k++){bot(0,k);bot(1,k);}
 makeFlags(scene);initSnow(G,{thawed,known:t=>{const T=now(),o=[];for(const [id,v] of INTEL[t]){const e=G.fighters.find(q=>q.id===id);if(e&&e.alive&&e.team!==t)o.push({x:v.x,z:v.z,age:T-v.t});}return o;}});initDye(G,{turned,saved,shift:(f,t)=>{HOOK.turn&&HOOK.turn(f,null,t,1);},mark:hitMarker,end:endMatch,tname,say:t=>{msg(t,'#ffd23f',3);feed(t,'#ffd23f');}});initFest(G,{css,tname,msg,feed,end:endMatch,spawn,hue:HUE,known:t=>{const T=now(),o=[];for(const [id,v] of INTEL[t]){const e=G.fighters.find(q=>q.id===id);if(e&&e.alive&&e.team!==t&&T-v.t<5)o.push(v);}return o;}});initHud(G);radarMap(G.map);G.boardTitle=()=>MODES[G.mode]?MODES[G.mode].name+(G.mode==='giant'?'':' · '+DIFFS[G.diff].name)+(rounds()?' · 第 '+G.round+' 回合':''):'';
}
/* another map: its bunkers are in place, so work out the cover spots again */
export function mapChanged(){buildCover();radarMap(G.map);}

/* ---------------- capture the flag: one flag stand at each end ---------------- */
const FLAG_HOME=[new THREE.Vector3(0,0,HZ-1.2),new THREE.Vector3(0,0,-(HZ-1.2))];/* in each team's start zone */
function makeFlags(scene){
 G.flags=[0,1].map(t=>{
  const g=new THREE.Group(),col=TEAM_COL[t];
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,2.3,8),new THREE.MeshStandardMaterial({color:0xdfe3ea,metalness:.6,roughness:.35}));pole.position.y=1.15;g.add(pole);
  const cg=new THREE.PlaneGeometry(.95,.62,12,4);cg.translate(.475,0,0);
  const cloth=new THREE.Mesh(cg,new THREE.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.25,side:THREE.DoubleSide,roughness:.6}));cloth.position.y=1.95;g.add(cloth);
  scene.add(g);g.visible=false;
  /* the stand: a glowing ring on the turf */
  const ring=new THREE.Mesh(new THREE.RingGeometry(2.5,2.8,48),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.85,side:THREE.DoubleSide,toneMapped:false}));
  ring.rotation.x=-Math.PI/2;ring.position.copy(FLAG_HOME[t]).setY(.02);scene.add(ring);ring.visible=false;
  return {team:t,g,cloth,cg,base:cg.attributes.position.array.slice(),ring,pos:FLAG_HOME[t].clone(),state:'home',carrier:null,dropT:0};
 });
}
function flagHome(F){F.state='home';F.carrier=null;F.pos.copy(FLAG_HOME[F.team]);}

/* ---------------- a match ---------------- */
export function startMatch(){tapped('ShiftLeft');tapped('ShiftRight');tapped('KeyQ');
 resetPaint();
 const P=G.player,M=G.mode;
 /* a new wind every match: calm to fresh (0-4 m/s), any direction; none in the tutorial */
 {const calm=M==='tut'||M==='tutorial'||document.body.classList.contains('tutm'),sp=calm?0:.8+Math.random()*3.4,a=Math.random()*Math.PI*2;setWind(Math.cos(a)*sp,Math.sin(a)*sp);}
 for(const b of [...POOL[0],...POOL[1],GIANT_BOT])if(b){b.inMatch=false;b.s.setVisible(false);}
 P.team=0;P.giant=false;P.scale=1;P.lh=!!(G.S&&G.S.lh);P.swT=P.sww=0;
 const list=[P],MI=M==='mis'?MISSION.cur:null;
 for(const b of [...POOL[0],...POOL[1],GIANT_BOT])if(b){b.name0=null;b.name=NAME(b.nz);b.mgun=null;b.rsp=0;b.dmgK=1;if(b.giant&&M!=='mis'&&b.s.wantArmor!=='ar_std'){b.s.setArmor('ar_std');b.s.setLook('none','none');}}
 const C=CUSTOM[M];
 if(C){C.setup(list,bot);}
 else if(MI)MI.setup(list,bot,giantBot);
 else if(M==='giant'){
  if(G.side==='giant'){P.team=1;P.giant=true;P.scale=GIANT;for(let k=0;k<10;k++)list.push(bot(0,k));}
  else{for(let k=0;k<9;k++)list.push(bot(0,k));list.push(giantBot());}
 }else if(G.lineup){/* online room: the host's slot board decides who plays on which side; a friend takes a computer
   player's place (net.js), 'ai' slots get a computer player, empty slots stay empty */
  list.length=0;const k=[0,0];
  for(const s of G.lineup){if(s.who==='host'){P.team=s.team;list.push(P);}
   else if(s.who!=null){const b=bot(s.team,k[s.team]++);b.wantNet=s.who==='ai'?null:s.who;list.push(b);}}
 }else if(G.duel){list.push(bot(1,0));}/* online 1v1: just you and one friend */
 else{const n=G.crowd||5;/* the crowd test: 25 a side */for(let k=0;k<n-1;k++)list.push(bot(0,k));for(let k=0;k<n;k++)list.push(bot(1,k));}
 list.forEach((f,i)=>{f.id=i;f.inMatch=true;f.st={k:0,d:0,h:0,c:0};});clearHud();P.col=G.gear&&G.gear.paint||null;for(const f of list){if(!f.isPlayer)f.col=null;if(M==='snow')f.col=SNOW_COL[f.team];f.frozen=false;f.sv=0;}clearSnow();if(M==='snow')readySnow(list);setBallSize(M==='snow'?2.1:1);for(const f of list)if(f.s)f.s.setHat(M==='snow'||M==='mis'&&G.map==='snow');
 /* places on the start line, and the computer players' jobs in capture the flag (two runners per team) */
 for(const t of [0,1]){const tm=list.filter(f=>f.team===t&&!f.giant);let na=0;tm.forEach((f,k)=>{f.slot=k;f.nTeam=tm.length;if(f.ai){f.ai.role=M==='ctf'&&na<2?'att':'def';if(f.ai.role==='att')na++;}});}
 G.fighters=list;
 G.score=[0,0];G.round=1;G.inter=0;G.over=null;G.stats=newStats();G.lives=LIVES;
 for(const F of G.flags){flagHome(F);F.g.visible=M==='ctf';F.ring.visible=M==='ctf';F.ring.position.y=.02+SN.deep*1.35;}
 G.cd=0;G.slow=0;P.arms.setTeam(P.team);if(M==='dye'){P.col=null;}startDye();festStart(list);
 if(C){watchStop();G.time=0;C.start&&C.start();return;}
 /* the bots learn from the people in real matches (the host's browser watches everyone in a room) */
 if((['elim','ctf','arcade','snow'].includes(M)||FEST[M])&&!(G.net&&G.net.guest))watchStart();else watchStop();
 armBots();if(MI)MI.start();if(P.arms)P.arms.setOutfit((G.gear||{}).fit||'none',P.team);
 newRound();
}
/* before the first round: a splash of paint on someone of each side (suit and vest), so that its shader exists before the first real hit.
   Returns what takes it off again */
export function trialPaint(){
 const L=[],a=new THREE.Vector3(),d=new THREE.Vector3();
 for(const t of [0,1]){const f=G.fighters.find(q=>q.s&&q.team===t&&q.alive&&!q.giant);if(!f)continue;f.s.update(1/60,f,G.cam);d.set(Math.sin(f.yaw),0,Math.cos(f.yaw));
  for(const y of [1.25,.45,.8]){a.set(f.x-d.x*.2,y,f.z-d.z*.2);const s=f.s.paintAt(a,d,paintMat(f.col||TEAM_COL[1-t]),.18);if(s)L.push(s);}}
 return ()=>{for(const s of L){s.parent&&s.parent.remove(s);s.geometry.dispose();}};
}
/* what to do, in one line, under the countdown */
const goalOf=()=>fest()?fest().goalText:G.mode==='mis'?MISSION.cur.goalText:G.mode==='snow'?'把對面全部變成雪人，記得救隊友':G.mode==='elim'?'把對面整隊淘汰':G.mode==='ctf'?'搶對面的旗子，帶回自己的旗台':G.mode==='arcade'?'3 分鐘內淘汰越多越好':G.mode==='dye'?'搶第一名！染到人就有分數':G.player.giant?'撐住，別讓他們打倒你':'大家一起集火打巨人';
/* three, two, one: everyone can look around but not move or shoot yet. true while it runs */
export function countdown(){
 const n=Math.ceil(G.cd);if(n===G.cdN)return;G.cdN=n;
 if(n>0&&n<=3){big(n);sfx.beep();const g=$('goal');if(g)g.textContent=goalOf();}
 else if(n<=0){big('開始！','go');sfx.horn();const g=$('goal');if(g)g.textContent='';setTimeout(()=>{if(!(G.cd>0))big('');},800);}
}
/* the computer players carry the same markers you can buy, each with its own rate of fire, spread, magazine and speed
   (the long-range sniper fires slow, flat, hard-hitting shots); a new pick every match */
const BOT_GUN_W={std:.27,rapid:.18,tact:.18,heavy:.14,snp:.12,shot:.11};
function armBots(){
 INTEL[0].clear();INTEL[1].clear();
 for(const f of G.fighters){if(f.isPlayer||f.giant||f.net!=null)continue;
  let r=Math.random(),gn=GUNS[0];for(const g of GUNS){r-=BOT_GUN_W[g.id]||0;if(r<=0){gn=g;break;}}{const s=season(),L=s&&s.looks;if(L&&s.mode===G.mode&&Math.random()<.3){const q=L[Math.random()*L.length|0];gn=dressed(GUNS.find(g=>g.id===q[0]),q[1]);}}if(f.mgun)gn=GUNS.find(q=>q.id===f.mgun)||gn;
  f.gun=gn;f.s.setOutfit(season()&&season().wear&&G.mode!=='mis'&&G.mode!=='dye'&&Math.random()<(G.mode===season().mode?.5:.2)?season().wear:'none',f.team);const lk=Math.random()<.45?SKINS[1+Math.random()*16|0].id:'none';const put=()=>{if(f.gun===gn&&f.net==null){f.s.setGun(gn.model,gn.gripL||null);f.s.setLook(lk,'none');}};
  if(lightOf(gn.model))put();else{f.s.setGun('mk_std',null);loadLight(gn.model).then(put).catch(()=>{});}}
}
function newRound(){
 G.time=G.mode==='mis'?MISSION.cur.time:TIME[G.mode];G.inter=0;G.cd=3.3;G.cdN=9;G.tick=99;G.stats.rk=0;G.clutchArm=0;G.wipeSaid=0;
 for(const f of G.fighters)spawn(f,true);
 for(const F of G.flags)flagHome(F);
 if(rounds())msg('第 '+G.round+' 回合','#ffd23f',2.6);
 else if(G.mode!=='mis')msg(MODES[G.mode].name,'#ffd23f',2.6);
 HOOK.round&&HOOK.round(G.round);
}
function spawn(f,fresh){
 if(G.mode==='giant'&&!fresh&&!f.giant)G.lives=Math.max(0,G.lives-1);
 if(f.frozen)unfreezeQuiet(f);
 const sg=f.team===0?1:-1;
 if(f.giant){f.x=(Math.random()-.5)*4;f.z=sg*(HZ-3.2);}
 else{const n=f.nTeam||5,gap=Math.min(4.2,38/Math.max(1,n-1));f.x=(f.slot-(n-1)/2)*gap+(Math.random()-.5)*Math.min(2.4,gap*.6);if(f.ai){const a=f.ai;a.lane=null;a.via=null;a.peek=false;a.hurtT=99;a.stand=0;a.goal=null;a.res=null;a.guard=null;a.mode=null;a.want=null;a.modeT=0;a.recent=[];a.bad=[];a.route=null;a.rkey=null;a.stk=0;a.seed=(Math.random()*1e9)|0;}f.z=sg*(HZ-2.2);}
 f.yaw=f.team===0?0:Math.PI;f.pitch=0;
 f.maxHp=f.giant?1500:100;f.hp=f.maxHp;f.alive=true;f.vx=f.vz=0;f.cr=0;f.rt=0;f.ammo=f.isPlayer?PMAG():9999;f.inv=1.5;f.carry=null;
 f.reload=0;f.shots=0;
 {const R=ruleOf(G.mode);f.pods=R.pods!=null?R.pods:Infinity;f.dry=false;f.plates=R.oneHit?(f.isPlayer&&G.gear?G.gear.arm.plates||0:f.plates0||0):0;f.platesMax=f.plates;}
 if(f.isPlayer){f.slide=0;f.vy=0;f.y=0;f.spec=null;}
 if(G.mode==='mis')MISSION.cur.place(f,fresh);
 watchSpawn(f);
 if(f.s){for(const m of f.splats){m.parent&&m.parent.remove(m);m.geometry.dispose();}f.splats=[];f.s.revive();f.ai.goal=null;f.ai.wait=.3+Math.random()*1.2;f.ai.tgt=null;f.ai.burst=0;}
}
/* who comes back: everyone in arcade; in giant 10v1 the team, while its shared lives last */
const respawns=f=>G.mode==='mis'?!!(f&&MISSION.cur.resp(f)):G.mode==='arcade'||!!fest()||(G.mode==='giant'&&f&&!f.giant&&G.lives>0);
const rounds=()=>G.mode==='elim'||G.mode==='ctf'||G.mode==='snow';
const alive=t=>G.fighters.filter(f=>f.team===t&&f.alive).length;
const tname=t=>t===0?'紅隊':'藍隊';

/* ---------------- per-frame ---------------- */
const _v=new THREE.Vector3(),_d=new THREE.Vector3(),_o=new THREE.Vector3();
export function step(dt){
 if(G.state!=='play'&&!(G.state==='pause'&&G.net))return;
 /* the elimination that ends a round plays slowly (not online, where everyone shares one clock) */
 if(G.slow>0){G.slow-=dt;if(!G.net)dt*=G.slow>.3?.26:1-.74*Math.max(0,G.slow)/.3;}
 if(G.net&&G.net.guest){HOOK.guest(dt);return;}
 const C=CUSTOM[G.mode];
 if(C){stepPlayer(G.player,dt);for(const f of G.fighters)if(!f.isPlayer)C.bot(f,dt);C.step(dt);
  updatePaint(dt,G.fighters.map(bodyOf),onHit);
  for(const f of G.fighters)if(f.s){const vis=f.alive||f.rt<2.5;f.s.setVisible(vis);if(vis)f.s.update(dt,f,G.cam);}
  hud(dt);return;}
 if(G.cd>0){G.cd=Math.max(0,G.cd-dt);countdown();}
 else if(G.inter>0){/* between rounds, or the last seconds before the result */
  G.inter-=dt;
  if(G.inter<=0){if(G.over){finish();return;}G.round++;newRound();}
 }else{
  if(G.mode==='mis'&&!G.over)MISSION.cur.step(dt);
  G.time-=dt;{const n=Math.ceil(G.time);if(n<=10&&n>0&&n!==G.tick){G.tick=n;sfx.tick(n);}}
  if(G.time<=0){G.time=0;timeUp();}
 }
 stepPlayer(G.player,dt);
 for(const f of G.fighters)if(!f.isPlayer)stepBot(f,dt);
 apart(dt);
 if(G.inter<=0&&!(G.cd>0))watch(dt,G.fighters.filter(f=>f.isPlayer||f.net!=null));
 if(G.mode==='ctf')stepFlags(dt);if(G.mode==='snow')stepSnow(dt,true);if(G.mode==='dye')stepDye(dt,true);festStep(dt,true);
 const bodies=G.fighters.map(bodyOf);
 updatePaint(dt,bodies,onHit);
 for(const f of G.fighters)if(f.s){const vis=f.alive||f.rt<2.5&&!f.frozen;f.s.setVisible(vis);if(vis)f.s.update(dt,f,G.cam);}/* the body places itself at f.x, f.z facing f.yaw */
 hud(dt);
 HOOK.tick&&HOOK.tick(dt);
}

/* nobody stands inside anybody else: the computer players make room for each other and for people */
const _ap={x:0,z:0};
function apart(dt){const F=G.fighters,n=F.length,free=f=>!f.isPlayer&&f.net==null&&f.ai;
 for(const f of F)if(f.ai&&f.ai.room>0)f.ai.room-=dt;
 for(let i=0;i<n;i++){const a=F[i];if(!a.alive||a.frozen)continue;
  for(let j=i+1;j<n;j++){const b=F[j];if(!b.alive||b.frozen)continue;let dx=b.x-a.x,dz=b.z-a.z;const R=.7*((a.scale||1)+(b.scale||1))/2;if(dx>R||dx<-R||dz>R||dz<-R)continue;
   let d=Math.hypot(dx,dz);if(d>=R)continue;const ma=free(a),mb=free(b);if(!ma&&!mb)continue;
   /* somebody running past one who stands, or crossing another's way, gets by: pushing them would hold them up in a narrow gap */
   const va=Math.hypot(a.vx||0,a.vz||0),vb=Math.hypot(b.vx||0,b.vz||0);if(va>1.5!==vb>1.5||va>1.5&&a.vx*b.vx+a.vz*b.vz<.6*va*vb)continue;
   if(d<.02){const w=(a.id*2.4+b.id)*1.7;dx=Math.cos(w);dz=Math.sin(w);d=1;}
   const push=Math.min(R-(d===1&&R<1?0:d),2.2*dt),ux=dx/d,uz=dz/d;
   for(const [f,m,o,s] of [[a,ma,mb,-1],[b,mb,ma,1]])if(m){const k=push*(o?.5:1)*s;_ap.x=f.x+ux*k;_ap.z=f.z+uz*k;collide(_ap,.38*(f.scale||1));f.x=_ap.x;f.z=_ap.z;f.ai.room=.5;}}}}
/* the reload's sounds, each when its step comes round: lid, cap, the balls rattling in, the lid shut */
function reloadSfx(t0,t1){const at=x=>t0<x&&t1>=x;
 if(at(RL.lidOpen[0]+.03))sfx.lid(1);if(at(RL.cap[0]+.02))sfx.cap();if(at(RL.toss))sfx.toss();if(at(RL.lidClose[0]+.04))sfx.lid(0);
 const n=podCount(G.player.rlFrac),n0=ballsOut(t0,n),n1=ballsOut(t1,n);if(n1>n0&&(n1%2||n<8))sfx.ball();}
/* ---------------- how a match is won ---------------- */
function timeUp(){
 const M=G.mode;
 if(M==='ctf'){msg('時間到，沒有人奪旗','#fff',1.6);roundOver(-1);}/* capture the flag is won only by a capture */
 else if(M==='mis')MISSION.cur.timeUp();
 else if(M==='dye')dyeTime();
 else if(rounds()){const a=alive(0),b=alive(1);roundOver(a>b?0:b>a?1:-1);}
 else if(M==='giant')endMatch(1,'時間到，巨人撐下來了');
 else endMatch(G.score[0]>G.score[1]?0:G.score[1]>G.score[0]?1:-1,'時間到');
}
function checkWipe(){
 if(G.inter>0)return;
 const M=G.mode;
 if(M==='ctf'){/* a wiped-out side does not lose the round: the others still have to bring the flag home */
  const a=alive(0),b=alive(1);if(!a&&!b){roundOver(-1);return;}
  if((!a||!b)&&!G.wipeSaid){G.wipeSaid=1;const w=a?0:1;feed(tname(1-w)+'全滅！'+tname(w)+'要把旗子搶回自己的旗台才算贏','#ffd23f');
   if(G.player.team===w&&G.player.alive)msg('對手全滅！去搶旗、帶回旗台','#ffd23f',2.6);
   else if(G.player.team!==w)msg('全隊被淘汰了…對面還得奪旗才算贏','#ff6b7a',2.6);}}
 else if(rounds()){if(!alive(0))roundOver(1);else if(!alive(1))roundOver(0);}
 else if(M==='giant'){const gt=G.fighters.find(f=>f.giant);if(gt&&!gt.alive)endMatch(1-gt.team,'巨人倒下了');else if(!alive(gt?1-gt.team:0)&&G.lives<=0)endMatch(gt?gt.team:1,'隊友的重生次數用完了');}
}
function roundOver(w){
 if(w>=0)G.score[w]++;
 roundStats(w);
 let done=w>=0&&G.score[w]>=winAt();
 msg(w<0?'這回合平手':tname(w)+' 贏下第 '+G.round+' 回合',w<0?'#fff':w===0?'#ff6b7a':'#5cc0ff',2.6);
 HOOK.rend&&HOOK.rend(w);
 /* capture the flag has at most 5 rounds (rounds with no capture can be draws) */
 if(!done&&(G.mode==='ctf'?G.round>=winAt()*2-1:G.round>=winAt()*2+2)){/* the others: a match with one draw after another ends too */const s=G.score,ww=s[0]>s[1]?0:s[1]>s[0]?1:-1;endMatch(ww,'打完 '+G.round+' 回合');return;}
 if(done)endMatch(w,tname(w)+' 先贏 '+winAt()+' 回合');else G.inter=3;
}
function endMatch(w,why){
 if(G.over)return;
 HOOK.over&&HOOK.over(w,why);
 const P=G.player,dr=G.mode==='dye'?dyeResult({}):null,win=dr?dr.win:w<0?0:(w===P.team?1:-1);setTimeout(()=>win>0?sfx.win():win<0?sfx.lose():0,250);
 G.over={w,why,win,mode:G.mode,map:G.map,mis:G.mode==='mis'?MISSION.cur.stars(win>0):null,score:G.score.slice(),stats:{...G.stats},mvp:G.mode==='mis'||dr?null:mvp(),...dr};
 if(dr)msg(dr.rank===1?'你是冠軍！':'第 '+dr.rank+' 名',dr.rank===1?'#ffd23f':'#fff',2.2);else msg(win>0?'勝利！':win<0?'落敗':'平手',win>0?'#ffd23f':win<0?'#ff6b7a':'#fff',2.2);
 G.inter=2.2;/* a moment on the field, then the result */
}
/* the best player on the field: eliminations count most, then flags, then staying in */
export function mvp(){let b=null,bs=-1;for(const f of G.fighters){const s=f.st;if(!s)continue;const v=s.k*3+s.c*(fest()?1.5:5)+s.h-s.d;if((s.k||s.c)&&v>bs){bs=v;b=f;}}return b?{name:b.name,me:b===G.player,team:b.team,k:b.st.k,h:b.st.h,c:b.st.c}:null;}
function finish(){G.state='over';G.onOver&&G.onOver(G.over);}

/* ---------------- capture the flag ---------------- */
function stepFlags(dt){
 const t=performance.now()/1000;
 for(const F of G.flags){
  if(G.net&&G.net.guest){flagDraw(F,t);continue;}/* a friend's browser only shows the host's flags */
  const home=FLAG_HOME[F.team];
  if(F.state==='carried'){const c=F.carrier;
   if(!c||!c.alive){F.state='dropped';F.dropT=15;F.pos.set(c?c.x:F.pos.x,0,c?c.z:F.pos.z);if(c)c.carry=null;F.carrier=null;feed(tname(F.team)+'的旗子掉在地上','#ddd');}
   else{F.pos.set(c.x,0,c.z);
    /* scored: the carrier reaches its own stand */
    const own=FLAG_HOME[c.team];if(G.inter<=0&&Math.hypot(c.x-own.x,c.z-own.z)<2.8){c.carry=null;flagHome(F);if(c.isPlayer)G.stats.caps++;if(c.st)c.st.c++;
     feed(`<b style="color:${css(c.team)}">${c.name}</b> 奪旗達陣！`,'#ffd23f');sfx.flag(c.team===G.player.team);roundOver(c.team);}}
  }
   if(F.state==='dropped'){F.dropT-=dt;if(F.dropT<=0){flagHome(F);feed(tname(F.team)+'的旗子回到旗座','#ddd');}}
  if(F.state!=='carried'){
   for(const f of G.fighters){if(!f.alive||f.carry)continue;const d=Math.hypot(f.x-F.pos.x,f.z-F.pos.z);if(d>1.3)continue;
    if(f.team===F.team){if(F.state==='dropped'){flagHome(F);feed(`<b style="color:${css(f.team)}">${f.name}</b> 奪回了旗子`,'#ddd');}}
    else{F.state='carried';F.carrier=f;f.carry=F;feed(`<b style="color:${css(f.team)}">${f.name}</b> 搶到${tname(F.team)}的旗子！`,'#ffd23f');sfx.flag(f.team===G.player.team);if(f.isPlayer)msg('拿到旗子了！帶回自己的旗座','#ffd23f',2.4);break;}}
  }
  flagDraw(F,t);
 }
}
function flagDraw(F,t){
  /* the flag itself: on its stand, on the floor, or above the carrier's back */
  const c=F.carrier;
  if(F.state==='carried'&&c){F.g.position.set(c.x,(c.scale||1)*.55,c.z);F.g.rotation.y=c.yaw+Math.PI/2;F.g.visible=!(c.isPlayer);}
  else{F.g.position.copy(F.pos);F.g.rotation.y=Math.sin(t*.4)*.3;F.g.visible=true;}
  /* a little wind in the cloth */
  const a=F.cg.attributes.position,b=F.base;for(let i=0;i<a.count;i++){const x=b[i*3];a.array[i*3+2]=Math.sin(t*5+x*6)*.06*x;}a.needsUpdate=true;
}

/* ---------------- hits ---------------- */
const _bodies=new Map();
function bodyOf(f){
 let b=_bodies.get(f);if(!b){b={f,a:new THREE.Vector3(),b:new THREE.Vector3(),head:new THREE.Vector3(),r:.27,hr:.15};_bodies.set(f,b);}
 const s=f.scale||1;b.id=f.id;b.team=f.team;b.r=.27*s;b.hr=.15*s;
 b.alive=f.alive&&!(f.inv>0);
 const top=(1.45-.45*f.cr)*s;b.a.set(f.x,.25*s,f.z);b.b.set(f.x,top,f.z);
 if(f.s)f.s.headPos(b.head);else b.head.set(f.x,(1.72-.45*f.cr)*s,f.z);
 return b;
}
/* paint stays on the suit, skinned to its bones; max: this many spots at most, the oldest goes first */
export function dab(f,P,dir,col,head,max){if(!f.s)return;const sp=f.s.paintAt(P,dir,paintMat(col),(head?.13:.18)*(f.scale||1));if(!sp)return;f.splats.push(sp);
 while(max&&f.splats.length>max){const m=f.splats.shift();m.parent&&m.parent.remove(m);m.geometry.dispose();}}
function onHit(ball,body,head,P){
 const f=body.f,att=G.fighters[ball.owner];
 if(!f.alive||!f.inMatch&&!f.isPlayer)return;
 const dir=ball.v.clone().normalize();
 if(CUSTOM[G.mode]){dab(f,P,dir,ball.col,head);
  if(att&&att.isPlayer)hitMarker(head?'h':'b');CUSTOM[G.mode].hit(f,head,att,ball);return;}
 if(G.mode==='dye'){const own=ball.team===f.team,r=dyeHit(f,att,ball,head);if(r!=='turn')dab(f,P,dir,ball.col,head,16);
  if(f.isPlayer&&r==='wash')sfx.wash();else if(f.isPlayer&&r==='dye'){sfx.hurt();flashDmg(att,ball.col,1);}
  if(att&&att.isPlayer){if(!own)G.stats.hits++;if(r)hitMarker(r==='wash'?'w':r==='turn'?'k':head?'h':'b');}
  if(r!=='turn'){HOOK.hit&&HOOK.hit(f,att,P,ball,head,false);if(!own)alarmed(f,att);}return;}
 /* friendly fire switched off in the room: a ball on a teammate leaves its paint on the suit, nothing more */
 if(!G.ff&&att&&att!==f&&att.team===f.team){dab(f,P,dir,ball.col,head,8);HOOK.hit&&HOOK.hit(f,att,P,ball,head,false,true);return;}
 const R=ruleOf(G.mode);
 if(R.oneHit&&!f.giant){/* match rules: a plate stops a body hit (it breaks), any other hit is out */
  if(!head&&f.plates>0){f.plates--;if(f.ai)f.ai.hurtT=0;if(f.isPlayer){sfx.hurt();flashDmg(att,ball.col,1);msg('護板擋下一發！剩 '+f.plates+' 片','#ffd23f',1.4);}
   dab(f,P,dir,ball.col,false);
   if(att&&att.isPlayer){hitMarker('p');if(att.team!==f.team)G.stats.hits++;}HOOK.hit&&HOOK.hit(f,att,P,ball,head,true);alarmed(f,att);return;}
  f.hp=0;}
 else{const dmg=f.giant?(head?20:10)*(ball.dmg||1):(head?100:(att&&att.giant?50:34)*(ball.dmg||1));/* the sniper hits harder *//* the giant soaks up paint: the whole team has to focus it */
 f.hp-=dmg*(f.isPlayer&&G.gear?G.gear.arm.dmg:(f.dmgK||1));}/* a friend's own armour on the host */
 dab(f,P,dir,ball.col,head);
 if(f.isPlayer){sfx.hurt();flashDmg(att,ball.col,f.hp<=0?4:2);}
 if(att&&att.isPlayer){hitMarker(f.hp<=0&&att.team!==f.team?'k':head?'h':'b');if(att.team!==f.team){G.stats.hits++;const d=Math.hypot(f.x-att.x,f.z-att.z);if(f.hp<=0&&d>(G.stats.far||0))G.stats.far=d;}}
 HOOK.hit&&HOOK.hit(f,att,P,ball,head,false);alarmed(f,att);
 if(f.hp<=0){f.alive=false;f.rt=0;if(R.freeze&&!f.giant){freeze(f);if(att&&att.team!==f.team)seen(f.team,att);/* his side has noticed where that came from */}HOOK.elim&&HOOK.elim(f,att,head);
  /* taking out your own teammate scores for the other side */
  const tk=!!att&&att!==f&&att.team===f.team;
  if(f.st)f.st.d++;if(att&&!tk&&att.st){att.st.k++;if(head)att.st.h++;}
  if(att&&!tk&&(att.isPlayer||att.net!=null))watchKill(att);if(f.isPlayer||f.net!=null)watchDeath(f);
  if(G.mode==='arcade')G.score[att&&!tk?att.team:1-f.team]++;if(fest()&&fest().out)fest().out(f,tk?null:att);
  if(att&&att.isPlayer){if(tk)teamKill(f);else playerKill(f,head);}
  if(f.isPlayer)playerDied();
  if(tk)feed(`<b style="color:${css(att.team)}">${att.name}</b><i class="kb kmate"></i><b style="color:${css(f.team)}">${f.name}</b>`+(G.mode==='arcade'?` · ${tname(1-f.team)} +1`:''),'#ffb347');
  else feed(`<b style="color:${css(att?att.team:1-f.team)}">${att?att.name:'?'}</b>${KILL_I(head)}<b style="color:${css(f.team)}">${f.name}</b>`);
  clutchCheck();
  if(f.isPlayer&&f.frozen)msg('你變成雪人了！等隊友來救','#9fe0ff',2.4);
  else if(f.isPlayer)msg(respawns(f)?'你被淘汰了':'你被淘汰了，觀戰中','#ff6b7a',2.4);
  const was=G.inter>0;checkWipe();if(!was&&G.inter>0&&!G.net)G.slow=1.25;
 }
}
/* the little badge in the feed */
const KILL_I=head=>`<i class="kb ${head?'khead':G.mode==='snow'?'ksnow':fest()&&fest().badge||'k1'}"></i>`;
const css=t=>t===0?'#ff6b8f':'#5cc8ff';
/* your eliminations: the notice with head badges, the streak, the match titles */
function playerKill(V,head,dye){const s=G.stats,n=performance.now()/1000;s.elims++;if(head)s.heads++;s.streak=(s.streak|0)+1;s.best=Math.max(s.best|0,s.streak);
 /* one after another within four and a half seconds, in one life */
 s.mk=s.streak>1&&n-(s.lk||-9)<4.5?(s.mk||1)+1:1;s.lk=n;s.multi=Math.max(s.multi||1,s.mk);let ace=false;
 if(rounds()){s.rk=(s.rk|0)+1;const foes=G.fighters.filter(f=>f.team!==G.player.team).length;if(foes>=5&&s.rk>=foes){s.ace=(s.ace|0)+1;ace=true;}}
 const t=matchTitle(s.elims),nt=t&&t!==s.mt?t:'';if(nt)s.mt=t;
 killNotice(V.name||'',css(V.team),!!head,s.streak,nt,ace?'kace':s.mk>3?'k4':s.mk>1?'k'+s.mk:head?'khead':s.streak>4?'kfire':G.mode==='snow'?'ksnow':fest()&&fest().badge||'k1',dye?'染到':undefined);}
/* 染色大戰: somebody is covered all over and changes sides */
export function turned(f,by,t){HOOK.turn&&HOOK.turn(f,by,t);if(!HOOK.guest)gain(by,f);
 if(f.st)f.st.d++;if(by&&by.st&&by!==f)by.st.k++;
 if(by&&by.isPlayer&&by!==f)playerKill({name:f.name,team:f.team},false,true);if(f.isPlayer)playerDied();
 if(!HOOK.guest)feed(`<b style="color:${css(t)}">${by?by.name:'?'}</b>${KILL_I(false)}<b style="color:${css(f.team)}">${f.name}</b> 變成<b style="color:${css(t)}">${tname(t)}</b>`);
 changeSide(f,t);if(f.isPlayer)infoT=0;
 const P=G.player,n=G.score[P.team];if(!f.isPlayer&&n===1&&f.team!==P.team)msg('只剩你一個！你的漆彈變得超強','#ffd23f',2.6);
 if(!HOOK.guest)dyeOver(t);}
/* half a person's worth of paint washed off team-mates */
export function saved(f){/* a friend's browser hears only that it counted */G.stats.saves=(G.stats.saves|0)+1;msg(f?'把 '+f.name+' 洗乾淨了':'把隊友洗乾淨了','#52e05a',1.2);}
/* a snowman set free: credit to whoever stood by it */
function thawed(f,by){if(by){feed(`<b style="color:${css(by.team)}">${by.name}</b> 救出 <b style="color:${css(f.team)}">${f.name}</b>`,'#bfe9ff');if(by.isPlayer){G.stats.saves=(G.stats.saves|0)+1;msg('救出 '+f.name+'！','#9fe0ff',1.4);}}if(f.isPlayer)msg('解凍了！快躲好','#9fe0ff',1.6);HOOK.thaw&&HOOK.thaw(f,by);}
export {thawed};
function playerDied(){G.stats.deaths=(G.stats.deaths|0)+1;G.stats.streak=0;G.stats.mk=0;}
/* you took out a teammate: no credit, and the other side gets the point in arcade */
function teamKill(V){G.stats.tk=(G.stats.tk|0)+1;sfx.hurt();killNotice(V.name||'',css(V.team),false,0,G.mode==='arcade'?'對手 +1':'','kmate');}
/* last one standing on your side against three or more: win the round from there and it counts as a clutch */
function clutchCheck(){const P=G.player;if(!rounds()||!P||!P.alive||G.inter>0)return;
 if(alive(P.team)===1&&alive(1-P.team)>=3)G.clutchArm=1;}
function roundStats(w){const P=G.player;if(w>=0&&w===P.team&&G.clutchArm&&P.alive)G.stats.clutch=(G.stats.clutch|0)+1;G.clutchArm=0;}
export {alive,giantBot,teamKill,clutchCheck,roundStats,playerKill,playerDied,spawn,msg,feed,bodyOf,MAG,newRound,stepPlayer,stepFlags,hud,bot,flashDmg,hitMarker,respawns,endMatch,finish,css,tname,FLAG_HOME,TIME,flagHome};

/* ---------------- the player ---------------- */
/* Q: the marker goes to the other hand (remembered in the settings). It dips out of sight, changes sides and comes up again; no shots meanwhile.
   The ball leaves from that side, so with the left hand you shoot past the left edge of a bunker without showing yourself */
const SWT=.36,SWU=.2;
function otherHand(p,dt,live){
 const ST=G.S||{};if(tapped('KeyQ')&&live){ST.lh=ST.lh?0:1;G.saveS&&G.saveS();}
 const lh=!!ST.lh;if(p.lh!==lh&&!(p.swT>0)&&p.reload<=0){if(live)p.swT=SWT;else p.lh=lh;}
 if(p.swT>0){const t0=p.swT;p.swT=Math.max(0,t0-dt);if(t0===SWT)sfx.swap();if(t0>SWU&&p.swT<=SWU)p.lh=lh;}
 const q=p.swT>SWU?(SWT-p.swT)/(SWT-SWU):(p.swT||0)/SWU;p.sww=q*q*(3-2*q);
}
function stepPlayer(p,dt){
 const cam=G.cam,S=p.scale||1,hold=G.inter>0||G.cd>0;/* hold: between rounds and during the countdown nobody moves or shoots */
 if(!p.alive){crosshair(6,false);tapped('KeyQ');p.swT=p.sww=0;
  p.rt+=dt;p.vx=p.vz=0;p.arms.setVisible(false);{const m0=takeMouse();if(p.frozen){p.yaw-=m0.dx*.0022*G.sens;if(tapped('KeyZ'))ping(null);}}scopeView(false,0);{const f0=(G.S&&G.S.fov)||75;if(cam.fov!==f0){cam.fov=f0;cam.updateProjectionMatrix();}}
  if(respawns(p)){if((G.net&&G.net.guest?HOOK.back(p):p.rt>RESPAWN)&&!G.over){spawn(p);msg('');}else if(!G.over)msg('你被淘汰了 · '+Math.ceil(RESPAWN-p.rt)+' 秒後重生','#ff6b7a');
   cam.position.set(p.x,.6+Math.max(0,1-p.rt)*1,p.z);return;}
  if(p.frozen){/* a snowman watches itself from behind and can look around while it waits */
   const cx=p.x+Math.sin(p.yaw)*3.1,cz=p.z+Math.cos(p.yaw)*3.1;_v.set(THREE.MathUtils.clamp(cx,-HX+.3,HX-.3),2.35,THREE.MathUtils.clamp(cz,-HZ+.3,HZ-.3));cam.position.lerp(_v,Math.min(1,dt*7));cam.lookAt(p.x-Math.sin(p.yaw)*2,1.15,p.z-Math.cos(p.yaw)*2);
   if(!G.over&&G.inter<=0){let nd=99;for(const f of G.fighters)if(f.alive&&f.team===p.team&&f!==p)nd=Math.min(nd,Math.hypot(f.x-p.x,f.z-p.z));msg(p.thaw>.02?'解凍中 '+Math.min(99,Math.round(p.thaw*100))+'%':nd<99?'你是雪人 · 最近的隊友 '+nd.toFixed(0)+' 公尺':'你是雪人','#9fe0ff');}
   return;}
  /* no respawn: after a moment, watch a teammate still in play */
  if(p.rt<1.5){cam.position.set(p.x,.6+Math.max(0,1-p.rt)*1,p.z);return;}
  if(!p.spec||!p.spec.alive)p.spec=G.fighters.find(f=>f.team===p.team&&f.alive&&!f.isPlayer)||null;
  const m=p.spec;if(m){const s=m.scale||1,fx=-Math.sin(m.yaw),fz=-Math.cos(m.yaw);
   _v.set(m.x-fx*3.2*s,2.3*s,m.z-fz*3.2*s);cam.position.lerp(_v,Math.min(1,dt*4));cam.lookAt(m.x+fx*4,1.1*s,m.z+fz*4);
   if(!G.over&&G.inter<=0)msg('觀戰中：'+m.name,'#cfd6e4');}
  return;
 }
 p.inv=Math.max(0,(p.inv||0)-dt);
 const ST=G.S||{},m=takeMouse();
 /* aim assist: the crosshair slows down over an opponent and drifts onto them a little (while aiming or shooting) */
 const tg=onCross(p),help=ST.assist&&tg&&(p.ads>.3||mouse.fire)&&tg.ang<.075;
 const GN=p.giant?{}:GG().gun,scoped=GN.scope&&p.ads>.85;/* a scoped marker (戰術長槍): zoomed view, slower turn */
 const k=.0022*G.sens*(1-.4*p.ads)*(help?.55:1)*(scoped?1.25/GN.scope:1);
 if(G.inter>0&&!G.over&&!(G.slow>0)){m.dx=m.dy=0;}
 p.swx=(p.swx||0)+(THREE.MathUtils.clamp(-m.dx*.0011,-.045,.045)-(p.swx||0))*Math.min(1,9*dt);p.swy=(p.swy||0)+(THREE.MathUtils.clamp(m.dy*.0009,-.03,.03)-(p.swy||0))*Math.min(1,9*dt);/* the marker trails a little behind a turn */
 p.yaw-=m.dx*k;p.pitch=THREE.MathUtils.clamp(p.pitch-m.dy*k*(ST.inv?-1:1),-1.45,1.45);
 if(help){const q=Math.min(1,2.2*dt);let dy=tg.yaw-p.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));p.yaw+=dy*q;p.pitch+=(tg.pitch-p.pitch)*q;}
 /* move (not between rounds) */
 const live=G.state==='play';
 let mx=0,mz=0;if(!hold&&live){if(keys.KeyW||keys.ArrowUp)mz-=1;if(keys.KeyS||keys.ArrowDown)mz+=1;if(keys.KeyA)mx-=1;if(keys.KeyD)mx+=1;
  if(stick.on){mx+=stick.x;mz+=stick.z;}}/* phone joystick: a gentle push walks slowly */
 const l=Math.max(1,Math.hypot(mx,mz));mx/=l;mz/=l;
 if(keys.ArrowLeft)p.yaw+=2.2*dt;if(keys.ArrowRight)p.yaw-=2.2*dt;
 p.slideCD=Math.max(0,p.slideCD-dt);
 /* one Shift press = one slide (holding it, or a Shift stuck by the system, never slides again) */
 const slideTap=tapped('ShiftLeft')|tapped('ShiftRight');
 if(slideTap&&p.slide<=0&&p.slideCD<=0&&mz<0&&p.y<=0&&!p.giant){p.slide=.75;p.slideCD=1.2;const s=Math.sin(p.yaw),c=Math.cos(p.yaw);p.sdx=mx*c+mz*s;p.sdz=-mx*s+mz*c;sfx.slide();G.stats.slides=(G.stats.slides|0)+1;}
 p.cr+=(((keys.KeyC||keys.ControlLeft||p.slide>0)?1:0)-p.cr)*Math.min(1,10*dt);
 otherHand(p,dt,live);
 p.ads+=((mouse.ads&&!(p.swT>.06)?1:0)-p.ads)*Math.min(1,12*dt);
 const spd=SPEED*(p.giant?.8:GG().gun.spd*GG().arm.spd)*(1-.45*p.cr)*(1-.3*p.ads)*(p.carry?.9:1),s=Math.sin(p.yaw),c=Math.cos(p.yaw),kk=Math.min(1,14*dt);
 if(p.slide>0){p.slide-=dt;const q=p.slide/.75,v=2.5+8*q*q;p.vx=p.sdx*v;p.vz=p.sdz*v;}
 else{p.vx+=((mx*c+mz*s)*spd-p.vx)*kk;p.vz+=((-mx*s+mz*c)*spd-p.vz)*kk;}
 _o.set(p.x+p.vx*dt,0,p.z+p.vz*dt);collide(_o,.4*S);p.x=_o.x;p.z=_o.z;
 if(keys.Space&&p.y<=0&&p.cr<.4&&!hold)p.vy=6.2;
 p.vy-=18*dt;p.y=Math.max(0,p.y+p.vy*dt);if(p.y===0&&p.vy<0){if(p.vy<-3){p.dip=Math.min(1,-p.vy/7);sfx.land();}p.vy=0;}p.dip=Math.max(0,(p.dip||0)-dt*4.5);
 /* camera */
 const sp=Math.hypot(p.vx,p.vz);p.bob+=sp*dt*1.7;footstep(p,sp,dt,.42);
 const bob=p.y>0?0:Math.sin(p.bob*2)*.03*Math.min(1,sp/6)*(1-p.ads);
 cam.position.set(p.x,p.y+(EYE-.55*p.cr)*S-(p.slide>0?.15:0)+bob-Math.sin((p.dip||0)*Math.PI)*.07,p.z);
 p.kick*=Math.exp(-dt*9);if(p.kick<.004)p.kick=0;p.kr=(p.kr||0)*Math.exp(-dt*11);
 /* screen shake when hit (settings can turn it off) */
 p.shake=Math.max(0,(p.shake||0)-dt*2.2);const sh=ST.shake===false?0:p.shake*p.shake;
 cam.rotation.set(p.pitch+p.kick*.03+(Math.random()-.5)*sh*.05,p.yaw+(Math.random()-.5)*sh*.05,(p.slide>0?Math.sin(p.slide/.75*Math.PI)*.08:0)+(Math.random()-.5)*sh*.04+p.kr*.012,'YXZ');
 const fov0=ST.fov||75,zt=GN.scope?Math.max(0,(p.ads-.6)/.4):0;/* the scope zooms in over the last part of raising the marker */
 cam.fov=GN.scope?(fov0-fov0*.27*Math.min(1,p.ads/.6))/(1+(GN.scope-1)*zt):fov0-fov0*.27*p.ads;cam.updateProjectionMatrix();
 scopeView(scoped,zt);
 /* first-person marker spot (camera space): hip, or raised toward the eye line when aiming; a little bob and kick */
 const a=p.ads;p.vmPos.set(.22-.16*a+Math.sin(p.bob*.5)*.004*(1-a)+p.swx*(1-.75*a),-.31+.06*a+Math.sin(p.bob)*.006*(1-a)+p.swy*(1-.75*a)-Math.sin((p.dip||0)*Math.PI)*.02+p.kick*.006,-.62+.07*a+p.kick*.045);
 if(p.sww>0){const w=p.sww;p.vmPos.x*=1-.6*w;p.vmPos.y-=.7*w;p.vmPos.z+=.12*w;}/* on its way to the other hand */
 crosshair(p.reload>0?16:5+sp*1.5*(1-.5*a)+p.kick*7*(1-.4*a)*(GN.spr||1)+(p.y>0?9:0)-3*p.cr-2.5*a,!!(tg&&tg.on));
 {const m=!(tg&&tg.on)&&mateAt(p,cam),c=$('cross'),k=m?(m.hp<99?'隊友 · 噴他洗乾淨':'隊友'):'';if(c._m!==k){c._m=k;c.classList.toggle('mate',!!k);$('dym').textContent=k;}}
 if(window.__vm)p.vmPos.fromArray(window.__vm);/* test hook */
 cam.updateMatrixWorld(true);p.arms.setVisible(true);p.arms.update(dt,p,cam,p.vmPos);if(scoped)p.arms.setVisible(false);/* looking through the scope: no marker in view (after posing, which shows it again) */
 /* shooting */
 p.cd-=dt;
 if(p.reload>0){const t0=1-p.reload/RL.T;p.reload-=dt;const t1=Math.min(1,1-p.reload/RL.T);reloadSfx(t0,t1);
  if(p.reload<=0){p.ammo=PMAG();if(GN.fx==='train')sfx.whistle();}else p.ammo=Math.max(p.ammo,ammoAt(t1,p.rlFrom||0,PMAG()));}
 if(live&&keys.KeyR&&p.reload<=0&&!(p.swT>0)&&p.ammo<PMAG()){if(p.pods>0){p.pods--;p.reload=RL.T;p.rlFrom=p.ammo;p.rlFrac=p.ammo/PMAG();}else if(!p.noPodMsg){p.noPodMsg=1;msg('沒有彈管了！省著打','#ff6b7a',1.6);}}
 if(!keys.KeyR)p.noPodMsg=0;
 /* auto-fire: shoots by itself when the crosshair is on an opponent (always, or only while aiming) */
 const autoF=ST.af&&tg&&tg.on&&(ST.af===2||p.ads>.5);
 if(live&&(mouse.fire||autoF)&&p.cd<=0&&p.reload<=0&&!(p.swT>.07)&&p.ammo>0&&!hold){/* firing works while sliding too */
  p.cd=1/(p.giant?14:ROF*GG().gun.rof*boost(p.team).rof);const np=p.giant?1:GN.n||1;p.ammo=Math.max(0,p.ammo-np);if(np>1){p.pumpT=0;setTimeout(()=>{if(G.state==='play'&&p.alive)sfx.pump();},210);}{const rc=ST.recoil==null?1:ST.recoil;p.kick=Math.min(1.5,p.kick*.35+rc*(GN.scope||np>1?1.5:1));p.kr=(Math.random()-.5)*rc;}sfx.shoot(1,p.giant?'giant':GN.id);
  cam.updateMatrixWorld(true);
  _d.set(0,0,-1).applyQuaternion(cam.quaternion);
  /* through the scope a shot goes almost exactly where the crosshair is (moving still spoils it a little) */
  const spread=(.012+sp*.002)*(1-.55*a)*(p.giant?1:GN.spr)*(scoped?.1+.04*Math.min(sp,6):1);_d.x+=(Math.random()-.5)*spread*2;_d.y+=(Math.random()-.5)*spread*2+(scoped?0:.004);_d.z+=(Math.random()-.5)*spread*2;_d.normalize();
  const bal=p.giant?null:balOf(GN);
  let dir;const d0=_d.clone();for(let q=0;q<np;q++){_d.copy(d0);if(np>1){/* a scatter shot: one ball near the middle, the others in a ring round it */const a=q*6.283/(np-1)+(G.shN=(G.shN||0)+.7),c=q?GN.cone*(1-.35*p.ads)*(.62+Math.random()*.5):.006;_v.set(1,0,0).applyQuaternion(cam.quaternion);_d.addScaledVector(_v,Math.cos(a)*c);_v.set(0,1,0).applyQuaternion(cam.quaternion);_d.addScaledVector(_v,Math.sin(a)*c*.8);_d.normalize();}
  if(scoped){/* scoped: the ball leaves just below the eye along the line of sight, so it lands on the reticle far away */
   _v.copy(cam.position).addScaledVector(_d,.6);_v.y-=.04;dir=_d.clone();}
  else{/* from the muzzle, aimed so it crosses the crosshair at the distance the marker is made for (12 m close-range, 30 m sniper) */
   _v.copy(muzzleOf(p.arms.gun.userData.model)).applyMatrix4(p.arms.gun.matrixWorld);
   const aim=cam.position.clone().addScaledVector(_d,GN.zero||15);dir=aim.sub(_v).normalize();}
  const fb=fire(p.team,p.id,_v,dir,null,bal,p.col);if(GN.fx&&!q){fb.fx=GN.fx;p.shotN=(p.shotN|0)+1;gunShot(GN.fx,p.arms.gun,_v,dir,true,{x:p.vx,z:p.vz});sfx.gunfx(GN.fx);}HOOK.fire&&HOOK.fire(p,_v,dir,bal);}heard(p);G.stats.shots=(G.stats.shots|0)+1;
  if(p.ammo===0){if(p.pods>0){p.pods--;p.reload=RL.T;p.rlFrom=0;p.rlFrac=0;}else msg('彈藥用完了！','#ff6b7a',2);}
 }
 if(live&&!hold&&(tapped('KeyZ')|tapped('Mouse1')))ping(tg);
}
/* steps: heard from everyone running nearby, quieter for yourself; crouching and walking slowly are silent */
function footstep(f,sp,dt,v){if(sp<2.7||(f.cr||0)>.5||f.slide>0||(f.y||0)>.05)return;f.sd=(f.sd||0)+sp*dt;if(f.sd<1.75*(f.scale||1))return;f.sd=0;f.sn=(f.sn|0)+1;sfx.step(v*(f.giant?2.2:1),f.isPlayer?null:{x:f.x,y:.1,z:f.z},f.sn);}
/* a ping: the spot under the crosshair, or the opponent on it. Team-mates (computer players) act on it: the two nearest go there,
   or everyone learns where that opponent is */
function ping(tg){const P=G.player,n=performance.now();if(n-(G.pingAt||0)<700)return;G.pingAt=n;let q;
 if(tg&&tg.ang<.06)q={kind:'foe',x:tg.e.x,z:tg.e.z,e:tg.e.id};
 else{_d.set(0,0,-1).applyQuaternion(G.cam.quaternion);const h=aimPoint(G.cam.position,_d,60);if(!h)return;q={kind:'go',x:h.x,z:h.z};}
 q.team=P.team;q.by=P.id;q.name='';if(G.net&&G.net.guest){HOOK.ping&&HOOK.ping(q);showPing(q);}else{obeyPing(q);showPing(q);HOOK.pinged&&HOOK.pinged(q);}}
export function showPing(q){addPing(q);sfx.ping({x:q.x,y:1,z:q.z});}
export function obeyPing(q){
 const mates=G.fighters.filter(f=>f.team===q.team&&f.alive&&f.ai&&f.net==null&&!f.giant);
 if(q.kind==='foe'){const e=G.fighters.find(f=>f.id===q.e);if(e){seen(q.team,e);for(const m of mates)if(!m.ai.tgt&&Math.hypot(m.x-e.x,m.z-e.z)<26)m.ai.mem={x:e.x,z:e.z,t:3.5};}return;}
 let c=null,bd=5;for(const k of COVER[q.team]){const d=Math.hypot(k.x-q.x,k.z-q.z);if(d<bd){bd=d;c=k;}}
 mates.filter(m=>!m.carry).sort((a,b)=>Math.hypot(a.x-q.x,a.z-q.z)-Math.hypot(b.x-q.x,b.z-q.z)).slice(0,2).forEach((m,i)=>{const a=m.ai;a.order=12;a.goal=c&&!i?{x:c.x,z:c.z,o:c.o,c}:{x:q.x+(i?1.2:0),z:q.z};a.via=null;a.route=null;a.peek=false;a.hold=3+Math.random()*2;a.mode='adv';a.modeT=0;a.want='adv';a.wantT=0;});}

/* ---------------- computer players: run between cover spots, peek and shoot; flag jobs in capture the flag ---------------- */
function flagGoal(f){
 f.ai.adv=null;f.ai.look=0;
 if(G.mode==='mis')return f.giant?null:MISSION.cur.goal(f);
 if(G.mode==='snow')return rescue(f);
 if(fest())return fest().goal?fest().goal(f):null;
 if(G.mode!=='ctf')return null;
 const own=G.flags[f.team],foe=G.flags[1-f.team],clear=!alive(1-f.team);/* nobody left on the other side: all go for the flag */
 if(f.carry){/* bring it home: bunker to bunker, a dash for the last stretch */const H=FLAG_HOME[f.team];if(Math.hypot(H.x-f.x,H.z-f.z)<13)return H;f.ai.adv=H;return null;}
 if(own.state==='carried'){/* chase the thief: the two nearest */const th=own.carrier;if(th){const mates=G.fighters.filter(m=>m.team===f.team&&m.alive&&!m.isPlayer).sort((a,b)=>Math.hypot(a.x-th.x,a.z-th.z)-Math.hypot(b.x-th.x,b.z-th.z));if(mates.indexOf(f)<2)return own.pos;}}
 if(own.state==='dropped'&&Math.hypot(own.pos.x-f.x,own.pos.z-f.z)<26)return own.pos;/* pick our flag back up */
 /* flag runners: two (the ones picked at the start first, then whoever is left), one more when ahead, everyone in the last
    minute or when nobody is left to stop them */
 let runner=clear;
 if(!runner){const mine=G.fighters.filter(m=>m.team===f.team&&m.alive&&m.ai&&!m.carry).sort((a,b)=>(a.ai.role==='att'?0:1)-(b.ai.role==='att'?0:1)||a.slot-b.slot);
  const lead=alive(f.team)-alive(1-f.team),need=G.time<60?99:2+(lead>=2?1:0);runner=mine.indexOf(f)<need;}
 if(runner){if(foe.state==='carried'&&foe.carrier){const c=foe.carrier;return _o.set(c.x+(f.slot%2?2:-2),0,c.z+(f.team===0?-2:2)).clone();}/* escort */
  /* close enough: dash for it; farther out: hop from bunker to bunker toward it */
  if(Math.hypot(foe.pos.x-f.x,foe.pos.z-f.z)<12)return foe.pos;f.ai.adv=foe.pos;}
 return null;
}
/* can f see e right now, and how quickly would it notice them (0 = not at all) */
function seeing(f,e){
 const dx=e.x-f.x,dz=e.z-f.z,d=Math.hypot(dx,dz);
 if(d>(f.giant?55:40))return 0;
 const eh=f.giant?2.4:1.3,ey=(1.3-.45*(e.cr||0))*(e.scale||1);
 if(blocked(f.x,f.z,e.x,e.z,Math.min(eh,ey)))return 0;
 if(d<2.5)return 4;/* right next to it */
 let a=Math.atan2(-dx,-dz)-f.yaw;a=Math.abs(Math.atan2(Math.sin(a),Math.cos(a)));
 let v=a<.6?1:a<1.1?.55:(a<1.8&&d<10)?.3:0;/* sharp ahead, softer to the sides, the far sides only up close, nothing behind */
 if(!v)return 0;
 v/=1+d/22;
 if((e.cr||0)>.5)v*=.6;
 if(Math.hypot(e.vx||0,e.vz||0)>3.5)v*=1.35;
 const sh=(e.shotAt||-99)-G.time;if(sh>=0&&sh<.5)v*=1.7;
 if(e.giant)v*=3;if(crowned(e))v*=1.6;
 return v;
}
/* a shot is heard by the other side nearby: they learn roughly where, not exactly, and look that way */
function heard(src){
 src.shotAt=G.time;
 for(const b of G.fighters){if(b.isPlayer||b.team===src.team||!b.alive||!b.ai||b.ai.tgt)continue;
  const d=Math.hypot(b.x-src.x,b.z-src.z);if(d>16)continue;
  const n=d*.18;b.ai.mem={x:src.x+(Math.random()-.5)*n,z:src.z+(Math.random()-.5)*n,t:1.8+Math.random()};}
}
/* would this ball meet a teammate on its way? Where they will be when it gets there counts; over the head of one who crouches is fine */
function mateAhead(f,o,d,far,bal){
 const l=Math.hypot(d.x,d.z)||1,dx=d.x/l,dz=d.z/l;
 for(const m of G.fighters){if(m===f||m.team!==f.team||!m.alive)continue;const s=m.scale||1;
  let x=m.x-o.x,z=m.z-o.z,t=x*dx+z*dz;if(t<-.3||t>far+1||Math.abs(x*dz-z*dx)>2)continue;
  const [fall,ft]=flight(bal,Math.max(0,t));x+=(m.vx||0)*ft;z+=(m.vz||0)*ft;t=x*dx+z*dz;
  if(t<-.3||t>far||Math.abs(x*dz-z*dx)>.4*s+t*.012||o.y+d.y/l*t-fall>(1.85-.45*(m.cr||0))*s)continue;return true;}
 return false;
}
/* hit by someone: look toward them and be quicker to spot them */
function alarmed(f,att){
 if(f.isPlayer||!f.ai||!att||f.ai.tgt)return;
 f.ai.mem={x:att.x+(Math.random()-.5)*2,z:att.z+(Math.random()-.5)*2,t:3};
 const sp=f.ai.spot||(f.ai.spot={});sp[att.id]=(sp[att.id]||0)+.5*(DIFFS[G.diff]||DIFFS[1]).react;
}
/* the opponent nearest the crosshair that can be seen: its angle off the crosshair, the aim that would hit its chest,
   and whether the crosshair is on its body now */
function onCross(p){
 const ey=p.y+(EYE-.55*p.cr)*(p.scale||1),cp=Math.cos(p.pitch),fx=-Math.sin(p.yaw)*cp,fy=Math.sin(p.pitch),fz=-Math.cos(p.yaw)*cp;
 let best=null;
 for(const e of G.fighters){if(e.team===p.team||!e.alive)continue;
  const s=e.scale||1,dx=e.x-p.x,dz=e.z-p.z,d=Math.hypot(dx,dz);if(d>40||d<.5)continue;
  const cy=(1.15-.45*(e.cr||0))*s-ey,l=Math.hypot(d,cy),ang=Math.acos(Math.max(-1,Math.min(1,(fx*dx+fy*cy+fz*dz)/l)));
  if(ang>.2||best&&ang>=best.ang)continue;
  if(blocked(p.x,p.z,e.x,e.z,Math.min(ey,(1.3-.45*(e.cr||0))*s)))continue;
  /* on the body: the crosshair line passes beside its middle by less than a shoulder, between knee and head height */
  const yw=Math.atan2(-dx,-dz);let lat=yw-p.yaw;lat=Math.atan2(Math.sin(lat),Math.cos(lat));const ay=ey+Math.tan(p.pitch)*d;
  best={e,ang,d,yaw:yw,pitch:Math.atan2(cy,d),on:Math.abs(lat)*d<.3*s&&ay>.35*s&&ay<(1.78-.5*(e.cr||0))*s};}
 return best;
}
/* the scope picture: black round mask with a fine reticle, shown while looking through the 戰術長槍's scope */
let _scopeOn=-1;
function scopeView(on,z){const el=$('scope');if(!el)return;const o=on?Math.min(1,z*1.6):0;if(Math.abs(o-_scopeOn)<.01)return;_scopeOn=o;el.style.opacity=o;el.hidden=o<=0;$('cross').style.opacity=1-o;}
/* ---- how a computer player decides where to go ----
   Each one has a temperament (rusher / steady / anchor; a sniper plays as an anchor), and the team shares what it has seen.
   It picks the bunker that scores best for what it is doing now: advancing, pushing when its side has more players left or
   time is short, falling back after a plate breaks or when it faces two at once, or flanking after a long stand-off.
   A good bunker is one between it and the opponents it knows about, not crowded by team-mates, on its lane, at a sensible
   distance; at the bunker it stays crouched and leans out now and then to look and shoot. */
const now=()=>performance.now()/1000;
const INTEL=[new Map(),new Map()];
function seen(team,e){INTEL[team].set(e.id,{x:e.x,z:e.z,t:now()});}
const PERSONA={rush:{push:1.6,hold:[.8,2.2],peek:[.6,1.3],flank:5,rand:3},bal:{push:1,hold:[2,4.5],peek:[1,2.2],flank:7,rand:2.6},
 anchor:{push:.45,hold:[3,6.5],peek:[1.3,2.8],flank:10,rand:2}};
/* how far a bot will shoot with its marker, and the distance it likes to fight from */
const reach=g=>g.scope?99:g.rng*1.5,likes=g=>g.scope?28:g.rng*.75;
function persona(f){const g=f.gun&&!f.giant?f.gun:null,r=Math.random(),ru=!g?.3:g.rng<20?.6:g.rng>30?.1:.3,k=g&&g.scope?'anchor':r<ru?'rush':r<ru+.45?'bal':'anchor';/* close-range markers push, long ones hang back */
 /* lean toward how people push and hold (learned): more of it the more matches have been watched */
 const P=Object.assign({k},PERSONA[k]),st=styleOf();P.push*=st.push;P.hold=P.hold.map(v=>v*st.hold);return P;}
const learnedSpot=(f,c)=>dyeing()?0:spotValue(f.team,c.x,c.z)*[.5,1,1.3][G.diff|0];
function threats(f){const out=[],T=now(),ai=f.ai;
 if(ai.tgt&&ai.tgt.alive)out.push({x:ai.tgt.x,z:ai.tgt.z});
 for(const [id,v] of INTEL[f.team]){if(T-v.t>6){INTEL[f.team].delete(id);continue;}const e=G.fighters.find(x=>x.id===id);if(!e||!e.alive||e===ai.tgt||e.team===f.team)continue;out.push(v);}
 if(ai.mem)out.push(ai.mem);
 /* no sighting at all: expect them where people usually are (learned) */
 if(!out.length){const g=dyeing()?hunch(f):likelyFoe(f.team,f);if(g)out.push(g);}
 return out.slice(0,4);}
function peekPoint(f,ai){const g=ai.goal,o=g.o;if(!o||o.h<1.15)return {x:g.x,z:g.z};/* a low bunker: just stand up */
 const th=threats(f)[0]||{x:g.x,z:g.z-(sideOf(f)===0?10:-10)};let dx=th.x-g.x,dz=th.z-g.z;const d=Math.hypot(dx,dz)||1;dx/=d;dz/=d;
 const hw=Math.max(o.w||0,o.d||0,(o.r||0)*2,1.2)/2,sd=ai.pside||(ai.pside=Math.random()<.5?1:-1);
 if(Math.random()<.3)ai.pside=-sd;
 let px=o.x+(-dz)*sd*(hw+.55)-dx*.35,pz=o.z+dx*sd*(hw+.55)-dz*.35;
 /* a peek is a short step out to the side (at most 1.4 m), never a run round the bunker; if that step is blocked, stand up */
 const L=Math.hypot(px-g.x,pz-g.z);if(L>1.4){px=g.x+(px-g.x)/L*1.4;pz=g.z+(pz-g.z)/L*1.4;}
 return Math.abs(px)<HX-1&&Math.abs(pz)<HZ-1&&clear(g.x,g.z,px,pz)?{x:px,z:pz,peek:1,sd}:{x:g.x,z:g.z};}
/* a spot that a team-mate already stands at or is on the way to is taken */
const taken=(c,mates)=>mates.some(m=>m.ai&&m.ai.goal&&!m.ai.goal.job?Math.hypot(m.ai.goal.x-c.x,m.ai.goal.z-c.z)<1.3:Math.hypot(m.x-c.x,m.z-c.z)<1.1);
const rnd01=(a,b)=>{let h=(a*374761393+b*668265263)|0;h=(h^(h>>>13))*1274126177|0;return ((h^(h>>>16))>>>0)/4294967296;};
/* a spot a bot could not reach: left out for the rest of that life */
function avoid(ai,g){if(g&&g.c){(ai.bad||(ai.bad=[])).push(g.c);if(ai.bad.length>6)ai.bad.shift();}}
/* no bunker suits what it had in mind (it stands at the far end of the field, or on the edge of the half it guards): it never just stays
   there. It goes looking: some other bunker, on either side of it, at a good distance from the nearest opponent (known, or roughly) */
function roam(f,ai,th,mates,deep,sg,gn){
 let e=th;if(!e){let bd=1e9;for(const q of G.fighters)if(q.alive&&q.team!==f.team){const d=Math.hypot(q.x-f.x,q.z-f.z);if(d<bd){bd=d;e=q;}}if(e)e={x:e.x+(Math.random()-.5)*12,z:e.z+(Math.random()-.5)*12};}
 let best=null,bs=-1e9;const want=gn?Math.min(16,likes(gn)):10;
 for(let k=0;k<2;k++)for(const c of COVER[k]){const d=Math.hypot(c.x-f.x,c.z-f.z);if(d<4||d>20||sg*c.z<deep||ai.bad&&ai.bad.includes(c)||taken(c,mates))continue;
  let s=-d*.12+Math.random()*2;if(ai.recent&&ai.recent.some(q=>q.c===c||q.c.o===c.o))s-=5;if(ai.goal&&ai.goal.o===c.o)s-=6;
  if(e){s-=Math.abs(Math.hypot(e.x-c.x,e.z-c.z)-want)*.3;if(blocked(e.x,e.z,c.x,c.z,1))s+=2.5;}
  for(const m of mates)if(m.ai&&m.ai.goal&&Math.hypot(m.ai.goal.x-c.x,m.ai.goal.z-c.z)<2.5)s-=4;
  if(s>bs){bs=s;best=c;}}
 if(best)return best;
 for(let k=0;k<12;k++){const a=Math.random()*6.283,r=4+Math.random()*5,x=f.x+Math.cos(a)*r,z=f.z+Math.sin(a)*r;if(Math.abs(x)<HX-1&&Math.abs(z)<HZ-1&&clear(f.x,f.z,x,z))return {x,z};}
 return {x:f.x,z:f.z-sg*3};
}
function plan(f,dt,D){G.clk=now();
 const ai=f.ai,P=ai.P||(ai.P=persona(f));ai.hurtT=(ai.hurtT==null?99:ai.hurtT)+dt;
 const SD=sideOf(f),sg=SD===0?1:-1,TH=threats(f),mates=G.fighters.filter(m=>m!==f&&m.alive&&m.team===f.team);
 const foes=G.fighters.filter(e=>e.alive&&e.team!==f.team).length,lead=mates.length+1-foes;
 const vis=ai.tgt?G.fighters.filter(e=>e.alive&&e.team!==f.team&&Math.hypot(e.x-f.x,e.z-f.z)<25&&seeing(f,e)>0).length:0;
 const gn=f.net==null&&!f.giant?f.gun:null,far=!!(gn&&TH[0]&&Math.hypot(TH[0].x-f.x,TH[0].z-f.z)>reach(gn));
 let want='adv';
 if(ai.hurtT<2.5||vis>=3||(vis>=2&&P.k==='anchor'))want='ret';
 else if(lead>=2||(G.mode==='elim'&&G.time<35)||P.k==='rush'&&lead>=0&&Math.random()<.002)want='push';
 else if((ai.stand||0)>P.flank&&TH.length)want='flank';
 /* a change of plan has to last a moment before it is acted on (falling back after a hit is at once), and falling back
    lasts at least three seconds: no flipping between two ideas every few frames */
 ai.modeT=(ai.modeT||0)+dt;
 if(want!==ai.want){ai.want=want;ai.wantT=0;}else ai.wantT=(ai.wantT||0)+dt;
 let mode=ai.mode||'adv';
 if(want!==mode&&((want==='ret'&&ai.hurtT<2.5)||ai.wantT>1.2)&&!(mode==='ret'&&ai.modeT<3))mode=want;
 const arrived=ai.goal&&Math.hypot(ai.goal.x-f.x,ai.goal.z-f.z)<(ai.room>0?1.1:.6);
 /* nobody in sight and still at the same spot after some seconds: it goes and looks somewhere else, a few metres on at least */
 if(!ai.sit||ai.tgt||Math.hypot(f.x-ai.sit.x,f.z-ai.sit.z)>2)ai.sit={x:f.x,z:f.z,t:0};else ai.sit.t+=dt;
 const bored=arrived&&!ai.tgt&&ai.sit.t>(P.k==='anchor'?7:5.5);
 /* caught in the open by a newly seen opponent: duck to the nearest good bunker (a rusher keeps going) */
 const caught=ai.tgt&&!arrived&&ai.goal&&!ai.goal.dive&&P.k!=='rush'&&Math.hypot(ai.goal.x-f.x,ai.goal.z-f.z)>4;
 if(far&&arrived&&mode!=='ret')ai.hold-=dt*2;/* nobody within range of its marker: do not sit here long */
 else if((!TH.length||TH[0].guess)&&arrived&&!ai.tgt)ai.hold-=dt*1.3;/* nobody about (only a guess where they might be): move on sooner */
 const GD=ai.guard,stray=!!GD&&!!ai.goal&&!ai.goal.dive&&Math.hypot(ai.goal.x-GD.x,ai.goal.z-GD.z)>15&&ai.modeT>1.5;/* 雪人大作戰: stay near the frozen team-mate, behind something */
 const need=!ai.goal||ai.goal.job||stray||bored||(arrived&&ai.hold<=0&&!ai.peek)||(mode==='ret'&&ai.mode!=='ret')||(mode==='flank'&&ai.mode!=='flank')||caught;
 if(!need)return;
 if(mode!==ai.mode)ai.modeT=0;
 if(ai.lane==null||Math.random()<.15)ai.lane=(Math.random()*3|0)-1;
 /* past the opponents it knows of: forward is back towards them, and the good side of a bunker is the other one */
 const lx=ai.lane*HX*.55,deep=G.mode==='ctf'&&ai.role==='def'?4:-99,th0=TH[0],turn=!!th0&&!th0.guess&&sg*(f.z-th0.z)<-3,list=COVER[turn?1-SD:SD];
 let best=null,bs=-1e9;const top=[];
 for(const c of list){
  const d=Math.hypot(c.x-f.x,c.z-f.z);if(d<(bored?4.5:1.5)||d>(caught?9:16))continue;if(sg*c.z<deep||taken(c,mates))continue;
  const prog=sg*(f.z-c.z)*(turn?-1:1);let s=0;
  if((mode==='adv'||mode==='push')&&!caught&&prog<-1)continue;/* going forward means forward */
  if(ai.recent&&ai.recent.some(q=>q.c===c||q.c.o===c.o))s-=6;/* a bunker it was at a moment ago: go somewhere new */
  if(ai.bad&&ai.bad.includes(c))continue;
  if(caught)s+=-d*1.2+Math.max(-3,Math.min(3,prog))*.8;/* ducking: the nearest cover, rather ahead or beside than back */
  else if(mode==='adv')s+=Math.max(-6,Math.min(9,prog))*.55*P.push-(prog<0?2:0);
  else if(mode==='push')s+=Math.min(12,prog)*1.1;
  else if(mode==='ret')s+=-prog*.7-(prog>0?6:0);
  else if(mode==='flank'&&th0){const ex=th0.x-f.x,ez=th0.z-f.z,el=Math.hypot(ex,ez)||1,lat=Math.abs((c.x-f.x)*(-ez)+(c.z-f.z)*ex)/el;s+=lat*.8+Math.min(4,prog)*.3;}
  for(const t of TH){if(blocked(t.x,t.z,c.x,c.z,1.0))s+=3;else s-=mode==='push'?2:4;
   const mx=(f.x+c.x)/2,mz=(f.z+c.z)/2;if(!blocked(t.x,t.z,mx,mz,1.0))s-=1.5;}
  for(const m of mates){if(m.ai&&m.ai.goal&&Math.hypot(m.ai.goal.x-c.x,m.ai.goal.z-c.z)<2.5)s-=6;else if(Math.hypot(m.x-c.x,m.z-c.z)<2)s-=3;}
  if(gn&&th0&&!caught&&mode!=='ret')s-=Math.min(3,Math.abs(Math.hypot(th0.x-c.x,th0.z-c.z)-likes(gn))*.18);/* a spot at the distance its marker is good at */
  s-=Math.abs(c.x-lx)/HX*2.2+d*.12;
  if(ai.goal&&c.x===ai.goal.x&&c.z===ai.goal.z)s-=mode==='ret'?0:3;
  s+=rnd01(ai.seed,c.k)*P.rand+Math.random()*.6;/* a liking for some spots that lasts the whole life, plus a little chance */
  if(GD){const g=Math.hypot(c.x-GD.x,c.z-GD.z);s-=Math.max(0,g-10)*.9+Math.max(0,3-g)*1.5;}
  s+=learnedSpot(f,c,mode);
  top.push({c,s});}
 /* the best few by that score, checked again with the real walking distance round the bunkers (a spot just across the
    snake can be a long way round) */
 top.sort((a,b)=>b.s-a.s);
 for(const t of top.slice(0,3)){const R=findPath(f.x,f.z,t.c.x,t.c.z);let L=0,px=f.x,pz=f.z;for(const q of R){L+=Math.hypot(q.x-px,q.z-pz);px=q.x;pz=q.z;}
  const straight=Math.hypot(t.c.x-f.x,t.c.z-f.z),s=t.s-(L-straight)*.5;if(s>bs){bs=s;best=t.c;}}
 if(!best)best=roam(f,ai,th0,mates,deep,sg,gn);
 if(ai.goal&&ai.goal.c){(ai.recent||(ai.recent=[])).push({c:ai.goal.c,t:G.time});if(ai.recent.length>4)ai.recent.shift();}
 ai.goal={x:best.x,z:best.z,o:best.o,dive:caught,c:best};ai.mode=mode;ai.peek=false;ai.pside=0;ai.stand=0;
 ai.hold=(caught||mode==='ret'?.6:1)*(P.hold[0]+Math.random()*(P.hold[1]-P.hold[0]))*(mode==='push'?.4:1);
 ai.peekT=P.peek[0]+Math.random()*(P.peek[1]-P.peek[0]);ai.wait=ai.hold;
 /* a bend in the run when the straight line is in someone's view */
 ai.via=null;const dx=best.x-f.x,dz=best.z-f.z,d=Math.hypot(dx,dz);
 if(d>6&&!caught&&(TH.some(t=>!blocked(t.x,t.z,(f.x+best.x)/2,(f.z+best.z)/2,1))||Math.random()<.35)){
  for(const o of [3,-3,5,-5]){const mx=(f.x+best.x)/2-dz/d*o,mz=(f.z+best.z)/2+dx/d*o;
   if(Math.abs(mx)<HX-1.5&&Math.abs(mz)<HZ-1.5&&clear(f.x,f.z,mx,mz)&&clear(mx,mz,best.x,best.z)&&!TH.some(t=>!blocked(t.x,t.z,mx,mz,1))){ai.via={x:mx,z:mz};break;}}}
}
function stepBot(f,dt){
 const ai=f.ai,D=DIFFS[G.diff]||DIFFS[1];
 if(!f.alive){f.rt+=dt;f.vx=f.vz=0;if(f.rt>(f.rsp||RESPAWN)&&!G.over&&respawns(f))spawn(f);return;}
 f.inv=Math.max(0,(f.inv||0)-dt);
 if(f.net!=null&&HOOK.drive){HOOK.drive(f,dt);return;}
 if(G.inter>0||G.cd>0){f.vx*=.8;f.vz*=.8;f.aiming=false;return;}
 if(ai.order>0)ai.order-=dt;
 ai.think-=dt;ai.tt=(ai.tt||0)+dt;
 /* the target slips behind a bunker: stop at once and remember where it was (no tracking through cover) */
 ai.los=(ai.los||0)-dt;
 if(ai.tgt&&ai.tgt.team===f.team)ai.tgt=null;
 if(ai.tgt&&ai.los<=0){ai.los=.1;const t=ai.tgt;if(!t.alive||!seeing(f,t)){if(t.alive)ai.mem={x:t.x,z:t.z,t:2+Math.random()*1.5};ai.tgt=null;}}
 if(ai.think<=0){const el=ai.tt;ai.tt=0;ai.think=D.think*(.8+Math.random()*.5);
  /* spotting takes a moment: faster for someone straight ahead, close, running or shooting; slower at the edge of
     view, far away or crouched; nothing behind (the giant sees farther) */
  const sp=ai.spot||(ai.spot={});let best=ai.tgt&&ai.tgt.alive?ai.tgt:null,bd=best?-1:1e9;
  for(const e of G.fighters){if(e.team===f.team||!e.alive){sp[e.id]=0;continue;}
   if(e===best)continue;
   const v=seeing(f,e);
   if(!v){sp[e.id]=Math.max(0,(sp[e.id]||0)-el*.5);continue;}
   sp[e.id]=(sp[e.id]||0)+el*v;
   const d=Math.hypot(e.x-f.x,e.z-f.z);if(sp[e.id]>=D.react&&d<bd){bd=d;best=e;}}
  if(best!==ai.tgt){ai.tgt=best;if(best)ai.mem=null;}
  if(ai.tgt)seen(f.team,ai.tgt);
 }
 if(ai.mem){ai.mem.t-=dt;if(ai.mem.t<=0)ai.mem=null;}
 const wash=washing(f,dt),aim=ai.tgt||wash;/* 染色大戰: a team-mate to wash, when there is nobody to shoot at */
 /* where to go: a flag job, the giant's push, or the next cover spot */
 const job=flagGoal(f);if(job||f.giant||ai.adv)ai.peek=false;/* an errand ends a look round the corner (it used to go on for ever, and the errand was never run) */
 if(job){ai.goal={x:job.x,z:job.z,job:true,low:job.low};ai.wait=0;}
 else if(f.giant){if(!ai.goal||ai.goal.job||ai.wait<=0){const tg=G.fighters.filter(e=>e.team!==f.team&&e.alive);const e=tg[Math.random()*tg.length|0];
   ai.goal=e?{x:THREE.MathUtils.clamp(e.x+(Math.random()-.5)*6,-HX+2,HX-2),z:THREE.MathUtils.clamp(e.z+(f.team===0?4:-4),-HZ+2,HZ-2)}:{x:0,z:0};ai.wait=2.5+Math.random()*2;}}
 else if(ai.adv){if(!ai.goal||ai.goal.job||ai.wait<=0){
  const list=COVER[f.team],sg=f.team===0?1:-1;let cand;
  if(ai.adv){/* flag runner: the next bunkers on the way to the flag */const T=ai.adv,dn=Math.hypot(T.x-f.x,T.z-f.z),dT=c=>Math.hypot(T.x-c.x,T.z-c.z);
   cand=list.filter(c=>dT(c)<dn-2.5&&Math.hypot(c.x-f.x,c.z-f.z)<15).sort((a,b)=>dT(a)-dT(b)).slice(0,3);
   {const mt=G.fighters.filter(m=>m!==f&&m.alive&&m.team===f.team),fr=cand.filter(c=>!taken(c,mt));if(fr.length)cand=fr;}
   if(!cand.length)cand=[{x:T.x,z:T.z}];}
  else{/* push forward a bit each time; defenders in capture the flag stay on their own half */
   const deep=G.mode==='ctf'&&ai.role==='def'?4:-4;
   cand=list.filter(c=>sg*c.z>sg*f.z-14&&sg*c.z<sg*f.z+2&&sg*c.z>deep);if(!cand.length)cand=list;}
  /* each bot favours a lane (left / middle / right, re-picked now and then) so they spread out and take different ways each life */
  if(ai.lane==null||Math.random()<.12)ai.lane=(Math.random()*3|0)-1;
  const lx=ai.lane*HX*.55;let tw=0;const wts=cand.map(c=>{const w=Math.exp(-((c.x-lx)**2)/72)+.12;tw+=w;return w;});
  let r=Math.random()*tw,pick=cand[cand.length-1];for(let i=0;i<cand.length;i++){r-=wts[i];if(r<=0){pick=cand[i];break;}}
  ai.goal={x:pick.x,z:pick.z};
  /* a bend in the run: on longer moves go by a point off to one side of the straight line first */
  {const dx=pick.x-f.x,dz=pick.z-f.z,d=Math.hypot(dx,dz);ai.via=null;
   if(!ai.adv&&d>7&&Math.random()<.7){const o=(Math.random()-.5)*Math.min(8,d*.5),mx=(f.x+pick.x)/2-dz/d*o,mz=(f.z+pick.z)/2+dx/d*o;
    if(Math.abs(mx)<HX-1.5&&Math.abs(mz)<HZ-1.5&&clear(f.x,f.z,mx,mz)&&clear(mx,mz,pick.x,pick.z))ai.via={x:mx,z:mz};}}ai.wait=ai.adv?(f.carry?.25+Math.random()*.4:.5+Math.random()*1.1):2+Math.random()*3;
 }}
 else plan(f,dt,D);
 /* a short sidestep when a bunker is in the way of a straight run */
 if(ai.via&&(ai.goal.job||Math.hypot(ai.via.x-f.x,ai.via.z-f.z)<1.5||ai.stk>=1))ai.via=null;/* a bend is only a bend: dropped when near it or when it is awkward to reach */
 /* run along a path round the bunkers (worked out on the walk grid) instead of straight into them */
 const T=(ai.peek&&ai.pk)||ai.via||ai.goal;let W=T;
 {const key=Math.round(T.x*4)+','+Math.round(T.z*4);
  if(ai.rkey!==key||!ai.route){ai.route=T.peek?[{x:T.x,z:T.z}]:findPath(f.x,f.z,T.x,T.z);ai.rkey=key;}
  const R=ai.route;while(R.length>1&&Math.hypot(R[0].x-f.x,R[0].z-f.z)<.5)R.shift();W=R[0]||T;}
 let gx=W.x-f.x,gz=W.z-f.z;
 if(ai.det>0){ai.det-=dt;gx=ai.dx;gz=ai.dz;}
 const gd=Math.max(Math.hypot(gx,gz),Math.min(.41,Math.hypot(T.x-f.x,T.z-f.z)));/* arrived only at the end of the route */
 let vx=0,vz=0;
 const runV=(f.giant?3.6:ai.peek?2.4:ai.goal.job||ai.adv?5.6:ai.tgt?4.2:5.2)*(!f.giant&&f.net==null&&f.gun?f.gun.spd||1:1);
 if(gd>(ai.room>0&&!ai.goal.job?.9:.4)){vx=gx/gd*runV;vz=gz/gd*runV;f.cr+=(0-f.cr)*Math.min(1,8*dt);
  /* caught in the open by someone it can see: weave side to side while running (not when walking out to peek) */
  if(ai.tgt&&!ai.peek&&!ai.goal.job&&ai.P&&ai.P.k!=='anchor'){const w=Math.sin((G.clk||0)*3.1+f.id*2.3)*2.2;vx+=-gz/gd*w;vz+=gx/gd*w;}}
 else{ai.wait-=dt;ai.hold-=dt;
  /* at cover: crouched behind it; now and then lean / step out to look and shoot, then back */
  const low=ai.goal.o&&ai.goal.o.h<1.15;
  if(ai.up>0)ai.up-=dt;
  const up=f.giant||ai.goal.job&&!ai.goal.low||ai.goal.low&&ai.tgt&&ai.burst>0||ai.up>0||ai.peek&&!low||(ai.tgt&&ai.burst>0&&low);
  f.cr+=((up?0:1)-f.cr)*Math.min(1,6*dt);}
 if(!f.giant&&!ai.goal.job&&!ai.adv&&ai.P){const atC=Math.hypot(ai.goal.x-f.x,ai.goal.z-f.z)<(ai.room>0?1.1:.6)||ai.peek;
  if(atC){ai.peekT-=dt;if(ai.peekT<=0){ai.peek=!ai.peek;
    if(ai.peek){ai.pk=peekPoint(f,ai);if(f.amb==null)f.amb=Math.random()<[.25,.55,.85][G.diff];if(ai.pk.sd&&f.amb)f.lh=ai.pk.sd<0;/* past the left edge of the bunker with the marker in the left hand: the practised ones do */ai.peekT=ai.tgt?1.4+Math.random()*1.6:1.2+Math.random()*1.4;}
    else ai.peekT=(ai.P.peek[0]+Math.random()*(ai.P.peek[1]-ai.P.peek[0]))*(ai.tgt||ai.mem?1:1.8);}
   ai.stand=ai.tgt?0:(ai.stand||0)+dt;}
  else{ai.peek=false;if(gd>2)f.lh=false;}}/* on the run it is back in the right hand */
 const k=Math.min(1,8*dt);f.vx+=(vx-f.vx)*k;f.vz+=(vz-f.vz)*k;
 _o.set(f.x+f.vx*dt,0,f.z+f.vz*dt);collide(_o,.38*(f.scale||1));
 if(Math.hypot(_o.x-f.x-f.vx*dt,_o.z-f.z-f.vz*dt)>.02&&gd>.4)ai.stuck=(ai.stuck||0)+dt;else ai.stuck=0;
 if(ai.stuck>.5){ai.stuck=0;ai.route=null;ai.stk=(ai.stk||0)+1;/* work the path out again from here; a sidestep if that keeps failing */
  if(ai.stk>=2||f.giant){const sx=-gz/gd,sz=gx/gd,sd=Math.random()<.5?1:-1;ai.dx=sx*sd*3+gx/gd;ai.dz=sz*sd*3+gz/gd;ai.det=.6;}
  if(ai.stk>=4&&!ai.goal.job){ai.stk=0;avoid(ai,ai.goal);ai.goal=null;ai.via=null;}}
 else if(gd>.4&&Math.hypot(f.vx,f.vz)>2)ai.stk=Math.max(0,(ai.stk||0)-dt*.5);
 f.x=_o.x;f.z=_o.z;footstep(f,Math.hypot(f.vx,f.vz),dt,1);
 if(!ai.goal){f.aiming=false;return;}
 /* face: target if any, else where we run */
 let want=f.yaw;
 if(aim){const t=aim;want=Math.atan2(-(t.x-f.x),-(t.z-f.z));const dy=(1.3-.45*t.cr)*(t.scale||1)-1.35*(f.scale||1),dist=Math.hypot(t.x-f.x,t.z-f.z);f.pitch+=(Math.atan2(dy,dist)-f.pitch)*Math.min(1,6*dt);}
 else if(ai.mem){want=Math.atan2(-(ai.mem.x-f.x),-(ai.mem.z-f.z));f.pitch*=1-Math.min(1,4*dt);}/* watch where it last saw or heard someone */
 else if(gd>.4){want=Math.atan2(-gx,-gz)+(ai.look?Math.sin((G.clk||now())*2.1+f.id*1.7)*.85:0);/* on an errand: left and right as it runs */f.pitch*=1-Math.min(1,4*dt);}
 else if(f.carry&&!ai.goal.job)want=f.yaw;/* a short stop on the way home with the flag: no turning round */
 else{/* in cover: look toward where people usually come from (learned), else out toward the other side, scanning a little */
  if(!ai.gT||G.clk-ai.gT>2){ai.gT=G.clk;ai.guess=dyeing()?hunch(f):likelyFoe(f.team,f);}
  want=ai.guess?Math.atan2(-(ai.guess.x-f.x),-(ai.guess.z-f.z)):sideOf(f)===0?0:Math.PI;want+=Math.sin(G.time*.6+f.id*1.7)*(ai.guess?.45:.7);}
 let da=((want-f.yaw)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI;if(!isFinite(da))da=0;f.yaw+=THREE.MathUtils.clamp(da,-D.turn*dt,D.turn*dt);
 f.aiming=!!(aim&&Math.abs(da)<.6);/* marker up to the eye while a target is in front */
 /* shoot in bursts when facing the target */
 f.cd-=dt;ai.burst-=dt;
 /* the crowd test (every map has to run smoothly with it): everybody shoots all the time, at the nearest opponent, seen or not */
 let sh=aim;if(G.mad){ai.burst=1;f.reload=0;f.dry=false;f.rsp=.4;if(!sh){let bd=1e9;for(const e of G.fighters)if(e.alive&&e.team!==f.team){const d=Math.hypot(e.x-f.x,e.z-f.z);if(d<bd){bd=d;sh=e;}}}}
 /* a reload now and then (the pod pour is animated): no shots meanwhile */
 if(f.reload>0){f.reload-=dt;if(f.reload<=0)f.reload=0;return;}
 if(sh&&(G.mad||Math.abs(da)<.25)&&!f.dry&&!(f.s.sw>.3)){/* not while the marker changes hands */
  if(ai.burst<=-(1.2+Math.random()*1.5)*D.rest*(f.giant?.5:1))ai.burst=(f.giant?1.1:.5)+Math.random()*.6;
  const bg=!f.giant&&f.net==null&&f.gun||null,bal=bg?balOf(bg):null,td=Math.hypot(sh.x-f.x,sh.z-f.z);
  if(ai.burst>0&&f.cd<=0&&(!bal||G.mad||td<reach(bg))){/* too far for this marker: no wasted paint, it moves up instead (plan) */f.cd=f.giant?1/12:1/8/((bg?bg.rof:1)*boost(f.team).rof);
   const t=sh,dist=Math.hypot(t.x-f.x,t.z-f.z),ts=t.scale||1;
   f.s.muzzle(_v);
   const err=(.035+dist*.0025)*D.err*(bg?bg.spr:1);
   /* aim off into the wind by most of what it will carry the ball (bots read the wind, not perfectly) */
 const [fall,ft]=flight(bal,dist),ld=ft*D.lead*(.75+.5*Math.random()),wd=fall/GRAV*WK*(.55+.35*Math.random());/* wind carries a ball sideways the way gravity pulls it down */
   _d.set(t.x+(t.vx||0)*ld-WIND.x*wd+(Math.random()-.5)*err*dist,(1.25-.45*t.cr)*ts+fall*1.05+(Math.random()-.5)*err*dist,t.z+(t.vz||0)*ld-WIND.z*wd+(Math.random()-.5)*err*dist).sub(_v).normalize();
   if(!G.mad&&!muzzleClear(_v,_d,Math.min(2.4,dist-.6))){/* its own cover is in the way: no shot, it gets up or steps out first (the giant walks round it, straight at its man) */
    f.cd=.14;ai.blk=(ai.blk||0)+1;if(ai.blk>=3){ai.blk=0;if(f.giant){ai.goal={x:t.x,z:t.z};ai.wait=1.6;}else if(f.cr>.3)ai.up=1.2;else if(!ai.goal.job&&!ai.adv&&!ai.peek&&Math.hypot(ai.goal.x-f.x,ai.goal.z-f.z)<1.2){ai.peek=true;ai.pside=0;ai.pk=peekPoint(f,ai);ai.peekT=1.6;}}
    return;}
   ai.blk=0;
   /* a teammate in the line of fire: no shot, nobody hits their own people in the back */
   if(!G.mad&&sh!==wash&&mateAhead(f,_v,_d,dist,bal)){f.cd=.1;return;}
   {const nb=bg&&bg.n||1,x=_d.x,y=_d.y,z=_d.z;for(let q=0;q<nb;q++){if(q){const c=bg.cone;_d.set(x+(Math.random()-.5)*c*2,y+(Math.random()-.5)*c*1.6,z+(Math.random()-.5)*c*2).normalize();}fire(f.team,f.id,_v,_d,null,bal,f.col);HOOK.fire&&HOOK.fire(f,_v,_d,bal);}if(nb>1)f.shots=(f.shots||0)+nb-1;}heard(f);
   sfx.shoot(.62,f.giant?'giant':bg?bg.id:'std',_v);
   f.shots=(f.shots||0)+1;const bm=bg?bg.mag:MAG;if(!f.giant&&f.shots>=bm*(.45+Math.random()*.3)){f.rlFrac=Math.max(0,1-f.shots/bm);f.shots=0;ai.burst=-1;
    /* under match rules a bot also has only its pods; out of them it holds fire */
    if(f.pods>0){f.pods--;f.reload=RL.T;}else f.dry=true;}
  }
 }
}

/* ---------------- HUD ---------------- */
let fpsAcc=0,fpsN=0,infoT=0;
/* name tags over the other real players in an online room: always for team-mates, for opponents only when in sight */
const _tv=new THREE.Vector3(),TAGS=new Map();
function updTags(){
 const box=$('tags');if(!box)return;const P=G.player,cam=G.cam,W=innerWidth,H=innerHeight;const seen=new Set();
 if(G.state==='play'&&!CUSTOM[G.mode])for(const f of G.fighters){
  if(f.isPlayer||!f.alive)continue;const real=f.net!=null||f.htag;
  const top=f.s&&f.s.S&&f.s.S.hitTop?f.s.S.hitTop:(f.y||0)+1.8*(f.scale||1);
  const mate=f.team===P.team,cw=crowned(f);if(!mate&&!real&&!cw)continue;if(!mate&&!cw&&blocked(P.x,P.z,f.x,f.z,Math.min(top-.3,1.2)))continue;
  _tv.set(f.x,top+.28,f.z).project(cam);if(_tv.z>1||Math.abs(_tv.x)>1.1||Math.abs(_tv.y)>1.1)continue;
  let el=TAGS.get(f);if(!el){el=document.createElement('div');el.className='ntag';box.appendChild(el);TAGS.set(f,el);}
  const d=Math.hypot(f.x-P.x,f.z-P.z),txt=(f.title?f.title+' · ':'')+(f.name||'');if(el._t!==txt){el.textContent=el._t=txt;el._c=null;}
  el.classList.toggle('ai',!real);el.classList.toggle('r',f.team===0);el.classList.toggle('b',f.team===1);
  if(el._c!==cw){el._c=cw;el.classList.toggle('cw',cw);if(cw){const q=document.createElement('i');q.className='kb kace cwn';el.prepend(q);}else{const q=el.querySelector('.cwn');if(q)q.remove();}}
  {const w=dyeing()&&mate&&f.hp<99?Math.round(f.hp/5)*5:-1;if(el._w!==w){el._w=w;el.classList.toggle('dy',w>=0);if(w>=0)el.style.setProperty('--w',w+'%');}}
  el.style.transform=`translate(${((_tv.x+1)/2*W).toFixed(1)}px,${((1-_tv.y)/2*H).toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(.7,Math.min(1.1,9/(d+3))).toFixed(2)})`;
  el.hidden=false;seen.add(f);}
 for(const [f,el] of TAGS)if(!seen.has(f))el.hidden=true;
}
const TX={};function setT(id,v){v=String(v);if(TX[id]!==v){TX[id]=v;$(id).textContent=v;}}
function hud(dt){
 const p=G.player,M=G.mode,cam=G.cam;
 updTags();EAR.copy(cam.position);EAR.team=p.team;listener(cam.position.x,cam.position.y,cam.position.z,p.alive?p.yaw:cam.rotation.y);
 hudStep(dt,!!keys.Tab);
 setT('sr',M==='giant'?alive(0):G.score[0]);setT('sb',M==='giant'?Math.max(0,Math.ceil(100*(G.fighters.find(f=>f.giant)||{hp:0}).hp/1500))+'%':G.score[1]);
 const t=Math.max(0,Math.ceil(G.time));setT('clock',`${t/60|0}:${String(t%60).padStart(2,'0')}`);{const w=t<=10&&t>0&&!CUSTOM[M];if(TX.cw!==w){TX.cw=w;$('clock').classList.toggle('last',w);}}
 const rl=p.reload>0&&1-p.reload/RL.T<RL.pour[0]+RL.fall;setT('am',rl?'換彈 ':p.ammo);setT('amx',PMAG());{const w=Math.round(100*p.ammo/PMAG());if(TX.ab!==w){TX.ab=w;$('ambar').style.width=w+'%';}}setT('gunn',p.giant?'巨人':GG().gun.name||'標準款');{const low=!rl&&p.ammo<=PMAG()*.2;if(TX.low!==low){TX.low=low;$('ammo').classList.toggle('low',low);}}
 {/* match rules: no health bar, the rule and any armour plates left; the pods left by the ammo */
  const R=ruleOf(G.mode),hd=$('hp');if(TX.oh!==!!R.oneHit){TX.oh=!!R.oneHit;hd.classList.toggle('oh',!!R.oneHit);}
  if(R.oneHit){const k=(R.freeze?'s':'')+p.plates+'/'+p.platesMax;if(hd.dataset.k!==k){hd.dataset.k=k;$('hpl').innerHTML='<b>'+(R.freeze?'打中變雪人':'一擊出局')+'</b>'+(p.platesMax?Array.from({length:p.platesMax},(_,i)=>`<i class="pl${i<p.plates?'':' x'}"></i>`).join('')+'<small>護板</small>':'');}}
  const pk=isFinite(p.pods)?p.pods:-1,pe=$('pods');if(pe.dataset.k!=pk){pe.dataset.k=pk;pe.hidden=pk<0;pe.innerHTML=pk<0?'':Array.from({length:3},(_,i)=>`<i class="${i<pk?'':'x'}"></i>`).join('')+'<small>彈管</small>';}}
 const hp=Math.round(100*Math.max(0,p.hp)/(p.maxHp||100));if(TX.hp!==hp||TX.hpd!==dyeing()){TX.hp=hp;TX.hpd=dyeing();setT('hpn',hp);$('hpbar').style.width=hp+'%';$('hpbar').style.background=dyeing()?'':hp>60?'#52e05a':hp>30?'#ffb347':'#ff4d5e';}
 infoT-=dt;if(infoT<=0){infoT=.2;const h=modeLine();if(TX.mi!==h){TX.mi=h;$('minfo').innerHTML=h;$('minfo').hidden=!h;}}
 fpsAcc+=dt;fpsN++;if(fpsAcc>.5){setT('fps',G.S&&G.S.fps?(fpsN/fpsAcc).toFixed(0)+' fps':'');fpsAcc=0;fpsN=0;}
}
function modeLine(){
 const M=G.mode;
 if(M==='snow'){const n=t=>G.fighters.filter(f=>f.team===t&&f.frozen).length;return `第 ${G.round} 回合 · 雪人 <b class="r">${n(0)}</b> 對 <b class="b">${n(1)}</b>`;}
 if(M==='elim')return `第 ${G.round} 回合 · 先贏 ${winAt()} 回合`;
 if(M==='ctf'){const st=F=>F.state==='home'?'在旗台':F.state==='dropped'?'掉在地上':(F.carrier===G.player?'在你手上':'被'+F.carrier.name+'拿走');
  return `第 ${G.round} 回合 · <b class="r">紅旗</b>${st(G.flags[0])} · <b class="b">藍旗</b>${st(G.flags[1])}`;}
 if(fest())return fest().line();
 if(CUSTOM[M])return CUSTOM[M].line();
 if(M==='mis')return '';
 if(M==='dye'){const P=G.player,b=boost(P.team);return `<b class="rk${crowned(P)?' cr':''}">第 ${rankOf(P)} 名</b><b>${Math.floor(P.pts||0)} 分</b><span class="tm ${P.team?'b':'r'}">你是${tname(P.team)} · 打${P.team?'紅':'藍'}色的人</span>`+(b.r?`<b class="up">人少加強 ×${b.k.toFixed(1)}</b>`:'');}
 if(M==='giant')return `隊友重生剩 <b>${G.lives}</b> 次 · 巨人血量 <b class="b">${$('sb').textContent}</b>`;
 return '';
}
function feed(html,col,remote){if(!remote&&HOOK.feed)HOOK.feed(html,col);const d=document.createElement('div');d.innerHTML=html;if(col)d.style.color=col;const fd=$('feed');fd.prepend(d);while(fd.children.length>5)fd.lastChild.remove();setTimeout(()=>d.remove(),5500);}
let msgT=0;function msg(t,col,sec){const m=$('msg');if(m._t!==t||!m.firstChild)m.textContent=m._t=t;m.style.color=col||'#fff';clearTimeout(msgT);if(sec)msgT=setTimeout(()=>{if(m._t===t)m.textContent=m._t='';},sec*1000);}
/* your ball on someone: the mark round the crosshair and its sound (b body, h head, p armour plate, k out) */
function hitMarker(k='b'){marker(k);if(k==='w')sfx.wash();else if(k!=='s')sfx.hit(k==='k'?'b':k);}
/* paint on you: the screen's edge, the way it came from, paint on the goggles, a shake */
function flashDmg(att,col,n=2){const P=G.player;if(P)P.shake=Math.max(P.shake||0,.8);const c=hex(col||TEAM_COL[P?1-P.team:1]);const d=$('dmg');d.style.setProperty('--c',c);d.style.opacity=.6;setTimeout(()=>{d.style.opacity=0;},120);
 if(att&&att!==P)hitFrom(att.x,att.z,c);goggles(c,n,n>3?1.5:1);if(document.body.classList.contains('touch')&&navigator.vibrate)try{navigator.vibrate(n>3?90:35);}catch(e){}}
/* the lobby: hide every computer player and the flags */
export function clearField(){
 for(const b of [...POOL[0],...POOL[1],GIANT_BOT])if(b)b.s.setVisible(false);
 if(G.player)G.player.arms.setVisible(false);
 for(const F of G.flags||[]){F.g.visible=false;F.ring.visible=false;}
 stopDye();festClear();resetPaint();clearSnow();setBallSize(1);clearHud();$('msg').textContent='';$('feed').innerHTML='';{const g=$('goal');if(g)g.textContent='';}
}
