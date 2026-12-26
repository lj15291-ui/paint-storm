/* attack effects of the whole-gun looks: soft little sprites (steam, sparks, snow crystals, a flash ring), all in one draw call that
   costs nothing while none are alive. Looks only: the balls fly and hit the same */
import * as THREE from 'three';
import {EAR,BFX} from './paint.js';
import {CHIMNEY} from './train.js';
const N=360,FP=new Float32Array(N*3),FV=new Float32Array(N*3),FA=new Float32Array(N*4),FC=new Float32Array(N*4),S={l:new Float32Array(N),m:new Float32Array(N),s0:new Float32Array(N),s1:new Float32Array(N),a:new Float32Array(N),g:new Float32Array(N),d:new Float32Array(N),w:new Float32Array(N)};
let mesh=null,at=0,alive=0;
/* four small drawings side by side: a puff, a four-pointed spark, a snow crystal, a ring */
function atlas(){const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d');
 const dot=(x,y,r,a)=>{const q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(255,255,255,${a})`);q.addColorStop(.45,`rgba(255,255,255,${a*.55})`);q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);};
 for(let i=0;i<11;i++){const a=i*2.4,r=i?17:0;dot(64+Math.cos(a)*r,64+Math.sin(a)*r,i?33:44,i?.34:.6);}
 g.save();g.translate(192,64);dot(0,0,30,.9);g.fillStyle='#fff';for(let k=0;k<2;k++){g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4+k*Math.PI/4,r=i%2?5:k?26:58;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.fill();}g.restore();
 g.save();g.translate(320,64);dot(0,0,24,.5);g.strokeStyle='#fff';g.lineCap='round';g.lineWidth=6;for(let i=0;i<6;i++){g.rotate(Math.PI/3);g.beginPath();g.moveTo(0,0);g.lineTo(0,50);for(const [y,l] of [[22,15],[36,11]])for(const s of [-1,1]){g.moveTo(0,y);g.lineTo(s*l,y+l*.8);}g.stroke();}g.restore();
 g.strokeStyle='rgba(255,255,255,.9)';g.lineWidth=7;g.beginPath();g.arc(448,64,50,0,7);g.stroke();g.strokeStyle='rgba(255,255,255,.3)';g.lineWidth=20;g.beginPath();g.arc(448,64,46,0,7);g.stroke();
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;t.anisotropy=4;return t;}
export function initFx(scene){
 const q=new THREE.PlaneGeometry(1,1),g=new THREE.InstancedBufferGeometry();g.index=q.index;g.setAttribute('position',q.attributes.position);
 for(const [k,a,n] of [['iP',FP,3],['iA',FA,4],['iC',FC,4]]){const b=new THREE.InstancedBufferAttribute(a,n);b.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,b);}
 /* iA: size, kind, turn, first-person depth; iC: colour, strength (premultiplied; sparks add light, steam covers) */
 const m=new THREE.ShaderMaterial({uniforms:{t:{value:atlas()}},transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
  vertexShader:`attribute vec3 iP;attribute vec4 iA,iC;varying vec4 vC;varying vec3 vU;void main(){vC=iC;vU=vec3((position.xy+.5+vec2(iA.y,0.))*vec2(.25,1.),iA.y);vec4 q=modelViewMatrix*vec4(iP,1.);float c=cos(iA.z),s=sin(iA.z);q.xy+=mat2(c,s,-s,c)*position.xy*iA.x;gl_Position=projectionMatrix*q;if(iA.w>.5)gl_Position.z=gl_Position.z*.02-.98*gl_Position.w;}`,
  fragmentShader:`uniform sampler2D t;varying vec4 vC;varying vec3 vU;void main(){float a=texture2D(t,vU.xy).a*vC.a;if(a<.004)discard;gl_FragColor=vec4(vC.rgb*a,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.a=vU.z<.5?a:a*.12;}`});
 mesh=new THREE.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=6;mesh.visible=false;mesh.name='gunfx';scene.add(mesh);
 BFX.step=trail;BFX.hit=land;BFX.frame=stepFx;BFX.clear=()=>{S.l.fill(0);for(let i=0;i<N;i++){FA[i*4]=0;FC[i*4+3]=0;}alive=0;mesh.visible=false;};return mesh;
}
/* kind: 0 puff 1 spark 2 crystal 3 ring; size from s0 to s1 (m) over its life; g: falls (m/s2), d: slows down */
function emit(kind,x,y,z,vx,vy,vz,life,s0,s1,al,c,g=0,d=2,vm=0){
 const i=at;at=(at+1)%N;if(S.l[i]<=0)alive++;FP[i*3]=x;FP[i*3+1]=y;FP[i*3+2]=z;FV[i*3]=vx;FV[i*3+1]=vy;FV[i*3+2]=vz;S.l[i]=S.m[i]=life;S.s0[i]=s0;S.s1[i]=s1;S.a[i]=al;S.g[i]=g;S.d[i]=d;S.w[i]=(Math.random()-.5)*(kind?9:2.4);
 FA[i*4]=s0;FA[i*4+1]=kind;FA[i*4+2]=kind===3?0:Math.random()*6.28;FA[i*4+3]=vm;FC[i*4]=c[0];FC[i*4+1]=c[1];FC[i*4+2]=c[2];FC[i*4+3]=al;}
function stepFx(dt){
 if(!mesh||!alive&&!mesh.visible)return;let n=0;
 for(let i=0;i<N;i++){if(S.l[i]<=0)continue;S.l[i]-=dt;if(S.l[i]<=0){alive--;FC[i*4+3]=0;FA[i*4]=0;continue;}n++;
  const u=1-S.l[i]/S.m[i],f=Math.max(0,1-S.d[i]*dt);FV[i*3]*=f;FV[i*3+1]=FV[i*3+1]*f-S.g[i]*dt;FV[i*3+2]*=f;FP[i*3]+=FV[i*3]*dt;FP[i*3+1]+=FV[i*3+1]*dt;FP[i*3+2]+=FV[i*3+2]*dt;
  FA[i*4]=S.s0[i]+(S.s1[i]-S.s0[i])*(1-(1-u)*(1-u));FA[i*4+2]+=S.w[i]*dt*(1-u*.6);FC[i*4+3]=S.a[i]*(u<.12?u/.12:1-Math.pow((u-.12)/.88,1.5));}
 mesh.visible=n>0;const g=mesh.geometry;g.attributes.iP.needsUpdate=g.attributes.iA.needsUpdate=g.attributes.iC.needsUpdate=true;
}
const R=()=>Math.random()-.5,COL=[[1,.78,.25],[1,1,1],[1,.16,.2],[.25,1,.45],[.45,.8,1]],STEAM=[.86,.9,.97],_a=new THREE.Vector3();
const TEA=[[.93,.82,.64],[.06,.035,.02],[.98,.95,.88],[.72,.38,.1],[.05,.03,.018]];/* milk tea, pearl, foam, caramel, pearl */
const ICE=[[1,1,1],[.72,.9,1],[.5,.78,1],[1,1,1],[1,.42,.5]];
/* one shot. fx 'train': steam out of the chimney, sparks and a crystal ring at the muzzle; 'snow': a puff of powder snow and crystals.
   gun: the marker as it stands in the world; fp: the one in your own hands (v: how you are moving) */
export function gunShot(fx,gun,mz,dir,fp,v){
 const e=fp?0:EAR.distanceTo(mz);if(e>28)return;const vx=v?v.x*.85:0,vz=v?v.z*.85:0,m=gun.children[0],w=fp?1:0;
 if(fx==='tea'){/* a gulp of milk tea out of the straw, with a pearl or two in it */for(let i=0;i<(e>9?1:3);i++){const k=.8+Math.random()*1.4;emit(0,mz.x+dir.x*.03,mz.y+dir.y*.03,mz.z+dir.z*.03,vx+dir.x*k+R()*.35,dir.y*k+R()*.3,vz+dir.z*k+R()*.35,.2+Math.random()*.18,.025,.09+Math.random()*.05,.6,TEA[i%2?2:0],1.4,2.2,w);}
  if(e<9)for(let i=0;i<4;i++){const k=1+Math.random()*2;emit(0,mz.x,mz.y,mz.z,vx+dir.x*k+R()*1.1,dir.y*k+R()*1.1+.35,vz+dir.z*k+R()*1.1,.34+Math.random()*.25,.022,.016,1,TEA[i%2?1:3],4.5,1,w);}return;}
 if(fx==='snow'){for(let i=0;i<(e>9?1:3);i++){const k=.7+Math.random()*1.3;emit(0,mz.x+dir.x*.03,mz.y+dir.y*.03,mz.z+dir.z*.03,vx+dir.x*k+R()*.35,dir.y*k+R()*.3,vz+dir.z*k+R()*.35,.26+Math.random()*.22,.03,.12+Math.random()*.06,.5,ICE[0],.6,2.4,w);}
  if(e<9)for(let i=0;i<5;i++){const k=.9+Math.random()*2;emit(2,mz.x,mz.y,mz.z,vx+dir.x*k+R()*1.2,dir.y*k+R()*1.2+.25,vz+dir.z*k+R()*1.2,.3+Math.random()*.3,.032,.014,1,ICE[i],1.4,1.8,w);}return;}
 _a.copy(CHIMNEY);m.localToWorld(_a);const far=e>9;
 for(let i=0;i<(far?1:3);i++)emit(0,_a.x+R()*.012,_a.y+i*.01,_a.z+R()*.012,vx+R()*.14,.34+Math.random()*.3,vz+R()*.14,.42+Math.random()*.4,.022,.10+Math.random()*.07,fp?.34:.5,STEAM,-.25,1.7,fp?1:0);
 if(far)return;
 emit(3,mz.x+dir.x*.02,mz.y+dir.y*.02,mz.z+dir.z*.02,vx,0,vz,.16,.02,fp?.15:.22,.75,COL[0],0,0,fp?1:0);
 emit(2,mz.x+dir.x*.03,mz.y+dir.y*.03,mz.z+dir.z*.03,vx+dir.x*.6,dir.y*.6,vz+dir.z*.6,.24,.03,.10,.9,COL[4],0,1,fp?1:0);
 for(let i=0;i<4;i++){const k=1.2+Math.random()*1.8;emit(1,mz.x,mz.y,mz.z,vx+dir.x*k+R()*1.3,dir.y*k+R()*1.3+.2,vz+dir.z*k+R()*1.3,.2+Math.random()*.2,.034,.008,1,COL[i%4],1.5,2,fp?1:0);}
}
/* a glitter trail behind the ball */
function trail(b,p0){const d=EAR.distanceTo(b.p);if(d>40)return;if(b.fx==='tea'){const k=1+Math.min(2,d/14);for(let i=0;i<(d<14?2:1);i++){const u=Math.random();b.gn=(b.gn|0)+1;emit(0,p0.x+(b.p.x-p0.x)*u+R()*.04,p0.y+(b.p.y-p0.y)*u+R()*.04,p0.z+(b.p.z-p0.z)*u+R()*.04,R()*.3,R()*.2,R()*.3,.3+Math.random()*.25,.034*k,.02*k,.95,TEA[b.gn%5],2.6,1);}return;}const C=b.fx==='snow'?ICE:COL,n=d<14?3:1,k=1+Math.min(2,d/14);for(let i=0;i<n;i++){const u=Math.random();b.gn=(b.gn|0)+1;emit(C===ICE||!(b.gn%3)?2:1,p0.x+(b.p.x-p0.x)*u+R()*.03,p0.y+(b.p.y-p0.y)*u+R()*.03,p0.z+(b.p.z-p0.z)*u+R()*.03,R()*.3,R()*.3,R()*.3,.28+Math.random()*.3,.045*k,.012*k,.9,C[b.gn%5],.5,1);}}
/* where it lands: a little shower of stars and snow crystals */
function land(b,P,dir){const d=EAR.distanceTo(P);if(d>36)return;if(b.fx==='tea'){const k=1+Math.min(1.6,d/16);for(let i=0;i<(d<16?3:1);i++)emit(0,P.x-dir.x*.07,P.y-dir.y*.07,P.z-dir.z*.07,-dir.x*.8+R()*1.4,-dir.y*.8+R()+.5,-dir.z*.8+R()*1.4,.35+Math.random()*.25,.06*k,.26*k,.5,TEA[0],1.6,2.4);
 for(let i=0;i<(d<16?10:4);i++)emit(0,P.x-dir.x*.06,P.y-dir.y*.06,P.z-dir.z*.06,-dir.x*1.3+R()*3.2,-dir.y*1.3+R()*2.6+1.5,-dir.z*1.3+R()*3.2,.5+Math.random()*.4,.05*k,.034*k,1,TEA[i%3?1:2],8,.8);return;}const sn=b.fx==='snow',C=sn?ICE:COL,n=d<16?9:4,k=1+Math.min(1.6,d/16);if(sn)for(let i=0;i<(d<16?4:2);i++)emit(0,P.x-dir.x*.07,P.y-dir.y*.07,P.z-dir.z*.07,-dir.x*.8+R()*1.6,-dir.y*.8+R()+.5,-dir.z*.8+R()*1.6,.4+Math.random()*.3,.08*k,.34*k,.5,ICE[0],1.2,2.4);
 emit(3,P.x-dir.x*.05,P.y-dir.y*.05,P.z-dir.z*.05,0,0,0,.2,.05*k,.42*k,.6,C[0]);
 for(let i=0;i<n;i++)emit(sn?2:i%2+1,P.x-dir.x*.06,P.y-dir.y*.06,P.z-dir.z*.06,-dir.x*1.3+R()*3.2,-dir.y*1.3+R()*3+1.1,-dir.z*1.3+R()*3.2,.35+Math.random()*.4,.07*k,.02*k,1,C[i%5],5,1.6);}
