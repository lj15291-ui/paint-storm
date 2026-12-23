/* the arena in its Christmas dress for 雪人大作戰: snow over the turf, falling flakes, strings of lights, decorated trees and
   presents round the field. Built the first time it is wanted; taking it down only hides it again. */
import * as THREE from 'three';
import {W,HX,HZ} from './world.js';
import {OBS} from './layout.js';
import {makeSnow,useSnow} from './snowground.js';
import {SN} from './snowfeet.js';
import {A,loadModel,modelBounds} from './assets.js';

/* the season's models: tree, present, snowman (what is missing is made in code) */
let LX=null;export const XM={ready:false},loadXmas=()=>LX=LX||Promise.all(['xm_tree','xm_tree2','xm_gift2','xm_snowman','xm_chest'].map(n=>loadModel(n).catch(()=>{}))).then(()=>{XM.ready=true;});
/* the normals of the models are baked in object space, so for instanced copies they are turned along with each copy */
const TM=new Map();function turned(m){if(TM.has(m))return TM.get(m);const q=m.clone(),pr=m.onBeforeCompile,k=m.customProgramCacheKey();q.onBeforeCompile=(s,r)=>{pr&&pr.call(m,s,r);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying mat3 vTurn;').replace('#include <begin_vertex>','#include <begin_vertex>\n {mat3 im=mat3(instanceMatrix);vTurn=mat3(normalize(im[0]),normalize(im[1]),normalize(im[2]));}');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying mat3 vTurn;').replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace('normal = normalize( normalMatrix * normal );','normal = normalize( normalMatrix * ( vTurn * normal ) );'));};q.customProgramCacheKey=()=>'turned'+k;TM.set(m,q);return q;}
/* many copies of one level of a model, each standing on the ground: list of [x, z, height, turn] */
function standing(name,lv,list,mat){const ch=A[name].scene.children,m=ch[Math.min(lv,ch.length-1)],mt=turned(mat||m.material),b=modelBounds(name),o=new THREE.Object3D(),q=new THREE.Matrix4(),im=new THREE.InstancedMesh(m.geometry,mt,list.length);m.updateMatrix();q.makeTranslation(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2).multiply(m.matrix);
 list.forEach(([x,z,h,a],i)=>{o.position.set(x,0,z);o.rotation.set(0,a,0);o.scale.setScalar(h/b.size.y);o.updateMatrix();im.setMatrixAt(i,o.matrix.multiply(q));});im.frustumCulled=false;im.receiveShadow=true;im.castShadow=false;return im;}

/* the few trees close to you are drawn from the fine model, the rest from the light one */
function nearFar(name,fine,list,R,far,near){const im=[standing(name,0,list,far),standing(fine,0,list,near)],M=im.map(q=>q.instanceMatrix.array.slice()),is=list.map(()=>0);let key='',v=new THREE.Vector3();
 const put=()=>{const n=[0,0];list.forEach((_,i)=>{const k=is[i];im[k].instanceMatrix.array.set(M[k].subarray(i*16,i*16+16),16*n[k]++);});im.forEach((q,k)=>{q.count=n[k];q.instanceMatrix.needsUpdate=true;});};
 im[0].onBeforeRender=(r,s,cam)=>{v.setFromMatrixPosition(cam.matrixWorld);let k2='';list.forEach(([x,z,h],i)=>{const d=Math.hypot(x-v.x,z-v.z)*Math.min(1,5/h);is[i]=d<(is[i]?R+1:R)?1:0;if(is[i])k2+=i+',';});if(k2!==key){key=k2;put();}};put();return im;}

let grp=null,sg=null,on=false;const QX={};export const xmasFor=q=>Object.assign(QX,q);
const BULB=[0xff3344,0xffc21a,0x2fd46a,0x33a8ff];
/* a wrapped layer of one tree: a cone with a scalloped, snow-tipped edge */
function treeGeo(){
 const pos=[],col=[],nor=[],L=8,n=34,rn=i=>{const s=Math.sin(i*127.1)*43758.5;return s-Math.floor(s);},c=new THREE.Color();
 const put=(p,am,s,d)=>{pos.push(...p);nor.push(Math.cos(am)*.82,.57,Math.sin(am)*.82);c.setRGB((.05+.03*d)*(1-s)+.93*s,(.2+.15*d)*(1-s)+.96*s,(.1+.06*d)*(1-s)+s,THREE.SRGBColorSpace);col.push(c.r,c.g,c.b);};
 for(let k=0;k<L;k++){const y0=.11+k*.108,h=.24-.013*k,r=.36*(1-k/(L+.9)),tw=k*.7;
  for(let i=0;i<n;i++){const f=j=>{const q=(j%n+n)%n,a=q/n*6.2832+tw,o=q%2?1:.84,v=rn(q+k*41);return {a,R:r*o*(.95+.1*v),y:y0+(q%2?-.03:.004)+(v-.5)*.014,s:.35+.65*rn(q*3+k*17)};};
   const A=f(i),B=f(i+1),am=(A.a+B.a)/2,P=(q,t)=>[Math.cos(q.a)*q.R*t,q.y+(1-t)*h,Math.sin(q.a)*q.R*t],T=[0,y0+h,0],d=rn(i+k*9);
   const A1=P(A,.68),B1=P(B,.68),A0=P(A,1),B0=P(B,1);
   put(A1,am,0,d);put(T,am,0,d*.4);put(B1,am,0,d);
   put(A0,am,A.s,1);put(A1,am,0,d);put(B1,am,0,d);put(A0,am,A.s,1);put(B1,am,0,d);put(B0,am,B.s,1);}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return g;
}
/* decorated trees at the given spots [x, z, height], lights slung over the field, presents under the trees */
export function decorate(grp,spots,H=5.95){const o=new THREE.Object3D(),c=new THREE.Color();
 {const B=[];
  if(A.xm_tree){/* their little lamps glow a bit in the dark */const lit=n=>{const m=A[n].scene.children[0].material.clone();m.emissive=new THREE.Color(0xffffff);m.emissiveMap=m.map;m.emissiveIntensity=.16;return m;},L=spots.map(([x,z,h])=>[x,z,h*1.12,Math.random()*6.28]);
   if(A.xm_tree2)grp.add(...nearFar('xm_tree','xm_tree2',L,QX.grass?13:8,lit('xm_tree'),lit('xm_tree2')));else grp.add(standing('xm_tree',0,L,lit('xm_tree')));}
  else{const T1=new THREE.InstancedMesh(treeGeo(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9,side:THREE.DoubleSide}),spots.length),K=new THREE.InstancedMesh(new THREE.CylinderGeometry(.05,.06,.16,8),new THREE.MeshStandardMaterial({color:0x5a3a22,roughness:.9}),spots.length),star=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.055),new THREE.MeshBasicMaterial({color:new THREE.Color(0xffd44a).multiplyScalar(1.8),toneMapped:false}),spots.length);
  spots.forEach(([x,z,h],i)=>{o.position.set(x,0,z);o.rotation.set(0,Math.random()*6,0);o.scale.setScalar(h);o.updateMatrix();T1.setMatrixAt(i,o.matrix);o.position.y=.08*h;o.updateMatrix();K.setMatrixAt(i,o.matrix);o.position.y=1.05*h;o.scale.set(h,h*1.3,h*.5);o.updateMatrix();star.setMatrixAt(i,o.matrix);
   const n=Math.round(14+h*4);for(let k=0;k<n;k++){const y=.14+.86*(k/n),r=.345*(1-y/1.05)+.012,a=k*2.4;B.push([x+Math.cos(a)*r*h,y*h,z+Math.sin(a)*r*h,.05+.008*h,k]);}});
   for(const m of [T1,K,star])m.frustumCulled=false;grp.add(T1,K,star);}
  /* the treasure chest of the season beside the two big trees */
  if(A.xm_chest){const L=spots.filter(([,,h])=>h>7).map(([x,z])=>[x+1.75,z-Math.sign(z)*1.9,.95,z>0?Math.PI-.3:-.3]);if(L.length)grp.add(standing('xm_chest',0,L));}
  /* strings of lights slung across the hall */
  for(let z=-HZ+4;z<HZ;z+=8.2){const n=44;for(let i=0;i<=n;i++){const u=i/n,x=(u*2-1)*HX,sag=((u*4)%1);B.push([x,H-.05-Math.sin(sag*Math.PI)*.62,z,.055,i]);}}
  const bulbs=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,5),new THREE.MeshBasicMaterial({toneMapped:false}),B.length);B.forEach(([x,y,z,r,k],i)=>{o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.setScalar(r);o.updateMatrix();bulbs.setMatrixAt(i,o.matrix);bulbs.setColorAt(i,c.set(BULB[k%4]).multiplyScalar(1.5));});
  const cord=[];for(let z=-HZ+4;z<HZ;z+=8.2)for(let i=0;i<60;i++)for(const q of [i,i+1]){const u=q/60;cord.push((u*2-1)*HX,H-Math.sin(((u*4)%1)*Math.PI)*.62,z);}
  const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(cord,3));
  bulbs.frustumCulled=false;grp.add(bulbs,new THREE.LineSegments(cg,new THREE.LineBasicMaterial({color:0x16301f})));
  /* presents under them */
  const P=[];for(const [x,z] of spots)for(let k=0;k<3;k++){const s=.3+Math.random()*.42;P.push([x+(Math.random()-.5)*2.6-Math.sign(x)*.3,z+(Math.random()-.5)*2.4,s,Math.random()*3]);}
  if(A.xm_gift2){/* every second one in red paper with a green ribbon */const m0=A.xm_gift2.scene.children[0].material,m=m0.clone(),pr=m0.onBeforeCompile;m.onBeforeCompile=(q,r)=>{pr&&pr.call(m,q,r);q.vertexShader=q.vertexShader.replace('#include <common>','#include <common>\nvarying float vSw;').replace('#include <begin_vertex>','#include <begin_vertex>\n vSw=mod(float(gl_InstanceID),2.);');q.fragmentShader=q.fragmentShader.replace('#include <common>','#include <common>\nvarying float vSw;').replace('#include <map_fragment>','#include <map_fragment>\n if(vSw>.5)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.grb*vec3(1.5,.75,.9),smoothstep(.02,.1,abs(diffuseColor.r-diffuseColor.g)));');};m.customProgramCacheKey=()=>'giftswap';
   grp.add(standing('xm_gift2',0,P.map(([x,z,s,a])=>[x,z,s*1.25,a]),m));return;}
  const box=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({roughness:.45}),P.length),r1=new THREE.InstancedMesh(new THREE.BoxGeometry(1.015,1.015,.2),new THREE.MeshStandardMaterial({roughness:.35}),P.length*2);
  P.forEach(([x,z,s,a],i)=>{o.position.set(x,s*.42,z);o.rotation.set(0,a,0);o.scale.set(s,s*.84,s);o.updateMatrix();box.setMatrixAt(i,o.matrix);box.setColorAt(i,c.set([0xc8202f,0x1f7a45,0xf2efe6,0x245fb8][i%4]));r1.setMatrixAt(i*2,o.matrix);r1.setColorAt(i*2,c.set([0xffd34a,0xf4f1e8,0xc8202f,0xe9eef6][i%4]));o.rotation.y=a+Math.PI/2;o.updateMatrix();r1.setMatrixAt(i*2+1,o.matrix);r1.setColorAt(i*2+1,c);});grp.add(box,r1);}
}
/* falling snow, worked out in the shader, in a box that follows you; it runs whenever it is on the screen */
export function addFlakes(grp){
 {const n=1500,p=new Float32Array(n*3),r=new Float32Array(n);for(let i=0;i<n;i++){p[i*3]=Math.random();p[i*3+1]=Math.random();p[i*3+2]=Math.random();r[i]=Math.random();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('r',new THREE.BufferAttribute(r,1));const u={t:{value:0},cp:{value:new THREE.Vector3()},uH:{value:800}};const V=new THREE.Vector2();
  const flakes=new THREE.Points(g,new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
   vertexShader:'attribute float r;uniform float t,uH;uniform vec3 cp;varying float a;void main(){vec3 B=vec3(26.,9.,26.);vec3 q=position*B;q.y-=t*(.7+r*.7);q.x+=sin(t*.7+r*40.)*.5;q.z+=cos(t*.6+r*70.)*.5;q=mod(q-cp,B)-B*.5+cp;a=smoothstep(13.,8.,length(q.xz-cp.xz));vec4 m=viewMatrix*vec4(q,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(14.,(.022+r*.03)*uH*.5*projectionMatrix[1][1]/max(.3,-m.z));}',
   fragmentShader:'varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,1.,1.,smoothstep(1.,.2,d)*.8*a);\n#include <colorspace_fragment>\n}'}));
  flakes.frustumCulled=false;flakes.renderOrder=4;flakes.onBeforeRender=(rr,sc,cam)=>{u.t.value=performance.now()/1000%3600;u.cp.value.setFromMatrixPosition(cam.matrixWorld);const t=rr.getRenderTarget();u.uH.value=t?t.height:rr.getDrawingBufferSize(V).y;};grp.add(flakes);}
}
function build(){
 grp=new THREE.Group();grp.name='xmas';
 /* deep snow over the turf, with prints */
 makeSnow(QX.renderer,QX,{obs:OBS.slice(),sun:[-24,28,12],clip:true}).then(g=>{sg=g;grp.add(g);if(on)useSnow(g);});
 const spots=[];for(let z=-HZ+2;z<=HZ-1;z+=4.6)for(const s of [-1,1])spots.push([s*(HX+2.4),z+(Math.random()-.5),3.4+Math.random()*1.7]);for(let x=-HX+5;x<=HX-4;x+=5.2)for(const s of [-1,1])if(Math.abs(x)>4)spots.push([x,s*(HZ+2.6),3.6+Math.random()*1.4]);for(const s of [-1,1])spots.push([0,s*(HZ+2.9),7.4]);
 decorate(grp,spots);addFlakes(grp);
 W.arena.add(grp);
}
export function dressXmas(yes){
 if(yes===on||(!yes&&!grp))return;if(yes&&!grp)build();on=yes;grp.visible=yes;
 W.turf.visible=!yes;if(W.blades)W.blades.visible=!yes;if(yes){if(sg)useSnow(sg);}else if(W.map==='arena')SN.off();
}
