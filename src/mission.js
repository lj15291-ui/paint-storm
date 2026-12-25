/* the six story missions. Each one is played with the game's normal shooting and computer players, but has its own goal:
   find the lost supplies, hold the cabin, a sniper duel, push the sled, bring the power back in the dark, beat the Titan. */
import {moving} from './gfx.js';
import {SN} from './snowfeet.js';
import * as THREE from 'three';
import {G,MISSION,endMatch,msg,feed,spawn,alive,css} from './game.js';
import {HX,HZ,canvasTex,dim} from './world.js';
import {OBS} from './layout.js';
import {collide,blocked} from './physics.js';
import {findPath} from './nav.js';
import {sfx} from './sound.js';
import {KT} from './binds.js';

const $=id=>document.getElementById(id);
let E=null;/* renderer, scene, cam */export function initMissions(e){E=e;}
let M=null;/* the running mission's things */
const rnd=(a,b)=>a+Math.random()*(b-a),hyp=Math.hypot;
const free=(x,z)=>{const p={x,z};collide(p,.6);collide(p,.6);return p;};

/* ---------- things in the field: glowing rings, supply crates, power boxes, the sled ---------- */
let grp=null;
function clear3d(){if(grp){grp.parent&&grp.parent.remove(grp);grp.traverse(o=>{if(o.geometry)o.geometry.dispose();});grp=null;}if(M&&M.lamp){E.cam.remove(M.lamp,M.lamp.target);M.lamp=null;}if(E)dim(E.renderer,1);for(const el of MK)el.hidden=true;const o=$('obj');if(o)o.hidden=true;document.body.classList.remove('mis','boss');}
export {clear3d as missionOff};
const glow=(c,o)=>new THREE.MeshBasicMaterial({color:new THREE.Color(c).multiplyScalar(1.8),toneMapped:false,transparent:o<1,opacity:o,depthWrite:o>=1,side:THREE.DoubleSide});
function ring(x,z,r,c){const g=new THREE.Group(),t=new THREE.Mesh(new THREE.TorusGeometry(r,.05,8,64),glow(c,1));t.rotation.x=Math.PI/2;t.position.y=.05+SN.deep*1.2;g.add(t);
 const d=new THREE.Mesh(new THREE.CircleGeometry(r,48),glow(c,.1));d.rotation.x=-Math.PI/2;d.position.y=.035+SN.deep*1.3;g.add(d);
 const tx=canvasTex(8,64,(k,w,h)=>{const q=k.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(255,255,255,.55)');k.fillStyle=q;k.fillRect(0,0,w,h);});
 const m=glow(c,.4);m.map=tx;m.blending=THREE.AdditiveBlending;const b=new THREE.Mesh(new THREE.CylinderGeometry(r,r,1.6,40,1,true),m);b.position.y=.8;g.add(b);g.position.set(x,0,z);g.userData={t,d,b};grp.add(g);return g;}
const std=(c,r=.6,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const box=(w,h,d,m,x=0,y=0,z=0)=>{const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=q.receiveShadow=true;return q;};
function supply(){const g=new THREE.Group(),a=std(0x3c4a3a,.7),b=std(0xff3f8e,.5),k=std(0x15181c,.5,.4);g.add(box(.78,.42,.5,a,0,.24),box(.8,.08,.52,k,0,.48),box(.1,.5,.53,b,-.22,.25),box(.1,.5,.53,b,.22,.25),box(.2,.06,.04,k,0,.34,.27));for(const x of [-.36,.36])for(const z of [-.23,.23])g.add(box(.07,.5,.07,k,x,.25,z));return g;}
function power(){const g=new THREE.Group(),a=std(0x5d6672,.45,.5),k=std(0x15181c,.5,.4),lamp=new THREE.Mesh(new THREE.SphereGeometry(.09,12,8),glow(0xff3020,1)),scr=new THREE.Mesh(new THREE.PlaneGeometry(.42,.26),glow(0xff3020,1));
 g.add(box(.9,1.35,.5,a,0,.68),box(.96,.08,.56,k,0,1.38),box(.7,.5,.03,k,0,.95,.26),box(.12,.34,.08,std(0xf2b705,.5),.26,.4,.29));scr.position.set(0,.98,.28);lamp.position.set(0,1.5,0);g.add(scr,lamp);g.userData={lamp,scr};return g;}
function sled(){const g=new THREE.Group(),w=std(0x9a6a38,.7),r=std(0xc6202e,.45),k=std(0xd8b45a,.3,.8);for(const s of [-1,1]){g.add(box(.09,.09,2.5,k,s*.55,.06,0));const c=new THREE.Mesh(new THREE.TorusGeometry(.3,.045,8,14,Math.PI/2),k);c.position.set(s*.55,.36,-1.25);c.rotation.set(0,Math.PI/2,0);c.rotation.z=Math.PI;g.add(c);for(const z of [-.7,.7])g.add(box(.07,.3,.07,w,s*.55,.24,z));}
 for(let i=0;i<5;i++)g.add(box(.24,.06,2.3,w,-.52+i*.26,.42,.05));for(const s of [-1,1])g.add(box(.05,.34,2.3,r,s*.64,.6,.05));g.add(box(1.3,.62,.06,r,0,.74,1.2));
 const cols=[0xc8202f,0x1f7a45,0xf2efe6,0x245fb8,0xffc21a];[[-.3,.72,-.6,.52],[.3,.68,-.55,.46],[-.28,.74,.1,.56],[.32,.7,.15,.5],[0,.76,.75,.6],[.02,1.16,-.2,.42]].forEach(([x,y,z,s],i)=>{g.add(box(s,s*.86,s,std(cols[i%5],.45),x,y,z),box(s*1.02,s*.87,s*.2,std(cols[(i+2)%5],.35),x,y,z));});
 return g;}

/* ---------- the goal on screen: a panel under the clock and markers over the places ---------- */
const MK=[],_v=new THREE.Vector3();
function marks(list){const box=$('omk'),W=innerWidth,H=innerHeight,cam=E.cam,P=G.player;
 while(MK.length<list.length){const e=document.createElement('div');e.className='omk';e.innerHTML='<i></i><b></b>';box.appendChild(e);MK.push(e);}
 MK.forEach((el,i)=>{const m=list[i];if(!m){el.hidden=true;return;}
  _v.set(m.x,m.y||1.9,m.z);const d=hyp(m.x-P.x,m.z-P.z);_v.applyMatrix4(cam.matrixWorldInverse);const back=_v.z>0;_v.applyMatrix4(cam.projectionMatrix);let x=_v.x,y=_v.y;if(back){x=-x;y=-1;}
  const e=Math.max(Math.abs(x)/.93,Math.abs(y)/.8,back?1:0);const off=e>1||back;if(off){const k=1/Math.max(Math.abs(x)/.93,Math.abs(y)/.8,.001);x*=k;y*=k;}
  el.hidden=false;el.className='omk '+(m.c||'')+(off?' off':'');el.firstChild.textContent=m.i||'';el.lastChild.textContent=(m.t||'')+(d>3?' '+d.toFixed(0)+'m':'');el.style.transform=`translate(${((x+1)/2*W).toFixed(1)}px,${((1-y)/2*H).toFixed(1)}px) translate(-50%,-50%)`;});}
let oK='';
function panel(t,sub,bar,cls){const k=[t,sub,bar==null?'':Math.round(bar*100),cls].join('|');if(k===oK)return;oK=k;const o=$('obj');o.hidden=false;o.className=cls||'';o.innerHTML=`<b>${t}</b>${sub?`<small>${sub}</small>`:''}${bar==null?'':`<span class="obar"><i style="width:${Math.round(bar*100)}%"></i></span>`}`;}

/* ---------- shared behaviour ---------- */
const foes=()=>G.fighters.filter(f=>f.team===1&&f.alive),mates=()=>G.fighters.filter(f=>f.team===0&&f.alive&&!f.isPlayer);
/* run to a place: from cover to cover, straight at the end; stop to fight whoever is in view */
function goTo(f,x,z,near=8,stop=1.2){const d=hyp(f.x-x,f.z-z);if(f.ai.tgt&&d>near*.5&&Math.random()<.985&&(f.ai.fight=(f.ai.fight||0)+.016)<4)return null;if(!f.ai.tgt)f.ai.fight=0;
 if(d<stop){return {x:f.x,z:f.z};}if(d<near)return {x,z};f.ai.adv={x,z};return null;}
function ally(list,bot,k,name,gun){const b=bot(0,k);b.name0=b.name;b.name=name;b.mgun=gun;list.push(b);return b;}
function foe(list,bot,k,name,gun){const b=bot(1,k);b.name0=b.name;if(name)b.name=name;b.mgun=gun||null;list.push(b);return b;}
function base(o){return Object.assign({time:240,goalText:'',rule:{},lives:3,used:0,
 setup(list,bot,giant){clear3d();M={};grp=moving(new THREE.Group());E.scene.add(grp);this.used=0;this.cast(list,bot,giant);},
 start(){document.body.classList.add('mis');oK='';this.begin&&this.begin();},
 place(f){f.rsp=f.team===1?this.foeBack||9:5;const p=this.at?this.at(f):null;if(p){const q=free(p[0],p[1]);f.x=q.x;f.z=q.z;if(p[2]!=null)f.yaw=p[2];}},
 /* you come back while you have lives left; the computer players come back unless the mission says no */
 resp(f){if(f.isPlayer)return this.used<this.lives;return this.back?this.back(f):true;},
 step(dt){const P=G.player;if(!M)return;
  if(!P.alive&&!P.cnt){P.cnt=1;this.used++;if(this.used>=this.lives){endMatch(1,'復活次數用完了');return;}}
  if(P.alive){P.cnt=0;/* health comes back when nobody has hit you for a while */P.calm=P.hp<(P.hpl||100)?0:(P.calm||0)+dt;P.hpl=P.hp;if(P.calm>3.5&&P.hp<P.maxHp){P.hp=Math.min(P.maxHp,P.hp+22*dt);P.hpl=P.hp;}}
  this.tick(dt,P);},
 goal(){return null;},timeUp(){endMatch(1,'時間到了');},
 left(){return `剩 ${Math.max(0,this.lives-this.used)} 次機會`;},
 win(w){endMatch(0,w);}},o);}

export const MISSIONS=[
/* 1: four lost crates in the wood, then back to the cabin */
()=>base({time:270,lives:4,goalText:'找到 4 箱被丟掉的補給',
 cast(L,bot){ally(L,bot,0,'小楓','tact');for(let k=0;k<4;k++)foe(L,bot,k,'黑隼新兵 '+'甲乙丙丁'[k],'std');},
 at(f){return f.team===0?[f.isPlayer?-1:2.5,25.5]:[[-13,-8],[13,-6],[4,-19],[-8,-20]][f.slot%4];},
 begin(){M.it=[[-14.8,8.2],[16.8,5.2],[-16.5,-8.8],[9.6,-17.2]].map(([x,z])=>{const p=free(x,z),g=supply();g.position.set(p.x,0,p.z);g.rotation.y=rnd(0,6);grp.add(g);const r=ring(p.x,p.z,1.1,0xffd23f);return {x:p.x,z:p.z,g,r,got:false};});M.home=null;},
 tick(dt,P){const L=M.it.filter(i=>!i.got),T=performance.now()/1000;
  for(const i of L){i.g.position.y=.06+Math.sin(T*2+i.x)*.05;if(P.alive&&hyp(P.x-i.x,P.z-i.z)<1.5){i.got=true;i.g.visible=i.r.visible=false;sfx.flag(true);feed('你找到一箱補給 · 還有 '+(L.length-1)+' 箱','#ffd23f');if(L.length===1){msg('全部找到了！回小木屋集合','#ffd23f',3);const p=free(0,4.6);M.home=ring(p.x,p.z,1.7,0x52e05a);M.hx=p.x;M.hz=p.z;}else msg('補給 '+(4-L.length+1)+' / 4','#ffd23f',1.6);}}
  if(M.home){marks([{x:M.hx,z:M.hz,i:'⌂',t:'小木屋',c:'g'}]);panel('回小木屋集合',this.left(),null);if(P.alive&&hyp(P.x-M.hx,P.z-M.hz)<1.9)this.win('補給全部找回來了');}
  else{marks(L.map(i=>({x:i.x,z:i.z,y:1.3,i:'▣',t:'補給'})));panel('找回補給 '+(4-L.length)+' / 4','黑隼隊在林子裡巡邏 · '+this.left(),(4-L.length)/4);}},
 goal(f){if(f.team===0){const P=G.player;if(f.ai.tgt||!P.alive)return null;const d=hyp(f.x-P.x,f.z-P.z);if(d>5)return goTo(f,P.x+1.6,P.z+1.6,30,2.4);return {x:f.x,z:f.z};}
  if(f.ai.tgt||f.ai.mem)return null;const L=M.it.filter(i=>!i.got),q=L.length?L[(f.slot+(f.ai.leg|0))%L.length]:{x:0,z:0};if(hyp(f.x-q.x,f.z-q.z)<6){f.ai.legT=(f.ai.legT||0)+.016;if(f.ai.legT>5){f.ai.legT=0;f.ai.leg=(f.ai.leg|0)+1;}return null;}f.ai.adv={x:q.x,z:q.z};return null;},
 stars(w){return [['找回 4 箱補給',w],['剩下 60 秒以上完成',w&&G.time>=60],['沒有被淘汰',w&&this.used===0]];}}),
/* 2: three waves come for the cabin */
()=>base({time:300,lives:4,goalText:'守住小木屋，擋下 3 波進攻',
 cast(L,bot){ally(L,bot,0,'小楓','tact');ally(L,bot,1,'阿凱','rapid');for(let k=0;k<6;k++)foe(L,bot,k,k===5?'黑隼副隊長':null,k===5?'heavy':null);},
 at(f){if(f.team===0)return [[-3.2,4.2],[3.4,4.4],[0,-3.8]][f.slot%3];const a=[[-17,-24],[0,-26],[17,-24],[-21,-12],[21,-12],[0,-25]][f.slot%6];return M.w===2&&f.slot%2?[a[0]*.95,24]:a;},
 begin(){M.w=-1;M.n=[3,4,6];M.brk=4;M.bad=0;M.r=ring(0,0,7,0xffd23f);for(const f of G.fighters)if(f.team===1)f.out=true;},
 place(f){f.rsp=f.team===1?1e9:5;const p=this.at(f),q=free(p[0],p[1]);f.x=q.x;f.z=q.z;if(f.team===1&&(M.w<0||f.slot>=M.n[M.w])){f.alive=false;f.rt=99;f.s.setVisible(false);}},
 back(f){return f.team===0;},
 tick(dt){const L=foes();
  if(M.brk>0){M.brk-=dt;panel('準備防守 · 第 '+(M.w+2)+' / 3 波',Math.ceil(M.brk)+' 秒後進攻',null);marks([{x:0,z:0,y:3.6,i:'⌂',t:'小木屋',c:'g'}]);if(M.brk<=0){M.w++;msg('第 '+(M.w+1)+' 波來了！','#ff6b7a',2.4);sfx.horn();for(const f of G.fighters)if(f.team===1&&f.slot<M.n[M.w])spawn(f);}return;}
  if(!L.length){if(M.w>=2){this.win('小木屋守住了');return;}M.brk=7;msg('擋下來了！下一波馬上到','#52e05a',2.4);for(const f of G.fighters)if(f.team===0&&f.alive)f.hp=f.maxHp;return;}
  const inn=L.filter(f=>hyp(f.x,f.z)<7).length,us=G.fighters.filter(f=>f.team===0&&f.alive&&hyp(f.x,f.z)<7).length;
  if(inn&&!us)M.bad+=dt/10;else if(inn>us)M.bad+=dt/26;else M.bad=Math.max(0,M.bad-dt/30);
  const c=inn>us?0xff3f4e:inn?0xff9a2e:0xffd23f;if(M.col!==c){M.col=c;for(const k of ['t','d','b'])M.r.userData[k].material.color.set(c).multiplyScalar(1.8);}
  panel('守住小木屋 · 第 '+(M.w+1)+' / 3 波','對手剩 '+L.length+' 人 · '+(inn>us?'<em>他們在圈裡，快回去！</em>':this.left()),Math.min(1,M.bad),inn>us?'bad':'');marks([{x:0,z:0,y:3.6,i:'⌂',t:'小木屋',c:inn>us?'r':'g'}]);
  if(M.bad>=1)endMatch(1,'小木屋被佔領了');},
 goal(f){if(f.team===1)return goTo(f,Math.cos(f.slot*2.1)*4.6,Math.sin(f.slot*2.1)*4.2,9,1);const a=[[-3.2,4.2],[3.4,4.4],[0,-3.8]][f.slot%3];if(hyp(f.x-a[0],f.z-a[1])>9)return goTo(f,a[0],a[1],20,1.5);return null;},
 stars(w){return [['守住 3 波',w],['佔領條沒有超過一半',w&&M.bad<.5],['沒有被淘汰',w&&this.used===0]];}}),
/* 3: a sniper duel in the wood, one hit each */
()=>base({time:300,lives:99,rule:{oneHit:1},goalText:'狙擊決鬥：一發定勝負，先拿 3 分',
 cast(L,bot){const b=foe(L,bot,0,'夜梟','snp');M.b=b;},
 at(f){const s=M.sp||(M.sp=0),Q=[[[-3,24],[4,-24]],[[-17,20],[16,-20]],[[17,22],[-17,-22]],[[-9,17],[9,-17]],[[8,24],[-14,-23]]][s%5];return Q[f.team];},
 begin(){M.sc=[0,0];M.re=0;},
 place(f){f.rsp=1e9;const p=this.at(f),q=free(p[0],p[1]);f.x=q.x;f.z=q.z;f.plates=0;f.platesMax=0;},
 resp(){return false;},
 step(dt){const P=G.player,b=M.b;
  if(M.re>0){M.re-=dt;if(M.re<=0){M.sp++;spawn(P);spawn(b);msg('第 '+(M.sc[0]+M.sc[1]+1)+' 局','#ffd23f',1.6);}}
  else if(!P.alive||!b.alive){const w=P.alive?0:1;M.sc[w]++;G.score[w]=M.sc[w];M.re=2.6;msg(w?'夜梟得分':'漂亮！你得分',w?'#5cc0ff':'#ffd23f',2.2);if(M.sc[w]>=3){endMatch(w,w?'夜梟先拿到 3 分':'你先拿到 3 分');return;}}
  panel('狙擊決鬥 '+M.sc[0]+' : '+M.sc[1],KT('按 {aim} 開鏡 · 開完槍就換位置'),null);marks([]);
  /* after her shots she moves on, so you have to find her again */
  if(b.alive&&b.shotAt!==M.sa){M.sa=b.shotAt;M.sh=(M.sh||0)+1;if(M.sh>=3){M.sh=0;b.ai.hold=0;b.ai.goal=null;}}},
 timeUp(){endMatch(M.sc[0]>M.sc[1]?0:1,'時間到');},
 stars(w){return [['先拿 3 分',w],['對手拿不到 2 分以上',w&&M.sc[1]<2],['一分都沒丟',w&&M.sc[1]===0]];}}),
/* 4: the sled of paint moves while you stand by it */
()=>base({time:210,lives:7,foeBack:12,goalText:'護送雪橇到樹林另一頭',
 cast(L,bot){ally(L,bot,0,'小楓','tact');ally(L,bot,1,'阿凱','rapid');for(let k=0;k<5;k++)foe(L,bot,k);},
 at(f){if(f.team===0)return [(f.slot-1)*3,26];const z=M.p?Math.max(-HZ+3,M.p.z-24):-20;return [rnd(-18,18),M.p&&M.p.z<-8?(Math.random()<.5?-26:M.p.z+22):z];},
 begin(){const pts=[[0,23.5],[1,19.4],[1.2,16],[4.7,13.6],[5.1,11.2],[1.2,8.2],[1.6,5],[4.7,2.4],[4.8,-1.4],[2.6,-4.4],[-1.1,-7.4],[1.2,-9.8],[2.9,-11.9],[1.2,-14.4],[-1.3,-16.4],[-1.2,-20],[0,-24.2]].map(p=>new THREE.Vector3(p[0],0,p[1]));M.cv=new THREE.CatmullRomCurve3(pts,false,'centripetal');M.len=M.cv.getLength();M.u=0;M.p={x:0,z:23.5};M.g=sled();grp.add(M.g);M.r=ring(0,0,5,0xffd23f);M.r.userData.b.visible=false;const e=M.cv.getPoint(1);M.e=e;ring(e.x,e.z,2,0x52e05a);
  const n=90,ps=M.cv.getSpacedPoints(n),L=new THREE.InstancedMesh(new THREE.PlaneGeometry(.16,.42),glow(0xffd23f,.55),n),o=new THREE.Object3D();for(let i=0;i<n;i++){const a=ps[i],b=ps[i+1];o.position.set(a.x,.03+SN.deep*1.4,a.z);o.rotation.set(-Math.PI/2,0,0,'YXZ');o.rotation.y=Math.atan2(-(b.x-a.x),-(b.z-a.z));o.updateMatrix();L.setMatrixAt(i,o.matrix);}L.frustumCulled=false;grp.add(L);},
 tick(dt,P){const p=M.p,us=G.fighters.filter(f=>f.team===0&&f.alive&&hyp(f.x-p.x,f.z-p.z)<5).length,th=foes().filter(f=>hyp(f.x-p.x,f.z-p.z)<5).length,mine=P.alive&&hyp(P.x-p.x,P.z-p.z)<5;
  const go=mine&&!th?1.05+.22*(us-1):0;M.v=(M.v||0)+(go-(M.v||0))*Math.min(1,dt*2.5);if(M.v>.02)M.u=Math.min(1,M.u+M.v*dt/M.len);
  const a=M.cv.getPointAt(M.u),t=M.cv.getTangentAt(Math.min(.999,M.u));p.x=a.x;p.z=a.z;M.g.position.set(a.x,Math.sin(M.u*M.len*3)*.02,a.z);M.g.rotation.y=Math.atan2(-t.x,-t.z);M.r.position.set(a.x,0,a.z);
  const c=th?0xff3f4e:go?0x52e05a:0xffd23f;if(M.col!==c){M.col=c;for(const k of ['t','d','b'])M.r.userData[k].material.color.set(c).multiplyScalar(1.8);}
  /* walking into the sled pushes you to its side */
  for(const f of G.fighters)if(f.alive){const d=hyp(f.x-a.x,f.z-a.z);if(d<1.05&&d>.01){const q={x:a.x+(f.x-a.x)/d*1.05,z:a.z+(f.z-a.z)/d*1.05};collide(q,.38);f.x=q.x;f.z=q.z;}}
  if(M.half==null&&M.u>.5){M.half=1;G.time+=40;msg('走到一半了！時間 +40 秒','#52e05a',2.4);}
  panel('護送雪橇 '+Math.round(M.u*100)+'%',(th?'<em>有對手擋路，先清掉！</em>':mine?'前進中 · 隊友越多越快':'站到雪橇旁邊它才會走')+' · '+this.left(),M.u,th?'bad':'');
  marks([{x:p.x,z:p.z,y:2.1,i:'♦',t:'雪橇',c:th?'r':'g'},{x:M.e.x,z:M.e.z,i:'⚑',t:'終點'}]);if(M.u>=1)this.win('補給送到了');},
 goal(f){const p=M.p||{x:0,z:20};if(f.team===0){if(f.ai.tgt&&hyp(f.x-p.x,f.z-p.z)<7)return null;return goTo(f,p.x+(f.slot%2?2:-2),p.z+1.4,14,1);}return goTo(f,p.x+Math.cos(f.slot*1.7)*3,p.z-2,9,1.4);},
 stars(w){return [['把雪橇送到終點',w],['剩下 30 秒以上',w&&G.time>=30],['被淘汰不超過 2 次',w&&this.used<=2]];}}),
/* 5: the lights are out: four power boxes, and they are looking for you */
()=>base({time:300,lives:6,foeBack:14,goalText:'停電了！修好 4 台配電箱',
 cast(L,bot){for(let k=0;k<4;k++)foe(L,bot,k,'黑隼夜襲隊',['std','rapid','std','heavy'][k]);},
 at(f){return f.team===0?[0,26.5]:[[-15,-12],[15,-12],[-6,-20],[8,2]][f.slot%4];},
 begin(){M.it=[[-17,11],[17.5,3],[-16,-14],[12,-20]].map(([x,z])=>{const p=free(x,z),g=power();g.position.set(p.x,0,p.z);g.rotation.y=Math.atan2(-p.x,-p.z);grp.add(g);const r=ring(p.x,p.z,1.7,0xff5a3c);return {x:p.x,z:p.z,g,r,k:0,ok:false};});M.k=.1;dim(E.renderer,.1);
  const s=M.lamp=new THREE.SpotLight(0xfff1d8,900,34,.42,.55,1.6);s.position.set(.12,.1,0);s.target.position.set(0,-.12,-8);E.cam.add(s,s.target);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(4*3),3));M.eyes=new THREE.Points(g,new THREE.PointsMaterial({color:new THREE.Color(0xff2a1a).multiplyScalar(3),size:.17,toneMapped:false,transparent:true,map:canvasTex(64,64,(k,w)=>{const q=k.createRadialGradient(32,32,2,32,32,31);q.addColorStop(0,'#fff');q.addColorStop(.35,'rgba(255,255,255,.7)');q.addColorStop(1,'rgba(255,255,255,0)');k.fillStyle=q;k.fillRect(0,0,w,w);}),depthWrite:false,blending:THREE.AdditiveBlending}));M.eyes.frustumCulled=false;grp.add(M.eyes);},
 tick(dt,P){const L=M.it.filter(i=>!i.ok);
  for(const i of L){const inn=P.alive&&hyp(P.x-i.x,P.z-i.z)<1.9;i.k=Math.max(0,Math.min(1,i.k+(inn?dt/3.2:-dt/8)));if(inn&&i.k>0&&(i.tk=(i.tk||0)+dt)>.4){i.tk=0;sfx.beep&&sfx.tick(3);}
   if(i.k>=1){i.ok=true;for(const m of [i.g.userData.lamp,i.g.userData.scr,i.r.userData.t,i.r.userData.d,i.r.userData.b])m.material.color.set(0x52e05a).multiplyScalar(1.8);sfx.flag(true);msg(L.length===1?'電力全部恢復！':'修好了！還有 '+(L.length-1)+' 台','#52e05a',2.2);for(const f of foes())if(!f.ai.tgt)f.ai.mem={x:i.x,z:i.z,t:4};}}
  const n=4-L.length,want=n>=4?1:.1+n*.13;M.k+=(want-M.k)*Math.min(1,dt*2);dim(E.renderer,M.k);M.lamp.intensity=900*Math.max(0,1-n*.2)*.1/Math.max(.1,M.k*.7);
  const a=M.eyes.geometry.attributes.position;foes().concat([null,null,null,null]).slice(0,4).forEach((f,i)=>{if(f)a.setXYZ(i,f.x-Math.sin(f.yaw)*.17,1.62-.5*(f.cr||0),f.z-Math.cos(f.yaw)*.17);else a.setXYZ(i,0,-9,0);});a.needsUpdate=true;
  const c=L.find(i=>i.k>0&&hyp(P.x-i.x,P.z-i.z)<1.9);panel(c?'修理中…':'修好配電箱 '+n+' / 4',c?'待在圈裡不要離開':'站進紅圈 3 秒 · 小心紅色的眼睛 · '+this.left(),c?c.k:n/4);marks(L.map(i=>({x:i.x,z:i.z,y:1.9,i:'ϟ',t:'配電箱',c:'r'})));if(!L.length){M.endT=(M.endT||0)+dt;if(M.endT>1.4)this.win('球場的燈又亮了');}},
 goal(f){if(f.ai.tgt||f.ai.mem)return null;const L=M.it.filter(i=>!i.ok);if(!L.length)return null;const q=L[(f.slot+(f.ai.leg|0))%L.length];if(hyp(f.x-q.x,f.z-q.z)<5){f.ai.legT=(f.ai.legT||0)+.016;if(f.ai.legT>4){f.ai.legT=0;f.ai.leg=(f.ai.leg|0)+1;}return null;}f.ai.adv={x:q.x,z:q.z};return null;},
 stars(w){return [['修好 4 台配電箱',w],['剩下 90 秒以上',w&&G.time>=90],['沒有被淘汰',w&&this.used===0]];}}),
/* 6: the Titan: a shield that only drops when two power boxes are switched off, helpers, then a last rage */
()=>base({time:360,lives:8,goalText:'打倒泰坦！',
 cast(L,bot,giant){ally(L,bot,0,'小楓','tact');ally(L,bot,1,'阿凱','rapid');ally(L,bot,2,'夜梟','snp');const t=giant();t.name0=t.name;t.name='泰坦';t.s.setArmor('ar_heavy');t.s.setLook('s13','none');L.push(t);M.t=t;for(let k=0;k<3;k++)foe(L,bot,k);},
 at(f){if(f.giant)return [0,-20];return f.team===0?[(f.slot-1.5)*4,25.5]:[(f.slot-2)*8,-25];},
 place(f){f.rsp=6;const p=this.at(f),q=free(p[0],p[1]);f.x=q.x;f.z=q.z;if(f.giant){f.maxHp=f.hp=1500;f.rsp=1e9;}else if(f.team===1&&!(M.ph>0)){f.alive=false;f.rt=99;}},
 back(f){return f.team===0;},
 begin(){M.ph=0;M.shield=false;M.it=[];M.dome=new THREE.Mesh(new THREE.SphereGeometry(1.9,28,18),new THREE.MeshBasicMaterial({color:new THREE.Color(0x3aa8ff).multiplyScalar(1.6),toneMapped:false,transparent:true,opacity:.22,depthWrite:false,blending:THREE.AdditiveBlending}));M.dome.visible=false;grp.add(M.dome);document.body.classList.add('boss');},
 up(){M.shield=true;M.t.dmgK=0;sfx.horn();msg('泰坦開了護盾！關掉兩台電源','#5cc0ff',3);const S=M.ph===1?[[-16,4],[16,4]]:[[-14,-12],[15,12]];M.it=S.map(([x,z])=>{const p=free(x,z),g=power();g.position.set(p.x,0,p.z);g.rotation.y=Math.atan2(-p.x,-p.z);grp.add(g);const r=ring(p.x,p.z,1.7,0x3aa8ff);return {x:p.x,z:p.z,g,r,k:0,ok:false};});{let n=0;for(const f of G.fighters)if(f.team===1&&!f.giant&&n++<M.ph+1)spawn(f);}},
 tick(dt,P){const t=M.t,h=Math.max(0,t.hp)/1500;if(!t.alive){this.win('泰坦倒下了');return;}
  if(!M.shield&&(M.ph===0&&h<=.68||M.ph===1&&h<=.34)){M.ph++;t.hp=1500*(M.ph===1?.68:.34);this.up();}
  M.dome.visible=M.shield;if(M.shield){M.dome.position.set(t.x,1.5,t.z);M.dome.material.opacity=.16+.07*Math.sin(performance.now()/160);
   const L=M.it.filter(i=>!i.ok);for(const i of L){const inn=P.alive&&hyp(P.x-i.x,P.z-i.z)<1.9;i.k=Math.max(0,Math.min(1,i.k+(inn?dt/2.4:-dt/8)));if(inn&&(i.tk=(i.tk||0)+dt)>.4){i.tk=0;sfx.tick(3);}if(i.k>=1){i.ok=true;i.r.visible=false;for(const m of [i.g.userData.lamp,i.g.userData.scr])m.material.color.set(0x52e05a).multiplyScalar(1.8);sfx.flag(true);}}
   if(!L.length){M.shield=false;t.dmgK=1;msg('護盾消失了！全力攻擊！','#ffd23f',2.6);sfx.horn();}
   const c=L.find(i=>i.k>0&&hyp(P.x-i.x,P.z-i.z)<1.9);panel(c?'關閉電源中…':'關掉護盾電源 '+(M.it.length-L.length)+' / 2',c?'待在圈裡':'護盾開著時打不動泰坦 · '+this.left(),c?c.k:h,c?'':'shield');marks(L.map(i=>({x:i.x,z:i.z,y:1.9,i:'ϟ',t:'電源',c:'b'})));}
  else{panel('泰坦','大家一起集火 · 打頭盔傷害兩倍 · '+this.left(),h,'boss');marks([{x:t.x,z:t.z,y:3.3,i:'◎',t:'泰坦',c:'r'}]);}},
 goal(f){return null;},
 stars(w){return [['打倒泰坦',w],['剩下 120 秒以上',w&&G.time>=120],['被淘汰不超過 3 次',w&&this.used<=3]];}})
];
export function setMission(i){MISSION.cur=MISSIONS[i]();return MISSION.cur;}
export const missionState=()=>M;
