/* the indoor arena: concrete hall with the neon-strip wall panels, steel roof, light panels, turf field with boards and nets, inflatable bunkers */
import * as THREE from 'three';
import {A,lodObject,modelBounds,loadModel,onHD} from './assets.js';
import {sunShadows,stillChanged,shadowOnly,mergePlaced,copies,turned} from './gfx.js';
import {HX,HZ,BUNKERS,OBS} from './layout.js';
import {season,since} from './seasons.js';
import {FEST} from './fest.js';
import {SN} from './snowfeet.js';

export const HALL={X:HX+4,Z:HZ+5,H:10};
export const W={bunkers:[],obs:OBS,solid:[]};
export {HX,HZ};

function canvasTex(w,h,draw,srgb=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;}

/* artificial turf: green noise with mown stripes; field lines are separate meshes so they stay sharp */
/* artificial turf: fine fibre noise + soft patches + faint mowing stripes, at 1024 px */
function turfTex(){
 return canvasTex(1024,1024,(g,w,h)=>{
  g.fillStyle='#3f7a30';g.fillRect(0,0,w,h);
  /* soft patches: a few big blurred blobs */
  for(let i=0;i<60;i++){const x=Math.random()*w,y=Math.random()*h,r=40+Math.random()*120,gr=g.createRadialGradient(x,y,0,x,y,r);const l=Math.random()<.5;gr.addColorStop(0,l?'rgba(120,170,80,.16)':'rgba(20,50,20,.16)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}
  const id=g.getImageData(0,0,w,h),p=id.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4,n=(Math.random()-.5)*46,f=(Math.random()<.04?28:0),s=((x>>7)&1)?7:-5;p[i]+=n*.45+s*.4+f*.6;p[i+1]+=n*.8+s+f;p[i+2]+=n*.35+s*.3+f*.3;}
  g.putImageData(id,0,0);
 });
}
function floorTex(){
 return canvasTex(512,512,(g,w,h)=>{
  g.fillStyle='#55585e';g.fillRect(0,0,w,h);
  const id=g.getImageData(0,0,w,h),p=id.data;
  for(let i=0;i<p.length;i+=4){const n=(Math.random()-.5)*16;p[i]+=n;p[i+1]+=n;p[i+2]+=n;}
  g.putImageData(id,0,0);g.strokeStyle='rgba(0,0,0,.25)';g.lineWidth=2;g.strokeRect(1,1,w-2,h-2);
 });
}
function boardTex(text,col){
 return canvasTex(1024,128,(g,w,h)=>{
  const gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#1d2027');gr.addColorStop(1,'#0e1014');g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.fillStyle=col;g.fillRect(0,0,w,8);g.fillRect(0,h-8,w,8);
  let fs=64;g.textBaseline='middle';g.fillStyle='#f4f6fb';g.textAlign='center';
  do{g.font=`800 ${fs}px system-ui,"Noto Sans TC",sans-serif`;fs-=2;}while(g.measureText(text).width>w*.86&&fs>20);
  g.fillText(text,w/2,h/2+4);
 });
}
function netTex(){
 return canvasTex(64,64,(g,w,h)=>{g.clearRect(0,0,w,h);g.strokeStyle='rgba(20,22,26,.85)';g.lineWidth=2;g.beginPath();g.moveTo(0,1);g.lineTo(w,1);g.moveTo(1,0);g.lineTo(1,h);g.stroke();},false);
}

/* the places to play. Each has its own group in the scene, its own bunkers and footprints; switching swaps what the rest of the
   game reads (W.bunkers for paint, OBS for walking, sight and the computer players) and the light. Both fields are the same size. */
export const MAPS={arena:{name:'室內漆彈館',tag:'充氣掩體 · 人工草皮'},forest:{name:'野外樹林',tag:'木頭掩體 · 視線多變'},snow:{name:'聖誕雪林',tag:'季節限定 · 傍晚下雪',season:1},shop:{name:'珍奶店',tag:'吧檯 · 沙發 · 廚房倉庫',from:'2027-01-06'}};
const open=k=>!MAPS[k].from||since(MAPS[k].from);
/* the fields a mode can be played on now (the snowy wood only while the Christmas season runs) */
export const mapsFor=mode=>mode==='snow'?['snow','arena']:(FEST[mode]&&FEST[mode].maps?FEST[mode].maps:['arena','forest','shop',...((season()||{}).maps||[])]).filter(open);
const PLACE={};let LIGHT=null,SCN=null,QQ=null;W.map='arena';
export function setMap(id){
 const P=PLACE[id];if(!P)return false;if(W.map===id&&P.on)return true;
 for(const k in PLACE){PLACE[k].on=k===id;if(PLACE[k].group!==P.group)PLACE[k].group.visible=false;}
 P.group.visible=true;OBS.length=0;for(const o of P.obs)OBS.push(o);W.bunkers=P.bunkers;W.map=id;W.open=!!P.open;W.wall=P.wall||0;if(!P.snow)SN.off();P.show&&P.show();
 const L=P.light;LIGHT.hemi.color.set(L.sky);LIGHT.hemi.groundColor.set(L.gnd);LIGHT.hemi.intensity=L.amb;LIGHT.sun.color.set(L.sun);LIGHT.sun.intensity=L.sunI;LIGHT.sun.position.set(...L.sunP);LIGHT.fill.color.set(L.fill);LIGHT.fill.intensity=L.fillI;LIGHT.fill.position.set(...L.fillP);
 SCN.background=L.bg;SCN.fog.color.set(L.fog[0]);SCN.fog.near=L.fog[1];SCN.fog.far=L.fog[2];if(L.env!==undefined)SCN.environment=L.env||LIGHT.env;
 stillChanged();return true;
}
export const hasMap=id=>!!PLACE[id];
export const placeOf=id=>PLACE[id]&&PLACE[id].group;
/* the scenery of the maps that are not being played */
export const otherMaps=()=>Object.values(PLACE).filter(p=>!p.on).map(p=>p.group);
/* a map's builder registers what it made: {group, obs, bunkers, light, open (no hall: balls fly out over the edge), show} */
export function addMap(id,p){PLACE[id]=p;}
/* the outdoor maps are fetched and built the first time they are chosen */
export async function loadMap(id,onProgress){if(PLACE[id])return true;if(id==='shop')await (await import('./teashop.js')).buildShop(SCN,QQ,onProgress);else{const m=await import('./forest.js');await m.buildForest(SCN,QQ,onProgress,id);}return !!PLACE[id];}
/* the hall's lights: 1 = on, near 0 = the power is out (picture darkened, lamps and screens off) */
export function dim(r,k){r.toneMappingExposure=k;const q=k>=.97?1:Math.max(0,k-.14)*.8;if(W.lamp)W.lamp.color.set(0xfff8ec).multiplyScalar(2.2*q+.012);if(W.scr)W.scr.color.setScalar(q+.01);}
export {canvasTex};

export function buildWorld(scene0,Q){
 SCN=scene0;QQ=Q;const scene=new THREE.Group();scene.name='arena';scene0.add(scene);W.arena=scene;
 const X=HALL.X,Z=HALL.Z,H=HALL.H;
 /* lights: hemisphere + one shadowed key light from the roof + the glow of the panels */
 const hemi=new THREE.HemisphereLight(0xe9edf6,0x3a3e45,.8);scene0.add(hemi);
 const sun=new THREE.DirectionalLight(0xfff4e4,2.3);sun.position.set(-14,40,9);sun.target.position.set(0,0,0);
 if(Q.shadows){sun.castShadow=true;const s=sun.shadow;s.mapSize.set(Q.shadowSize,Q.shadowSize);const c=s.camera;c.left=-HX-3;c.right=HX+3;c.top=HZ+3;c.bottom=-HZ-3;c.near=10;c.far=70;s.bias=-.0004;s.normalBias=.03;sunShadows(Q.renderer,sun,2048);}
 scene0.add(sun,sun.target);
 const fill=new THREE.DirectionalLight(0xdfe6f2,.45);fill.position.set(10,20,-15);scene0.add(fill);
 scene0.background=new THREE.Color(0x1b1d22);scene0.fog=new THREE.Fog(0x24262c,45,130);
 LIGHT={hemi,sun,fill,env:scene0.environment};

 /* hall floor around the field */
 {const t=floorTex();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(X/2,Z/2);
  const m=new THREE.Mesh(new THREE.PlaneGeometry(2*X,2*Z),new THREE.MeshStandardMaterial({map:t,color:0xa0a3a8,roughness:.85}));m.rotation.x=-Math.PI/2;m.position.y=-.01;m.receiveShadow=true;scene.add(m);}
 /* turf field */
 /* the user's turf model, rendered from straight above into a seamless 50 cm tile (colour + blade relief), with wide mowing
    stripes and slow colour drift laid over it in the shader so the repeat never shows */
 {const TILE=.5,t=A.turf_col,nt=A.turf_nrm;for(const x of [t,nt]){x.wrapS=x.wrapT=THREE.RepeatWrapping;x.repeat.set(2*HX/TILE,2*HZ/TILE);x.anisotropy=16;x.needsUpdate=true;}
  const tm=new THREE.MeshStandardMaterial({map:t,normalMap:nt,normalScale:new THREE.Vector2(.9,.9),roughness:.95,envMapIntensity:.4});
  tm.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
   { vec2 m=vMapUv*${TILE.toFixed(2)};/* metres */
     float stripe=smoothstep(-.08,.08,sin(m.x*3.14159/3.2));
     float drift=sin(m.x*.21+m.y*.13)*.5+sin(m.x*.07-m.y*.29+1.7)*.5;
     diffuseColor.rgb*=(.95+.09*stripe)*(1.+.07*drift); }`);};
  const m=new THREE.Mesh(new THREE.PlaneGeometry(2*HX,2*HZ),tm);m.rotation.x=-Math.PI/2;m.receiveShadow=true;m.name='turf';scene.add(m);W.turf=m;
  const lm=new THREE.MeshBasicMaterial({color:0xf2f2f2,polygonOffset:true,polygonOffsetFactor:-2});
  const line=(w,d,x,z)=>{const l=new THREE.Mesh(new THREE.PlaneGeometry(w,d),lm);l.rotation.x=-Math.PI/2;l.position.set(x,.005,z);scene.add(l);};
  line(2*HX,.12,0,0);line(2*HX,.1,0,HZ-6);line(2*HX,.1,0,-HZ+6);line(.1,2*HZ,0,0);
  const ring=new THREE.Mesh(new THREE.RingGeometry(2.9,3.02,64),lm);ring.rotation.x=-Math.PI/2;ring.position.y=.005;scene.add(ring);}

 /* turf blades (mid quality and up): short tufts standing out of the turf, only round you. One patch of them goes along with the
    camera and repeats itself (each blade stays where it is until it leaves the patch on one side and comes in on the other) */
 if(Q.grass){
  const T=17,n=Math.round(T*T*Q.grass),w=.006,P=new Float32Array(n*18),B=new Float32Array(n*12),K=new Uint8Array(n*24),o=new THREE.Object3D(),v=new THREE.Vector3(),c=new THREE.Color(),F=[-w,0,0,w,0,0,0,1,0,0,0,-w,0,0,w,0,1,0];
  for(let i=0;i<n;i++){const bx=Math.random()*T,bz=Math.random()*T;o.rotation.set((Math.random()-.5)*.5,Math.random()*6.28,(Math.random()-.5)*.5);o.scale.set(1+Math.random()*1.5,.025+Math.random()*.045,1);o.updateMatrix();
   c.setRGB(.255+Math.random()*.08,.425+Math.random()*.13,.1+Math.random()*.05);const q=[c.r*255,c.g*255,c.b*255];
   for(let k=0;k<6;k++){v.set(F[k*3],F[k*3+1],F[k*3+2]).applyMatrix4(o.matrix);P.set([v.x,v.y,v.z],(i*6+k)*3);B.set([bx,bz],(i*6+k)*2);K.set([q[0],q[1],q[2],255],(i*6+k)*4);}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setAttribute('aB',new THREE.BufferAttribute(B,2));g.setAttribute('aC',new THREE.BufferAttribute(K,4,true));
  const U={uC:{value:new THREE.Vector2()}},gm=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide});gm.defines={USE_COLOR:''};
  /* all blades light like the turf they stand on: normal straight up */
  gm.onBeforeCompile=q=>{q.uniforms.uC=U.uC;q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 aB;attribute vec4 aC;uniform vec2 uC;').replace('#include <color_pars_vertex>','varying vec3 vColor;').replace('#include <color_vertex>','')
    .replace('#include <beginnormal_vertex>','vec3 objectNormal=vec3(0.,1.,0.);').replace('#include <begin_vertex>',`vec2 g=mod(aB-uC,${T.toFixed(1)})-${(T/2).toFixed(1)}+uC;float gk=smoothstep(${(T*.5).toFixed(2)},${(T*.32).toFixed(2)},distance(g,uC))*step(abs(g.x),${(HX-.3).toFixed(3)})*step(abs(g.y),${(HZ-.3).toFixed(3)});
     vec3 transformed=position*vec3(1.,gk,1.)+vec3(g.x,0.,g.y);if(gk<=0.)transformed=vec3(0.,-9.,0.);vColor=pow(aC.rgb,vec3(2.2))*(sin(g.x*1.0472)>0.?1.06:.97);`);
   q.fragmentShader=q.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0')).replace('#include <color_pars_fragment>','varying vec3 vColor;').replace('#include <color_fragment>','diffuseColor.rgb*=vColor;');};
  const m=new THREE.Mesh(g,gm);m.frustumCulled=false;m.receiveShadow=true;m.onBeforeRender=(r,sc,cam)=>{const e=cam.matrixWorld.elements,h=Math.hypot(e[8],e[10])||1;U.uC.value.set(e[12]-e[8]/h*T*.3,e[14]-e[10]/h*T*.3);};
  scene.add(m);W.blades=m;
 }
 /* walls: the user's concrete panel with neon strips, tiled all round; the strips glow */
 {const TW=9,TH=TW*1060/2048;
  const wall=(len,x,z,ry)=>{
   const c=A.wall_col.clone(),e=A.wall_emi.clone();for(const t of [c,e]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(len/TW,H/TH);t.anisotropy=8;t.needsUpdate=true;}
   const m=new THREE.Mesh(new THREE.PlaneGeometry(len,H),new THREE.MeshStandardMaterial({map:c,emissive:0xffffff,emissiveMap:e,emissiveIntensity:1.15,roughness:.85}));
   m.position.set(x,H/2,z);m.rotation.y=ry;m.receiveShadow=true;scene.add(m);};
  wall(2*X,0,-Z,0);wall(2*X,0,Z,Math.PI);wall(2*Z,-X,0,Math.PI/2);wall(2*Z,X,0,-Math.PI/2);}

 /* roof: dark metal deck, steel trusses, rows of light panels */
 {const deck=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#2a2d33';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=32){g.fillStyle='#363a41';g.fillRect(x,0,14,h);}});deck.wrapS=deck.wrapT=THREE.RepeatWrapping;deck.repeat.set(X/2,Z/2);
  const c=new THREE.Mesh(new THREE.PlaneGeometry(2*X,2*Z),new THREE.MeshBasicMaterial({map:deck,color:0x8a909a}));c.rotation.x=Math.PI/2;c.position.y=H;scene.add(c);
  const steel=new THREE.MeshStandardMaterial({color:0x5d636c,roughness:.6,metalness:.6});
  const box=new THREE.BoxGeometry(1,1,1),inst=[];
  const bar=(x,y,z,sx,sy,sz,ry=0,rz=0)=>{const o=new THREE.Object3D();o.position.set(x,y,z);o.rotation.set(0,ry,rz);o.scale.set(sx,sy,sz);o.updateMatrix();inst.push(o.matrix.clone());};
  for(let z=-Z+3.5;z<Z;z+=7){bar(0,H-.3,z,2*X,.22,.22);bar(0,H-2,z,2*X,.18,.18);
   for(let x=-X+1.5;x<X-1;x+=3){bar(x,H-1.15,z,.08,1.9,.08,0,(x/3|0)%2?.6:-.6);}}
  for(let x=-X+4;x<X;x+=8)bar(x,H-.35,0,.16,.16,2*Z,0,0);
  const im=new THREE.InstancedMesh(box,steel,inst.length);inst.forEach((m,i)=>im.setMatrixAt(i,m));scene.add(im);
  const lp=new THREE.MeshBasicMaterial({color:new THREE.Color(0xfff8ec).multiplyScalar(2.2),toneMapped:false}),lg=new THREE.BoxGeometry(3.2,.1,1.1),pts=[];W.lamp=lp;
  for(let z=-Z+7;z<Z-3;z+=7)for(let x=-X+4.5;x<X-3;x+=(2*X-9)/5)pts.push([x,z]);
  const L=new THREE.InstancedMesh(lg,lp,pts.length);pts.forEach(([x,z],i)=>{const o=new THREE.Object3D();o.position.set(x,H-2.2,z);o.updateMatrix();L.setMatrixAt(i,o.matrix);});scene.add(L);}

 /* LED boards round the field (the user's board model) playing the PAINT STORM loop, nets above them on steel poles */
 {const BL=4,k=BL/1.0,vid=document.createElement('video');vid.src='assets/board.mp4';vid.muted=true;vid.loop=true;vid.playsInline=true;vid.setAttribute('playsinline','');vid.crossOrigin='anonymous';vid.preload='auto';
  W.video=vid;const vt=new THREE.VideoTexture(vid);vt.colorSpace=THREE.SRGBColorSpace;
  const scrM=new THREE.MeshBasicMaterial({map:vt,toneMapped:false});W.scr=scrM;
  const scrG=new THREE.PlaneGeometry(.94,.23);
  const bm=A.bk_board.scene.children[0];bm.updateMatrix();const bmat=turned(bm.material),side=[[],[],[],[]],M4=(x,y,z,ry,sx,sy,sz)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),ry),new THREE.Vector3(sx,sy,sz));
  const place=(q,x,z,ry,len)=>side[q].push([M4(x,0,z,ry,k*len/BL,k,k).multiply(bm.matrix),M4(x,0,z,ry,1,1,1).multiply(M4(0,.16*k,-.053*k,Math.PI,k*len/BL,k,1))]);
  /* along x (ends) and along z (sides); screen on the field edge */
  const nx=Math.round(2*HX/BL),lx=2*HX/nx,nz=Math.round(2*HZ/BL),lz=2*HZ/nz,off=.053*k;
  for(let i=0;i<nx;i++){const x=-HX+lx*(i+.5);place(0,x,HZ+off,0,lx);place(1,x,-HZ-off,Math.PI,lx);}
  for(let i=0;i<nz;i++){const z=-HZ+lz*(i+.5);place(2,HX+off,z,Math.PI/2,lz);place(3,-HX-off,z,-Math.PI/2,lz);}
  /* one draw for the boards of each side, one for their screens */
  for(const L of side){scene.add(copies(bm.geometry,bmat,L.map(q=>q[0])),copies(scrG,scrM,L.map(q=>q[1])));}
  W.boardH=.283*k;
  const nt=A.net.clone();nt.colorSpace=THREE.SRGBColorSpace;nt.wrapS=nt.wrapT=THREE.RepeatWrapping;nt.anisotropy=8;nt.needsUpdate=true;
  const NB=W.boardH,NT=7.3,T=.6;/* one texture tile = 0.6 m of net */
  const net=(len,x,z,ry)=>{const t=nt.clone();t.needsUpdate=true;t.repeat.set(len/T,(NT-NB)/T);
   const m=new THREE.Mesh(new THREE.PlaneGeometry(len,NT-NB),new THREE.MeshLambertMaterial({map:t,transparent:true,alphaTest:.15,side:THREE.DoubleSide,depthWrite:false}));
   m.position.set(x,NB+(NT-NB)/2,z);m.rotation.y=ry;m.renderOrder=2;scene.add(m);};
  net(2*HX,0,-HZ-off,0);net(2*HX,0,HZ+off,0);net(2*HZ,-HX-off,0,Math.PI/2);net(2*HZ,HX-(-off),0,Math.PI/2);
  const poles=[];for(let i=0;i<=nx;i+=2){const x=-HX+lx*i;poles.push([x,HZ+off],[x,-HZ-off]);}for(let i=2;i<nz;i+=2){const z=-HZ+lz*i;poles.push([HX+off,z],[-HX-off,z]);}
  const pm=A.bk_pole.scene.children[0];pm.updateMatrix();scene.add(copies(pm.geometry,turned(pm.material),poles.map(([x,z])=>M4(x,0,z,0,1.1,NT,1.1).multiply(pm.matrix))));}

 /* bunkers */
 const casts=[];for(const b of BUNKERS)placeBunker(scene,casts,...b);
 if(Q.shadows)scene.add(shadowOnly(new THREE.Mesh(mergePlaced(casts),new THREE.MeshBasicMaterial()),false));/* the shadows of all bunkers: one light shape */
 /* soft contact shadow under every bunker */
 {const t=canvasTex(128,128,(g)=>{const gr=g.createRadialGradient(64,64,8,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.75)');gr.addColorStop(.55,'rgba(0,0,0,.3)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);});
  const m=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,opacity:.5,polygonOffset:true,polygonOffsetFactor:-2}),g=new THREE.PlaneGeometry(1,1);
  for(const o of OBS){const s=new THREE.Mesh(g,m);s.rotation.x=-Math.PI/2;s.position.set(o.x,.012,o.z);s.scale.set(o.w+1.4,o.d+1.4,1);s.renderOrder=1;scene.add(s);}}
 hvac(scene);
 addMap('arena',{group:scene,obs:OBS.slice(),bunkers:W.bunkers,on:true,light:{sky:0xe9edf6,gnd:0x3a3e45,amb:.8,sun:0xfff4e4,sunI:2.3,sunP:[-14,40,9],fill:0xdfe6f2,fillI:.45,fillP:[10,20,-15],bg:scene0.background,fog:[0x24262c,45,130],env:null}});
 return {sun};
}

/* place a bunker model so that it fills the collider box w x h x d (same rules as v1.3). What is drawn (and what paint and hit
   tests use) is the light mesh, 2-3k triangles with the fine one's look baked on; far away an even lighter one. On high
   quality the fine mesh takes over within a few steps (assets.js). */
const LOD_D=[0,17];
const BKG={bean:.074};/* the bean bag's straps hang below the bag: sit the bag body on the floor */
function placeBunker(scene,casts,id,x,z,w,h,d,ry,opt){
 const C=modelBounds('bk_'+id),s=C.size,cx=(C.min.x+C.max.x)/2,cz=(C.min.z+C.max.z)/2;
 const m=lodObject('bk_'+id,LOD_D),grp=new THREE.Group();grp.position.set(x,0,z);grp.rotation.y=ry||0;grp.add(m);
 if(opt&&opt.upright){m.rotation.z=Math.PI/2;m.scale.set(h/s.x,w/s.y,d/s.z);m.position.set(w/2+C.min.y*w/s.y,-cx*h/s.x+h/2,-cz*d/s.z);}
 else{const mx=opt&&opt.mirror?-1:1,g0=BKG[id]!==undefined?BKG[id]:C.min.y,sy=h/(C.max.y-g0);
  m.scale.set(mx*w/s.x,sy,d/s.z);m.position.set(-mx*cx*w/s.x,-g0*sy,-cz*d/s.z);if(opt&&opt.turn)m.rotation.y=opt.turn;}
 scene.add(grp);grp.updateMatrixWorld(true);
 let col=null;m.levels[0].object.traverse(o=>{if(o.isMesh&&!col)col=o;});m.levels[m.levels.length-1].object.traverse(o=>{if(o.isMesh)casts.push([o.geometry,o.matrixWorld]);});
 grp.userData.col=col;grp.userData.id=id;grp.userData.box=new THREE.Box3().setFromObject(m.levels[0].object);grp.userData.lod=m;
 W.bunkers.push(grp);
}

/* central air conditioning (the user's duct and diffuser models), loaded after the hall is up:
   two main ducts run the length of the roof between the light rows, joined by a cross duct near one end that is fed through
   the end wall; square diffusers hang under the ducts, one per roof bay, blowing down onto the field */
function hvac(scene){
 Promise.all(['hv_pipe','hv_duct','hv_vent'].map(n=>loadModel(n))).then(()=>{
  const g=new THREE.Group();g.name='hvac';
  const Y=8.95,PS=1.6,PH=.298*PS,SEG=3,TX=9,ZW=HALL.Z,ES=.95,VS=.62;
  const L={hv_pipe:[],hv_duct:[],hv_vent:[]},o=new THREE.Object3D(),put=n=>{const q=A[n].scene.children[0];o.updateMatrix();q.updateMatrix();L[n].push(o.matrix.clone().multiply(q.matrix));o.rotation.set(0,0,0);o.scale.set(1,1,1);};
  /* a straight run: the pipe model is 1 m long on z, .374 wide, .298 high (bottom at 0) */
  const run=(x0,z0,x1,z1)=>{const len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(len/SEG)),ry=Math.atan2(x1-x0,z1-z0);
   for(let i=0;i<n;i++){const a=(i+.5)/n;o.scale.set(PS,PS,len/n+.02);o.rotation.y=ry;o.position.set(x0+(x1-x0)*a,Y-PH/2,z0+(z1-z0)*a);put('hv_pipe');}};
  const zEnd=ZW-4.5;
  for(const sx of [-1,1])run(sx*TX,-ZW,sx*TX,zEnd);
  /* the 90-degree bends: the elbow model turns from an opening facing +z (centre x -.19) to one facing +x (centre z -.235) */
  const bend=[];for(const sx of [-1,1]){const q=A.hv_duct.scene.children[0].clone(),w=new THREE.Group();w.add(q);q.castShadow=q.receiveShadow=false;w.scale.set(-sx*ES,ES,ES);w.rotation.y=Math.PI;w.position.set(sx*(TX-.19*ES),Y-.315*ES,zEnd+.5*ES);bend.push(w);}/* one of the two is mirrored, so these stay single */
  const zc=zEnd+.735*ES,xc=TX-.68*ES;
  run(-xc,zc,xc,zc);
  run(0,zc+PS*.187,0,ZW);/* the feed through the end wall */
  /* diffusers: face down, collar up into the duct; one per roof bay. They face the floor, away from the roof lights: plain white with a little glow */
  for(let z=-ZW+3.5;z<zEnd-1;z+=7)for(const sx of [-1,1]){o.scale.setScalar(VS);o.rotation.x=Math.PI/2;o.position.set(sx*TX,Y-PH/2+.17*VS-.06,z-.5*VS);put('hv_vent');}
  const pq=A.hv_pipe.scene.children[0],vq=A.hv_vent.scene.children[0];
  g.add(copies(pq.geometry,turned(pq.material),L.hv_pipe),copies(vq.geometry,new THREE.MeshStandardMaterial({color:0xdfe2e6,roughness:.7,emissive:0x3a3d42}),L.hv_vent),...bend);
  scene.add(g);
 }).catch(e=>console.warn('hvac',e));
}
