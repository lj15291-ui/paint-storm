/* 造型: a whole outfit for the soldier, new shapes and new cloth, not a recolour. One per season.
   vest: a chest model fitted like the armour; parts: stiff pieces on the bones, given by where they sit on the standing
   soldier (metres, 1.8 m tall, facing +z; pair = also mirrored onto the right side; w or h = its size, or s = scale with org = placed by the model's own origin; as = made in that chest model's space and worn over it, like the sack with its straps); knit: a cloth pattern laid over the suit.
   Red for the red side; the blue side wears the same outfit in ice blue, so the teams stay easy to tell apart. Looks only. */
import * as THREE from 'three';
import {A,loadModel,fetchRetry,track} from './assets.js';
import {shadowOnly,dropCaster,calm} from './gfx.js';

export const OUTFITS=[{id:'none',n:'標準戰術服',rar:0,desc:'大家一開始都穿這套。'},
 {id:'santa',n:'聖誕老人',rar:3,sea:'xmas26',desc:'聖誕季限定造型：毛邊外套、聖誕帽、白鬍子面罩、毛靴，背上還有一袋禮物。紅隊穿紅的，藍隊會變成冰藍色。只改外觀。',vest:'of_vest',knit:'assets/tex/of_knit.webp',ks:2.6,hide:[.385],head:1,parts:[
  {m:'of_hat',b:'Head',org:1,s:[.375,.375,.375],p:[.002,1.749,.02],r:[-.26,0,0]},
  {m:'of_mask',b:'Head',org:1,s:[.355,.36,.31],p:[0,1.606,.0615],r:[0,0,0]},
  {m:'of_sack',as:'of_vest'},
  {m:'of_boot',b:'Foot',pair:1,h:.4,p:[.257,.196,.008],r:[0,-.913,0],skin:['Leg',.1,.25]},
  {m:'of_cuff',b:'ForeArm',pair:1,h:.17,p:[.312,1.06,.005],r:[-.38+Math.PI,0,.2],fp:1}]},
 /* the gift for the week the server stood still (sorry.js); never in a box, never for sale */
 {id:'storm',n:'風暴元老',rar:3,sea:'gift26',desc:'黑鋼護甲、閃電紋披掛，背上有一顆會發光的風暴核心。送給 2026 年 12 月伺服器停機時還在的玩家，不會再發。紅隊是紅布，藍隊是藍布。只改外觀。',vest:'of_vcoat',knit:'assets/tex/of_vcloth.webp',ks:4.6,hide:[.405,'of_vleg'],tuck:1,head:2,helm:'of_vhelm',glove:[.013,.013,.015],parts:[
  {m:'of_vhelm',b:'Head',h:.32,p:[0,1.655,.02],r:[0,0,0]},
  {m:'of_vcore',b:'Spine2',h:.3,p:[0,1.335,-.195],r:[0,Math.PI,0],glow:1},
  {m:'of_vpad',b:'Pad',pair:1,s:[-.35,.34,.34],p:[.245,1.425,-.005],r:[0,0,0]},
  {m:'of_vleg',b:'Foot',pair:1,s:[.56,.51,.53],p:[.262,.25,.041],r:[0,.28,0],skin:['Leg',.1,.25],lean:[-.165,.14]},
  {m:'of_varm',b:'ForeArm',pair:1,s:[.2,.205,.2],p:[.312,1.06,.005],r:[-.38,0,-.2],fp:1}]},
 /* bubble tea season */
 {id:'tea',n:'珍奶英雄',rar:3,sea:'tea27',hue:1,desc:'珍珠奶茶季限定造型：奶蓋頭盔插著吸管、珍珠彈帶、焦糖肩甲、紙杯護腕，背上還背著一整桶珍奶。紅隊穿紅的，藍隊會變成藍色。只改外觀。',vest:'of_tvest',knit:'assets/tex/of_tcloth.webp',ks:2.7,hide:[.405,'of_tleg'],tuck:1,head:2,helm:'of_thelm',glove:[.6,.52,.38],parts:[
  {m:'of_thelm',b:'Head',h:.37,p:[0,1.675,.022],r:[0,0,0]},
  {m:'of_tcore',b:'Spine2',h:.44,p:[0,1.33,-.235],r:[0,Math.PI,0]},
  {m:'of_tpad',b:'Pad',pair:1,s:[-.262,.275,.285],p:[.206,1.432,-.02],r:[0,-.35,-.4]},
  {m:'of_tleg',b:'Foot',pair:1,s:[.43,.51,.42],p:[.262,.25,.041],r:[0,-1.29,0],skin:['Leg',.1,.25],lean:[-.165,.14]},
  {m:'of_tarm',b:'ForeArm',pair:1,s:[.2,.205,.2],p:[.312,1.06,.005],r:[-.38,0,-.2],fp:1}]}];
export const outfitOf=id=>OUTFITS.find(o=>o.id===id)||OUTFITS[0];
const KN=new Map();
const knitTex=url=>{if(!KN.has(url))KN.set(url,(async()=>{const b=await createImageBitmap(await (await fetchRetry(url)).blob());const t=new THREE.CanvasTexture(b);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;})());return KN.get(url);};
/* everything an outfit needs, loaded once */
const RD=new Map();
export function loadOutfit(id){const o=outfitOf(id);if(!RD.has(o.id))RD.set(o.id,o.id==='none'?Promise.resolve(o):track((async()=>{const L=[...(o.vest?[loadModel(o.vest)]:[]),...(o.parts||[]).map(p=>loadModel(p.m))];await Promise.all(L.map(q=>q.catch(()=>{})));if(o.knit)try{o.tex=await knitTex(o.knit);}catch(e){}return o;})()));return RD.get(o.id);}
/* red cloth to ice blue for the blue side */
const swap='diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.bgr*vec3(1.25,1.12,1.),uCool*smoothstep(.04,.2,diffuseColor.r-max(diffuseColor.g,diffuseColor.b)));';
/* the storm outfit has a darker red with some blue in it */
const swapV='{float w=smoothstep(.012,.07,diffuseColor.r-max(diffuseColor.g,diffuseColor.b))*uCool;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(diffuseColor.b*.5,diffuseColor.g*1.2+diffuseColor.r*.2,diffuseColor.r*1.35),w);}';
/* pure red cloth to blue by its hue alone: brown leather, cream and caramel keep their colour (all outfits from the bubble tea season on) */
export const HUE=c=>`{float q=max(${c}.g,${c}.b)/max(${c}.r,.001),w=smoothstep(.34,.2,q)*smoothstep(.012,.05,${c}.r);${c}=mix(${c},vec3(${c}.r*.03+${c}.g*.3,${c}.r*.24+${c}.g*1.1,${c}.r*1.12),w);}`;
const swapH=HUE('diffuseColor.rgb');const OLD=/^of_(vest|hat|mask|sack|boot|cuff)$/;
export const coolOf=n=>OLD.test(n)?swap:/^of_v/.test(n)?swapV:'if(uCool>.5)'+swapH;
const coolKey=n=>OLD.test(n)?'':/^of_v/.test(n)?'V':'H';
const PM=new Map();
/* the white glass of the storm core shines and beats, blue-white for both teams */
const uBeat={value:1},SHINE='{float g=smoothstep(.5,.72,min(diffuseColor.r,min(diffuseColor.g,diffuseColor.b)));totalEmissiveRadiance+=vec3(.42,.8,1.)*g*uBeat;}';
function shine(m){if(m.userData.shine)return m;/* a copy of one that shines already */m.userData.shine=1;const p=m.onBeforeCompile,k=m.customProgramCacheKey?m.customProgramCacheKey():'';m.onBeforeCompile=(sh,r)=>{p&&p.call(m,sh,r);sh.uniforms.uBeat=uBeat;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uBeat;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+SHINE);};m.customProgramCacheKey=()=>k+'shine';m.onBeforeRender=()=>{const t=performance.now()/1000;uBeat.value=1.5+.7*Math.sin(t*3.1)+(Math.sin(t*1.7)>.93?1.6*Math.random():0);};return m;}
function partMat(name,cool,far,glow){const k=name+(cool?1:0)+(far?'f':'');let m=PM.get(k);if(m)return m;let s=null;(far||A[name].scene).traverse(q=>{if(q.isMesh&&!s)s=q.material;});m=s;
 if(far){if(cool){m=s.clone();m.onBeforeCompile=sh=>{sh.uniforms.uCool={value:1};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uCool;').replace('#include <color_fragment>','#include <color_fragment>\n'+coolOf(name));};m.customProgramCacheKey=()=>'partFarCool'+coolKey(name);}calm(m);if(glow)shine(m);PM.set(k,m);return m;}
 if(cool){m=s.clone();const p=s.onBeforeCompile;m.onBeforeCompile=(sh,r)=>{p&&p.call(m,sh,r);sh.uniforms.uCool={value:1};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uCool;').replace('#include <map_fragment>','#include <map_fragment>\n'+coolOf(name));};m.customProgramCacheKey=()=>(s.customProgramCacheKey?s.customProgramCacheKey():'')+'cool'+coolKey(name);}
 calm(m);if(glow)shine(m);PM.set(k,m);return m;}
/* one piece, ready to hang on a bone; S = the rig (its rest pose is known), side 1 left, -1 right */
function piece(S,p,side,cool,detail){
 const src=A[p.m];if(!src)return null;const ch=src.scene.children,mat=partMat(p.m,cool,null,p.glow),bx=new THREE.Box3(),v=new THREE.Vector3();
 {const n=ch[0];n.updateMatrix();const P=n.geometry.attributes.position;for(let i=0;i<P.count;i++)bx.expandByPoint(v.fromBufferAttribute(P,i).applyMatrix4(n.matrix));}
 const c=p.org?new THREE.Vector3():bx.getCenter(new THREE.Vector3()),z=bx.getSize(new THREE.Vector3()),k=p.s?1:(p.w?p.w/z.x:p.h/z.y),K=p.s||[k,k,k],u=S.H/1.8;
 const fr=ch.find(q=>q.material&&q.material.vertexColors)||null;/* the far version: colours in its corners */
 const mk=i=>{const q0=ch[Math.min(i,ch.length-1)],m=q0.clone();m.material=q0===fr?partMat(p.m,cool,fr,p.glow):mat;m.castShadow=!S.field;m.receiveShadow=true;m.userData.outfit=1;const g=new THREE.Group();g.add(m);g.children[0].position.sub(c);return g;};
 const sd=side>0?'Left':'Right';
 if(p.skin&&S.skinPiece){const w=S.hu/1.8,at=new THREE.Matrix4().compose(new THREE.Vector3(p.p[0]*side,p.p[1],p.p[2]).multiplyScalar(w),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.r[0],p.r[1]*side,p.r[2]*side)),new THREE.Vector3(K[0]*w*side,K[1]*w,K[2]*w)).multiply(new THREE.Matrix4().makeTranslation(-c.x,-c.y,-c.z)),sk=i=>S.skinPiece(p.m,i,at,[sd+p.b,sd+p.skin[0]],p.skin[1]*w,p.skin[2]*w,cool,p.lean&&[p.lean[0]*side,p.lean[1]*w]);
  let q;if(detail==='hi')q=sk(0);else{q=new THREE.LOD();q.addLevel(sk(0),0);q.addLevel(sk(1),3.5);if(fr)q.addLevel(sk(2),11);}S.mesh.parent.add(q);return q;}
 let o;if(detail==='hi')o=mk(0);else{o=new THREE.LOD();o.addLevel(mk(0),0);o.addLevel(mk(1),3);o.addLevel(mk(2),11);if(S.field&&fr&&!p.pair&&p.b!=='Head'||S.field&&fr&&p.m==='of_hat')o.add(shadowOnly(mk(2)));}
 const h=new THREE.Group();h.add(o);
 let bone=S.B[p.pair?sd+p.b:p.b],M0=S.restM[p.pair?sd+p.b:p.b];
 if(p.b==='Pad'&&S.padSetup){S.padSetup();const q=S.pads[side>0?0:1];bone=q.pad;M0=S.restM[sd+'Shoulder'].clone().multiply(new THREE.Matrix4().makeTranslation(q.arm.position));}/* a hinge at the shoulder that lifts with the arm but does not twist with it */
 if(!bone||!M0)return null;
 const R=M0.clone().invert();
 /* world matrix wanted in the rest pose, then into the bone's own frame */
 const W=new THREE.Matrix4().compose(new THREE.Vector3(p.p[0]*side,p.p[1],p.p[2]).multiplyScalar(u),new THREE.Quaternion().setFromEuler(new THREE.Euler(p.r?p.r[0]:0,(p.r?p.r[1]:0)*side,(p.r?p.r[2]:0)*side)),new THREE.Vector3(K[0]*u*side,K[1]*u,K[2]*u));
 h.matrixAutoUpdate=false;h.matrix.multiplyMatrices(R,W);h.userData.m=p.m;bone.add(h);return h;}
/* put an outfit on a rig (null or 'none' takes it off). fp: only the pieces seen in first person */
export function wear(S,id,{team=0,fp=false,detail='lod',armor=null}={}){
 S.outfitWant=id||'none';
 const off=()=>{for(const h of S.outfitParts||[]){h.parent&&h.parent.remove(h);h.traverse(q=>{if(q.userData.cast)dropCaster(q);});}S.outfitParts=[];S.outfitId='none';if(S.setKnit)S.setKnit(null);};
 if(!id||id==='none'){off();return Promise.resolve();}
 return loadOutfit(id).then(o=>{if(S.outfitWant!==id)return;off();S.outfitId=id;const cool=team===1;
  for(const p of o.parts||[]){if(fp&&!p.fp)continue;if(p.as){if(A[p.m]&&A[p.as]){const h=S.worn(p.m,detail,cool?1:0,p.as);h.userData.m=p.m;S.outfitParts.push(h);}continue;}for(const s of p.pair?[1,-1]:[1]){const h=piece(S,p,s,cool,fp?'hi':detail);if(h)S.outfitParts.push(h);}}
  if(o.tex&&S.setKnit)S.setKnit(o,cool);if(o.vest&&A[o.vest]&&armor)armor(o.vest);});
}
/* the hat alone, on a rig that keeps its ordinary suit */
export const hatOnly=(S,cool)=>loadModel('of_hat').then(()=>piece(S,OUTFITS.find(o=>o.id==='santa').parts[0],1,cool,'lod'));
/* the whole outfit standing by itself, for the season's box (metres; feet at 0) */
export async function outfitShow(id){const o=await loadOutfit(id),g=new THREE.Group(),v=new THREE.Vector3();
 const put=(n,sz,p,r,sd=1,as=n)=>{if(!A[n]||!A[as])return;const m=A[n].scene.children[0].clone(),b=A[as].scene.children[0],bx=new THREE.Box3();b.updateMatrix();const P=b.geometry.attributes.position;for(let i=0;i<P.count;i++)bx.expandByPoint(v.fromBufferAttribute(P,i).applyMatrix4(b.matrix));const c=sz.org?new THREE.Vector3():bx.getCenter(new THREE.Vector3()),z=bx.getSize(new THREE.Vector3()),k=sz.w?sz.w/z.x:sz.h/z.y,K=sz.s||[k,k,k],t=new THREE.Group(),q=new THREE.Group();t.add(m);m.position.sub(c);q.add(t);q.scale.set(K[0]*sd,K[1],K[2]);q.position.set(p[0]*sd,p[1],p[2]);if(r)q.rotation.set(r[0],r[1]*sd,r[2]*sd);g.add(q);};
 if(o.vest)put(o.vest,{h:.74},[0,1.14,0]);
 for(const p of o.parts||[])if(p.as)put(p.m,{h:.74},[0,1.14,0],null,1,p.as);else for(const s of p.pair?[1,-1]:[1])put(p.m,p,p.b==='Foot'?[p.p[0]*.6,p.p[1]+.42,p.p[2]+.03]:p.b==='ForeArm'?[.43,1.0,.06]:p.p,p.b==='ForeArm'?[0,.5,.12]:p.r,s);/* hung close together, as in a shop window */
 return g;}

