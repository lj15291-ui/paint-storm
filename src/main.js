/* Paint Storm, new engine: start-up, quality settings, render loop */
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {checkPerm} from './titles.js';
import {learn,sendShared,loadShared,brainN,brainMap,watchStop} from './brain.js';
import {lbSubmit,initBoards,lobbyTitle} from './boards.js';
import {loadAll,streamDetail,streamGate,loadModel} from './assets.js';
import {buildWorld,setMap,hasMap,loadMap,mapsFor,MAPS,W as __W} from './world.js';
import {navReset} from './nav.js';
import {dressXmas,loadXmas,XM,xmasFor} from './xmas.js';
import {snowTick} from './snowground.js';
import {SN} from './snowfeet.js';
import {initPaint} from './paint.js';
import {initGame,step,G,startMatch,clearField,mapChanged} from './game.js';
import {initLobby,showLobby,hideLobby,lobbyStep,showPause,hidePause,showResult,setShowGun,setShowLook,setShowFit,setShowArmor,setStandItem,setShopping,toast} from './lobby.js';
import {SAVE,persist,addCoins,gear,matchReward,MIGRATED,GUNS} from './meta.js';
import {initShop,openShop,offerDaily} from './shop.js';
import {initSeason,seasonReward,season} from './season.js';
import {initStory,openStory,startChapter,storyOver} from './story.js';
import {cineStep,cineOff} from './cine.js';
import {missionOff} from './mission.js';
import {initTutorial,leaveTutorial} from './tutorial.js';
import {initSettings} from './settings.js';
import {initTouch} from './touch.js';
import {initNet,hostPrepare,hostStarted,matchDone,netGuestWaiting,netHosting,sendLoad} from './net.js';
import {initInput,lock,mouse} from './input.js';
import {audioOn,sfx,ambience,surface} from './sound.js';
import {initSoldierTex,setFpTilt} from './soldier.js';
import * as PAINT from './paint.js';
import * as INPUT from './input.js';
import * as WORLD from './world.js';

const $=id=>document.getElementById(id);
/* a dropped connection gets a plain message and a reload button; after the game has started, a failed download of extra
   detail (sharper textures, finer meshes) is only noted in the console: the game plays on without it */
let started=false;
const netErr=e=>/Failed to fetch|NetworkError|Load failed|network connection/i.test(String(e&&e.message||e));
const showErr=e=>{const b=$('err');b.hidden=false;
 if(netErr(e)){b.textContent='網路連線中斷，遊戲檔案沒有載完（已自動重試幾次）。';const k=document.createElement('button');k.textContent='重新載入';k.style.cssText='margin-left:12px;padding:6px 14px;font:inherit;font-weight:800;border:0;border-radius:6px;background:#f2b705;color:#111;cursor:pointer';k.onclick=()=>location.reload();b.appendChild(k);return;}
 b.textContent='出錯了：'+(e&&e.stack||e);};
addEventListener('error',e=>showErr(e.error||e.message));
addEventListener('unhandledrejection',e=>{if(started&&netErr(e.reason)){console.warn('detail download failed',e.reason);return;}showErr(e.reason);});

/* quality: low for phones / weak machines, remembered per browser */
/* pr = the sharpest pixel ratio allowed; the game lowers it by itself while the frame rate is too low (dynamic resolution) */
const QUAL={low:{pr:1,shadows:false,shadowSize:1024,aa:false,grass:0,bloom:false},mid:{pr:1.5,shadows:true,shadowSize:2048,aa:true,grass:120000,bloom:true},high:{pr:2,shadows:true,shadowSize:4096,aa:true,grass:220000,bloom:true}};
const mobile=matchMedia('(pointer:coarse)').matches;
let qname=mobile?'low':'high';try{qname=localStorage.getItem('ps2_q2')||qname;}catch(e){}
const Q=Object.assign({},QUAL[qname]||QUAL.mid,window.__Qx);

const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:Q.aa,powerPreference:'high-performance'});
const PRMAX=Math.min(devicePixelRatio||1,Q.pr);let PR=PRMAX;renderer.setPixelRatio(PR);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=Q.shadows;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(75,1,.03,200);cam.rotation.order='YXZ';scene.add(cam);
{const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();}
/* post: render with MSAA into a target, bloom on the bright parts (light panels, neon strips, LED boards), then tone map */
let composer=null,bloom=null;
if(Q.bloom){const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:Q.aa?4:0});composer=new EffectComposer(renderer,rt);composer.addPass(new RenderPass(scene,cam));
 bloom=new UnrealBloomPass(new THREE.Vector2(1,1),.28,.22,1.0);composer.addPass(bloom);composer.addPass(new OutputPass());}
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(PR);renderer.setSize(w,h,false);if(composer){composer.setPixelRatio(PR);composer.setSize(w,h);}cam.aspect=w/h;cam.updateProjectionMatrix();}
addEventListener('resize',resize);resize();


const t0=performance.now();
const ANISO=Math.min(16,renderer.capabilities.getMaxAnisotropy());
loadAll((g,t)=>{$('lbar').style.width=(100*g/t).toFixed(1)+'%';$('ltxt').textContent=`載入中… ${(g/1e6).toFixed(1)} / ${(t/1e6).toFixed(1)} MB`;},{low:qname==='low',aniso:ANISO})
.then(()=>initSoldierTex(ANISO)).then(()=>{
 started=true;Q.renderer=renderer;xmasFor(Q);buildWorld(scene,Q);initPaint(scene);initGame(scene,cam);
 initInput(canvas,pause);
 /* compile shaders before the first frame of play */
 renderer.compile(scene,cam);
 initSettings({renderer,qname,onQuality:q=>{try{localStorage.setItem('ps2_q2',q);}catch(e){}location.reload();}});
 initTouch(()=>pause());
 /* the old version's progress came across: say so once */
 if(MIGRATED)setTimeout(()=>toast(`已從舊版搬來你的進度：金幣 ${MIGRATED.coins}${MIGRATED.refund?`（含舊配件退款 ${MIGRATED.refund}）`:''}、${MIGRATED.guns} 把槍、${MIGRATED.arms} 件護甲`,7000),1200);
 initLobby(scene,{onPlay:()=>netHosting()?startNet():netGuestWaiting()?toast('等房主按開戰'):start(),onResume:resume,onLobby:toLobby,qname,shadows:Q.shadows,onQuality:q=>{try{localStorage.setItem('ps2_q2',q);}catch(e){}location.reload();}});
 /* after a match: coins, and for a story chapter its stars and the closing talk */
 G.onOver=r=>{try{document.exitPointerLock();}catch(e){}
  /* the bots fold in what they saw people do this match (and the shared brain on the game site learns it too) */
  {const one=learn();if(one)sendShared(one);r.learnN=one?brainN():0;}
  /* a friendly match in an online room (friends on both sides) gives no coins, titles or leaderboard points:
     only rooms where every player is on the same team (together against the computer) count */
  if(G.friendly){showResult(r,{coins:{rows:[['友誼賽：不計金幣、稱號和排行榜',0]],total:0},friendly:1});return;}
  const coins=matchReward(r),titles=checkPerm(r,{diff:G.diff,gun:gear().gun.id,side:G.side,team:G.player.team});lbSubmit(r);lobbyTitle();r.flakes=seasonReward(r);if(titles.length)sfx.title&&sfx.title();
  if(G.story)storyOver(r,info=>showResult(r,{coins,story:info,titles}));else showResult(r,{coins,titles});};
 initShop({toast,show:g=>setShowGun(g||gear().gun),look:(s,c)=>{const g=gear();setShowLook(s||g.skin,c||g.charm);},showArm:a=>setShowArmor((a||gear().arm).model),fit:id=>setShowFit(id||gear().fit),stand:setStandItem,shopping:setShopping,equip:applyGear});
 initStory({play:start,useMap,hide:()=>{audioOn();surface(G.map==='arena'?'arena':G.map==='snow'?'snow':'forest');ambience(G.map);hideLobby();for(const id of ['result','daily','net','shop','story','pick','settings','hud','pause'])if($(id))$(id).hidden=true;if(cam.view&&cam.view.enabled){cam.clearViewOffset();cam.updateProjectionMatrix();}},lobby:toLobby,renderer,scene,cam});
 initBoards({toast});loadShared();
 initSeason({equip:()=>{applyGear();lobbyTitle();},play:m=>{G.mode=m;try{localStorage.setItem('ps2_mode',m);}catch(e){}start();}});
 initTutorial(scene,{onMode:m=>{G.mode=m;try{localStorage.setItem('ps2_mode',m);}catch(e){}start();},onAgain:()=>{G.mode='tut';start();},onLobby:toLobby,
  onDone:()=>{if(SAVE.tut)return 0;SAVE.tut=1;persist();addCoins(100);return 100;}});
 $('navShop').onclick=openShop;$('coinBtn').onclick=openShop;$('navStory').onclick=openStory;
 $('navTut').onclick=()=>{G.mode='tut';start();};
 $('resNext').onclick=()=>{const i=G.story?G.story.i+1:0;$('result').hidden=true;startChapter(i);};
 initNet({toast,toLobby,useMap,startUI:()=>{dressXmas(G.mode==='snow'&&G.map==='arena');uiPlay();toast('點一下畫面開始');}});
 applyGear();
 /* the lobby no longer draws the arena, so draw it once from both ends now, behind the loading screen: its textures are then
    already on the graphics card when the first match starts */
 for(const z of [27,-27]){cam.position.set(0,1.6,z);cam.rotation.set(0,z>0?0:Math.PI,0);cam.updateMatrixWorld(true);draw();}
 $('load').hidden=true;toLobby();setTimeout(()=>{if(G.state==='lobby')offerDaily();},700);
 /* the LED boards behind the lobby soldier: muted video may start without a click */
 try{const v=__W.video;if(v){v.autoplay=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});}}catch(e){}
 window.__ready=true;
 /* sharper normal maps and the near meshes download in the background; play does not wait for them */
 streamGate(()=>G.state==='play',renderer);setTimeout(()=>streamDetail(qname,[gear().gun.model]).then(()=>{window.__detail=true;if(season())loadXmas();}),400);
}).catch(showErr);

/* the field for this match: built on first use (behind a loading note), then switched to */
export async function useMap(id){
 if(!MAPS[id])id='arena';
 if(!hasMap(id)){const b=$('mload');b.hidden=false;try{await loadMap(id,(g,t)=>{$('mlbar').style.width=(100*g/t).toFixed(0)+'%';});}catch(e){console.warn('map',e);toast('地圖載入失敗，先用室內漆彈館');id='arena';}b.hidden=true;if(!hasMap(id))id='arena';}
 if(G.map!==id||__W.map!==id){setMap(id);G.map=id;navReset();mapChanged();brainMap(id);renderer.shadowMap.needsUpdate=true;}
 return id;
}
/* which field a mode is played on: the tutorial and the training range stay indoors, a story mission brings its own */
const mapFor=()=>{if(G.mode==='tut')return 'arena';if(G.story)return MAPS[G.story.map]?G.story.map:'arena';const L=mapsFor(G.mode);return L.includes(G.mapPick)?G.mapPick:G.mapPick==='rnd'?L[Math.floor(Math.random()*L.length)]:G.mode==='snow'?'snow':'arena';};
function start(){audioOn();const id=mapFor(),x=G.mode==='snow'&&!XM.ready;if(hasMap(id)&&!x){useMap(id);startNow();}else (x?xmasWait():Promise.resolve()).then(()=>useMap(id)).then(startNow);}
/* the season's trees, presents and snowman, at most a few seconds (what is missing then is made in code) */
const xmasWait=()=>{const b=$('mload');if(!XM.ready)b.hidden=false;return Promise.race([loadXmas(),new Promise(r=>setTimeout(r,8000))]).then(()=>{b.hidden=true;});};
function startNow(){dressXmas(G.mode==='snow'&&G.map==='arena');G.friendly=false;G.lineup=null;try{const v=__W.video;if(v){const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});}}catch(e){}
 G.gear=gear();if(G.story&&G.story.gun){const q=GUNS.find(x=>x.id===G.story.gun);G.gear={...G.gear,gun:q};G.story.lent=1;loadModel(q.model).then(()=>{if(G.story&&G.gear.gun===q){G.player.arms.setGun(q.model,q.gripL);G.player.arms.setLook('none','none');}});}
 startMatch();uiPlay();}
/* into the match: lobby and menus away, HUD on */
/* every button in the menus clicks */
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b||b.disabled||G.state==='play')return;audioOn();sfx.ui(b.id==='play'||b.id==='again'?'go':b.id==='dlyGo'?'coin':'tap');});
function uiPlay(){audioOn();surface(G.mode==='snow'||G.map==='snow'?'snow':G.map==='arena'?'arena':'forest');ambience(G.map);for(const id of ['result','daily','net','shop','story','pick','settings'])if($(id))$(id).hidden=true;hideLobby();hidePause();if(cam.view&&cam.view.enabled){cam.clearViewOffset();cam.updateProjectionMatrix();}$('hud').hidden=false;G.state='play';lock();}
/* hosting a room: everyone's gear loaded, the match built, friends put in bots' places, then they get the roster */
async function startNet(){if(!(await hostPrepare()))return;G.story=null;if(G.mode==='snow')await xmasWait();await useMap(mapFor());G.winAt=null;G.gear=gear();dressXmas(G.mode==='snow'&&G.map==='arena');startMatch();hostStarted();uiPlay();}
function pause(){if(G.state!=='play')return;G.state='pause';showPause();}
function resume(){hidePause();G.state='play';lock();}
function toLobby(){try{document.exitPointerLock();}catch(e){}cineOff();missionOff();if(G.story&&G.story.lent)setTimeout(applyGear,0);watchStop();ambience(null);if(G.net)matchDone();leaveTutorial();clearField();showLobby();$('tutNew').hidden=!!SAVE.tut;}
/* the shop's choices: stats into the game; the marker model into your hands and the lobby soldier's (loaded on first use) */
function applyGear(){const g=gear();G.gear=g;sendLoad();setShowArmor(g.arm.model);
 loadModel(g.gun.model).then(()=>{if(gear().gun.id!==g.gun.id)return;if(G.player&&G.player.arms){G.player.arms.setGun(g.gun.model,g.gun.gripL);G.player.arms.setLook(g.skin,g.charm);}setShowGun(g.gun);setShowLook(g.skin,g.charm);}).catch(e=>console.warn('gun',e));
 setShowFit(g.fit);if(G.player&&G.player.arms)G.player.arms.setOutfit(g.fit,G.player.team||0);}
canvas.addEventListener('mousedown',()=>{if(G.state==='play'&&!mouse.locked&&!mouse.noLock)lock();});

/* dynamic resolution: keep ~55+ fps by trading sharpness, never above the quality's limit */
let fAcc=0,fN=0,fBad=0;
/* computers never go below 75% of the screen's own sharpness (1.5x on a Retina Mac); only a few phones may go lower.
   Lower it only when the frame rate stays under 42 for two 3-second windows in a row; raise it again above 56 */
const PRMIN=mobile?.75:Math.min(PRMAX,Math.max(1,(devicePixelRatio||1)*.75));
function adapt(dt){if(G.state!=='play'||dt<=0)return;if(dt>.2){fAcc=0;fN=0;return;}fAcc+=dt;fN++;if(fAcc<3)return;const fps=fN/fAcc;fAcc=0;fN=0;
 let np=PR;if(fps<42){fBad++;if(fBad>=2){np=Math.max(PRMIN,PR-.25);fBad=0;}}else{fBad=0;if(fps>56&&PR<PRMAX)np=Math.min(PRMAX,PR+.25);}
 if(np!==PR){PR=np;resize();}}
/* snow thrown up by running feet and by a slide, near you only */
{const p=new THREE.Vector3(),u=new THREE.Vector3(0,1,0);SN.kick=(x,z,k)=>{p.set(x,SN.deep,z);if(p.distanceTo(cam.position)<15)PAINT.burst(p,u,0xf3f8ff,k===2?4:5,k===2?2.3:1.35);};}
let last=performance.now();
function frame(now){
 const raw=(now-last)/1000,dt=Math.max(0,Math.min(.05,raw));last=now;
 try{if(G.state==='lobby')lobbyStep(dt,cam);else if(G.state==='cine')cineStep(dt,cam);else step(dt);if(SN.on&&G.state!=='lobby'){cam.updateMatrixWorld();snowTick(dt,cam,G.fighters||[]);}}catch(e){showErr(e);G.state='error';}
 draw();
 adapt(raw);
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function draw(){if(composer)composer.render();else renderer.render(scene,cam);}
window.__mods={PAINT,INPUT,WORLD,THREE,setFpTilt,ASSETS:{loadModel},META:{SAVE,GUNS}};window.__render=draw;window.__G=G;window.__scene=scene;window.__cam=cam;window.__renderer=renderer;
