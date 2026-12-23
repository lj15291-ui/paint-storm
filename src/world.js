/* the indoor arena: concrete hall with the neon-strip wall panels, steel roof, light panels, turf field with boards and nets, inflatable bunkers */
import * as THREE from 'three';
import {A,lodObject,modelBounds,loadModel} from './assets.js';
import {HX,HZ,BUNKERS,OBS} from './layout.js';
import {season} from './season.js';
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
export const MAPS={arena:{name:'室內漆彈館',tag:'充氣掩體 · 人工草皮'},forest:{name:'野外樹林',tag:'木頭掩體 · 視線多變'},snow:{name:'聖誕雪林',tag:'季節限定 · 傍晚下雪',season:1}};
/* the fields a mode can be played on now (the snowy wood only while the Christmas season runs) */
export const mapsFor=mode=>mode==='snow'?['snow','arena']:season()?['arena','forest','snow']:['arena','forest'];
const PLACE={};let LIGHT=null,SCN=null,QQ=null;W.map='arena';
export function setMap(id){
 const P=PLACE[id];if(!P)return false;if(W.map===id&&P.on)return true;
 for(const k in PLACE){PLACE[k].on=k===id;if(PLACE[k].group!==P.group)PLACE[k].group.visible=false;}
 P.group.visible=true;OBS.length=0;for(const o of P.obs)OBS.push(o);W.bunkers=P.bunkers;W.map=id;W.open=!!P.open;if(!P.snow)SN.off();P.show&&P.show();
 const L=P.light;LIGHT.hemi.color.set(L.sky);LIGHT.hemi.groundColor.set(L.gnd);LIGHT.hemi.intensity=L.amb;LIGHT.sun.color.set(L.sun);LIGHT.sun.intensity=L.sunI;LIGHT.sun.position.set(...L.sunP);LIGHT.fill.color.set(L.fill);LIGHT.fill.intensity=L.fillI;LIGHT.fill.position.set(...L.fillP);
 SCN.background=L.bg;SCN.fog.color.set(L.fog[0]);SCN.fog.near=L.fog[1];SCN.fog.far=L.fog[2];if(L.env!==undefined)SCN.environment=L.env||LIGHT.env;
 return true;
}
export const hasMap=id=>!!PLACE[id];
/* a map's builder registers what it made: {group, obs, bunkers, light, open (no hall: balls fly out over the edge), show} */
export function addMap(id,p){PLACE[id]=p;}
/* the outdoor maps are fetched and built the first time they are chosen */
export async function loadMap(id,onProgress){if(PLACE[id])return true;const m=await import('./forest.js');await m.buildForest(SCN,QQ,onProgress);return !!PLACE[id];}
/* the hall's lights: 1 = on, near 0 = the power is out (picture darkened, lamps and screens off) */
export function dim(r,k){r.toneMappingExposure=k;const q=k>=.97?1:Math.max(0,k-.14)*.8;if(W.lamp)W.lamp.color.set(0xfff8ec).multiplyScalar(2.2*q+.012);if(W.scr)W.scr.color.setScalar(q+.01);}
export {canvasTex};

export function buildWorld(scene0,Q){
 SCN=scene0;QQ=Q;const scene=new THREE.Group();scene.name='arena';scene0.add(scene);W.arena=scene;
 const X=HALL.X,Z=HALL.Z,H=HALL.H;
 /* lights: hemisphere + one shadowed key light from the roof + the glow of the panels */
 const hemi=new THREE.HemisphereLight(0xe9edf6,0x3a3e45,.8);scene0.add(hemi);
 const sun=new THREE.DirectionalLight(0xfff4e4,2.3);sun.position.set(-14,40,9);sun.target.position.set(0,0,0);
 if(Q.shadows){sun.castShadow=true;const s=sun.shadow;s.mapSize.set(Q.shadowSize,Q.shadowSize);const c=s.camera;c.left=-HX-3;c.right=HX+3;c.top=HZ+3;c.bottom=-HZ-3;c.near=10;c.far=70;s.bias=-.0004;s.normalBias=.03;}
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

 /* turf blades (mid / high quality): short tufts standing out of the turf, kept off the bunkers */
 if(Q.grass){
  const n=Q.grass,blade=new THREE.BufferGeometry(),w=.006;
  /* two crossed fibres drawn from both sides, all with an upward normal so they light like the turf (and take shadows);
     the shader keeps that normal on the back faces too, so one triangle per fibre does */
  const P=[-w,0,0, w,0,0, 0,1,0,  0,0,-w, 0,0,w, 0,1,0];
  blade.setAttribute('position',new THREE.Float32BufferAttribute(P,3));blade.setAttribute('normal',new THREE.Float32BufferAttribute(new Array(18).fill(0).map((_,i)=>i%3===1?1:0),3));
  const gm=new THREE.MeshLambertMaterial({color:0xffffff,side:THREE.DoubleSide});
  gm.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'));};
  const im=new THREE.InstancedMesh(blade,gm,n),o=new THREE.Object3D(),col=new THREE.Color();let k=0;
  for(let i=0;i<n*3&&k<n;i++){
   const x=(Math.random()*2-1)*(HX-.3),z=(Math.random()*2-1)*(HZ-.3);
   let bad=false;for(const b of OBS){if(Math.abs(x-b.x)<b.w/2+.1&&Math.abs(z-b.z)<b.d/2+.1){bad=true;break;}}if(bad)continue;
   o.position.set(x,0,z);o.rotation.set((Math.random()-.5)*.5,Math.random()*6.28,(Math.random()-.5)*.5);const h=.025+Math.random()*.045;o.scale.set(1+Math.random()*1.5,h,1);o.updateMatrix();im.setMatrixAt(k,o.matrix);
   const s=Math.sin(x*3.14159/3.2)>0?.05:-.02;col.setRGB(.25+s*.5+Math.random()*.08,.42+s+Math.random()*.12,.1+Math.random()*.05,THREE.SRGBColorSpace);im.setColorAt(k,col);k++;}
  im.count=k;im.receiveShadow=true;scene.add(im);W.blades=im;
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
  const place=(x,z,ry,len)=>{const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;const m=lodObject('bk_board',[0,14,36]);m.scale.set(k*len/BL,k,k);g.add(m);
   const s=new THREE.Mesh(scrG,scrM);s.position.set(0,.16*k,-.053*k);s.scale.set(k*len/BL,k,1);s.rotation.y=Math.PI;g.add(s);scene.add(g);};
  /* along x (ends) and along z (sides); screen on the field edge */
  const nx=Math.round(2*HX/BL),lx=2*HX/nx,nz=Math.round(2*HZ/BL),lz=2*HZ/nz,off=.053*k;
  for(let i=0;i<nx;i++){const x=-HX+lx*(i+.5);place(x,HZ+off,0,lx);place(x,-HZ-off,Math.PI,lx);}
  for(let i=0;i<nz;i++){const z=-HZ+lz*(i+.5);place(HX+off,z,Math.PI/2,lz);place(-HX-off,z,-Math.PI/2,lz);}
  W.boardH=.283*k;
  const nt=A.net.clone();nt.colorSpace=THREE.SRGBColorSpace;nt.wrapS=nt.wrapT=THREE.RepeatWrapping;nt.anisotropy=8;nt.needsUpdate=true;
  const NB=W.boardH,NT=7.3,T=.6;/* one texture tile = 0.6 m of net */
  const net=(len,x,z,ry)=>{const t=nt.clone();t.needsUpdate=true;t.repeat.set(len/T,(NT-NB)/T);
   const m=new THREE.Mesh(new THREE.PlaneGeometry(len,NT-NB),new THREE.MeshLambertMaterial({map:t,transparent:true,alphaTest:.15,side:THREE.DoubleSide,depthWrite:false}));
   m.position.set(x,NB+(NT-NB)/2,z);m.rotation.y=ry;m.renderOrder=2;scene.add(m);};
  net(2*HX,0,-HZ-off,0);net(2*HX,0,HZ+off,0);net(2*HZ,-HX-off,0,Math.PI/2);net(2*HZ,HX-(-off),0,Math.PI/2);
  const poles=[];for(let i=0;i<=nx;i+=2){const x=-HX+lx*i;poles.push([x,HZ+off],[x,-HZ-off]);}for(let i=2;i<nz;i+=2){const z=-HZ+lz*i;poles.push([HX+off,z],[-HX-off,z]);}
  for(const [x,z] of poles){const p=lodObject('bk_pole',[0,14,36]);p.scale.set(1.1,NT,1.1);p.position.set(x,0,z);scene.add(p);}}

 /* bunkers */
 for(const b of BUNKERS)placeBunker(scene,...b);
 /* soft contact shadow under every bunker */
 {const t=canvasTex(128,128,(g)=>{const gr=g.createRadialGradient(64,64,8,64,64,64);gr.addColorStop(0,'rgba(0,0,0,.75)');gr.addColorStop(.55,'rgba(0,0,0,.3)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,128,128);});
  const m=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,opacity:.5,polygonOffset:true,polygonOffsetFactor:-2}),g=new THREE.PlaneGeometry(1,1);
  for(const o of OBS){const s=new THREE.Mesh(g,m);s.rotation.x=-Math.PI/2;s.position.set(o.x,.012,o.z);s.scale.set(o.w+1.4,o.d+1.4,1);s.renderOrder=1;scene.add(s);}}
 hvac(scene);
 addMap('arena',{group:scene,obs:OBS.slice(),bunkers:W.bunkers,on:true,light:{sky:0xe9edf6,gnd:0x3a3e45,amb:.8,sun:0xfff4e4,sunI:2.3,sunP:[-14,40,9],fill:0xdfe6f2,fillI:.45,fillP:[10,20,-15],bg:scene0.background,fog:[0x24262c,45,130],env:null}});
 return {sun};
}

/* place a bunker model so that it fills the collider box w x h x d (same rules as v1.3).
   Each bunker is a LOD object (30k / 8k / 2-5k triangles); paint and hit tests use the middle level. */
const LOD_D=[0,12,32];
const BKG={bean:.074};/* the bean bag's straps hang below the bag: sit the bag body on the floor */
function placeBunker(scene,id,x,z,w,h,d,ry,opt){
 const C=modelBounds('bk_'+id),s=C.size,cx=(C.min.x+C.max.x)/2,cz=(C.min.z+C.max.z)/2;
 const m=lodObject('bk_'+id,LOD_D),grp=new THREE.Group();grp.position.set(x,0,z);grp.rotation.y=ry||0;grp.add(m);
 if(opt&&opt.upright){m.rotation.z=Math.PI/2;m.scale.set(h/s.x,w/s.y,d/s.z);m.position.set(w/2+C.min.y*w/s.y,-cx*h/s.x+h/2,-cz*d/s.z);}
 else{const mx=opt&&opt.mirror?-1:1,g0=BKG[id]!==undefined?BKG[id]:C.min.y,sy=h/(C.max.y-g0);
  m.scale.set(mx*w/s.x,sy,d/s.z);m.position.set(-mx*cx*w/s.x,-g0*sy,-cz*d/s.z);if(opt&&opt.turn)m.rotation.y=opt.turn;}
 scene.add(grp);grp.updateMatrixWorld(true);
 let col=null;m.levels[1].object.traverse(o=>{if(o.isMesh&&!col)col=o;});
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
  /* a straight run: the pipe model is 1 m long on z, .374 wide, .298 high (bottom at 0) */
  const run=(x0,z0,x1,z1)=>{const len=Math.hypot(x1-x0,z1-z0),n=Math.max(1,Math.ceil(len/SEG)),ry=Math.atan2(x1-x0,z1-z0);
   for(let i=0;i<n;i++){const a=(i+.5)/n,m=lodObject('hv_pipe',[0,24,48]);m.userData.hv='hv_pipe';m.scale.set(PS,PS,len/n+.02);m.rotation.y=ry;
    m.position.set(x0+(x1-x0)*a,Y-PH/2,z0+(z1-z0)*a);g.add(m);}};
  const zEnd=ZW-4.5;
  for(const sx of [-1,1])run(sx*TX,-ZW,sx*TX,zEnd);
  /* the 90-degree bends: the elbow model turns from an opening facing +z (centre x -.19) to one facing +x (centre z -.235) */
  for(const sx of [-1,1]){const m=lodObject('hv_duct',[0,24,48]);m.userData.hv='hv_duct';m.scale.set(-sx*ES,ES,ES);m.rotation.y=Math.PI;
   m.position.set(sx*(TX-.19*ES),Y-.315*ES,zEnd+.5*ES);g.add(m);}
  const zc=zEnd+.735*ES,xc=TX-.68*ES;
  run(-xc,zc,xc,zc);
  run(0,zc+PS*.187,0,ZW);/* the feed through the end wall */
  /* diffusers: face down, collar up into the duct; one per roof bay */
  for(let z=-ZW+3.5;z<zEnd-1;z+=7)for(const sx of [-1,1]){const m=lodObject('hv_vent',[0,22,44]);m.userData.hv='hv_vent';m.scale.setScalar(VS);m.rotation.x=Math.PI/2;
   m.position.set(sx*TX,Y-PH/2+.17*VS-.06,z-.5*VS);g.add(m);}
  /* the far levels were simplified by merging points, which scrambles their texture coordinates: they get a plain finish instead */
  const plain={hv_pipe:new THREE.MeshStandardMaterial({color:0x34383e,roughness:.45,metalness:.55}),hv_duct:null,hv_vent:new THREE.MeshStandardMaterial({color:0xdfe2e6,roughness:.7})};plain.hv_duct=plain.hv_pipe;
  for(const lod of g.children)if(lod.isLOD)lod.levels.forEach((L,i)=>{if(i>0)L.object.traverse(o=>{if(o.isMesh)o.material=plain[lod.userData.hv];});});
  g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});
  /* the diffusers face the floor, away from the roof lights: a little glow keeps them reading as white */
  for(const lod of g.children)if(lod.userData.hv==='hv_vent')lod.traverse(o=>{if(o.isMesh&&o.material&&o.material.emissive&&!o.material.userData.vg){o.material.userData.vg=1;o.material.emissive.setHex(0x3a3d42);}});
  scene.add(g);
 }).catch(e=>console.warn('hvac',e));
}
