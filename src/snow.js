/* 雪人大作戰 (Christmas): whoever is hit turns into a snowman on the spot. A team-mate standing beside it for two seconds
   thaws it; a side with everyone frozen loses the round. Snowballs instead of paint. */
import * as THREE from 'three';
import {SN} from './snowfeet.js';
import {burst} from './paint.js';
import {HX,HZ} from './layout.js';
import {collide} from './physics.js';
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
export function freeze(f){f.frozen=true;f.thaw=0;f.tz=(f.tz||0)+1;/* every time takes a little longer to thaw */f.fz=0;f.vx=f.vz=0;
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
/* a computer player's errand: free the nearest frozen team-mate, one helper each (two when it is quiet) */
export function rescue(f){
 if(f.ai.tgt&&Math.hypot(f.ai.tgt.x-f.x,f.ai.tgt.z-f.z)<14)return null;let best=null,bd=24;
 for(const m of G.fighters){if(!m.frozen||m.team!==f.team)continue;const d=Math.hypot(m.x-f.x,m.z-f.z);if(d>=bd)continue;
  let closer=0;for(const q of G.fighters)if(q!==f&&q.alive&&q.ai&&q.team===f.team&&Math.hypot(q.x-m.x,q.z-m.z)<d)closer++;if(closer>0)continue;bd=d;best=m;}
 if(!best)return null;/* a fixed place beside it, so the way there is worked out once and not every frame */
 /* on its own side of it if somebody can stand there, else the next free side round it (never inside a bunker) */
 const a0=(f.slot||0)*1.26;let q=null;for(let k=0;k<8;k++){const a=a0+(k%2?1:-1)*Math.ceil(k/2)*.785;q={x:best.x+Math.cos(a)*.95,z:best.z+Math.sin(a)*.95};const x=q.x,z=q.z;collide(q,.62);if(Math.hypot(q.x-x,q.z-z)<.02)break;}
 return {x:q.x,z:q.z};
}
