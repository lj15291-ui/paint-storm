/* 野外樹林: an outdoor field in the woods, every piece of cover made of wood (and a few mossy rocks). The same field size and the
   same rules as indoors, laid out so that each side is the other one turned half round. 聖誕雪林 is the same wood under snow at dusk.
   Each prop is a model (fo_*) when it is there, else a plain wooden shape of the same size. */
import * as THREE from 'three';
import {addMap,canvasTex,HX,HZ} from './world.js';
import {decorate,addFlakes,loadXmas} from './xmas.js';
import {pic,barkMat,trunkGeo,topOff,SMALL,grow,leaves,cards,photoTrees} from './woodtree.js';
import {A,loadModel,lodObject,modelBounds,fetchRetry} from './assets.js';
import {makeSnow,useSnow} from './snowground.js';

/* size of each prop at scale 1 (metres) and how it stands: can = round, box = turned rectangle */
const KIND={oak:{w:1.25,h:3.4,d:1.25,s:'can',tree:1},pine:{w:.86,h:3.6,d:.86,s:'can',tree:2},log:{w:3.7,h:.86,d:.9,s:'box'},stump:{w:1.25,h:.78,d:1.25,s:'can'},pile:{w:3,h:1.6,d:1.1,s:'box'},
 crate:{w:1.25,h:1.25,d:1.25,s:'box'},crates:{w:2.6,h:2.5,d:1.3,s:'box'},pallet:{w:2.5,h:1.5,d:.62,s:'box'},spool:{w:1.15,h:1.9,d:1.9,s:'box'},wall:{w:4.1,h:2.25,d:.42,s:'box'},hut:{w:4.7,h:3.5,d:3.9,s:'box'},rock:{w:2.3,h:1.9,d:1.9,s:'can'}};
/* one half of the field (the pink side, +z); the other half is this one turned by 180 degrees. [kind, x, z, turn, scale] */
const HALF=[['oak',-8.4,3.4,0,1],['log',-14.6,1.5,.3,1],['pile',-19.2,5.6,1.45,1],['rock',9.2,3.8,.5,1],['spool',5.2,7,.5,1],['crates',-3.4,7.8,.25,1],['stump',13.4,6.9,0,1],['wall',18,8.8,.12,1],['pine',20.6,3.1,0,1],
 ['pallet',-11.4,8.7,-.22,1],['log',1.2,12.1,-.14,1],['oak',8.9,12.9,2,.95],['rock',-17.4,12.5,1.2,.9],['stump',-7,13.4,1,1.1],['pile',14.4,14.8,.25,1],['wall',-2.7,16.7,.04,1],['spool',-12.4,17.4,1.2,1],['pine',-20.4,17.6,1,1.1],
 ['crates',4.9,18.6,.5,1],['log',19,18.9,1.25,1],['pallet',-7,21.4,.1,1],['oak',12.7,21.2,1,1.05],['rock',-15.4,22.7,2.2,.85]];
const SPOTS=[['hut',0,0,.0,1]];for(const [k,x,z,r,s] of HALF){SPOTS.push([k,x,z,r,s],[k,-x,-z,r+Math.PI,s]);}
const r2=v=>Math.round(v*100)/100;
function footprint(k,x,z,ry,s){const K=KIND[k],w=K.w*s,d=K.d*s,h=K.h*s;
 if(K.s==='can'){const r=Math.min(w,d)/2*.92;return {x,z,w:2*r,d:2*r,h:K.tree?9:h,r,shape:'can',kind:k,tag:k};}
 const c=Math.cos(ry),n=Math.sin(ry),P=[];for(const [a,b] of [[1,1],[-1,1],[-1,-1],[1,-1]]){const lx=a*w/2,lz=b*d/2;P.push(r2(x+lx*c+lz*n),r2(z-lx*n+lz*c));}
 const xs=P.filter((_,i)=>i%2===0),zs=P.filter((_,i)=>i%2);return {x,z,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs),h,shape:'box',kind:k,tag:k,poly:P,wall:1};}

/* ---------- surfaces (each drawn with a height picture beside it, for relief) ---------- */
const load=async(url,srgb=true)=>{const b=await createImageBitmap(await (await fetchRetry(url)).blob());const t=new THREE.CanvasTexture(b);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;};
let sd=5;const R=()=>((sd=(sd*16807)%2147483647)/2147483647),rr=(a,b)=>a+(b-a)*R();
/* draw(g, w, h, flat): called twice, for the colours and (flat=true) for the heights in greys */
function pair(w,h,draw,seed){const one=f=>{sd=seed;const t=canvasTex(w,h,(g,W,H)=>draw(g,W,H,f),!f);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;};return [one(false),one(true)];}
const hsl=(h,s,l,a=1)=>`hsla(${h},${s}%,${l}%,${a})`;
const barkT=()=>pair(512,512,(g,w,h,f)=>{g.fillStyle=f?'#555':'#4d3b2c';g.fillRect(0,0,w,h);for(let i=0;i<620;i++){const x=R()*w,y=R()*h,L=rr(40,170),W=rr(4,15),v=R();g.fillStyle=f?hsl(0,0,rr(48,88),.8):hsl(rr(22,34),rr(16,30),rr(24,43),.82);for(const oy of [0,-h]){g.beginPath();g.moveTo(x,y+oy);g.bezierCurveTo(x+W,y+oy+L*.2,x+W*.8,y+oy+L*.8,x+rr(-3,3),y+oy+L);g.bezierCurveTo(x-W*.7,y+oy+L*.7,x-W,y+oy+L*.3,x,y+oy);g.fill();}
  if(!f&&v<.12){g.fillStyle=hsl(88,34,30,.35);g.beginPath();g.ellipse(x,y,rr(6,20),rr(8,30),0,0,7);g.fill();}}
 for(let i=0;i<150;i++){const x=R()*w;let y=R()*h;g.strokeStyle=f?'rgba(0,0,0,.6)':'rgba(20,13,8,.55)';g.lineWidth=rr(1.5,4);g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++)g.lineTo(x+rr(-6,6),y+=rr(12,30));g.stroke();}},7);
/* one board of wood in x0..x1, y0..y1, grain along x (or y) */
function board(g,f,x,y,W,H,hue,l,along=true){g.save();g.beginPath();g.rect(x,y,W,H);g.clip();g.fillStyle=f?'#b8b8b8':hsl(hue,rr(26,36),l);g.fillRect(x,y,W,H);const n=Math.round((along?H:W)*.55);
 const kx=rr(.15,.85)*(along?W:H),ky=rr(.25,.75)*(along?H:W),kr=rr(.05,.13)*(along?H:W);
 for(let i=0;i<n;i++){const v=i/n*(along?H:W)+rr(-1,1);g.strokeStyle=f?`rgba(${R()<.5?'60,60,60':'230,230,230'},${rr(.05,.25)})`:`rgba(${R()<.65?'58,34,16':'235,200,150'},${rr(.05,.24)})`;g.lineWidth=rr(.5,2);g.beginPath();for(let u=0;u<=(along?W:H);u+=12){const q=(v-ky)/(kr*2.4),bend=Math.exp(-(((u-kx)/(kr*3.4+6))**2))*kr*1.5*Math.sign(q||1)*Math.exp(-q*q*.35);const a=u,b=v+bend;along?g.lineTo(x+a,y+b):g.lineTo(x+b,y+a);}g.stroke();}
 if(kr>4&&R()<.75){const cx=x+(along?kx:ky),cy=y+(along?ky:kx);for(let r=kr;r>1;r-=2){g.strokeStyle=f?'rgba(70,70,70,.5)':`rgba(52,28,12,${rr(.35,.7)})`;g.lineWidth=1.4;g.beginPath();g.ellipse(cx,cy,along?r*1.25:r,along?r:r*1.25,0,0,7);g.stroke();}}
 g.fillStyle=f?'rgba(0,0,0,.55)':'rgba(24,14,6,.6)';if(along){g.fillRect(x,y,W,2);g.fillRect(x,y+H-3,W,3);}else{g.fillRect(x,y,2,H);g.fillRect(x+W-3,y,3,H);}g.restore();}
const nail=(g,f,x,y)=>{g.fillStyle=f?'#e8e8e8':'#33302c';g.beginPath();g.arc(x,y,3.4,0,7);g.fill();if(!f){g.fillStyle='rgba(70,36,14,.28)';g.beginPath();g.ellipse(x,y+9,3,11,0,0,7);g.fill();}};
const plankT=()=>pair(512,512,(g,w,h,f)=>{for(let i=0;i<4;i++){board(g,f,0,i*128,512,128,rr(26,34),rr(40,52));for(const x of [18,494])for(const y of [30,98])nail(g,f,x,i*128+y);}},19);
const crateT=()=>pair(512,512,(g,w,h,f)=>{for(let i=0;i<5;i++)board(g,f,0,i*102.4,512,102.4,rr(28,36),rr(41,50));
 const S=(x,y,W,H,al)=>{if(!f){g.fillStyle='rgba(20,10,4,.35)';g.fillRect(x-5,y-2,W+10,H+9);}board(g,f,x,y,W,H,rr(28,34),rr(50,57),al);if(f){g.fillStyle='rgba(255,255,255,.5)';g.fillRect(x,y,W,H);}};
 g.save();g.translate(256,256);g.rotate(-.785);S(-330,-34,660,68,true);g.restore();S(0,0,66,512,false);S(446,0,66,512,false);S(66,0,380,62,true);S(66,450,380,62,true);for(const x of [20,46,466,492])for(const y of [22,46,466,490])nail(g,f,x,y);
 if(!f){g.save();g.translate(256,256);g.rotate(-.02);g.globalAlpha=.6;g.fillStyle='#2b1c10';g.font='900 54px Arial';g.textAlign='center';g.restore();}},23);
const endT=()=>pair(256,256,(g,w,h,f)=>{g.fillStyle=f?'#777':'#5a4230';g.fillRect(0,0,w,h);g.fillStyle=f?'#bbb':'#c79a63';g.beginPath();g.arc(128,128,118,0,7);g.fill();for(let r=6;r<116;r+=rr(4,8)){g.strokeStyle=f?'rgba(70,70,70,.5)':`rgba(122,76,36,${rr(.3,.65)})`;g.lineWidth=rr(1,2.6);g.beginPath();for(let a=0;a<=6.3;a+=.2)g.lineTo(128+Math.cos(a)*(r+Math.sin(a*3+r)*1.6),128+Math.sin(a)*(r+Math.cos(a*2+r)*1.6));g.stroke();}
 for(let i=0;i<7;i++){const a=rr(0,6.28);g.strokeStyle=f?'rgba(20,20,20,.7)':'rgba(60,32,14,.7)';g.lineWidth=rr(1,3);g.beginPath();g.moveTo(128+Math.cos(a)*8,128+Math.sin(a)*8);g.lineTo(128+Math.cos(a+.06)*rr(50,112),128+Math.sin(a+.06)*rr(50,112));g.stroke();}},31);
const rockT=()=>pair(512,512,(g,w,h,f)=>{g.fillStyle=f?'#888':'#969a92';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){const x=R()*w,y=R()*h,r=rr(5,52),v=R(),q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,f?(v<.5?'rgba(40,40,40,.3)':'rgba(230,230,230,.28)'):v<.42?'rgba(48,52,48,.28)':v<.8?'rgba(170,172,160,.24)':'rgba(84,112,46,.42)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);}
 for(let i=0;i<34;i++){let x=R()*w,y=R()*h;g.strokeStyle=f?'rgba(0,0,0,.6)':'rgba(38,40,36,.5)';g.lineWidth=rr(1,2.6);g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++)g.lineTo(x+=rr(-26,26),y+=rr(4,30));g.stroke();}},41);
function plainMats(T){const mk=(k,p,b,r=.9)=>{const [c,h]=T[k]?[T[k],null]:p();return new THREE.MeshStandardMaterial({map:c,bumpMap:h,bumpScale:b,roughness:r,envMapIntensity:.55});};
 return {bark:mk('bark',barkT,3.2,.95),barkp:T.barkp?mk('barkp',barkT,3.2,.95):mk('bark',barkT,3.2,.95),plank:mk('plank',plankT,1.6),crate:mk('crate',crateT,2.2),rock:mk('rock',rockT,1.4,.96),end:mk('end',endT,1.2)};}
/* white tops under the snow: anything facing up turns white */
const snowy=(m,side=0)=>{const q=m.clone(),pr=m.onBeforeCompile,k0=m.customProgramCacheKey?m.customProgramCacheKey():'';q.onBeforeCompile=(s,r)=>{pr&&pr.call(m,s,r);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWn,vWq;').replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\n vec3 wn=normal;\n#ifdef USE_INSTANCING\n mat3 qm=mat3(instanceMatrix);wn=qm*(wn/vec3(dot(qm[0],qm[0]),dot(qm[1],qm[1]),dot(qm[2],qm[2])));\n#endif\n vWn=normalize(mat3(modelMatrix)*wn);').replace('#include <project_vertex>','#include <project_vertex>\n {vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n wq=instanceMatrix*wq;\n#endif\n vWq=(modelMatrix*wq).xyz;}');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWn,vWq;'+(side?'\nfloat sh3(vec3 p){return fract(sin(dot(p,vec3(41.3,289.1,97.7)))*43758.5);}float sn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(sh3(i),sh3(i+vec3(1,0,0)),f.x),mix(sh3(i+vec3(0,1,0)),sh3(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh3(i+vec3(0,0,1)),sh3(i+vec3(1,0,1)),f.x),mix(sh3(i+vec3(0,1,1)),sh3(i+vec3(1,1,1)),f.x),f.y),f.z);}':'')).replace('#include <map_fragment>','#include <map_fragment>\n float sn=smoothstep(.45,.7,vWn.y+(diffuseColor.r-.35)*.5);'+(side?'{float w=dot(vWn,vec3(.58,.0,-.81)),z=sn3(vWq*vec3(7.,2.6,7.))*.6+sn3(vWq*vec3(23.,11.,23.))*.4;sn=max(sn,smoothstep(.62,.78,w*.72+(z-.5)*.95+(.3-diffuseColor.r)*.5));}':'')+'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.91,.98),sn);');};q.customProgramCacheKey=()=>'snowtop'+side+k0;return q;};
const G=(...a)=>new THREE.BoxGeometry(...a),C=(a,b,h,n=14)=>new THREE.CylinderGeometry(a,b,h,n);
const cap=(r,n=18)=>new THREE.CircleGeometry(r,n);
const uvs=(g,u,v,ou=0,ov=0)=>{const a=g.attributes.uv;for(let i=0;i<a.count;i++)a.setXY(i,a.getX(i)*u+ou,a.getY(i)*v+ov);return g;};
/* boards cut from a sheet of planks: the grain runs along the longest side */
let bn=0;function plk(w,h,d){const g=G(w,h,d),p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,L=w>=h&&w>=d?0:h>=d?1:2,o=(bn=(bn+1)%4)*.25+.02,ox=(bn*.37)%1;for(let i=0;i<p.count;i++){const q=[p.getX(i),p.getY(i),p.getZ(i)],m=[Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i))],a=q[L];let b=0;for(let k=0;k<3;k++)if(k!==L&&m[k]<.5)b=q[k];if(m[L]>.5){u.setXY(i,ox+q[(L+1)%3]*.4,o+q[(L+2)%3]*.4);}else u.setXY(i,ox+a*.42,o+.11+Math.max(-.1,Math.min(.1,b*.42)));}return g;}
const at=(x,y,z,rx=0,ry=0,rz=0,s=1)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(s,s,s));
/* [material name, geometry, matrix] list -> one geometry with a group per material */
function merge(list){const by={};for(const [m,g0,x] of list){const g=g0.index?g0.toNonIndexed():g0;if(x)g.applyMatrix4(x);(by[m]=by[m]||[]).push(g);}
 const pos=[],nor=[],uv=[],o=new THREE.BufferGeometry(),mats=[];let n=0;for(const m in by){const s=n;for(const g of by[m]){pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);uv.push(...g.attributes.uv.array);n+=g.attributes.position.count;}o.addGroup(s,n-s,mats.length);mats.push(m);}
 o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));o.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));o.userData.mats=mats;return o;}
/* a round log lying along x, cut ends showing the rings */
const logX=(L,r,len,x,y,z,ry=0,rz=0,n=14,taper=1)=>{const M=at(x,y,z,0,ry,rz),q=(rx,yy,zz)=>new THREE.Matrix4().multiplyMatrices(M,at(rx,0,0,0,yy,zz));L.push(['bark',uvs(new THREE.CylinderGeometry(r*taper,r,len,n,1,true),Math.max(1,Math.round(r*7)),len*.7),new THREE.Matrix4().multiplyMatrices(M,at(0,0,0,0,0,Math.PI/2))],['end',cap(r,n),q(len/2,Math.PI/2,0)],['end',cap(r*taper,n),q(-len/2,-Math.PI/2,0)]);};
/* plain shapes, filling the same box as the model would */
function plainGeo(k){sd=100+k.length*7+k.charCodeAt(0);const K=KIND[k],{w,h,d}=K,L=[];
 if(k==='oak'||k==='pine'){const n=22,seg=9,g=new THREE.CylinderGeometry(w*.3,w*.36,h,n,seg,true),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/h+.5,a=Math.atan2(p.getZ(i),p.getX(i)),fl=Math.pow(1-y,5)*(k==='oak'?.75:.42)*(1+.55*Math.cos(a*5+1)),b=1+.05*Math.sin(a*3+y*4)+.035*Math.sin(a*7)+fl;p.setX(i,p.getX(i)*b);p.setZ(i,p.getZ(i)*b);}g.computeVertexNormals();L.push(['bark',uvs(g,k==='oak'?3:2,2.4),at(0,h/2,0)]);
  if(k==='oak')for(let i=0;i<5;i++){const a=i*1.257+.4;L.push(['bark',uvs(C(.05,.15,.95,7),1,.6),at(Math.cos(a)*w*.47,.1,Math.sin(a)*w*.47,Math.sin(a)*1.32,0,-Math.cos(a)*1.32)]);}return merge(L);}
 if(k==='log'){logX(L,h/2,w,0,h/2,0,0,0,20,.92);L.push(['bark',uvs(C(.07,.13,.5,8),1,.4),at(w*.2,h*.92,.1,.5)],['end',cap(.07,8),at(w*.2,h*.92+.22,.22,-1.07)],['bark',uvs(C(.05,.1,.42,8),1,.4),at(-w*.27,h*.75,-d*.42,-1.2)]);return merge(L);}
 if(k==='stump'){const g=new THREE.CylinderGeometry(w*.35,w*.42,h,20,5,true),p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i)/h+.5,a=Math.atan2(p.getZ(i),p.getX(i)),b=1+Math.pow(1-y,3)*.3*(1+.7*Math.cos(a*5))+.03*Math.sin(a*4);p.setX(i,p.getX(i)*b);p.setZ(i,p.getZ(i)*b);}g.computeVertexNormals();L.push(['bark',uvs(g,3,.7),at(0,h/2,0)],['end',cap(w*.352,20),at(0,h,0,-Math.PI/2)]);return merge(L);}
 if(k==='rock'){const g=new THREE.IcosahedronGeometry(1,4),p=g.attributes.position,u=g.attributes.uv;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),n=1+.15*Math.sin(x*3.1+z*2.3)+.1*Math.sin(y*5.3+x*4.1)+.055*Math.sin(z*9.1+y*7)+.03*Math.sin(x*15+z*13);p.setXYZ(i,x*n*w*.47,Math.max(-.1,y*n*h*.6+h*.42),z*n*d*.47);u.setXY(i,x*n*.9+y*.4,z*n*.9+y*.5);}
  /* smooth shading across the split faces */const key={},N=[];g.computeVertexNormals();const nn=g.attributes.normal;for(let i=0;i<p.count;i++){const q=[p.getX(i).toFixed(3),p.getY(i).toFixed(3),p.getZ(i).toFixed(3)].join();(key[q]=key[q]||[]).push(i);}for(const q in key){const v=new THREE.Vector3();for(const i of key[q])v.add(new THREE.Vector3(nn.getX(i),nn.getY(i),nn.getZ(i)));v.normalize();for(const i of key[q])nn.setXYZ(i,v.x,v.y,v.z);}
  return merge([['rock',g,null]]);}
 if(k==='pile'){const r=h/10;for(let q=0;q<5;q++)for(let i=0;i<9-(q%2);i++){const x=(i-4+(q%2)*.5)*w/9.2,y=r+q*r*1.86,e=rr(.92,1.06),j=rr(-.05,.05);L.push(['bark',uvs(new THREE.CylinderGeometry(r*e,r*e,d,9,1,true),1,.7),at(x,y,j,Math.PI/2)],['end',cap(r*e,9),at(x,y,j+d/2,0,0,rr(0,6))],['end',cap(r*e,9),at(x,y,j-d/2,0,Math.PI,rr(0,6))]);}
  for(const s of [-1,1])for(const z of [-.32,.32])L.push(['bark',C(.05,.06,h+.12,7),at(s*(w/2-.02),h/2+.05,z)]);return merge(L);}
 if(k==='crate')return merge([['crate',G(w,h,d),at(0,h/2,0)]]);
 if(k==='crates')return merge([['crate',G(1.24,1.22,1.24),at(-.66,.61,0,0,.05)],['crate',G(1.24,1.22,1.24),at(.66,.61,0,0,-.08)],['crate',G(1.2,1.2,1.2),at(-.08,1.84,0,0,.35)]]);
 if(k==='pallet'){for(const s of [-1,1]){for(let i=0;i<7;i++)L.push(['plank',plk(w/2-.05,.16,.03),at(s*w/4,.11+i*.21,.1,rr(-.02,.02),0,rr(-.012,.012))]);for(const q of [-1,0,1])L.push(['plank',plk(.1,h,.1),at(s*w/4+q*(w/4-.1),h/2,.03)]);for(let i=0;i<3;i++)L.push(['plank',plk(w/2-.05,.12,.03),at(s*w/4,.2+i*.55,-.04)]);L.push(['plank',plk(.08,1.45,.08),at(s*w/4,.6,-.2,.42)]);}return merge(L);}
 if(k==='spool'){for(const s of [-1,1]){L.push(['plank',uvs(new THREE.CylinderGeometry(h/2,h/2,.1,30,1,true),6,.1),at(s*(w/2-.06),h/2,0,0,0,Math.PI/2)],['plank',uvs(cap(h/2,30),1.6,1.6),at(s*(w/2-.06)+.05,h/2,0,0,Math.PI/2)],['plank',uvs(cap(h/2,30),1.6,1.6),at(s*(w/2-.06)-.05,h/2,0,0,-Math.PI/2)],['bark',C(.09,.09,.05,10),at(s*(w/2),h/2,0,0,0,Math.PI/2)]);}
  for(let i=0;i<14;i++){const a=i/14*6.283,r=h*.26;L.push(['plank',plk(w-.12,.2,.05),at(0,h/2+Math.sin(a)*r,Math.cos(a)*r,-a)]);}return merge(L);}
 if(k==='wall'){for(let i=0;i<12;i++){const H=h-.3+rr(0,.2),r=rr(.155,.185);L.push(['bark',uvs(new THREE.CylinderGeometry(r*.95,r,H,10,1,true),1,1.6,rr(0,1),rr(0,1)),at((i-5.5)*w/12,H/2,rr(-.02,.02),0,rr(0,6),rr(-.012,.012))],['end',uvs(new THREE.ConeGeometry(r*.95,.3,10,1,true),.3,.3,.3,.3),at((i-5.5)*w/12,H+.14,0)]);}
  for(const y of [.6,1.55])logX(L,.08,w-.1,0,y,-.2,0,0,8);return merge(L);}
 /* hut: stacked logs crossing at the corners, a plank roof, a dark door and two windows with shutters */
 for(let r=0;r<9;r++){for(const s of [-1,1])logX(L,.135,w+.24,0,.14+r*.26,s*(d/2-.2),0,0,8);for(const s of [-1,1])logX(L,.135,d+.2,s*(w/2-.2),.27+r*.26-.13,0,Math.PI/2,0,8);}
 for(const s of [-1,1])for(let i=0;i<9;i++)L.push(['plank',plk((w+.7)/9-.02,.05,d*.66),at((i-4)*(w+.7)/9,2.72+rr(0,.015),s*d*.28,s*.42)]);
 for(const s of [-1,1])L.push(['bark',G(w-.4,.5,.06),at(0,2.5,s*.6)],['plank',plk(.08,.75,d*.5),at(s*(w/2-.2),2.55,0)]);
 L.push(['bark',C(.09,.09,w+.7,8),at(0,3.13,0,0,0,Math.PI/2)]);
 for(const s of [-1,1]){L.push(['plank',plk(.95,1.9,.06),at(s*.9,.97,s*(d/2-.05))],['plank',plk(.1,2.05,.1),at(s*.9-.52,1,s*(d/2-.04))],['plank',plk(.1,2.05,.1),at(s*.9+.52,1,s*(d/2-.04))],['plank',plk(1.2,.12,.12),at(s*.9,2,s*(d/2-.04))]);
  L.push(['plank',plk(.8,.7,.05),at(-s*1.2,1.4,s*(d/2-.04))],['plank',plk(.96,.09,.1),at(-s*1.2,1.02,s*(d/2-.02))],['plank',plk(.96,.09,.1),at(-s*1.2,1.78,s*(d/2-.02))]);}
 L.push(['bark',G(w-.4,2.3,d-.4),at(0,1.15,0)]);return merge(L);}

/* ---------- leaves: cards with a branch of leaves on them, in clumps ---------- */
function leafTex(snow){return canvasTex(512,512,(g,w,h)=>{g.clearRect(0,0,w,h);const L=(x,y,r,a,c)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=c;g.beginPath();g.moveTo(0,-r);g.bezierCurveTo(r*.62,-r*.5,r*.55,r*.5,0,r);g.bezierCurveTo(-r*.55,r*.5,-r*.62,-r*.5,0,-r);g.fill();g.strokeStyle='rgba(30,50,14,.35)';g.lineWidth=1;g.beginPath();g.moveTo(0,-r);g.lineTo(0,r);g.stroke();g.restore();};
 g.strokeStyle='#4b3826';g.lineWidth=6;for(let i=0;i<7;i++){const a=i*.9;g.beginPath();g.moveTo(256,256);g.quadraticCurveTo(256+Math.cos(a)*90,256+Math.sin(a)*60,256+Math.cos(a)*200,256+Math.sin(a)*200);g.stroke();}
 for(let i=0;i<340;i++){const a=Math.random()*6.28,q=Math.sqrt(Math.random())*222,l=30+Math.random()*30;L(256+Math.cos(a)*q,256+Math.sin(a)*q,13+Math.random()*13,Math.random()*6.28,snow&&Math.random()<.55?`hsl(212,${20+Math.random()*30}%,${84+Math.random()*13}%)`:`hsl(${snow?120+Math.random()*30:84+Math.random()*32},${snow?22:34+Math.random()*26}%,${l*(snow?.62:.82)}%)`);}});}
function canopy(trees,tex,snow,shadows){
 const o=new THREE.Object3D(),M=[],c=new THREE.Color(),cols=[];
 for(const t of trees){const n=t.k===2?15:19;for(let i=0;i<n;i++){let y,r,s;if(t.k===2){const u=i/n;y=t.h*(.36+.66*u);r=t.h*.2*(1-u)*Math.sqrt(Math.random()+.2);s=t.h*(.36-.2*u);}else{const a=Math.random();y=t.h*(.56+.4*a);r=t.h*.3*Math.sqrt(Math.random())*(1-Math.abs(a-.45)*.8);s=t.h*(.24+Math.random()*.14);}
  const a=i*2.399+t.x;o.position.set(t.x+Math.cos(a)*r,y,t.z+Math.sin(a)*r);o.rotation.set((Math.random()-.5)*(t.k===2?.7:1.5)+(t.k===2?1.15:0),a,(Math.random()-.5)*1.3);o.scale.set(s,s,s);o.updateMatrix();M.push(o.matrix.clone());const v=.78+Math.random()*.4;if(snow)c.setRGB(v*.98,v*1.01,v*1.06);else if(t.k===2)c.setRGB(v*.62,v*.8,v*.68);else c.setRGB(v*(.9+Math.random()*.25),v,v*.72);cols.push(c.clone());}}
 const g=new THREE.PlaneGeometry(1,1,2,2);{const p=g.attributes.position;for(let i=0;i<p.count;i++)p.setZ(i,-(p.getX(i)**2+p.getY(i)**2)*.5);g.computeVertexNormals();}
 const m=new THREE.MeshStandardMaterial({map:tex,alphaTest:.42,side:THREE.DoubleSide,roughness:.85,envMapIntensity:.5});
 /* light through the leaves, and a little sway */
 const U={t:{value:0}};m.onBeforeCompile=s=>{s.uniforms.uT=U.t;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uT;').replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip=instanceMatrix[3].xyz;transformed.xy+=vec2(sin(uT*1.1+ip.x*.7+position.y*3.),cos(uT*.9+ip.z*.6+position.x*3.))*.018;\n#endif');
  s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=diffuseColor.rgb*'+(snow?'.1':'.16')+';').replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'));};
 const im=new THREE.InstancedMesh(g,m,M.length);M.forEach((q,i)=>{im.setMatrixAt(i,q);im.setColorAt(i,cols[i]);});im.frustumCulled=false;im.castShadow=!!shadows;im.receiveShadow=false;
 if(shadows)im.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,map:tex,alphaTest:.42,side:THREE.DoubleSide});
 im.onBeforeRender=()=>{U.t.value=performance.now()/1000;};return im;
}
/* grass and fern cards */
function tuftTex(fern){return canvasTex(256,256,(g,w,h)=>{g.clearRect(0,0,w,h);sd=fern?61:67;const n=fern?13:46;for(let i=0;i<n;i++){const x=128+rr(-1,1)*(fern?26:86),b=rr(-1,1)*(fern?1:.45),L=rr(fern?150:90,fern?225:225),ex=x+b*(fern?118:70),ey=256-L*(1-Math.abs(b)*.35);
 if(!fern){const q=g.createLinearGradient(0,256,0,ey);const H=rr(68,96),l=rr(26,40);q.addColorStop(0,hsl(H,38,l*.5));q.addColorStop(1,hsl(H-8,46,l+12));g.fillStyle=q;const W=rr(3.5,7.5);g.beginPath();g.moveTo(x-W,258);g.quadraticCurveTo(x-W+b*20,256-L*.55,ex,ey);g.quadraticCurveTo(x+W+b*20,256-L*.5,x+W,258);g.fill();}
 else{const l=rr(24,36);g.strokeStyle=hsl(88,34,l*.8);g.lineWidth=2.5;g.beginPath();g.moveTo(x,258);g.quadraticCurveTo(x+b*30,256-L*.8,ex,ey);g.stroke();for(let u=.18;u<1;u+=.055){const px=(1-u)*(1-u)*x+2*u*(1-u)*(x+b*30)+u*u*ex,py=(1-u)*(1-u)*258+2*u*(1-u)*(256-L*.8)+u*u*ey,m=(1-u)*34+4;for(const s of [-1,1]){g.fillStyle=hsl(rr(86,104),40,l+rr(-3,8));g.save();g.translate(px,py);g.rotate(s*1.05+b*.7);g.beginPath();g.ellipse(0,-m/2,4.2,m/2,0,0,7);g.fill();g.restore();}}}}});}
/* rows of far trees, painted on a ring around the wood */
function farTex(snow,seed){const t=canvasTex(2048,512,(g,w,h)=>{g.clearRect(0,0,w,h);sd=seed;for(let i=0;i<150;i++){const x=R()*w,H=rr(250,480)*(i<70?1:.8),pine=R()<.62,l=snow?rr(26,40):rr(15,27)+(i/150)*5,hu=snow?205:rr(92,128),sa=snow?14:rr(20,34);for(const ox of [0,-w,w]){const X=x+ox;if(X<-140||X>w+140)continue;g.fillStyle=hsl(26,18,l*.6);g.fillRect(X-4,h-H*.6,8,H*.6);
  if(pine){for(let k=0;k<13;k++){const u=k/13,y=h-H*(1-u*.8),W=(10+u*H*.2);g.fillStyle=hsl(hu,sa,l*(.75+.5*(1-u)));g.beginPath();g.moveTo(X,y-20);for(let q=-1;q<=1;q+=.2)g.lineTo(X+q*W,y+22+(Math.round(q*5)%2?9:0));g.closePath();g.fill();if(snow){g.fillStyle='rgba(232,240,252,.6)';g.beginPath();g.moveTo(X,y-20);g.lineTo(X-W*.8,y+17);g.lineTo(X,y+4);g.lineTo(X+W*.8,y+17);g.fill();}}}
  else for(let k=0;k<30;k++){const a=k*2.4,q=Math.sqrt(k/30),r=rr(18,40);g.fillStyle=k%3&&snow?`rgba(214,226,244,.75)`:hsl(hu-14,sa+6,l*(1.25-.5*(Math.sin(a)*q*.5+.5)));g.beginPath();g.arc(X+Math.cos(a)*q*H*.2,h-H*.72+Math.sin(a)*q*H*.24,r,0,7);g.fill();}}}
 g.fillStyle=hsl(snow?210:96,snow?12:26,snow?34:13);for(let x=0;x<w;x+=26){g.beginPath();g.arc(x,h,rr(20,58),0,7);g.fill();}});t.wrapS=THREE.RepeatWrapping;return t;}
/* a sky that is brighter toward the sun; ground haze at the horizon */
function sky(top,mid,low,sun,dir){const m=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{a:{value:new THREE.Color(top)},b:{value:new THREE.Color(mid)},c:{value:new THREE.Color(low)},s:{value:new THREE.Color(sun)},d:{value:new THREE.Vector3(...dir).normalize()}},
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec3 v;uniform vec3 a,b,c,s,d;float h2(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}void main(){vec3 q=normalize(v);float y=max(q.y,0.);vec3 k=mix(c,b,smoothstep(0.,.16,y));k=mix(k,a,smoothstep(.12,.75,y));vec2 u=q.xz/(q.y+.12)*1.4;float cl=ns(u)*.5+ns(u*2.1)*.3+ns(u*4.3)*.2;k=mix(k,mix(vec3(1.),s,.25),smoothstep(.52,.86,cl)*smoothstep(.03,.25,y)*.75);float g=max(dot(q,d),0.);k+=s*(pow(g,6.)*.16+pow(g,220.)*1.4);gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});
 const q=new THREE.Mesh(new THREE.SphereGeometry(160,32,18),m);q.renderOrder=2;/* after everything solid: only what is really sky is worked out */q.frustumCulled=false;return q;}

const built={};let SNW=null,BK=null,TC=null;const PG={},CM=new THREE.MeshBasicMaterial();
/* models that exist (a list next to them says which); anything missing is made here */
async function kit(onProgress,snow){
 let have=[];try{const r=await fetch('assets/forest.json');if(r.ok)have=await r.json();}catch(e){}
 const T={};const jobs=snow?[loadXmas()]:[],other=snow?/^fo_t_(far|twl|trees|ground|grass|fern)\./:/^fo_t_(fars|tws|bghs|treesw)\./;/* the pictures of the other season stay where they are */jobs.push(fetch('assets/forest_trees.json').then(r=>r.ok?r.json():null).then(j=>{TC=j;}).catch(()=>{}));jobs.push(fetch('assets/forest_bark.json').then(r=>r.ok?r.json():null).then(j=>{BK=j;}).catch(()=>{}));
 for(const n of have){if(other.test(n))continue;if(/^fo_t_(fars?|grass|fern|twl|tws|bghs?|treesw?)\.webp$/.test(n))jobs.push(pic('assets/'+n).then(t=>{t.wrapS=/far/.test(n)?THREE.MirroredRepeatWrapping:THREE.ClampToEdgeWrapping;t.wrapT=THREE.ClampToEdgeWrapping;T[n.replace(/^fo_t_|\..*$/g,'')]=t;}).catch(()=>{}));else if(/^fo_t_(oak|pine)n?\.webp$/.test(n))jobs.push(pic('assets/'+n,!/n\.webp$/.test(n),true).then(t=>{T[n.replace(/^fo_t_|\..*$/g,'')]=t;}).catch(()=>{}));else if(/\.(webp|jpg)$/.test(n))jobs.push(load('assets/'+n).then(t=>{T[n.replace(/^fo_t_|\..*$/g,'')]=t;}).catch(()=>{}));else jobs.push(loadModel(n).catch(()=>{}));}
 let d=0;await Promise.all(jobs.map(j=>j.then(()=>onProgress&&onProgress(++d,jobs.length))));return T;
}
export async function buildForest(scene,Q,onProgress,id){
 if(built[id])return built[id];return built[id]=(async()=>{const snow=id==='snow';
 SMALL.on=!Q.grass&&!Q.shadows;const T=await kit(onProgress,snow),M=plainMats(T);if(snow)for(const k in M)M[k]=snowy(M[k]);
 make(scene,Q,T,M,snow);if(snow)await SNW;return true;})();
}
/* how the models stand in for one kind of prop at scale 1: [model, matrix] list, and one plain surface of the same shape for the paint
   to land on (with the trunk going up, for a tree). null = no model, the shape is made in code */
const MS_={};
function modelSet(k){if(k in MS_)return MS_[k];const K=KIND[k],n=k==='crates'?'fo_crate':'fo_'+k;if(!A[n])return MS_[k]=null;const bk=K.tree&&BK&&BK[k];if(bk)topOff(A[n],bk.y[1]);
 const src=A[n].scene.children[0],b=modelBounds(n),S=b.size,v=new THREE.Vector3(),P=[];src.updateMatrix();src.traverse(q=>{if(q.isMesh&&!P.length){const p=q.geometry.attributes.position,ix=q.geometry.index,m=q===src?q.matrix:new THREE.Matrix4().multiplyMatrices(src.matrix,q.matrix);for(let i=0;i<ix.count;i++)P.push(v.fromBufferAttribute(p,ix.getX(i)).applyMatrix4(m).clone());}});
 const c0=[(b.min.x+b.max.x)/2,b.min.y,(b.min.z+b.max.z)/2],mt=(sx,sy,sz,x=0,y=0,z=0,ry=0,c=c0)=>new THREE.Matrix4().makeTranslation(x,y,z).multiply(new THREE.Matrix4().makeRotationY(ry)).multiply(new THREE.Matrix4().makeScale(sx,sy,sz)).multiply(new THREE.Matrix4().makeTranslation(-c[0],-c[1],-c[2])),at=[],o={at};
 if(K.tree||k==='stump'){/* round ones keep their proportions; the trunk, not the spread of the roots, gets the wanted size */
  const band=P.filter(q=>q.y>b.min.y+S.y*(K.tree?.5:.55)&&q.y<b.min.y+S.y*.93);let x=0,z=0;for(const q of band){x+=q.x;z+=q.z;}x/=band.length;z/=band.length;let r=0;for(const q of band)r+=Math.hypot(q.x-x,q.z-z);r/=band.length;
  const e=K.w*(K.tree?.41:.4)/r;at.push([n,mt(e,e,e,0,0,0,0,[x,b.min.y,z])]);o.r=bk?bk.m*e:r*e;o.y=S.y*e;if(bk){o.y=(bk.y[1]-b.min.y)*e;o.up=(H,tp)=>trunkGeo(bk,e,[x,b.min.y,z],H,tp);}}
 else if(k==='log'){const L=K.w*.505;for(const q of [-1,1])at.push([n,mt(L/S.x,K.h/S.y,K.d/S.z,q*K.w*.248,0,q*.05,q>0?3.1:.06)]);}
 else if(k==='crates')for(const [x,y,z,r,w] of [[-.66,0,0,.05,1.24],[.66,0,0,-.08,1.24],[-.08,1.21,0,.35,1.2]])at.push([n,mt(w/S.x,w*.985/S.y,w/S.z,x,y,z,r)]);
 else at.push([n,mt(K.w/S.x,K.h/S.y,K.d/S.z)]);
 const pos=[];for(const [,m] of at)for(const q of P){v.copy(q).applyMatrix4(m);pos.push(v.x,v.y,v.z);}
 if(K.tree){const t=new THREE.CylinderGeometry(o.r*(bk?.8:1),o.r*(bk?1:1.1),4,18,1,true).toNonIndexed().attributes.position;for(let i=0;i<t.count;i++)pos.push(t.getX(i),t.getY(i)+2+o.y*(bk?1:.9),t.getZ(i));}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();o.col=g;return MS_[k]=o;}
/* the snowy copy of a model's material, shared by all of its kind */
const WM={};function whiten(lod,name,snow){if(!snow)return;lod.traverse(q=>{if(q.isMesh)q.material=WM[name]||(WM[name]=snowy(q.material,/oak|pine/.test(name)?1:0));});}
function make(scene,Q,T,M,snow){
 const grp=new THREE.Group();grp.name=snow?'snowwood':'forest';grp.visible=false;scene.add(grp);
 const bunkers=[],obs=[],trees=[],o=new THREE.Object3D(),geos={},rnd=(()=>{let s=snow?77:31;return ()=>((s=(s*16807)%2147483647)/2147483647);})();
 for(const [k,x,z,ry,s] of SPOTS){const K=KIND[k],name='fo_'+k,g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;let mesh,col;
  const M0=modelSet(k);
  if(M0){for(const [n,x] of M0.at){const l=lodObject(n,[0,13,25]),t=new THREE.Group();t.matrixAutoUpdate=false;t.matrix.copy(x);t.add(l);const u=new THREE.Group();u.scale.setScalar(s);u.add(t);g.add(u);whiten(l,n,snow);}
   mesh=new THREE.Mesh(M0.col,CM);mesh.scale.setScalar(s);mesh.visible=false;g.add(mesh);col=mesh;}
  else{const q=geos[k]||(geos[k]={geo:PG[k]||(PG[k]=plainGeo(k)),at:[]});mesh=new THREE.Mesh(q.geo,CM);mesh.scale.setScalar(s);mesh.visible=false;g.add(mesh);col=mesh;}
  grp.add(g);g.updateMatrixWorld(true);if(!M0)geos[k].at.push(mesh.matrixWorld.clone());g.userData.col=col;g.userData.id=k;g.userData.box=new THREE.Box3().setFromObject(mesh);bunkers.push(g);obs.push(footprint(k,x,z,ry,s));
  if(K.tree){const h=(K.tree===2?13:10.5)*s*(.9+rnd()*.25);trees.push(M0?{x,z,h,k:K.tree,r:M0.r*s*1.1,y0:M0.y*s*.9,up:M0.up,ry,s,n:k}:{x,z,h,k:K.tree,r:K.w*.3*s,y0:K.h*s*.96});}}
 /* the plain props of one kind are drawn together (the mesh inside each group is only there for the paint to land on) */
 for(const k in geos){const q=geos[k],im=new THREE.InstancedMesh(q.geo,q.geo.userData.mats.map(n=>M[n]),q.at.length);q.at.forEach((x,i)=>im.setMatrixAt(i,x));im.castShadow=im.receiveShadow=true;im.frustumCulled=false;grp.add(im);}
 /* the wood around the field */
 const out=[];for(let i=0;i<4000&&out.length<(Q.grass?210:120);i++){const a=rnd()*6.2832,q=1+Math.pow(rnd(),.7)*1.5,x=Math.cos(a)*(HX+4)*q,z=Math.sin(a)*(HZ+4)*q;if(Math.abs(x)<HX+2.2&&Math.abs(z)<HZ+2.2)continue;if(out.some(t=>Math.hypot(t.x-x,t.z-z)<2.6))continue;const k=rnd()<(snow?.74:.5)?2:1;out.push({x,z,h:(k===2?12+rnd()*6:9+rnd()*4.5),k,r:.2+rnd()*.16,y0:0});}
 /* photos of whole trees round the field, grown trees on it (woodtree.js); what is missing falls back to the older, simpler trees */
 const photo=T[snow?'treesw':'trees']&&TC&&TC[snow?'treesw':'trees'],twig=T[snow?'tws':'twl'],bgh=T[snow?'bghs':'bgh'],real=twig&&bgh,all=photo?trees.slice():trees.concat(out);
 if(photo){const cs=photo,big=cs.map((c,i)=>i).filter(i=>cs[i][6]!==1),fir=cs.map((c,i)=>i).filter(i=>cs[i][6]===1);grp.add(photoTrees(out.map(t=>{const L=t.k===2?fir:big,c=L[Math.floor(rnd()*L.length)];return {x:t.x,z:t.z,h:t.h*1.08*(cs[c][7]||1),c,f:rnd()<.5};}),T[snow?'treesw':'trees'],cs,{snow,tint:snow?0xd8dcea:0xb4bba4}));}
 for(const [n,k] of [['oak',1],['pine',2]]){const BM=T[n]&&T[n+'n']?(T['m_'+n+snow]||(T['m_'+n+snow]=snow?snowy(barkMat(T[n],T[n+'n']),1):barkMat(T[n],T[n+'n']))):null,own=trees.filter(t=>t.n===n&&t.up&&BM),rest=all.filter(t=>t.k===k&&!own.includes(t));
  if(own.length){const im=new THREE.InstancedMesh(own[0].up(k===2?12:9,k===2?.86:.6),BM,own.length);own.forEach((t,i)=>{o.position.set(t.x,0,t.z);o.rotation.set(0,t.ry,0);o.scale.setScalar(t.s);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.castShadow=im.receiveShadow=true;im.frustumCulled=false;grp.add(im);
   if(real){const mt=(t,i)=>new THREE.Matrix4().makeRotationY(t.ry+i*1.3).scale(new THREE.Vector3(t.s,t.s,t.s)).setPosition(t.x,0,t.z),G=[0,1].map(i=>grow(n,(k===2?911:421)+i*37,k===2?12.2:10.4,own[0].y0/own[0].s/.9,own[0].r/own[0].s/1.1)),at=own.map((t,i)=>[G[i%2],mt(t,i)]);
    G.forEach((g,q)=>{const L=at.filter((_,i)=>i%2===q);if(!L.length)return;const w=new THREE.InstancedMesh(g.wood,BM,L.length);L.forEach(([,m],i)=>w.setMatrixAt(i,m));w.castShadow=w.receiveShadow=true;w.frustumCulled=false;grp.add(w);});
    grp.add(cards(leaves(at,k===2?bgh:twig,n,{snow,shadows:Q.shadows,per:k===2?1:snow?1:Q.grass?2:1,size:k===2?1.25:snow?1:Q.grass?1.1:1.4,back:k===2&&snow?T.bgh:null,tint:snow?0xdfe3ee:k===2?0x82996c:0xb9c0a0})));}}
  if(!rest.length)continue;const tg=BM?uvs(C(k===2?.1:.42,1,1,12),1,20/(BK[n].t||1)):uvs(C(.42,1,1,12),3,3.2),tk=new THREE.InstancedMesh(tg,BM||(k===2?M.barkp:M.bark),rest.length);rest.forEach((t,i)=>{const h=t.h*(k===2&&BM?.96:.86)-t.y0;o.position.set(t.x,t.y0+h/2,t.z);o.rotation.set(0,i,0);o.scale.set(t.r,h,t.r);o.updateMatrix();tk.setMatrixAt(i,o.matrix);});tk.castShadow=tk.receiveShadow=true;tk.frustumCulled=false;grp.add(tk);}
 if(!photo||!real){const lk=snow?'leafs':'leaf0',lt=T[lk]||(T[lk]=leafTex(snow));if(!real)grp.add(canopy(trees,lt,snow,Q.shadows));if(!photo)grp.add(canopy(out,lt,snow,false));}
 /* ground, with worn dirt between the cover (in winter: real snow, see snowground.js) */
 let shade=null;
 if(!snow){const t=T.ground||canvasTex(1024,1024,(g,w,h)=>{g.fillStyle=snow?'#e6eef7':'#5b5a34';g.fillRect(0,0,w,h);sd=snow?3:13;const O=[[0,0],[-w,0],[w,0],[0,-h],[0,h],[-w,-h],[w,h],[-w,h],[w,-h]];
   for(let i=0;i<900;i++){const x0=R()*w,y0=R()*h,r=rr(6,66),v=R(),col=snow?(v<.5?'rgba(170,192,220,.18)':'rgba(255,255,255,.4)'):v<.4?'rgba(96,74,44,.35)':v<.75?'rgba(70,96,40,.35)':'rgba(140,120,66,.25)';for(const [ox,oy] of O){const x=x0+ox,y=y0+oy;if(x<-r||y<-r||x>w+r||y>h+r)continue;const gr=g.createRadialGradient(x,y,0,x,y,r);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(x-r,y-r,2*r,2*r);}}
   if(!snow)for(let i=0;i<2900;i++){const x=R()*w,y=R()*h,a=R()*6.28,p=rr(4,8.5),q=rr(1.8,3.8),c=['#7a5a2c','#8d6a30','#5d6b2c','#4c3a1e','#a07a3a','#6b4a22'][i%6];for(const [ox,oy] of O){const X=x+ox,Y=y+oy;if(X<-10||Y<-10||X>w+10||Y>h+10)continue;g.fillStyle='rgba(20,18,8,.35)';g.beginPath();g.ellipse(X+1.5,Y+2,p,q,a,0,7);g.fill();g.fillStyle=c;g.beginPath();g.ellipse(X,Y,p,q,a,0,7);g.fill();}}});
  const ph=!!T.ground,gm=new THREE.MeshStandardMaterial({map:t,color:0xffffff,roughness:.95,envMapIntensity:.4});t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(ph?72:34,ph?72:34);t.anisotropy=8;
  if(ph)gm.onBeforeCompile=q=>{q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nfloat gh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float gn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y);}').replace('#include <map_fragment>','vec2 g1=vMapUv,g2=mat2(.83,.56,-.56,.83)*vMapUv*.61+vec2(.37,.71);vec3 c1=texture2D(map,g1).rgb,c2=texture2D(map,g2).rgb;float gz=gn(vMapUv*.43)*.6+gn(vMapUv*1.7)*.4,gw=smoothstep(.4,.6,gz+(dot(c1,vec3(.33))-dot(c2,vec3(.33)))*.8);vec3 gc=mix(c2,c1,gw)*(.8+.42*gn(vMapUv*.17+7.));float gg=gn(vMapUv*.11+31.);gc=mix(gc,gc*vec3(.82,1.12,.62)*1.05,smoothstep(.5,.8,gg)*.75);diffuseColor.rgb*=gc*1.25;');};
  const m=new THREE.Mesh(new THREE.PlaneGeometry(200,200),gm);m.rotation.x=-Math.PI/2;m.receiveShadow=true;grp.add(m);}
 /* shade under the crowns, dark where cover meets the ground, and the ways people run, worn to bare earth */
 {const D=124,S=1024,px=v=>(v/D+.5)*S,t=canvasTex(S,S,(g)=>{g.fillStyle='#fff';g.fillRect(0,0,S,S);const u=S/D;sd=9;
   if(!snow)for(let p=0;p<8;p++){let x=rr(-HX+2,HX-2),z=-HZ;g.strokeStyle='rgba(206,176,138,.3)';g.lineCap='round';g.lineJoin='round';for(const sgn of [1,-1]){let a=x,c=z;g.lineWidth=u*rr(1.5,3);g.beginPath();g.moveTo(px(a*sgn),px(c*sgn));for(let k=0;k<9;k++){a=Math.max(-HX+1.5,Math.min(HX-1.5,a+rr(-5,5)));c+=HZ/4.5;for(const o of obs)if(Math.hypot(a-o.x,c-o.z)<Math.max(o.w,o.d)/2+1)a=o.x+(a>o.x?1:-1)*(o.w/2+1.4);g.lineTo(px(a*sgn),px(c*sgn));}g.stroke();}}
   const blob=(x,z,r,a,c='34,44,20')=>{const q=g.createRadialGradient(px(x),px(z),0,px(x),px(z),r*u);q.addColorStop(0,`rgba(${c},${a})`);q.addColorStop(.6,`rgba(${c},${a*.62})`);q.addColorStop(1,`rgba(${c},0)`);g.fillStyle=q;g.beginPath();g.arc(px(x),px(z),r*u,0,7);g.fill();};
   const sc=snow?'70,96,150':'30,40,18';for(const q of trees.concat(out)){const sx=.5,sz=-.38,k=q.h*.32;for(let i=0;i<9;i++){const a=i*2.4,r=Math.sqrt(i/9)*k;blob(q.x+sx*q.h*.6+Math.cos(a)*r,q.z+sz*q.h*.6+Math.sin(a)*r,k*rr(.4,.75),snow?.13:.2,sc);}blob(q.x,q.z,q.r*3+.5,.4,sc);}
   for(const o of obs){g.save();g.filter='blur(5px)';g.fillStyle=`rgba(${sc},${snow?.42:.62})`;g.beginPath();const P=o.poly||null;if(P){const k=1.06;for(let i=0;i<4;i++)g.lineTo(px(o.x+(P[i*2]-o.x)*k+.16),px(o.z+(P[i*2+1]-o.z)*k-.14));}else g.arc(px(o.x+.12),px(o.z-.1),(o.r+.25)*u,0,7);g.fill();g.restore();}
   const e=g.createRadialGradient(S/2,S/2,S*.4,S/2,S/2,S*.5);e.addColorStop(0,'rgba(255,255,255,0)');e.addColorStop(1,'rgba(255,255,255,1)');g.fillStyle=e;g.fillRect(0,0,S,S);});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(D,D),new THREE.MeshBasicMaterial({map:t,blending:THREE.MultiplyBlending,transparent:true,depthWrite:false,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.rotation.x=-Math.PI/2;m.position.y=.006;m.renderOrder=-5;if(snow){shade=t;m.material.dispose();}else grp.add(m);}
 const fr=T[snow?'fars':'far'];
 for(const [r,h,sdv,c] of photo?[[70,17.5,3,snow?0xdfe4f6:0xe6ecda],[95,25.5,9,snow?0xc6cde8:0xc4d0bd]]:fr?[[72,18.4,3,snow?0xe4eaf6:0xffffff],[97,24,9,snow?0xcdd6ec:0xe8f0e6]]:[[74,17,3,snow?0xc9d5ea:0xffffff],[98,25,8,snow?0xb9c8e2:0xdfe8dc]]){let t;if(fr){t=fr.clone();t.needsUpdate=true;t.repeat.set(photo?6:r>80?6:4,1);t.offset.x=r>80?.31:0;}else{t=farTex(snow,sdv);t.repeat.set(3,1);}const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,48,1,true),new THREE.MeshBasicMaterial({map:t,color:c,alphaTest:fr?.45:.4,side:THREE.BackSide}));m.position.y=h/2-(photo?h*.085:.6);m.rotation.y=sdv;grp.add(m);}
 /* grass and ferns: thicker outside the ropes and round the cover, thin where people run */
 if(!snow){const q=new THREE.BufferGeometry();{const P=[],U=[],N=[],I=[];for(let k=0;k<2;k++){const a=k*1.571+.3,c=Math.cos(a)*.5,s2=Math.sin(a)*.5,b=k*4;P.push(-c,0,-s2,c,0,s2,c,1,s2,-c,1,-s2);U.push(0,0,1,0,1,1,0,1);N.push(0,1,0,0,1,0,0,1,0,0,1,0);I.push(b,b+1,b+2,b,b+2,b+3);}q.setAttribute('position',new THREE.Float32BufferAttribute(P,3));q.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));q.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));q.setIndex(I);}
  for(const fern of [false,true]){const n=(Q.grass?(fern?900:7000):(fern?420:3000)),im=new THREE.InstancedMesh(q,new THREE.MeshLambertMaterial({map:T[fern?'fern':'grass']||(T[fern?'fern':'grass']=tuftTex(fern)),alphaTest:.42,side:THREE.DoubleSide}),n),c=new THREE.Color();im.material.onBeforeCompile=z=>{z.fragmentShader=z.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0'));};
   for(let i=0;i<n;i++){let x,z;for(let t=0;t<30;t++){if(rnd()<(fern?.45:.2)){const b=obs[Math.floor(rnd()*obs.length)],a=rnd()*6.283,r=Math.max(b.w,b.d)*.5+rnd()*.8;x=b.x+Math.cos(a)*r;z=b.z+Math.sin(a)*r;}else{x=(rnd()*2-1)*(HX+18);z=(rnd()*2-1)*(HZ+18);if(fern&&Math.abs(x)<HX&&Math.abs(z)<HZ)continue;}if(!obs.some(q=>Math.abs(x-q.x)<q.w*.42&&Math.abs(z-q.z)<q.d*.42))break;}
    const inF=Math.abs(x)<HX+.3&&Math.abs(z)<HZ+.3,h=fern?(inF?.42:.7)+rnd()*.35:(inF?.16:.34)+rnd()*(inF?.24:.5),w=fern?h*1.5:h*rr(1.5,2.6);o.position.set(x,-.02,z);o.rotation.set(0,rnd()*6,0);o.scale.set(w,h,w);o.updateMatrix();im.setMatrixAt(i,o.matrix);const v=.75+rnd()*.5;im.setColorAt(i,c.setRGB(v*(.95+rnd()*.2),v,v*.8));}
   im.receiveShadow=true;im.frustumCulled=false;grp.add(im);}}
 /* the edge of the field: posts with two ropes */
 {const P=[],R=[];const run=(x0,z0,x1,z1)=>{const n=Math.round(Math.hypot(x1-x0,z1-z0)/3.6);for(let i=0;i<=n;i++){const u=i/n;P.push([x0+(x1-x0)*u,z0+(z1-z0)*u]);if(i<n)for(const y of [.5,.98])for(let j=0;j<6;j++)for(const q of [j,j+1]){const v=(i+q/6)/n;R.push(x0+(x1-x0)*v,y-Math.sin(q/6*Math.PI)*.07,z0+(z1-z0)*v);}}};
  const X=HX+.35,Z=HZ+.35;run(-X,-Z,X,-Z);run(-X,Z,X,Z);run(-X,-Z,-X,Z);run(X,-Z,X,Z);
  const im=new THREE.InstancedMesh(C(.055,.07,1.2,8),M.bark,P.length);P.forEach(([x,z],i)=>{o.position.set(x,.58,z);o.rotation.set((rnd()-.5)*.08,0,(rnd()-.5)*.08);o.scale.set(1,1,1);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.castShadow=true;grp.add(im);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(R,3));grp.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:snow?0xdfe8f2:0xcdb98a})));}
 /* Christmas in the wood: lights slung over the field on poles, decorated trees and presents outside the ropes, falling snow */
 if(snow){const sp=[];for(let z=-HZ+3;z<=HZ-2;z+=6.1)for(const s of [-1,1])sp.push([s*(HX+2.3+rnd()),z+rnd()*2-1,3+rnd()*2.4]);for(const s of [-1,1])for(const x of [-15,-7.5,7.5,15])sp.push([x+rnd()*2-1,s*(HZ+3.6+rnd()),3.4+rnd()*2]);for(const s of [-1,1])sp.push([0,s*(HZ+5.5),9]);decorate(grp,sp,6.6);addFlakes(grp);
  const zz=[];for(let z=-HZ+4;z<HZ;z+=8.2)for(const s of [-1,1])zz.push([s*(HX+.05),z]);const pl=new THREE.InstancedMesh(C(.05,.075,6.7,8),M.bark,zz.length);zz.forEach(([x,z],i)=>{o.position.set(x,3.35,z);o.rotation.set(0,i,0);o.scale.set(1,1,1);o.updateMatrix();pl.setMatrixAt(i,o.matrix);});pl.castShadow=true;pl.frustumCulled=false;grp.add(pl);}
 /* a watchtower behind each side's start: you always know which way is home */
 if(A.fo_tower){const b=modelBounds('fo_tower'),k=6.4/b.size.y;for(const s of [1,-1]){const l=lodObject('fo_tower',[0,18,40]);l.scale.setScalar(k);l.position.set(s*(HX-5)-(b.min.x+b.max.x)/2*k,-b.min.y*k,s*(HZ+3.4));l.rotation.y=s>0?Math.PI:0;whiten(l,'fo_tower',snow);grp.add(l);}}
 for(const s of [1,-1]){const f=new THREE.Mesh(new THREE.PlaneGeometry(2.6,1.1),new THREE.MeshStandardMaterial({color:s>0?0xff2f7f:0x22b8ff,emissive:s>0?0xff2f7f:0x22b8ff,emissiveIntensity:.22,side:THREE.DoubleSide,roughness:.8}));f.position.set(s*(HX-9),3.1,s*(HZ+1.6));grp.add(f);const p=new THREE.Mesh(C(.05,.06,3.8,8),M.bark);p.position.set(s*(HX-9)-1.3,1.9,s*(HZ+1.6));grp.add(p);}
 const day={sky:0xcfe3f5,gnd:0x4a4a2a,amb:.95,sun:0xffe9c4,sunI:3,sunP:[-22,34,16],fill:0xb9d2ea,fillI:.4,fillP:[16,16,-18],fog:[0xb9cbb8,26,120]},dusk={sky:0xb9c4ea,gnd:0x8f94b8,amb:1.25,sun:0xffc48c,sunI:2.5,sunP:[-26,22,18],fill:0x8fb0ff,fillI:.7,fillP:[16,16,-18],fog:[0xa9a9cf,20,105]};
 const S=snow?dusk:day;grp.add(snow?sky(0x3a4c8c,0xa79fd0,0xf6c3ae,0xffc890,S.sunP):sky(0x3f86cf,0x9cc7ea,0xe6eddc,0xfff0c8,S.sunP));
 let sg=null;if(snow)SNW=makeSnow(Q.renderer,Q,{obs,shade,sun:S.sunP}).then(g=>{sg=g;grp.add(g);if(grp.visible)useSnow(g);});
 addMap(snow?'snow':'forest',{group:grp,obs,bunkers,open:true,snow,show:snow?()=>useSnow(sg):null,light:{...S,bg:null,env:null}});
}

/* the pieces the other built map (shop.js) uses too */
export {G as boxG,C as cylG,cap as capG,uvs as scaleUV,at as mat4,merge as mergeAll,pair as drawPair,load as loadTex,board as drawBoard,hsl};
