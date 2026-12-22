/* paintballs: flight with drop and drag, hits on bodies / bunkers / floor / boards, paint splats that wrap onto the bunker shapes */
import * as THREE from 'three';
import {sfx} from './sound.js';
import {DecalGeometry} from 'three/addons/geometries/DecalGeometry.js';
import {W,HX,HZ,HALL} from './world.js';

export const BALL_V=85,GRAV=7.5,DRAG=.28;
/* wind (m/s, world x/z): pushes every ball sideways while it flies (light balls drift more; a marker's g scales it like drop),
   gusting +-35% around the match's wind */
/* where the listener is (the camera), for the sound of balls bursting nearby */
export const EAR=new THREE.Vector3();
export const WIND={x:0,z:0,bx:0,bz:0,t:0};export const WK=3.2;
export function setWind(x,z){WIND.bx=WIND.x=x;WIND.bz=WIND.z=z;WIND.t=0;}
export const TEAM_COL=[0xff2a86,0x1fc4ff];/* fluorescent pink-red and sky blue: they stand out on the red, blue, yellow and orange bunkers */
const balls=[],decals=[],MAXD=220;
let scene,ballMesh,splatTex=[],decalMats=[[],[]],flatMats=[[],[]];

function blobTex(seed){
 const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');let s=seed*9301+49297;const R=()=>((s=(s*9301+49297)%233280)/233280);
 g.fillStyle='#fff';g.beginPath();g.arc(64,64,30,0,7);g.fill();
 for(let i=0;i<14;i++){const a=R()*6.28,d=22+R()*26,r=4+R()*10;g.beginPath();g.arc(64+Math.cos(a)*d,64+Math.sin(a)*d,r,0,7);g.fill();}
 for(let i=0;i<10;i++){const a=R()*6.28,d=40+R()*20,r=1.5+R()*3;g.beginPath();g.arc(64+Math.cos(a)*d,64+Math.sin(a)*d,r,0,7);g.fill();}
 const t=new THREE.CanvasTexture(c);return t;
}
export function initPaint(sc){
 scene=sc;
 for(let i=0;i<4;i++)splatTex.push(blobTex(i+1));
 for(let t=0;t<2;t++)for(let i=0;i<4;i++){
  const base={color:TEAM_COL[t],emissive:TEAM_COL[t],emissiveIntensity:.18,alphaMap:splatTex[i],transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,roughness:.35,metalness:0};
  /* both sides: some models are wound inside-out, and a decal copies the winding of the surface it lands on */
  decalMats[t].push(new THREE.MeshStandardMaterial({...base,side:THREE.DoubleSide}));flatMats[t].push(new THREE.MeshStandardMaterial({...base,side:THREE.DoubleSide}));
 }
 const bm=[0,1].map(t=>new THREE.MeshStandardMaterial({color:TEAM_COL[t],roughness:.25,emissive:TEAM_COL[t],emissiveIntensity:.25}));
 ballMesh=bm;
}
const _ballGeo=new THREE.SphereGeometry(.034,10,8);

/* fire one ball: shooter object (team, id), origin, direction (unit), extra velocity */
/* bal (optional): a marker's own ballistics (see balOf in meta.js); without one a ball has no range limit */
/* how much stronger drop, drag and wind are after x metres of flight: 1 inside the effective range, then up to k */
const tired=(b,x)=>b.r?Math.min(1,Math.max(0,(x-b.r)/8)):0;
/* what a level shot does by a given distance: [drop in m, flight time in s], from the same steps the real ball takes */
const FL=new Map();
export function flight(bal,dist){
 const B=bal||{v:1,g:1,r:0,k:1};let T=FL.get(bal||0);
 if(!T){T=[[0,0]];let x=0,y=0,v=BALL_V*B.v,vy=0,t=0;const dt=1/60;
  while(T.length<=64&&t<3){const f=B.g*(1+(B.k-1)*tired(B,x)),m=1-DRAG*f*dt;v*=m;vy=vy*m-GRAV*f*dt;x+=v*dt;y+=vy*dt;t+=dt;while(T.length<=x&&T.length<=64)T.push([-y,t]);}
  FL.set(bal||0,T);}
 return T[Math.min(T.length-1,Math.max(0,Math.round(dist)))];
}
const TRN=7;let trailMat=null;
function dropBall(b){scene.remove(b.m);if(b.tr){scene.remove(b.tr);b.tr.geometry.dispose();}}
export function fire(team,owner,o,d,inherit,bal){
 if(!trailMat)trailMat=[0,1].map(t=>new THREE.LineBasicMaterial({color:TEAM_COL[t],transparent:true,opacity:.55,depthWrite:false}));
 const m=new THREE.Mesh(_ballGeo,ballMesh[team]);m.position.copy(o);scene.add(m);
 const v=d.clone().multiplyScalar(BALL_V*(bal&&bal.v||1));if(inherit)v.add(inherit);
 /* a short faint streak of where the ball has just been, so its curve (drop, wind) can be seen in flight */
 const tp=new Float32Array(TRN*3);for(let i=0;i<TRN;i++){tp[i*3]=o.x;tp[i*3+1]=o.y;tp[i*3+2]=o.z;}
 const tg=new THREE.BufferGeometry();tg.setAttribute('position',new THREE.BufferAttribute(tp,3));const tr=new THREE.Line(tg,trailMat[team]);tr.frustumCulled=false;scene.add(tr);
 /* the side a tired ball is pushed to comes from its direction, so everyone in an online room sees the same thing */
 let w=null;if(bal&&bal.w){const h=n=>{const q=Math.sin(n)*43758.5453;return (q-Math.floor(q))*2-1;},n=Math.round(d.x*1000)*12.9898+Math.round(d.y*1000)*78.233+Math.round(d.z*1000)*37.719;w=[h(n)*bal.w,h(n+1.7)*bal.w*.6];}
 balls.push({team,owner,p:o.clone(),v,m,tr,t:0,g:bal&&bal.g||1,dmg:bal&&bal.dmg||1,r:bal&&bal.r||0,k:bal&&bal.k||1,w,x:0});
}

const _v1=new THREE.Vector3(),_v2=new THREE.Vector3(),_p0=new THREE.Vector3(),_d=new THREE.Vector3(),_ray=new THREE.Raycaster(),_box=new THREE.Box3(),_n=new THREE.Vector3(),_m3=new THREE.Matrix3(),_q=new THREE.Quaternion(),_e=new THREE.Euler(),_look=new THREE.Matrix4(),_up=new THREE.Vector3(0,1,0);

/* bodies: [{team, alive, capsule: (a,b,r), head: (c,r)}] given by the game every frame; returns hit events */
export function updatePaint(dt,bodies,onHit){
 WIND.t+=dt;{const f=1+.25*Math.sin(WIND.t*.6)+.1*Math.sin(WIND.t*2.1);WIND.x=WIND.bx*f;WIND.z=WIND.bz*f;}
 for(let i=balls.length-1;i>=0;i--){
  const b=balls[i];b.t+=dt;
  _p0.copy(b.p);
  const td=tired(b,b.x),gk=b.g*(1+(b.k-1)*td);
  b.v.multiplyScalar(1-DRAG*gk*dt);b.v.y-=GRAV*gk*dt;b.v.x+=WIND.x*WK*gk*dt;b.v.z+=WIND.z*WK*gk*dt;
  if(b.w&&td>0){const hl=Math.hypot(b.v.x,b.v.z)||1,sx=-b.v.z/hl,sz=b.v.x/hl;b.v.x+=sx*b.w[0]*td*dt;b.v.z+=sz*b.w[0]*td*dt;b.v.y+=b.w[1]*td*dt;}
  b.x+=Math.hypot(b.v.x,b.v.z)*dt;
  b.p.addScaledVector(b.v,dt);
  _d.subVectors(b.p,_p0);const len=_d.length();_d.divideScalar(len||1);
  let best=len,hit=null;
  /* bodies */
  for(const bd of bodies){
   if(!bd.alive||bd.id===b.owner)continue;
   /* the body's capsule reaches up round the head, so a ball through the helmet meets the capsule a few cm first:
      it counts as a head hit whenever it goes on into the head right behind */
   const th=segSphere(_p0,_d,len+.4,bd.head,bd.hr),tb=segCapsule(_p0,_d,len,bd.a,bd.b,bd.r);
   if(th<=len&&th<best&&!(tb<th-bd.hr*1.2)){best=th;hit={kind:'body',body:bd,head:true};}
   else if(tb<best){if(th<tb+bd.hr*1.2){best=Math.max(tb,Math.min(th,len));hit={kind:'body',body:bd,head:true};}else{best=tb;hit={kind:'body',body:bd,head:false};}}
  }
  /* bunkers */
  _ray.set(_p0,_d);_ray.far=best;
  for(const g of W.bunkers){const bx=g.userData.box;if(!_ray.ray.intersectsBox(bx))continue;
   /* hit test on the bunker's middle LOD (8k triangles), whichever level is on screen */
   const r=_ray.intersectObject(g.userData.col,false);if(r.length&&r[0].distance<best){best=r[0].distance;hit={kind:'bunker',obj:r[0].object,point:r[0].point.clone(),face:r[0].face};}}
  /* floor */
  if(b.p.y<=0&&_p0.y>0){const t=_p0.y/(_p0.y-b.p.y)*len;if(t<best){best=t;hit={kind:'floor'};}}
  /* boards (1.15 m) and nets: a ball reaching the field edge stops there */
  const out=Math.abs(b.p.x)>HX||Math.abs(b.p.z)>HZ;
  if(!hit&&out){const hp=b.p;if(hp.y<1.15){hit={kind:'board'};best=len;}else{hit={kind:'net'};best=len;}}
  if(hit){
   const P=_p0.clone().addScaledVector(_d,best);
   if(hit.kind==='body')onHit&&onHit(b,hit.body,hit.head,P);
   else{splat(b.team,hit,P,_d);const dd=EAR.distanceTo(P);if(dd<25)sfx.splat(Math.min(1,2.2/(dd+1.2)));}
   dropBall(b);balls.splice(i,1);continue;
  }
  if(b.t>3||b.p.y<-1){dropBall(b);balls.splice(i,1);continue;}
  b.m.position.copy(b.p);
  {const a=b.tr.geometry.attributes.position,q=a.array;q.copyWithin(3,0,(TRN-1)*3);q[0]=b.p.x;q[1]=b.p.y;q[2]=b.p.z;a.needsUpdate=true;}
 }
}

function addDecal(mesh){scene.add(mesh);decals.push(mesh);while(decals.length>MAXD){const o=decals.shift();scene.remove(o);if(o.geometry!==_plane)o.geometry.dispose();}}
const _plane=new THREE.PlaneGeometry(1,1);
function splat(team,hit,P,dir){
 const k=Math.random()*4|0,s=.32+Math.random()*.22;
 if(hit.kind==='bunker'&&hit.face){
  const o=hit.obj;_n.copy(hit.face.normal);_m3.getNormalMatrix(o.matrixWorld);_n.applyMatrix3(_m3).normalize();
  if(_n.dot(dir)>0)_n.negate();/* _n: the surface at the hit, facing the shooter */
  /* fl: +1 when the model's own normals at the hit point towards the shooter, -1 when they point inwards */
  const na0=o.geometry.attributes.normal;let fl=1;
  if(na0){_v1.fromBufferAttribute(na0,hit.face.a).add(_v2.fromBufferAttribute(na0,hit.face.b)).add(_v2.fromBufferAttribute(na0,hit.face.c)).applyMatrix3(_m3);fl=_v1.dot(_n)<0?-1:1;}
  _look.lookAt(P.clone().add(_n),P,_up);_e.setFromRotationMatrix(_look);_e.z=Math.random()*6.28;
  let g;try{g=new DecalGeometry(o,P,_e,new THREE.Vector3(s,s,.5));}catch(e){return;}
  if(!g.attributes.position||!g.attributes.position.count)return;
  /* keep only the side facing the shooter (the projector box also reaches the far side of thin bunkers),
     and lift the splat a few mm off the surface so the more detailed level drawn up close cannot cover it */
  {const pa=g.attributes.position.array,na=g.attributes.normal.array,ua=g.attributes.uv.array,P2=[],N2=[],U2=[];
   for(let t=0;t<pa.length;t+=9){let d=0;for(let j=0;j<9;j+=3)d+=na[t+j]*_n.x+na[t+j+1]*_n.y+na[t+j+2]*_n.z;if(d*fl<=-.3)continue;
    /* normals turned to face out of the surface, and each triangle wound to face the same way,
       so the splat is lit like the surface whatever the model's winding or a mirrored placement did to it */
    const q=[t,t+3,t+6];
    const ex=pa[q[1]]-pa[q[0]],ey=pa[q[1]+1]-pa[q[0]+1],ez=pa[q[1]+2]-pa[q[0]+2],fx=pa[q[2]]-pa[q[0]],fy=pa[q[2]+1]-pa[q[0]+1],fz=pa[q[2]+2]-pa[q[0]+2];
    const gx=ey*fz-ez*fy,gy=ez*fx-ex*fz,gz=ex*fy-ey*fx;
    let sx=0,sy=0,sz=0;for(const i of q){sx+=na[i];sy+=na[i+1];sz+=na[i+2];}
    if((gx*sx+gy*sy+gz*sz)*fl<0){const k=q[1];q[1]=q[2];q[2]=k;}
    for(const i of q){P2.push(pa[i]+na[i]*.006*fl,pa[i+1]+na[i+1]*.006*fl,pa[i+2]+na[i+2]*.006*fl);N2.push(na[i]*fl,na[i+1]*fl,na[i+2]*fl);const u=i/3*2;U2.push(ua[u],ua[u+1]);}}
   if(!P2.length){g.dispose();return;}
   g.dispose();g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P2,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N2,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U2,2));g.computeBoundingSphere();}
  addDecal(new THREE.Mesh(g,decalMats[team][k]));return;
 }
 if(hit.kind==='net')return;
 const m=new THREE.Mesh(_plane,flatMats[team][k]);m.position.copy(P);
 if(hit.kind==='floor'){m.position.y=.006+decals.length*1e-5;m.rotation.set(-Math.PI/2,0,Math.random()*6.28);const sc=s*1.5;m.scale.set(sc*1.3,sc,1);}
 else{/* board face */const nx=Math.abs(P.x)>HX-.1?-Math.sign(P.x):0,nz=nx?0:-Math.sign(P.z);m.position.x=nx?Math.sign(P.x)*(HX-.005):P.x;m.position.z=nz?Math.sign(P.z)*(HZ-.005):P.z;m.lookAt(m.position.x+nx,m.position.y,m.position.z+nz);m.rotateZ(Math.random()*6.28);m.scale.setScalar(s);}
 addDecal(m);
}
/* a paint material for splats wrapped onto a body */
export function paintMat(team){return flatMats[team][Math.random()*4|0];}
/* a splat stuck to a body (follows the body) */
export function bodySplat(team,parent,localPos){
 const m=new THREE.Mesh(_plane,flatMats[team][Math.random()*4|0]);m.scale.setScalar(.22);m.position.copy(localPos);m.lookAt(0,localPos.y,0);m.rotateY(Math.PI);parent.add(m);return m;
}

function segSphere(o,d,len,c,r){const ox=o.x-c.x,oy=o.y-c.y,oz=o.z-c.z,b=ox*d.x+oy*d.y+oz*d.z,cc=ox*ox+oy*oy+oz*oz-r*r,disc=b*b-cc;if(disc<0)return 1e9;const t=-b-Math.sqrt(disc);return t>=0&&t<=len?t:(cc<0?0:1e9);}
const _ab=new THREE.Vector3(),_ao=new THREE.Vector3();
function segCapsule(o,d,len,a,b,r){
 /* sample: closest approach between the ray segment and the capsule axis */
 _ab.subVectors(b,a);_ao.subVectors(o,a);
 const aa=_ab.dot(_ab),bb=_ab.dot(d),ee=d.dot(d),c=_ab.dot(_ao),f=d.dot(_ao),den=aa*ee-bb*bb;
 let s=den>1e-9?(bb*f-c*ee)/-den:0,t;
 s=Math.max(0,Math.min(1,(c*ee-bb*f)/(den||1)));t=(bb*s-f)/ee;t=Math.max(0,Math.min(len,t));s=Math.max(0,Math.min(1,(t*bb+c)/aa));
 const px=a.x+_ab.x*s,py=a.y+_ab.y*s,pz=a.z+_ab.z*s,qx=o.x+d.x*t,qy=o.y+d.y*t,qz=o.z+d.z*t;
 const dist=Math.hypot(px-qx,py-qy,pz-qz);if(dist>r)return 1e9;
 /* back off to the surface */
 return Math.max(0,t-Math.sqrt(Math.max(0,r*r-dist*dist)));
}
export function ballCount(){return balls.length;}
/* a clean field for a new match */
export function resetPaint(){for(const b of balls)dropBall(b);balls.length=0;for(const d of decals){scene.remove(d);if(d.geometry!==_plane)d.geometry.dispose();}decals.length=0;}
export function decalInfo(){const d=decals[decals.length-1];return {n:decals.length,last:d?d.geometry.attributes.position.count:0};}
