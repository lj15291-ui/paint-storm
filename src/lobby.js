/* the lobby: a soldier on show at the red end (drag to turn him), the mode card and 開戰; the mode picker, settings, pause and result screens */
import * as THREE from 'three';
import {Body} from './soldier.js';
import {G,MODES,DIFFS} from './game.js';
import {HZ} from './world.js';
import {ARTS} from './arts.js';
import {initStage,stageStep,stageOff} from './lobbybg.js';
import {settingsOpen} from './settings.js';
import {badge as seaBadge} from './season.js';
import {season} from './seasons.js';
import {FEST} from './fest.js';
import {outfitShow} from './outfit.js';
import {MAPS,mapsFor} from './world.js';
/* mode cards: wide scene art behind, gold emblem on the left, name and tag over the dark side */
const MIMG={...Object.fromEntries(Object.keys(FEST).map(k=>[k,k])),dye:'dye',snow:'snow',official:'elim',ctf:'ctf',arcade:'arcade',giant:'giant'};
export const modeEmb=art=>`<img class="emb" src="assets/ui/emb_${art==='official'?'elim':FEST[art]||/^(ctf|arcade|snow|giant|story|train|dye)$/.test(art)?art:'elim'}.webp" alt="">`;
export function modeCard(m){return `<span class="mbg" style="background-image:url(assets/ui/mode_${MIMG[m.art]||'elim'}.webp)"></span>${modeEmb(m.art)}<span class="mt"><b>${m.name}</b><small>${m.tag}</small></span>`;}
import {A} from './assets.js';
import {newBag,emptyBag,forView} from './gfx.js';
import {dressMesh,skinOf,makeCharm,swingCharm} from './cosmetics.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const $=id=>document.getElementById(id);
const store={get(k,d){try{const v=localStorage.getItem(k);return v===null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
let stand=null,standPivot=null,standItem=null,standKey='',shopOn=false,itemSpin=0,itemSpinV=0,standSpot=null;
let show=null,shown={x:-.25,z:HZ-1.7,yaw:0,vx:0,vz:0,cr:0,pitch:0,alive:true,aiming:false,slide:0},spin=0,spinV=0,drag=null,T=0;

let _cam=null;
/* the game's own mode comes first, then the season's */
const top=k=>k==='dye'?2:MODES[k].sea?1:0,shut=k=>!Object.hasOwn(MODES,k)||MODES[k].hidden||MODES[k].sea&&MODES[k].sea!==(season()||{}).id;/* a season's mode is there while the season is */
export function initLobby(scene,{onPlay,onResume,onLobby,onQuality,qname,shadows}){
 G.mode=store.get('ps2_mode','arcade');if(shut(G.mode))G.mode=(season()||{}).mode||'arcade';
 G.diff=+store.get('ps2_diff','1');if(!DIFFS[G.diff])G.diff=1;
 G.side=store.get('ps2_side','team')==='giant'?'giant':'team';
 show=new Body(0,scene);scene.add(show.root);show.setVisible(false);if(season()&&season().hat)show.setHat(true);window.__show=show;
 buildStand(scene);initStage(scene,shown.x,shown.z,shadows);
 /* mode list in the picker */
 $('modes').innerHTML=Object.entries(MODES).filter(([k])=>!shut(k)).sort((a,b)=>top(b[0])-top(a[0])).map(([k,m])=>`<button data-m="${k}" class="mc mc-${m.art}">${modeCard(m)}</button>`).join('');
 $('diff').innerHTML=DIFFS.map((d,i)=>`<button data-d="${i}">${d.name}</button>`).join('');
 for(const b of $('modes').children)b.onclick=()=>{G.mode=b.dataset.m;store.set('ps2_mode',G.mode);paint();};
 /* while a match loads or runs, the lobby's and the picker's buttons do nothing (a late key or click must not change its rules) */
 for(const id of ['pick','lobby'])$(id).addEventListener('click',e=>{if(G.state!=='lobby'){e.stopPropagation();e.preventDefault();}},true);
 for(const b of $('diff').children)b.onclick=()=>{G.diff=+b.dataset.d;store.set('ps2_diff',G.diff);paint();};
 for(const b of $('side').children)b.onclick=()=>{G.side=b.dataset.s;store.set('ps2_side',G.side);paint();};
 G.mapPick=store.get('ps2_map','rnd');
 $('modeCur').onclick=()=>{$('pick').hidden=false;};
 $('pickDone').onclick=()=>{$('pick').hidden=true;};
 $('play').onclick=()=>onPlay();
 /* settings */
 $('lbSet').onclick=()=>{settingsOpen();$('settings').hidden=false;};
 /* from the pause menu: settings over it, back to the pause menu when done */
 $('pauseSet').onclick=()=>{settingsOpen();$('pause').hidden=true;$('settings').hidden=false;};
 $('setDone').onclick=()=>{$('settings').hidden=true;if(G.state==='pause')$('pause').hidden=false;};
 /* not yet moved over from the old version */
 for(const b of document.querySelectorAll('[data-soon]'))b.onclick=()=>toast(b.dataset.soon+'：下一步從舊版搬過來');
 /* pause and result */
 $('resume').onclick=()=>onResume();
 $('pauseLobby').onclick=()=>onLobby();
 $('again').onclick=()=>{$('result').hidden=true;onPlay();};
 $('resLobby').onclick=()=>onLobby();
 /* drag the soldier round */
 const cv=$('c');
 cv.addEventListener('pointerdown',e=>{if(G.state!=='lobby')return;drag={x:e.clientX,t:performance.now()};cv.setPointerCapture&&cv.setPointerCapture(e.pointerId);});
 cv.addEventListener('pointermove',e=>{if(!drag||G.state!=='lobby')return;const dx=e.clientX-drag.x;drag.x=e.clientX;spin+=dx*.012;spinV=dx*.012/Math.max(.008,(performance.now()-drag.t)/1000);drag.t=performance.now();});
 addEventListener('pointerup',()=>{drag=null;});
 paint();
}
/* the fields this mode can be played on, with a random one last; a pick that this mode does not have counts as its usual field */
const mapSel=()=>G.mapPick==='rnd'||mapsFor(G.mode).includes(G.mapPick)?G.mapPick:G.mode==='snow'?'snow':'arena';
export const mapName=()=>{const s=mapSel();return s==='rnd'?'隨機地圖':MAPS[s].name;};
function paintMaps(){
 const L=[...mapsFor(G.mode),'rnd'],sel=mapSel();
 $('maps').innerHTML=L.map(k=>k==='rnd'?`<button data-k="rnd" class="mp rnd${sel===k?' on':''}"><span class="mq">?</span><b>隨機</b><small>每場換一張</small></button>`:`<button data-k="${k}" class="mp${sel===k?' on':''}" style="background-image:url(assets/ui/map_${k}.webp)"><b>${MAPS[k].name}</b><small>${MAPS[k].tag}</small></button>`).join('');
 for(const b of $('maps').children)b.onclick=()=>{G.mapPick=b.dataset.k;store.set('ps2_map',G.mapPick);paint();};
}
function paint(){
 const m=MODES[G.mode]||MODES.arcade;paintMaps();
 for(const b of $('modes').children)b.classList.toggle('on',b.dataset.m===G.mode);
 for(const b of $('diff').children)b.classList.toggle('on',+b.dataset.d===G.diff);
 $('side').hidden=G.mode!=='giant';
 for(const b of $('side').children)b.classList.toggle('on',b.dataset.s===G.side);
 $('pinfo').textContent=m.info+(G.mode==='giant'?(G.side==='giant'?' 你當巨人。':' 你是 10 人隊的一員。'):'');
 const c=$('modeCur');c.className='mcur mc-'+m.art;c.innerHTML=modeCard({...m,tag:mapName()+' · '+DIFFS[G.diff].name})+'<i class="chev">⌄</i>';
}
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let toastT=0;
export function toast(t,ms=2200){const e=$('toast');e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,ms);}

export function showLobby(){
 G.state='lobby';
 /* a story chapter or the training range may have changed the rules: back to the player's own choice */
 G.story=null;G.winAt=null;
 G.mode=store.get('ps2_mode','arcade');if(shut(G.mode))G.mode=(season()||{}).mode||'arcade';
 G.diff=+store.get('ps2_diff','1');if(!DIFFS[G.diff])G.diff=1;
 for(const id of ['hud','pause','result','pick','settings','story','tend'])$(id).hidden=true;
 $('lobby').hidden=false;show.setVisible(true);spin=0;spinV=0;paint();seaBadge();
}
/* the lobby soldier's marker: the one being looked at in the shop, else the one equipped */
export function setShowGun(g){if(g&&A[g.model])show.setGun(g.model,g.gripL);}
export function setShowLook(skin,charm){show.setLook(skin,charm);}
export function setShowFit(id){show.setOutfit(id||'none',0,'hi').then(()=>{if(season()&&season().hat)show.setHat(!show.fit);});}
export function setShowArmor(model){show.setArmor(model,'hi');}/* the one soldier you look at closely: always the finest armour mesh */
/* ---------- the shop: the item looked at turns big in the panel's own view (a small second renderer), and the soldier
   stands on the right under a ring light, holding that marker / wearing that armour ---------- */

function buildStand(scene){
 const g=new THREE.Group();g.position.set(shown.x,0,shown.z);g.userData.lobby=1;
 /* a soft pool of light on the floor */
 const cv=document.createElement('canvas');cv.width=cv.height=128;const cx=cv.getContext('2d'),gr=cx.createRadialGradient(64,64,0,64,64,64);
 gr.addColorStop(0,'rgba(255,240,205,.55)');gr.addColorStop(.6,'rgba(255,230,180,.18)');gr.addColorStop(1,'rgba(255,230,180,0)');cx.fillStyle=gr;cx.fillRect(0,0,128,128);
 const pool=new THREE.Mesh(new THREE.CircleGeometry(.9,48),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false,toneMapped:false}));pool.rotation.x=-Math.PI/2;pool.position.y=.012;
 standSpot=new THREE.SpotLight(0xfff1d6,0,6,.42,.65,1.3);standSpot.position.set(0,2.22,-.15);standSpot.target.position.set(0,.9,0);
 g.add(pool,standSpot,standSpot.target);g.visible=false;scene.add(g);stand=g;
}
/* the panel's view */
let VR=null,VS=null,VC=null,VP=null,viewDrag=null;const BAG=newBag();
function initView(){
 const cv=document.getElementById('shCv');if(!cv||VR)return;
 VR=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});VR.setPixelRatio(Math.min(2,devicePixelRatio||1));
 VR.outputColorSpace=THREE.SRGBColorSpace;VR.toneMapping=THREE.ACESFilmicToneMapping;VR.toneMappingExposure=1.05;
 VS=new THREE.Scene();{const pm=new THREE.PMREMGenerator(VR);VS.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();}
 const key=new THREE.DirectionalLight(0xfff1dc,2.2);key.position.set(-2,3,2.5);const rimL=new THREE.DirectionalLight(0x9fc4ff,1.6);rimL.position.set(2.5,1.5,-2.5);
 VS.add(key,rimL,new THREE.AmbientLight(0xffffff,.25));
 VC=new THREE.PerspectiveCamera(28,1,.05,30);VP=new THREE.Group();VS.add(VP);
 cv.addEventListener('pointerdown',e=>{viewDrag={x:e.clientX,t:performance.now()};cv.setPointerCapture(e.pointerId);});
 cv.addEventListener('pointermove',e=>{if(!viewDrag)return;const dx=e.clientX-viewDrag.x;viewDrag.x=e.clientX;itemSpin+=dx*.012;itemSpinV=dx*.012/Math.max(.008,(performance.now()-viewDrag.t)/1000);viewDrag.t=performance.now();});
 const up=()=>{viewDrag=null;};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
}
/* the item in the view: kind 'gun' or 'arm', the model's name; its own copy, centred, the camera backed off to fit it */
export function setStandItem(kind,model,look){
 initView();if(!VS)return;
 const key=kind+':'+model+':'+(look||'');if(key===standKey)return;standKey=key;emptyBag(BAG);
 if(standItem){VP.remove(standItem);standItem=null;}
 if(kind==='charm'){if(!look||look==='none')return;const c=makeCharm(look,1,q=>forView(q,BAG)),t=new THREE.Group();c.rotation.y=Math.PI;t.add(c);itemSpin=.4;itemSpinV=0;(c.userData.ready||Promise.resolve()).then(()=>{if(standKey!==key)return;const b=new THREE.Box3();c.updateMatrixWorld(true);c.traverse(o=>{if(o.isMesh){o.geometry.boundingBox||o.geometry.computeBoundingBox();b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}});/* hung in the middle, whatever its height */c.position.y-=(b.min.y+b.max.y)/2;standItem=t;VP.add(t);VC.userData.r=Math.hypot(b.max.y-b.min.y,(b.max.x-b.min.x)*.7)/2*1.04;VC.userData.kind='charm';});return;}
 if(kind==='outfit'){outfitShow(look).then(o=>{if(standKey!==key)return;const t=new THREE.Group();t.add(o);t.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(o);o.position.sub(b.getCenter(new THREE.Vector3()));standItem=forView(t,BAG);VP.add(t);itemSpin=.35;itemSpinV=0;VC.userData.r=b.getSize(new THREE.Vector3()).length()/2;VC.userData.kind='arm';});return;}
 if(!model||!A[model])return;
 const src=A[model].scene.children[0],m=src.clone(true);
 const holder=new THREE.Group();holder.add(m);if(look&&look!=='none')m.traverse(o=>{if(o.isMesh){const c=o.material.clone();c.userData={};o.material=c;dressMesh(o,holder,skinOf(look));}});holder.updateMatrixWorld(true);
 const bb=new THREE.Box3().setFromObject(m),c=bb.getCenter(new THREE.Vector3()),r=bb.getSize(new THREE.Vector3()).length()/2;
 m.position.sub(c);
 const tilt=new THREE.Group();tilt.add(holder);if(kind==='gun')tilt.rotation.z=-.1;
 standItem=forView(tilt,BAG);VP.add(tilt);itemSpin=kind==='gun'?.9:.5;itemSpinV=0;
 VC.userData.r=r;VC.userData.kind=kind;
}
function renderView(dt){
 if(!VR||!standItem)return;
 const cv=VR.domElement,w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
 if(cv.width!==Math.round(w*VR.getPixelRatio())||cv.height!==Math.round(h*VR.getPixelRatio()))VR.setSize(w,h,false);
 if(!viewDrag){itemSpin+=(.45+itemSpinV)*dt;itemSpinV*=Math.exp(-dt*3);}
 const r=VC.userData.r||.5;VP.rotation.y=itemSpin;VP.position.y=Math.sin(performance.now()/1000*1.6)*Math.min(.01,r*.03);
 VC.aspect=w/h;const fv=VC.fov*Math.PI/360,fit=Math.min(1,VC.aspect);
 const d=r/Math.sin(Math.atan(Math.tan(fv)*fit))*(VC.userData.kind==='gun'?.78:VC.userData.kind==='charm'?1:.86);
 VC.position.set(0,d*.22,d);VC.lookAt(0,0,0);VC.updateProjectionMatrix();
 VR.render(VS,VC);
}
export function setShopping(on){shopOn=on;if(stand){stand.visible=on;standSpot.intensity=on?15:0;}if(on)initView();if(!on){standKey='';if(standItem&&VP)VP.remove(standItem);standItem=null;emptyBag(BAG);}}
export function hideLobby(){stageOff(_cam);$('lobby').hidden=true;$('pick').hidden=true;$('settings').hidden=true;show.setVisible(false);}

/* every frame in the lobby: the soldier idles, turned by the drag (it coasts a little after a flick); the camera sways */
export function lobbyStep(dt,cam){
 T+=dt;
 if(!drag){spin+=spinV*dt;spinV*=Math.exp(-dt*3);}
 shown.yaw=spin;
 show.update(dt,shown,cam);
 const s=Math.sin(T*.25)*.12;
 cam.fov=48;
 if(shopOn&&stand){
  renderView(dt);
  cam.position.set(shown.x+.15+s*.3,1.38,shown.z-3.2);cam.lookAt(shown.x+.05,1.05,shown.z);
  /* centre the view on the free part of the screen: right of the shop panel (wide screens) or above it (tall ones) */
  const cv=document.getElementById('c').getBoundingClientRect(),pr=document.querySelector('#shop .sh-p').getBoundingClientRect();
  const W=cv.width,H=cv.height;let cx=W/2,cy=H/2;
  if(pr.width<W*.75){cx=(Math.max(pr.right-cv.left,0)+W)/2;}else if(pr.top-cv.top>H*.25){cy=(pr.top-cv.top)/2;}
  cam.setViewOffset(W,H,W/2-cx,H/2-cy,W,H);
 }else if(cam.view&&cam.view.enabled)cam.clearViewOffset();
 if(!shopOn){const ox=cam.aspect<1?.16:.55;/* he stands right of the middle; on an upright phone nearly in it */cam.position.set(shown.x+ox+s*(cam.aspect<1?.4:1),1.32,shown.z-3.25);cam.lookAt(shown.x+ox-.05+s*.5*(cam.aspect<1?.4:1),1.0,shown.z);}
 cam.updateProjectionMatrix();_cam=cam;
 stageStep(dt,cam,[show.root,show.gun,stand]);
}

export function showPause(){$('pause').hidden=false;}
export function hidePause(){$('pause').hidden=true;}

export function showResult(r,ex={}){
 const m=MODES[r.mode];
 $('resK').textContent=(ex.story?ex.story.title+' · ':'')+(ex.story?'':m.name+' · ')+DIFFS[G.diff].name;
 const t=$('resT');t.textContent=r.win>0?'勝利':r.win<0?'落敗':'平手';t.className=r.win>0?'win':r.win<0?'lose':'';if(r.rank){t.textContent=r.rank===1?'冠軍！':`第 ${r.rank} 名`;t.className=r.rank===1?'win':'';}
 $('resWhy').textContent=r.why;
 const sc=r.mode==='elim'||r.mode==='ctf'||r.mode==='snow'?`回合 ${r.score[0]} : ${r.score[1]}`:r.mode==='arcade'?`淘汰 ${r.score[0]} : ${r.score[1]}`:FEST[r.mode]?`${FEST[r.mode].unit} ${r.score[0]} : ${r.score[1]}`:'';
 $('resS').innerHTML=(sc?`<div class="res-sc"><b class="r">紅隊</b> ${sc} <b class="b">藍隊</b></div>`:'')+
  (r.mode==='dye'?`<div class="res-st"><span><b>${r.stats.elims}</b>染到</span><span><b>${r.stats.saves|0}</b>洗回</span><span><b>${r.stats.deaths|0}</b>被染</span><span><b>${r.pts}</b>分數</span></div>`+`<div class="res-top">${r.top.map((q,i)=>`<div class="${q.team?'b':'r'}${q.me?' me':''}"><em>${i+1}</em><b>${esc(q.name)}</b><span>${q.p} 分</span></div>`).join('')}</div>`:`<div class="res-st"><span><b>${r.stats.elims}</b>淘汰</span><span><b>${r.stats.heads|0}</b>爆頭</span><span><b>${r.stats.shots?Math.min(100,Math.round(100*r.stats.hits/r.stats.shots)):0}%</b>命中率</span>${r.mode==='ctf'?`<span><b>${r.stats.caps}</b>奪旗</span>`:r.fest?`<span><b>${r.fest.n}</b>${r.fest.t}</span>`:r.mode==='snow'?`<span><b>${r.stats.saves|0}</b>救隊友</span>`:`<span><b>${r.stats.far?Math.round(r.stats.far)+'m':'–'}</b>最遠淘汰</span>`}</div>`)+
  (r.mvp?`<div class="res-mvp ${r.mvp.team?'b':'r'}"><em>MVP</em><b>${esc(r.mvp.name)}</b><span>${r.mvp.k+' 淘汰'+(r.mvp.c?' · '+r.mvp.c+' '+(FEST[r.mode]?FEST[r.mode].unit:'奪旗'):'')}</span></div>`:'');
 /* coins: the match, plus a story chapter's stars */
 const rows=(ex.coins?ex.coins.rows:[]).slice();if(ex.story&&ex.story.gain)rows.push([`故事獎勵 ${'★'.repeat(ex.story.stars)}`,ex.story.gain]);
 const tot=rows.reduce((a,b)=>a+b[1],0);
 $('resC').innerHTML=ex.friendly?`<div class="row2"><span>友誼賽：雙方都有真人，不計金幣、稱號和排行榜</span></div>`:rows.length?rows.map(([k,v])=>`<div class="row2"><span>${k}</span><span class="c">+${v}</span></div>`).join('')+`<div class="row2 tot"><span>這場獲得</span><span class="c">+${tot}</span></div>`:'';
 if(ex.titles&&ex.titles.length)$('resC').innerHTML+=ex.titles.map(t=>`<div class="row2 ttl"><span>獲得永久稱號 <b>${t.n}</b></span><span>${t.d}</span></div>`).join('');
 if(r.stats.mt)$('resS').innerHTML+=`<div class="res-mt">本場稱號 <b>${r.stats.mt}</b></div>`;
 if(r.learnN)$('resS').innerHTML+=`<div class="res-ai">電腦從這場學到了一些大家的打法（已經看過 ${r.learnN} 場）</div>`;
 if(r.flakes)$('resC').innerHTML+=`<div class="row2 flk"><span>${(season()||{}).n||''} · ${(season()||{}).unit||''}</span><span><i class="fl"></i>+${r.flakes}</span></div>`;
 const st=ex.story;$('resStory').hidden=!st;
 if(st)$('resStory').innerHTML=(r.win>0?`<div class="st">${'★'.repeat(st.stars)}${'☆'.repeat(3-st.stars)}</div>`:'')+`<ul class="goals">${(r.mis||[]).map(([t,ok])=>`<li class="${ok?'ok':''}">${ok?'✓':'○'} ${t}</li>`).join('')}</ul>`;
 $('resNext').hidden=!(st&&st.next!=null);$('again').textContent=st?(r.win>0?'再挑戰':'再試一次'):'再來一局';
 $('hud').hidden=true;$('result').hidden=false;
}
