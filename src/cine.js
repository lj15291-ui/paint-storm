/* cutscenes played inside the game's own fields: the real soldiers act, a camera moves from shot to shot, black bars, subtitles.
   A shot: {t seconds, c camera [x,y,z], to camera at the end, l look at, lt look at at the end, f field of view, a who stands where
   {name:[x,z,yaw,{mv:[x,z,speed],aim,cr,down,rl}]}, s [speaker, line], fx sound} */
import * as THREE from 'three';
import {G,bot,giantBot} from './game.js';
import {sfx} from './sound.js';
import {gear} from './meta.js';
import {dim} from './world.js';
import {T as tr,LANG} from './lang.js';

const $=id=>document.getElementById(id);
/* the cast: which body plays them, the name over their head, their colour, and what they carry */
export const CAST={me:{n:'你',c:'#ffd23f',b:()=>bot(0,4),g:null},fe:{n:'小楓',r:'社長',c:'#ff7eae',b:()=>bot(0,0),g:'tact',k:'s4',v:'ar_lite'},kai:{n:'阿凱',r:'王牌',c:'#ffb14a',b:()=>bot(0,1),g:'rapid',k:'s7'},co:{n:'教練',r:'漆彈社',c:'#8fe08a',b:()=>bot(0,2),g:'std',k:'none',v:'ar_heavy'},
 owl:{n:'夜梟',r:'黑隼隊隊長',c:'#8fb8ff',b:()=>bot(1,0),g:'snp',k:'s11',v:'ar_plate'},f1:{n:'黑隼隊員',c:'#6cc9ff',b:()=>bot(1,1),g:'std'},f2:{n:'黑隼隊員',c:'#6cc9ff',b:()=>bot(1,2),g:'heavy'},f3:{n:'黑隼隊員',c:'#6cc9ff',b:()=>bot(1,3),g:'rapid'},ti:{n:'泰坦',r:'黑隼隊的秘密武器',c:'#ff6a5a',b:giantBot,g:null},
 ow2:{n:'夜梟',r:'漆彈社 · 狙擊手',c:'#8fb8ff',b:()=>bot(0,3),g:'snp',k:'s11',v:'ar_plate'},
 bo:{n:'金老闆',r:'黑隼隊老闆',c:'#e8c15a',b:null}};
let C=null,R=null;export function cineEnv(r){R=r;}
const _a=new THREE.Vector3(),_b=new THREE.Vector3(),_p=new THREE.Vector3(),TAG={};
const v=(o,a)=>o.fromArray(a),ease=u=>u*u*(3-2*u);
export function playCine(shots,{title='',sub='',done}={}){
 cineOff();shots=shots.map(s=>{if(!s.o)return s;const [dx,dz]=s.o,m=p=>p&&[p[0]+dx,p[1],p[2]+dz],a={};for(const k in s.a||{}){const p=s.a[k];if(!p)continue;const e=p[3]?{...p[3]}:undefined;if(e&&e.mv)e.mv=[e.mv[0]+dx,e.mv[1]+dz,e.mv[2]];a[k]=[p[0]+dx,p[1]+dz,p[2],e];}return {...s,c:m(s.c),to:m(s.to),l:m(s.l),lt:m(s.lt),a};});C={shots,i:-1,t:0,done,act:{}};G.state='cine';
 for(const f of G.fighters||[])if(f.s)f.s.setVisible(false);
 if(G.player&&G.player.arms)G.player.arms.setVisible(false);
 $('cine').hidden=false;$('cineT').innerHTML=title?`<small>${title}</small><b>${sub}</b>`:'';$('cineT').hidden=!title;$('cineF').style.opacity=1;$('cineT').style.opacity=0;
 /* everyone who appears gets their marker and finish */
 const who=new Set();for(const s of shots)for(const k in s.a||{})who.add(k);
 for(const k of who){const w=CAST[k],b=w.b&&w.b();if(!b)continue;const o={b,s:b.s,x:0,z:0,yaw:0,vx:0,vz:0,cr:0,pitch:0,alive:true,reload:0,rt:0,k};C.act[k]=o;b.s.revive();b.s.setOutfit(k==='me'?gear().fit:'none');/* not the one it wore in the last match */b.s.setHat(G.map==='snow');b.s.setArmor(k==='ti'?'ar_heavy':k==='me'?gear().arm.model:w.v||'ar_std');
  const g=k==='me'?gear():null,id=g?g.gun:null;import('./meta.js').then(m=>{const q=id||m.GUNS.find(x=>x.id===w.g);if(q&&k!=='ti')import('./assets.js').then(a=>a.loadModel(q.model)).then(()=>{if(C&&C.act[k]===o){b.s.setGun(q.model,q.gripL||null,'show');b.s.setLook(g?g.skin:w.k||'none',g?g.charm:'none');}}).catch(()=>{});});}
 next();
}
function next(){
 if(!C)return;C.i++;C.t=0;const s=C.shots[C.i];if(!s){end();return;}
 for(const k in C.act){const o=C.act[k],p=s.a&&s.a[k];o.s.setVisible(!!p);o.on=!!p;if(!p)continue;const e=p[3]||{};o.x=p[0];o.z=p[1];o.yaw=p[2];o.vx=o.vz=0;o.mv=e.mv||null;o.aiming=!!e.aim;o.cr=e.cr?1:0;o.alive=!e.down;o.s.revive();o.turn=e.turn;
  for(let j=0;j<14;j++)o.s.update(1/30,o,{position:_p.set(o.x,1.5,o.z+3),getWorldDirection:q=>q.set(0,0,-1)});}
 const L=s.s;C.txt=L?tr(L[1]):'';C.n=0;C.len=Math.max(s.t||0,L?1.5+C.txt.length*(LANG.en?.052:.13):2.4);/* English needs more letters for the same line */
 const w=L&&CAST[L[0]];$('cineS').hidden=!L;$('cineN').textContent=w?w.n:'';$('cineN').style.color=w?w.c:'#fff';$('cineR').textContent=w&&w.r||'';$('cineX').textContent='';
 if(s.fx&&sfx[s.fx])try{sfx[s.fx](...(s.fa||[]));}catch(e){}
}
function end(){const d=C&&C.done;cineOff();d&&d();}
export function cineOff(){if(!C)return;for(const k in C.act){const o=C.act[k];o.s.setVisible(false);if(k!=='ti')o.s.setArmor('ar_std');o.s.revive();}C=null;if(R)dim(R,1);$('cine').hidden=true;for(const k in TAG)TAG[k].hidden=true;if(G.state==='cine')G.state='lobby';}
/* a click or Space: finish the line, then the next shot */
function tap(){if(!C)return;if(C.txt&&C.n<C.txt.length){C.n=C.txt.length;$('cineX').textContent=C.txt;C.t=Math.max(C.t,C.len-Math.min(1.6,.6+C.txt.length*(LANG.en?.016:.04)));return;}next();}
export function initCine(){
 $('cine').addEventListener('click',e=>{if(e.target.id==='cineK')end();else tap();});
 addEventListener('keydown',e=>{if(!C)return;if(e.code==='Space'||e.code==='Enter'){e.preventDefault();tap();}if(e.code==='Escape')end();});
}
export function cineStep(dt,cam){
 if(!C)return;const s=C.shots[C.i];C.t+=dt;
 const u=Math.min(1,C.t/C.len),q=s.lin?u:ease(u);if(R)dim(R,s.dark?s.dark+((s.darkTo||s.dark)-s.dark)*ease(Math.min(1,u*1.6)):1);
 v(_a,s.c);if(s.to)_a.lerp(v(_b,s.to),q);const T=performance.now()/1000;_a.x+=Math.sin(T*.7)*.012;_a.y+=Math.sin(T*.9+1)*.01;
 cam.position.copy(_a);v(_a,s.l);if(s.lt)_a.lerp(v(_b,s.lt),q);const f=s.f||42;_a.y+=.03*_a.distanceTo(cam.position)*f/36;/* the bars leave the middle of the picture a little higher */cam.lookAt(_a);if(cam.fov!==f){cam.fov=f;cam.updateProjectionMatrix();}cam.updateMatrixWorld(true);
 const say=s.s&&s.s[0],talking=C.n<C.txt.length;
 for(const k in C.act){const o=C.act[k];if(!o.on)continue;
  if(o.mv){const dx=o.mv[0]-o.x,dz=o.mv[1]-o.z,d=Math.hypot(dx,dz),sp=o.mv[2]||2;if(d<.12){o.mv=null;o.vx=o.vz=0;if(o.turn!=null)o.yaw=o.turn;}else{o.vx=dx/d*sp;o.vz=dz/d*sp;o.x+=o.vx*dt;o.z+=o.vz*dt;const w=Math.atan2(-dx,-dz);let y=w-o.yaw;y=Math.atan2(Math.sin(y),Math.cos(y));o.yaw+=y*Math.min(1,dt*9);}}
  o.pitch=o.aiming?0:(k===say&&talking?Math.sin(T*7)*.07:Math.sin(T*1.1+k.length)*.02);
  o.s.update(dt,o,cam);tag(k,o,cam,k===say);}
 for(const k in TAG)if(!C.act[k]||!C.act[k].on)TAG[k].hidden=true;
 if(talking){const n=Math.min(C.txt.length,C.t*(LANG.en?55:22)|0);if(n!==C.n){C.n=n;$('cineX').textContent=C.txt.slice(0,n);}}
 /* the picture comes up from black, the chapter name leaves after three seconds */
 C.T=(C.T||0)+dt;$('cineF').style.opacity=C.T<1.1?Math.max(0,1-Math.max(0,C.T-.35)/.75).toFixed(3):0;$('cineT').style.opacity=Math.max(0,Math.min(1,(C.T-.5)*2,(4.1-C.T)*1.6)).toFixed(3);
 if(C.t>=C.len)next();
}
function tag(k,o,cam,on){let el=TAG[k];if(!el){el=TAG[k]=document.createElement('div');el.className='ctag';el.textContent=CAST[k].n;el.style.color=CAST[k].c;$('cineG').appendChild(el);}
 _p.set(o.x,(o.k==='ti'?3.15:2.02)-(o.cr?.5:0),o.z).project(cam);const vis=_p.z<1&&Math.abs(_p.x)<1&&Math.abs(_p.y)<.95&&o.alive;el.hidden=!vis;if(!vis)return;el.classList.toggle('on',on);el.style.transform=`translate(${((_p.x+1)/2*innerWidth).toFixed(1)}px,${((1-_p.y)/2*innerHeight).toFixed(1)}px) translate(-50%,-100%)`;}
