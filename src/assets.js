/* loading: every model is a separate glTF made from the original models (original UVs and textures, LOD meshes);
   the geometry sits base64 inside the .gltf, textures are .webp files under assets/tex (or tex_lo on low quality).
   Browsers cache all of it for the next visit. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export const A={};/* loaded assets by name */
const LIST=['bk_tri','bk_cyl','bk_mat','bk_bean','bk_can','bk_board','bk_pole','mk_std','pod'];
const IMGS=[['wall_col','assets/wall_col.jpg'],['wall_emi','assets/wall_emi.jpg'],['net','assets/net.png'],['turf_col','assets/turf_col.webp'],['turf_nrm','assets/turf_nrm.webp']];
/* expected sizes for the progress bar when the server sends no Content-Length */
const EXPECT={bk_tri:1.21e6,bk_cyl:1.04e6,bk_mat:1.28e6,bk_bean:1.26e6,bk_can:1.29e6,bk_board:1.56e6,bk_pole:.38e6,mk_std:3.44e6,pod:.3e6,soldier:.64e6,wall_col:.11e6,wall_emi:.03e6,net:.26e6,turf_col:.3e6,turf_nrm:.9e6};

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

/* the .gltf keeps its geometry as base64 inside the JSON; some hosts refuse to fetch data: URLs, so repack it as a GLB in memory
   (header + JSON chunk + binary chunk). Low quality points the textures at the half-size copies. */
function toGLB(text,low){
 const j=JSON.parse(text),b=j.buffers[0],s=b.uri.slice(b.uri.indexOf(',')+1),raw=atob(s),bin=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)bin[i]=raw.charCodeAt(i);
 delete b.uri;b.byteLength=bin.length;
 /* the baked normal map starts at 1024 for everyone (fast first load); the 2048 copy streams in afterwards */
 if(j.images)for(const im of j.images)if(im.uri&&(low||/_osn\.webp$/.test(im.uri)))im.uri=im.uri.replace(/^tex\//,'tex_lo/');
 const js=new TextEncoder().encode(JSON.stringify(j));
 const jl=(js.length+3)&~3,bl=(bin.length+3)&~3,out=new Uint8Array(12+8+jl+8+bl),dv=new DataView(out.buffer);
 dv.setUint32(0,0x46546C67,true);dv.setUint32(4,2,true);dv.setUint32(8,out.length,true);
 dv.setUint32(12,jl,true);dv.setUint32(16,0x4E4F534A,true);out.fill(0x20,20,20+jl);out.set(js,20);
 const o=20+jl;dv.setUint32(o,bl,true);dv.setUint32(o+4,0x004E4942,true);out.set(bin,o+8);
 return out.buffer;
}

export async function loadAll(onProgress,opt){
 const prog={},low=!!opt.low,aniso=opt.aniso||8;
 const tick=(name,got,tot)=>{prog[name]=[got,tot];let g=0,t=0;for(const k in EXPECT){const p=prog[k];g+=p?p[0]:0;t+=p?p[1]:EXPECT[k];}onProgress(g,t);};
 const loader=new GLTFLoader();
 const jobs=LIST.map(async name=>{
  const buf=await fetchBuf('assets/'+name+'.json',name,tick)/* glTF JSON, served as .json */;
  A[name]=await loader.parseAsync(toGLB(new TextDecoder().decode(buf),low),'assets/');
 });
 const ijobs=IMGS.map(async([name,url])=>{
  const buf=await fetchBuf(url,name,tick);
  const nrm=/_nrm\./.test(url),type=url.endsWith('.png')?'image/png':url.endsWith('.webp')?'image/webp':'image/jpeg';
  const bmp=await createImageBitmap(new Blob([buf],{type}),nrm?{colorSpaceConversion:'none',premultiplyAlpha:'none'}:undefined);
  const t=new THREE.Texture(bmp);t.needsUpdate=true;t.colorSpace=nrm?THREE.NoColorSpace:THREE.SRGBColorSpace;A[name]=t;
 });
 const sjob=(async()=>{const buf=await fetchBuf('assets/soldier_data.json','soldier',tick);A.soldierData=JSON.parse(new TextDecoder().decode(buf));})();
 await Promise.all([...jobs,...ijobs,sjob]);
 /* sharp textures at grazing angles; shadows */
 ANISO=aniso;LOWQ=low;for(const k of LIST)prep(k);
}
let ANISO=8,LOWQ=false;
function prep(k){
 const cast=!/^bk_(board|pole)$/.test(k);/* the edge boards and net poles cast nothing that shows */
 A[k].scene.traverse(o=>{if(!o.isMesh)return;o.castShadow=cast;o.receiveShadow=true;
  const m=o.material;for(const t of [m.map,m.normalMap,m.roughnessMap])if(t)t.anisotropy=ANISO;
  /* the normal map is baked in object space from the original 5M-triangle surface: every level, near or far, shades like the original */
  if(A[k].userData.osn&&m.normalMap){m.normalMapType=THREE.ObjectSpaceNormalMap;m.needsUpdate=true;}});
}
/* a model needed later (the other markers): loaded once, on first use */
const LOADING={};
export function loadModel(name){
 if(A[name])return Promise.resolve(A[name]);
 if(name==='mk_shot'||name==='mk_xmas')return LOADING[name]=LOADING[name]||import('./shotgun.js').then(m=>A[name]=(name==='mk_shot'?m.buildShotgun:m.buildXmas)(A.mk_std));/* built from mk_std, nothing to fetch */
 return LOADING[name]=LOADING[name]||(async()=>{const buf=await fetchBuf('assets/'+name+'.json',name,()=>{});A[name]=await new GLTFLoader().parseAsync(toGLB(new TextDecoder().decode(buf),LOWQ),'assets/');prep(name);
  if(DLEVEL&&DLEVEL!=='low')detailFor(name,DLEVEL);return A[name];})();
}

/* ---------- detail streamed in after the game is up ----------
   mid and high: the 2048 baked normal maps. high: also the detailed near meshes (in name_hd.json), shown within a few metres,
   and a 4096 colour map for the marker in your hands. Nothing here blocks play; each piece swaps in when it arrives. */
const REG={};/* LOD objects in the scene, by model */
export const DETAIL={total:0,done:0,failed:0};/* progress, shown under the frame rate */
const HOOKS={};/* other users of a model's detail (the first-person marker) */
const GOT={};
export function onHD(name,fn){(HOOKS[name]=HOOKS[name]||[]).push(fn);if(GOT[name])fn(GOT[name]);}
function fire(key,v){GOT[key]=v;for(const fn of HOOKS[key]||[])fn(v);}
const HD={bk_tri:6,bk_cyl:6,bk_mat:6,bk_bean:6,bk_can:6,bk_board:6,mk_std:0,mk_rapid:0,mk_tact:0,mk_heavy:0,mk_snp:0,ar_std:0,ar_lite:0,ar_plate:0,ar_heavy:0};/* models with a near mesh: shown within this many metres (0 = only the hooks use it) */
async function texture(url){
 const r=await fetchRetry(url);
 const bmp=await createImageBitmap(await r.blob(),{imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
 const t=new THREE.Texture(bmp);t.flipY=false;t.anisotropy=ANISO;t.needsUpdate=true;return t;
}
function modelMaterial(name){let m=null;A[name].scene.traverse(o=>{if(o.isMesh&&!m)m=o.material;});return m;}
const shadowOnly=new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false});
let DLEVEL=null;const DONE={};
/* first: the markers in use (the closest things to you), then the bunkers, then the boards */
export async function streamDetail(level,first=[]){
 DLEVEL=level;if(level==='low')return;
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
const upload=t=>{try{if(GATE.r&&!(GATE.busy&&GATE.busy()))GATE.r.initTexture(t);}catch(e){}return t;};
export async function detailFor(name,level){
 if(DONE[name])return DONE[name];
 return DONE[name]=(async()=>{try{
  /* 1. the sharp baked normal map, shared by every level of the model */
  const m=modelMaterial(name);
  if(A[name].userData.osn&&m){const t=upload(await texture('assets/tex/'+name+'_osn.webp'));const old=m.normalMap;m.normalMap=t;m.needsUpdate=true;if(old)old.dispose();fire(name+':osn',t);}
  if(level!=='high'||!(name in HD))return true;
  /* 2. the detailed near mesh (its own textures stripped: it uses the model's material) */
  const txt=await (await fetchRetry('assets/'+name+'_hd.json')).text();const j=JSON.parse(txt);
  delete j.images;delete j.textures;delete j.samplers;delete j.materials;for(const me of j.meshes)for(const pr of me.primitives)delete pr.material;
  const g=await new GLTFLoader().parseAsync(toGLB(JSON.stringify(j),false),'assets/');
  const hd=g.scene.children[0];hd.material=m;hd.castShadow=false;hd.receiveShadow=true;
  const near=HD[name];
  if(near>0)for(const lod of REG[name]||[]){
   const grp=new THREE.Group(),mesh=hd.clone();grp.add(mesh);
   /* shadows still come from the lighter mesh: an invisible copy that only draws into the shadow map */
   if(A[name].scene.children[0].castShadow){const sh=lod.levels[0].object.clone();sh.material=shadowOnly;sh.castShadow=true;grp.add(sh);}
   lod.levels[0].distance=near;lod.addLevel(grp,0);}
  fire(name,hd);
  /* 3. the markers: a 4096 colour map for the one in your hands */
  if(name.startsWith('mk_')){const t=await texture('assets/tex/'+name+'_base_hd.webp');t.colorSpace=THREE.SRGBColorSpace;upload(t);fire(name+':base',t);}
  await new Promise(r=>setTimeout(r,50));return true;
 }catch(e){console.warn('detail',name,e);return false;}})();
}
/* a LOD object from a model's lod0/lod1/lod2 nodes (cloned, sharing geometry and material) */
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
