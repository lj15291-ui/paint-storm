/* the monthly season (seasons.js says which one is on). Playing earns its flakes, pearls or whatever it collects; they open the season's box. The rarity is drawn by the season's odds
   (shown), then one thing of that rarity. A thing you already have turns into coins (DUP, by rarity). A legendary comes at the latest with
   every PITY-th box, counted from the last one, and it is one you do not have as long as there is one. There is nothing to pay for. When the
   season is over the box closes, and what you won stays yours. */
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {SAVE,persist,addCoins,gunOf,GUNS,LOOKS,lookOf} from './meta.js';
import {SKINS,CHARMS,RAR,skinOf,charmOf,makeCharm,dressMesh} from './cosmetics.js';
import {owned} from './titles.js';
import {OUTFITS,loadOutfit,outfitShow} from './outfit.js';
import {A,loadModel} from './assets.js';
import {newBag,emptyBag,forView} from './gfx.js';
const BAG=newBag();
import {sfx} from './sound.js';
import {snowcap as cap} from './snowcap.js';
import {SEASONS,season,daysLeft,eventNow} from './seasons.js';
import {MODES} from './game.js';
import {T as tr} from './lang.js';

const $=id=>document.getElementById(id);
export {season};
/* what you collected, and how long since the last legendary: every season starts at nothing; what was left over of the last one becomes coins */
const bag=()=>{const s=season(),b=SAVE.sea||(SAVE.sea={});if(s&&(b.s||'xmas26')!==s.id){const n=b.n|0;b.n=0;b.p=0;b.s=s.id;if(n>0){LEFT=n;addCoins(n*2);}persist();}return b;};let LEFT=0;
export const leftOver=()=>{const n=LEFT;LEFT=0;return n;};
export const flakes=()=>bag().n|0;
/* everything in this season's box */
export function pool(s){const L=[];for(const o of OUTFITS)if(o.sea===s.id)L.push({k:'outfit',id:o.id,n:'造型「'+o.n+'」',r:o.rar});for(const k of SKINS)if(k.sea===s.id)L.push({k:'skin',id:k.id,n:k.n,r:k.rar});for(const g of GUNS)if(g.sea===s.id)L.push({k:'gun',id:g.id,n:g.name,r:g.rar});for(const l of LOOKS)if(l.sea===s.id)L.push({k:'look',id:l.id,n:gunOf(l.gun).name+'造型「'+l.n+'」',r:l.rar});for(const c of CHARMS)if(c.sea===s.id)L.push({k:'charm',id:c.id,n:c.n,r:c.rar});L.push({k:'title',id:s.title.id,n:'稱號「'+s.title.n+'」',r:3});return L;}
const has=i=>i.k==='title'?owned().includes(i.id):(SAVE.own[i.k]||[]).includes(i.id);
/* after a match: how many snowflakes */
export function seasonReward(r){const s=season();if(!s)return 0;let n=3+(r.win>0?3:r.win===0?1:0)+Math.min(4,Math.floor((r.stats.elims|0)/3));if(r.mode===s.mode)n=Math.ceil(n*1.5);bag().n=flakes()+n;persist();badge();return n;}
export const PITY=25,DUP=[30,80,200,500];
const since=()=>Math.min(PITY-1,bag().p|0);/* boxes since the last legendary */
export function draw(s,rnd=Math.random){const all=pool(s),of=r=>all.filter(i=>i.r===r);let r=3;
 if(since()<PITY-1){let x=rnd()*s.odds.reduce((a,b)=>a+b,0);for(r=0;r<3;r++){x-=s.odds[r];if(x<0)break;}}
 let L=of(r);if(r===3){const M=L.filter(i=>!has(i));if(M.length)L=M;}bag().p=r===3?0:since()+1;return L[rnd()*L.length|0];}

let H=null,V=null,busy=false;
export function badge(){const s=season(),b=$('seaBtn');if(!b)return;b.hidden=!s;for(const q of SEASONS)document.body.classList.toggle(q.body,q===s);document.body.classList.toggle('festive',!!s);if(!s)return;b.querySelector('.sea-t').textContent=s.n;$('seaN').textContent=flakes();$('seaD').textContent='還有 '+daysLeft(s)+' 天';b.classList.toggle('can',flakes()>=s.cost);}
/* the season's dress for the interface: snow lying on the buttons and panels, a string of lamps over the lobby (pictures, see ui.css) */
function frost(){const s=season();if(!s||!s.cap)return;const k=s.cap[4]||1,snowcap=(e,o={})=>cap(e,{...o,size:(o.size||[27,20]).map(v=>v*k),strip:s.cap});for(const q of ['navShop','navStory','navNet','navLb','navTitle','navTut','seaBtn'])snowcap($(q));snowcap($('modeCur'),{size:[30,22]});snowcap($('play'),{size:[38,27],r:14,slant:7});
 for(const q of ['season','result'])snowcap($(q).querySelector('.card'),{size:[42,30],host:$(q)});
 const lamps=(e,c,f)=>{const i=document.createElement('i');i.className='xcap '+c;f?e.prepend(i):e.append(i);};lamps(document.querySelector('.sea-st'),'lamps');lamps($('lobby'),'string',true);}
export function initSeason(h){H=h;$('seaBtn').onclick=openSeason;$('seaX').onclick=closeSeason;frost();$('seaOpen').onclick=openBox;$('seaCv').parentNode.onclick=()=>{if(V&&V.phase===1&&!V.pop&&V.f.readyState>=2)try{V.f.currentTime=Math.max(V.f.currentTime,LID-.35);}catch(e){}};{const s=season();if(s){$('season').querySelector('.sea-hd>b').textContent=s.n;$('seaPlay').textContent='玩'+MODES[s.mode].name;$('seaNote').textContent='打完比賽就會拿到'+s.unit+'，玩'+MODES[s.mode].name+'拿比較多。';$('seaVid').poster='assets/ui/'+s.film+'.webp';}}$('seaPlay').onclick=()=>{closeSeason();H.play(season().mode);};badge();}
const row=(s)=>pool(s).sort((a,b)=>b.r-a.r).map(i=>`<div class="si${has(i)?'':' no'}" style="--rc:${RAR[i.r].c}"><b>${i.n}</b><small>${i.k==='outfit'?'整套造型':i.k==='gun'?'漆彈槍':i.k==='look'?'整把槍造型':i.k==='skin'?'槍皮':i.k==='charm'?'吊飾':'稱號'} · ${RAR[i.r].n}${has(i)?' · 已擁有':''}</small></div>`).join('');
function paint(){const s=season();if(!s)return;const all=pool(s),got=all.filter(has).length,left=PITY-since(),o=$('seaOpen');$('seaCnt').textContent=flakes();$('seaLeft').textContent='還有 '+daysLeft(s)+' 天';$('seaList').innerHTML=row(s);
 $('seaGot').textContent=`已收集 ${got} / ${all.length}`;o.disabled=busy||flakes()<s.cost;o.innerHTML=`打開寶箱 <i class="fl"></i>${s.cost}`;
 const q=$('seaPity');q.querySelector('i').style.width=(PITY-left)/(PITY-1)*100+'%';q.querySelector('em').textContent=left>1?`最多再開 ${left} 次一定有`:'下一次一定有！';q.classList.toggle('now',left<=1);
 $('seaOdds').textContent='機率：'+RAR.map((R,i)=>`${R.n} ${s.odds[i]}%`).join(' · ')+'。重複的會換成金幣：'+RAR.map((R,i)=>`${R.n} ${DUP[i]}`).join(' · ')+'。不用花真錢。';}
export function openSeason(){const s=season();if(!s)return;$('season').hidden=false;$('seaWin').hidden=true;paint();stage();}
export function closeSeason(){$('season').hidden=true;if(V){cancelAnimationFrame(V.raf);V.dead=true;V.f.pause();unmelt(V);if(face){face.dispose();face=null;}emptyBag(BAG);V.R.dispose();V.R.forceContextLoss&&V.R.forceContextLoss();const c=V.R.domElement,n=c.cloneNode(false);c.replaceWith(n);V=null;}busy=false;badge();}
/* ---------- the box: a filmed chest (it shakes, the lid flies open, golden light), with the real item floating over it in 3D ---------- */
const OPEN0=.9,HOLD=9.4;let LID=2.75;/* seconds in the film: where opening starts, when the lid is up, where it stops */
function stage(){
 const cv=$('seaCv');if(V||!cv)return;const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.1;
 const S=new THREE.Scene();{const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();}
 const k=new THREE.DirectionalLight(0xffe8c4,2.6);k.position.set(-2,3,3);const b=new THREE.DirectionalLight(0x8fc4ff,1.6);b.position.set(2.5,2,-3);const u=new THREE.PointLight(0xffc24a,3,4,1.4);u.position.set(0,.35,.6);S.add(k,b,u);
 const C=new THREE.PerspectiveCamera(30,1,.05,30),it=new THREE.Group();it.visible=false;S.add(it);
 const n=110,p=new Float32Array(n*3),v=[];for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*5;p[i*3+1]=Math.random()*3.4-.4;p[i*3+2]=(Math.random()-.5)*3;v.push(.12+Math.random()*.3);}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(p,3));S.add(new THREE.Points(pg,new THREE.PointsMaterial({color:0xffffff,size:.026,transparent:true,opacity:.75,depthWrite:false})));
 LID=(season()||{}).lid||2.75;const f=$('seaVid');if(!f.firstChild){for(const [e,t] of [['webm','video/webm'],['mp4','video/mp4']]){const q=document.createElement('source');q.src='assets/ui/'+(season()||{film:'box_open'}).film+'.'+e;q.type=t;f.append(q);}f.load();}
 f.pause();try{f.currentTime=0;}catch(e){}f.classList.remove('up');
 V={R,S,C,it,p,v,pg,u,f,t:0,phase:0,last:performance.now(),dead:false};const me=V;const loop=now=>{if(me.dead)return;me.raf=requestAnimationFrame(loop);const dt=Math.min(.05,(now-me.last)/1000);me.last=now;tick(me,dt);};V.raf=requestAnimationFrame(loop);
}
function tick(V,dt){
 V.t+=dt;const cv=V.R.domElement,w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const pr=V.R.getPixelRatio();if(cv.width!==Math.round(w*pr)||cv.height!==Math.round(h*pr))V.R.setSize(w,h,false);
 for(let i=0;i<V.v.length;i++){V.p[i*3+1]-=V.v[i]*dt;V.p[i*3]+=Math.sin(V.t+i)*.05*dt;if(V.p[i*3+1]<-.4)V.p[i*3+1]=3;}V.pg.attributes.position.needsUpdate=true;
 if(V.phase===0)V.it.visible=false;
 else{V.pt+=dt;const f=V.f,run=f.readyState>=2&&f.currentTime>OPEN0-.05;/* no film, or one that does not move (very old browser, no network): the clock alone decides */
  if(f.currentTime>=HOLD&&!f.paused)f.pause();
  if(!V.pop&&(run&&V.pt<5?f.currentTime>=LID:V.pt>1.6)){V.pop=true;V.q=0;f.classList.add('up');sfx.ui('up');if(V.it.userData.r>=2)sfx.title(.25);V.done&&V.done();}
  if(V.pop){V.q+=dt;const u=Math.min(1,V.q/.7),e=1-Math.pow(1-u,3);V.it.visible=true;V.it.scale.setScalar(.15+.85*e);V.it.position.y=.55+.79*e+Math.sin(V.t*1.7)*.02;/* one turn on the way up, then it only sways, face to you */V.it.rotation.y=(V.face||0)+(1-e)*-6.28+Math.sin(V.q*.95)*.5*Math.min(1,V.q);}}
 if(V.dup&&V.pop&&V.q>.95)melt(V,dt);
 const as=w/h;V.C.aspect=as;const d=as<1.2?4.4:3.9;V.C.position.set(0,1.2,d);V.C.lookAt(0,.82,0);V.C.updateProjectionMatrix();V.R.render(V.S,V.C);
}
/* a thing you already have: it shrinks away and coins spring out of it */
const CN=30,cm=new THREE.Matrix4(),cq=new THREE.Quaternion(),ce=new THREE.Euler(),cp=new THREE.Vector3(),cs=new THREE.Vector3();
/* a coin's face: a rim and the game's splat */
let face=null;function coinFace(){if(face)return face;const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle='#ffc93c';x.fillRect(0,0,128,128);x.lineWidth=5;x.strokeStyle='#b9771a';x.beginPath();x.arc(64,64,50,0,7);x.stroke();x.lineWidth=2;x.strokeStyle='#fff0b0';x.beginPath();x.arc(64,64,46,0,7);x.stroke();
 x.fillStyle='#5b3608';x.beginPath();x.arc(64,64,17,0,7);x.fill();for(let i=0;i<8;i++){const a=i*.785+.2,l=[31,25,34,27,32,24,33,28][i],r=[6,4,6.5,5,5.5,4,6,5][i];x.lineWidth=r*1.1;x.strokeStyle='#5b3608';x.beginPath();x.moveTo(64,64);x.lineTo(64+Math.cos(a)*l,64+Math.sin(a)*l);x.stroke();x.beginPath();x.arc(64+Math.cos(a)*l,64+Math.sin(a)*l,r,0,7);x.fill();}
 face=new THREE.CanvasTexture(c);face.colorSpace=THREE.SRGBColorSpace;return face;}
function melt(V,dt){if(!V.co){const o={metalness:.9,roughness:.28,emissive:0x6b3d00,emissiveIntensity:.4},e=new THREE.MeshStandardMaterial({color:0xffc52e,...o}),d=new THREE.MeshStandardMaterial({map:coinFace(),...o}),m=new THREE.InstancedMesh(new THREE.CylinderGeometry(.092,.092,.02,28),[e,d,d],CN);m.frustumCulled=false;V.S.add(m);
  V.co={m,t:0,p:Array.from({length:CN},(_,i)=>{const a=i/CN*6.28+Math.random()*.4,k=.35+Math.random()*1.05;return {a,vx:Math.cos(a)*k,vz:Math.abs(Math.sin(a))*k*.7,vy:.9+Math.random()*1.5,r:Math.random()*6,w:5+Math.random()*8};})};for(const d of [0,110,230,380])setTimeout(()=>sfx.ui('coin'),d);}
 const c=V.co;c.t+=dt;const t=c.t,s=Math.max(0,1-t/.22);V.it.scale.setScalar(Math.max(.0001,s));V.it.visible=s>0;
 c.p.forEach((q,i)=>{const k=Math.min(1,t/.12)*Math.max(0,Math.min(1,(2.1-t)/.5));cp.set(q.vx*t,1.25+q.vy*t-1.9*t*t,q.vz*t);ce.set(q.r+q.w*t,q.a,q.r*2+q.w*.6*t);cm.compose(cp,cq.setFromEuler(ce),cs.setScalar(Math.max(.0001,k)));c.m.setMatrixAt(i,cm);});c.m.instanceMatrix.needsUpdate=true;}
function unmelt(V){V.dup=0;if(!V.co)return;V.S.remove(V.co.m);V.co.m.geometry.dispose();for(const q of V.co.m.material)q.dispose();V.co.m.dispose();V.co=null;}
/* what came out, floating over the box */
async function showItem(i){
 const TT=(season()||{title:{n:''}}).title.n;
 const g=V.it;while(g.children.length)g.remove(g.children[0]);emptyBag(BAG);g.userData.r=i.r;g.rotation.y=0;V.face=i.k==='gun'||i.k==='skin'||i.k==='look'?.35:0;let o=null;
 if(i.k==='outfit'){try{const f=await outfitShow(i.id);f.scale.setScalar(.62);f.position.y=-.78;o=new THREE.Group();o.add(f);}catch(e){}}
 else if(i.k==='charm'){o=new THREE.Group();const c=makeCharm(i.id,9.5,q=>forView(q,BAG));c.position.y=.34;c.rotation.y=Math.PI;o.add(c);}
 else if(i.k==='skin'||i.k==='gun'||i.k==='look'){const gun=i.k==='look'?lookOf(i.id):gunOf(i.k==='gun'?i.id:SAVE.eq.gun);try{await loadModel(gun.model);const m=A[gun.model].scene.children[0].clone(true);o=new THREE.Group();const f=new THREE.Group();f.add(m);m.traverse(q=>{if(q.isMesh&&i.k!=='look'){const c=q.material.clone();c.userData={};q.material=c;if(i.k==='skin')dressMesh(q,f,skinOf(i.id));}});const b=new THREE.Box3().setFromObject(f),c=b.getCenter(new THREE.Vector3()),k=1.4/b.getSize(new THREE.Vector3()).length();f.position.copy(c).multiplyScalar(-k);f.scale.setScalar(k);o.add(f);o.rotation.y=Math.PI/2;}catch(e){}}
 else{const cv=document.createElement('canvas');cv.width=512;cv.height=128;const x=cv.getContext('2d');x.fillStyle='#ffcf24';x.beginPath();x.roundRect(4,18,504,92,46);x.fill();x.fillStyle='#241700';x.font='900 58px "Noto Sans TC",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(tr(TT),256,66);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;o=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.275),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,toneMapped:false}));}
 if(o)g.add(forView(o,BAG));
}
async function openBox(){
 const s=season();if(!s||busy||flakes()<s.cost||!V)return;const i=draw(s),dup=has(i)?DUP[i.r]:0;if(!i)return;
 busy=true;bag().n=flakes()-s.cost;/* yours from this moment, also if the page is closed halfway */
 if(dup)addCoins(dup);else if(i.k==='title')owned().push(i.id);else{(SAVE.own[i.k]=SAVE.own[i.k]||['none']).push(i.id);/* a look comes with its marker */if(i.k==='look'){const g=lookOf(i.id).gun;if(!SAVE.own.gun.includes(g))SAVE.own.gun.push(g);}}persist();
 $('seaWin').hidden=true;$('seaOpen').disabled=true;$('seaCnt').textContent=flakes();V.phase=0;unmelt(V);await showItem(i);if(!V)return;V.phase=1;V.pt=0;V.pop=false;V.dup=dup;sfx.ui('go');
 {const f=V.f;f.classList.remove('up');try{f.currentTime=OPEN0;const q=f.play();q&&q.catch(()=>{});}catch(e){}}
 const me=V;V.done=()=>setTimeout(()=>{if(V!==me)return;busy=false;if($('season').hidden)return;const w=$('seaWin');w.hidden=false;w.style.setProperty('--rc',RAR[i.r].c);
  w.innerHTML=`<small>${RAR[i.r].n}</small><b>${i.n}</b>`+(dup?`<span class="dup"><span>已經有了，換成</span><i class="ic coin"></i><b>0</b></span>`:`<button class="big alt" id="seaUse">${i.k==='title'?'配戴':'裝上'}</button>`);
  if(dup){const b=w.querySelector('.dup b'),t0=performance.now(),up=()=>{const u=Math.min(1,(performance.now()-t0)/700);b.textContent='+'+Math.round(dup*u);if(u<1&&b.isConnected)requestAnimationFrame(up);};up();}
  else $('seaUse').onclick=()=>{if(i.k==='title')SAVE.title=i.id;else if(i.k==='look'){const g=lookOf(i.id).gun;SAVE.eq.gun=g;(SAVE.eq.look=SAVE.eq.look||{})[g]=i.id;sfx.whistle();}else SAVE.eq[i.k]=i.id;persist();H.equip();$('seaUse').textContent='已裝上';$('seaUse').disabled=true;};paint();},900);
}

/* a holiday: a present for everybody who opens the game on those days */
export function offerEvent(toast){const e=eventNow(),b=bag();if(!e||!season()||(b.ev||[]).includes(e.id))return false;const o=$('evt');if(!o)return false;
 $('evtN').textContent=e.n;$('evtT').textContent=e.t;$('evtG').innerHTML=`<span><i class="ic coin"></i>${e.coins}</span><span><i class="fl"></i>${e.sea}</span>`;o.hidden=false;
 $('evtGo').onclick=()=>{o.hidden=true;const g=bag();if((g.ev||[]).includes(e.id))return;(g.ev=g.ev||[]).push(e.id);g.n=flakes()+e.sea;addCoins(e.coins);persist();badge();H.equip();sfx.ui('coin');toast&&toast('收到：金幣 '+e.coins+'、'+season().unit+' '+e.sea);};return true;}
