/* Paint Storm, new engine: start-up, quality settings, render loop */
import './lang.js';
import {keepFiles} from './keep.js';
import {initSorry,offerLetter} from './sorry.js';
import {initMove,offerMove} from './move.js';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {checkPerm} from './titles.js';
import {learn,sendShared,loadShared,brainN,brainMap,watchStop} from './brain.js';
import {lbSubmit,initBoards,lobbyTitle} from './boards.js';
import {initAdmin,openAll} from './admin.js';
import {loadAll,streamDetail,streamGate,loadModel,quiet} from './assets.js';
import {buildWorld,setMap,hasMap,loadMap,mapsFor,MAPS,otherMaps,placeOf,W as __W} from './world.js';
import {navReset} from './nav.js';
import {dressXmas,loadXmas,XM,xmasFor} from './xmas.js';
import {snowTick} from './snowground.js';
import {SN} from './snowfeet.js';
import {initPaint} from './paint.js';
import {initFx} from './gunfx.js';
import {initGame,step,G,startMatch,clearField,mapChanged,trialPaint} from './game.js';
import {initLobby,showLobby,hideLobby,lobbyStep,showPause,hidePause,showResult,setShowGun,setShowLook,setShowFit,setShowArmor,setStandItem,setShopping,toast} from './lobby.js';
import {SAVE,ADM,persist,addCoins,gear,matchReward,MIGRATED,GUNS} from './meta.js';
import {initShop,openShop,offerDaily} from './shop.js';
import {initSeason,seasonReward,season,leftOver,offerEvent} from './season.js';
import {FEST,festLoad} from './fest.js';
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
import {fastShadowShader,roomLight,eachView,hookShadows,stillChanged,park,unpark,Picture} from './gfx.js';
import * as PAINT from './paint.js';
import * as INPUT from './input.js';
import * as WORLD from './world.js';

const $=id=>document.getElementById(id);
/* a dropped connection gets a plain message and a reload button; after the game has started, a failed download of extra
   detail (sharper textures, finer meshes) is only noted in the console: the game plays on without it */
let started=false;
if(ADM)openAll();
const netErr=e=>/Failed to fetch|NetworkError|Load failed|network connection/i.test(String(e&&e.message||e));
const showErr=e=>{const b=$('err');b.hidden=false;
 if(netErr(e)){b.textContent='網路連線中斷，遊戲檔案沒有載完（已自動重試幾次）。';const k=document.createElement('button');k.textContent='重新載入';k.style.cssText='margin-left:12px;padding:6px 14px;font:inherit;font-weight:800;border:0;border-radius:6px;background:#f2b705;color:#111;cursor:pointer';k.onclick=()=>location.reload();b.appendChild(k);return;}
 b.textContent='出錯了：'+(e&&e.stack||e);};
addEventListener('error',e=>showErr(e.error||e.message));
addEventListener('unhandledrejection',e=>{if(started&&netErr(e.reason)){console.warn('detail download failed',e.reason);return;}showErr(e.reason);});

/* quality: low for phones / weak machines, remembered per browser */
/* pr = the sharpest pixel ratio allowed; the game lowers it by itself while the frame rate is too low (dynamic resolution) */
/* grass = blades per square metre round you; bloom = the glow of lamps and neon */
const mobile=matchMedia('(pointer:coarse)').matches;
const QUAL={low:{pr:mobile?1.5:1,shadows:false,shadowSize:1024,aa:mobile,grass:0,bloom:false},mid:{pr:1.5,shadows:true,shadowSize:2048,aa:true,grass:60,bloom:true},high:{pr:2,shadows:true,shadowSize:4096,aa:true,grass:95,bloom:true}};
let qname=mobile?'low':'high';try{qname=localStorage.getItem('ps2_q2')||qname;}catch(e){}
const Q=Object.assign({},QUAL[qname]||QUAL.mid,window.__Qx);

const canvas=$('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:Q.aa&&!Q.bloom,powerPreference:'high-performance'});/* with bloom the smooth edges are made in Picture */
if(Q.shadows)fastShadowShader(renderer);
/* the sharpness the field is drawn with (points per screen point): what ran smoothly here last time on this map, else a guess from the
   graphics chip. See govern() below */
const PRMAX=Math.min(devicePixelRatio||1,Q.pr);let PR=PRMAX,PR0=PRMAX,prKey='';
{let g='';try{const gl=renderer.getContext(),x=gl.getExtension('WEBGL_debug_renderer_info');g=String(x?gl.getParameter(x.UNMASKED_RENDERER_WEBGL):'');}catch(e){}
 const weak=/Apple A\d|Intel|UHD|Iris|Mali|Adreno|PowerVR|SwiftShader|llvmpipe|Radeon\(TM\) Graphics|Vega \d/i.test(g)&&!/Arc/i.test(g);PR=PR0=Math.min(PRMAX,weak?1.4:PRMAX);}
renderer.setPixelRatio(PR);
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1;
renderer.shadowMap.enabled=Q.shadows;renderer.shadowMap.type=THREE.PCFShadowMap;hookShadows(renderer);
const scene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(75,1,.03,200);cam.rotation.order='YXZ';scene.add(cam);
{const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;pm.dispose();if(!window.__noEnv)roomLight(renderer,scene.environment);}
/* the glow of lamps, neon and screens, and the film tone curve: see Picture in gfx.js */
const post=Q.bloom?new Picture(renderer,{samples:Q.aa?4:0}):null;
/* the screen always gets its full number of points; only the field inside is drawn with more or fewer (Picture enlarges it) */
function resize(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(post?PRMAX:PR);renderer.setSize(w,h,false);if(post)post.size(w,h,PR);cam.aspect=w/h;cam.updateProjectionMatrix();}
addEventListener('resize',resize);resize();


const t0=performance.now();
const ANISO=Math.min(16,renderer.capabilities.getMaxAnisotropy());
loadAll((g,t)=>{$('lbar').style.width=(100*g/t).toFixed(1)+'%';$('ltxt').textContent=`載入中… ${(g/1e6).toFixed(1)} / ${(t/1e6).toFixed(1)} MB`;},{low:qname==='low',aniso:ANISO})
.then(()=>initSoldierTex(ANISO)).then(()=>{
 started=true;Q.renderer=renderer;xmasFor(Q);buildWorld(scene,Q);initPaint(scene);initFx(scene);initGame(scene,cam);
 initInput(canvas,pause,()=>G.state==='play');
 initSettings({renderer,qname,onQuality:setQ});
 initTouch(()=>pause());
 /* the old version's progress came across: say so once */
 if(MIGRATED)setTimeout(()=>toast(`已從舊版搬來你的進度：金幣 ${MIGRATED.coins}${MIGRATED.refund?`（含舊配件退款 ${MIGRATED.refund}）`:''}、${MIGRATED.guns} 把槍、${MIGRATED.arms} 件護甲`,7000),1200);
 initLobby(scene,{onPlay:()=>netHosting()?startNet():netGuestWaiting()?toast('等房主按開戰'):start(),onResume:resume,onLobby:toLobby,qname,shadows:Q.shadows&&renderer,onQuality:setQ});
 /* after a match: coins, and for a story chapter its stars and the closing talk */
 G.onOver=r=>{try{document.exitPointerLock();}catch(e){}
  /* the bots fold in what they saw people do this match (and the shared brain on the game site learns it too) */
  {const one=learn();if(one)sendShared(one);r.learnN=one?brainN():0;}
  /* a friendly match in an online room (friends on both sides) gives no coins, titles or leaderboard points:
     only rooms where every player is on the same team (together against the computer) count */
  r.sec=(performance.now()-playT)/1000;if(FEST[r.mode])r.fest=FEST[r.mode].award(r);
  if(G.friendly){lbSubmit(r,true);showResult(r,{coins:{rows:[['友誼賽：不計金幣、稱號和排行榜',0]],total:0},friendly:1});return;}
  const coins=matchReward(r),titles=checkPerm(r,{diff:G.diff,gun:gear().gun.id,side:G.side,team:G.player.team});lbSubmit(r);lobbyTitle();r.flakes=seasonReward(r);if(titles.length)sfx.title&&sfx.title();
  if(G.story)storyOver(r,info=>showResult(r,{coins,story:info,titles}));else showResult(r,{coins,titles});};
 initShop({toast,show:g=>setShowGun(g||gear().gun),look:(s,c)=>{const g=gear();setShowLook(s||g.skin,c||g.charm);},showArm:a=>setShowArmor((a||gear().arm).model),fit:id=>setShowFit(id||gear().fit),stand:setStandItem,shopping:setShopping,equip:applyGear});
 initStory({play:()=>start(true)/* after the scene the match always follows: nothing else is on the screen */,useMap,hide:()=>{audioOn();surface(G.map==='arena'?'arena':G.map==='snow'?'snow':'forest');ambience(G.map);hideLobby();for(const id of ['result','daily','net','shop','story','pick','settings','hud','pause'])if($(id))$(id).hidden=true;if(cam.view&&cam.view.enabled){cam.clearViewOffset();cam.updateProjectionMatrix();}},lobby:toLobby,renderer,scene,cam});
 initBoards({toast});initAdmin({toast,toLobby,busy:()=>busyNow()});loadShared();
 initMove(toast);
 initSorry({toast,equip:()=>{applyGear();lobbyTitle();}});
 initSeason({equip:()=>{applyGear();lobbyTitle();},play:m=>{G.mode=m;try{localStorage.setItem('ps2_mode',m);}catch(e){}start();}});
 initTutorial(scene,{onMode:m=>{G.mode=m;try{localStorage.setItem('ps2_mode',m);}catch(e){}start();},onAgain:()=>{G.mode='tut';start();},onLobby:toLobby,
  onDone:()=>{if(SAVE.tut)return 0;SAVE.tut=1;persist();addCoins(100);return 100;}});
 $('navShop').onclick=openShop;$('coinBtn').onclick=openShop;$('navStory').onclick=openStory;
 $('navTut').onclick=()=>{G.mode='tut';start();};
 $('resNext').onclick=()=>{const i=G.story?G.story.i+1:0;$('result').hidden=true;startChapter(i);};
 initNet({toast,toLobby,useMap,startUI:()=>{dressXmas(G.mode==='snow'&&G.map==='arena');begin().then(ok=>{if(ok){uiPlay();toast('點一下畫面開始');}});}});
 applyGear();
 /* the hall's shaders are built in the background from now on (the lobby has its own), so the first match starts quickly */
 {const c=new THREE.PerspectiveCamera();renderer.setRenderTarget(post?post.rt:null);renderer.compileAsync(scene,c).catch(()=>{});renderer.setRenderTarget(null);}
 $('load').hidden=true;toLobby();setTimeout(()=>{if(G.state==='lobby'){{const n=leftOver();if(n)toast('新的主題季開始了！上一季剩下的 '+n+' 個換成了 '+n*2+' 金幣',6000);}if(offerMove())return;const daily=()=>{if(!offerEvent(toast))offerDaily();};if(!offerLetter(daily))daily();}},700);
 /* the LED boards behind the lobby soldier: muted video may start without a click */
 try{const v=__W.video;if(v){v.autoplay=true;const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});}}catch(e){}
 window.__ready=true;keepFiles();
 /* sharper normal maps and the near meshes download in the background; play does not wait for them */
 streamGate(()=>G.state==='play',renderer);setTimeout(()=>streamDetail(qname,[gear().gun.model]).then(()=>{window.__detail=true;}),400);
}).catch(showErr);

/* everything a match can show is drawn once before it starts, a few pixels small and unseen: the shaders are built and the pictures go
   to the graphics card now, behind the loading note, and not one by one in the middle of a fight, where each made the picture stop */
const nap=ms=>new Promise(r=>setTimeout(r,ms));
export async function warm(){
 const rt=post?post.rt:null,off=new Set(otherMaps()),mine=new Set();for(const f of G.fighters||[])if(f.s){mine.add(f.s);}
 const V=[],C=[],L=[],I=[],R=[],walk=o=>{if(off.has(o)||o.isLight||o.userData.cast||o.userData.lobby||o.userData.body&&!mine.has(o.userData.body))return;
  if(!o.visible){V.push(o);o.visible=true;}if(o.isLOD&&o.autoUpdate){L.push([o,o.levels.map(q=>q.object.visible)]);o.autoUpdate=false;for(const q of o.levels)q.object.visible=true;}
  if(o.isMesh||o.isPoints||o.isLine){if(o.frustumCulled){C.push(o);o.frustumCulled=false;}if(o.isInstancedMesh&&!o.count){I.push(o);o.count=1;}const g=o.geometry;if(g&&g.drawRange.count===0&&g.attributes.position&&g.attributes.position.count>2){R.push(g);g.drawRange.count=3;}}
  for(const c of o.children)walk(c);},
 back=()=>{for(const o of V)o.visible=false;for(const [o,v] of L){o.autoUpdate=true;o.levels.forEach((q,i)=>{q.object.visible=v[i];});}for(const o of C)o.frustumCulled=true;for(const o of I)o.count=0;for(const g of R)g.drawRange.count=0;};
 let wipe=null;try{
  cam.layers.set(0);wipe=trialPaint();
  /* the shaders, built side by side while the page stays awake */
  renderer.setRenderTarget(rt);const p=renderer.compileAsync(scene,cam).catch(()=>{});renderer.setRenderTarget(null);await Promise.race([p,nap(9000)]);
  /* then one drawing with everything in it */
  for(const c of scene.children)walk(c);
  try{if(rt){rt.viewport.set(0,0,8,8);rt.scissor.set(0,0,8,8);rt.scissorTest=true;renderer.setRenderTarget(rt);}
   stillChanged();renderer.render(scene,cam);}finally{back();if(rt){rt.viewport.set(0,0,rt.width,rt.height);rt.scissor.set(0,0,rt.width,rt.height);rt.scissorTest=false;renderer.setRenderTarget(null);}}
  wipe();wipe=null;stillChanged();draw();const gl=renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));/* waits for the card */
 }catch(e){console.warn('warm',e);if(wipe)wipe();}
}
/* from the start button to the first frame: the match is built, its people, clothes and markers arrive, everything is drawn once */
let going=0;
async function begin(){
 const me=++going,b=$('mload'),h=b.querySelector('.lb-h');G.state='load';$('result').hidden=true;h.textContent='準備比賽';$('mlbar').style.width='5%';b.hidden=false;hideLobby();
 await nap(30);await quiet(7000,k=>{$('mlbar').style.width=(8+k*50).toFixed(0)+'%';});if(me!==going)return false;$('mlbar').style.width='70%';await nap(30);
 await warm();b.hidden=true;h.textContent='載入地圖';
 {const id=G.map;setTimeout(()=>{if(G.map===id&&__W.map===id)park(otherMaps(),placeOf(id),()=>__W.map===id);},2500);}/* what the other fields hold on the graphics card can go */
 return me===going;
}
/* the field for this match: built on first use (behind a loading note), then switched to */
export async function useMap(id){
 if(!MAPS[id])id='arena';
 if(!hasMap(id)){const b=$('mload');b.hidden=false;try{await loadMap(id,(g,t)=>{$('mlbar').style.width=(100*g/t).toFixed(0)+'%';});}catch(e){console.warn('map',e);toast('地圖載入失敗，先用室內漆彈館');id='arena';}b.hidden=true;if(!hasMap(id))id='arena';}
 if(G.map!==id||__W.map!==id){const g=placeOf(id);if(g){const b=$('mload');b.hidden=false;await unpark(g,renderer).catch(e=>console.warn('unpark',e));b.hidden=true;}setMap(id);G.map=id;navReset();mapChanged();brainMap(id);renderer.shadowMap.needsUpdate=true;}
 return id;
}
/* which field a mode is played on: the tutorial and the training range stay indoors, a story mission brings its own */
const mapFor=()=>{if(G.mode==='tut')return 'arena';if(G.story)return MAPS[G.story.map]?G.story.map:'arena';const L=mapsFor(G.mode);return L.includes(G.mapPick)?G.mapPick:G.mapPick==='rnd'?L[Math.floor(Math.random()*L.length)]:G.mode==='snow'?'snow':'arena';};
/* a second press on 開戰 while the first one is still loading does nothing */
let starting=0;const twice=()=>{if(starting&&performance.now()-starting<40000)return true;starting=performance.now();return false;};
function start(now){if(now)starting=performance.now();else if(twice())return;audioOn();lock();/* while the click still counts */const id=mapFor(),x=G.mode==='snow'&&!XM.ready,y=!!FEST[G.mode];if(hasMap(id)&&!x&&!y){useMap(id);startNow();}else (x?xmasWait():y?Promise.race([festLoad(G.mode),nap(8000)]):Promise.resolve()).then(()=>useMap(id)).then(startNow);}
/* the season's trees, presents and snowman, at most a few seconds (what is missing then is made in code) */
const xmasWait=()=>{const b=$('mload');if(!XM.ready)b.hidden=false;return Promise.race([loadXmas(),new Promise(r=>setTimeout(r,8000))]).then(()=>{b.hidden=true;});};
function startNow(){dressXmas(G.mode==='snow'&&G.map==='arena');G.friendly=false;G.lineup=null;try{const v=__W.video;if(v){const pr=v.play();if(pr&&pr.catch)pr.catch(()=>{});}}catch(e){}
 G.gear=gear();if(G.story&&G.story.gun){const q=GUNS.find(x=>x.id===G.story.gun);G.gear={...G.gear,gun:q};G.story.lent=1;loadModel(q.model).then(()=>{if(G.story&&G.gear.gun===q){G.player.arms.setGun(q.model,q.gripL);G.player.arms.setLook('none','none');}});}
 startMatch();begin().then(ok=>{starting=0;if(ok)uiPlay();},e=>{starting=0;throw e;});}
/* into the match: lobby and menus away, HUD on */
/* every button in the menus clicks */
addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('button');if(!b||b.disabled||G.state==='play')return;audioOn();sfx.ui(b.id==='play'||b.id==='again'?'go':b.id==='dlyGo'?'coin':'tap');});
let playT=0;/* when this match began */
function uiPlay(){playT=performance.now();audioOn();surface(G.mode==='snow'||G.map==='snow'?'snow':G.map==='arena'?'arena':'forest');ambience(G.map);for(const id of ['result','daily','net','shop','story','pick','settings'])if($(id))$(id).hidden=true;hideLobby();hidePause();if(cam.view&&cam.view.enabled){cam.clearViewOffset();cam.updateProjectionMatrix();}$('hud').hidden=false;G.state='play';if(!mouse.locked)lock();}
/* hosting a room: everyone's gear loaded, the match built, friends put in bots' places, then they get the roster */
async function startNet(){if(twice())return;try{if(!(await hostPrepare()))return;G.story=null;if(G.mode==='snow')await xmasWait();await Promise.race([festLoad(G.mode),nap(8000)]);await useMap(mapFor());G.winAt=null;G.gear=gear();dressXmas(G.mode==='snow'&&G.map==='arena');startMatch();hostStarted();if(await begin())uiPlay();}finally{starting=0;}}
function pause(){if(G.state!=='play')return;G.state='pause';showPause();}
function resume(){hidePause();G.state='play';lock();}
function toLobby(){going++;starting=0;$('mload').hidden=true;try{document.exitPointerLock();}catch(e){}cineOff();missionOff();if(G.story&&G.story.lent)setTimeout(applyGear,0);watchStop();ambience(null);if(G.net)matchDone();leaveTutorial();clearField();showLobby();$('tutNew').hidden=!!SAVE.tut;if(newQ)setTimeout(()=>{if(newQ&&!busyNow())location.reload();},400);}
/* another picture quality starts the page over: at once in the lobby; in a match or an online room it waits until you are out of it */
let newQ=null;const busyNow=()=>G.state!=='lobby'||netHosting()||netGuestWaiting();
function setQ(q){try{localStorage.setItem('ps2_q2',q);}catch(e){}newQ=q===qname?null:q;if(!newQ)return;if(busyNow())toast('回到大廳（離開房間）之後就會換成新的畫質',3200);else location.reload();}
/* the shop's choices: stats into the game; the marker model into your hands and the lobby soldier's (loaded on first use) */
function applyGear(){const g=gear();G.gear=g;sendLoad();setShowArmor(g.arm.model);
 loadModel(g.gun.model).then(()=>{if(gear().gun.id!==g.gun.id)return;if(G.player&&G.player.arms){G.player.arms.setGun(g.gun.model,g.gun.gripL);G.player.arms.setLook(g.skin,g.charm);}setShowGun(g.gun);setShowLook(g.skin,g.charm);}).catch(e=>console.warn('gun',e));
 setShowFit(g.fit);if(G.player&&G.player.arms)G.player.arms.setOutfit(g.fit,G.player.team||0);}
/* the graphics card started over (sleep, too little memory, a driver update): everything on it is gone, so the page starts over too */
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();let t=0;try{t=+sessionStorage.getItem('ps2_gl')||0;sessionStorage.setItem('ps2_gl',Date.now());}catch(x){}
 if(G.state!=='play'&&Date.now()-t>60000){location.reload();return;}G.state='pause';try{document.exitPointerLock();}catch(x){}
 const b=$('err');b.hidden=false;b.textContent='顯示卡重新啟動了，畫面要重新載入（進度都有存）。';const k=document.createElement('button');k.textContent='重新載入';k.style.cssText='margin-left:12px;padding:6px 14px;font:inherit;font-weight:800;border:0;border-radius:6px;background:#f2b705;color:#111;cursor:pointer';k.onclick=()=>location.reload();b.appendChild(k);});
canvas.addEventListener('mousedown',()=>{if(G.state==='play'&&!mouse.locked)lock(true);});

/* smooth comes first, sharp second: the sharpness follows the graphics card, which may be busy for about half of each frame and never
   for all of it. Close to its limit every second or third frame comes late, which feels like stumbling, and a laptop without a fan
   heats up until it runs at half speed. The card's own time is read from a timer on it (every 6th frame, where the browser has one).
   Judged every half second; one step sharper only after some quiet seconds. Never below what still looks good for the chosen quality:
   on a phone's fine screen fewer points than that are seen as little squares */
const PRMIN=Math.min(PRMAX,mobile?{low:.85,mid:1.1,high:1.25}[qname]||1:1),FT=[],GT=[],TQ=[];let hold=0,failPR=9,failT=-1e9,prSave=0,fN=0;
const gx=(()=>{try{return renderer.getContext().getExtension('EXT_disjoint_timer_query_webgl2');}catch(e){return null;}})();
function setPR(np){np=Math.round(Math.max(PRMIN,Math.min(PRMAX,np))*20)/20;if(np===PR)return;PR=np;if(post)post.size(innerWidth,innerHeight,PR);else resize();
 clearTimeout(prSave);const k=prKey;prSave=setTimeout(()=>{try{localStorage.setItem(k,PR);}catch(e){}},3000);}
/* every place has its own: the woods cost more than the hall */
function prFor(){const k='ps2_pr4_'+qname+'_'+(G.state==='lobby'?'lobby':G.map);if(k===prKey)return;prKey=k;clearTimeout(prSave);let q=0;try{q=+localStorage.getItem(k);}catch(e){}FT.length=GT.length=0;failPR=9;tryF=slowN=0;setPR(q>=.5&&q<=3?q:PR0);hold=performance.now()+3000;}
function govern(dt,now){
 if(window.__noGov)return;/* measuring: the sharpness stays put */
 if(G.state!=='play'&&G.state!=='lobby'||dt<=0||dt>.25||document.hidden){FT.length=GT.length=0;return;}prFor();
 if(TQ.length){const gl=renderer.getContext(),q=TQ[0];if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)){TQ.shift();if(!gl.getParameter(gx.GPU_DISJOINT_EXT))GT.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q);}}
 FT.push(dt);let t=0;for(const x of FT)t+=x;if(t<(timer?.5:1)||FT.length<10)return;if(!timer)return blind(now);
 let late=0;for(const x of FT)if(x>.0215)late++;late/=FT.length;FT.length=0;const g=GT.length>1?GT.sort((a,b)=>a-b)[GT.length>>1]:0;GT.length=0;const lob=G.state==='lobby'?.75:1;
 if(!g){if(++mute>8)timer=false;return;}mute=0;/* a timer that never answers is none */
 if(late>.08&&g>7||g>14.5*lob){if(PR>PRMIN){failPR=PR;failT=now;hold=now+6000;setPR(PR*Math.max(.75,Math.min(.94,Math.sqrt(11*lob/g))));}}
 else if(late<.03&&PR<PRMAX&&now>hold){const k=Math.sqrt(9*lob/g);if(k>1.05&&(PR*1.05<failPR-.02||now-failT>45000)){hold=now+3000;setPR(PR*Math.min(1.12,k));}else hold=now+1500;}}
/* without that timer (iPhones, Safari, Firefox) nobody says what holds the pictures up, so a step down is only a try: if they do not come
   faster with it, it was not the card (a phone that saves power shows 30 a second whatever is drawn; a busy processor), and the old
   sharpness is back after two seconds. The next try waits longer every time */
let timer=!!gx,mute=0,slowN=0,tryF=0,tryA=0,tryN=0,rest=0,idle=60000;
function blind(now){
 const L=FT.splice(0).sort((a,b)=>a-b),k=Math.max(1,Math.floor(L.length*.9));let a=0;for(let i=0;i<k;i++)a+=L[i];a/=k;/* the usual picture: a hiccup now and then is no reason */
 if(tryF){if(++tryN<2)return;const f=tryF;tryF=0;if(a<tryA*.93){failPR=f;failT=now;hold=now+8000;idle=60000;}else{rest=now+idle;idle=Math.min(9e5,idle*2);setPR(f);}return;}
 if(a>.0192){if(++slowN>1&&PR>PRMIN&&now>rest){slowN=0;tryF=PR;tryA=a;tryN=0;setPR(PR*(a>.028?.72:.85));}return;}
 slowN=0;if(a<.0175&&PR<PRMAX&&now>hold){hold=now+12000;const np=PR+.1;if(np<failPR-.04||now-failT>120000)setPR(np);}
}
window.__gov=()=>({PR,g:GT.slice(),late:FT.length,timer,key:prKey});
/* snow thrown up by running feet and by a slide, near you only */
{const p=new THREE.Vector3(),u=new THREE.Vector3(0,1,0);SN.kick=(x,z,k)=>{p.set(x,SN.deep,z);if(p.distanceTo(cam.position)<15)PAINT.burst(p,u,0xf3f8ff,k===2?4:5,k===2?2.3:1.35);};}
/* one bad moment is skipped and the match goes on; a match that keeps failing ends in the lobby, not in front of an error */
let errN=0,errT=-1e9;
function stumble(e,now){console.error(e);window.__fail=(window.__fail||'')+(e&&e.stack||e)+'\n';if(now-errT>2000)errN=0;errT=now;if(++errN<25)return;errN=0;
 if(G.state!=='lobby'&&G.state!=='error')try{toLobby();toast('這場比賽出了問題，先回到大廳');return;}catch(x){}
 showErr(e);G.state='error';}
let last=performance.now();
function frame(now){
 const raw=(now-last)/1000,dt=Math.max(0,Math.min(.05,raw));last=now;
 try{if(G.state==='lobby')lobbyStep(dt,cam);else if(G.state==='cine')cineStep(dt,cam);else step(dt);if(SN.on&&G.state!=='lobby'){cam.updateMatrixWorld();snowTick(dt,cam,G.fighters||[]);}}catch(e){stumble(e,now);}
 govern(raw,now);/* before drawing: a new size empties the picture */
 /* nothing moves while paused: a few pictures a second are enough, and the machine can cool down */
 if(G.state!=='load'&&(G.state!=='pause'||G.net||++fN%8===0)){if(gx&&++fN%6===0&&TQ.length<4){const gl=renderer.getContext(),q=gl.createQuery();gl.beginQuery(gx.TIME_ELAPSED_EXT,q);draw();gl.endQuery(gx.TIME_ELAPSED_EXT);TQ.push(q);}else draw();}
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function draw(){eachView(cam);if(post)post.draw(scene,cam);else renderer.render(scene,cam);}window.__post=post;
window.__mods={PAINT,INPUT,WORLD,THREE,setFpTilt,ASSETS:{loadModel},META:{SAVE,GUNS}};window.__render=draw;window.__G=G;window.__scene=scene;window.__cam=cam;window.__renderer=renderer;
