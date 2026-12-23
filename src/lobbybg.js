/* the lobby's own little stage: the lobby soldier in front of a big picture of the team's room, instead of the empty end of
   the arena. Everything on it is on layer 2, and the lobby camera sees only that layer, so the arena is not drawn at all.
   The picture is lined up with the camera: its horizon sits on the camera's horizon, and a point on its far wall is pinned
   to a point 6 m behind the soldier, so it slides a little as the camera sways. */
import * as THREE from 'three';
import {S} from './settings.js';
import {season} from './season.js';
import {shadowTarget} from './gfx.js';

export const LAYER=2;
/* hx, hy: the spot in the picture (0-1 from the top left) pinned behind the soldier; hy is the picture's horizon.
   scr: a screen on the wall that glows and has a line sweeping over it [left, top, right, bottom] */
const SETS=[
 {img:'lob_room',hx:.605,hy:.511,scr:[.418,.3,.794,.585],
  sky:0xbfe3ea,gnd:0x1b2a30,amb:.55,key:0xf2f7ff,keyI:3.1,keyP:[1.7,4.2,-2.6],rim:0x4fe0ea,rimI:3.4,rimP:[-2.4,2.3,3],dust:0xbdf6ff},
 {img:'lob_gate',hx:.5,hy:.493,scr:null,
  sky:0xe8ecf0,gnd:0x2a2620,amb:.55,key:0xffe2b8,keyI:2.7,keyP:[2.4,3.8,-2.2],rim:0xf4f8ff,rimI:4.2,rimP:[-1.2,3,3.4],dust:0xffffff},
 /* the same room at Christmas */
 {img:'lob_xmas',hx:.5,hy:.507,scr:[.37,.34,.63,.535],
  sky:0xd9ecee,gnd:0x3a2c1c,amb:.6,key:0xffe6c4,keyI:3.1,keyP:[-1.9,4,-2.6],rim:0x5fe6ee,rimI:3,rimP:[2.2,2.4,3],dust:0xffe9bd}];
let grp=null,quad=null,U=null,hemi,key,rim,dust,dv,on=-1,at={x:0,z:0};
const tex=[];
/* the picture is shown as it is: the game's film-like tone curve is undone first, because it is put on at the very end */
const VS='varying vec2 vS;void main(){vS=position.xy*.5+.5;gl_Position=vec4(position.xy,.999,1.);}';
const FS=`uniform sampler2D map;uniform vec4 R;uniform vec4 scr;uniform float t,ok;varying vec2 vS;
vec3 unACES(vec3 c){
 const mat3 Oi=mat3(.64303825,.05926869,.00596194,.31118675,.93143649,.06392902,.04577546,.00929493,.93011838);
 const mat3 Ii=mat3(1.76474097,-.14702785,-.03633683,-.67577768,1.16025151,-.16243644,-.08896329,-.01322366,1.19877327);
 vec3 y=clamp(Oi*c,0.,.985);vec3 a=.983729*y-1.,b=.432951*y-.0245786,d=.238081*y+.000090537;
 vec3 v=(-b-sqrt(max(b*b-4.*a*d,0.)))/(2.*a);return max(Ii*v,0.)*.6;}
void main(){vec2 u=R.xy+vec2(vS.x,1.-vS.y)*R.zw;vec3 c=texture2D(map,vec2(u.x,1.-u.y)).rgb;
 if(scr.z>scr.x){vec2 q=(u-scr.xy)/(scr.zw-scr.xy);if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){
  float line=smoothstep(.05,0.,abs(q.x-fract(t*.09)*1.3+.15));c*=1.+.05*sin(t*1.7)+.4*line;}}
 c=min(c,vec3(.95))*ok;gl_FragColor=vec4(unACES(c),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const only=o=>{o.traverse(x=>x.layers.set(LAYER));return o;};
export function initStage(scene,x,z,shadows){
 at={x,z};grp=new THREE.Group();grp.position.set(x,0,z);
 U={map:{value:null},R:{value:new THREE.Vector4(0,0,1,1)},scr:{value:new THREE.Vector4()},t:{value:0},ok:{value:0}};
 quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:U,vertexShader:VS,fragmentShader:FS,depthTest:false,depthWrite:false}));
 quad.frustumCulled=false;quad.renderOrder=-1000;
 /* the same kinds and number of lights as the arena, so nothing has to be compiled again when a match starts */
 hemi=new THREE.HemisphereLight(0xffffff,0x222222,.6);
 key=new THREE.DirectionalLight(0xffffff,3);rim=new THREE.DirectionalLight(0xffffff,3);
 for(const l of [key,rim]){l.target.position.set(0,1,0);grp.add(l,l.target);}
 if(shadows){key.castShadow=true;const s=key.shadow;s.mapSize.set(2048,2048);Object.assign(s.camera,{left:-1.6,right:1.6,top:1.7,bottom:-1.7,near:.5,far:9});s.bias=-.0004;s.normalBias=.012;shadowTarget(shadows,key);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(8,8),new THREE.ShadowMaterial({opacity:.5}));f.rotation.x=-Math.PI/2;f.position.y=.004;f.receiveShadow=true;grp.add(f);}
 /* a soft dark patch under the boots */
 {const cv=document.createElement('canvas');cv.width=cv.height=128;const c=cv.getContext('2d'),g=c.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'rgba(0,0,0,.8)');g.addColorStop(.45,'rgba(0,0,0,.42)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,128,128);
  const b=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.85),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(cv),transparent:true,depthWrite:false}));b.rotation.x=-Math.PI/2;b.position.y=.003;grp.add(b);}
 /* dust drifting in the light */
 {const n=70,p=new Float32Array(n*3);dv=[];for(let i=0;i<n;i++){p[i*3]=(Math.random()-.5)*5;p[i*3+1]=Math.random()*2.6;p[i*3+2]=-1.6+Math.random()*4;dv.push([(Math.random()-.5)*.05,.012+Math.random()*.03,(Math.random()-.5)*.04]);}
  const cv=document.createElement('canvas');cv.width=cv.height=32;const c=cv.getContext('2d'),g=c.createRadialGradient(16,16,0,16,16,16);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(0,0,32,32);
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.BufferAttribute(p,3));dust=new THREE.Points(bg,new THREE.PointsMaterial({map:new THREE.CanvasTexture(cv),size:.02,transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending}));dust.frustumCulled=false;grp.add(dust);}
 grp.add(quad,hemi);only(grp);scene.add(grp);use();
}
/* the picture chosen in the settings (fetched the first time it is needed) */
function use(){
 const i=S.lobg===1?1:season()?2:0;if(on===i)return;on=i;const s=SETS[i];
 hemi.color.set(s.sky);hemi.groundColor.set(s.gnd);hemi.intensity=s.amb;
 key.color.set(s.key);key.intensity=s.keyI;key.position.set(...s.keyP);rim.color.set(s.rim);rim.intensity=s.rimI;rim.position.set(...s.rimP);
 dust.material.color.set(s.dust);U.scr.value.set(...(s.scr||[0,0,0,0]));document.body.classList.toggle('lamps',i===2);
 const put=t=>{if(on!==i)return;U.map.value=t;U.ok.value=1;};
 if(tex[i])put(tex[i]);else{if(!U.map.value)U.ok.value=0;new THREE.TextureLoader().load('assets/ui/'+s.img+'.webp',t=>{t.colorSpace=THREE.SRGBColorSpace;t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;tex[i]=t;put(t);},undefined,()=>{});}
}
const _p=new THREE.Vector3();
/* every lobby frame, after the camera is placed: actors = the soldier and the shop's stand, which join the layer */
export function stageStep(dt,cam,actors){
 if(!grp)return;use();cam.layers.set(LAYER);
 for(const a of actors)if(a)a.traverse(o=>o.layers.enable(LAYER));
 U.t.value+=dt;
 const P=dust.geometry.attributes.position;for(let i=0;i<dv.length;i++){let y=P.getY(i)+dv[i][1]*dt;if(y>2.6)y=0;P.setXYZ(i,P.getX(i)+Math.sin(U.t.value*.3+i)*dv[i][0]*dt,y,P.getZ(i)+dv[i][2]*Math.cos(U.t.value*.2+i)*dt);}P.needsUpdate=true;
 /* line the picture up: the pinned point lands where the camera sees (soldier.x, eye height, 6 m behind him) */
 const s=SETS[on],AR=16/9,A=cam.aspect;cam.updateMatrixWorld(true);
 _p.set(at.x,cam.position.y,at.z+6).project(cam);
 const sx=_p.x*.5+.5,sy=.5-_p.y*.5;
 /* h = the part of the picture's height that fills the screen: as much as fits with the horizon in place */
 let h=Math.min(1,s.hy/Math.max(.05,sy),(1-s.hy)/Math.max(.05,1-sy)),w=h*A/AR;if(w>1){h/=w;w=1;}
 const cl=(v,m)=>Math.max(0,Math.min(1-m,v));
 U.R.value.set(cl(s.hx-sx*w,w),cl(s.hy-sy*h,h),w,h);
}
export function stageOff(cam){if(cam)cam.layers.set(0);}
