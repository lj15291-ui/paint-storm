/* the monthly season. Now: Christmas. Playing earns snowflakes; snowflakes open the Christmas box. A box always holds something
   you do not have yet (never a double), the chances are shown, and there is nothing to pay for. When the season is over the box
   closes, and what you won stays yours. The next season is another entry in SEASONS. */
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

const $=id=>document.getElementById(id);
export const SEASONS=[{id:'xmas26',n:'聖誕季',from:'2026-12-20',to:'2027-01-06',cost:10,mode:'snow',odds:[46,32,16,6]}];
const day=s=>new Date(s+'T00:00:00').getTime();
export const season=()=>{const t=Date.now();return SEASONS.find(s=>t>=day(s.from)&&t<day(s.to))||null;};
export const daysLeft=s=>Math.max(1,Math.ceil((day(s.to)-Date.now())/864e5));
const bag=()=>SAVE.sea||(SAVE.sea={});
export const flakes=()=>bag().n|0;
/* everything in this season's box */
export function pool(s){const L=[];for(const o of OUTFITS)if(o.sea===s.id)L.push({k:'outfit',id:o.id,n:'造型「'+o.n+'」',r:o.rar});for(const k of SKINS)if(k.sea===s.id)L.push({k:'skin',id:k.id,n:k.n,r:k.rar});for(const g of GUNS)if(g.sea===s.id)L.push({k:'gun',id:g.id,n:g.name,r:g.rar});for(const l of LOOKS)if(l.sea===s.id)L.push({k:'look',id:l.id,n:gunOf(l.gun).name+'造型「'+l.n+'」',r:l.rar});for(const c of CHARMS)if(c.sea===s.id)L.push({k:'charm',id:c.id,n:c.n,r:c.rar});L.push({k:'title',id:'santa',n:'稱號「聖誕老人」',r:3});return L;}
const has=i=>i.k==='title'?owned().includes(i.id):(SAVE.own[i.k]||[]).includes(i.id);
/* after a match: how many snowflakes */
export function seasonReward(r){const s=season();if(!s)return 0;let n=3+(r.win>0?3:r.win===0?1:0)+Math.min(4,Math.floor((r.stats.elims|0)/3));if(r.mode===s.mode)n=Math.ceil(n*1.5);bag().n=flakes()+n;persist();badge();return n;}
/* the chance of each rarity among what you still miss */
function chances(s){const miss=pool(s).filter(i=>!has(i)),w=s.odds.map((o,r)=>miss.some(i=>i.r===r)?o:0),t=w.reduce((a,b)=>a+b,0);return {miss,p:w.map(x=>t?x/t:0)};}
function draw(s){const {miss,p}=chances(s);if(!miss.length)return null;let x=Math.random(),r=0;for(let i=0;i<4;i++){if(p[i]<=0)continue;r=i;x-=p[i];if(x<=0)break;}const L=miss.filter(i=>i.r===r);return L[Math.random()*L.length|0];}

let H=null,V=null,busy=false;
export function badge(){const s=season(),b=$('seaBtn');if(!b)return;b.hidden=!s;document.body.classList.toggle('xmas',!!s);if(!s)return;$('seaN').textContent=flakes();$('seaD').textContent='還有 '+daysLeft(s)+' 天';b.classList.toggle('can',flakes()>=s.cost&&pool(s).some(i=>!has(i)));}
/* the season's dress for the interface: snow lying on the buttons and panels, a string of lamps over the lobby (pictures, see ui.css) */
function frost(){if(!season())return;const cap=(q,c)=>{const e=document.querySelector(q);if(!e||e.querySelector(':scope>.xcap'))return;const i=document.createElement('i');i.className='xcap '+(c||'');i.style.setProperty('--cx',-(Math.random()*900|0)+'px');e.append(i);};
 for(const q of ['navShop','navStory','navNet','navLb','navTitle','navTut'])cap('#'+q);cap('#play','lg');cap('#seaBtn');cap('.sea-card','edge');cap('.sea-st','lamps');cap('#result .card','edge');const l=document.createElement('i');l.className='xcap string';$('lobby').prepend(l);}
export function initSeason(h){H=h;$('seaBtn').onclick=openSeason;$('seaX').onclick=closeSeason;frost();$('seaOpen').onclick=openBox;$('seaCv').parentNode.onclick=()=>{if(V&&V.phase===1&&!V.pop&&V.f.readyState>=2)try{V.f.currentTime=Math.max(V.f.currentTime,LID-.35);}catch(e){}};$('seaPlay').onclick=()=>{closeSeason();H.play(season().mode);};badge();}
const row=(s)=>pool(s).sort((a,b)=>b.r-a.r).map(i=>`<div class="si${has(i)?'':' no'}" style="--rc:${RAR[i.r].c}"><b>${i.n}</b><small>${i.k==='outfit'?'整套造型':i.k==='gun'?'漆彈槍':i.k==='look'?'整把槍造型':i.k==='skin'?'槍皮':i.k==='charm'?'吊飾':'稱號'} · ${RAR[i.r].n}${has(i)?' · 已擁有':''}</small></div>`).join('');
function paint(){const s=season();if(!s)return;const {miss,p}=chances(s),done=!miss.length;$('seaCnt').textContent=flakes();$('seaLeft').textContent='還有 '+daysLeft(s)+' 天';$('seaList').innerHTML=row(s);
 $('seaGot').textContent=`已收集 ${pool(s).length-miss.length} / ${pool(s).length}`;
 const o=$('seaOpen');o.disabled=busy||done||flakes()<s.cost;o.innerHTML=done?'全部收集完了！':`打開寶箱 <i class="fl"></i>${s.cost}`;
 $('seaOdds').textContent=done?'這一季的東西你全都有了。':'機率：'+RAR.map((R,i)=>p[i]>0?`${R.n} ${(p[i]*100).toFixed(0)}%`:'').filter(Boolean).join(' · ')+'。不會開到重複的，也不用花真錢。';}
export function openSeason(){const s=season();if(!s)return;$('season').hidden=false;$('seaWin').hidden=true;paint();stage();}
export function closeSeason(){$('season').hidden=true;if(V){cancelAnimationFrame(V.raf);V.dead=true;V.f.pause();emptyBag(BAG);V.R.dispose();V.R.forceContextLoss&&V.R.forceContextLoss();const c=V.R.domElement,n=c.cloneNode(false);c.replaceWith(n);V=null;}busy=false;badge();}
/* ---------- the box: a filmed chest (it shakes, the lid flies open, golden light), with the real item floating over it in 3D ---------- */
const OPEN0=.9,LID=2.75,HOLD=9.4;/* seconds in the film: where opening starts, when the lid is up, where it stops */
function stage(){
 const cv=$('seaCv');if(V||!cv)return;const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.1;
 const S=new THREE.Scene();{const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();}
 const k=new THREE.DirectionalLight(0xffe8c4,2.6);k.position.set(-2,3,3);const b=new THREE.DirectionalLight(0x8fc4ff,1.6);b.position.set(2.5,2,-3);const u=new THREE.PointLight(0xffc24a,3,4,1.4);u.position.set(0,.35,.6);S.add(k,b,u);
 const C=new THREE.PerspectiveCamera(30,1,.05,30),it=new THREE.Group();it.visible=false;S.add(it);
 const n=110,p=new Float32Array(n*3),v=[];for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*5;p[i*3+1]=Math.random()*3.4-.4;p[i*3+2]=(Math.random()-.5)*3;v.push(.12+Math.random()*.3);}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(p,3));S.add(new THREE.Points(pg,new THREE.PointsMaterial({color:0xffffff,size:.026,transparent:true,opacity:.75,depthWrite:false})));
 const f=$('seaVid');if(!f.firstChild){for(const [e,t] of [['webm','video/webm'],['mp4','video/mp4']]){const q=document.createElement('source');q.src='assets/ui/box_open.'+e;q.type=t;f.append(q);}f.load();}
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
 const as=w/h;V.C.aspect=as;const d=as<1.2?4.4:3.9;V.C.position.set(0,1.2,d);V.C.lookAt(0,.82,0);V.C.updateProjectionMatrix();V.R.render(V.S,V.C);
}
/* what came out, floating over the box */
async function showItem(i){
 const g=V.it;while(g.children.length)g.remove(g.children[0]);emptyBag(BAG);g.userData.r=i.r;g.rotation.y=0;V.face=i.k==='gun'||i.k==='skin'||i.k==='look'?.35:0;let o=null;
 if(i.k==='outfit'){try{const f=await outfitShow(i.id);f.scale.setScalar(.62);f.position.y=-.78;o=new THREE.Group();o.add(f);}catch(e){}}
 else if(i.k==='charm'){o=new THREE.Group();const c=makeCharm(i.id,9.5,q=>forView(q,BAG));c.position.y=.34;c.rotation.y=Math.PI;o.add(c);}
 else if(i.k==='skin'||i.k==='gun'||i.k==='look'){const gun=i.k==='look'?lookOf(i.id):gunOf(i.k==='gun'?i.id:SAVE.eq.gun);try{await loadModel(gun.model);const m=A[gun.model].scene.children[0].clone(true);o=new THREE.Group();const f=new THREE.Group();f.add(m);m.traverse(q=>{if(q.isMesh&&i.k!=='look'){const c=q.material.clone();c.userData={};q.material=c;if(i.k==='skin')dressMesh(q,f,skinOf(i.id));}});const b=new THREE.Box3().setFromObject(f),c=b.getCenter(new THREE.Vector3()),k=1.4/b.getSize(new THREE.Vector3()).length();f.position.copy(c).multiplyScalar(-k);f.scale.setScalar(k);o.add(f);o.rotation.y=Math.PI/2;}catch(e){}}
 else{const cv=document.createElement('canvas');cv.width=512;cv.height=128;const x=cv.getContext('2d');x.fillStyle='#ffcf24';x.beginPath();x.roundRect(4,18,504,92,46);x.fill();x.fillStyle='#241700';x.font='900 58px "Noto Sans TC",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('聖誕老人',256,66);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;o=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.275),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,toneMapped:false}));}
 if(o)g.add(forView(o,BAG));
}
async function openBox(){
 const s=season();if(!s||busy||flakes()<s.cost||!V)return;const i=draw(s);if(!i)return;
 busy=true;bag().n=flakes()-s.cost;/* yours from this moment, also if the page is closed halfway */
 if(i.k==='title'){owned().push(i.id);}else{(SAVE.own[i.k]=SAVE.own[i.k]||['none']).push(i.id);/* a look comes with its marker */if(i.k==='look'){const g=lookOf(i.id).gun;if(!SAVE.own.gun.includes(g))SAVE.own.gun.push(g);}}persist();
 $('seaWin').hidden=true;$('seaOpen').disabled=true;V.phase=0;await showItem(i);if(!V)return;V.phase=1;V.pt=0;V.pop=false;sfx.ui('go');
 {const f=V.f;f.classList.remove('up');try{f.currentTime=OPEN0;const q=f.play();q&&q.catch(()=>{});}catch(e){}}
 const me=V;V.done=()=>setTimeout(()=>{if(V!==me)return;busy=false;if($('season').hidden)return;const w=$('seaWin');w.hidden=false;w.style.setProperty('--rc',RAR[i.r].c);w.innerHTML=`<small>${RAR[i.r].n}</small><b>${i.n}</b><button class="big alt" id="seaUse">${i.k==='title'?'配戴':'裝上'}</button>`;
  $('seaUse').onclick=()=>{if(i.k==='title')SAVE.title=i.id;else if(i.k==='look'){const g=lookOf(i.id).gun;SAVE.eq.gun=g;(SAVE.eq.look=SAVE.eq.look||{})[g]=i.id;sfx.whistle();}else SAVE.eq[i.k]=i.id;persist();H.equip();$('seaUse').textContent='已裝上';$('seaUse').disabled=true;};paint();},900);
}
