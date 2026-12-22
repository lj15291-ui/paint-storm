/* the monthly season. Now: Christmas. Playing earns snowflakes; snowflakes open the Christmas box. A box always holds something
   you do not have yet (never a double), the chances are shown, and there is nothing to pay for. When the season is over the box
   closes, and what you won stays yours. The next season is another entry in SEASONS. */
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {SAVE,persist,addCoins,gunOf,GUNS} from './meta.js';
import {SKINS,CHARMS,RAR,skinOf,charmOf,makeCharm,dressMesh} from './cosmetics.js';
import {owned} from './titles.js';
import {A,loadModel} from './assets.js';
import {sfx} from './sound.js';

const $=id=>document.getElementById(id);
export const SEASONS=[{id:'xmas26',n:'聖誕季',from:'2026-12-20',to:'2027-01-06',cost:10,mode:'snow',odds:[46,32,16,6]}];
const day=s=>new Date(s+'T00:00:00').getTime();
export const season=()=>{const t=Date.now();return SEASONS.find(s=>t>=day(s.from)&&t<day(s.to))||null;};
export const daysLeft=s=>Math.max(1,Math.ceil((day(s.to)-Date.now())/864e5));
const bag=()=>SAVE.sea||(SAVE.sea={});
export const flakes=()=>bag().n|0;
/* everything in this season's box */
export function pool(s){const L=[];for(const k of SKINS)if(k.sea===s.id)L.push({k:'skin',id:k.id,n:k.n,r:k.rar});for(const g of GUNS)if(g.sea===s.id)L.push({k:'gun',id:g.id,n:g.name,r:g.rar});for(const c of CHARMS)if(c.sea===s.id)L.push({k:'charm',id:c.id,n:c.n,r:c.rar});L.push({k:'title',id:'santa',n:'稱號「聖誕老人」',r:3});return L;}
const has=i=>i.k==='title'?owned().includes(i.id):(SAVE.own[i.k]||[]).includes(i.id);
/* after a match: how many snowflakes */
export function seasonReward(r){const s=season();if(!s)return 0;let n=3+(r.win>0?3:r.win===0?1:0)+Math.min(4,Math.floor((r.stats.elims|0)/3));if(r.mode===s.mode)n=Math.ceil(n*1.5);bag().n=flakes()+n;persist();badge();return n;}
/* the chance of each rarity among what you still miss */
function chances(s){const miss=pool(s).filter(i=>!has(i)),w=s.odds.map((o,r)=>miss.some(i=>i.r===r)?o:0),t=w.reduce((a,b)=>a+b,0);return {miss,p:w.map(x=>t?x/t:0)};}
function draw(s){const {miss,p}=chances(s);if(!miss.length)return null;let x=Math.random(),r=0;for(let i=0;i<4;i++){if(p[i]<=0)continue;r=i;x-=p[i];if(x<=0)break;}const L=miss.filter(i=>i.r===r);return L[Math.random()*L.length|0];}

let H=null,V=null,busy=false;
export function badge(){const s=season(),b=$('seaBtn');if(!b)return;b.hidden=!s;if(!s)return;$('seaN').textContent=flakes();$('seaD').textContent='還有 '+daysLeft(s)+' 天';b.classList.toggle('can',flakes()>=s.cost&&pool(s).some(i=>!has(i)));}
export function initSeason(h){H=h;$('seaBtn').onclick=openSeason;$('seaX').onclick=closeSeason;$('seaOpen').onclick=openBox;$('seaPlay').onclick=()=>{closeSeason();H.play(season().mode);};badge();}
const row=(s)=>pool(s).sort((a,b)=>b.r-a.r).map(i=>`<div class="si${has(i)?'':' no'}" style="--rc:${RAR[i.r].c}"><b>${i.n}</b><small>${i.k==='gun'?'漆彈槍':i.k==='skin'?'槍皮':i.k==='charm'?'吊飾':'稱號'} · ${RAR[i.r].n}${has(i)?' · 已擁有':''}</small></div>`).join('');
function paint(){const s=season();if(!s)return;const {miss,p}=chances(s),done=!miss.length;$('seaCnt').textContent=flakes();$('seaLeft').textContent='還有 '+daysLeft(s)+' 天';$('seaList').innerHTML=row(s);
 $('seaGot').textContent=`已收集 ${pool(s).length-miss.length} / ${pool(s).length}`;
 const o=$('seaOpen');o.disabled=busy||done||flakes()<s.cost;o.innerHTML=done?'全部收集完了！':`打開寶箱 <i class="fl"></i>${s.cost}`;
 $('seaOdds').textContent=done?'這一季的東西你全都有了。':'機率：'+RAR.map((R,i)=>p[i]>0?`${R.n} ${(p[i]*100).toFixed(0)}%`:'').filter(Boolean).join(' · ')+'。不會開到重複的，也不用花真錢。';}
export function openSeason(){const s=season();if(!s)return;$('season').hidden=false;$('seaWin').hidden=true;paint();stage();}
export function closeSeason(){$('season').hidden=true;if(V){cancelAnimationFrame(V.raf);V.dead=true;V.R.dispose();V.R.forceContextLoss&&V.R.forceContextLoss();const c=V.R.domElement,n=c.cloneNode(false);c.replaceWith(n);V=null;}busy=false;badge();}
/* ---------- the box itself, in 3D ---------- */
const M=(c,r=.5,m=0,o)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
function giftBox(){
 const g=new THREE.Group(),red=M(0xc3182b,.38),gold=M(0xffc638,.28,.85),wood=M(0x7a1220,.5);
 const add=(p,geo,m,x,y,z,r)=>{const q=new THREE.Mesh(geo,m);q.position.set(x,y,z);if(r)q.rotation.set(...r);p.add(q);return q;};
 add(g,new THREE.BoxGeometry(1.3,.78,.95),red,0,.39,0);for(const x of [-.6,.6])add(g,new THREE.BoxGeometry(.12,.82,.99),gold,x,.39,0);add(g,new THREE.BoxGeometry(1.34,.1,.99),gold,0,.05,0);add(g,new THREE.BoxGeometry(1.36,.09,1.01),gold,0,.75,0);
 const lid=new THREE.Group();lid.position.set(0,.8,-.475);g.add(lid);
 const half=new THREE.CylinderGeometry(.475,.475,1.3,28,1,false,0,Math.PI);add(lid,half,red,0,0,.475,[0,0,Math.PI/2]);for(const x of [-.6,0,.6])add(lid,new THREE.CylinderGeometry(.495,.495,.12,28,1,false,0,Math.PI),gold,x,0,.475,[0,0,Math.PI/2]);
 add(lid,new THREE.BoxGeometry(1.36,.08,1.01),gold,0,.02,.475);add(lid,new THREE.BoxGeometry(1.2,.02,.86),M(0x4a0a14,.95),0,-.028,.475);add(g,new THREE.BoxGeometry(1.18,.012,.83),M(0x2a1206,.9,0,{emissive:0xffb52e,emissiveIntensity:.55}),0,.795,0);add(lid,new THREE.BoxGeometry(.2,.26,.07),gold,0,-.05,.99);add(lid,new THREE.SphereGeometry(.05,14,10),wood,0,-.06,1.03);
 /* a bow on top */
 for(const s of [-1,1]){const b=add(lid,new THREE.TorusGeometry(.15,.045,10,24),gold,s*.15,.6,.475,[0,0,s*.5]);b.scale.set(1.25,.75,1);}add(lid,new THREE.SphereGeometry(.075,14,10),gold,0,.55,.475);
 /* snow along the lid */
 for(let i=0;i<26;i++){const a=(i/25-.5)*1.2,s=add(lid,new THREE.SphereGeometry(.07+Math.random()*.05,8,6),SNOW,a,.455+Math.random()*.02,.475+(Math.random()-.5)*.22);s.scale.y=.5;}
 g.userData.lid=lid;return g;
}
const SNOW=M(0xf6fbff,.95);
function stage(){
 const cv=$('seaCv');if(V||!cv)return;const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});R.setPixelRatio(Math.min(2,devicePixelRatio||1));R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.1;
 const S=new THREE.Scene();{const pm=new THREE.PMREMGenerator(R);S.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();}
 const k=new THREE.DirectionalLight(0xffe8c4,2.4);k.position.set(-2,3,3);const b=new THREE.DirectionalLight(0x8fc4ff,2);b.position.set(2.5,2,-3);S.add(k,b);
 const C=new THREE.PerspectiveCamera(30,1,.05,30),box=giftBox(),glow=new THREE.PointLight(0xffd76a,0,4,1.6);glow.position.set(0,1.05,.35);const it=new THREE.Group();it.position.y=1.15;it.visible=false;S.add(box,glow,it);
 const n=160,p=new Float32Array(n*3),v=[];for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*5;p[i*3+1]=Math.random()*3.4-.4;p[i*3+2]=(Math.random()-.5)*3;v.push(.12+Math.random()*.3);}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(p,3));S.add(new THREE.Points(pg,new THREE.PointsMaterial({color:0xffffff,size:.03,transparent:true,opacity:.8,depthWrite:false})));
 V={R,S,C,box,glow,it,p,v,pg,t:0,open:0,phase:0,last:performance.now(),dead:false};const me=V;const loop=now=>{if(me.dead)return;me.raf=requestAnimationFrame(loop);const dt=Math.min(.05,(now-me.last)/1000);me.last=now;tick(me,dt);};V.raf=requestAnimationFrame(loop);
}
function tick(V,dt){
 V.t+=dt;const cv=V.R.domElement,w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const pr=V.R.getPixelRatio();if(cv.width!==Math.round(w*pr)||cv.height!==Math.round(h*pr))V.R.setSize(w,h,false);
 for(let i=0;i<V.v.length;i++){V.p[i*3+1]-=V.v[i]*dt;V.p[i*3]+=Math.sin(V.t+i)*.05*dt;if(V.p[i*3+1]<-.4)V.p[i*3+1]=3;}V.pg.attributes.position.needsUpdate=true;
 const B=V.box;B.rotation.z=0;B.position.y=0;
 if(V.phase===0){B.rotation.y=Math.sin(V.t*.6)*.32;B.position.y=Math.abs(Math.sin(V.t*1.6))*.02;V.open+=(0-V.open)*Math.min(1,dt*8);V.it.visible=false;V.glow.intensity*=.9;}
 else{V.pt+=dt;const q=V.pt;B.rotation.y+=(0-B.rotation.y)*Math.min(1,dt*8);
  if(q<.95){const a=q/.95;B.rotation.z=Math.sin(q*46)*.05*a;B.position.y=Math.abs(Math.sin(q*23))*.05*a;V.glow.intensity=a*5;}
  else{if(!V.pop){V.pop=true;sfx.ui('up');if(V.it.userData.r>=2)sfx.title(.25);}V.open+=(1.9-V.open)*Math.min(1,dt*9);V.glow.intensity=Math.max(.9,7-(q-.95)*8);const u=Math.min(1,(q-.95)/.6),e=1-Math.pow(1-u,3);V.it.visible=true;V.it.scale.setScalar(.2+.8*e);V.it.position.y=.6+.72*e+Math.sin(V.t*1.7)*.02;V.it.rotation.y+=dt*1.1;}}
 B.userData.lid.rotation.x=-V.open;const as=w/h;V.C.aspect=as;const d=as<1.2?4.4:3.9;V.C.position.set(0,1.55,d);V.C.lookAt(0,.82,0);V.C.updateProjectionMatrix();V.R.render(V.S,V.C);
}
/* what came out, floating over the box */
async function showItem(i){
 const g=V.it;while(g.children.length)g.remove(g.children[0]);g.userData.r=i.r;g.rotation.y=0;let o=null;
 if(i.k==='charm'){o=new THREE.Group();const c=makeCharm(i.id,9.5);c.position.y=.34;o.add(c);}
 else if(i.k==='skin'||i.k==='gun'){const gun=gunOf(i.k==='gun'?i.id:SAVE.eq.gun);try{await loadModel(gun.model);const m=A[gun.model].scene.children[0].clone(true);o=new THREE.Group();const f=new THREE.Group();f.add(m);m.traverse(q=>{if(q.isMesh){const c=q.material.clone();c.userData={};q.material=c;if(i.k==='skin')dressMesh(q,f,skinOf(i.id));}});const b=new THREE.Box3().setFromObject(f),c=b.getCenter(new THREE.Vector3()),k=1.15/b.getSize(new THREE.Vector3()).length();f.position.copy(c).multiplyScalar(-k);f.scale.setScalar(k);o.add(f);o.rotation.y=Math.PI/2;}catch(e){}}
 else{const cv=document.createElement('canvas');cv.width=512;cv.height=128;const x=cv.getContext('2d');x.fillStyle='#ffcf24';x.beginPath();x.roundRect(4,18,504,92,46);x.fill();x.fillStyle='#241700';x.font='900 58px "Noto Sans TC",sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('聖誕老人',256,66);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;o=new THREE.Mesh(new THREE.PlaneGeometry(1.1,.275),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,toneMapped:false}));}
 if(o)g.add(o);
}
async function openBox(){
 const s=season();if(!s||busy||flakes()<s.cost||!V)return;const i=draw(s);if(!i)return;
 busy=true;bag().n=flakes()-s.cost;/* yours from this moment, also if the page is closed halfway */
 if(i.k==='title'){owned().push(i.id);}else{(SAVE.own[i.k]=SAVE.own[i.k]||['none']).push(i.id);}persist();
 $('seaWin').hidden=true;$('seaOpen').disabled=true;V.phase=0;await showItem(i);if(!V)return;V.phase=1;V.pt=0;V.pop=false;V.open=0;sfx.ui('go');
 setTimeout(()=>{busy=false;if($('season').hidden)return;const w=$('seaWin');w.hidden=false;w.style.setProperty('--rc',RAR[i.r].c);w.innerHTML=`<small>${RAR[i.r].n}</small><b>${i.n}</b><button class="big alt" id="seaUse">${i.k==='title'?'配戴':'裝上'}</button>`;
  $('seaUse').onclick=()=>{if(i.k==='title')SAVE.title=i.id;else SAVE.eq[i.k]=i.id;persist();H.equip();$('seaUse').textContent='已裝上';$('seaUse').disabled=true;};paint();},1750);
}
