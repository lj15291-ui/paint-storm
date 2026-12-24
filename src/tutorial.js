/* 新手教學: the training range from the old version, in the new arena. Six stages: walk into the rings, break targets,
   hit the helmet, lead moving targets, crouch and slide behind a bunker, and shoot from cover at targets that shoot back.
   The targets are real soldiers of the blue team standing in place, so hits, paint and falls are the same as in a match. */
import * as THREE from 'three';
import {G,registerMode,spawn,msg} from './game.js';
import {HX,HZ} from './world.js';
import {OBS} from './layout.js';
import {blocked} from './physics.js';
import {fire} from './paint.js';
import {tapped} from './input.js';
import {KT,paintKeys} from './binds.js';
import {sfx} from './sound.js';

const $=id=>document.getElementById(id);
/* title, what to do ({…}: the player's own keys), and the words for a phone where they differ */
const STEPS=[
 ['移動','用 {move} 走進發光的圓圈。','左手拇指按住畫面左邊，往想走的方向推，走進發光的圓圈。'],
 ['瞄準射擊','滑鼠瞄準，按 {fire} 射擊，打倒 3 個靶。','手指在畫面右邊滑動來瞄準，按住射擊鈕，打倒 3 個靶。'],
 ['打頭盔','瞄準頭盔！這一關只有打中頭才算。漆彈飛遠了會往下掉，靶遠一點就瞄頭頂。'],
 ['移動靶','靶會左右移動，預判它的走位再開槍（訓練場子彈無限）。'],
 ['蹲下與滑行','跑到圓圈裡（掩體後面），按住 {crouch} 蹲下。','跑到圓圈裡（掩體後面），點一下蹲鈕蹲下。'],
 ['掩體射擊','藍色靶會朝你開槍！躲在掩體後面，從左右邊緣探頭打倒 3 個靶，打完就縮回來。從左邊探頭時按 {hand} 換左手拿槍，身體比較不會露出來。']];
const RUN=['','很好！現在邊往前跑（{fwd}），邊按一下 {slide} 滑行。','很好！現在邊往前跑，邊點一下滑鈕滑行。'],LOW=['','按住 {crouch} 蹲下','點一下蹲鈕蹲下'];
const own=L=>document.body.classList.contains('touch')&&L[2]||L[1];
const NEED=[3,3,2,3,1,3];
let T=null;/* the run: stage, counters, spots */
let ring=null;

function makeRing(scene){
 const g=new THREE.Group();
 const col=new THREE.Color(0xffd23f).multiplyScalar(2.2);
 const tor=new THREE.Mesh(new THREE.TorusGeometry(1,.05,8,48),new THREE.MeshBasicMaterial({color:col,toneMapped:false}));tor.rotation.x=-Math.PI/2;tor.position.y=.04;g.add(tor);
 const disc=new THREE.Mesh(new THREE.CircleGeometry(1,48),new THREE.MeshBasicMaterial({color:0xffd23f,transparent:true,opacity:.18,depthWrite:false}));disc.rotation.x=-Math.PI/2;disc.position.y=.03;g.add(disc);
 /* a soft beam so the ring can be found across the field */
 const bc=document.createElement('canvas');bc.width=4;bc.height=64;const x=bc.getContext('2d'),gr=x.createLinearGradient(0,64,0,0);gr.addColorStop(0,'rgba(255,210,63,.55)');gr.addColorStop(1,'rgba(255,210,63,0)');x.fillStyle=gr;x.fillRect(0,0,4,64);
 const bt=new THREE.CanvasTexture(bc);
 const beam=new THREE.Mesh(new THREE.CylinderGeometry(1,1,3.2,32,1,true),new THREE.MeshBasicMaterial({map:bt,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending}));beam.position.y=1.6;g.add(beam);
 g.visible=false;scene.add(g);return g;
}
const free=(x,z,m)=>Math.abs(x)<HX-1.5&&Math.abs(z)<HZ-1.5&&OBS.every(o=>Math.abs(x-o.x)>o.w/2+m||Math.abs(z-o.z)>o.d/2+m);
/* n spots in front of (x,z) toward the blue end, dmin..dmax away, in plain view and apart from each other */
function spots(n,x,z,dmin,dmax,from){
 const out=[];
 for(let tries=0;tries<600&&out.length<n;tries++){
  const a=(Math.random()-.5)*1.1,d=dmin+Math.random()*(dmax-dmin),px=x+Math.sin(a)*d,pz=z-Math.cos(a)*d;
  if(!free(px,pz,1.1))continue;
  if(out.some(q=>Math.hypot(q[0]-px,q[1]-pz)<3))continue;
  const eyes=from||[[x,z]];if(!eyes.some(e=>!blocked(e[0],e[1],px,pz,1.5)))continue;
  out.push([px,pz]);}
 return out;
}
/* the stand-in targets: blue soldiers, placed and turned toward the player */
function place(f,x,z){spawn(f,true);f.x=x;f.z=z;f.inv=0;f.hp=1;f.ammo=9999;const P=G.player;f.yaw=Math.atan2(-(P.x-f.x),-(P.z-f.z));f.home=[x,z];f.ph=Math.random()*6;f.inMatch=true;f.on=true;}
function hideTargets(){for(const f of G.fighters)if(!f.isPlayer){f.on=false;f.alive=false;f.rt=99;}}
const start=()=>[0,HZ-3.5];
function stand(){const P=G.player,[x,z]=start();P.x=x;P.z=z;P.yaw=0;P.pitch=0;P.vx=P.vz=0;}
/* a bunker near the start to hide behind: the biggest one a few metres in front */
function coverBunker(){
 const [x,z]=start();let best=null,bs=0;
 for(const o of OBS){const dz=z-o.z;if(dz<5||dz>13||Math.abs(o.x-x)>8)continue;const a=o.w*o.d;if(a>bs&&o.h>1.2){bs=a;best=o;}}
 return best||OBS.reduce((a,o)=>Math.hypot(o.x,o.z-z)<Math.hypot(a.x,a.z-z)?o:a,OBS[0]);
}

function stage(s){
 T.s=s;T.n=0;T.sub=0;T.hold=0;T.done=0;T.t=0;
 hideTargets();ring.visible=false;
 const P=G.player;
 if(s===0){stand();const [x,z]=start();T.pts=[];for(const [ox,dz] of [[-3,4],[4,9.5],[-2,15]]){let q=null;for(let r=0;r<6&&!q;r++)for(let k=0;k<12&&!q;k++){const a=k/12*6.28,qx=x+ox+Math.cos(a)*r,qz=z-dz+Math.sin(a)*r;if(free(qx,qz,1.3))q=[qx,qz];}T.pts.push(q||[x+ox,z-dz]);}showRing(T.pts[0]);}
 else if(s<=3){stand();const [x,z]=start(),L=s===2?spots(NEED[s],x,z,6,10):spots(NEED[s],x,z,9,17);/* helmets: closer, the ball drops over distance */L.forEach((q,i)=>place(T.tg[i],q[0],q[1]));}
 else if(s===4){const o=coverBunker();T.cov=[o.x,o.z+o.d/2+.8];showRing(T.cov);}
 else if(s===5){const o=coverBunker();T.cov=[o.x,o.z+o.d/2+.8];P.x=T.cov[0];P.z=T.cov[1];P.yaw=0;P.pitch=0;P.vx=P.vz=0;T.hits=0;
  const peek=[[o.x-o.w/2-.7,T.cov[1]-.3],[o.x+o.w/2+.7,T.cov[1]-.3]];
  const L=spots(3,o.x,o.z-o.d/2,8,15,peek);L.forEach((q,i)=>{place(T.tg[i],q[0],q[1]);T.tg[i].ai.cd=2+i*.7;});}
 panel();
}
function showRing(q){ring.position.set(q[0],0,q[1]);ring.visible=true;window.__tutRing=ring;}
function panel(){
 const s=T.s;$('tpK').textContent=`第 ${s+1} / ${STEPS.length} 關`;$('tpT').textContent=STEPS[s][0];
 $('tpP').dataset.kt=own(s===4&&T.sub===1?RUN:STEPS[s]);$('tpX').dataset.kt=own(['','{skip} 跳過這一關 · Esc 暫停','點這裡跳過這一關']);paintKeys();
 $('tpN').innerHTML=Array.from({length:NEED[s]},(_,i)=>`<i class="${i<T.n?'on':''}"></i>`).join('');
}
function complete(){T.done=1.3;msg('完成！','#7fe3a0',1.2);sfx.hit();hideTargets();ring.visible=false;}

registerMode('tut',{
 setup(list,bot){for(let k=0;k<3;k++)list.push(bot(1,k));T.tg=list.slice(1);},
 start(){spawn(G.player,true);G.player.inv=99;document.body.classList.add('tutm');$('tutp').hidden=false;$('tend').hidden=true;stage(0);msg('新手訓練','#ffd23f',1.6);},
 /* targets: stand still, slide sideways (stage 4), or shoot back (stage 6) */
 bot(f,dt){
  if(!f.on||!f.alive){f.rt+=dt;f.vx=f.vz=0;return;}
  const P=G.player;f.yaw=Math.atan2(-(P.x-f.x),-(P.z-f.z));f.cr=0;f.vx=f.vz=0;f.aiming=T.s===5;
  if(T.s===3){f.ph+=dt;const sx=Math.cos(f.yaw),sz=-Math.sin(f.yaw),o=Math.sin(f.ph*1.3)*1.8,nx=f.home[0]+sx*o,nz=f.home[1]+sz*o;f.vx=(nx-f.x)/dt;f.vz=(nz-f.z)/dt;f.x=nx;f.z=nz;}
  if(T.s===5){f.ai.cd-=dt;
   const see=!blocked(f.x,f.z,P.x,P.z,(1.3-.45*P.cr));
   if(see&&f.ai.cd<=0){f.ai.cd=1.5+Math.random()*.8;
    for(let k=0;k<3;k++)setTimeout(()=>{if(!f.alive||!f.on||G.mode!=='tut')return;const v=new THREE.Vector3(),d=new THREE.Vector3();f.s.muzzle(v);
     const dist=Math.hypot(P.x-f.x,P.z-f.z),err=.06+dist*.004;d.set(P.x+(Math.random()-.5)*err*dist,(1.25-.45*P.cr)+dist*dist*.0006+(Math.random()-.5)*err*dist,P.z+(Math.random()-.5)*err*dist).sub(v).normalize();fire(f.team,f.id,v,d);},k*110);}}
 },
 step(dt){
  const P=G.player;T.t+=dt;P.ammo=Math.max(P.ammo,1);if(T.s!==5)P.inv=99;else P.inv=Math.max(0,(P.inv||0)-dt);
  ring.rotation.y+=dt;ring.children[2].material.opacity=.7+.3*Math.sin(T.t*4);
  if(tapped('KeyN')){if(T.s>=STEPS.length-1)finish();else stage(T.s+1);return;}
  if(T.done>0){T.done-=dt;if(T.done<=0){if(T.s>=STEPS.length-1)finish();else stage(T.s+1);}return;}
  const s=T.s;
  if(s===0){const q=T.pts[T.n];if(Math.hypot(P.x-q[0],P.z-q[1])<1.1){T.n++;sfx.hit();panel();if(T.n>=3)complete();else showRing(T.pts[T.n]);}}
  if(s===4){const q=T.cov,inR=Math.hypot(P.x-q[0],P.z-q[1])<1.2;
   if(T.sub===0){if(inR&&P.cr>.8){T.hold+=dt;if(T.hold>1){T.sub=1;ring.visible=false;msg('蹲得好！','#7fe3a0',1.2);panel();}}else if(inR)msg(KT(own(LOW)),'#fff',.5);}
   else if(P.slide>0){T.n=1;panel();complete();}}
  if(s===5&&Math.hypot(P.x-T.cov[0],P.z-T.cov[1])>4.5){msg('回到掩體後面','#ffb347',1.4);P.x=T.cov[0];P.z=T.cov[1];P.vx=P.vz=0;}
 },
 hit(f,head,att){
  if(f.isPlayer){if(T.s!==5||P_inv(f))return;T.hits++;f.inv=1;msg('被打中了！躲好再探頭','#ff6b7a',1.6);sfx.hurt();f.x=T.cov[0];f.z=T.cov[1];f.vx=f.vz=0;f.yaw=0;return;}
  if(!att||!att.isPlayer||!f.on||!f.alive)return;
  if(T.s===2&&!head){msg('打到身體了，瞄準頭盔！','#ffb347',1.2);return;}
  f.alive=false;f.rt=0;T.n++;msg(head?'爆頭！':'打倒了！','#ffd23f',.9);panel();
  if(T.n>=NEED[T.s])complete();
 },
 line(){return `新手訓練 · ${STEPS[T.s][0]}`+own(['',KT(' · {skip} 跳過這一關'),' ']);}
});
const P_inv=f=>(f.inv||0)>0;

export function initTutorial(scene,{onMode,onAgain,onLobby,onDone}){
 T={s:0,n:0,tg:[]};ring=makeRing(scene);
 for(const b of document.querySelectorAll('#tend [data-te]'))b.onclick=()=>{const m=b.dataset.te;$('tend').hidden=true;if(m==='again')onAgain();else if(m==='lobby')onLobby();else onMode(m);};
 initTutorial.onDone=onDone;
}
function finish(){
 G.state='over';hideTargets();ring.visible=false;$('tutp').hidden=true;document.body.classList.remove('tutm');
 try{document.exitPointerLock();}catch(e){}
 const gain=initTutorial.onDone?initTutorial.onDone():0;
 $('teG').textContent=gain?`第一次完成訓練：+${gain} 金幣`:'';
 $('hud').hidden=true;$('tend').hidden=false;
}
export function leaveTutorial(){if(ring)ring.visible=false;$('tutp').hidden=true;$('tend').hidden=true;document.body.classList.remove('tutm');}
