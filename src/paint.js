/* paintballs: flight with drop and drag, hits on bodies / bunkers / floor / boards, paint splats that wrap onto the bunker shapes */
import {SN} from './snowfeet.js';
import * as THREE from 'three';
import {sfx} from './sound.js';
import {soup,ray,cut,HIT} from './rays.js';
import {W,HX,HZ,HALL} from './world.js';

export const BALL_V=85,GRAV=7.5,DRAG=.28;
/* wind (m/s, world x/z): pushes every ball sideways while it flies (light balls drift more; a marker's g scales it like drop),
   gusting +-35% around the match's wind */
/* where the listener is (the camera), for the sound of balls bursting nearby */
export const EAR=new THREE.Vector3();
export const WIND={x:0,z:0,bx:0,bz:0,t:0};export const WK=3.2;
export function setWind(x,z){WIND.bx=WIND.x=x;WIND.bz=WIND.z=z;WIND.t=0;}
/* what a ball of a special look leaves behind and does where it lands (gunfx.js) */
export const BFX={step:null,hit:null,frame:null,clear:null};
export const TEAM_COL=[0xff2a86,0x1fc4ff];/* fluorescent pink-red and sky blue: they stand out on the red, blue, yellow and orange bunkers */
const balls=[],MAXB=360,MAXD=260;
let scene,splatTex=[],atlas=null;

/* four paint blobs with droplets thrown off them; also laid out on one 2 x 2 sheet so every splat on the field can be drawn at once */
function blobDraw(g,ox,oy,S,seed){
 const k=S/128;let s=seed*9301+49297;const R=()=>((s=(s*9301+49297)%233280)/233280);
 g.fillStyle='#fff';
 /* an uneven middle with a few arms, then droplets around it */
 g.beginPath();const n=22,rs=[];for(let i=0;i<n;i++)rs.push(25+R()*9+(R()<.22?7+R()*8:0));
 for(let i=0;i<=n;i++){const a=i/n*6.2832,r=rs[i%n]*k,a1=(i-.5)/n*6.2832,r1=(rs[i%n]+rs[(i+n-1)%n])*.5*k*.94,x=ox+(64*k)+Math.cos(a)*r,y=oy+(64*k)+Math.sin(a)*r;if(!i)g.moveTo(x,y);else g.quadraticCurveTo(ox+64*k+Math.cos(a1)*r1,oy+64*k+Math.sin(a1)*r1,x,y);}
 g.fill();
 for(let i=0;i<13;i++){const a=R()*6.28,d=24+R()*22,r=3+R()*7;g.beginPath();g.arc(ox+(64+Math.cos(a)*d)*k,oy+(64+Math.sin(a)*d)*k,r*k,0,7);g.fill();}
 for(let i=0;i<14;i++){const a=R()*6.28,d=40+R()*17,r=1.1+R()*2.6;g.beginPath();g.arc(ox+(64+Math.cos(a)*d)*k,oy+(64+Math.sin(a)*d)*k,r*k,0,7);g.fill();}
}
function blobTex(seed){const c=document.createElement('canvas');c.width=c.height=128;blobDraw(c.getContext('2d'),0,0,128,seed);return new THREE.CanvasTexture(c);}
/* the same blobs as pictures for the screen (paint on your goggles) */
export function blobURL(seed){const c=document.createElement('canvas');c.width=c.height=256;blobDraw(c.getContext('2d'),0,0,256,seed);return c.toDataURL('image/png');}

/* ---------- everything small is drawn in a handful of batches: one for the balls, one for their streaks, one for the lines of
   flight, one for all splats on the field and one for droplets and puffs, instead of one draw per ball and per splat ---------- */
let ballIM=null,streakIM=null,trail=null,page=null,drops=null;
const _c=new THREE.Color(),_mm=new THREE.Matrix4(),_qq=new THREE.Quaternion(),_ss=new THREE.Vector3(),_zz=new THREE.Vector3(0,0,1),_dv=new THREE.Vector3();
const lin=new Map();const colOf=hex=>{let c=lin.get(hex);if(!c){c=new THREE.Color(hex);lin.set(hex,c);}return c;};
/* 染色大戰: the size of each side's balls, and who wants to know where a ball burst */
export const SIZE=[1,1],LAND={fn:null};
let ballK=1;export function setBallSize(k){ballK=k;}/* snowballs are bigger */
const TRN=7;
export function initPaint(sc){
 scene=sc;
 for(let i=0;i<4;i++)splatTex.push(blobTex(i+1));
 {const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');for(let i=0;i<4;i++)blobDraw(g,(i%2)*256,(i>>1)*256,256,i+1);atlas=new THREE.CanvasTexture(c);atlas.anisotropy=4;}
 /* balls */
 const glow=k=>sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=vColor.rgb*'+k+';');};
 {const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.25});m.onBeforeCompile=glow('.35');m.customProgramCacheKey=()=>'pball';
  ballIM=new THREE.InstancedMesh(new THREE.SphereGeometry(.034,10,8),m,MAXB);}
 /* a tapered streak behind each ball: easy to see coming, also on sharp screens */
 {const g=new THREE.ConeGeometry(.026,1,6,1,true);g.rotateX(-Math.PI/2);g.translate(0,0,-.5);/* the wide end at the ball, the tip behind it */
  streakIM=new THREE.InstancedMesh(g,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.38,depthWrite:false}),MAXB);}
 for(const im of [ballIM,streakIM]){im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);im.setColorAt(0,_c.set(0xffffff));im.instanceColor.setUsage(THREE.DynamicDrawUsage);im.count=0;im.frustumCulled=false;scene.add(im);}
 /* the line of where each ball has just been, fading out, so its curve (drop, wind) can be seen */
 {const g=new THREE.BufferGeometry(),n=MAXB*(TRN-1)*2;for(const [k,z] of [['position',3],['color',4]]){const at=new THREE.BufferAttribute(new Float32Array(n*z),z);at.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,at);}
  trail=new THREE.LineSegments(g,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));trail.frustumCulled=false;g.setDrawRange(0,0);scene.add(trail);}
 /* splats */
 {const g=new THREE.BufferGeometry(),P={};for(const [k,z] of [['position',3],['normal',3],['uv',2],['color',3]]){const at=new THREE.BufferAttribute(new Float32Array(PAGE*z),z);at.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,at);P[k]=at;}
  /* both sides: some models are wound inside-out, and a splat copies the winding of the surface it lands on */
  const m=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,alphaMap:atlas,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,roughness:.32,metalness:0,side:THREE.DoubleSide});
  m.onBeforeCompile=glow('.18');m.customProgramCacheKey=()=>'psplat';
  const mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.receiveShadow=true;g.setDrawRange(0,0);scene.add(mesh);page={g,mesh,P,head:0,top:0,live:[]};}
 initDrops();
}
/* the splat page is a ring: a new splat takes the next free stretch, and the oldest ones in its way are cleared */
const PAGE=54000;
function touchPage(a,n){for(const k in page.P){const at=page.P[k];at.addUpdateRange(a*at.itemSize,n*at.itemSize);at.needsUpdate=true;}}
function wipe(o){page.P.position.array.fill(0,o.a*3,o.b*3);const at=page.P.position;at.addUpdateRange(o.a*3,(o.b-o.a)*3);at.needsUpdate=true;}
function putSplat(P,N,U,k,hex){
 const n=P.length/3;if(!n||n>PAGE/6)return;const L=page.live;
 if(page.head+n>PAGE){while(L.length&&L[0].a>=page.head)wipe(L.shift());page.head=0;}
 const a=page.head,b=a+n;while(L.length&&L[0].a<b&&L[0].b>a)wipe(L.shift());
 while(L.length>=MAXD)wipe(L.shift());
 page.P.position.array.set(P,a*3);page.P.normal.array.set(N,a*3);
 const u=page.P.uv.array,c=page.P.color.array,C=colOf(hex),ox=(k%2)*.5,oy=1-.5-(k>>1)*.5;
 for(let i=0;i<n;i++){u[(a+i)*2]=ox+Math.min(1,Math.max(0,U[i*2]))*.5;u[(a+i)*2+1]=oy+Math.min(1,Math.max(0,U[i*2+1]))*.5;c[(a+i)*3]=C.r;c[(a+i)*3+1]=C.g;c[(a+i)*3+2]=C.b;}
 touchPage(a,n);L.push({a,b});page.head=b;page.top=Math.max(page.top,b);page.g.setDrawRange(0,page.top);
}

/* ---------- droplets thrown off a hit, and the puff of gas at a muzzle ---------- */
const ND=520,D={n:0,p:null,v:null,s:null,c:null,l:null,m:null,g:null,gr:null,i:0};
function initDrops(){
 D.p=new Float32Array(ND*3);D.c=new Float32Array(ND*4);D.s=new Float32Array(ND);D.v=new Float32Array(ND*3);D.l=new Float32Array(ND);D.m=new Float32Array(ND);D.gr=new Float32Array(ND);D.k=new Float32Array(ND);
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(D.p,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aC',new THREE.BufferAttribute(D.c,4).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aS',new THREE.BufferAttribute(D.s,1).setUsage(THREE.DynamicDrawUsage));
 const U={uH:{value:800}},V=new THREE.Vector2();
 const m=new THREE.ShaderMaterial({uniforms:U,transparent:true,depthWrite:false,
  vertexShader:'attribute vec4 aC;attribute float aS;varying vec4 vC;uniform float uH;void main(){vC=aC;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=aC.a<=0.?0.:min(220.,aS*uH*.5*projectionMatrix[1][1]/max(.05,-q.z));}',
  fragmentShader:'varying vec4 vC;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.||vC.a<=0.)discard;float soft=vC.a<.5?smoothstep(1.,.0,r):smoothstep(1.,.75,r);gl_FragColor=vec4(vC.rgb*(1.15-.35*r),vC.a*soft);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 drops=new THREE.Points(g,m);drops.frustumCulled=false;drops.renderOrder=3;drops.onBeforeRender=r=>{const t=r.getRenderTarget();U.uH.value=t?t.height:r.getDrawingBufferSize(V).y;};scene.add(drops);
}
function drop(x,y,z,vx,vy,vz,size,life,C,alpha,grav,grow){
 const i=D.i;D.i=(i+1)%ND;D.p[i*3]=x;D.p[i*3+1]=y;D.p[i*3+2]=z;D.v[i*3]=vx;D.v[i*3+1]=vy;D.v[i*3+2]=vz;D.s[i]=size;D.l[i]=D.m[i]=life;D.gr[i]=grav;D.k[i]=grow||0;
 D.c[i*4]=C.r;D.c[i*4+1]=C.g;D.c[i*4+2]=C.b;D.c[i*4+3]=alpha;}
/* paint bursting at P; n: the way out of the surface */
export function burst(P,n,hex,count=9,sp=2.6){
 const d=EAR.distanceTo(P);if(d>34)return;if(d>16)count=Math.ceil(count/2);const C=colOf(hex);
 for(let i=0;i<count;i++){const rx=Math.random()-.5,ry=Math.random()-.5,rz=Math.random()-.5,k=sp*(.35+Math.random()*.9);
  drop(P.x+n.x*.02,P.y+n.y*.02,P.z+n.z*.02,(n.x*.75+rx*1.5)*k,(n.y*.75+ry*1.5)*k+.9,(n.z*.75+rz*1.5)*k,.018+Math.random()*.034,.28+Math.random()*.34,C,1,9,0);}
}
const WHITE=new THREE.Color(.75,.78,.82);
export function puff(o,d){const e=EAR.distanceTo(o);if(e>30)return;for(let i=0;i<(e<3?3:2);i++){const k=.6+Math.random()*1.6;drop(o.x+d.x*.05*i,o.y+d.y*.05*i,o.z+d.z*.05*i,d.x*k+(Math.random()-.5)*.5,d.y*k+.25+Math.random()*.3,d.z*k+(Math.random()-.5)*.5,.05+Math.random()*.04,.16+Math.random()*.16,WHITE,e<3?.2:.3,-.4,.9);}}
let dAny=false;
function stepDrops(dt){
 let any=false;for(let i=0;i<ND;i++){if(D.l[i]<=0)continue;any=true;D.l[i]-=dt;if(D.l[i]<=0){D.c[i*4+3]=0;continue;}
  D.v[i*3+1]-=D.gr[i]*dt;const f=1-1.4*dt;D.v[i*3]*=f;D.v[i*3+2]*=f;D.p[i*3]+=D.v[i*3]*dt;D.p[i*3+1]+=D.v[i*3+1]*dt;D.p[i*3+2]+=D.v[i*3+2]*dt;if(D.p[i*3+1]<.01&&D.gr[i]>0){D.p[i*3+1]=.01;D.v[i*3]=D.v[i*3+1]=D.v[i*3+2]=0;}
  D.s[i]+=D.k[i]*dt;if(D.k[i])D.c[i*4+3]*=1-Math.min(1,7*dt);else if(D.l[i]<.1)D.s[i]*=1-Math.min(1,9*dt);}
 if(any||dAny){const a=drops.geometry.attributes;a.position.needsUpdate=a.aC.needsUpdate=a.aS.needsUpdate=true;}dAny=any;
}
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
/* col (optional): the shooter's own paint colour; without one it is the team's */
export function fire(team,owner,o,d,inherit,bal,col){
 const v=d.clone().multiplyScalar(BALL_V*(bal&&bal.v||1));if(inherit)v.add(inherit);
 const tp=new Float32Array(TRN*3);for(let i=0;i<TRN;i++){tp[i*3]=o.x;tp[i*3+1]=o.y;tp[i*3+2]=o.z;}
 /* the side a tired ball is pushed to comes from its direction, so everyone in an online room sees the same thing */
 let w=null;if(bal&&bal.w){const h=n=>{const q=Math.sin(n)*43758.5453;return (q-Math.floor(q))*2-1;},n=Math.round(d.x*1000)*12.9898+Math.round(d.y*1000)*78.233+Math.round(d.z*1000)*37.719;w=[h(n)*bal.w,h(n+1.7)*bal.w*.6];}
 if(balls.length>=MAXB)balls.shift();
 const nb={team,owner,p:o.clone(),o:o.clone(),v,tp,t:0,g:bal&&bal.g||1,dmg:bal&&bal.dmg||1,r:bal&&bal.r||0,k:bal&&bal.k||1,w,x:0,big:SIZE[team]||1,col:col||TEAM_COL[team]};balls.push(nb);
 puff(o,d);return nb;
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
  /* one of theirs going right past your ears */
  if(!b.wz&&EAR.team!=null&&b.team!==EAR.team&&b.t>.03){const ex=EAR.x-_p0.x,ey=EAR.y-_p0.y,ez=EAR.z-_p0.z,k=Math.max(0,Math.min(len,ex*_d.x+ey*_d.y+ez*_d.z));if(k>0&&k<len){const q=Math.hypot(ex-_d.x*k,ey-_d.y*k,ez-_d.z*k);if(q<1.5){b.wz=1;sfx.whizz&&sfx.whizz({x:_p0.x+_d.x*k,y:_p0.y+_d.y*k,z:_p0.z+_d.z*k},1-q/1.6);}}}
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
  _ray.set(_p0,_d);
  for(const g of W.bunkers){const bx=g.userData.box;if(bx.distanceToPoint(_p0)>best||!_ray.ray.intersectsBox(bx))continue;/* only what lies within this step */
   /* hit test on the bunker's light model, whichever level is on screen */
   const q=soup(g.userData.col);if(ray(q.P,q.I,_p0,_d,best,q.side)){best=HIT.t;hit={kind:'bunker',obj:g.userData.col,at:HIT.i};}}
  /* floor */
  {const fy=SN.deep*.9;if(b.p.y<=fy&&_p0.y>fy){const t=(_p0.y-fy)/(_p0.y-b.p.y)*len;if(t<best){best=t;hit={kind:'floor'};}}}
  /* boards (1.15 m) and nets: a ball reaching the field edge stops there */
  const out=!W.open&&(Math.abs(b.p.x)>HX||Math.abs(b.p.z)>HZ);/* outdoors a ball simply flies on into the trees */
  if(!hit&&out){const hp=b.p;if(hp.y<(W.wall||1.15)){hit={kind:'board'};best=len;}else{hit={kind:'net'};best=len;}}
  if(hit){
   const P=_p0.clone().addScaledVector(_d,best);if(b.fx&&BFX.hit)BFX.hit(b,P,_d);
   if(hit.kind==='body'){_dv.copy(_d).negate();burst(P,_dv,b.col,12,2.2);onHit&&onHit(b,hit.body,hit.head,P);}
   else{splat(b.col,hit,P,_d,b.big);if(LAND.fn)LAND.fn(b,P);const dd=EAR.distanceTo(P);if(dd<25)sfx.splat(P);}
   balls.splice(i,1);continue;
  }
  if(b.t>3||b.p.y<-1){balls.splice(i,1);continue;}
  if(b.fx&&BFX.step)BFX.step(b,_p0);
  {const q=b.tp;q.copyWithin(3,0,(TRN-1)*3);q[0]=b.p.x;q[1]=b.p.y;q[2]=b.p.z;}
 }
 drawBalls();stepDrops(dt);if(BFX.frame)BFX.frame(dt);
}
/* the balls in the air: a ball far away is drawn a little bigger than it is, so incoming fire can be seen */
let bAny=0;
function drawBalls(){
 const n=balls.length;if(!n&&!bAny)return;bAny=n;
 const tp=trail.geometry.attributes.position.array,tc=trail.geometry.attributes.color.array;let q=0;
 for(let i=0;i<n;i++){const b=balls[i],d=EAR.distanceTo(b.p),k=(1+Math.min(1.7,d/16))*ballK*(b.big||1),C=colOf(b.col);
  _mm.makeScale(k,k,k);_mm.setPosition(b.p);ballIM.setMatrixAt(i,_mm);ballIM.setColorAt(i,C);
  _dv.copy(b.v).normalize();_qq.setFromUnitVectors(_zz,_dv);const L=Math.min(1.5,Math.max(.01,b.o.distanceTo(b.p)-.25));_ss.set(k,k,L);_mm.compose(b.p,_qq,_ss);streakIM.setMatrixAt(i,_mm);streakIM.setColorAt(i,C);
  for(let j=0;j<TRN-1;j++)for(const e of [j,j+1]){tp[q*3]=b.tp[e*3];tp[q*3+1]=b.tp[e*3+1];tp[q*3+2]=b.tp[e*3+2];tc[q*4]=C.r;tc[q*4+1]=C.g;tc[q*4+2]=C.b;tc[q*4+3]=.55*(1-e/(TRN-1));q++;}}
 for(const im of [ballIM,streakIM]){im.count=n;if(n){im.instanceMatrix.needsUpdate=true;im.instanceColor.needsUpdate=true;}}
 trail.geometry.setDrawRange(0,q);if(q)for(const k of ['position','color']){const a=trail.geometry.attributes[k];a.clearUpdateRanges();a.addUpdateRange(0,q*a.itemSize);a.needsUpdate=true;}
}

function splat(col,hit,P,dir,big=1){
 const k=Math.random()*4|0,s=(.32+Math.random()*.22)*big;
 if(hit.kind==='bunker'){
  const o=hit.obj,q=soup(o),i=q.I[hit.at],j=q.I[hit.at+1],l=q.I[hit.at+2];_v1.fromArray(q.P,i*3);_n.fromArray(q.P,j*3).sub(_v1).cross(_v2.fromArray(q.P,l*3).sub(_v1)).normalize();_m3.getNormalMatrix(o.matrixWorld);
  if(_n.dot(dir)>0)_n.negate();/* _n: the surface at the hit, facing the shooter */
  burst(P,_n,col);
  /* fl: +1 when the model's own normals at the hit point towards the shooter, -1 when they point inwards */
  const na0=o.geometry.attributes.normal;let fl=1;
  if(na0){_v1.fromBufferAttribute(na0,i).add(_v2.fromBufferAttribute(na0,j)).add(_v2.fromBufferAttribute(na0,l)).applyMatrix3(_m3);fl=_v1.dot(_n)<0?-1:1;}
  _look.lookAt(P.clone().add(_n),P,_up);_e.setFromRotationMatrix(_look);_e.z=Math.random()*6.28;
  const g=cut(q.P,q.I,na0?(i,v)=>v.fromBufferAttribute(na0,i).transformDirection(o.matrixWorld):null,P,_e,_v2.set(s,s,.5));if(!g.p.length)return;
  /* keep only the side facing the shooter (the projector box also reaches the far side of thin bunkers),
     and lift the splat a few mm off the surface so the more detailed level drawn up close cannot cover it */
  {const pa=g.p,na=g.n,ua=g.u,P2=[],N2=[],U2=[];
   for(let t=0;t<pa.length;t+=9){let d=0;for(let j=0;j<9;j+=3)d+=na[t+j]*_n.x+na[t+j+1]*_n.y+na[t+j+2]*_n.z;if(d*fl<=-.3)continue;
    /* normals turned to face out of the surface, and each triangle wound to face the same way,
       so the splat is lit like the surface whatever the model's winding or a mirrored placement did to it */
    const q=[t,t+3,t+6];
    const ex=pa[q[1]]-pa[q[0]],ey=pa[q[1]+1]-pa[q[0]+1],ez=pa[q[1]+2]-pa[q[0]+2],fx=pa[q[2]]-pa[q[0]],fy=pa[q[2]+1]-pa[q[0]+1],fz=pa[q[2]+2]-pa[q[0]+2];
    const gx=ey*fz-ez*fy,gy=ez*fx-ex*fz,gz=ex*fy-ey*fx;
    let sx=0,sy=0,sz=0;for(const i of q){sx+=na[i];sy+=na[i+1];sz+=na[i+2];}
    if((gx*sx+gy*sy+gz*sz)*fl<0){const k=q[1];q[1]=q[2];q[2]=k;}
    for(const i of q){P2.push(pa[i]+na[i]*.006*fl,pa[i+1]+na[i+1]*.006*fl,pa[i+2]+na[i+2]*.006*fl);N2.push(na[i]*fl,na[i+1]*fl,na[i+2]*fl);const u=i/3*2;U2.push(ua[u],ua[u+1]);}}
   if(P2.length)putSplat(P2,N2,U2,k,col);}
  return;
 }
 if(hit.kind==='net')return;
 if(hit.kind==='floor'&&SN.on){/* into the snow: a little crater that soaks up the paint, and snow flying */const c=colOf(col);SN.paint(P.x,P.z,s*1.35,k,c);_n.set(0,1,0);_v1.set(P.x,SN.deep,P.z);burst(_v1,_n,col,5,1.8);burst(_v1,_n,0xf2f7ff,6,1.9);return;}
 const m=_flat;m.position.copy(P);m.rotation.set(0,0,0);m.scale.set(1,1,1);
 if(hit.kind==='floor'){m.position.y=.007+Math.random()*.004;m.rotation.set(-Math.PI/2,0,Math.random()*6.28);const sc=s*1.5;m.scale.set(sc*1.3,sc,1);_n.set(0,1,0);}
 else{/* board face */const nx=Math.abs(P.x)>HX-.1?-Math.sign(P.x):0,nz=nx?0:-Math.sign(P.z);m.position.x=nx?Math.sign(P.x)*(HX-.005):P.x;m.position.z=nz?Math.sign(P.z)*(HZ-.005):P.z;m.lookAt(m.position.x+nx,m.position.y,m.position.z+nz);m.rotateZ(Math.random()*6.28);m.scale.setScalar(s);_n.set(nx,0,nz);}
 burst(m.position,_n,col);
 m.updateMatrix();const Q=[],N=[];for(const [x,y] of QUAD){_v1.set(x,y,0).applyMatrix4(m.matrix);Q.push(_v1.x,_v1.y,_v1.z);N.push(_n.x,_n.y,_n.z);}
 putSplat(Q,N,QUV,k,col);
}
const _flat=new THREE.Object3D(),QUAD=[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,-.5],[.5,.5],[-.5,.5]],QUV=[0,0,1,0,1,1,0,0,1,1,0,1];
/* a paint material for splats wrapped onto a body, by colour */
const bodyMat=new Map();
export function paintMat(hex){let m=bodyMat.get(hex);
 if(!m){m=splatTex.map(t=>new THREE.MeshStandardMaterial({color:hex,emissive:hex,emissiveIntensity:.18,alphaMap:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4,roughness:.35,metalness:0,side:THREE.DoubleSide}));bodyMat.set(hex,m);}
 return m[Math.random()*4|0];}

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
/* what the crosshair is on: a bunker, the floor or the field's edge */
export function aimPoint(o,d,max){
 let best=max;_ray.set(o,d);
 for(const g of W.bunkers){if(!_ray.ray.intersectsBox(g.userData.box))continue;const q=soup(g.userData.col);if(ray(q.P,q.I,o,d,best,q.side))best=HIT.t;}
 if(d.y<-.001)best=Math.min(best,-o.y/d.y);
 if(Math.abs(d.x)>1e-4)best=Math.min(best,((d.x>0?HX:-HX)-o.x)/d.x);if(Math.abs(d.z)>1e-4)best=Math.min(best,((d.z>0?HZ:-HZ)-o.z)/d.z);
 return best<.8?null:{x:o.x+d.x*best,y:Math.max(0,o.y+d.y*best),z:o.z+d.z*best};
}
/* is the way out of a muzzle free for the next few metres (the real bunkers, not their rough outlines) */
export function muzzleClear(o,d,far){_ray.set(o,d);for(const g of W.bunkers){const bx=g.userData.box;if(bx.distanceToPoint(o)>far||!_ray.ray.intersectsBox(bx))continue;const q=soup(g.userData.col);if(ray(q.P,q.I,o,d,far,q.side))return false;}return true;}
/* a clean field for a new match */
export const splatMaps=()=>splatTex;
export function resetPaint(){SN.reset();if(BFX.clear)BFX.clear();balls.length=0;if(!page)return;drawBalls();page.live.length=0;page.head=page.top=0;page.g.setDrawRange(0,0);D.l.fill(0);for(let i=0;i<ND;i++)D.c[i*4+3]=0;dAny=true;stepDrops(0);}
export function decalInfo(){const L=page.live,d=L[L.length-1];return {n:L.length,last:d?d.b-d.a:0};}
/* tests: the balls in the air */
export const ballList=()=>balls;
