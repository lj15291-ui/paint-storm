/* 雪人大作戰 (Christmas): whoever is hit turns into a snowman on the spot. A team-mate standing beside it for two seconds
   thaws it; a side with everyone frozen loses the round. Snowballs instead of paint. */
import * as THREE from 'three';
import {SN} from './snowfeet.js';
import {burst} from './paint.js';
import {HX,HZ} from './layout.js';
import {collide,blocked} from './physics.js';
import {sfx} from './sound.js';
import {A,lodObject,modelBounds} from './assets.js';
import {moving} from './gfx.js';

export const SNOW_COL=[0xffc2d6,0xc2ecff];/* snowballs with a touch of the thrower's side */
const THAW=2,REACH=1.8;
let G=null,H=null;const men=new Map();
export function initSnow(g,h){G=g;H=h;}
const mat=(c,r=.9,o)=>new THREE.MeshStandardMaterial({color:c,roughness:r,...o});
let M=null;
function make(team){
 M=M||{snow:mat(0xf3f8ff,.95),coal:mat(0x15171c,.6),nose:mat(0xff7a1a,.7),stick:mat(0x5a3b22),scarf:[mat(0xff2f7f,.85),mat(0x22b8ff,.85)],hat:mat(0x191b22,.75)};
 const g=new THREE.Group(),add=(geo,m,x,y,z,o={})=>{const q=new THREE.Mesh(geo,m);q.position.set(x,y,z);if(o.r)q.rotation.set(...o.r);if(o.s)q.scale.set(...o.s);q.castShadow=q.receiveShadow=true;g.add(q);return q;};
 if(A.xm_snowman){const b=modelBounds('xm_snowman'),k=1.75/b.size.y,l=lodObject('xm_snowman',[0,10,26]);l.scale.setScalar(k);l.position.set(-(b.min.x+b.max.x)/2*k,-b.min.y*k,-(b.min.z+b.max.z)/2*k);g.add(l);
  add(new THREE.TorusGeometry(.27,.07,8,20),M.scarf[team],0,1.14,0,{r:[Math.PI/2,0,0]});}
 else{const S=(r,y,s)=>add(new THREE.SphereGeometry(r,20,14),M.snow,0,y,0,{s});S(.5,.42,[1,.88,1]);S(.37,1.02,[1,.92,1]);S(.27,1.5,[1,.96,1]);
  add(new THREE.TorusGeometry(.25,.075,8,20),M.scarf[team],0,1.29,0,{r:[Math.PI/2,0,0]});add(new THREE.BoxGeometry(.13,.36,.05),M.scarf[team],.12,1.08,.33,{r:[-.12,0,.12]});
  add(new THREE.ConeGeometry(.045,.28,8),M.nose,0,1.5,.38,{r:[Math.PI/2,0,0]});for(const x of [-.1,.1])add(new THREE.SphereGeometry(.032,8,6),M.coal,x,1.58,.235);
  for(let i=0;i<5;i++){const a=(i-2)*.26;add(new THREE.SphereGeometry(.02,6,5),M.coal,Math.sin(a)*.17,1.38+Math.abs(i-2)*.018,.235-Math.abs(i-2)*.012);}for(const y of [.86,1.02,1.16])add(new THREE.SphereGeometry(.032,8,6),M.coal,0,y,.355);
  for(const s of [-1,1])add(new THREE.CylinderGeometry(.018,.026,.62,6),M.stick,s*.55,1.14,0,{r:[0,0,s*-1.05]});
  add(new THREE.CylinderGeometry(.3,.3,.035,20),M.hat,0,1.72,0);add(new THREE.CylinderGeometry(.19,.2,.28,20),M.hat,0,1.87,0);add(new THREE.CylinderGeometry(.203,.206,.06,20),M.scarf[team],0,1.77,0);}
 /* the ring that fills while it thaws */
 const ring=new THREE.Mesh(new THREE.RingGeometry(REACH-.12,REACH,48),new THREE.MeshBasicMaterial({color:team?0x22b8ff:0xff2f7f,transparent:true,opacity:.55,side:THREE.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.03+SN.deep*1.4;g.add(ring);
 const fill=new THREE.Mesh(new THREE.CircleGeometry(REACH-.14,48),new THREE.MeshBasicMaterial({color:0xffcf24,transparent:true,opacity:.35,side:THREE.DoubleSide,depthWrite:false}));fill.rotation.x=-Math.PI/2;fill.position.y=.026+SN.deep*1.4;g.add(fill);
 g.userData.fill=fill;g.userData.team=team;return g;
}
const UP=new THREE.Vector3(0,1,0),_v=new THREE.Vector3();
const man=f=>{let g=men.get(f);if(g&&(g.userData.team!==f.team||A.xm_snowman&&!g.userData.model)){G.scene.remove(g);g=null;}if(!g){g=make(f.team);g.userData.model=!!A.xm_snowman;men.set(f,g);G.scene.add(moving(g));g.visible=false;}return g;};
/* one snowman of each side stands ready (unseen) before the match */
export function readySnow(L){for(const t of [0,1]){const f=L.find(q=>q.team===t);if(f)man(f);}}
/* f turns into a snowman where it stands */
export function freeze(f){f.frozen=true;f.thaw=0;f.tz=(f.tz||0)+1;f.frT=performance.now()/1000;f.traps=0;{const R=f.ai&&f.ai.res;if(R&&(R.st==='go'||R.st==='help')){R.m.traps=(R.m.traps||0)+1;R.m.trT=f.frT;}if(f.ai)f.ai.res=f.ai.guard=null;}/* an ambush: whoever comes next is more careful *//* every time takes a little longer to thaw */f.fz=0;f.vx=f.vz=0;
 const g=man(f);
 g.position.set(f.x,0,f.z);g.rotation.y=(f.yaw||0)+Math.PI;g.visible=true;g.scale.setScalar(.01);
 _v.set(f.x,1,f.z);for(let i=0;i<3;i++)burst(_v,UP,0xeef6ff,12,3.4);sfx.freeze&&sfx.freeze({x:f.x,y:1,z:f.z});}
/* free again, on the same spot */
export function thaw(f,by){f.frozen=false;f.alive=true;f.hp=f.maxHp||100;f.inv=1.6;f.rt=0;f.vx=f.vz=0;f.thaw=0;const g=men.get(f);if(g)g.visible=false;
 if(f.s){for(const m of f.splats||[]){m.parent&&m.parent.remove(m);m.geometry.dispose();}f.splats=[];f.s.revive();}if(f.ai){f.ai.goal=null;f.ai.tgt=null;f.ai.route=null;f.ai.rkey=null;}
 _v.set(f.x,1,f.z);burst(_v,UP,0xffffff,14,3);sfx.thaw&&sfx.thaw({x:f.x,y:1,z:f.z});H.thawed&&H.thawed(f,by);}
export function clearSnow(){if(G)for(const f of G.fighters)f.tz=0;for(const g of men.values())g.visible=false;}
export function unfreezeQuiet(f){f.frozen=false;f.tz=0;f.thaw=0;const g=men.get(f);if(g)g.visible=false;}
/* every frame; the host decides the thawing, a friend's browser only shows it (decide = false) */
export function stepSnow(dt,decide){
 for(const f of G.fighters){const g=men.get(f);if(!f.frozen){if(g&&g.visible)g.visible=false;continue;}
  f.fz=(f.fz||0)+dt;if(!g)continue;g.position.x=f.x;g.position.z=f.z;
  const k=Math.min(1,f.fz/.32);g.scale.setScalar(k<1?k*(1.25-.25*k):1);g.rotation.z=f.thaw>0?Math.sin(performance.now()/40)*.035*f.thaw:0;
  if(decide&&G.inter<=0){let n=0,by=null;for(const m of G.fighters){if(m===f||!m.alive||m.team!==f.team)continue;if(Math.hypot(m.x-f.x,m.z-f.z)<REACH){n++;by=by||m;}}
   f.thaw=n?f.thaw+dt/(THAW+.8*Math.min(5,Math.max(0,(f.tz||1)-1)))*(1+.35*(n-1)):Math.max(0,f.thaw-dt*.4);if(f.thaw>=1){thaw(f,by);continue;}}
  g.userData.fill.scale.setScalar(Math.max(.001,f.thaw));}
}
/* a computer player and a frozen team-mate. Nobody just runs there any more, straight into whoever froze him:
   wait = the place is watched: take cover near it (game.js plan(), ai.guard) and fight back until nobody has been seen there for a while;
   go   = it looks clear, or somebody covers, or there is no time left: from cover to cover, then the last stretch at a run;
   help = beside him: down on the side the danger cannot see, eyes on the danger, shooting back; off again when it gets too hot.
   One helper each, the others nearby may cover him. */
const PATIENCE={rush:[2,4],bal:[4,7],anchor:[6,10]},CALM={rush:.6,bal:1.4,anchor:2.2};
const rr=(a,b)=>a+Math.random()*(b-a),hy=Math.hypot;
/* the opponents this side knows of who can see that place: [{x,z,age}] */
function watchers(team,x,z){return H.known(team).filter(e=>e.age<3.5&&hy(e.x-x,e.z-z)<30&&!blocked(e.x,e.z,x,z,1.15));}
function spotBy(f,m,W){let b=null,bs=-1e9;for(let k=0;k<8;k++){const a=k*.785+(f.slot||0)*.3,q={x:m.x+Math.cos(a)*1.15,z:m.z+Math.sin(a)*1.15},x=q.x,z=q.z;collide(q,.5);const off=hy(q.x-x,q.z-z);if(hy(q.x-m.x,q.z-m.z)>REACH-.25)continue;
  let s=-off*4-hy(q.x-f.x,q.z-f.z)*.12;for(const e of W)s+=blocked(e.x,e.z,q.x,q.z,.9)?3:hy(e.x-q.x,e.z-q.z)*.03;if(s>bs){bs=s;b=q;}}return b||{x:m.x,z:m.z};}
export function rescue(f){
 const ai=f.ai,P=(ai.P&&ai.P.k)||'bal',T=performance.now()/1000;let R=ai.res;ai.guard=null;
 if(R&&(!R.m.frozen||R.m.team!==f.team))R=ai.res=null;
 if(!R||T>R.pick){let best=null,bd=26,cover=null,cd=16;
  for(const m of G.fighters){if(!m.frozen||m.team!==f.team)continue;const d=hy(m.x-f.x,m.z-f.z);let closer=false;
   for(const q of G.fighters)if(q!==f&&q.alive&&q.ai&&q.net==null&&!q.isPlayer&&q.team===f.team&&(q.ai.res&&q.ai.res.m===m&&q.ai.res.st!=='cover'||!q.ai.res&&hy(q.x-m.x,q.z-m.z)<d-1)){closer=true;break;}
   if(closer){if(d<cd){cd=d;cover=m;}}else if(d<bd){bd=d;best=m;}}
  const m=best||cover;if(!m){ai.res=null;return null;}
  if(!R||R.m!==m||(R.st==='cover')!==!best){R=ai.res={m,st:best?'wait':'cover',t0:T,end:T+rr(...PATIENCE[P]),hot:T,at:null};if(best&&!watchers(f.team,m.x,m.z).length&&T-(m.frT||-9)>1.5)R.hot=T-9;}
  R.pick=T+1.2;}
 const m=R.m,d=hy(m.x-f.x,m.z-f.z);
 if(!(T<R.chk)){R.chk=T+.25+Math.random()*.1;R.W=watchers(f.team,m.x,m.z);if(R.W.length)R.hot=T;
  /* keep an eye on where the danger was */
  if(!ai.tgt&&!ai.mem&&R.W.length){const e=R.W.reduce((a,b)=>a.age<b.age?a:b);ai.mem={x:e.x,z:e.z,t:1.6};}
  const us=G.fighters.filter(q=>q.team===f.team&&q.alive),them=G.fighters.filter(q=>q.team!==f.team&&q.alive).length,last=us.length===1;
  /* a team-mate close by who is busy with them right now, so somebody can go */
  const covered=us.some(q=>q!==f&&hy(q.x-m.x,q.z-m.z)<16&&(q.isPlayer||q.net!=null?q.shotAt!=null&&q.shotAt-G.time>=0&&q.shotAt-G.time<1.2:q.ai&&q.ai.tgt));
  const trap=Math.min(3,m.traps||0),clear=!R.W.length&&T-R.hot>CALM[P]*(last?1.6:1)+trap*1.5&&T-(m.trT||-9)>trap*2,late=G.time<22||T>R.end&&!last;
  if(R.st==='wait'){if(clear||covered&&R.W.length<=1&&T-R.t0>1.5+trap*2&&Math.random()<.3||late&&R.W.length<=1||T>R.end+4&&(covered||R.W.length<=1)||G.time<14){R.st='go';R.g0=T;}}
  else if(R.st==='go'){/* somebody shows up on the way: back behind cover, unless he is nearly there */
   const now=R.W.filter(e=>e.age<.8).length,near=ai.tgt&&hy(ai.tgt.x-f.x,ai.tgt.z-f.z)<11;
   if(d>4&&G.time>14&&(ai.hurtT<.8||now>(covered||late?1:0)||near)){R.st='wait';R.hot=T;R.end=Math.max(R.end,T+rr(1.5,4));}
   else if(d<REACH)R.st='help';}
  else if(R.st==='help'){if(d>REACH+.6)R.st='go';
   /* hit, or two at once and not nearly done: away from here, and wait for a better moment */
   else if((ai.hurtT<.8||R.W.filter(e=>e.age<.5).length>=2&&!covered)&&m.thaw<.55&&G.time>10){R.st='wait';R.hot=T;R.end=T+rr(2,5);R.at=null;}}
 }
 if(R.st==='wait'||R.st==='cover'){R.at=null;ai.guard=m;return null;}
 if(d>9&&R.st==='go'){ai.adv={x:m.x,z:m.z};return null;}
 if(!R.at)R.at=spotBy(f,m,R.W||[]);
 return {x:R.at.x,z:R.at.z,low:R.st==='help'};
}
