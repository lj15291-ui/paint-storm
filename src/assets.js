/* loading: every model is one file, a glTF made from the original models (original UVs and textures, LOD meshes) with its geometry and
   its pictures (webp) inside; only the sharp normal maps and the big colour maps are files of their own (assets/tex), because they come
   later. Browsers cache all of it for the next visit. (made by embed.py) */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {single,become} from './gfx.js';
import {fit as fitTrain} from './train.js';

export const A={};/* loaded assets by name */
/* models with a light version (NAME_l.json): a mesh of a few thousand triangles with the look of the fine one baked onto it.
   things of the hall: the light version is what is drawn; the fine one only comes close by, on high quality.
   what people wear and hold: [fine, light, far], the far one has its colours in its corners and no pictures */
const HALLM=/^(bk_|hv_)/,GEARM=/^(ar_(std|lite|plate|heavy)|mk_(?!shot$|xmas$)\w+)$/;
const LIST=['bk_tri','bk_cyl','bk_mat','bk_bean','bk_can','bk_board','bk_pole','mk_std','pod'];
const IMGS=[['wall_col','assets/wall_col.jpg'],['wall_emi','assets/wall_emi.jpg'],['net','assets/net.png'],['turf_col','assets/turf_col.webp'],['turf_nrm','assets/turf_nrm.webp']];
/* expected sizes for the progress bar when the server sends no Content-Length */
const EXPECT={bk_tri_l:0.361e6,bk_cyl_l:0.339e6,bk_mat_l:0.392e6,bk_bean_l:0.379e6,bk_can_l:0.391e6,bk_board_l:0.34e6,bk_pole_l:0.0612e6,mk_std:2.41e6,mk_std_l:0.561e6,pod:0.494e6,soldier:0.717e6,wall_col:0.111e6,wall_emi:0.0256e6,net:0.257e6,turf_col:0.139e6,turf_nrm:0.966e6};

/* a dropped connection ("Failed to fetch") is tried again a few times, waiting a little longer each time, before giving up */
export async function fetchRetry(url){let err;for(let a=0;a<4;a++){try{const r=await fetch(url);if(r.ok)return r;err=new Error(url+' '+r.status);if(r.status===404)break;}catch(e){err=e;}await new Promise(r=>setTimeout(r,[500,1200,2500,0][a]));}throw err;}
async function fetchBuf(url,name,onBytes){
 let err;
 for(let a=0;a<5;a++){
  try{return await fetchOnce(url,name,onBytes);}catch(e){err=e;if(/ 404$/.test(e.message))break;onBytes(name,0,EXPECT[name]||1e6);await new Promise(r=>setTimeout(r,[500,1200,2500,4000,0][a]));}
 }
 throw err;
}
async function fetchOnce(url,name,onBytes){
 const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);
 const total=+r.headers.get('content-length')||EXPECT[name]||1e6;
 if(!r.body||!r.body.getReader){const b=await r.arrayBuffer();onBytes(name,b.byteLength,b.byteLength);return b;}
 const rd=r.body.getReader(),parts=[];let got=0;
 for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);got+=value.length;onBytes(name,got,Math.max(total,got));}
 const out=new Uint8Array(got);let o=0;for(const p of parts){out.set(p,o);o+=p.length;}
 onBytes(name,got,got);return out.buffer;
}

/* a model file is a GLB. Its pictures come out here and go to PICS, which decodes them itself; the geometry goes on as a GLB of its own */
function openGLB(buf){
 const dv=new DataView(buf),jl=dv.getUint32(12,true);if(dv.getUint32(0,true)!==0x46546C67)throw new Error('not a model');
 const j=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,20,jl))),B=28+jl,V=j.bufferViews;let end=j.buffers[0].byteLength;
 const im=(j.images||[]).map(q=>{const v=V[q.bufferView],o=v.byteOffset||0;end=Math.min(end,o);return {name:q.name,blob:new Blob([new Uint8Array(buf,B+o,v.byteLength)],{type:q.mimeType})};});
 if(im.length)V.length=Math.min(...j.images.map(q=>q.bufferView));/* the pictures are the last ones */
 j.images=[];j.buffers[0].byteLength=end;const js=new TextEncoder().encode(JSON.stringify(j)),sl=(js.length+3)&~3,bl=(end+3)&~3,out=new Uint8Array(28+sl+bl),w=new DataView(out.buffer);
 w.setUint32(0,0x46546C67,true);w.setUint32(4,2,true);w.setUint32(8,out.length,true);w.setUint32(12,sl,true);w.setUint32(16,0x4E4F534A,true);out.fill(0x20,20,20+sl);out.set(js,20);
 w.setUint32(20+sl,bl,true);w.setUint32(24+sl,0x004E4942,true);out.set(new Uint8Array(buf,B,end),28+sl);return {im,glb:out.buffer};
}

const RAW={premultiplyAlpha:'none',colorSpaceConversion:'none'};
/* a model's own pictures; on low quality at half size (a quarter of the memory) */
const PICS=im=>p=>({name:'PICS',loadTexture:i=>{const q=im[p.json.textures[i].source];if(!q)return null;return q.t=q.t||(async()=>{let b=await createImageBitmap(q.blob,RAW);if(LOWQ&&q.name!=='osn'&&b.width>256)b=await createImageBitmap(b,{...RAW,resizeWidth:b.width>>1,resizeHeight:b.height>>1,resizeQuality:'high'});
 const t=new THREE.Texture(b);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.needsUpdate=true;return single(t,q.blob,RAW);})();}});
const parse=async(file,onBytes)=>{const {im,glb}=openGLB(await fetchBuf('assets/'+file+'.glb',file,onBytes)),l=new GLTFLoader();l.register(PICS(im));return l.parseAsync(glb,'assets/');};
/* what is still on its way */
const PEND=new Set();export const track=p=>{PEND.add(p);const d=()=>PEND.delete(p);p.then(d,d);return p;};
/* waits until everything asked for has arrived, ms at most; on(0..1): how far */
export async function quiet(ms,on){const t0=performance.now();let top=1;while(performance.now()-t0<ms){if(!PEND.size){await new Promise(r=>setTimeout(r,0));if(!PEND.size)return true;}top=Math.max(top,PEND.size);on&&on(1-PEND.size/top);await new Promise(r=>setTimeout(r,40));}return false;}
/* the light and the far level of a marker by themselves: all that the computer players ever show */
const AL={},ALJ={};
const lightNodes=(name,onBytes)=>ALJ[name]=ALJ[name]||parse(name+'_l',onBytes).then(l=>{AL[name]=l.scene.children.slice();for(const c of AL[name])prepNode(name,c);if(DLEVEL&&DLEVEL!=='low')sharpLight(name);return AL[name];}).catch(e=>{ALJ[name]=null;throw e;});
export const lightOf=name=>AL[name]||(A[name]?A[name].scene.children.slice(1):null);
export function loadLight(name){return lightOf(name)?Promise.resolve(lightOf(name)):/^mk_/.test(name)&&GEARM.test(name)?track(lightNodes(name,()=>{})):loadModel(name).then(()=>lightOf(name));}
/* one model with all its levels */
async function build(name,onBytes){
 if(HALLM.test(name))return parse(name+'_l',onBytes);
 if(!GEARM.test(name))return parse(name,onBytes);
 /* low quality: vests are always the light one; the marker in your hands stays fine */
 const thin=LOWQ&&name[0]==='a',[g,L]=await Promise.all([thin?null:parse(name,onBytes),name[0]==='m'?lightNodes(name,onBytes):parse(name+'_l',onBytes).then(l=>l.scene.children.slice())]);
 if(g){if(name==='mk_train')fitTrain(g.scene);for(const c of L)g.scene.add(c);return g;}
 const s=new THREE.Group();s.add(L[0].clone());for(const c of L)s.add(c);return {scene:s,userData:{}};
}
export async function loadAll(onProgress,opt){
 const prog={},low=!!opt.low,aniso=opt.aniso||8;ANISO=aniso;LOWQ=low;
 const tick=(name,got,tot)=>{prog[name]=[got,tot];let g=0,t=0;for(const k in EXPECT){const p=prog[k];g+=p?p[0]:0;t+=p?p[1]:EXPECT[k];}onProgress(g,t);};
 const jobs=LIST.map(async name=>{A[name]=await build(name,tick);});
 const ijobs=IMGS.map(async([name,url])=>{
  const buf=await fetchBuf(url,name,tick);
  const nrm=/_nrm\./.test(url),type=url.endsWith('.png')?'image/png':url.endsWith('.webp')?'image/webp':'image/jpeg';
  const bmp=await createImageBitmap(new Blob([buf],{type}),nrm?{colorSpaceConversion:'none',premultiplyAlpha:'none'}:undefined);
  const t=new THREE.Texture(bmp);t.needsUpdate=true;t.colorSpace=nrm?THREE.NoColorSpace:THREE.SRGBColorSpace;A[name]=t;
 });
 const sjob=(async()=>{const buf=await fetchBuf('assets/soldier_data.json','soldier',tick);A.soldierData=JSON.parse(new TextDecoder().decode(buf));})();
 await Promise.all([...jobs,...ijobs,sjob]);
 for(const k of LIST)prep(k);/* sharp textures at grazing angles; shadows */
}
let ANISO=8,LOWQ=false;
/* lit parts of a model (windows, lamps): marked in the red channel of its metal/rough picture, they shine in their own colour */
const GLOW={mk_train:2.1};
function glow(m,k){if(m.userData.key||!m.roughnessMap)return;m.userData.key='glow';m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*texture2D(roughnessMap,vRoughnessMapUv).r*${k.toFixed(2)};`);};m.customProgramCacheKey=()=>'glow';m.needsUpdate=true;}
const prep=k=>prepNode(k,A[k].scene);
function prepNode(k,node){
 const cast=!HALLM.test(k);/* in the hall one light stand-in casts all the shadows (world.js) */
 node.traverse(o=>{if(!o.isMesh)return;o.castShadow=cast;o.receiveShadow=true;
  const m=o.material;for(const t of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap])if(t){t.anisotropy=Math.min(t===m.map?4:2,ANISO);single(t);}/* more is only seen on the ground */
  /* the normal map is baked in object space from the original 5M-triangle surface: every level, near or far, shades like the original */
  if((GEARM.test(k)||A[k]&&A[k].userData.osn)&&m.normalMap&&m.normalMapType!==THREE.ObjectSpaceNormalMap){m.normalMapType=THREE.ObjectSpaceNormalMap;m.needsUpdate=true;}
  if(GLOW[k])glow(m,GLOW[k]);});
}
/* a model needed later (the other markers): loaded once, on first use */
const LOADING={};
export function loadModel(name){
 if(A[name])return Promise.resolve(A[name]);
 if(name==='mk_shot'||name==='mk_xmas')return LOADING[name]=LOADING[name]||import('./shotgun.js').then(m=>A[name]=(name==='mk_shot'?m.buildShotgun:m.buildXmas)(A.mk_std));/* built from mk_std, nothing to fetch */
 return LOADING[name]=LOADING[name]||track((async()=>{A[name]=await build(name,()=>{});prep(name);
  if(DLEVEL&&DLEVEL!=='low')detailFor(name,DLEVEL);if(HANDS===name)inHands(name);return A[name];})());
}

/* ---------- detail streamed in after the game is up ----------
   mid and high: the sharper baked normal maps. high: also the fine bunkers, shown within a few steps.
   Nothing here blocks play; each piece swaps in when it arrives. */
const REG={};/* LOD objects in the scene, by model */
export const DETAIL={total:0,done:0,failed:0};/* progress, shown under the frame rate */
const HOOKS={};/* other users of a model's detail (the first-person marker) */
const GOT={};
export function onHD(name,fn){(HOOKS[name]=HOOKS[name]||[]).push(fn);if(GOT[name])fn(GOT[name]);}
function fire(key,v){GOT[key]=v;for(const fn of HOOKS[key]||[])fn(v);}
const NEAR=/^bk_(tri|cyl|mat|bean|can)$/,NEARD=3.4;/* metres */
async function texture(url){
 const r=await fetchRetry(url);
 const bmp=await createImageBitmap(await r.blob(),{imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
 const t=new THREE.Texture(bmp);t.flipY=false;t.anisotropy=Math.min(/_osn/.test(url)?4:8,ANISO);t.needsUpdate=true;return single(t,url);
}
let DLEVEL=null;const DONE={};
/* first: the marker in your hands (the closest thing to you), then the bunkers, then the boards */
export async function streamDetail(level,first=[]){
 DLEVEL=level;if(level==='low')return;for(const n in AL)sharpLight(n);if(HANDS)await inHands(HANDS);
 const names=first.concat(['mk_std'],Object.keys(REG)).filter((v,i,a)=>a.indexOf(v)===i&&A[v]);
 DETAIL.total=names.length;DETAIL.done=0;DETAIL.failed=0;
 for(const name of names){
  /* during a match only the marker in your hands is loaded: parsing a model and sending its maps to the graphics card makes the game hitch,
     so the rest waits for the lobby / pause screen */
  if(!first.includes(name))while(GATE.busy&&GATE.busy())await new Promise(r=>setTimeout(r,400));
  if(!(await detailFor(name,level)))DETAIL.failed++;DETAIL.done++;}
}
const GATE={busy:null,r:null};
/* busy(): true while a match is running; r: the renderer, to send new maps to the graphics card while the lobby is up */
export function streamGate(busy,r){GATE.busy=busy;GATE.r=r;}
const calm=async()=>{while(GATE.busy&&GATE.busy())await new Promise(r=>setTimeout(r,400));};/* until no match is running */
const upload=t=>{try{if(GATE.r&&!(GATE.busy&&GATE.busy()))GATE.r.initTexture(t);}catch(e){}return t;};
export async function detailFor(name,level){
 if(DONE[name])return DONE[name];
 return DONE[name]=(async()=>{try{
  /* 1. the sharp baked normal maps, one for each set of pictures of the model (markers: see sharpLight and inHands) */
  if(name.startsWith('mk_'))return true;
  const ms=new Map();A[name].scene.children.forEach((c,i)=>c.traverse(o=>{if(o.isMesh&&o.material.normalMap&&o.material.normalMapType===THREE.ObjectSpaceNormalMap&&!ms.has(o.material))ms.set(o.material,HALLM.test(name)||GEARM.test(name)&&i>0?name+'_l':name);}));
  for(const [m,f] of ms){if(level==='mid'&&HALLM.test(name)&&!NEAR.test(name))continue;await sharp(m,f);}
  if(level==='mid')return true;
  /* 2. the fine mesh of a bunker, with its own pictures */
  if(NEAR.test(name)){const g=await parse(name,()=>{});const o=g.scene.children[0],m=o.material;for(const t of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap])if(t)t.anisotropy=Math.min(8,ANISO);m.normalMapType=THREE.ObjectSpaceNormalMap;
   const t0=await texture('assets/tex/'+name+'_osn.webp');await calm();const t=upload(t0),old=m.normalMap;m.normalMap=t;if(old)old.dispose();upload(m.map);if(m.roughnessMap)upload(m.roughnessMap);o.castShadow=false;o.receiveShadow=true;
   for(const lod of REG[name]||[]){lod.levels[0].distance=NEARD;lod.addLevel(o.clone(),0);}}
  await new Promise(r=>setTimeout(r,50));return true;
 }catch(e){console.warn('detail',name,e);return false;}})();
}
async function sharp(m,f){const t=await texture('assets/tex/'+f+'_osn.webp');if(HALLM.test(f))await calm();if(m.normalMap)upload(become(m.normalMap,t));else{m.normalMap=upload(t);m.needsUpdate=true;}fire(f+':osn',m.normalMap);}
/* the markers of the computer players: their light version with its sharp normal map */
const SL={};function sharpLight(name){if(!GEARM.test(name))return;const o=AL[name][0];let m=null;o.traverse(q=>{if(q.isMesh&&!m)m=q.material;});return SL[name]=SL[name]||track(sharp(m,name+'_l').catch(e=>{console.warn('detail',name,e);}));}
/* the marker in your hands: the fine model's sharp normal map and, on high, a 4096 colour map; the last one's big picture goes */
let HANDS=null;const IH={};
export function inHands(name){
 if(HANDS&&HANDS!==name){const k=HANDS+':base',t=GOT[k];if(t){t.dispose();delete GOT[k];}if(IH[HANDS])IH[HANDS].hd=null;}
 HANDS=name;if(!DLEVEL||DLEVEL==='low'||!A[name]||!GEARM.test(name))return Promise.resolve();
 const S=IH[name]=IH[name]||{};let m=null;A[name].scene.children[0].traverse(q=>{if(q.isMesh&&!m)m=q.material;});
 const a=S.osn=S.osn||track(sharp(m,name).catch(e=>{S.osn=null;console.warn('detail',name,e);}));
 const b=DLEVEL==='high'?S.hd=S.hd||track((async()=>{const t=await texture('assets/tex/'+name+'_base_hd.webp');t.colorSpace=THREE.SRGBColorSpace;if(HANDS!==name){t.source.data.close&&t.source.data.close();S.hd=null;return;}upload(t);fire(name+':base',t);})().catch(e=>{S.hd=null;console.warn('detail',name,e);})):null;
 return Promise.all([a,b]);
}
/* a LOD object from a model's levels (cloned, sharing geometry and material) */
export function lodObject(name,dists){
 const g=A[name].scene,lod=new THREE.LOD();
 g.children.forEach((n,i)=>{const c=n.clone(true);lod.addLevel(c,dists[i]??(i*20));});
 (REG[name]=REG[name]||[]).push(lod);
 return lod;
}
/* bounds of the most detailed level, in the model's own space */
const _bx={};
export function modelBounds(name){
 if(_bx[name])return _bx[name];
 const g=A[name].scene;g.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g.children[0]);
 return _bx[name]={min:b.min.clone(),max:b.max.clone(),size:b.getSize(new THREE.Vector3())};
}
