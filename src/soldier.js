/* The rigged soldier from the character test world (Mixamo rig, walk / run clips, hands on the marker with curled fingers,
   crouch, slide, fall), used unchanged, plus:
   - Body: a computer player's body (updates less often when far away or behind the camera)
   - FPArms: the player's own forearms and hands holding the marker in first person */
import {wear,outfitOf,hatOnly,coolOf,HUE} from './outfit.js';
import {SN} from './snowfeet.js';
import * as THREE from 'three';
import {ray,cut,posed,HIT} from './rays.js';
import {A,onHD,loadModel,lightOf,inHands} from './assets.js';
import {dressMesh,skinOf,makeCharm,swingCharm,skinAvg} from './cosmetics.js';
import {turn as turnTrain,REST} from './train.js';
import {RL,launchT,ballsOut,lidAt,rlSmooth,podCount,fillAt} from './reload.js';
import {shadowOnly,ball,dropCaster,single,calm} from './gfx.js';
/* the two sides' colours on the field: vests, and a rim of light round everyone */
const TEAM_LIN=[new THREE.Color(0xff1f6e),new THREE.Color(0x159cff)];
const rimGLSL='totalEmissiveRadiance+=uTeam*pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),2.6)*uRim;';

let LIB=null;
export function soldierLib(){if(!LIB)LIB=makeLib(A.soldierData);return LIB;}

function makeLib(D){
const SOLD=D.SOLD,SOLD_BIN=D.SOLD_BIN,SOLD_ANIM=D.SOLD_ANIM,MKG=D.MKG;
/* ===== soldier test world: core (data decode, rig, animation, IK). Needs global THREE, SOLD, SOLD_BIN, SOLD_ANIM ===== */
function b64buf(s){const bin=atob(s),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u.buffer;}

const JN=SOLD.joints,NODES=SOLD.nodes,NJ=JN.length;
const jointOfNode={};JN.forEach((n,k)=>{jointOfNode[n]=k;});
const NAME2K={};JN.forEach((n,k)=>{NAME2K[NODES[n].n.replace('mixamorig:','')]=k;});
const REST=JN.map(n=>NODES[n].r);
const HK=NAME2K.Hips,REST_HIPS=NODES[JN[HK]].t;

/* ---------- geometry (shared by every soldier) ---------- */
let _sg=null;
function soldGeo(){
 if(_sg)return _sg;
 const nv=SOLD.nv,nt=SOLD.nt,B=b64buf(SOLD_BIN);let o=0;
 const ps=new Int16Array(B,o,nv*3);o+=nv*6;
 const us=new Uint16Array(B,o,nv*2);o+=nv*4;
 const ix=new Uint16Array(B,o,nt*3);o+=nt*6;
 const ns=new Int8Array(B,o,nv*3);o+=nv*3;
 const js=new Uint8Array(B,o,nv*4);o+=nv*4;
 const ws=new Uint8Array(B,o,nv*4);
 const p=new Float32Array(nv*3),n=new Float32Array(nv*3),u=new Float32Array(nv*2),w=new Float32Array(nv*4),j=new Uint16Array(nv*4);
 for(let i=0;i<nv*3;i++){p[i]=ps[i]*SOLD.rng/32767;n[i]=ns[i]/127;}
 for(let i=0;i<nv*2;i++)u[i]=us[i]/65535;
 for(let i=0;i<nv*4;i++){j[i]=js[i];w[i]=ws[i]/255;}
 const g=new THREE.BufferGeometry();
 g.setAttribute('position',new THREE.BufferAttribute(p,3));
 g.setAttribute('normal',new THREE.BufferAttribute(n,3));
 g.setAttribute('uv',new THREE.BufferAttribute(u,2));
 g.setAttribute('skinIndex',new THREE.BufferAttribute(j,4));
 g.setAttribute('skinWeight',new THREE.BufferAttribute(w,4));
 g.setIndex(new THREE.BufferAttribute(new Uint16Array(ix),1));
 /* the same corners joined into fewer triangles: [whole, 6000, 3000, 1500 (its shadow only)] */
 g.userData.lod=[g];for(const b of SOLD.lod||[]){const q=new THREE.BufferGeometry();for(const k in g.attributes)q.setAttribute(k,g.attributes[k]);q.setIndex(new THREE.BufferAttribute(new Uint16Array(b64buf(b)),1));g.userData.lod.push(q);}
 _sg=g;return g;
}

/* ---------- animation clips ---------- */
const AN=new Float32Array(b64buf(SOLD_ANIM));
const CLIPS={};
/* a clip whose last key is not a copy of the first (the run) loops by blending the last key back into the first over one more frame,
   so the loop has no jump; its length grows by one frame (run: 1.25 s -> 1.29 s) */
const _qang=(o1,o2)=>2*Math.acos(Math.min(1,Math.abs(AN[o1]*AN[o2]+AN[o1+1]*AN[o2+1]+AN[o1+2]*AN[o2+2]+AN[o1+3]*AN[o2+3])));
for(const nm in SOLD.clips){
 const c=SOLD.clips[nm],nf=c.nf;let gap=0;
 for(const [k,off] of c.rot)if(off>=0)gap=Math.max(gap,_qang(off,off+(nf-1)*4));
 const wrap=gap>.035,ni=wrap?nf:nf-1;
 const cl={dur:c.dur*ni/(nf-1),nf,ni,wrap,rot:c.rot,hips:null,name:nm};
 const e=c.tr.find(t=>t[0]===HK);
 if(e&&e[1]>=0){
  const off=e[1],last=off+(nf-1)*3,sc=ni/(nf-1);
  const dx=(AN[last]-AN[off])*sc,dz=(AN[last+2]-AN[off+2])*sc;
  let mx=0,mz=0;
  for(let i=0;i<nf;i++){const f=i/ni;mx+=AN[off+i*3]-dx*f;mz+=AN[off+i*3+2]-dz*f;}
  cl.hips={off,dx,dz,mx:mx/nf,mz:mz/nf};
  cl.speed=Math.hypot(dx,dz)/cl.dur;/* model units per second */
 }else cl.speed=0;
 CLIPS[nm]=cl;
}
const _sa=new THREE.Quaternion(),_sb=new THREE.Quaternion();
function sampleClip(cl,t,qo,po){
 const u=(t%cl.dur)/cl.dur,f=u*cl.ni,i=Math.min(Math.floor(f),cl.nf-1),a=f-i;let i2=i+1;const wrapped=i2>=cl.nf;if(wrapped)i2=cl.wrap?0:cl.nf-1;
 for(let r=0;r<cl.rot.length;r++){
  const k=cl.rot[r][0],off=cl.rot[r][1],d=k*4;
  if(off<0){const o=-1-off;qo[d]=AN[o];qo[d+1]=AN[o+1];qo[d+2]=AN[o+2];qo[d+3]=AN[o+3];}
  else{
   const o1=off+i*4,o2=off+i2*4;
   _sa.set(AN[o1],AN[o1+1],AN[o1+2],AN[o1+3]);_sb.set(AN[o2],AN[o2+1],AN[o2+2],AN[o2+3]);
   _sa.slerp(_sb,a);qo[d]=_sa.x;qo[d+1]=_sa.y;qo[d+2]=_sa.z;qo[d+3]=_sa.w;
  }
 }
 const h=cl.hips;
 if(h){
  const o1=h.off+i*3,o2=h.off+i2*3,ex=wrapped&&cl.wrap?h.dx:0,ez=wrapped&&cl.wrap?h.dz:0;
  po[0]=AN[o1]+(AN[o2]+ex-AN[o1])*a-h.dx*u-h.mx+REST_HIPS[0];
  po[1]=AN[o1+1]+(AN[o2+1]-AN[o1+1])*a;
  po[2]=AN[o1+2]+(AN[o2+2]+ez-AN[o1+2])*a-h.dz*u-h.mz+REST_HIPS[2];
 }else{po[0]=REST_HIPS[0];po[1]=REST_HIPS[1];po[2]=REST_HIPS[2];}
}

/* ---------- bone helpers (world space, independent of each bone's local axes) ---------- */
const _qa=new THREE.Quaternion(),_qb=new THREE.Quaternion(),_qc=new THREE.Quaternion(),_qd=new THREE.Quaternion(),_qe=new THREE.Quaternion();
const _p1=new THREE.Vector3(),_p2=new THREE.Vector3(),_d1=new THREE.Vector3(),_d2=new THREE.Vector3(),_d3=new THREE.Vector3();
const _A=new THREE.Vector3(),_Bp=new THREE.Vector3(),_Cp=new THREE.Vector3(),_U=new THREE.Vector3(),_PP=new THREE.Vector3(),_E=new THREE.Vector3(),_Tc=new THREE.Vector3();
const VUP=new THREE.Vector3(0,1,0);
const _bm=new THREE.Matrix4();
function basisQuat(f,p,out){const cx=f.y*p.z-f.z*p.y,cy=f.z*p.x-f.x*p.z,cz=f.x*p.y-f.y*p.x,e=_bm.elements;
 e[0]=f.x;e[1]=f.y;e[2]=f.z;e[3]=0;e[4]=p.x;e[5]=p.y;e[6]=p.z;e[7]=0;e[8]=cx;e[9]=cy;e[10]=cz;e[11]=0;e[12]=0;e[13]=0;e[14]=0;e[15]=1;
 return out.setFromRotationMatrix(_bm);}
const _p3=new THREE.Vector3(),_im=new THREE.Matrix4();
function setWorldPos(b,p){b.parent.updateMatrixWorld(true);_im.copy(b.parent.matrixWorld).invert();const l=p.clone().applyMatrix4(_im);b.position.copy(l);b.updateMatrixWorld(true);}
function setWorldQuat(b,q){b.parent.getWorldQuaternion(_qc);_qc.invert();b.quaternion.copy(_qc).multiply(q);b.updateMatrixWorld(true);}
/* wrist limit: a real wrist bends ~55 deg and turns ~45 deg at most; past that the skin there pinches into a thin neck.
   Half of the turn goes to the forearm (a forearm really does the turning), what is still too much is cut back,
   and the bend is capped, so the hand tips toward the line of the forearm instead of folding over. */
const WR={sw:55,tw:40,fs:.55,fmax:70};
const _wq=new THREE.Quaternion(),_wt=new THREE.Quaternion(),_wa=new THREE.Vector3(),_wf=new THREE.Vector3(),_wr=new THREE.Quaternion();
function clampWrist(fore,hand,rest,dbg,w=1){
 const W=window.__wr||WR,D=Math.PI/180;if(w<=1e-4)return;
 _wf.copy(hand.position).normalize();/* the forearm's own axis, in its frame */
 const twistOf=q=>{_wr.copy(rest).invert().multiply(q);_wa.copy(_wf).applyQuaternion(_wq.copy(rest).invert());
  const d=_wr.x*_wa.x+_wr.y*_wa.y+_wr.z*_wa.z;let tw=2*Math.atan2(d,_wr.w);return Math.atan2(Math.sin(tw),Math.cos(tw));};
 let tw=twistOf(hand.quaternion);const tw0=tw;
 /* share of the turn the forearm takes (rolling about its own axis keeps the elbow and the wrist where they are) */
 const ft=Math.max(-W.fmax*D,Math.min(W.fmax*D,tw*W.fs))*w;
 if(Math.abs(ft)>1e-4){_wt.setFromAxisAngle(_wf,ft);fore.quaternion.multiply(_wt);hand.quaternion.premultiply(_wt.invert());fore.updateMatrixWorld(true);tw=twistOf(hand.quaternion);}
 /* delta from the straight wrist = swing * twist about the hand's axis */
 _wr.copy(rest).invert().multiply(hand.quaternion);
 const d=_wr.x*_wa.x+_wr.y*_wa.y+_wr.z*_wa.z;_wt.set(_wa.x*d,_wa.y*d,_wa.z*d,_wr.w);if(_wt.lengthSq()<1e-12)_wt.set(0,0,0,1);_wt.normalize();
 const sw=_wr.clone().multiply(_wq.copy(_wt).invert());if(sw.w<0){sw.x=-sw.x;sw.y=-sw.y;sw.z=-sw.z;sw.w=-sw.w;}
 let sa=2*Math.acos(Math.min(1,sw.w));const sa0=sa;
 let ta=2*Math.atan2(_wt.x*_wa.x+_wt.y*_wa.y+_wt.z*_wa.z,_wt.w);ta=Math.atan2(Math.sin(ta),Math.cos(ta));
 /* soft caps: full freedom well inside the limit, easing into it */
 const soft=(x,m)=>{const ax=Math.abs(x),k=m*.7;return ax<=k?x:Math.sign(x)*(k+(m-k)*(1-Math.exp(-(ax-k)/(m-k))));};
 const sa1=sa+(soft(sa,W.sw*D)-sa)*w,ta1=ta+(soft(ta,W.tw*D)-ta)*w;
 if(sa1<sa-1e-5||Math.abs(ta1-ta)>1e-5){
  if(sa>1e-5)sw.slerp(_wq.set(0,0,0,1),1-sa1/sa);
  _wt.setFromAxisAngle(_wa,ta1);
  hand.quaternion.copy(rest).multiply(sw).multiply(_wt);hand.updateMatrixWorld(true);}
 if(dbg)dbg.push([tw0/D,ft/D,sa0/D,sa1/D,ta/D,ta1/D]);
}
function aimBone(b,c,T){
 b.getWorldPosition(_p1);c.getWorldPosition(_p2);
 _d1.subVectors(_p2,_p1).normalize();_d2.subVectors(T,_p1).normalize();
 _qd.setFromUnitVectors(_d1,_d2);
 b.getWorldQuaternion(_qb);_qb.premultiply(_qd);
 setWorldQuat(b,_qb);
}
/* two-bone IK: a (upper) b (mid) c (end) reach T, the mid joint bends toward pole */
function ik2(a,b,c,T,pole){
 a.getWorldPosition(_A);b.getWorldPosition(_Bp);c.getWorldPosition(_Cp);
 const L1=_A.distanceTo(_Bp),L2=_Bp.distanceTo(_Cp);
 _U.subVectors(T,_A);let d=_U.length();_U.divideScalar(d||1);
 d=Math.min(Math.max(d,Math.abs(L1-L2)+1e-3),L1+L2-1e-3);
 const ca=(L1*L1+d*d-L2*L2)/(2*L1*d),sa=Math.sqrt(Math.max(0,1-ca*ca));
 _PP.copy(pole).addScaledVector(_U,-pole.dot(_U));
 if(_PP.lengthSq()<1e-8)_PP.set(1,0,0).addScaledVector(_U,-_U.x);
 _PP.normalize();
 _E.copy(_A).addScaledVector(_U,L1*ca).addScaledVector(_PP,L1*sa);
 _Tc.copy(_A).addScaledVector(_U,d);
 aimBone(a,b,_E);aimBone(b,c,_Tc);
 return d;
}

/* arm IK that does not depend on the previous pose: each bone's own axis points at its target and its second axis
   (the way the elbow sticks out in the bind pose: backwards) is turned toward the pole. No shortest-arc turns, so no spinning. */
const _ab0=new THREE.Quaternion(),_ab1=new THREE.Quaternion(),_r1=new THREE.Vector3();
let _IKF=0;const _clQ=new THREE.Quaternion(),_clO=new THREE.Vector3(),_clX=new THREE.Vector3(),_clP=new THREE.Vector3();
function ik2Arm(AB,a,b,c,T,pole){
 /* shoulder blade: raising the arm also lifts the collarbone (as a real shoulder does), so the upper arm does not bend the shoulder mesh alone and tear it */
 {const S=a.parent;if(S&&S.isBone&&TUNE.clvK){if(AB.f!==_IKF){AB.f=_IKF;AB.cq=S.quaternion.clone();}else S.quaternion.copy(AB.cq);S.updateMatrixWorld(true);
   a.getWorldPosition(_A);_U.subVectors(T,_A).normalize();const el=Math.asin(Math.max(-1,Math.min(1,_U.y)))/D2R;
   const lift=Math.min(TUNE.clvMax,Math.max(0,(el-TUNE.clv0)*TUNE.clvK))*D2R;
   if(lift>1e-4){S.getWorldPosition(_clP);_clO.subVectors(_A,_clP);_clO.y=0;if(_clO.lengthSq()>1e-8){_clO.normalize();_clX.crossVectors(_clO,VUP).normalize();
     S.getWorldQuaternion(_clQ);_clQ.premultiply(new THREE.Quaternion().setFromAxisAngle(_clX,lift));setWorldQuat(S,_clQ);S.updateMatrixWorld(true);}}}}
 a.getWorldPosition(_A);b.getWorldPosition(_Bp);c.getWorldPosition(_Cp);
 const L1=_A.distanceTo(_Bp),L2=_Bp.distanceTo(_Cp);
 /* long markers: when the grip is beyond the arm's reach the shoulder comes forward (the collarbone swings toward the target), as a real one does */
 {const S=a.parent,need=_A.distanceTo(T)-(L1+L2)*.93;if(S&&S.isBone&&TUNE.protMax&&need>1e-3){S.getWorldPosition(_clP);_clO.subVectors(_A,_clP);const cl=_clO.length();
   if(cl>1e-4){_clX.subVectors(T,_clP).normalize();const ax=new THREE.Vector3().crossVectors(_clO,_clX);if(ax.lengthSq()>1e-10){ax.normalize();
     const ang=Math.min(TUNE.protMax*D2R,need/cl,_clO.angleTo(_clX));
     S.getWorldQuaternion(_clQ);_clQ.premultiply(new THREE.Quaternion().setFromAxisAngle(ax,ang));setWorldQuat(S,_clQ);S.updateMatrixWorld(true);
     a.getWorldPosition(_A);b.getWorldPosition(_Bp);c.getWorldPosition(_Cp);}}}}
 _U.subVectors(T,_A);let d=_U.length();_U.divideScalar(d||1);
 {const Lm=L1+L2,ds=Lm*.95;if(d>ds)d=ds+(Lm-ds)*(1-Math.exp(-(d-ds)/(Lm-ds)));}/* soft reach: the elbow straightens smoothly near full reach instead of snapping straight */
 d=Math.min(Math.max(d,Math.abs(L1-L2)+1e-3),L1+L2-1e-3);
 const ca=(L1*L1+d*d-L2*L2)/(2*L1*d),sa=Math.sqrt(Math.max(0,1-ca*ca));
 _PP.copy(pole).addScaledVector(_U,-pole.dot(_U));
 if(_PP.lengthSq()<1e-8)_PP.set(0,-1,0).addScaledVector(_U,_U.y);
 _PP.normalize();
 _E.copy(_A).addScaledVector(_U,L1*ca).addScaledVector(_PP,L1*sa);
 _Tc.copy(_A).addScaledVector(_U,d);
 const put=(bone,bind,from,to)=>{
  _d1.subVectors(to,from).normalize();
  _r1.copy(_PP).addScaledVector(_d1,-_PP.dot(_d1));if(_r1.lengthSq()<1e-8)_r1.copy(bind.r);_r1.normalize();
  basisQuat(bind.d,bind.r,_ab0);basisQuat(_d1,_r1,_ab1);_ab0.invert();_ab1.multiply(_ab0).multiply(bind.q);
  if(bone===a){/* upper arm: limit its roll (measured from the plain swing out of the bind pose); a big roll wrings the shoulder mesh like a towel */
   const qs=new THREE.Quaternion().setFromUnitVectors(bind.d,_d1).multiply(bind.q),rel=_ab1.clone().multiply(qs.clone().invert());
   let ang=2*Math.atan2(rel.x*_d1.x+rel.y*_d1.y+rel.z*_d1.z,rel.w);ang=Math.atan2(Math.sin(ang),Math.cos(ang));AB.twA=ang/D2R;
   const lim=TUNE.twMax*D2R;if(TUNE.twMax<180&&Math.abs(ang)>lim)_ab1.copy(new THREE.Quaternion().setFromAxisAngle(_d1,Math.sign(ang)*(lim+(Math.abs(ang)-lim)*TUNE.twSoft)).multiply(qs));}
  setWorldQuat(bone,_ab1);
 };
 put(a,AB.a,_A,_E);put(b,AB.b,_E,_Tc);
 return d;
}

/* ---------- one soldier ---------- */
const GRIP_R=[0,-.14,.082],GRIP_L=[0,-.12,-.14];/* left grip height is tuned below (TUNE.glY) *//* grip points on the marker, same as the game */
const TANK_END=[0,-.22,.48];/* back of the air tank: this end sits against the chest */
/* markers with a shoulder stock rest the stock's butt there instead (measured from the model: the very back, 1 cm in) */
const REAR_END={mk_boba:[0,-.06,.235],mk_tact:[0,-.16,.265],mk_train:[0,-.16,.265],mk_heavy:[0,-.22,.41],mk_snp:[0,-.245,.475],mk_shot:[0,-.155,.285]};/* tact / heavy: their foregrips are far forward, so the marker rides further back (stock deeper in the shoulder) for the left hand to reach them */
/* carried across the chest the left hand is near anyway: there the long ones ride further out, their tank clear of the ribs */
const CARRY_END={mk_tact:[0,-.16,.377],mk_train:[0,-.16,.377],mk_shot:[0,-.22,.44]};
const PAD_K=.6,_pa=new THREE.Vector3(),_pq=new THREE.Quaternion();window.__REAR=REAR_END;const rearEnd=g=>REAR_END[g.userData.model]||TANK_END;
const BN=['Hips','Spine','Spine1','Spine2','Neck','Head','LeftUpLeg','LeftLeg','LeftFoot','RightUpLeg','RightLeg','RightFoot','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand'];
const D2R=Math.PI/180;
/* gun carry per action: muzzle down, muzzle toward the left, gun pulled toward the chest (m) */
const CARRY={idle:{dn:25,inw:5,pull:0},walk:{dn:20,inw:5,pull:0},run:{dn:40,inw:20,pull:.05},crouch:{dn:10,inw:3,pull:0}};
/* hold tuning (found by the clearance tests: no body part within reach of the gun, palms on the grips) */
const SLKF=[[0.0,-19.8,-30,22.0,-70.4,-58.8,-11.7,-0.19,-0.951,0.243,-0.996,-0.088,0.0,-117.8,0,-20,-14,-28],[0.05,-19.9,-31,24.0,-62.0,-36.7,-48.1,-0.104,-0.965,0.243,-0.829,-0.56,0.0,-70.1,0,-20,-15,-30],[0.08,-21.2,-21,24.0,-55.0,-25.7,-31.5,0.392,-0.87,0.3,-0.568,-0.811,-0.1,-70.3,0,-18,-7,-27],[0.11,-19.3,-17,23.0,-48.0,-17.6,-30.0,0.764,-0.571,0.3,-0.339,-0.93,-0.1,-10.0,0,-15,-8,-20],[0.14,-15.9,-24,22.0,-42.0,-17.6,-31.0,0.892,-0.339,0.3,-0.103,-0.985,-0.1,-10.0,0,-12,1,-14],[0.17,-7.2,-22,21.0,-36.0,-4.0,-28.0,0.94,-0.161,0.3,0.103,-0.985,-0.1,-10.0,0,-8,5,-14],[0.2,13.1,-18,20.0,-31.0,-6.0,5.7,0.953,-0.049,0.3,0.306,-0.942,-0.1,-10.0,0,-4,15,-16],[0.23,22.0,-15,19.0,-27.0,-6.6,11.5,0.954,0.016,0.3,0.465,-0.874,-0.1,-10.0,0,0,23,3],[0.32,24.45,-12.0,32.45,-20.0,-6.85,14.25,0.946,0.121,0.3,0.662,-0.736,-0.1,-10.0,0,0.0,26.0,9.0],[0.41,26.9,-9,29.5,-13.0,-7.1,17.0,0.951,0.069,0.3,0.874,-0.465,-0.1,-10.0,-0.541,0,29,15],[0.47,29.0,-5,26.0,-5.0,-8.1,17.4,0.8,0.5,0.3,0.85,-0.5,-0.18,-5,-0.541,0,31,18],[0.5,30.6,-1,19.0,-5.0,-9.3,19.5,0.8,0.5,0.3,0.85,-0.5,-0.18,-5,-0.541,0,35,20],[0.53,30.4,3,18.2,-5.0,-8.6,19.9,0.8,0.5,0.3,0.85,-0.5,-0.18,-5,-0.541,0,31,20],[0.55,29.8,2,17.6,-5.0,-9.2,19.1,0.8,0.5,0.3,0.85,-0.5,-0.18,-5,-0.541,0,35,23],[0.57,29.4,0,17.2,-5.0,-9.4,19.2,0.8,0.5,0.3,0.85,-0.5,-0.18,-5,-0.541,0,36,22],[0.6,27.1,0,17.6,-5.0,-10.6,19.6,0.8,0.5,0.3,0.85,-0.5,-0.18,-5,-0.541,0,35,22],[0.63,25.5,0,19.1,-5.0,-9.9,18.4,0.8,0.5,0.3,0.85,-0.5,-0.18,-5,-0.541,0,36,22],[0.72,18.25,-4.5,30.5,-15.0,-4.95,13.65,0.901,0.24,0.361,0.644,-0.744,-0.178,-10.0,-0.942,0.0,30.0,16.0],[0.81,11.0,-9,41.9,-23.1,0.0,8.9,0.768,-0.512,0.384,0.2,-0.972,-0.12,-10.0,0,0,24,10],[0.9,-1.9,-22,71.1,-40.0,-9.0,-13.8,0.356,-0.896,0.265,-0.707,-0.707,-0.03,-10.0,0,-3,-5,-19],[0.97,-6.9,-27,58.5,-58.0,-32.7,-30.3,0.275,-0.93,0.243,-0.963,-0.268,0.0,-79.5,0,-5,-14,-28],[1.05,-17.7,-25,74.7,-63.0,-28.5,-30.6,0.091,-0.966,0.243,-0.964,-0.264,0.0,-82.7,0,-20,-20,-31]];/* slide breakdown, 20 frames: t, lean, head lean, front leg (bend, hip->ankle, thigh, toes), back thigh dir, back shin dir, back toes, back shin side, gun pitch */
const TUNE={"protMax":28,"AR":0.06,"AF":0.1,"AU":0.16,"blade":35,"glY":-0.15,"lfTilt":0.4,"lPole":2,"lDown":1,"runIn":-5,"runPull":0.05,"upRoll":10,"upOut":0.03,"overUp":0.34,"overFwd":0.05,"overPitch":15,"runDn":40,"lSide":1,"runOut":0,"runUp":0.08,"slHip":0.45,"slLean":38,"slUp":25,"slTuck":0.34,"slTF":0.24,"ftW":0.09,"ftB":0.06,"slTB":0.08,"slTY":0.13,"outUp":75,"outSide":0.04,"outHigh":0.08,"outFwd":0.25,"outTiltOut":0.15,"outPoleOut":0.15,"outPoleBack":1,"rPoleOut":1.6,"rPoleDown":1,"rfTilt":-0.2,"outDownY":0.05,"outDownF":0,"slRF":-0.05,"slRL":0.05,"grY":-0.18,"grZ":0.082,"slRY":0.09,"slTh":38,"slSh":68,"slRK":0.4,"slRX":0.06,"slLK":0.99,"slLY":0.12,"slGunDn":0.05,"slGunF":-0.03,"cwDn":15,"cwLeft":70,"cwRoll":5,"crDn":22,"crLeft":75,"crRoll":5,"cF":0.13,"cD":0.12,"cR":0.0,"carryTol":0,"bladeC":20,"runSq":0.7,"flTh":0.056,"flMax":0.12,"hRun":0.55,"hSlUp":-4,"hRate":10,"hLvl":0.85,"hRunPt":-13,"slUpP":1,"slDrag":0.1,"slTrT":0.5,"slKnT":0.45,"slFtD":0.3,"slGunT":0.4,"slKU":1,"slRK2":0.58,"slRX2":0.05,"slRY2":0.07,"slKO":1,"slKV":-0.7,"slKF":0,"slTD":0.15,"slKD":0.06,"slKW":0.14,"slLD":0.09,"slLW":0.16,"slUpD":0.1,"slTlD":0,"slTlW":0.3,"slFtR":0.3,"slBW":0.3,"slMin":0,"slRef":1,"slYaw":0,"slTw":1,"slCurve":1,"slHunch":22,"slShF":25,"slShD":0,"slFace":0,"slFaceOn":0,"slWin":0.05,"slWout":0.14,"slFyaw":30,"slHipF":0.6,"slSpd":0.65,"gunBack":0.6,"slFtDn":0.25,"slTuckFoot":0,"flUp":30,"flDn":9,"palmOpen":[0.35,0.45,0.3],"clvK":0.4,"clv0":-10,"clvMax":30,"twMax":85,"twSoft":0.15};
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x);};
const lerp=(a,b,t)=>a+(b-a)*t;
const _m4=new THREE.Matrix4(),_m5=new THREE.Matrix4(),_gi=new THREE.Matrix4();
/* the marker as filled slices: (z,y) 1 cm cell -> x range, for keeping the body out of the gun */
const GCELL=(()=>{if(typeof MKG==='undefined')return null;const buf=b64buf(MKG.d),b=new Int16Array(buf,0,MKG.n*3),seq=!!MKG.seq,ix=seq?null:new Uint16Array(buf,MKG.n*10,MKG.t*3),m=new Map(),cs=.01,R=MKG.r/32767;
 const put=(x,y,z)=>{const key=(Math.round(z/cs)+500)*1000+(Math.round(y/cs)+500);const c=m.get(key);if(c){if(x<c[0])c[0]=x;if(x>c[1])c[1]=x;}else m.set(key,[x,x]);};
 /* rasterise every triangle (not just its corners) so flat faces fill their cells */
 for(let t=0;t<MKG.t;t++){const a=(seq?t*3:ix[t*3])*3,bb=(seq?t*3+1:ix[t*3+1])*3,cc=(seq?t*3+2:ix[t*3+2])*3;
  const ax=b[a]*R,ay=b[a+1]*R,az=b[a+2]*R,bx=b[bb]*R,by=b[bb+1]*R,bz=b[bb+2]*R,cx=b[cc]*R,cy=b[cc+1]*R,cz=b[cc+2]*R;
  const L=Math.max(Math.hypot(by-ay,bz-az),Math.hypot(cy-ay,cz-az),Math.hypot(cy-by,cz-bz)),n=Math.max(1,Math.ceil(L/(cs*.5)));
  for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,w=1-u-v;put(ax*w+bx*u+cx*v,ay*w+by*u+cy*v,az*w+bz*u+cz*v);}}
 return {m,cs};})();
/* the same slices for the marker that is really held, so the fingers close round ITS grips (its lower half is enough; made once per model, when somebody first takes it) */
const CELLS=new Map();
function cellsOf(w){const model=(w.userData.inner&&w.userData.inner.userData.of)||w.userData.model;if(!GCELL||!model||model==='mk_std')return GCELL;let c=CELLS.get(model);if(c)return c;let me=null;w.userData.inner.traverse(o=>{if(!me&&o.isMesh&&!o.userData.far&&!o.userData.keep)me=o;});if(!me)return GCELL;
 const m=new Map(),cs=GCELL.cs,M=new THREE.Matrix4();
 for(let o=me;o&&o!==w;o=o.parent){o.updateMatrix();M.premultiply(o.matrix);}
 const P=me.geometry.attributes.position,I=me.geometry.index,n=I?I.count:P.count,v=[0,1,2].map(()=>new THREE.Vector3());
 for(let t=0;t<n;t+=3){for(let q=0;q<3;q++)v[q].fromBufferAttribute(P,I?I.getX(t+q):t+q).applyMatrix4(M);const [a,b,d]=v;if(Math.min(a.y,b.y,d.y)>-.01||Math.max(a.y,b.y,d.y)<-.34)continue;
  const k=Math.max(1,Math.ceil(Math.max(Math.hypot(b.y-a.y,b.z-a.z),Math.hypot(d.y-a.y,d.z-a.z),Math.hypot(d.y-b.y,d.z-b.z))/(cs*.5)));
  for(let i=0;i<=k;i++)for(let j=0;j<=k-i;j++){const e=i/k,f=j/k,g=1-e-f,x=a.x*g+b.x*e+d.x*f,key=(Math.round((a.z*g+b.z*e+d.z*f)/cs)+500)*1000+Math.round((a.y*g+b.y*e+d.y*f)/cs)+500,r=m.get(key);if(r){if(x<r[0])r[0]=x;if(x>r[1])r[1]=x;}else m.set(key,[x,x]);}}
 CELLS.set(model,c={m,cs});return c;}
window.__cellsOf=cellsOf;
/* the way a finger takes round the grip at height y: down its right side, across the front, back along the left side, one finger's
   thickness off the surface ([x,z] points in the marker's frame; made once per marker and height) */
function gripPath(C,y,z0,r,left){if(left){const k='L'+y+'|'+z0;C.gp=C.gp||{};return C.gp[k]||(C.gp[k]=[...gripPath(C,y,z0,r)].reverse());}const id=y+'|'+z0;C.gp=C.gp||{};if(C.gp[id])return C.gp[id];const cs=C.cs,yi=Math.round(y/cs)+500,at=z=>C.m.get((z+500)*1000+yi);
 let zi=Math.round(z0/cs);while(at(zi-1)&&at(zi-1)[1]-at(zi-1)[0]>.018)zi--;let R=0,L=0;for(let q=zi;q<zi+4;q++){const c=at(q);if(c){R=Math.max(R,c[1]);L=Math.min(L,c[0]);}}
 const zf=(zi-.3)*cs,f=at(zi)||[-.02,.02],P=[[R+r,zf+.06],[R+r,zf+.014]];/* right side, then round the rounded corner, across, round the left corner, back */
 for(const [k,e] of [[1,f[1]],[-1,f[0]]]){const X=k>0?R:L,cz=zf+.012,cx=k>0?Math.min(e,R-.004):Math.max(e,L+.004),rx=Math.abs(X-cx)+r,rz=.012+r;const pt=t=>[cx+k*Math.cos(t)*rx,cz-Math.sin(t)*rz];for(const t of k>0?[.3,.6,.9,1.2,1.5]:[1.5,1.2,.9,.6,.3])P.push(pt(t));}
 P.push([L-r,zf+.014],[L-r,zf+.06]);return C.gp[id]=P;}
/* the right hand on the pistol grip, in the marker's own frame (m): the wrist behind and a little right of the backstrap, turned out and
   tilted down a little, so the web of the thumb sits high under the receiver, the index reaches the trigger and the thumb goes round the back
   to the left side. Per marker: how much further back its grip is, the front edge of its trigger, the back of the grip's neck, half its width */
const RH={w:[.030,-.128,.175],turn:.1,tilt:.15,roll:0},RH0=[0,.003,.105,.024],RHM={mk_rapid:[.002,.002,.108,.025],mk_tact:[-.003,-.001,.100,.024],mk_train:[-.002,-.002,.103,.024],mk_snp:[.021,.028,.125,.024],mk_heavy:[.003,-.003,.110,.024]};window.__RH=RH;
/* the left hand on an upright front grip, the same way round: the palm on the left, the fingers across the front, the thumb round the back.
   Per marker: front and back of the grip, height of the middle finger, half its width */
const LH={x:.002,y:-.019,z:.133,turn:.1,tilt:-.2},LHM={mk_tea:[-.146,-.088,-.105,.027],mk_boba:[-.172,-.117,-.115,.024],mk_std:[-.168,-.108,-.105,.022],mk_xmas:[-.168,-.108,-.105,.022],mk_rapid:[-.184,-.120,-.125,.0235],mk_tact:[-.366,-.312,-.150,.0265],mk_train:[-.356,-.312,-.155,.017],mk_snp:[-.090,-.052,-.145,.0215],mk_heavy:[-.284,-.233,-.130,.025]};window.__LH=LH;window.__LHM=LHM;window.__TUNE=TUNE;
/* half the thickness (local x) of the gun at a grip point */
function gripHalf(G,C=GCELL){if(!C)return .022;const c=C.m.get((Math.round(G[2]/C.cs)+500)*1000+Math.round(G[1]/C.cs)+500);return c?(c[1]-c[0])/2:.022;}
function inGun(lx,ly,lz,rl,C=GCELL,noGd=0){const cs=C.cs,n=Math.min(6,Math.ceil(rl/cs)),zi=Math.round(lz/cs)+500,yi=Math.round(ly/cs)+500;
 for(let dz=-n;dz<=n;dz++)for(let dy=-n;dy<=n;dy++){const c=C.m.get((zi+dz)*1000+yi+dy);if(!c||zi+dz<noGd&&yi+dy>484)continue;const dyz=Math.hypot(dz*cs,dy*cs);if(dyz>rl)continue;const rx=Math.sqrt(rl*rl-dyz*dyz);if(lx>c[0]-rx&&lx<c[1]+rx)return true;}return false;}
/* ---------- paintballs, the pod and the hopper lid ---------- */
const BALL_R=.00865;/* a .68 calibre ball */
let BALL_GEO=null;
/* a glossy ball with its seam: the equator a shade darker */
function ballGeo(){if(BALL_GEO)return BALL_GEO;const g=new THREE.SphereGeometry(BALL_R,12,12),p=g.attributes.position,c=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const y=Math.abs(p.getY(i))/BALL_R,v=y<.05?.55:1;c[i*3]=c[i*3+1]=c[i*3+2]=v;}g.setAttribute('color',new THREE.BufferAttribute(c,3));return BALL_GEO=g;}
const POD_R=.023,POD_H=.085,POD_MOUTH=.058,POD_HINGE=[0,.0605,.0252];/* the pod model (pod space, x the body's size): tube radius, half length, its open end, the cap's hinge at the rim, so the open cap stays on the tube */
let _podMats=null;
/* the pod model: the clear tube see-through (the balls show inside), the black cap on its own hinge */
function podMats(){if(_podMats)return _podMats;let clear=null,cap=null;
 A.pod.scene.traverse(o=>{if(o.isMesh){if(o.material.name==='clear')clear=o.material;else cap=o.material;}});
 const c=clear.clone();c.transparent=true;c.opacity=.26;c.depthWrite=false;c.side=THREE.DoubleSide;c.metalness=0;c.metalnessMap=null;c.color.setRGB(.42,.47,.52);c.envMapIntensity=1.2;
 const k=cap.clone();k.metalness=0;k.metalnessMap=null;
 return _podMats={clear:c,cap:k};}
function makePod(detail='hi'){
 const g=new THREE.Group(),ballMat=new THREE.MeshStandardMaterial({color:0xff2a86,roughness:.2,metalness:0,vertexColors:true});
 const balls=new THREE.InstancedMesh(ballGeo(),ballMat,RL.N);balls.frustumCulled=false;balls.count=0;
 const M=podMats(),src=A.pod.scene.children[detail==='hi'?0:1].clone(true);
 let tube=null,capM=null;src.traverse(o=>{if(o.isMesh){if(o.material.name==='clear'){tube=o;o.material=M.clear;}else{capM=o;o.material=M.cap;}o.castShadow=false;}});
 const cap=new THREE.Group();cap.position.fromArray(POD_HINGE);
 const capN=new THREE.Group();capN.position.copy(src.position).sub(cap.position);capN.scale.copy(src.scale);capN.quaternion.copy(src.quaternion);
 capM.parent.remove(capM);capN.add(capM);cap.add(capN);
 g.add(balls,src,cap);g.visible=false;
 const stream=new THREE.InstancedMesh(ballGeo(),ballMat,10);stream.frustumCulled=false;stream.count=0;
 g.userData={balls,cap,stream,ballMat};return g;
}
const _bm4=new THREE.Matrix4(),_bq0=new THREE.Quaternion(),_bs=new THREE.Vector3(),_bp=new THREE.Vector3();
/* the balls left in the pod: three to a layer, each layer nested in the one below; shift moves the column toward the mouth */
function podBalls(pod,m,shift){const B=pod.userData.balls;B.count=m;_bs.set(1,1,1);
 for(let q=0;q<m;q++){const L=q/3|0,th=(q%3)*2.0944+(L&1)*1.0472;_bp.set(Math.cos(th)*.0101,-.069+L*.0141+shift,Math.sin(th)*.0101);B.setMatrixAt(q,_bm4.compose(_bp,_bq0,_bs));}
 B.instanceMatrix.needsUpdate=true;}

/* The hopper lid. Each marker model is one solid piece, so the lid is cut out of it here: the triangles of the top skin
   inside the lid's outline become a separate part turning on a hinge at the lid's front edge. Underneath it a dark well
   (the hopper's inside, with the balls already in it) fills the opening. Outlines in the model's own space (x across, -z forward). */
const LID={mk_tea:{c:1,cx:0,cz:-.055,r:.057},mk_boba:{c:1,cx:0,cz:-.075,r:.06},mk_std:{c:0,cx:0,cz:.08,hx:.035,hz:.026},mk_shot:{c:0,cx:0,cz:.08,hx:.035,hz:.026},mk_xmas:{c:1,make:1,cx:0,cz:-.046,r:.021,y0:.168,y1:.182,t:.008},mk_rapid:{c:1,cx:0,cz:.045,r:.055},mk_tact:{c:1,cx:0,cz:.045,r:.057},mk_train:{c:1,cx:0,cz:.045,r:.0545},mk_heavy:{c:1,cx:0,cz:.047,r:.051},mk_snp:{c:1,make:1,cx:.1265,cz:-.07,r:.026,y0:.096,y1:.118,t:.008}};/* the sniper's drum hopper has no lid of its own in the model: a feed port with a flip cap is built on top of the drum (make:1) */
/* the player's own reload (fpReload): directions as [right, up, back] of the view, or [right, up, forward] of the marker */
const FPH={sh:[-.19,-.35,-.1],bend:1.03,pole:[-.6,-.75,.1],wi:.09,wo:.09,
 lf:[.12,.12,.95],ln:[1,-.15,-.1],tip:[.074,.082,.038],rim:[.6,.75],side:{mk_std:.022,mk_shot:.022,mk_rapid:.01,mk_tact:.01,mk_heavy:.018,mk_snp:.012,mk_train:.004},/* side: how much further out for a wide hopper (measured, test/trlsm.js) */
 belt:[-.24,-.47,-.3],cf:[.3,.12,-.94],cn:[.95,-.1,.29],co:[-.12,.13,.03],
 pf:[.35,.25,-.9],pt:[.8,-.6,.05],po:[-.014,.03,0],to:[-.13,.015,.03],tv:[-1.2,.35,-.25],hz:[.35,.9],
 o1:[-.17,0,0],o2:[-.05,.02,0],o3:[-.04,.03,0],o4:[-.01,.03,0],o5:[-.03,.03,0],o6:[-.17,0,0],
 f1:[[-.2,-.3,-.2],[.3,.2,.1]],f2:[[.25,.35,.25],[0,0,0]]};
const LID_A=1.95;/* how far it swings open (rad) */
function lidShape(L){const c=L.c,rx=c?L.r:L.hx,rz=c?L.r:L.hz;
 return {inside:(x,z,m=0)=>c?Math.hypot(x-L.cx,z-L.cz)<L.r+m:Math.abs(x-L.cx)<L.hx+m&&Math.abs(z-L.cz)<L.hz+m,
  hingeZ:L.cz-rz,rearZ:L.cz+rz,
  edge:n=>{const o=[];for(let i=0;i<n;i++){const a=i/n*Math.PI*2,ca=Math.cos(a),sa=Math.sin(a);
   if(c)o.push([L.cx+ca*L.r,L.cz+sa*L.r]);else{const s=1/Math.max(Math.abs(ca)/rx,Math.abs(sa)/rz);o.push([L.cx+ca*s,L.cz+sa*s]);}}return o;}};}
const _lidSplit=new WeakMap();
function splitLidGeo(geo,M0,L){
 let s=_lidSplit.get(geo);if(s)return s;
 const SR=L.side?new THREE.Matrix4().makeRotationZ(L.side*Math.PI/2):null,M=SR?SR.clone().multiply(M0):M0;
 const SH=lidShape(L),P=geo.attributes.position,ix=geo.index.array,nt=ix.length/3,v=new THREE.Vector3(),cs=.003,top=new Map();
 const cen=new Float32Array(nt*3),tv=new Float32Array(9);
 /* the top surface: every triangle near the lid rasterised (seen from above) into a height grid, the highest one kept per cell */
 for(let t=0;t<nt;t++){let x=0,y=0,z=0,near=false;for(let j=0;j<3;j++){v.fromBufferAttribute(P,ix[t*3+j]).applyMatrix4(M);tv[j*3]=v.x;tv[j*3+1]=v.y;tv[j*3+2]=v.z;x+=v.x;y+=v.y;z+=v.z;if(SH.inside(v.x,v.z,.02))near=true;}
  cen[t*3]=x/3;cen[t*3+1]=y/3;cen[t*3+2]=z/3;if(!near)continue;
  const x0=Math.min(tv[0],tv[3],tv[6]),x1=Math.max(tv[0],tv[3],tv[6]),z0=Math.min(tv[2],tv[5],tv[8]),z1=Math.max(tv[2],tv[5],tv[8]);
  const i0=Math.floor(x0/cs),i1=Math.ceil(x1/cs),k0=Math.floor(z0/cs),k1=Math.ceil(z1/cs);
  const ax=tv[0],az=tv[2],bx=tv[3]-ax,bz=tv[5]-az,cx=tv[6]-ax,cz=tv[8]-az,den=bx*cz-bz*cx;
  for(let i=i0;i<=i1;i++)for(let kk=k0;kk<=k1;kk++){const px=i*cs-ax,pz=kk*cs-az;let yy;
   if(Math.abs(den)<1e-12){yy=Math.max(tv[1],tv[4],tv[7]);if(i1-i0>1&&k1-k0>1)continue;}
   else{const u=(px*cz-pz*cx)/den,w=(bx*pz-bz*px)/den;if(u<-.02||w<-.02||u+w>1.02){if(!(i1-i0<=1&&k1-k0<=1))continue;yy=Math.max(tv[1],tv[4],tv[7]);}else yy=tv[1]+u*(tv[4]-tv[1])+w*(tv[7]-tv[1]);}
   const key=(i+500)*1000+kk+500,o=top.get(key);if(o===undefined||yy>o)top.set(key,yy);}}
 const topAt=(x,z)=>{let m=-1e9;const xi=Math.round(x/cs)+500,zi=Math.round(z/cs)+500;
  for(let r=1;r<6&&m<-1e8;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){const o=top.get((xi+a)*1000+zi+b);if(o!==undefined&&o>m)m=o;}return m;};
 const A=[],Bd=[];
 /* a side lid (a domed face) takes everything within a fixed depth of the face's highest point, not of the surface under each spot */
 let yc=-1e9;if(L.side)for(let t=0;t<nt;t++)if(SH.inside(cen[t*3],cen[t*3+2])&&cen[t*3+1]>yc)yc=cen[t*3+1];
 for(let t=0;t<nt;t++){const x=cen[t*3],y=cen[t*3+1],z=cen[t*3+2];(SH.inside(x,z)&&y>(L.side?yc:topAt(x,z))-(L.dep||.007)?A:Bd).push(ix[t*3],ix[t*3+1],ix[t*3+2]);}
 const mk=arr=>{const g=new THREE.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(new THREE.BufferAttribute(new ix.constructor(arr),1));return g;};
 const body=mk(Bd),lid=mk(A);body.userData.lidOf=geo;
 const L0=L.cx;
 s={body,lid,top:topAt,hinge:new THREE.Vector3(L0,topAt(L0,SH.hingeZ+.004),SH.hingeZ),rear:new THREE.Vector3(L0,topAt(L0,SH.rearZ-.004),SH.rearZ),
  mid:new THREE.Vector3(L0,topAt(L0,L.cz),L.cz),n:A.length/3};
  s.ax=new THREE.Vector3(1,0,0);
 if(SR&&A.length){/* a side lid hinges on its own front edge, on its outer face (the drum around it is lower) */
  let z0=1e9,z1=-1e9,y1=-1e9,yh=-1e9;for(const i of A){v.fromBufferAttribute(P,i).applyMatrix4(M);if(v.z<z0)z0=v.z;if(v.z>z1)z1=v.z;if(v.y>y1)y1=v.y;}
  for(const i of A){v.fromBufferAttribute(P,i).applyMatrix4(M);if(v.z<z0+.008&&v.y>yh)yh=v.y;}
  s.hinge.set(L0,yh,z0);s.rear.set(L0,y1,z1);s.mid.set(L0,y1,(z0+z1)/2);}
 if(SR){const B=SR.clone().invert();for(const k of ['hinge','rear','mid'])s[k].applyMatrix4(B);s.ax.transformDirection(B);s.side=1;}
 _lidSplit.set(geo,s);return s;
}
let _wellMat=null,_wellMatFP=null,_underMat=null,_underMatFP=null;
const wellMat=fp=>{if(fp){if(!_wellMatFP){_wellMatFP=new THREE.MeshStandardMaterial({color:0x0c0d10,roughness:.85,side:THREE.DoubleSide});vmDepthM(_wellMatFP);}return _wellMatFP;}
 return _wellMat||(_wellMat=new THREE.MeshStandardMaterial({color:0x0c0d10,roughness:.85,side:THREE.DoubleSide}));};
const underMat=fp=>{if(fp){if(!_underMatFP){_underMatFP=new THREE.MeshStandardMaterial({color:0x1d2026,roughness:.6,side:THREE.BackSide});vmDepthM(_underMatFP);}return _underMatFP;}
 return _underMat||(_underMat=new THREE.MeshStandardMaterial({color:0x1d2026,roughness:.6,side:THREE.BackSide}));};
const _wellGeo=new Map();
function wellGeo(model,s){
 let w=_wellGeo.get(model);if(w)return w;
 const L=LID[model],SH=lidShape(L),n=36,pts=SH.edge(n),cx=L.cx,cz=L.cz,pos=[],idx=[];
 let rimMin=1e9;
 const rim=pts.map(([x,z])=>{const dx=x-cx,dz=z-cz,d=Math.hypot(dx,dz)||1,ox=x+dx/d*.003,oz=z+dz/d*.003;
  const y=s.top(x-dx*.08,z-dz*.08)-.003;rimMin=Math.min(rimMin,y);return [ox,y,oz];});
 const depth=.05,bot=rimMin-depth;
 for(const p of rim)pos.push(...p);
 for(const [x,z] of pts)pos.push(cx+(x-cx)*.55,bot,cz+(z-cz)*.55);
 pos.push(cx,bot,cz);
 for(let i=0;i<n;i++){const j=(i+1)%n;idx.push(i,j,n+i,j,n+j,n+i,n+i,n+j,2*n);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
 /* the bed of balls inside: a hex grid of spots, filled from the middle out as the level rises */
 const grid=[];for(let a=-6;a<=6;a++)for(let b=-6;b<=6;b++){const x=cx+(a+(b&1)*.5)*.0196,z=cz+b*.017;grid.push([x,z,Math.hypot(x-cx,z-cz)]);}
 grid.sort((p,q)=>p[2]-q[2]);
 w={g,bot,depth,rimMin,grid,SH};_wellGeo.set(model,w);return w;
}
/* get a marker ready for a reload: lid cut out (again, if its mesh was swapped for a finer one), well and ball bed in place */
/* a built feed port: a collar on the hopper with a dark opening, and a round cap hinged at its front edge (flips up and forward) */
let _capMat=null,_capMatFP=null,_holeMat=null,_holeMatFP=null;
const capMat=fp=>{const mk=()=>new THREE.MeshStandardMaterial({color:0x1c1e23,roughness:.45,metalness:.25});if(fp){if(!_capMatFP){_capMatFP=mk();vmDepthM(_capMatFP);}return _capMatFP;}return _capMat||(_capMat=mk());};
const holeMat=fp=>{const mk=()=>new THREE.MeshStandardMaterial({color:0x050506,roughness:1});if(fp){if(!_holeMatFP){_holeMatFP=mk();vmDepthM(_holeMatFP);}return _holeMatFP;}return _holeMat||(_holeMat=mk());};
function makeCapLid(inner,L,fp){
 inner.updateMatrix();const P=(x,y,z)=>new THREE.Vector3(x,y,z);
 const r=L.r,cm=capMat(fp),grp=new THREE.Group();grp.userData.isLid=true;
 /* the group undoes the model node's own scale / offset, so everything here is in the marker's model space (as the LID numbers are) */
 inner.matrix.clone().invert().decompose(grp.position,grp.quaternion,grp.scale);
 const collar=new THREE.Mesh(new THREE.CylinderGeometry(r*1.1,r*1.22,L.y1-L.y0,28,1,false),cm);collar.position.copy(P(L.cx,(L.y0+L.y1)/2,L.cz));
 const hole=new THREE.Mesh(new THREE.CircleGeometry(r*.8,28),holeMat(fp));hole.rotation.x=-Math.PI/2;hole.position.copy(P(L.cx,L.y1+.0006,L.cz));
 /* hinge block at the front of the collar */
 const blk=new THREE.Mesh(new THREE.BoxGeometry(r*.9,.006,.007),cm);blk.position.copy(P(L.cx,L.y1+.002,L.cz-r*1.12));
 const pv=new THREE.Group();pv.userData.isLidPivot=true;pv.userData.ax=new THREE.Vector3(1,0,0);pv.position.copy(P(L.cx,L.y1+.002,L.cz-r*1.12));
 const t=L.t,cap=new THREE.Mesh(new THREE.LatheGeometry([[0,.0042],[.36,.0042],[.39,.0012],[.5,.0012],[.53,.0042],[.86,.0042],[.9,.0002],[1.08,0],[1.16,.0016],[1.17,t-.002],[1.09,t],[.72,t],[.68,t+.0012],[.0,t+.0012]].map(([x,y])=>new THREE.Vector2(Math.max(1e-5,x*r),y)),fp?36:18),cm);cap.position.set(0,-.002,r*1.12);/* a lip round the edge and a ring inside, so it does not look like a plain disc when it stands open */
 const tab=new THREE.Mesh(new THREE.BoxGeometry(r*.7,L.t*.7,.008),cm);tab.position.set(0,L.t*.35-.002,r*2.28+.003);/* finger tab at the back */
 pv.add(cap,tab);
 for(const m of [collar,hole,blk,cap,tab]){m.castShadow=!fp;m.receiveShadow=true;m.userData.isLid=true;}
 grp.add(collar,hole,blk,pv);inner.add(grp);
 const top=L.y1+L.t;
 inner.userData.capLid={pv,info:{hinge:new THREE.Vector3(L.cx,L.y1+.002,L.cz-r*1.12),rear:new THREE.Vector3(L.cx,top,L.cz+r*1.1),mid:new THREE.Vector3(L.cx,top,L.cz),ax:new THREE.Vector3(1,0,0),made:1}};
}
function prepLid(gun,ballMat){
 const model=gun.userData.model,L=LID[model];if(!L)return null;
 const g=gun.children[0],fp=!!gun.userData.fp;
 let R=gun.userData.lid;
 if(R&&R.model!==model){if(R.well)R.well.parent&&R.well.parent.remove(R.well);R=null;}
 if(!R)R=gun.userData.lid={model,pivots:[],well:null,bed:null,info:null,open:-1,fill:-1};
 if(L.make){const inner=gun.userData.inner;
  if(!inner.userData.capLid){makeCapLid(inner,L,fp);R.open=-1;}
  const C=inner.userData.capLid;R.pivots=[C.pv];R.info=C.info;R.well=null;R.bed=null;return R;}
 const M=new THREE.Matrix4(),meshes=[];
 gun.userData.inner.traverse(o=>{if(o.isMesh&&!o.userData.isLid)meshes.push(o);});
 let changed=false;
 for(const o of meshes){
  if(o.geometry.userData.lidOf){if(!R.info)R.info=_lidSplit.get(o.geometry.userData.lidOf);continue;}
  for(const c of [...o.children])if(c.userData.isLidPivot)o.remove(c);
  M.identity();for(let n=o;n&&n!==g;n=n.parent){n.updateMatrix();M.premultiply(n.matrix);}
  const s=splitLidGeo(o.geometry,M,L);o.geometry=s.body;
  const hl=s.hinge.clone().applyMatrix4(M.clone().invert());
  const pv=new THREE.Group();pv.userData.isLidPivot=true;pv.position.copy(hl);pv.userData.ax=s.ax.clone().transformDirection(M.clone().invert());
  const lm=new THREE.Mesh(s.lid,o.material);lm.userData.isLid=true;lm.position.copy(hl).negate();lm.castShadow=o.castShadow;lm.receiveShadow=true;
  const lu=new THREE.Mesh(s.lid,underMat(fp));lu.userData.isLid=true;lu.position.copy(lm.position);
  pv.add(lm,lu);o.add(pv);R.info=s;changed=true;
 }
 if(changed||!R.pivots.length){R.pivots=[];gun.userData.inner.traverse(o=>{if(o.userData.isLidPivot)R.pivots.push(o);});R.open=-1;}
 if(!R.well&&R.info&&!L.side){const w=wellGeo(model,R.info);R.W=w;
  R.well=new THREE.Group();const wm=new THREE.Mesh(w.g,wellMat(fp));
  R.bed=new THREE.InstancedMesh(ballGeo(),ballMat,40);R.bed.frustumCulled=false;R.bed.count=0;
  R.well.add(wm,R.bed);R.well.visible=false;g.add(R.well);}
 if(R.bed&&R.bed.material!==ballMat)R.bed.material=ballMat;
 return R;
}
/* open (0 shut .. 1 open) and how full the hopper is (0..1) */
function setLid(R,open,fill){
 if(!R)return;
 if(Math.abs(open-R.open)>1e-4){R.open=open;for(const p of R.pivots)p.quaternion.setFromAxisAngle(p.userData.ax||_ux,-LID_A*open);if(R.well)R.well.visible=open>.01;}
 if(R.bed&&open>.01&&Math.abs(fill-R.fill)>1e-3){R.fill=fill;const w=R.W,y=w.bot+BALL_R*1.1+fill*(w.depth-.016),sc=.55+.45*(y-w.bot)/w.depth;let n=0;_bs.set(1.11,1.11,1.11);/* ball size in the model's own space (it is drawn x0.9) */
  for(const [x,z] of w.grid){if(n>=40)break;const dx=(x-LID[R.model].cx)/sc,dz=(z-LID[R.model].cz)/sc;
   if(!w.SH.inside(LID[R.model].cx+dx,LID[R.model].cz+dz,-.011))continue;_bp.set(x,y+((n*7)%5)*.0012,z);R.bed.setMatrixAt(n++,_bm4.compose(_bp,_bq0,_bs));}
  R.bed.count=n;R.bed.instanceMatrix.needsUpdate=true;}
}
/* a point of the lid (model space) where it is at this opening, then in the marker's world */
const _lp=new THREE.Vector3();
function lidPoint(R,p,open,gun,out){_lp.copy(p).sub(R.info.hinge).applyAxisAngle(R.info.ax||_ux,-LID_A*open).add(R.info.hinge);
 return gun.localToWorld(out.copy(_lp).sub(MKG_OFF).multiplyScalar(MKG_K));}
/* armour fit: s = metres per model unit (the models are 1 tall, front +z; the chest rig's front is -z: back),
   top = strap tops above the top of the chest, dz = forward shift of the model's centre from the chest's centre, sx/sz = extra width/depth */
const ARMOR_FIT={ar_std:{s:.62,top:.06,dz:.0},ar_plate:{s:.62,top:.06,dz:-.025},ar_lite:{s:.6,top:.07,dz:0,back:1},ar_heavy:{s:.78,top:.12,dz:-.005,sz:1.06,pads:1},of_vest:{s:.8,top:.1,dz:.0,sx:1.1,sz:1.12},of_vcoat:{s:.82,top:.115,dz:.0,sx:1.3,sz:1.22},of_tvest:{s:.82,top:.115,dz:.0,sx:1.3,sz:1.22,hole:[.78,.12]}};
/* the armour's geometry in the suit's own space, skinned to the upper and middle spine. Same for every soldier, so cached */
const ARMOR_JOINTS=['Hips','Spine','Spine1','Spine2'];/* not the shoulders: raising the arms would drag the straps and twist the vest */
const _armorGeo=new Map(),_armorFit=new Map();
/* how far in to pull the vest at each height and angle round the torso (worked out once per model, from its finest mesh,
   so every level of detail moves the same way) */
const _armorWrap=new Map();
function armorWrap(S,model,G0){
 if(window.__noWrap)return null;if(_armorWrap.has(model))return _armorWrap.get(model);
 const T=S.torso,W0=S.meshInv0.clone().invert(),Wi=S.meshInv0,c=Math.cos(-S.faceAngle),sn=Math.sin(-S.faceAngle);
 const node=A[model].scene.children[0];node.updateMatrix();
 const F=ARMOR_FIT[model]||ARMOR_FIT.ar_std,u=S.hu/1.8,s=F.s*u;
 const m=new THREE.Matrix4().makeRotationY(F.back?Math.PI:0).premultiply(new THREE.Matrix4().makeScale(s*(F.sx||1),s,s*(F.sz||1)));m.setPosition(T.x,T.y1+F.top*u-s,T.z+F.dz*u);
 const G=new THREE.Matrix4().copy(Wi).multiply(m).multiply(node.matrix);
 const NA=36,y0=T.y0-.05*(T.y1-T.y0),y1=T.y1+.25*(T.y1-T.y0),NH=28,hb=(y1-y0)/NH,v=new THREE.Vector3();
 const toF=p=>{p.applyMatrix4(W0);const x=c*p.x+sn*p.z,z=-sn*p.x+c*p.z;const dx=x-T.x,dz=z-T.z;return[p.y,Math.atan2(dx,dz),Math.hypot(dx,dz)];};
 const bin=(y,a)=>{const h=Math.floor((y-y0)/hb),k=((Math.round(a/(2*Math.PI)*NA)%NA)+NA)%NA;return h<0||h>=NH?-1:h*NA+k;};
 const rb=new Float32Array(NH*NA).fill(-1),ra=new Float32Array(NH*NA).fill(1e9);
 /* the body: suit vertices that move with the spine, hips or shoulder blades (not arms, neck or head) */
 const bg=S.mesh.geometry,BP=bg.attributes.position,BI=bg.attributes.skinIndex,BW=bg.attributes.skinWeight;
 const ok=S.bones.map(b=>{const nm=b.name.replace('mixamorig:','');return /^(Spine|Spine1|Spine2|Hips|LeftShoulder|RightShoulder)$/.test(nm);});
 for(let i=0;i<BP.count;i++){let bw=0,bk=-1;for(let q=0;q<4;q++){const w=BW.getComponent(i,q);if(w>bw){bw=w;bk=BI.getComponent(i,q);}}
  if(bk<0||!ok[bk])continue;const[y,a,r]=toF(v.fromBufferAttribute(BP,i));const b=bin(y,a);if(b>=0&&r>rb[b])rb[b]=r;}
 const AP=node.geometry.attributes.position;
 for(let i=0;i<AP.count;i++){v.fromBufferAttribute(AP,i).applyMatrix4(G);const[y,a,r]=toF(v);const b=bin(y,a);if(b>=0&&r<ra[b])ra[b]=r;}
 /* the pull per cell: the gap between the vest's inside and the body, less a little room for the suit */
 const gap=.012*u,D=new Float32Array(NH*NA),Wt=new Float32Array(NH*NA);let mx=0;
 for(let b=0;b<NH*NA;b++)if(rb[b]>0&&ra[b]<1e8){D[b]=Math.max(-.01*u,Math.min(.09*u,ra[b]-rb[b]-gap));Wt[b]=1;mx=Math.max(mx,D[b]);}
 /* smoothed (wrapping round), cells with no measure take their neighbours' value, so the vest bends gently, never tears */
 for(let it=0;it<6;it++){const D2=new Float32Array(D),W2=new Float32Array(Wt);
  for(let h=0;h<NH;h++)for(let k=0;k<NA;k++){let sd=0,sw=0;for(let dh=-1;dh<=1;dh++)for(let dk=-1;dk<=1;dk++){const hh=h+dh;if(hh<0||hh>=NH)continue;const kk=(k+dk+NA)%NA,j=hh*NA+kk,w=(dh||dk?.5:1)*Wt[j];sd+=D[j]*w;sw+=w;}
   const j=h*NA+k;if(sw>0){D2[j]=sd/sw;W2[j]=Math.min(1,Math.max(Wt[j],sw/4));}}
  D.set(D2);Wt.set(W2);}
 for(let b=0;b<NH*NA;b++)D[b]*=Wt[b];
 if(window.__wrapDbg)window.__wrapDbg[model]={mx,D:Array.from(D),NH,NA};
 const f=p=>{const P=p.clone(),[y,a,r]=toF(P);let hf=(y-y0)/hb-.5,kf=a/(2*Math.PI)*NA;hf=Math.max(0,Math.min(NH-1,hf));const h0=Math.min(NH-2,Math.floor(hf)),th=hf-h0,k0=Math.floor(kf),tk=kf-k0;
  const g=(h,k)=>D[h*NA+((k%NA)+NA)%NA];const d=(g(h0,k0)*(1-tk)+g(h0,k0+1)*tk)*(1-th)+(g(h0+1,k0)*(1-tk)+g(h0+1,k0+1)*tk)*th;
  if(Math.abs(d)<1e-6||r<1e-6)return;const k2=(r-d)/r;
  /* move in the turned world frame, then back to the suit's space */
  const w=p.clone().applyMatrix4(W0);const x=c*w.x+sn*w.z,z=-sn*w.x+c*w.z;const nx=T.x+(x-T.x)*k2,nz=T.z+(z-T.z)*k2;
  w.x=c*nx-sn*nz;w.z=sn*nx+c*nz;p.copy(w.applyMatrix4(Wi));};
 _armorWrap.set(model,f);return f;
}
/* where the shoulders are on this body, measured from the suit: how far out the upper arm starts (xa), the armpit height (ya),
   the top of the shoulders (yt), and which side is left. Worked out once per soldier. */
function armorZones(S){
 if(S._armZ)return S._armZ;
 const T=S.torso,W0=S.meshInv0.clone().invert(),c=Math.cos(-S.faceAngle),sn=Math.sin(-S.faceAngle),v=new THREE.Vector3();
 const g=S.mesh.geometry,P=g.attributes.position,I=g.attributes.skinIndex,Wt=g.attributes.skinWeight,LA=NAME2K.LeftArm,LS=NAME2K.LeftShoulder,RS=NAME2K.RightShoulder,S2=NAME2K.Spine2;
 let ax0=1e9,ay0=1e9,ay1=-1e9,lx=0,ln=0,yt=-1e9,hw=0;
 for(let i=0;i<P.count;i++){let bw=0,bk=-1;for(let q=0;q<4;q++){const w=Wt.getComponent(i,q);if(w>bw){bw=w;bk=I.getComponent(i,q);}}
  if(bk!==LA&&bk!==LS&&bk!==RS&&bk!==S2)continue;v.fromBufferAttribute(P,i).applyMatrix4(W0);const x=c*v.x+sn*v.z-T.x;
  if(bk===LA){ax0=Math.min(ax0,Math.abs(x));ay0=Math.min(ay0,v.y);ay1=Math.max(ay1,v.y);lx+=x;ln++;}
  else if(bk===S2)hw=Math.max(hw,Math.abs(x));else yt=Math.max(yt,v.y);}
 const h=T.y1-T.y0;S._armZ={W0,c,sn,x:T.x,L:Math.sign(lx||1),xa:ax0,ya:ay1-(ay1-ay0)*.4,yt,h,k:hw||T.w/2,
  sh:[NAME2K.LeftShoulder,NAME2K.RightShoulder],arm:[NAME2K.LeftArm,NAME2K.RightArm]};
 return S._armZ;
}
/* on = the chest model it is worn over: something made in that model's space (a pack with its straps) is fitted, pulled in and bent like it */
function armorGeo(S,model,lv,on=model){
 const key=model+':'+lv;let cg=_armorGeo.get(key);if(cg)return cg;
 const F=ARMOR_FIT[on]||ARMOR_FIT.ar_std,T=S.torso,u=S.hu/1.8,s=F.s*u,node=A[model].scene.children[lv];node.updateMatrix();
 const m=new THREE.Matrix4().makeRotationY(F.back?Math.PI:0).premultiply(new THREE.Matrix4().makeScale(s*(F.sx||1),s,s*(F.sz||1)));
 m.setPosition(T.x,T.y1+F.top*u-s,T.z+F.dz*u);
 const fit=new THREE.Matrix4().copy(S.meshInv0).multiply(m),G=fit.clone().multiply(node.matrix);
 if(!_armorFit.has(model)){const r=new THREE.Matrix4().extractRotation(fit);_armorFit.set(model,new THREE.Matrix3().setFromMatrix4(r));}
 const src=node.geometry,P=src.attributes.position,N=src.attributes.normal,n=P.count,pos=new Float32Array(n*3),nor=new Float32Array(n*3),v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(G);
 for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(G);pos[i*3]=v.x;pos[i*3+1]=v.y;pos[i*3+2]=v.z;if(N){v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();nor[i*3]=v.x;nor[i*3+1]=v.y;nor[i*3+2]=v.z;}}
 /* shrink-wrap: each part of the vest is pulled in (straight toward the spine) until its inner side sits just on the body,
    so it does not stand off the chest and sides like a box with a gap you can see into */
 {const W=armorWrap(S,on,G);if(W)for(let i=0;i<n;i++){v.set(pos[i*3],pos[i*3+1],pos[i*3+2]);W(v);pos[i*3]=v.x;pos[i*3+1]=v.y;pos[i*3+2]=v.z;}}
 /* the edges of the arm holes lie on the shoulders: whatever stands out farther than the arm begins is drawn in, so nobody looks into the vest */
 if(F.hole){const Z=armorZones(S),x1=Z.xa*F.hole[0],k=F.hole[1],Zi=Z.W0.clone().invert();for(let i=0;i<n;i++){v.set(pos[i*3],pos[i*3+1],pos[i*3+2]).applyMatrix4(Z.W0);const x=Z.c*v.x+Z.sn*v.z-Z.x,z=-Z.sn*v.x+Z.c*v.z,ax=Math.abs(x);if(ax<=x1)continue;const q=Math.max(0,Math.min(1,(v.y-(Z.ya-.24*Z.h))/(.16*Z.h))),w=q*q*(3-2*q),nx=Math.sign(x)*(ax+(x1+(ax-x1)*k-ax)*w)+Z.x;v.x=Z.c*nx-Z.sn*z;v.z=Z.sn*nx+Z.c*z;v.applyMatrix4(Zi);pos[i*3]=v.x;pos[i*3+1]=v.y;pos[i*3+2]=v.z;}if(window.__wrapDbg)window.__wrapDbg['z'+on]={xa:Z.xa,ya:Z.ya,yt:Z.yt,h:Z.h,k:Z.k,x1};}
 /* weights by height only, smooth and the same all round: the chest and straps ride the upper spine, the lower edge shares
    it with the middle spine. (Weights copied vertex by vertex from the suit were uneven and twisted the vest like a towel.) */
 const si=new Uint16Array(n*4),swt=new Float32Array(n*4),J2=NAME2K.Spine2,J1=NAME2K.Spine1;
 for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(node.matrix);const y=v.y,u2=y<.12?0:y>.62?1:(()=>{const q=(y-.12)/.5;return q*q*(3-2*q);})(),w2=.45+.55*u2;
  si[i*4]=J2;swt[i*4]=w2;si[i*4+1]=J1;swt[i*4+1]=1-w2;
  /* the parts over the shoulders follow them: the straps ride the collarbone, and the heavy armour's shoulder pads
     swing with the upper arm, so lifting the marker no longer leaves them hanging off the body */
  const Z=armorZones(S);v.set(pos[i*3],pos[i*3+1],pos[i*3+2]).applyMatrix4(Z.W0);const ax=Math.abs(Z.c*v.x+Z.sn*v.z-Z.x),side=(Z.c*v.x+Z.sn*v.z-Z.x)*Z.L>0?0:1;
  const ss=(a,b,x)=>{const q=Math.max(0,Math.min(1,(x-a)/(b-a)));return q*q*(3-2*q);};
  /* a pad is a stiff plate: fully on the arm, with only a narrow blend where it meets the chest piece (a half-and-half
     weight would crumple it as the arm lifts) */
  const wa=F.pads?ss(Z.xa-.2*Z.k,Z.xa-.02*Z.k,ax)*ss(Z.ya-.08*Z.h,Z.ya-.02*Z.h,v.y):0;
  const wsh=ss(Z.yt-.09*Z.h,Z.yt-.02*Z.h,v.y)*ss(.35*Z.k,.7*Z.k,ax)*.6*(1-wa)*(on===model?1:ss(-.24*u,-.18*u,Z.c*v.z-Z.sn*v.x-T.z));/* a pack on the back does not ride the collarbones, its straps do */
  if(wa+wsh>0){const rest=Math.max(0,1-wa-wsh),k1=swt[i*4]+swt[i*4+1];swt[i*4]*=rest/k1;swt[i*4+1]*=rest/k1;
   si[i*4+2]=Z.sh[side];swt[i*4+2]=wsh;si[i*4+3]=S.bones.length+side;swt[i*4+3]=wa;}}/* the pad's own hinge (padSetup) */
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));if(N)g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
 if(src.attributes.uv)g.setAttribute('uv',src.attributes.uv);if(src.attributes.color)g.setAttribute('color',src.attributes.color);g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(swt,4));
 g.setIndex(src.index);g.computeBoundingSphere();_armorGeo.set(key,g);return g;
}
/* the armour's material: its baked normals are in the model's own space, so the shader turns them by the fit and by each
   vertex's skinning before lighting (three's object-space normal maps ignore skinning) */
const _armorMat=new Map();
function armorMat(model,team=-1,fit0=null,as='',lv=0){
 const ch=A[model].scene.children,own=model.startsWith('of_');let src=null;ch[Math.min(lv,ch.length-1)].traverse(o=>{if(o.isMesh&&!src)src=o.material;});
 const key=(as||model)+':'+team+':'+src.uuid;let m=_armorMat.get(key);if(m)return m;/* own: an outfit keeps its own colours (ice blue for the blue side) */
 m=src.clone();if(own)calm(m);
 if(!src.normalMap){/* the far version: its colours are in its corners */
  m.onBeforeCompile=sh=>{if(own){sh.uniforms.uCool={value:team===1?1:0};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uCool;').replace('#include <color_fragment>','#include <color_fragment>\n'+coolOf(model));}
   else if(team>=0){sh.uniforms.uTeam={value:TEAM_LIN[team]};sh.uniforms.uRim={value:.36};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTeam;uniform float uRim;')
    .replace('#include <color_fragment>','#include <color_fragment>\n{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,uTeam*min(1.4,l*3.2+.06),.82);}').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+rimGLSL);}};
  m.customProgramCacheKey=()=>'armorFar'+(own?'O'+coolOf(model).length:team>=0?'T':'');_armorMat.set(key,m);return m;}
const fit={value:fit0||_armorFit.get(model)||new THREE.Matrix3()};
 m.onBeforeCompile=sh=>{fit.value=fit0||_armorFit.get(model)||fit.value;sh.uniforms.uFit=fit;
  if(own){sh.uniforms.uCool={value:team===1?1:0};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform float uCool;').replace('#include <map_fragment>','#include <map_fragment>\n'+coolOf(model));}
  else if(team>=0){sh.uniforms.uTeam={value:TEAM_LIN[team]};sh.uniforms.uRim={value:.36};
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTeam;uniform float uRim;')
    .replace('#include <map_fragment>','#include <map_fragment>\n{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,uTeam*min(1.4,l*3.2+.06),.82);}')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+rimGLSL);}
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSk0;varying vec3 vSk1;varying vec3 vSk2;')
   .replace('#include <skinnormal_vertex>','#include <skinnormal_vertex>\n#ifdef USE_SKINNING\n vSk0=skinMatrix[0].xyz;vSk1=skinMatrix[1].xyz;vSk2=skinMatrix[2].xyz;\n#else\n vSk0=vec3(1.,0.,0.);vSk1=vec3(0.,1.,0.);vSk2=vec3(0.,0.,1.);\n#endif');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSk0;varying vec3 vSk1;varying vec3 vSk2;uniform mat3 uFit;')
   .replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace('normal = normalize( normalMatrix * normal );','normal = normalize( normalMatrix * ( mat3( vSk0, vSk1, vSk2 ) * ( uFit * normal ) ) );'));};
 m.customProgramCacheKey=()=>'armorSkin'+(own?'O'+coolOf(model).length:team>=0?'T':'');
 /* the sharper baked normals arrive later (high quality) */
 onHD(model+(lv>0&&!own?'_l':'')+':osn',t=>{m.normalMap=t;m.needsUpdate=true;});
 _armorMat.set(key,m);return m;
}
class Soldier{
 constructor(mat,makeGun,H){
  const objs=NODES.map((nd,i)=>{
   const o=jointOfNode[i]!==undefined?new THREE.Bone():new THREE.Group();
   o.name=nd.n;o.position.fromArray(nd.t);o.quaternion.fromArray(nd.r);o.scale.fromArray(nd.s);return o;
  });
  NODES.forEach((nd,i)=>{if(nd.p>=0)objs[nd.p].add(objs[i]);});
  const root=objs[SOLD.root];
  this.bones=JN.map(n=>objs[n]);
  this.B={};BN.forEach(n=>{this.B[n]=this.bones[NAME2K[n]];});
  const inv=JN.map((n,k)=>new THREE.Matrix4().fromArray(SOLD.ibm,k*16));
  this.skel=new THREE.Skeleton(this.bones,inv);
  this.fullG=soldGeo();this.mesh=new THREE.SkinnedMesh(this.fullG,mat);
  this.mesh.frustumCulled=false;this.mesh.castShadow=true;this.mesh.receiveShadow=true;
  root.add(this.mesh);
  this.holder=new THREE.Group();this.holder.add(root);
  this.place=new THREE.Group();this.place.add(this.holder);
  this.place.updateMatrixWorld(true);
  this.mesh.bind(this.skel,this.mesh.matrixWorld);
  /* bind-pose vertices in world space (holder at identity) for ground contact and true height */
  {const bm=this.mesh.matrixWorld.elements.slice(),gp=soldGeo().attributes.position.array,nv=gp.length/3;
   const step=6,ns=Math.ceil(nv/step),bp=new Float32Array(ns*3),sj=new Uint16Array(ns*4),sw=new Float32Array(ns*4);
   const ga=soldGeo().attributes,ja=ga.skinIndex.array,wa=ga.skinWeight.array;let y0=1e9,y1=-1e9;
   for(let i=0;i<nv;i++){const x=gp[i*3],y=gp[i*3+1],z=gp[i*3+2];const wy=bm[1]*x+bm[5]*y+bm[9]*z+bm[13];if(wy<y0)y0=wy;if(wy>y1)y1=wy;
    if(i%step===0){const s=i/step;bp[s*3]=bm[0]*x+bm[4]*y+bm[8]*z+bm[12];bp[s*3+1]=wy;bp[s*3+2]=bm[2]*x+bm[6]*y+bm[10]*z+bm[14];
     for(let q=0;q<4;q++){sj[s*4+q]=ja[i*4+q];sw[s*4+q]=wa[i*4+q];}}}
   this.gy0=y0;this.hu=y1-y0;this.sk={bp,sj,sw,ns,M:new Float32Array(NJ*16)};this.bindM=bm;
   /* every sole vertex (dominant joint = foot / toe), for keeping the soles on the floor */
   const fk=new Set(['LeftFoot','LeftToeBase','LeftToe_End','RightFoot','RightToeBase','RightToe_End'].map(n=>NAME2K[n]).filter(v=>v!==undefined));
   const fv=[];for(let i=0;i<nv;i++){let bj=-1,bw=0;for(let q=0;q<4;q++)if(wa[i*4+q]>bw){bw=wa[i*4+q];bj=ja[i*4+q];}
    if(fk.has(bj)){const x=gp[i*3],y=gp[i*3+1],z=gp[i*3+2],wy=bm[1]*x+bm[5]*y+bm[9]*z+bm[13];if(wy-y0<.12*(y1-y0)/1.8*1)fv.push(i);}}
   const nf=fv.length,fp=new Float32Array(nf*3),fj=new Uint16Array(nf*4),fw=new Float32Array(nf*4);
   fv.forEach((i,s)=>{const x=gp[i*3],y=gp[i*3+1],z=gp[i*3+2];fp[s*3]=bm[0]*x+bm[4]*y+bm[8]*z+bm[12];fp[s*3+1]=bm[1]*x+bm[5]*y+bm[9]*z+bm[13];fp[s*3+2]=bm[2]*x+bm[6]*y+bm[10]*z+bm[14];for(let q=0;q<4;q++){fj[s*4+q]=ja[i*4+q];fw[s*4+q]=wa[i*4+q];}});
   this.sole={bp:fp,sj:fj,sw:fw,ns:nf};
   /* body sample (torso, head, upper arms, left forearm) for gun clearance; part: 0 torso 1 head 2 arm 3 left forearm */
   const K2N={};for(const n in NAME2K)K2N[NAME2K[n]]=n;const cv=[],cp=[];
   for(let i=0;i<nv;i+=2){let bj=-1,bw=0;for(let q=0;q<4;q++)if(wa[i*4+q]>bw){bw=wa[i*4+q];bj=ja[i*4+q];}const n=K2N[bj]||'';
    const part=/Head|Neck/.test(n)?1:/Spine|Hips/.test(n)?0:(n==='RightArm'||n==='LeftArm'||/Shoulder/.test(n))?2:n==='LeftForeArm'?3:-1;if(part<0)continue;cv.push(i);cp.push(part);}
   const nc=cv.length,cbp=new Float32Array(nc*3),cj=new Uint16Array(nc*4),cw=new Float32Array(nc*4),cpt=new Uint8Array(cp),cwp=new Float32Array(nc*3);
   cv.forEach((i,s)=>{const x=gp[i*3],y=gp[i*3+1],z=gp[i*3+2];cbp[s*3]=bm[0]*x+bm[4]*y+bm[8]*z+bm[12];cbp[s*3+1]=bm[1]*x+bm[5]*y+bm[9]*z+bm[13];cbp[s*3+2]=bm[2]*x+bm[6]*y+bm[10]*z+bm[14];for(let q=0;q<4;q++){cj[s*4+q]=ja[i*4+q];cw[s*4+q]=wa[i*4+q];}});
   this.clr={bp:cbp,sj:cj,sw:cw,pt:cpt,ns:nc,wp:cwp};
   /* the chest (upper spine) in the bind pose, for fitting armour over it */
   const ck=new Set(['Spine1','Spine2'].map(n=>NAME2K[n])),ch=[];
   for(let i=0;i<nv;i+=3){let bj=-1,bw=0;for(let q=0;q<4;q++)if(wa[i*4+q]>bw){bw=wa[i*4+q];bj=ja[i*4+q];}if(!ck.has(bj))continue;
    const x=gp[i*3],y=gp[i*3+1],z=gp[i*3+2];ch.push(bm[0]*x+bm[4]*y+bm[8]*z+bm[12],bm[1]*x+bm[5]*y+bm[9]*z+bm[13],bm[2]*x+bm[6]*y+bm[10]*z+bm[14]);}
   this._chest=ch;}
  /* facing from the bind pose: forward = up x (right hand - left hand) */
  const B=this.B,a=new THREE.Vector3(),b=new THREE.Vector3();
  B.RightHand.getWorldPosition(a);B.LeftHand.getWorldPosition(b);
  a.sub(b);a.y=0;a.normalize();
  const fw=new THREE.Vector3().crossVectors(VUP,a);
  this.faceAngle=Math.atan2(fw.x,fw.z);
  this.holder.rotation.y=-this.faceAngle;
  this.holder.updateMatrixWorld(true);
  B.RightHand.getWorldPosition(a);B.LeftHand.getWorldPosition(b);
  this.rightW0=new THREE.Vector3().subVectors(a,b);this.rightW0.y=0;this.rightW0.normalize();
  this.rW=this.rightW0.clone();this.fW=new THREE.Vector3(0,0,1);
  /* longer arms: upper arm and forearm +12% */
  ['Left','Right'].forEach(sd=>{B[sd+'ForeArm'].position.multiplyScalar(1.12);B[sd+'Hand'].position.multiplyScalar(1.12);});
  this.holder.updateMatrixWorld(true);
  this.cq0=B.Spine2.getWorldQuaternion(new THREE.Quaternion());
  {const c=Math.cos(-this.faceAngle),s=Math.sin(-this.faceAngle),ch=this._chest;let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;
   for(let i=0;i<ch.length;i+=3){const x=c*ch[i]+s*ch[i+2],z=-s*ch[i]+c*ch[i+2],y=ch[i+1];x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);z0=Math.min(z0,z);z1=Math.max(z1,z);}
   this.torso={x:(x0+x1)/2,w:x1-x0,y0,y1,z:(z0+z1)/2,d:z1-z0};this._chest=null;
   this.spineInv=B.Spine2.matrixWorld.clone().invert();this.meshInv0=this.mesh.matrixWorld.clone().invert();
   ball(this.mesh,new THREE.Vector3(0,this.gy0+this.hu*.5,0),this.hu*1.14);this.ballS=this.mesh.boundingSphere;this.mesh.frustumCulled=false;}
  /* bind frames of the arm bones for ik2Arm: bone axis + 'elbow sticks out backwards' axis */
  this.armBind={};
  ['Left','Right'].forEach(sd=>{const fr=(b,ch)=>{const p0=b.getWorldPosition(new THREE.Vector3()),p1=ch.getWorldPosition(new THREE.Vector3()),d=p1.sub(p0).normalize();
    const r=new THREE.Vector3(0,0,-1).addScaledVector(d,d.z).normalize();return{q:b.getWorldQuaternion(new THREE.Quaternion()),d,r};};
   this.armBind[sd]={a:fr(B[sd+'Arm'],B[sd+'ForeArm']),b:fr(B[sd+'ForeArm'],B[sd+'Hand'])};
   /* roll of that reference axis chosen (by test) so the wrist needs the least twist when holding the gun */
   const tw=(sd==='Right'?-105:75)*D2R;['a','b'].forEach(k=>{const f=this.armBind[sd][k];f.r.applyQuaternion(new THREE.Quaternion().setFromAxisAngle(f.d,tw));});});
  this.setScale(H);
  this.footY0=B.LeftFoot.getWorldPosition(new THREE.Vector3()).y/this.S;
  this.hipY0=B.Hips.getWorldPosition(new THREE.Vector3()).y/this.S;
  this.headY0=B.Head.getWorldPosition(new THREE.Vector3()).y/this.S;
  this.restM={};for(const n of ['LeftShoulder','RightShoulder']){const b=this.bones.find(q=>q.name.endsWith(n));if(b)this.restM[n]=b.matrixWorld.clone();}for(const n of ['Head','Spine2','Spine1','Hips','LeftFoot','RightFoot','LeftLeg','RightLeg','LeftForeArm','RightForeArm','LeftArm','RightArm','LeftHand','RightHand'])if(B[n])this.restM[n]=B[n].matrixWorld.clone();/* where the bones are when standing: outfits are fitted to that */
  this.hb0=B.Head.getWorldQuaternion(new THREE.Quaternion());this.hq0=B.Hips.getWorldQuaternion(new THREE.Quaternion());this.spq0=['Spine','Spine1','Spine2','Neck'].map(n=>B[n].quaternion.clone());this.lgq0=['LeftUpLeg','LeftLeg','RightUpLeg','RightLeg'].map(n=>B[n].quaternion.clone());this.lgB={};[['LeftUpLeg','LeftLeg'],['LeftLeg','LeftFoot'],['RightUpLeg','RightLeg'],['RightLeg','RightFoot']].forEach(([n,c])=>{const d=B[c].getWorldPosition(new THREE.Vector3()).sub(B[n].getWorldPosition(new THREE.Vector3())).normalize(),f=new THREE.Vector3(0,0,1).addScaledVector(d,-d.z).normalize();this.lgB[n]={q:B[n].getWorldQuaternion(new THREE.Quaternion()),d,f};});this.cb0=B.Spine2.getWorldQuaternion(new THREE.Quaternion());
  this.w=[1,0,0];this.moveMul=1;this.floorMul=1;this.t1=Math.random()*CLIPS.walk.dur;this.t2=Math.random()*CLIPS.run.dur;
  this.b1=new Float32Array(NJ*4);this.b2=new Float32Array(NJ*4);this.h1=new Float32Array(3);this.h2=new Float32Array(3);
  this.cr=0;this.ads=0;this.dead=0;this.out=0;this.outD=0;this.ox=0;this.oz=0;this.px=0;this.pz=0;this.yaw0=0;this.byaw=0;this.chY=null;
  this.gun=makeGun?makeGun():null;
  /* flat foot orientation from the bind pose, and finger bones with their curl axis (found numerically: the axis that moves the finger toward the palm) */
  this.fq=[new THREE.Quaternion(),new THREE.Quaternion()];B.LeftFoot.getWorldQuaternion(this.fq[0]);B.RightFoot.getWorldQuaternion(this.fq[1]);
  this.pod=makePod();/* the owner adds it next to the body (it is placed in the body's own frame) */
  this.fingers=[];
  ['Left','Right'].forEach(sd=>{
   const pw=n=>this.bones[NAME2K[sd+n]].getWorldPosition(new THREE.Vector3());
   if(NAME2K[sd+'HandMiddle1']===undefined)return;
   const fdir=pw('HandMiddle1').sub(pw('Hand')).normalize(),lat=pw('HandPinky1').sub(pw('HandIndex1')).normalize();
   const pn=sd==='Right'?new THREE.Vector3().crossVectors(fdir,lat):new THREE.Vector3().crossVectors(lat,fdir);pn.normalize();
   /* the hand's bind frame, so it can be turned onto the grip later */
   this.hRest=this.hRest||{};this.hRest[sd]=B[sd+'Hand'].quaternion.clone();
   this.hf=this.hf||{};this.hf[sd]={q:this.bones[NAME2K[sd+'Hand']].getWorldQuaternion(new THREE.Quaternion()),f:fdir.clone(),p:pn.clone(),len:pw('HandMiddle1').distanceTo(pw('Hand'))/this.S};
   ['Index','Middle','Ring','Pinky'].forEach(fn=>{
    const k1=NAME2K[sd+'Hand'+fn+'1'],k2=NAME2K[sd+'Hand'+fn+'2'];if(k1===undefined||k2===undefined)return;
    const b=this.bones[k1],ch=this.bones[k2],q0=b.quaternion.clone(),tp=new THREE.Vector3();
    ch.getWorldPosition(tp);const t0=tp.clone();let best=null,bd=0;
    [[1,0,0],[0,0,1]].forEach(ax=>[1,-1].forEach(sg=>{
     const ax2=new THREE.Vector3(ax[0]*sg,ax[1]*sg,ax[2]*sg);
     b.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(ax2,.5));b.updateMatrixWorld(true);
     ch.getWorldPosition(tp);const d=tp.sub(t0).dot(pn);if(d>bd){bd=d;best=ax2;}
    }));
    b.quaternion.copy(q0);b.updateMatrixWorld(true);
    if(best)for(let j=1;j<=3;j++){const kj=NAME2K[sd+'Hand'+fn+j];if(kj!==undefined)this.fingers.push({b:this.bones[kj],ax:best,j:j-1,sd,idx:fn==='Index'});}
   });
   /* one curl axis per hand: the most common one, so no single finger bends sideways */
   const mine=this.fingers.filter(f=>f.sd===sd),cnt={};mine.forEach(f=>{const key=[f.ax.x,f.ax.y,f.ax.z].join();cnt[key]=(cnt[key]||0)+1;f.key=key;});
   const top=Object.keys(cnt).sort((p,q)=>cnt[q]-cnt[p])[0],ref=mine.find(f=>f.key===top);
   if(ref)mine.forEach(f=>{f.ax=ref.ax;});
  });
  /* thumbs: per joint, the local axis that swings the thumb across the palm side (found numerically) */
  this.thumbs=[];
  ['Left','Right'].forEach(sd=>{if(!this.hf||!this.hf[sd])return;const pn=this.hf[sd].p;
   for(let j=1;j<=3;j++){const kj=NAME2K[sd+'HandThumb'+j],kc=NAME2K[sd+'HandThumb'+(j+1)];if(kj===undefined||kc===undefined)continue;
    const b=this.bones[kj],ch=this.bones[kc],q0=b.quaternion.clone(),tp=new THREE.Vector3();ch.getWorldPosition(tp);const t0=tp.clone();let best=null,bd=0;
    [[1,0,0],[0,1,0],[0,0,1]].forEach(ax=>[1,-1].forEach(sg=>{const a2=new THREE.Vector3(ax[0]*sg,ax[1]*sg,ax[2]*sg);
     b.quaternion.copy(q0).multiply(new THREE.Quaternion().setFromAxisAngle(a2,.4));b.updateMatrixWorld(true);ch.getWorldPosition(tp);const dd=tp.sub(t0).dot(pn);if(dd>bd){bd=dd;best=a2;}}));
    b.quaternion.copy(q0);b.updateMatrixWorld(true);if(best)this.thumbs.push({b,ax:best,j:j-1,sd});}});
  this.fbind=new Map();this.fingers.concat(this.thumbs).forEach(f=>this.fbind.set(f.b,f.b.quaternion.clone()));/* open hand (bind pose) */
  this.tmp={lp:new THREE.Vector3(),rp:new THREE.Vector3(),aL:new THREE.Vector3(),aR:new THREE.Vector3(),lq:new THREE.Quaternion(),rq:new THREE.Quaternion()};
 }
 /* H = height in metres from sole to the top of the head */
 /* chest armour (one of the shop's four models), fitted over the chest of the bind pose and skinned to the suit's own
    torso bones (weights taken from the nearest suit vertices), so it bends and turns with the body instead of floating */
 setArmor(model,detail='lod'){
  if(this.armor){this.armor.parent&&this.armor.parent.remove(this.armor);this.armor=null;}
  this.armorModel=model;if(!model||!A[model])return;
  this.armor=this.worn(model,detail,this.team==null?-1:this.team);this.armor.userData.armor=model;
 }
 /* a model skinned over the chest, in its levels of detail; on = worn over that chest model (see armorGeo) */
 worn(model,detail,team,on=model){
  const mesh=this.mesh,far=this.field;
  const mk=lv=>{const m=new THREE.SkinnedMesh(armorGeo(this,model,lv,on),armorMat(model,team,null,'',lv));m.position.copy(mesh.position);m.quaternion.copy(mesh.quaternion);m.scale.copy(mesh.scale);
   m.bind((ARMOR_FIT[on]||{}).pads?this.padSetup():this.skel,mesh.bindMatrix);m.frustumCulled=false;m.castShadow=!far;m.receiveShadow=true;m.userData[on===model?'armor':'outfit']=model;if(far&&this.ballS){m.boundingSphere=m.userData.bs=this.ballS;m.frustumCulled=true;}return m;};
  let o;if(detail==='hi')o=mk(0);else{o=new THREE.LOD();o.addLevel(mk(0),0);o.addLevel(mk(1),2.2);o.addLevel(mk(2),12);if(far&&on!==model)o.add(shadowOnly(mk(2)));}
  mesh.parent.add(o);return o;
 }
 toe(j){return this.bones[NAME2K[(j?'Right':'Left')+'ToeBase']];}
 /* a piece of an outfit that bends over a joint (a boot: the sole goes with the foot, the shaft with the shin). at = its place on the
    standing rig in the rig's own units, lo/hi = heights between which it changes from the first bone to the second */
 /* lean: the shaft of a boot follows the shin, the sole stays flat */
 skinPiece(name,lv,at,bones,lo,hi,cool,lean){
  const ch=A[name].scene.children,node=ch[Math.min(lv,ch.length-1)],src=node.geometry;node.updateMatrix();const W=new THREE.Matrix4().multiplyMatrices(at,node.matrix),G=new THREE.Matrix4().multiplyMatrices(this.meshInv0,W),flip=G.determinant()<0;
  const P=src.attributes.position,n=P.count,pos=new Float32Array(n*3),nor=new Float32Array(n*3),si=new Uint16Array(n*4),sw=new Float32Array(n*4),v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(G),a=NAME2K[bones[0]],b=NAME2K[bones[1]],N=src.attributes.normal;
  for(let i=0;i<n;i++){v.fromBufferAttribute(P,i).applyMatrix4(W);const y=v.y;if(lean&&y>lean[1])v.x+=lean[0]*(y-lean[1]);v.applyMatrix4(this.meshInv0);pos.set([v.x,v.y,v.z],i*3);v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();nor.set([v.x,v.y,v.z],i*3);const t=THREE.MathUtils.smoothstep(y,lo,hi);si[i*4]=a;si[i*4+1]=b;sw[i*4]=1-t;sw[i*4+1]=t;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));if(src.attributes.uv)g.setAttribute('uv',src.attributes.uv);if(src.attributes.color)g.setAttribute('color',src.attributes.color);g.setAttribute('skinIndex',new THREE.BufferAttribute(si,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(sw,4));
  if(flip){const I=src.index.array.slice();for(let i=0;i<I.length;i+=3){const q=I[i];I[i]=I[i+1];I[i+1]=q;}g.setIndex(new THREE.BufferAttribute(I,1));}else g.setIndex(src.index);
  const key=name+(flip?'R':'L')+':'+(cool?1:0)+(src.attributes.uv?'':'f');if(!_armorMat.has(key)){const e=new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().extractRotation(G));if(flip){const q=new THREE.Matrix4().multiplyMatrices(G,new THREE.Matrix4().makeScale(-1,1,1));e.setFromMatrix4(new THREE.Matrix4().extractRotation(q)).multiply(new THREE.Matrix3().set(-1,0,0,0,1,0,0,0,1));}_armorFit.set(name+(flip?'R':'L'),e);_armorMat.set(key,armorMat(name,cool?1:0,e,name+(flip?'R':'L'),lv));}
  const m=new THREE.SkinnedMesh(g,_armorMat.get(key)),mesh=this.mesh;m.position.copy(mesh.position);m.quaternion.copy(mesh.quaternion);m.scale.copy(mesh.scale);m.bind(this.skel,mesh.bindMatrix);m.frustumCulled=false;m.castShadow=!this.field;m.receiveShadow=true;m.userData.outfit=1;if(this.field&&this.ballS){m.boundingSphere=this.ballS;m.frustumCulled=true;}return m;}
 /* shoulder pads hang from a hinge at each shoulder joint: it swings with part of the upper arm's lift but none of its
    twist, so a raised arm lifts the pad a little instead of turning it into a flap beside the arm */
 padSetup(){
  if(this.armSkel)return this.armSkel;
  const inv=this.skel.boneInverses,bones=this.bones,pads=[];
  for(const sd of ['Left','Right']){
   const sh=bones[NAME2K[sd+'Shoulder']],arm=bones[NAME2K[sd+'Arm']],fa=bones[NAME2K[sd+'ForeArm']],iS=NAME2K[sd+'Shoulder'],iA=NAME2K[sd+'Arm'];
   const pad=new THREE.Bone();pad.name=sd+'Pad';pad.position.copy(arm.position);sh.add(pad);
   const padInv=new THREE.Matrix4().makeTranslation(-arm.position.x,-arm.position.y,-arm.position.z).multiply(inv[iS]);
   const q0=new THREE.Quaternion();inv[iS].clone().multiply(inv[iA].clone().invert()).decompose(new THREE.Vector3(),q0,new THREE.Vector3());
   const fd=fa.position.clone().normalize();pads.push({pad,padInv,arm,fd,a0:fd.clone().applyQuaternion(q0).normalize()});
  }
  this.pads=pads;this.armSkel=new THREE.Skeleton([...bones,pads[0].pad,pads[1].pad],[...inv,pads[0].padInv,pads[1].padInv]);
  return this.armSkel;
 }
 padUpd(){if(!this.pads)return;for(const P of this.pads){_pa.copy(P.fd).applyQuaternion(P.arm.quaternion).normalize();_pq.setFromUnitVectors(P.a0,_pa);P.pad.quaternion.identity().slerp(_pq,PAD_K);}}
 setScale(H){this.H=H;this.S=H/this.hu;this.k=H/1.8;this.holder.scale.setScalar(this.S);this.baseY=-this.gy0*this.S;this.holder.position.y=this.baseY;this.place.updateMatrixWorld(true);}
 /* lowest point of the skinned body (CPU skinning of a vertex sample) */
 lowestY(set){
  const sk=set||this.sk,M=this.sk.M,bp=sk.bp,sj=sk.sj,sw=sk.sw,ib=SOLD.ibm;
  for(let k=0;k<NJ;k++){_m4.fromArray(this.bones[k].matrixWorld.elements);_m5.fromArray(ib,k*16);_m4.multiply(_m5);for(let q=0;q<16;q++)M[k*16+q]=_m4.elements[q];}
  let mn=1e9;
  for(let s=0;s<sk.ns;s++){const x=bp[s*3],y=bp[s*3+1],z=bp[s*3+2];let wy=0;
   for(let q=0;q<4;q++){const w=sw[s*4+q];if(w<=0)continue;const o=sj[s*4+q]*16;wy+=w*(M[o+1]*x+M[o+5]*y+M[o+9]*z+M[o+13]);}
   if(wy<mn)mn=wy;}
  return mn;
 }
 /* skin the clearance sample into world space (call after the pose is final) */
 skinClr(){const sk=this.clr,M=this.sk.M,ib=SOLD.ibm;
  for(let k=0;k<NJ;k++){_m4.fromArray(this.bones[k].matrixWorld.elements);_m5.fromArray(ib,k*16);_m4.multiply(_m5);for(let q=0;q<16;q++)M[k*16+q]=_m4.elements[q];}
  const bp=sk.bp,sj=sk.sj,sw=sk.sw,wp=sk.wp;
  for(let s=0;s<sk.ns;s++){const x=bp[s*3],y=bp[s*3+1],z=bp[s*3+2];let X=0,Y=0,Z=0;
   for(let q=0;q<4;q++){const w=sw[s*4+q];if(w<=0)continue;const o=sj[s*4+q]*16;X+=w*(M[o]*x+M[o+4]*y+M[o+8]*z+M[o+12]);Y+=w*(M[o+1]*x+M[o+5]*y+M[o+9]*z+M[o+13]);Z+=w*(M[o+2]*x+M[o+6]*y+M[o+10]*z+M[o+14]);}
   wp[s*3]=X;wp[s*3+1]=Y;wp[s*3+2]=Z;}}
 /* how many body points touch the gun; per part [torso, head, arms, left forearm]. The tank end resting on the chest is allowed. */
 gunHits(gun,margin){const sk=this.clr,wp=sk.wp,pt=sk.pt,h=[0,0,0,0];if(!GCELL||this.noClr)return h;
  const sc=gun.scale.x;if(!(sc>.05))return h;_gi.copy(gun.matrixWorld).invert();const e=_gi.elements;
  for(let s=0;s<sk.ns;s++){const x=wp[s*3],y=wp[s*3+1],z=wp[s*3+2],p=pt[s];
   const lx=e[0]*x+e[4]*y+e[8]*z+e[12],ly=e[1]*x+e[5]*y+e[9]*z+e[13],lz=e[2]*x+e[6]*y+e[10]*z+e[14];
   if(lx<-.14||lx>.14||ly<-.38||ly>.33||lz<-.72||lz>.46)continue;/* outside the gun's box */
   if(p===0&&lz>.43)continue;
   if(p===3)continue;/* the left forearm is placed by the arm IK, checked separately */
   if(inGun(lx,ly,lz,margin/sc))h[p]++;}
  return h;}
 /* chest frame: forward/right/up of the upper body (follows lean, sway and spine bend) */
 chestFrame(){
  const B=this.B;B.Spine2.getWorldQuaternion(_qb);_qc.copy(this.cq0).invert();_qb.multiply(_qc);
  return{F:new THREE.Vector3(0,0,1).applyQuaternion(_qb),R:this.rightW0.clone().applyQuaternion(_qb),U:new THREE.Vector3(0,1,0).applyQuaternion(_qb),P:B.Spine2.getWorldPosition(new THREE.Vector3())};
 }
 /* bend the spine: pitch (+ = aim up) about the body's right axis, yaw (+ = turn left) about world up */
 bend(pitch,yaw,names,wt){
  if(Math.abs(pitch)<1e-4&&Math.abs(yaw)<1e-4)return;
  names=names||['Spine','Spine1','Spine2'];wt=wt||[.3,.35,.35];
  for(let i=0;i<names.length;i++){
   const b=this.B[names[i]];
   _qd.setFromAxisAngle(this.rW,pitch*wt[i]);
   _qe.setFromAxisAngle(VUP,yaw*wt[i]);
   _qd.premultiply(_qe);
   b.getWorldQuaternion(_qb);_qb.premultiply(_qd);setWorldQuat(b,_qb);
  }
 }
 update(dt,st){
  if(!(st.rl>0)){this.pod.visible=false;this.pod.userData.stream.count=0;this.podGrip=null;if(this.gun&&this.gun.userData.lid&&this.gun.userData.lid.open!==0)setLid(this.gun.userData.lid,0,0);}
  _IKF++;
  const B=this.B,bones=this.bones,k=this.k,S=this.S;
  const k1=1-Math.exp(-dt*9),k2=1-Math.exp(-dt*7);
  const deadOn=!!st.dead&&!st.raw,outOn=!!st.out&&!st.raw&&!deadOn;
  const outMax=7*k,runV=(CLIPS.run.speed||0)*S*st.speed;
  /* ----- slide state machine (Z while running): enter .2 s, slide .4 s, pop-up .45 s, cooldown .6 s ----- */
  const SL=this.sl||(this.sl={ph:0,t:0,v:0,cool:0});
  if(SL.ph===0){SL.cool=Math.max(0,SL.cool-dt);
   if(st.slide&&!SL.prev&&!st.raw&&!deadOn&&!outOn&&st.mode===2&&!st.crouch&&this.w[2]>.6&&SL.cool<=0){SL.ph=1;SL.t=0;SL.v0=1.3*runV;}}/* a fresh press starts it */
  else{SL.t+=dt*TUNE.slSpd;/* slide playback rate: 0.65 = about 1.6 s for the whole slide */if(SL.t>=1.05){SL.ph=0;SL.cool=.6;}}
  if(deadOn||outOn||st.raw){SL.ph=0;}
  SL.prev=!!st.slide;
  const slT=SL.t,sliding=SL.ph===1;
  const sl=!sliding?0:slT<.2?smooth(slT/.2):slT<.6?1:1-smooth((slT-.6)/.45);
  this.slide=sl;this.slIn=slT<.4;this.slUp=sliding&&slT>=.6;
  this.postSl=sliding?.5:Math.max(0,(this.postSl||0)-dt);/* hands keep being pulled onto the grips for 0.5 s after a slide */
  this.slideV=!sliding?0:slT<.2?SL.v0:slT<.6?2*k+(SL.v0-2*k)*Math.pow(1-(slT-.2)/.4,2):lerp(2*k,st.crouch?0:runV,smooth((slT-.6)/.45));
  /* ----- which clip ----- */
  let tgt=st.raw?0:(st.crouch&&st.mode===2?1:st.mode);/* crouch-run is a crouch-walk */
  if(deadOn)tgt=0;
  if(outOn)tgt=this.outD<outMax?1:0;
  if(sliding&&slT<.6)tgt=0;
  for(let i=0;i<3;i++)this.w[i]+=((i===tgt?1:0)-this.w[i])*k1;
  const sp=st.speed*(outOn?1:(1+.7*this.cr));/* crouch-walk cadence is quicker with short steps */
  const frozen=deadOn;/* the fall stops the walk / run */
  if(this.w[1]>.002){if(!frozen)this.t1=(this.t1+dt*sp)%CLIPS.walk.dur;sampleClip(CLIPS.walk,this.t1,this.b1,this.h1);}
  if(this.w[2]>.002){if(!frozen)this.t2=(this.t2+dt*sp)%CLIPS.run.dur;sampleClip(CLIPS.run,this.t2,this.b2,this.h2);}
  const w0=this.w[0],w1=this.w[1],w2=this.w[2];
  for(let q=0;q<NJ;q++){
   const r=REST[q];let x=r[0]*w0,y=r[1]*w0,z=r[2]*w0,w=r[3]*w0;
   if(w1>.002){const b=this.b1,o=q*4,s=(b[o]*r[0]+b[o+1]*r[1]+b[o+2]*r[2]+b[o+3]*r[3])<0?-w1:w1;x+=b[o]*s;y+=b[o+1]*s;z+=b[o+2]*s;w+=b[o+3]*s;}
   if(w2>.002){const b=this.b2,o=q*4,s=(b[o]*r[0]+b[o+1]*r[1]+b[o+2]*r[2]+b[o+3]*r[3])<0?-w2:w2;x+=b[o]*s;y+=b[o+1]*s;z+=b[o+2]*s;w+=b[o+3]*s;}
   const l=Math.hypot(x,y,z,w)||1;bones[q].quaternion.set(x/l,y/l,z/l,w/l);
  }
  B.Hips.position.set(
   REST_HIPS[0]*w0+this.h1[0]*w1+this.h2[0]*w2,
   REST_HIPS[1]*w0+this.h1[1]*w1+this.h2[1]*w2,
   REST_HIPS[2]*w0+this.h1[2]*w1+this.h2[2]*w2);
  /* ----- state blends ----- */
  this.cr+=((st.crouch&&!st.raw&&!outOn&&!deadOn&&!(sliding&&slT<.6)?1:0)-this.cr)*k2;
  this.moveMul=1-.61*this.cr;
  this.ads+=((st.ads&&!outOn&&!deadOn&&!st.raw?1:0)-this.ads)*k2;
  this.dead=Math.min(1,Math.max(0,this.dead+(deadOn?1:-1.5)*dt/1.8));
  this.out+=((outOn?1:0)-this.out)*(1-Math.exp(-dt*4));
  const arrived=outOn&&this.outD>=outMax-1e-6;
  this.arr=(this.arr||0)+((arrived?1:0)-(this.arr||0))*(1-Math.exp(-dt*3));
  const a=smooth(this.ads),d=this.dead;
  const gunHeld=st.gun&&!!this.gun&&d<.45;
  if(!gunHeld)this.gsReset=true;
  /* fingers relaxed by default; gripping fingers are curled to the grip later */
  if(!st.raw){const JA=[.95,1.15,.8];for(const f of this.fingers){const amt=(gunHeld&&!(f.sd==='Left'&&this.out>.5))?0:.3;if(amt>0){_qd.setFromAxisAngle(f.ax,JA[f.j]*amt);f.b.quaternion.multiply(_qd);}}}
  /* ----- body turn: past 45 degrees the feet turn with the aim; walking off the field faces the exit ----- */
  const lim=Math.PI/4;let aimYaw=st.yaw,byT=0;
  if(outOn){byT=Math.PI/2;}
  else if(Math.abs(aimYaw)>lim)byT=aimYaw-Math.sign(aimYaw)*lim;
  this.byaw+=(byT-this.byaw)*(1-Math.exp(-dt*5));
  aimYaw=lerp(aimYaw,this.byaw,smooth(this.out));/* while out the aim follows the walking direction, blended (no jump when it ends) */
  const cy=Math.cos(this.byaw),sy=Math.sin(this.byaw);
  this.fW.set(sy,0,cy);this.rW.set(this.rightW0.x*cy+this.rightW0.z*sy,0,-this.rightW0.x*sy+this.rightW0.z*cy);
  const Lw=this.rW.clone().multiplyScalar(-1);
  /* walking off the field */
  if(outOn&&this.outD<outMax){const v=(CLIPS.walk.speed||0)*S*st.speed*w1;const st2=Math.min(v*dt,outMax-this.outD);this.ox+=this.fW.x*st2;this.oz+=this.fW.z*st2;this.outD+=st2;}
  if(!outOn&&this.out<.02){this.ox=0;this.oz=0;this.outD=0;this.arr=0;}
  this.floorMul=(outOn||deadOn)?0:1;
  /* ----- placement ----- */
  const pl=this.place;pl.rotation.order='YXZ';
  pl.position.set(this.px+this.ox,0,this.pz+this.oz);
  pl.rotation.set(0,this.yaw0+this.byaw,0);
  this.holder.position.y=this.baseY;
  pl.updateMatrixWorld(true);
  if(this.gun)this.gun.visible=false;
  if(st.raw){this.hitTop=this.H;return;}
  /* ----- running: upright, only ~10 degrees forward ----- */
  if(w2>.01){
   for(let it=0;it<3;it++){const hp=B.Hips.getWorldPosition(new THREE.Vector3()),nk=B.Neck.getWorldPosition(new THREE.Vector3()).sub(hp);
    const lean=Math.atan2(nk.dot(this.fW),nk.y);this.bend((lean-10*D2R)*w2,0);}
   /* keep the head at least 90% of its standing height */
   const hy=B.Head.getWorldPosition(new THREE.Vector3()).y,ht=this.headY0*S*.905;
   if(hy<ht){B.Hips.getWorldPosition(_p1);setWorldPos(B.Hips,_p3.copy(_p1).setY(_p1.y+(ht-hy)*w2));}
  }
  /* ----- crouch: hips down to ~0.55 m, short flat-footed steps ----- */
  if(this.cr>.003&&d<.01){
   const lf=B.LeftFoot,rf=B.RightFoot,T=this.tmp;
   lf.getWorldPosition(T.lp);rf.getWorldPosition(T.rp);lf.getWorldQuaternion(T.lq);rf.getWorldQuaternion(T.rq);
   B.Hips.getWorldPosition(_p1);
   const mva=Math.min(1,w1+w2),Tcyc=CLIPS.walk.dur/(st.speed*(1+.7*this.cr));
   const Sg=1.28*k*st.speed*this.moveMul*.275*Tcyc*mva,ph=this.t1/CLIPS.walk.dur;
   const fzf=u=>{u-=Math.floor(u);if(u<.55)return 1-2*u/.55;const s=(u-.55)/.45;return -1+2*s*s*(3-2*s);};
   const lft=u=>{u-=Math.floor(u);return u<.55?0:Math.sin(Math.PI*(u-.55)/.45)*.08*k*mva;};
   const cw=(.21-.06*this.cr)*k,fy=this.footY0*S;
   const fL=_p2.copy(_p1).addScaledVector(Lw,cw).addScaledVector(this.fW,Sg*fzf(ph));fL.y=fy+lft(ph);T.lp.lerp(fL,this.cr);
   const fR=_p2.copy(_p1).addScaledVector(Lw,-cw).addScaledVector(this.fW,Sg*fzf(ph+.5));fR.y=fy+lft(ph+.5);T.rp.lerp(fR,this.cr);
   _qd.setFromAxisAngle(VUP,this.byaw);_qa.copy(this.fq[0]).premultiply(_qd);_qb.copy(this.fq[1]).premultiply(_qd);
   T.lq.slerp(_qa,this.cr);T.rq.slerp(_qb,this.cr);
   const hipT=(st.drop||.55)*k;
   setWorldPos(B.Hips,_p3.copy(_p1).setY(_p1.y+(hipT-_p1.y)*this.cr));
   /* ----- standing still while crouched: a high kneel. Right knee on the floor straight under the hip, toes tucked under;
      left foot planted forward with the knee up. Moving again goes back to the short crouch steps. ----- */
   const hkT=this.cr>.6&&mva<.08&&!sliding&&!(st.sw>0)?1:0;this.hk=(this.hk||0)+(hkT-(this.hk||0))*(1-Math.exp(-dt*(st.sw>0?16:7)));/* changing hands also changes the knee */
   const hk=smooth(this.hk);
   if(hk>.001){
    if(!this.legL){const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();B.RightUpLeg.getWorldPosition(a);B.RightLeg.getWorldPosition(b);B.RightFoot.getWorldPosition(c);this.legL=[a.distanceTo(b),b.distanceTo(c)];}
    const [Lt,Ls]=this.legL,kr=.055*k,ay=.11*k;/* knee pad radius; ankle height with the toes tucked */
    B.Hips.getWorldPosition(_p1);const hipY=Lt*.985+kr+(_p1.y-B.RightUpLeg.getWorldPosition(_p2).y);/* the thigh joint sits a little below the hip bone */
    setWorldPos(B.Hips,_p3.copy(_p1).setY(lerp(_p1.y,hipY,hk)));B.Hips.getWorldPosition(_p1);
    const back=Math.sqrt(Math.max(.01,Ls*Ls-(ay-kr)*(ay-kr)));
    T.rp.lerp(_p2.copy(_p1).addScaledVector(Lw,-.1*k).addScaledVector(this.fW,-back+.03*k).setY(ay),hk);
    T.lp.lerp(_p2.copy(_p1).addScaledVector(Lw,.15*k).addScaledVector(this.fW,.4*k).setY(fy),hk);
   }
   /* knees forward and a little outward, never knock-kneed */
   _d1.copy(this.fW).addScaledVector(Lw,.1+.1*hk).addScaledVector(VUP,.3*hk).normalize();ik2(B.LeftUpLeg,B.LeftLeg,lf,T.lp,_d1);
   _d2.copy(this.fW).addScaledVector(Lw,-.1).normalize();ik2(B.RightUpLeg,B.RightLeg,rf,T.rp,_d2);
   setWorldQuat(lf,T.lq);setWorldQuat(rf,T.rq);
   /* the kneeling foot: pointed back, its top toward the floor */
   if(hk>.001){rf.getWorldQuaternion(_qb);_qd.setFromAxisAngle(this.rW,.6*hk);_qb.premultiply(_qd);setWorldQuat(rf,_qb);}
  }
  /* ----- feet never cross the centre line while walking or running (no knock knees, no thighs rubbing): each foot is kept ~9 cm out from the hips' centre, knee kept where it points ----- */
  if(d<.001){const hc=B.Hips.getWorldPosition(new THREE.Vector3());
   [[B.LeftUpLeg,B.LeftLeg,B.LeftFoot,-1],[B.RightUpLeg,B.RightLeg,B.RightFoot,1]].forEach(([a,b,f,sg])=>{
    const fp=f.getWorldPosition(new THREE.Vector3()),o=fp.clone().sub(hc).dot(this.rW)*sg,w=TUNE.ftW*k,bb=TUNE.ftB*k,t=w+bb;if(o>=t)return;const o2=o<=w-bb?w:o+(t-o)*(t-o)/(4*bb);
    const ap=a.getWorldPosition(new THREE.Vector3()),kp=b.getWorldPosition(new THREE.Vector3()).sub(ap),ax=fp.clone().sub(ap).normalize();kp.addScaledVector(ax,-kp.dot(ax));
    const pole=kp.lengthSq()>1e-6?kp.normalize():this.fW.clone();
    const fq=f.getWorldQuaternion(new THREE.Quaternion());fp.addScaledVector(this.rW,sg*(o2-o));ik2(a,b,f,fp,pole);setWorldQuat(f,fq);});}
  /* ----- slide: hips ~0.2 m (seat and outside of the right thigh on the floor), torso back ~30 degrees, left leg straight ahead on its heel,
     right leg bent ~90 degrees with the knee out and the shin flat under the left leg (a '4'). The pose is a function of sl, so rising plays it backwards ----- */
  if(sl>.001){
   const lf=B.LeftFoot,rf=B.RightFoot,T=this.tmp;
   lf.getWorldPosition(T.lp);rf.getWorldPosition(T.rp);lf.getWorldQuaternion(T.lq);rf.getWorldQuaternion(T.rq);T.aL.copy(T.lp);T.aR.copy(T.rp);/* the run's own feet, for the end of getting up */
   B.Hips.getWorldPosition(_p1);
   const sd=this.slIn?sl:Math.pow(sl,1.5);/* going in, the hips drop with the slide weight while the front leg kicks out ahead of them (not a squat) */
   /* getting up is a pop-up: first both feet pull in under the hips with the chest forward (tu), then the body stands up into the run (tb) */
   const up=this.slUp,u=1-sl,tu=up?smooth(u/.5):0,tr=up?smooth(u/TUNE.slTrT):0,tl=up?smooth((u-TUNE.slTlD)/TUNE.slTlW):0,tb=up?smooth((u-.35)/.65):0;
   setWorldPos(B.Hips,_p3.copy(_p1).setY(up?lerp(TUNE.slHip*k,_p1.y,smooth(Math.pow(Math.max(0,(u-TUNE.slUpD)/(1-TUNE.slUpD)),TUNE.slUpP))):lerp(_p1.y,TUNE.slHip*k,sd)));/* getting up: the hips rise smoothly all the way (no wait, then a jump) */
   /* torso: going in it leans back early (feet first, like a baseball slide); getting up it comes forward over the front leg (a pop-up), never sitting back like in a chair */
   const wl=this.slIn?smooth((slT-TUNE.slKD)/TUNE.slKW):1-(1-sl)*(1-sl);/* front leg and lean lead the hips both ways */
   const tgL=up?lerp(TUNE.slLean,-TUNE.slUp,tu):TUNE.slLean,wL=up?1-tb:this.slIn?smooth((slT-TUNE.slLD)/TUNE.slLW):sl;
   for(let it=0;it<3;it++){const hp=B.Hips.getWorldPosition(new THREE.Vector3()),nk=B.Neck.getWorldPosition(new THREE.Vector3()).sub(hp);
    const lean=Math.atan2(nk.dot(this.fW),nk.y);this.bend((lean+tgL*D2R)*wL,0);}
   const hl=B.LeftUpLeg.getWorldPosition(new THREE.Vector3()),hr=B.RightUpLeg.getWorldPosition(new THREE.Vector3());
   const lenL=hl.distanceTo(B.LeftLeg.getWorldPosition(new THREE.Vector3()))+B.LeftLeg.getWorldPosition(new THREE.Vector3()).distanceTo(lf.getWorldPosition(new THREE.Vector3()));
   const t1=B.RightLeg.getWorldPosition(new THREE.Vector3()).distanceTo(hr),t2=B.RightLeg.getWorldPosition(new THREE.Vector3()).distanceTo(rf.getWorldPosition(new THREE.Vector3()));
   /* left: out in front, heel on the floor, knee bent a little and raised so the tucked right shin passes under it */
   const lt=hl.clone().addScaledVector(Lw,.02*k);lt.y=TUNE.slLY*k;const dir=lt.clone().sub(hl);dir.y=0;
   const flat=Math.sqrt(Math.max(.01,Math.pow(lenL*TUNE.slLK,2)-Math.pow(hl.y-TUNE.slLY*k,2)));
   {/* front leg swings out long (turning its direction, not pulling the foot in), so it kicks forward before the hips land and stays planted ahead while getting up */
    const fa=T.lp.clone().sub(hl),fb=hl.clone().addScaledVector(this.fW,flat).addScaledVector(Lw,.02*k).setY(TUNE.slLY*k).sub(hl),la=fa.length();
    const dr=fa.normalize().lerp(fb.clone().normalize(),wl).normalize();T.lp.copy(hl).addScaledVector(dr,lerp(la,fb.length(),wl));if(T.lp.y<TUNE.slLY*k)T.lp.y=TUNE.slLY*k;
   }
   /* right: a '4': thigh out to the right-front, shin back in so the foot rests against the inside of the left knee (not under it: no legs through each other) */
   const th=this.rW.clone().multiplyScalar(Math.sin(TUNE.slTh*D2R)).addScaledVector(this.fW,Math.cos(TUNE.slTh*D2R));
   const sh=Lw.clone().multiplyScalar(Math.sin(TUNE.slSh*D2R)).addScaledVector(this.fW,Math.cos(TUNE.slSh*D2R));
   if(!up){if(this.slIn)T.rp.y=lerp(T.rp.y,TUNE.slDrag*k,smooth(slT/.1));/* going in: the back foot drags along the floor, no hop */T.rp.lerp(hl.clone().addScaledVector(this.fW,TUNE.slRK*k).addScaledVector(this.rW,TUNE.slRX*k).setY(TUNE.slRY*k).lerp(hr.clone().addScaledVector(this.fW,TUNE.slRK2*k).addScaledVector(this.rW,TUNE.slRX2*k).setY(TUNE.slRY2*k),TUNE.slKU),this.slIn?smooth(slT/TUNE.slBW):sd);if(this.slIn){/* going in: the back knee never folds tight (thigh into the belly); the foot stays out behind like a lunge */const v=T.rp.clone().sub(hr),m=TUNE.slMin*lenL;if(v.length()<m){const dy=v.y,hv=v.clone().setY(0);if(hv.lengthSq()<1e-6)hv.copy(this.fW).negate();T.rp.copy(hr).addScaledVector(hv.normalize(),Math.sqrt(Math.max(0,m*m-dy*dy))).setY(hr.y+dy);}}}/* the back leg tucks under as the hips come down */
   if(up){/* pop-up: slide pose -> feet under the hips (front foot a little ahead, back foot under the seat) -> the run */
    const sL=hl.clone().addScaledVector(this.fW,flat).addScaledVector(Lw,.02*k).setY(TUNE.slLY*k),sR=hl.clone().addScaledVector(this.fW,TUNE.slRK*k).addScaledVector(this.rW,TUNE.slRX*k).setY(TUNE.slRY*k).lerp(hr.clone().addScaledVector(this.fW,TUNE.slRK2*k).addScaledVector(this.rW,TUNE.slRX2*k).setY(TUNE.slRY2*k),TUNE.slKU);
    const cL=hl.clone().addScaledVector(this.fW,TUNE.slTF*k).setY(TUNE.slTY*k),cR=hr.clone().addScaledVector(this.fW,-TUNE.slTB*k).setY(TUNE.slTY*k);
    /* blend by direction and length from the hip, so a foot never passes through the hip (no knee folding flat or flipping) */
    const dl=(h,a,b,t,o)=>{const va=a.clone().sub(h),vb=b.clone().sub(h),la=va.length(),lb=vb.length();return o.copy(h).addScaledVector(va.normalize().lerp(vb.normalize(),t).normalize(),lerp(la,lb,t));};
    dl(hl,sL,cL,tl,T.lp);{/* the tucked back foot swings round the outside (front -> right side -> under and behind the seat), never through the hip, so it cannot snap across */const va=sR.clone().sub(hr),vb=cR.clone().sub(hr),ya=va.y,yb=vb.y;va.y=0;vb.y=0;const a0=Math.atan2(va.dot(this.rW),va.dot(this.fW));let a1=Math.atan2(vb.dot(this.rW),vb.dot(this.fW));while(a1<a0)a1+=2*Math.PI;const tt=smooth((u-TUNE.slFtD)/TUNE.slTrT),ang=lerp(a0,a1,tt),yy=lerp(ya,yb,tt),mh=Math.sqrt(Math.max(0,Math.pow(.47*lenL,2)-yy*yy)),rr=Math.max(lerp(va.length(),vb.length(),tt),mh);T.rp.copy(hr).addScaledVector(this.fW,Math.cos(ang)*rr).addScaledVector(this.rW,Math.sin(ang)*rr);T.rp.y=hr.y+yy;}T.lp.y=lerp(TUNE.slLY,TUNE.slTY,tl)*k;T.rp.y=lerp(TUNE.slRY,TUNE.slTY,tr)*k;/* feet pull in along the ground */
    /* never closer to the hip than ~45% of the leg (knee ~50 degrees): a fully folded knee has no clear direction and would flip */
    [[hl,T.lp],[hr,T.rp]].forEach(([h,f])=>{const v=f.clone().sub(h),m=.45*lenL;if(v.length()<m){const dy=v.y,hv=v.clone().setY(0);if(hv.lengthSq()<1e-6)hv.copy(this.fW);const hd=Math.sqrt(Math.max(0,m*m-dy*dy));f.copy(h).addScaledVector(hv.normalize(),hd).setY(h.y+dy);}});dl(hl,T.lp.clone(),T.aL,tb,T.lp);dl(hr,T.rp.clone(),T.aR,tb,T.rp);}
   /* knee direction turns from where the animated knee points (forward) to the slide pose, so the knee never flips while the foot target moves */
   const kd=(up,lo,ft)=>{const a=up.getWorldPosition(new THREE.Vector3()),b=lo.getWorldPosition(new THREE.Vector3()),c=ft.getWorldPosition(new THREE.Vector3()),ax=c.clone().sub(a).normalize(),v=b.sub(a);v.addScaledVector(ax,-v.dot(ax));return v.lengthSq()>1e-6?v.normalize():this.fW.clone();};
   const k0L=kd(B.LeftUpLeg,B.LeftLeg,lf),k0R=kd(B.RightUpLeg,B.RightLeg,rf),ss=up?1-tb:this.slIn?smooth(slT/TUNE.slBW):smooth(sl);
   _d1.copy(VUP).addScaledVector(Lw,.2).normalize();if(up)_d1.lerp(this.fW,tl).normalize();_d1.copy(k0L.lerp(_d1,ss).normalize());ik2(B.LeftUpLeg,B.LeftLeg,lf,T.lp,_d1);
   _d2.copy(th).addScaledVector(VUP,-.15).normalize().lerp(_d3.copy(VUP).multiplyScalar(TUNE.slKV).addScaledVector(this.rW,TUNE.slKO).addScaledVector(this.fW,TUNE.slKF).normalize(),TUNE.slKU).normalize();/* knee up (a game slide), not lying flat out to the side (looked like sitting cross-legged) */if(up)_d2.lerp(_d3.copy(this.fW).addScaledVector(VUP,.6),smooth(u/TUNE.slKnT)).normalize();/* the folded knee lifts and turns forward a little ahead of its foot, so it never splays out sideways */_d2.copy(k0R.lerp(_d2,ss).normalize());ik2(B.RightUpLeg,B.RightLeg,rf,T.rp,_d2);
   {/* the tucked right foot lies along the floor, toes on in the shin's direction (not pointing up into the other leg) */
    const tb2=this.bones[NAME2K.RightToeBase];if(tb2){const ap=rf.getWorldPosition(new THREE.Vector3()),kp=B.RightLeg.getWorldPosition(new THREE.Vector3()),cur=tb2.getWorldPosition(new THREE.Vector3()).sub(ap).normalize();
     const want=ap.clone().sub(kp);want.y=0;want.normalize();want.y=-.3;want.normalize();{const fl=this.fW.clone().setY(-TUNE.slTD).normalize();want.copy(fl.lerp(want,up?smooth(u/TUNE.slFtR):sd*sd*(1-TUNE.slKU)).normalize());}/* going in: the back foot stays flat on the floor (no tiptoe hop), then turns along the shin */const wF=up?1-tr:this.slIn?Math.max(sd,smooth(slT/.1)):sd;
     if(wF>.001){rf.getWorldQuaternion(_qb);_qd.setFromUnitVectors(cur,want);_qe.identity().slerp(_qd,wF);_qb.premultiply(_qe);setWorldQuat(rf,_qb);}}}
   /* left foot on its heel, toes up; the tucked right foot follows its shin */
   _qd.setFromAxisAngle(VUP,this.byaw);_qa.copy(this.fq[0]).premultiply(_qd);_qe.setFromAxisAngle(this.rW,1.0);_qa.premultiply(_qe);T.lq.slerp(_qa,up?1-tl:wl);setWorldQuat(lf,T.lq);
  }
  /* ----- slide copied from the 20-frame breakdown (side view), frame by frame: hips and a straight back leaning as one piece, head on top of the neck, both legs and feet ----- */
  this.wk=0;/* gun: comes up to aim as the slide starts and stays there while getting up; only once running again does it ease back to the carry */
  this.wgP=(TUNE.slRef&&sliding&&d<.001)?Math.max(this.wgP||0,smooth(slT/.1)):Math.max(0,(this.wgP||0)-dt/TUNE.gunBack);this.wg=smooth(this.wgP);
  if(TUNE.slRef&&sliding&&d<.001){
   const wk=smooth(slT/TUNE.slWin)*(1-smooth((slT-(1.05-TUNE.slWout))/TUNE.slWout));this.wk=wk;
   if(wk>.001){
    const n=SLKF.length;let i=0;while(i<n-2&&slT>=SLKF[i+1][0])i++;
    const u=Math.min(1,Math.max(0,(slT-SLKF[i][0])/(SLKF[i+1][0]-SLKF[i][0]))),p0=SLKF[Math.max(0,i-1)],p1=SLKF[i],p2=SLKF[i+1],p3=SLKF[Math.min(n-1,i+2)];
    const K=p1.map((b,j)=>{const a=p0[j],c=p2[j],e=p3[j];return .5*(2*b+(-a+c)*u+(2*a-5*b+4*c-e)*u*u+(-a+3*b-3*c+e)*u*u*u);});
    this.kfG=K[15];
    const fW=this.fW,rW=this.rW,V=THREE.Vector3,Q=THREE.Quaternion;
    const W=(f,up,l)=>fW.clone().multiplyScalar(f).addScaledVector(VUP,up).addScaledVector(rW,l);
    const qY=new Q().setFromUnitVectors(new V(0,0,1),fW);
    const yw=smooth(Math.min(1,Math.max(0,(slT-.17)/.08)))*(1-smooth(Math.min(1,Math.max(0,(slT-.63)/.18))));let qYw=new Q().setFromAxisAngle(VUP,TUNE.slYaw*D2R*yw);if(fW.clone().applyQuaternion(qYw).dot(rW)<0)qYw.invert();
    const fL=fW.clone().applyQuaternion(qYw),rL=rW.clone().applyQuaternion(qYw),WL=(f,up,l)=>fL.clone().multiplyScalar(f).addScaledVector(VUP,up).addScaledVector(rL,l),qYL=qYw.clone().multiply(qY);
    const ysg=(new V(0,0,1).applyQuaternion(qYw).x>=0?1:-1);
    /* hips turned to the breakdown's lean, no twist; spine back to its straight shape */
    const qT=new Q().setFromAxisAngle(rW,K[1]*D2R).multiply(qYw).multiply(qY).multiply(this.hq0);
    B.Hips.getWorldQuaternion(_qb);_qb.slerp(qT,wk);setWorldQuat(B.Hips,_qb);
    ['Spine','Spine1','Spine2','Neck'].forEach((nm,j)=>B[nm].quaternion.slerp(this.spq0[j],wk));B.Hips.updateMatrixWorld(true);
    for(let it=0;it<2;it++){const hp=B.Hips.getWorldPosition(new V()),nk=B.Neck.getWorldPosition(new V()).sub(hp),cur=Math.atan2(-nk.dot(fW),nk.y)/D2R;
     _qd.setFromAxisAngle(rW,(K[1]*TUNE.slHipF-cur)*D2R*wk);B.Hips.getWorldQuaternion(_qb);_qb.premultiply(_qd);setWorldQuat(B.Hips,_qb);}
    /* the rest of the lean spread evenly over the three spine bones (a straight back, not a curve) */
    for(let it=0;it<3;it++){const hp=B.Hips.getWorldPosition(new V()),nk=B.Neck.getWorldPosition(new V()).sub(hp),cur=Math.atan2(-nk.dot(fW),nk.y)/D2R;this.bend((K[1]-cur)*D2R*wk,0,null,[.34,.33,.33]);}
    if(TUNE.slCurve&&K.length>17){const ang=(a,b)=>{const v=b.clone().sub(a);return Math.atan2(-v.dot(fW),v.y)/D2R;},P_=n=>B[n].getWorldPosition(new V()),top=()=>B.Head.localToWorld(new V(0,.122,0));
     for(let it=0;it<3;it++){this.bend((K[16]+TUNE.slHunch*(.5+.5*Math.min(1,Math.max(0,(K[16]+10)/30)))*.4-ang(P_('Hips'),P_('Spine1')))*D2R*wk*TUNE.slCurve,0,['Spine'],[1]);B.Hips.updateMatrixWorld(true);
      this.bend((K[17]-TUNE.slHunch*(.5+.5*Math.min(1,Math.max(0,(K[16]+10)/30)))-ang(P_('Spine1'),P_('Head')))*D2R*wk*TUNE.slCurve,0,['Spine1','Spine2','Neck'],[.35,.35,.3]);B.Hips.updateMatrixWorld(true);}
     if(TUNE.slShF||TUNE.slShD){for(const [n,sg] of [['RightShoulder',1],['LeftShoulder',-1]]){const bb=B[n]||this.bones[NAME2K[n]];if(!bb)continue;const q=bb.getWorldQuaternion(new THREE.Quaternion());q.premultiply(new THREE.Quaternion().setFromAxisAngle(VUP,sg*TUNE.slShF*D2R*wk)).premultiply(new THREE.Quaternion().setFromAxisAngle(fW,sg*TUNE.slShD*D2R*wk));setWorldQuat(bb,q);}}
     for(let it=0;it<2;it++){this.bend((K[2]-ang(P_('Head'),top()))*D2R*wk*TUNE.slCurve,0,['Head'],[1]);B.Head.updateMatrixWorld(true);}}
    if(TUNE.slYaw){const ang=2*Math.atan2(new V(qYw.x,qYw.y,qYw.z).dot(VUP),qYw.w);this.bend(0,-ang*TUNE.slTw*wk,null,[.34,.33,.33]);}
    if(!TUNE.slCurve){const np=B.Neck.getWorldPosition(new V()),hv=B.Head.getWorldPosition(new V()).sub(np),cur=Math.atan2(-hv.dot(fW),hv.y)/D2R;
     _qd.setFromAxisAngle(rW,(K[2]-cur)*D2R*wk);B.Neck.getWorldQuaternion(_qb);_qb.premultiply(_qd);setWorldQuat(B.Neck,_qb);}
    if(TUNE.slFace!==undefined&&TUNE.slFace!==null&&TUNE.slFaceOn){B.Neck.updateMatrixWorld(true);for(let it=0;it<2;it++){B.Head.getWorldQuaternion(_qb);_qc.copy(this.hb0).invert();const fh=new V(0,0,1).applyQuaternion(_qb.clone().multiply(_qc));const pc=Math.atan2(fh.y,fh.dot(fW))/D2R;
     _qd.setFromAxisAngle(rW,-(TUNE.slFace-pc)*D2R*wk);B.Head.getWorldQuaternion(_qb);_qb.premultiply(_qd);setWorldQuat(B.Head,_qb);B.Head.updateMatrixWorld(true);}}
    const lf=B.LeftFoot,rf=B.RightFoot;
    /* legs start from the bind pose (not the run clip's swing), so the IK result does not depend on the stride and the shin cannot spin */
    ['LeftUpLeg','LeftLeg','RightUpLeg','RightLeg'].forEach((nm,j)=>B[nm].quaternion.slerp(this.lgq0[j],wk));B.Hips.updateMatrixWorld(true);
    /* two-bone leg as a pure hinge: thigh and shin both keep the knee's forward axis, so the shin never rolls or spins round its own length */
    const _m0=new THREE.Matrix4(),_m1=new THREE.Matrix4();
    const hinge=(bn,d,f)=>{const b0=this.lgB[bn.name.replace('mixamorig:','')]||this.lgB[Object.keys(B).find(k=>B[k]===bn)];
     _m0.makeBasis(b0.d,b0.f,b0.d.clone().cross(b0.f));_m1.makeBasis(d,f,d.clone().cross(f));_m1.multiply(_m0.transpose());
     const qt=new Q().setFromRotationMatrix(_m1).multiply(b0.q);bn.getWorldQuaternion(_qb);_qb.slerp(qt,wk);setWorldQuat(bn,_qb);};
    const leg=(a,b,c,T,pole)=>{const A=a.getWorldPosition(new V()),L1=A.distanceTo(b.getWorldPosition(new V())),L2=b.getWorldPosition(new V()).distanceTo(c.getWorldPosition(new V()));
     const Uv=T.clone().sub(A);let dd=Uv.length();Uv.divideScalar(dd||1);dd=Math.min(Math.max(dd,Math.abs(L1-L2)+1e-3),L1+L2-1e-3);
     const ca=(L1*L1+dd*dd-L2*L2)/(2*L1*dd),sa=Math.sqrt(Math.max(0,1-ca*ca)),PP=pole.clone().addScaledVector(Uv,-pole.dot(Uv));if(PP.lengthSq()<1e-8)PP.copy(fW);PP.normalize();
     const E=A.clone().addScaledVector(Uv,L1*ca).addScaledVector(PP,L1*sa),Tc=A.clone().addScaledVector(Uv,dd),td=E.clone().sub(A).normalize(),sv=Tc.clone().sub(E).normalize();
     hinge(a,td,PP.clone().addScaledVector(td,-PP.dot(td)).normalize());hinge(b,sv,PP.clone().addScaledVector(sv,-PP.dot(sv)).normalize());};
    const lenOf=(a,b,c)=>{const ap=a.getWorldPosition(new V()),bp=b.getWorldPosition(new V()),cp=c.getWorldPosition(new V());return[ap.distanceTo(bp),bp.distanceTo(cp)];};
    const fq0=[lf.getWorldQuaternion(new Q()),rf.getWorldQuaternion(new Q())];
    {/* front leg (left): straight ahead of its hip */
     const hl=B.LeftUpLeg.getWorldPosition(new V()),[a1,a2]=lenOf(B.LeftUpLeg,B.LeftLeg,lf),dv=K[3]*D2R,dist=Math.sqrt(a1*a1+a2*a2+2*a1*a2*Math.cos(dv)),ha=K[4]*D2R,th=K[5]*D2R;
     leg(B.LeftUpLeg,B.LeftLeg,lf,hl.clone().add(WL(Math.cos(ha)*dist,Math.sin(ha)*dist,0)),WL(-Math.sin(ha),Math.cos(ha),0));/* knee bends to the up/forward side of the hip->ankle line (a nearly straight leg used to flip its twist 180 degrees in one frame) */}
    {/* back leg (right): thigh and shin directions from the drawing; where the drawing shortens them they turn sideways (knee out, shin tucked in under the front leg) */
     const hr=B.RightUpLeg.getWorldPosition(new V()),[b1,b2]=lenOf(B.RightUpLeg,B.RightLeg,rf);
     /* knee and ankle points are blended (not the bone directions), so the foot slides along a path and the shin never whips round */
     const pt=p=>{const n1=Math.hypot(p[7],p[8],p[9]),n2=Math.hypot(p[10],p[11],p[12]),kx=p[7]/n1*b1,ky=p[8]/n1*b1,kz=p[9]/n1*b1;return[kx,ky,kz,kx+p[10]/n2*b2,ky+p[11]/n2*b2,kz+p[12]/n2*b2];};
     const q0=pt(p0),q1=pt(p1),q2=pt(p2),q3=pt(p3),P=q1.map((b,j)=>{const a=q0[j],c=q2[j],e=q3[j];return .5*(2*b+(-a+c)*u+(2*a-5*b+4*c-e)*u*u+(-a+3*b-3*c+e)*u*u*u);});
     const kn=WL(P[0],P[1],P[2]);leg(B.RightUpLeg,B.RightLeg,rf,hr.clone().add(WL(P[3],P[4],P[5])),kn.normalize());}
    /* feet: flat bind foot turned to the drawing's ankle->toe angle (and the tucked back foot turned in with its shin) */
    const foot=(f,tn,q0,q1,ang,yaw)=>{const tb=this.bones[NAME2K[tn]];if(!tb)return;const qy=new Q().setFromAxisAngle(VUP,yaw),fw=fL.clone().applyQuaternion(qy),rx=rL.clone().applyQuaternion(qy);
     const qa=q0.clone().premultiply(qYL).premultiply(qy);setWorldQuat(f,qa);const fd=tb.getWorldPosition(new V()).sub(f.getWorldPosition(new V()));const cur=Math.atan2(fd.y,fd.dot(fw))/D2R;
     qa.premultiply(new Q().setFromAxisAngle(rx,(ang-cur)*D2R));setWorldQuat(f,q1.clone().slerp(qa,wk));};
    foot(lf,'LeftToeBase',this.fq[0],fq0[0],K[6],0);foot(rf,'RightToeBase',this.fq[1],fq0[1],K[13],TUNE.slFyaw*Math.max(0,-K[12])*D2R);
    {/* tucked back foot: while the shin lies back along the floor the foot carries on from it (ankle stretched, top of the foot down), as on the sheet; never bent back under the shin */
     const wt=TUNE.slTuckFoot*wk*smooth((slT-.36)/.1)*(1-smooth((slT-.7)/.1)),tb=this.bones[NAME2K.RightToeBase];
     if(wt>.001&&tb){const ap=rf.getWorldPosition(new V()),kp=B.RightLeg.getWorldPosition(new V()),sd=ap.clone().sub(kp);sd.y=0;if(sd.lengthSq()>1e-6){sd.normalize();
      const fd=sd.clone().setY(-TUNE.slFtDn).normalize(),ud=new V(0,-1,0).addScaledVector(fd,fd.y).normalize();
      const cq=rf.getWorldQuaternion(new Q()),d0=tb.getWorldPosition(new V()).sub(ap).normalize(),u0=new V(0,1,0).applyQuaternion(this.fq[1].clone().invert().premultiply(cq)).normalize();
      const u0o=u0.clone().addScaledVector(d0,-u0.dot(d0)).normalize();
      const M0=new THREE.Matrix4().makeBasis(d0,u0o,d0.clone().cross(u0o)),M1=new THREE.Matrix4().makeBasis(fd,ud,fd.clone().cross(ud));M1.multiply(M0.transpose());
      const tq=new Q().setFromRotationMatrix(M1).multiply(cq);setWorldQuat(rf,cq.clone().slerp(tq,wt));}}}
   }
  }
  /* ----- fall: kneel first ----- */
  const kn=smooth(d/.45),ly=smooth((d-.45)/.55),kf=kn*(1-smooth((ly-.6)/.4));/* legs stay folded until the body has tipped ~60 degrees */
  if(d>.001){
   B.Hips.getWorldPosition(_p1);
   const lf=B.LeftFoot,rf=B.RightFoot,T=this.tmp;
   lf.getWorldPosition(T.lp);rf.getWorldPosition(T.rp);
   setWorldPos(B.Hips,_p3.copy(_p1).setY(lerp(_p1.y,.56*k,kf)));
   B.Hips.getWorldPosition(_p1);
   const fy=.07*k;
   T.lp.lerp(_p2.copy(_p1).addScaledVector(Lw,.13*k).addScaledVector(this.fW,-.42*k).setY(fy),kf);
   T.rp.lerp(_p2.copy(_p1).addScaledVector(Lw,-.13*k).addScaledVector(this.fW,-.42*k).setY(fy),kf);
   if(kf>.001){_d1.copy(this.fW);ik2(B.LeftUpLeg,B.LeftLeg,lf,T.lp,_d1);ik2(B.RightUpLeg,B.RightLeg,rf,T.rp,_d1);
    [lf,rf].forEach(f=>{f.getWorldQuaternion(_qb);_qd.setFromAxisAngle(this.rW,-1.1*kf);_qb.premultiply(_qd);setWorldQuat(f,_qb);});}
   /* lying face down: the feet point backward (soles up); left at a right angle the toes dig in and prop the body up like a push-up */
   const fp=Math.max(0,ly-kf);if(fp>.001)[lf,rf].forEach(f=>{f.getWorldQuaternion(_qb);_qd.setFromAxisAngle(this.rW,-1.3*fp);_qb.premultiply(_qd);setWorldQuat(f,_qb);});
   /* upright torso while kneeling */
   const hp=B.Hips.getWorldPosition(new THREE.Vector3()),nk=B.Neck.getWorldPosition(new THREE.Vector3()).sub(hp);
   this.bend(Math.atan2(nk.dot(this.fW),nk.y)*kn,0);
  }
  /* ----- soles on the floor: lift the body by the lowest sole vertex (walk / run / crouch) ----- */
  if(d<.001&&sl<.001&&this.sole.ns){const mn=this.lowestY(this.sole);
   /* walk / run: the clips' strides keep both soles off the floor for whole cycles (the run hovers ~10 cm), so track the lowest
      sole height over about a stride and sink the body by it: the stance foot meets the floor, the flight phase keeps its lift.
      Never lower a sole below the floor, and drop the correction as the feet stop. */
   const rw=w2/(w0+w1+w2||1);
   if(!this.hb){this.hb=[];this.ht=0;}
   this.ht+=dt;
   if(rw>.9){this.hb.push(this.ht,mn);while(this.hb.length>2&&this.hb[0]<this.ht-.65)this.hb.splice(0,2);}/* about one step of running */
   else this.hb.length=0;
   let hv=.095*k;/* the run clip's own hover, used until a step's worth of running has been seen */
   if(this.hb.length>=4&&this.ht-this.hb[0]>=.45){hv=1e9;for(let i=1;i<this.hb.length;i+=2)if(this.hb[i]<hv)hv=this.hb[i];}
   this.hov=hv;
   const sink=mn<0?mn:Math.min(mn,Math.max(0,hv)*rw);
   if(Math.abs(sink)>1e-5){pl.position.y-=sink;pl.updateMatrixWorld(true);}}
  /* ----- planted feet: the ball of the foot stays put on the moving floor (no skating) ----- */
  {const vf=(this.slideV>0?this.slideV:(w1*CLIPS.walk.speed+w2*CLIPS.run.speed)*S*st.speed*this.moveMul)*this.floorMul*(st.floorMove===false?0:1),on=d<.001&&sl<.001&&this.out<.01&&!st.raw;
   if(!this.fl)this.fl=[0,1].map(()=>({L:null,o:new THREE.Vector3()}));
   [[B.LeftUpLeg,B.LeftLeg,B.LeftFoot,'LeftToeBase'],[B.RightUpLeg,B.RightLeg,B.RightFoot,'RightToeBase']].forEach(([a,b,f,tn],j)=>{
    const F=this.fl[j],tb=this.bones[NAME2K[tn]];if(!tb)return;const tp=tb.getWorldPosition(new THREE.Vector3());
    /* the offset eases toward its target both ways and the anchor slides along at the limit, so the leg never snaps back in one frame (that was the stutter in the run) */
    const tg=new THREE.Vector3();
    if(on&&tp.y<TUNE.flTh*k){if(!F.L){F.L=tp.clone().add(F.o);F.nw=1;}else F.L.addScaledVector(this.fW,-vf*dt);const e=F.L.clone().sub(tp);e.y=0;
     const mx=TUNE.flMax*k;if(e.length()>mx){e.setLength(mx);F.L.copy(tp).add(e);}tg.copy(e);}
    else F.L=null;
    if(!on)F.o.set(0,0,0);else F.o.lerp(tg,F.L?1:1-Math.exp(-dt*12));
    if(F.o.lengthSq()>1e-8){const fp=f.getWorldPosition(new THREE.Vector3()).add(F.o),ap=a.getWorldPosition(new THREE.Vector3()),kp=b.getWorldPosition(new THREE.Vector3()).sub(ap),ax=fp.clone().sub(ap).normalize();
     kp.addScaledVector(ax,-kp.dot(ax));const pole=kp.lengthSq()>1e-6?kp.normalize():this.fW.clone(),fq=f.getWorldQuaternion(new THREE.Quaternion());ik2(a,b,f,fp,pole);setWorldQuat(f,fq);}});}
  /* slide: body on the floor; below the floor lifts all the way (done before the gun so hands and gun move together) */
  if(sl>.001&&d<.001){const mn=this.lowestY();pl.position.y-=mn<0?mn:mn*Math.min(1,Math.max(sl,TUNE.slRef?this.wk:0)*3);pl.updateMatrixWorld(true);}/* floating: down to the floor too (no sitting in the air while getting up) *//* below the floor: lift all the way */
  /* ----- aim pitch: spine 40%, neck and head the rest ----- */
  const live=d<.45;
  const pitchAim=live?st.pitch*(1-this.out):0,yawRes=live?aimYaw-this.byaw:0;
  /* rifle stance: chest turned a little to the right (left shoulder forward), head turned back to the front */
  const swp=smooth(st.sw||0),blade=gunHeld?lerp(TUNE.blade,TUNE.bladeC,this.carryW||0)*D2R*(1-this.out)*(1-swp):0;/* the across-the-chest carry uses its own (smaller) chest turn */
  /* running with the gun: keep the chest square (the run clip twists it about 35 degrees every stride) */
  if(gunHeld&&live&&w2>.01&&TUNE.runSq){B.Spine2.getWorldQuaternion(_qb);_qd.copy(this.cb0).invert();_qb.multiply(_qd);const cf=new THREE.Vector3(0,0,1).applyQuaternion(_qb);
   this.bend(0,Math.atan2(cf.dot(this.rW),cf.dot(this.fW))*TUNE.runSq*w2*(1-this.out)*(1-sl));}
  this.bend(pitchAim*.4-(st.lean||0)*this.cr*.5,yawRes-blade);
  this.bend(pitchAim*.6,blade,['Neck','Head'],[.5,.5]);
  /* level the head (no sideways tilt from the bladed chest) */
  {const lw=live?TUNE.hLvl*(1-this.out)*(1-sl):0;if(lw>.01){B.Head.getWorldQuaternion(_qb);_qd.copy(this.hb0).invert();_qa.copy(_qb).multiply(_qd);
   const f=new THREE.Vector3(0,0,1).applyQuaternion(_qa),u=new THREE.Vector3(0,1,0).applyQuaternion(_qa),r=new THREE.Vector3().crossVectors(f,VUP);
   if(r.lengthSq()>1e-4){r.normalize();const uw=new THREE.Vector3().crossVectors(r,f);_qd.setFromAxisAngle(f,-Math.atan2(u.dot(r),u.dot(uw))*lw);_qb.premultiply(_qd);setWorldQuat(B.Head,_qb);}}}
  /* aiming high: tip the head a little to the left, away from the gun */
  if(pitchAim>0&&TUNE.upRoll){const pf=Math.min(1,pitchAim/(70*D2R)),ay=aimYaw;_d1.set(Math.sin(ay),0,Math.cos(ay));
   [['Neck',.4],['Head',.6]].forEach(([n,wt])=>{const b=B[n];b.getWorldQuaternion(_qb);_qd.setFromAxisAngle(_d1,-TUNE.upRoll*D2R*pf*wt);_qb.premultiply(_qd);setWorldQuat(b,_qb);});}
  /* running and sliding: the face looks ahead, 5-10 degrees down, no head tilt */
  {const wfT=(sliding?1:TUNE.hRun*w2)*(1-this.out)*(d<.01?1:0),ptT=(sliding?lerp(-7.5,TUNE.hSlUp,sl):TUNE.hRunPt)*D2R;/* slide: head steady, chin up a little; running keeps some natural movement */
   if(this.hW===undefined){this.hW=wfT;this.hPt=ptT;}const ha=1-Math.exp(-dt*TUNE.hRate);this.hW+=(wfT-this.hW)*ha;this.hPt+=(ptT-this.hPt)*ha;/* eased, so the head never jumps */
   const wf=this.hW;if(wf>.01){const pt=this.hPt+pitchAim;
    _qa.setFromAxisAngle(this.rightW0,pt);_qe.setFromAxisAngle(VUP,aimYaw);_qe.multiply(_qa).multiply(this.hb0);
    B.Head.getWorldQuaternion(_qb);_qb.slerp(_qe,wf);setWorldQuat(B.Head,_qb);}}
  /* ----- gun ----- */
  const gun=this.gun;
  const g=new THREE.Vector3(),pole=new THREE.Vector3();
  let F=null,U=null,Rr=null;
  if(gunHeld){
   const C=this.chestFrame();
   /* carry angles blended by action */
   const ws=w0+w1+w2||1;let dn=(CARRY.idle.dn*w0+CARRY.walk.dn*w1+TUNE.runDn*w2)/ws,inw=(CARRY.idle.inw*w0+CARRY.walk.inw*w1+TUNE.runIn*w2)/ws,pull=(TUNE.runPull*w2)/ws;
   dn=lerp(dn,CARRY.crouch.dn,this.cr);inw=lerp(inw,CARRY.crouch.inw,this.cr);pull*=1-this.cr;
   const slG=TUNE.slRef?Math.max(sl,this.wg||0):sl;dn=lerp(dn,TUNE.slRef?-(this.kfG||0):-5,slG);inw*=1-slG;pull*=1-slG;/* sliding: muzzle forward, 5 degrees up */
   dn*=1-a;inw*=1-a;pull*=1-a;
   /* aiming down while carrying: never more than 45 degrees down in total, so the left hand keeps the foregrip (upward angles pass through) */
   const pAim=st.pitch;dn=Math.min(dn,45+pAim/D2R);
   const gp=pAim-dn*D2R,gy=aimYaw+inw*D2R+.03*a;
   _qa.setFromAxisAngle(this.rightW0,gp);_qe.setFromAxisAngle(VUP,gy);_qe.multiply(_qa);
   F=new THREE.Vector3(0,0,1).applyQuaternion(_qe);Rr=this.rightW0.clone().applyQuaternion(_qe);U=new THREE.Vector3(0,1,0).applyQuaternion(_qe);
   /* stock: right side of the chest, in front of the shoulder (not on the joint); follows the upper body */
   const upf=Math.max(0,Math.min(1,st.pitch/(70*D2R)))*a,AR=TUNE.AR+TUNE.upOut*upf+TUNE.runOut*(w2/ws)*(1-a),AF=TUNE.AF,AU=TUNE.AU+TUNE.runUp*(w2/ws)*(1-a);
   const anc=C.P.clone().addScaledVector(C.R,(AR-.03*a)*k+st.gx).addScaledVector(C.F,(AF-pull)*k+st.gz).addScaledVector(C.U,(AU+.03*a)*k+st.gy);
   /* walking: the chest's own bob is smoothed away, the gun rides ~1 cm with the steps */
   if(this.chY===null)this.chY=anc.y;
   this.chY+=(anc.y-this.chY)*(1-Math.exp(-dt*3));
   const bob=Math.sin(4*Math.PI*this.t1/CLIPS.walk.dur)*.01*k*w1*(1-this.cr)*(1-a);
   anc.y=lerp(anc.y,this.chY,w1*(1-this.cr)*(1-a)*(1-sl))+bob*(1-sl);
   anc.addScaledVector(VUP,-TUNE.slGunDn*k*slG).addScaledVector(this.fW,TUNE.slGunF*k*slG);/* sliding: gun low in front of the chest, not up at the face */
   gun.visible=true;gun.scale.setScalar(st.gunS);
   const m=new THREE.Matrix4();m.lookAt(new THREE.Vector3(),F,U);gun.quaternion.setFromRotationMatrix(m);
   const TE=rearEnd(gun),ta=new THREE.Vector3(TE[0]*st.gunS,TE[1]*st.gunS,TE[2]*st.gunS).applyQuaternion(gun.quaternion);
   gun.position.copy(anc).sub(ta);
   /* PUBG-style carry while walking / running: gun across the chest, stock on the right chest just in front of and below the shoulder,
      muzzle down and to the left, rolled clockwise; it turns with the chest and sways in step with the walk / run cycle */
   {const roE=smooth(this.out),slC=TUNE.slRef?slG:this.slUp?1-smooth(Math.min(1,(1-sl)/TUNE.slGunT)):sl,wc=((w1+w2)/ws)*(1-this.cr)*(1-a)*(1-slC)*(1-roE);/* getting up from a slide: the gun goes straight back to the chest carry early, so it never hangs half-way (muzzle at the camera) */
    this.carryW=wc;
    if(wc>.001){
     const rw=w2/Math.max(1e-6,w1+w2),P2=Math.PI*2,phW=this.t1/CLIPS.walk.dur,phR=this.t2/CLIPS.run.dur;
     const swV=lerp(.015*Math.sin(2*P2*phW),.03*Math.sin(2*P2*phR),rw),swL=lerp(.01*Math.sin(P2*phW),.02*Math.sin(P2*phR),rw);
     const swP=lerp(2*Math.sin(2*P2*phW),4*Math.sin(2*P2*phR),rw),swY=lerp(3*Math.sin(P2*phW),5*Math.sin(P2*phR),rw),swR=lerp(3*Math.sin(P2*phW+1),6*Math.sin(P2*phR+1),rw);
     const cdn=lerp(TUNE.cwDn,TUNE.crDn,rw)+swP,clf=lerp(TUNE.cwLeft,TUNE.crLeft,rw)+swY,crl=lerp(TUNE.cwRoll,TUNE.crRoll,rw)+swR;
     const Cq=B.Spine2.getWorldQuaternion(new THREE.Quaternion()).multiply(this.cq0.clone().invert());
     const ql=new THREE.Quaternion().setFromAxisAngle(VUP,clf*D2R).multiply(new THREE.Quaternion().setFromAxisAngle(this.rightW0,-cdn*D2R)).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1),crl*D2R));
     const qc=Cq.clone().multiply(ql),F2=new THREE.Vector3(0,0,1).applyQuaternion(qc),U2=new THREE.Vector3(0,1,0).applyQuaternion(qc);
     const mm=new THREE.Matrix4();mm.lookAt(new THREE.Vector3(),F2,U2);const qg=new THREE.Quaternion().setFromRotationMatrix(mm);
     const sp=B.RightArm.getWorldPosition(new THREE.Vector3()).addScaledVector(C.F,TUNE.cF*k).addScaledVector(C.U,(-TUNE.cD+.05*rw+swV)*k).addScaledVector(C.R,(TUNE.cR+swL)*k);
     const TE2=CARRY_END[gun.userData.model]||rearEnd(gun),pc=sp.sub(new THREE.Vector3(TE2[0]*st.gunS,TE2[1]*st.gunS,TE2[2]*st.gunS).applyQuaternion(qg));
     gun.position.lerp(pc,wc);gun.quaternion.slerp(qg,wc);
     F=new THREE.Vector3(0,0,-1).applyQuaternion(gun.quaternion);U=new THREE.Vector3(0,1,0).applyQuaternion(gun.quaternion);Rr=new THREE.Vector3(1,0,0).applyQuaternion(gun.quaternion);
    }}
   /* out: right hand holds the gun up beside the head (muzzle up), then lowers it at the side once off the field */
   const ro=smooth(this.out);
   if(ro>.001){
    const up=TUNE.outUp*D2R,qU=new THREE.Quaternion();
    {const Fu=this.fW.clone().multiplyScalar(Math.cos(up)).addScaledVector(VUP,Math.sin(up)).addScaledVector(this.rW,TUNE.outTiltOut).normalize();
     const Uu=this.fW.clone().multiplyScalar(-Math.sin(up)).addScaledVector(VUP,Math.cos(up));Uu.addScaledVector(Fu,-Uu.dot(Fu)).normalize();
     const mm=new THREE.Matrix4();mm.lookAt(new THREE.Vector3(),Fu,Uu);qU.setFromRotationMatrix(mm);}
    const hd=B.Head.getWorldPosition(new THREE.Vector3());
    /* grip at about shoulder height in front of the right shoulder: the elbow can then hang down beside the body while the muzzle stands up beside the head */
    const shR0=B.RightArm.getWorldPosition(new THREE.Vector3());
    const gripU=shR0.addScaledVector(this.rW,TUNE.outSide*k).addScaledVector(VUP,TUNE.outHigh*k).addScaledVector(this.fW,TUNE.outFwd*k);
    /* off the field: the gun stays muzzle-up but comes down lower beside the right shoulder */
    const qD=qU.clone();
    const shR=B.RightArm.getWorldPosition(new THREE.Vector3());
    const gripD=gripU.clone().addScaledVector(VUP,-TUNE.outDownY*k).addScaledVector(this.fW,TUNE.outDownF*k);
    const qO=qU.clone().slerp(qD,this.arr),gripO=gripU.lerp(gripD,this.arr);
    const posO=gripO.sub(new THREE.Vector3(GRIP_R[0]*st.gunS,GRIP_R[1]*st.gunS,GRIP_R[2]*st.gunS).applyQuaternion(qO));
    gun.position.lerp(posO,ro);gun.quaternion.slerp(qO,ro);
    F=new THREE.Vector3(0,0,1).applyQuaternion(gun.quaternion).multiplyScalar(-1);U=new THREE.Vector3(0,1,0).applyQuaternion(gun.quaternion);Rr=new THREE.Vector3(1,0,0).applyQuaternion(gun.quaternion);
   }
   /* reloading: the marker cants its hopper toward the left hand and dips the muzzle, turning about the right grip */
   const rl=st.rl||0,rlw=rl>0?smooth(Math.min(1,rl/.1))*smooth(Math.min(1,(1-rl)/.1)):0;
   if(rlw>.001&&ro<.001){gun.updateMatrixWorld(true);const pv=new THREE.Vector3(GRIP_R[0],GRIP_R[1],GRIP_R[2]);gun.localToWorld(pv);
    const gf=new THREE.Vector3(0,0,-1).applyQuaternion(gun.quaternion),gr=new THREE.Vector3(1,0,0).applyQuaternion(gun.quaternion);
    gun.quaternion.premultiply(_qd.setFromAxisAngle(gf,-.5*rlw)).premultiply(_qd.setFromAxisAngle(gr,-.28*rlw));
    gun.updateMatrixWorld(true);const pa=new THREE.Vector3(GRIP_R[0],GRIP_R[1],GRIP_R[2]);gun.localToWorld(pa);gun.position.add(pv.sub(pa)).addScaledVector(VUP,-.13*k*rlw).addScaledVector(this.fW,-.17*k*rlw);/* pulled in to the chest */
    F=new THREE.Vector3(0,0,-1).applyQuaternion(gun.quaternion);U=new THREE.Vector3(0,1,0).applyQuaternion(gun.quaternion);Rr=new THREE.Vector3(1,0,0).applyQuaternion(gun.quaternion);}
   /* spring: the gun follows its target ~0.08 s behind the body (smoothed in the body's own space) */
   {const plq=new THREE.Quaternion();pl.getWorldQuaternion(plq);const iq=plq.clone().invert(),cp=B.Spine2.getWorldPosition(new THREE.Vector3());
    /* measured from the chest, turned with the body: only the gun's own motion is smoothed, never the body's */
    const lp=gun.position.clone().sub(cp).applyQuaternion(iq),lq=iq.clone().multiply(gun.quaternion);
    if(!this.gsP||this.gsReset){this.gsP=lp.clone();this.gsQ=lq.clone();}
    const ks=1-Math.exp(-dt*12);this.gsP.lerp(lp,ks);this.gsQ.slerp(lq,ks);this.gsReset=false;
    gun.position.copy(this.gsP).applyQuaternion(plq).add(cp);gun.quaternion.copy(plq).multiply(this.gsQ);
    F=new THREE.Vector3(0,0,-1).applyQuaternion(gun.quaternion);U=new THREE.Vector3(0,1,0).applyQuaternion(gun.quaternion);Rr=new THREE.Vector3(1,0,0).applyQuaternion(gun.quaternion);}
   /* changing hands: the marker comes to the middle of the chest, its muzzle a little up; there it is the same from both sides (Body turns the body over at that moment) */
   if(swp>.001&&ro<.001){const Q=THREE.Quaternion,V=THREE.Vector3,qe=new Q().setFromAxisAngle(VUP,aimYaw).multiply(new Q().setFromAxisAngle(this.rightW0,pAim*.6+.32)),mm=new THREE.Matrix4().lookAt(new V(),new V(0,0,1).applyQuaternion(qe),new V(0,1,0).applyQuaternion(qe)),qc=new Q().setFromRotationMatrix(mm),te=rearEnd(gun);
    const pc=C.P.clone().addScaledVector(this.fW,(AF+.05)*k).addScaledVector(VUP,(AU-.13)*k).sub(new V(te[0],te[1],te[2]).multiplyScalar(st.gunS).applyQuaternion(qc));pc.addScaledVector(this.rW,-pc.clone().sub(pl.position).dot(this.rW));
    gun.position.lerp(pc,swp);gun.quaternion.slerp(qc,swp);F=new V(0,0,-1).applyQuaternion(gun.quaternion);U=new V(0,1,0).applyQuaternion(gun.quaternion);Rr=new V(1,0,0).applyQuaternion(gun.quaternion);}
   gun.updateMatrixWorld(true);
   /* keep the body out of the gun: nudge it forward (body), outward (head when aiming high) or out to the side (held up) until clear */
   if(GCELL&&st.clear!==false){
    this.skinClr();
    for(let it=0;it<14;it++){const h=this.gunHits(gun,.01*k);if(h[0]+h[1]+h[2]===0)break;
     const dir=(h[1]>0?Rr:C.F).clone().lerp(this.fW,smooth(ro)).normalize();gun.position.addScaledVector(dir,.01*k);gun.updateMatrixWorld(true);}
   }
   _gi.copy(gun.matrixWorld).invert();
   /* hands: palm onto the grip (distance from the grip's real thickness), fingers forward around it */
   const HC=cellsOf(gun),gu5=st.gripL&&st.gripL[5]?st.gripL:null,/* [5]: held from below, the palm up (a pump, a hand guard); [6] = half its height */
   reach=(arm,fore,hand,grip,side,sd,fd,poleW,apply=true)=>{const un=sd==='Left'&&gu5;
    g.set(grip[0],grip[1],grip[2]);gun.localToWorld(g);
    const hf=this.hf[sd];
    const f1=fd.clone().normalize(),p1=un?U.clone().addScaledVector(Rr,.35):Rr.clone().multiplyScalar(-side);
    const RO=sd==='Right'?RHM[gun.userData.model]||RH0:null;
    const LO=sd==='Left'&&!un&&!window.__noLH?LHM[gun.userData.model]:null;
    if(LO){const ct=Math.cos(LH.tilt);f1.copy(F).multiplyScalar(Math.cos(LH.turn)*ct).addScaledVector(Rr,-Math.sin(LH.turn)*ct).addScaledVector(U,-Math.sin(LH.tilt)).normalize();p1.copy(Rr);}
    if(RO){const ct=Math.cos(RH.tilt);f1.copy(F).multiplyScalar(Math.cos(RH.turn)*ct).addScaledVector(Rr,Math.sin(RH.turn)*ct).addScaledVector(U,-Math.sin(RH.tilt)).normalize();p1.copy(Rr).negate().addScaledVector(U,RH.roll);}
    p1.addScaledVector(f1,-p1.dot(f1)).normalize();
    const half=(un?un[6]:gripHalf(grip,HC))*st.gunS;
    const tpad=un?0:(this.tpad&&this.tpad[sd])||0;/* extra gap so the thumb root (part of the palm) stays outside the grip */
    if(RO)gun.localToWorld(g.set(RH.w[0],RH.w[1],RH.w[2]+RO[0]));
    else if(LO)gun.localToWorld(g.set(-LO[3]-LH.x,LO[2]+LH.y,LO[0]+LH.z));
    else g.addScaledVector(f1,-.5*hf.len*S).addScaledVector(p1,-(half+.012*k+tpad)-(st.wr-.07));
    if(poleW)pole.copy(poleW);else pole.copy(U).multiplyScalar(-(side>0?TUNE.rPoleDown:TUNE.lDown)).addScaledVector(Rr,(side>0?TUNE.rPoleOut:TUNE.lPole)*side).normalize();
    basisQuat(hf.f,hf.p,_qa);basisQuat(f1,p1,_qb);_qa.invert();_qb.multiply(_qa).multiply(hf.q);
    const res={g:g.clone(),pole:pole.clone(),q:_qb.clone()};
    if(apply){ik2Arm(this.armBind[sd],arm,fore,hand,res.g,res.pole);setWorldQuat(hand,res.q);}
    return res;
   };
   GRIP_R[1]=TUNE.grY;GRIP_R[2]=TUNE.grZ;GRIP_L[1]=st.gripL?st.gripL[1]:TUNE.glY;GRIP_L[2]=st.gripL?st.gripL[2]:-.14;/* the left hand's grip differs per marker */
   /* a vertical foregrip is held with the fingers wrapped round it (per marker: [3] = finger tilt up, [4] = finger turn toward the gun) */
   const lfT=st.gripL&&st.gripL[3]!=null?st.gripL[3]:TUNE.lfTilt,lSd=st.gripL&&st.gripL[4]!=null?st.gripL[4]:TUNE.lSide;
   const rs=smooth(ro);

   /* right elbow: normal pole blended smoothly into 'down and back beside the body' while out */
   const poleR=U.clone().multiplyScalar(-TUNE.rPoleDown).addScaledVector(Rr,TUNE.rPoleOut).normalize()
    .lerp(VUP.clone().multiplyScalar(-1).addScaledVector(this.fW,-TUNE.outPoleBack).addScaledVector(this.rW,TUNE.outPoleOut).normalize(),rs).normalize();
   /* both hands every frame; if the left hand cannot reach the foregrip (e.g. while rising from a slide) pull the gun in toward it and redo */
   for(let it=0;it<4;it++){
    reach(B.RightArm,B.RightForeArm,B.RightHand,GRIP_R,1,'Right',F.clone().addScaledVector(U,TUNE.rfTilt),poleR);
    if(ro>.001)break;
    const tL=reach(B.LeftArm,B.LeftForeArm,B.LeftHand,GRIP_L,-1,'Left',F.clone().addScaledVector(U,lfT).addScaledVector(Rr,lSd)).g;
    const err=B.LeftHand.getWorldPosition(new THREE.Vector3()).sub(tL);
    if(err.length()<.003*k)break;
    /* after a slide always pull; otherwise only when it does not push the gun further into the body */
    const hb=(GCELL&&st.clear!==false)?this.gunHits(gun,.005*k):null,h0=hb?hb[0]+hb[1]+hb[2]:0;
    gun.position.add(err);gun.updateMatrixWorld(true);
    if(!(sliding||this.postSl>0)&&hb){const h=this.gunHits(gun,.005*k);if(h[0]+h[1]+h[2]>h0+(this.carryW>.5?TUNE.carryTol:0)){gun.position.sub(err);gun.updateMatrixWorld(true);_gi.copy(gun.matrixWorld).invert();
     reach(B.RightArm,B.RightForeArm,B.RightHand,GRIP_R,1,'Right',F.clone().addScaledVector(U,TUNE.rfTilt),poleR);reach(B.LeftArm,B.LeftForeArm,B.LeftHand,GRIP_L,-1,'Left',F.clone().addScaledVector(U,lfT).addScaledVector(Rr,lSd));break;}}
    _gi.copy(gun.matrixWorld).invert();
   }
   /* reloading (timeline in reload.js): the left hand flips the hopper lid open, takes a pod from the belt pouch, thumbs its cap
      open, pours it ball by ball into the hopper with a shake, throws the empty pod away, snaps the lid shut and goes back
      to the front grip. The pod lies across the palm (its open end on the thumb side) and the fingers close around it. */
   this.podGrip=null;
   const pod=this.pod,PU=pod.userData;
   if(st.fpv&&rlw>.001&&ro<.001){setLid(prepLid(gun,PU.ballMat),lidAt(rl),fillAt(rl,st.rlFrac||0));}/* the player's own view: the hand is posed by fpReload once the marker is in its place */
   else if(rlw>.001&&ro<.001){
    const t=rl,gL=B.LeftHand.getWorldPosition(new THREE.Vector3());B.Hips.getWorldPosition(_p1);
    const hf=this.hf.Left,gf=new THREE.Vector3(0,0,-1).applyQuaternion(gun.quaternion),gu=new THREE.Vector3(0,1,0).applyQuaternion(gun.quaternion);
    const cl=u=>u<0?0:u>1?1:u,ky=(a,b,u)=>a.clone().lerp(b,rlSmooth(u));
    const LR=prepLid(gun,PU.ballMat);
    /* the hopper shows what is really left in it, and fills as the balls drop in; the pod holds only what is missing */
    const frac=st.rlFrac||0,nPod=podCount(frac),open=lidAt(t),nOut=ballsOut(t,nPod);
    setLid(LR,open,fillAt(t,frac));
    const S2=hf.len*S;
    /* the lid in the world: its back edge (where the fingers lift it), its middle (where the palm shuts it), the opening */
    const lid=(p,o)=>LR?lidPoint(LR,p,o,gun,new THREE.Vector3()):(()=>{const v=new THREE.Vector3(0,.25,0);return gun.localToWorld(v);})();
    const hole=LR?lid(LR.info.mid,0):lid(null,0);
    const hop=hole.clone().addScaledVector(gu,-.004*k);
    /* the hand works the lid flat, palm down, fingers across the marker toward its right side, the forearm coming in from
       the left: from behind you see a hand lying across the hopper, not a fist pointing at you */
    const gr=new THREE.Vector3().crossVectors(gf,gu).normalize();
    const pL=gu.clone().negate(),fL=gr.clone();
    const wLid=o=>(LR?lid(LR.info.mid,o).lerp(lid(LR.info.rear,o),.6):hop.clone()).addScaledVector(fL,-.62*S2).addScaledVector(gu,.03*k);
    const wShut=o=>(LR?lid(LR.info.rear,o):hop.clone()).addScaledVector(fL,-.62*S2).addScaledVector(gu,.03*k);
    /* the pod's open end: up while carried, down into the hopper while pouring */
    const pr=t<RL.toss?rlSmooth((t-RL.tilt[0])/(RL.tilt[1]-RL.tilt[0])):1;
    const Ld=VUP.clone().multiplyScalar(.85).addScaledVector(Lw,.3).normalize().lerp(gu.clone().multiplyScalar(-.75).addScaledVector(new THREE.Vector3().crossVectors(gf,gu),.62).addScaledVector(gf,.12).normalize(),pr).normalize();/* tipped in from the left, so the pour stays in sight */
    const f1=this.fW.clone().multiplyScalar(.5).addScaledVector(Lw,-.85);f1.addScaledVector(Ld,-f1.dot(Ld)).normalize();
    const p1=new THREE.Vector3().crossVectors(Ld.clone().negate(),f1).normalize();
    const off=f1.clone().multiplyScalar(.045*k).addScaledVector(p1,.036*k).addScaledVector(Ld,.064*k);/* wrist -> pod centre: held round its lower half, the open end well clear of the hand */
    const pouch=_p1.clone().addScaledVector(Lw,.17*k).addScaledVector(this.fW,-.1*k).addScaledVector(VUP,.02*k);
    const cOver=hop.clone().addScaledVector(gu,.17*k).addScaledVector(Lw,.04*k),cPour=hop.clone().addScaledVector(gu,.025*k).addScaledVector(Ld,-(POD_MOUTH+.012)*k);
    const wO=cOver.clone().sub(off),wP=cPour.clone().sub(off),wT=wP.clone().addScaledVector(Lw,.14*k).addScaledVector(VUP,.08*k).addScaledVector(this.fW,-.05*k);
    const T0=RL.lidOpen[0],T1=RL.lidOpen[1],lift=T0+(T1-T0)*.62,Tg=RL.grab,Tt=RL.tilt[0],Tp=RL.pour[0],Te=RL.pour[1]+.02,Tx=RL.toss,C0=RL.lidClose[0],C1=RL.lidClose[1];
    let tg;
    if(t<T0)tg=ky(gL,wLid(0),t/T0);
    else if(t<lift)tg=wLid(open*.55);/* lifting the lid's back edge; past halfway it springs the rest of the way */
    else if(t<Tg){const a=wLid(lidAt(lift)*.55),m=a.clone().lerp(pouch,.5).addScaledVector(Lw,.1*k);const u=(t-lift)/(Tg-lift);tg=u<.5?ky(a,m,u*2):ky(m,pouch,u*2-1);}
    else if(t<Tt-.02){const u=(t-Tg)/(Tt-.02-Tg),m=pouch.clone().lerp(wO,.5).addScaledVector(Lw,.13*k).addScaledVector(this.fW,.05*k);tg=t<Tg+.015?pouch.clone():u<.5?ky(pouch,m,u*2):ky(m,wO,u*2-1);}
    else if(t<Tp)tg=ky(wO,wP,(t-(Tt-.02))/(Tp-(Tt-.02)));
    else if(t<Te)tg=wP.clone().addScaledVector(VUP,Math.sin(t*80)*.007*k).addScaledVector(Lw,Math.sin(t*53)*.004*k);
    else if(t<Tx+.03)tg=ky(wP,wT,(t-Te)/(Tx+.03-Te));
    else if(t<C0)tg=ky(wT,wShut(1),(t-Tx-.03)/(C0-Tx-.03));
    else if(t<C1)tg=wShut(open);/* palm pressing it shut */
    else tg=ky(wShut(0),gL,(t-C1)/(1-C1));
    const poleL=Lw.clone().multiplyScalar(.7).addScaledVector(VUP,-.7).addScaledVector(this.fW,-.2).normalize();
    const gq=B.LeftHand.getWorldQuaternion(new THREE.Quaternion());
    ik2Arm(this.armBind.Left,B.LeftArm,B.LeftForeArm,B.LeftHand,tg,poleL);
    /* the hand's turn: grip -> flat on the lid -> holding the pod -> flat on the lid -> grip */
    basisQuat(hf.f,hf.p,_qa);_qa.invert();
    /* flat on the lid: palm down, fingers between the marker's line and the forearm's, so the wrist does not wring */
    const shL=B.LeftArm.getWorldPosition(new THREE.Vector3()),adL=tg.clone().sub(shL);adL.addScaledVector(pL,-adL.dot(pL)).normalize();
    const fL2=fL.clone().lerp(adL,.2).normalize();
    basisQuat(fL2,pL,_qb);_qb.multiply(_qa).multiply(hf.q);const qLid=_qb.clone();
    basisQuat(f1,p1,_qb);_qb.multiply(_qa).multiply(hf.q);const qPod=_qb.clone();
    const wl=t<C1?rlSmooth(t/T0):1-rlSmooth((t-C1)/(1-C1)),wp=t<Tx?rlSmooth((t-lift)/(Tg-lift)):1-rlSmooth((t-Tx-.01)/(C0-Tx-.01));
    setWorldQuat(B.LeftHand,gq.slerp(qLid,wl).slerp(qPod,wp));
    clampWrist(B.LeftForeArm,B.LeftHand,this.hRest.Left,window.__wrD,rlw*Math.max(wl,wp));
    /* the pod: in the hand from the pouch until it is thrown, then flying off on its own */
    this.leftOpen=!(t>Tg-.02&&t<Tx+.01);/* an open hand on the lid and on the way to the pouch; it closes only round the pod */
    const inHand=t>Tg-.005&&t<Tx,flying=t>=Tx&&this.podFly&&(t-Tx)*RL.T<(gun.userData.fp?.06:.5);/* first person: dropped out of sight, never toward the camera */
    pod.visible=inHand||!!flying;
    if(inHand){B.LeftHand.updateMatrixWorld(true);const hq=B.LeftHand.getWorldQuaternion(new THREE.Quaternion()).multiply(hf.q.clone().invert());
     const Fh=hf.f.clone().applyQuaternion(hq),Ph=hf.p.clone().applyQuaternion(hq),Th=new THREE.Vector3().crossVectors(Ph,Fh).normalize();
     const c=B.LeftHand.getWorldPosition(new THREE.Vector3()).addScaledVector(Fh,.045*k).addScaledVector(Ph,.036*k).addScaledVector(Th,.064*k);
     pod.position.copy(c);pod.scale.setScalar(k);pod.quaternion.setFromUnitVectors(VUP,Th);
     this.podGrip={c,ax:Th,r:POD_R*k,hl:POD_H*k};
     /* thrown just after the pour: keep where it is and how it moves */
     const prev=this.podLast;this.podLast={p:c.clone(),t};
     this.podFly={p:c.clone(),v:(prev&&t>prev.t?c.clone().sub(prev.p).multiplyScalar(1/((t-prev.t)*RL.T)):new THREE.Vector3()).addScaledVector(new THREE.Vector3().crossVectors(gu,gf),.9*k).addScaledVector(gu,-.4*k).addScaledVector(gf,.4*k),q:pod.quaternion.clone()};
    }else if(flying){const F2=this.podFly,a=(t-Tx)*RL.T;pod.position.copy(F2.p).addScaledVector(F2.v,a).addScaledVector(VUP,-4.9*a*a*k);
     pod.quaternion.copy(F2.q).premultiply(_qd.setFromAxisAngle(this.fW,7*a));}
    if(t<Tg)this.podLast=null;
    /* the cap: the thumb flicks it open just before the pour */
    PU.cap.rotation.x=2.2*rlSmooth((t-RL.cap[0])/(RL.cap[1]-RL.cap[0]));
    /* the balls: a nested column, sliding down to the open end once it points down; leaving one at a time */
    const left=nPod-nOut,down=pr>.5?1:0;
    const top=Math.max(0,((left-1)/3|0)),slide=down*(Math.max(0,(RL.N/3-1-top))*.0141+.004);
    this.podShift=this.podShift===undefined?slide:this.podShift+(slide-this.podShift)*(1-Math.exp(-dt*25));
    if(pod.visible)podBalls(pod,inHand?left:0,this.podShift);
    /* the falling balls: out of the open end, straight down into the hopper */
    const st2=PU.stream;let ns=0;
    if(inHand&&nOut>0){const mouth=pod.position.clone().addScaledVector(Ld,POD_MOUTH*k),fallS=RL.fall*RL.T;_bs.setScalar(k);
     for(let i=Math.max(0,nOut-8);i<nOut;i++){const a=(t-launchT(i))*RL.T;if(a<0||a>fallS)continue;
      _bp.copy(mouth).addScaledVector(Ld,.3*a*k).addScaledVector(gu,-4.9*a*a*k).addScaledVector(Lw,((i*37)%7-3)*.0012*k);st2.setMatrixAt(ns++,_bm4.compose(_bp,_bq0,_bs));}}
    st2.count=ns;if(ns)st2.instanceMatrix.needsUpdate=true;
   }else{this.leftOpen=false;pod.visible=false;PU.stream.count=0;this.podFly=null;this.podLast=null;this.podShift=undefined;if(gun&&gun.userData.lid)setLid(gun.userData.lid,0,0);}
   if(ro>.001){
    /* out: the left hand leaves the foregrip and rises open (then comes down at the side once off the field), blended by ro */
    const gl=reach(B.LeftArm,B.LeftForeArm,B.LeftHand,GRIP_L,-1,'Left',F.clone().addScaledVector(U,lfT).addScaledVector(Rr,lSd),null,false);
    const shL=B.LeftArm.getWorldPosition(new THREE.Vector3()),hf=this.hf.Left;
    const upT=shL.clone().addScaledVector(VUP,.53*k).addScaledVector(Lw,.12*k).addScaledVector(this.fW,.06*k);
    const dnT=shL.clone().addScaledVector(VUP,-.5*k).addScaledVector(Lw,.08*k).addScaledVector(this.fW,.02*k);
    /* raised -> lowered along an arc out to the side (arm length kept), never straight through the shoulder where the elbow would flip */
    const vU=upT.clone().sub(shL),vD=dnT.clone().sub(shL),lA=lerp(vU.length(),vD.length(),this.arr),dS=Lw.clone().addScaledVector(this.fW,.3).normalize();
    const sl2=(a,b,t)=>{const qa=new THREE.Quaternion().setFromUnitVectors(a,b);return a.clone().applyQuaternion(new THREE.Quaternion().slerp(qa,t));};
    const dA=this.arr<.5?sl2(vU.normalize(),dS,smooth(this.arr*2)):sl2(dS,vD.normalize(),smooth((this.arr-.5)*2));
    const tgtL=gl.g.clone().lerp(shL.clone().addScaledVector(dA,lA),rs);
    const poleL=gl.pole.clone().lerp(this.fW.clone().multiplyScalar(-1).addScaledVector(Lw,.5).normalize(),rs).normalize();
    ik2Arm(this.armBind.Left,B.LeftArm,B.LeftForeArm,B.LeftHand,tgtL,poleL);
    const hq=fv=>{const f1=fv.clone().addScaledVector(this.fW,.05).normalize(),p1=this.fW.clone();p1.addScaledVector(f1,-p1.dot(f1)).normalize();
     const qa=new THREE.Quaternion(),qb=new THREE.Quaternion();basisQuat(hf.f,hf.p,qa);basisQuat(f1,p1,qb);qa.invert();return qb.multiply(qa).multiply(hf.q);};
    _qb.copy(hq(dA));/* the open hand follows the arm along the same arc: raised -> lowered without a flip */
    setWorldQuat(B.LeftHand,gl.q.clone().slerp(_qb,rs));
   }
   /* fingers close one joint at a time and stop when they touch the grip; right index stays straight off the trigger unless aiming */
   if(GCELL&&st.fing!==false){/* the grip is solved every 6th frame and reused in between (the hand does not move on the grip), unless reloading / one hand off */
    const HC=cellsOf(gun),fkey=(gun.userData.model||'')+'|'+(a>.5?1:0)+'|'+HC.m.size,canC=rlw<.01&&ro<.01&&!this.podGrip;this.fcN=(this.fcN||0)+1;
    if(!window.__noFC&&canC&&this.fc&&this.fc.key===fkey&&this.fcN%6){for(const c of this.fc.q)c[0].quaternion.copy(c[1]);}else{const sc=gun.scale.x,e=_gi.elements,rr=.009*k/sc,tp=new THREE.Vector3();
    const PG=this.podGrip,_pv=new THREE.Vector3(),fr=.009*k;
    const inPod=p=>{_pv.copy(p).sub(PG.c);const h=_pv.dot(PG.ax);if(Math.abs(h)>PG.hl)return false;_pv.addScaledVector(PG.ax,-h);return _pv.length()<PG.r+fr;};
    let noGd=0;/* the lower fingers of the right hand close under the trigger guard: it does not stop them */
    const inG=p=>{const lz=e[2]*p.x+e[6]*p.y+e[10]*p.z+e[14],ly=e[1]*p.x+e[5]*p.y+e[9]*p.z+e[13];return (PG&&inPod(p))||inGun(e[0]*p.x+e[4]*p.y+e[8]*p.z+e[12],ly,lz,rr,HC,noGd);};
    const pa=new THREE.Vector3(),pb=new THREE.Vector3(),pm=new THREE.Vector3();
    /* contact points from this joint to the fingertip: the middle of every segment and every joint after it, tip included */
    const touchN=chain=>{let n=0;for(let i=0;i+1<chain.length;i++){chain[i].getWorldPosition(pa);chain[i+1].getWorldPosition(pb);pm.copy(pa).add(pb).multiplyScalar(.5);if(inG(pm))n++;if(inG(pb))n++;}return n;};
    const MAXA=[1.5,1.7,1.3];
    /* one bone of a finger turned so that it points at a place on the marker (in the marker's frame) */
    const RO=RHM[gun.userData.model]||RH0,aimF=(sd,n,j,x,y,z)=>{const b=B2(sd,n,j),c=b&&b.children.find(q=>q.position);if(!c)return;b.getWorldPosition(pa);c.getWorldPosition(pb).sub(pa).normalize();gun.localToWorld(pm.set(x,y,z)).sub(pa).normalize();_qd.setFromUnitVectors(pb,pm);b.getWorldQuaternion(_qb);setWorldQuat(b,_qd.multiply(_qb));},
     B2=(sd,n,j)=>{const q=NAME2K[sd+'Hand'+n+j];return q===undefined?null:this.bones[q];},
     /* a finger laid round the grip: every joint goes to the last place on the path that its bone still reaches */
     /* the same round a pump held from below: up its right side and over its top edge (the path lies across the marker) */
     GU=st.gripL&&st.gripL[5]?st.gripL:null,UW=.0325,wrapU=n=>{const c=GU[1],h=GU[6],X=UW+.0095,P=[[X+.004,c-h-.02],[X,c-h+.006],[X,c+h-.004],[X-.003,c+h+.004],[X-.011,c+h+.0085],[-.01,c+h+.0085]];let from=0;for(let j=1;j<4;j++){const b=B2('Left',n,j),k0=b&&b.children.find(q=>q.position);if(!k0)return;const o=b.getWorldPosition(new THREE.Vector3()).applyMatrix4(_gi),e=k0.getWorldPosition(tp).applyMatrix4(_gi).distanceTo(o),z=o.z-.004;
       let bx=null,by=0,bi=from;for(let i=Math.floor(from);i+1<P.length;i++)for(let q=i===Math.floor(from)?from-i:0;q<1;q+=.05){const x=P[i][0]+(P[i+1][0]-P[i][0])*q,y=P[i][1]+(P[i+1][1]-P[i][1])*q;if(Math.hypot(x-o.x,y-o.y,z-o.z)<=e){bx=x;by=y;bi=i+q;}}
       if(bx===null){const q=P[Math.min(P.length-1,Math.floor(from)+1)];bx=q[0];by=q[1];}aimF('Left',n,j,bx,by,z);from=bi;}},
     LO=!GU&&!window.__noLH?LHM[gun.userData.model]:null,wrapF=(n,y,sd='Right')=>{const P=sd==='Left'?gripPath(HC,y,(LO[0]+LO[1])/2,.0098,true):gripPath(HC,y,.09+RO[0],.0098);let from=0;for(let j=1;j<4;j++){const b=B2(sd,n,j),c=b&&b.children.find(q=>q.position);if(!c)return;const o=b.getWorldPosition(new THREE.Vector3()).applyMatrix4(_gi),e=c.getWorldPosition(tp).applyMatrix4(_gi).distanceTo(o);
       let bx=null,bz=0,bi=from;for(let i=Math.floor(from);i+1<P.length;i++)for(let q=i===Math.floor(from)?from-i:0;q<1;q+=.1){const x=P[i][0]+(P[i+1][0]-P[i][0])*q,z=P[i][1]+(P[i+1][1]-P[i][1])*q;if(Math.hypot(x-o.x,y-o.y,z-o.z)<=e){bx=x;bz=z;bi=i+q;}}
       if(bx===null){const q=P[Math.min(P.length-1,Math.floor(from)+1)];bx=q[0];bz=q[1];}aimF(sd,n,j,bx,y,bz);from=bi;}};
    for(const f of this.fingers){
     if(f.sd==='Left'&&ro>.5)continue;
     if(f.sd==='Left'&&this.leftOpen&&rlw>.3){_qd.setFromAxisAngle(f.ax,[.2,.25,.15][f.j]);f.b.quaternion.multiply(_qd);continue;}
     noGd=f.sd==='Right'?503+Math.round(RO[0]/HC.cs):0;
     if(f.sd==='Right'&&f.idx){/* the index: on the trigger, or straight along the guard */
      if(a<.5){f.b.getWorldPosition(tp).applyMatrix4(_gi);const D=[[0,.2,-1],[-.12,.16,-1],[-.25,.1,-1]][f.j];aimF('Right','Index',f.j+1,tp.x+D[0],tp.y+D[1],tp.z+D[2]);}
      else{const T=[[RO[3]+.012,-.110,.031+RO[0]],[.021,-.107,.005+RO[1]],[-.008,-.106,-.012+RO[1]]][f.j];aimF('Right','Index',f.j+1,T[0],T[1],T[2]);}
      continue;}
     if(f.sd==='Left'&&LO&&!PG&&rlw<.3){if(!f.j){const n=f.b.name.replace(/^.*Hand/,'').slice(0,-1);wrapF(n,LO[2]+({Index:.024,Middle:0,Ring:-.021,Pinky:-.040}[n]||0),'Left');}continue;}
     if(f.sd==='Left'&&GU&&!PG&&rlw<.3){if(!f.j)wrapU(f.b.name.replace(/^.*Hand/,'').slice(0,-1));continue;}
     if(f.sd==='Right'){if(!f.j){const n=f.b.name.replace(/^.*Hand/,'').slice(0,-1);wrapF(n,{Middle:-.151,Ring:-.172,Pinky:-.192}[n]||-.17);}continue;}
     const chain=[f.b];{let b=f.b;while(b.children&&b.children.length){b=b.children.find(c=>c.position)||null;if(!b)break;chain.push(b);}}
     if(chain.length<2)continue;
     /* bend in small steps; stop at the step before any point (segment middle, joint or tip) newly touches the grip */
     let n0=touchN(chain);
     /* already touching before bending (hand a little off the grip): straighten the joint slightly until clear */
     if(n0>0){let back=0;while(back<(f.sd==='Right'?.9:.4)&&n0>0){_qd.setFromAxisAngle(f.ax,-.08);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);back+=.08;n0=touchN(chain);}
      if(n0>0){_qd.setFromAxisAngle(f.ax,back);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);n0=touchN(chain);}}
     let ang=0,prev=n0,done=false;const st0=.08;
     while(ang<MAXA[f.j]){_qd.setFromAxisAngle(f.ax,st0);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);ang+=st0;
      const now=touchN(chain);if(now>prev){_qd.setFromAxisAngle(f.ax,-st0);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);done=true;break;}prev=now;}
     /* it started inside and never came clear: fall back to a plain grip bend */
     if(!done&&n0>0&&prev>=n0){_qd.setFromAxisAngle(f.ax,[.95,1.15,.8][f.j]-ang);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);}
    }
    noGd=0;
    /* thumb root (fixed to the palm) inside the grip? widen that hand's palm gap a little next frame */
    this.tpad=this.tpad||{Left:0,Right:0};
    for(const sd of ['Left']){const kt=NAME2K[sd+'HandThumb1'];if(kt===undefined)continue;const tp1=this.bones[kt].getWorldPosition(new THREE.Vector3());
     const l=tp1.applyMatrix4(_gi),hw=gripHalf(sd==='Left'?GRIP_L:GRIP_R,HC),need=(hw+.009*k/sc)-Math.abs(l.x);
     this.tpad[sd]=Math.min(.02*k,Math.max(0,this.tpad[sd]+need*sc*.5));}
    /* thumbs: first swing back out of the grip, then wrap round the far (left) side of the grip, stopping at contact */
    for(const f of this.thumbs){
     if(f.sd==='Left'&&ro>.5)continue;
     if(f.sd==='Left'&&this.leftOpen&&rlw>.3)continue;
     if(f.sd==='Left'&&LO&&!PG&&rlw<.3){const T=[[-.005,LO[2]+.035,LO[1]+.015],[LO[3]+.006,LO[2]+.036,LO[1]+.006],[LO[3]+.011,LO[2]+.034,LO[1]-.02]][f.j];aimF('Left','Thumb',f.j+1,T[0],T[1],T[2]);continue;}/* round the back of the front grip */
     if(f.sd==='Left'&&GU&&!PG&&rlw<.3){const T=[[-UW-.012,GU[1]-.004,GU[2]-.030],[-UW-.011,GU[1]+.010,GU[2]-.060],[-UW-.010,GU[1]+.013,GU[2]-.095]][f.j];aimF('Left','Thumb',f.j+1,T[0],T[1],T[2]);continue;}/* the thumb along the other side of the pump */
     if(f.sd==='Right'){const T=[[-.004,-.086,RO[2]+.016],[-RO[3]-.012,-.080,RO[2]-.008],[-RO[3]-.010,-.083,RO[2]-.036]][f.j];aimF('Right','Thumb',f.j+1,T[0],T[1],T[2]);continue;}/* round the back of the grip, along its left side */
     const chain=[f.b];{let b=f.b;while(b.children&&b.children.length){b=b.children.find(c=>c.position)||null;if(!b)break;chain.push(b);}}
     if(chain.length<2)continue;
     let n0=touchN(chain),back=0;
     while(n0>0&&back<.9){_qd.setFromAxisAngle(f.ax,-.06);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);back+=.06;n0=touchN(chain);}
     let ang=0,prev=n0;const st0=.06,MX=[.9,1.1,1.1][f.j];
     while(ang<MX+back){_qd.setFromAxisAngle(f.ax,st0);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);ang+=st0;
      const now=touchN(chain);if(now>prev){_qd.setFromAxisAngle(f.ax,-st0);f.b.quaternion.multiply(_qd);f.b.updateMatrixWorld(true);break;}prev=now;}
    }
    this.fc=canC?{key:fkey,q:this.fingers.concat(this.thumbs).map(f=>[f.b,f.b.quaternion.clone()])}:null;}}
   /* changing hands: the front hand comes back beside the trigger hand */
   if(swp>.001&&ro<.001&&!(rlw>.001)){const h=B.LeftHand,p0=h.getWorldPosition(new THREE.Vector3()),q0=h.getWorldQuaternion(new THREE.Quaternion()),t=gun.localToWorld(new THREE.Vector3(-.058,-.128,.095)).lerp(p0,1-swp);
    ik2Arm(this.armBind.Left,B.LeftArm,B.LeftForeArm,h,t,U.clone().multiplyScalar(-TUNE.lDown).addScaledVector(Rr,-TUNE.lPole).normalize());setWorldQuat(h,q0);}
  }else if(d>.001){
   /* fallen forward: the arms go out beside the head (as if bracing the fall), the face turns to one side */
   const C=this.chestFrame();
   const lw=smooth((d-.4)/.25);
   if(lw>0){
    [['Right',1],['Left',-1]].forEach(([sd,s])=>{
     const tg=C.P.clone().addScaledVector(C.U,(s>0?.3:.2)*k).addScaledVector(C.R,s*(s>0?.4:.46)*k).addScaledVector(C.F,.1*k);
     const hpos=B[sd+'Hand'].getWorldPosition(new THREE.Vector3()).lerp(tg,lw);
     pole.copy(C.R).multiplyScalar(s).addScaledVector(C.F,.15).addScaledVector(C.U,-.4).normalize();/* elbows out to the side, resting on the floor */
     ik2(B[sd+'Arm'],B[sd+'ForeArm'],B[sd+'Hand'],hpos,pole);
    });
    const hw=smooth((d-.5)/.4);if(hw>0){B.Head.getWorldQuaternion(_qb);_qd.setFromAxisAngle(C.U,1.15*hw);_qb.premultiply(_qd);setWorldQuat(B.Head,_qb);}
   }
  }
  /* ----- fall, part 2: the body goes forward onto its front around the hips while the legs straighten; no sliding ----- */
  if(d>.001){
   const H0=B.Hips.getWorldPosition(new THREE.Vector3()),pl0=pl.position.clone();
   pl.rotation.set(ly*Math.PI/2*.97,this.yaw0+this.byaw,0);pl.updateMatrixWorld(true);/* forward onto the front (it used to tip the straight body sideways like a plank) */
   const H1=B.Hips.getWorldPosition(new THREE.Vector3());
   pl.position.x+=H0.x-H1.x;pl.position.z+=H0.z-H1.z;pl.updateMatrixWorld(true);
   const mn=this.lowestY();pl.position.y-=mn;pl.updateMatrixWorld(true);
   /* while still kneeling with the gun in hand, the gun moves with the body */
   if(gunHeld&&ly<.001){gun.position.add(pl.position.clone().sub(pl0));gun.updateMatrixWorld(true);}
  }
  /* ----- the dropped gun: leaves the hands, falls for 0.4 s with one bounce ----- */
  if(st.gun&&gun){
   if(d>=.45&&deadOn){
    if(!this.drop){this.drop={t:0,p:gun.position.clone(),q:gun.quaternion.clone()};
     const tp=this.drop.p.clone().addScaledVector(this.fW,.12*k);tp.y=.1*st.gunS;this.drop.tp=tp;
     const mm=new THREE.Matrix4();mm.lookAt(new THREE.Vector3(),Lw.clone().addScaledVector(this.fW,.4).normalize(),this.fW.clone().multiplyScalar(-1));this.drop.tq=new THREE.Quaternion().setFromRotationMatrix(mm);}
    const D=this.drop;D.t=Math.min(.4,D.t+dt);
    const u=Math.min(1,D.t/.3);gun.visible=true;gun.scale.setScalar(st.gunS);
    gun.position.copy(D.p).lerp(D.tp,u);gun.position.y=D.t<.3?lerp(D.p.y,D.tp.y,u*u):D.tp.y+.05*k*Math.sin(Math.PI*(D.t-.3)/.1);
    gun.quaternion.copy(D.q).slerp(D.tq,smooth(u));gun.updateMatrixWorld(true);
   }else if(!deadOn||d<.45)this.drop=null;
  }
  /* ----- anti-twitch: finger and thumb grips are smoothed over time (they no longer flick between two answers), and any spine or arm
     joint that would turn faster than 900 degrees a second (a one-frame snap) is eased over a few frames instead ----- */
  if(!st.raw){
   const kf=1-Math.exp(-dt*25);if(!this.fsQ)this.fsQ=new Map();
   for(const f of this.fingers.concat(this.thumbs||[])){const pq=this.fsQ.get(f.b);if(pq&&gunHeld)f.b.quaternion.copy(pq.slerp(f.b.quaternion,kf));this.fsQ.set(f.b,f.b.quaternion.clone());}
   if(!this.limB)this.limB=['Spine','Spine1','Spine2','Neck','Head','LeftArm','LeftForeArm','LeftHand','RightArm','RightForeArm','RightHand']/* legs are left out: the floor is set after the legs, and easing them here would lift the feet off it */.map(n=>B[n]).filter(Boolean);
   if(!this.limQ)this.limQ=new Map();
   const mx=900*D2R*Math.max(dt,1e-4);
   for(const b of this.limB){const pq=this.limQ.get(b);if(pq){const ang=2*Math.acos(Math.min(1,Math.abs(pq.dot(b.quaternion))));if(ang>mx)b.quaternion.copy(pq.clone().slerp(b.quaternion,mx/ang));}this.limQ.set(b,b.quaternion.clone());}
   B.Hips.updateMatrixWorld(true);
  }else{this.limQ=null;this.fsQ=null;}
  /* out: the raised left hand is an open palm (it was the walk clip's half-closed fist); lowered at the sideline it relaxes a little */
  {const wo=st.raw?0:smooth(this.out*2)*(1-.55*(this.arr||0))*(d<.01?1:0);if(wo>.001)for(const f of this.fingers.concat(this.thumbs||[])){if(f.sd!=='Left')continue;const q0=this.fbind.get(f.b);if(q0)f.b.quaternion.slerp(q0,wo);if(f.j!==undefined&&this.fingers.includes(f)){_qd.setFromAxisAngle(f.ax,-TUNE.palmOpen[f.j]*wo);f.b.quaternion.multiply(_qd);}}/* the model's rest hand is half closed: open the fingers a bit further */
   if(wo>.001)B.LeftHand.updateMatrixWorld(true);}
  /* slide: once arms and gun are posed, set the body on the floor again (the earlier pass could be held up by an arm still hanging from the run pose) */
  if((sl>.001||(!this.plSoff&&this.postSl>.1))&&d<.001){const mn=sl>.001?this.lowestY():0,dy=mn<0?mn:mn*Math.min(1,Math.max(sl,TUNE.slRef?this.wk:0)*3),tgt=pl.position.y-dy;/* also eased for a moment after the slide, into the normal standing height */
   /* the body height follows the floor contact smoothly (no one-frame drops or pops when a different body part becomes the lowest) */
   if(this.plS===undefined||this.plSoff)this.plS=tgt;const kk=1-Math.exp(-dt*(tgt>this.plS?TUNE.flUp:TUNE.flDn));this.plS+=(tgt-this.plS)*kk;this.plSoff=false;
   const dd=this.plS-pl.position.y;if(Math.abs(dd)>1e-5){pl.position.y=this.plS;pl.updateMatrixWorld(true);if(gunHeld&&this.gun){this.gun.position.y+=dd;this.gun.updateMatrixWorld(true);}}}else this.plSoff=true;
  /* last word on the floor: the aim bend and the arm passes come after the sole contact above and can tip a foot a little
     under the floor; lift the whole body (and the marker it holds) back out */
  if(d<.001&&sl<.001&&this.sole.ns){pl.updateMatrixWorld(true);const mn=this.lowestY(this.sole);if(mn<-.002){pl.position.y-=mn;pl.updateMatrixWorld(true);if(gunHeld&&this.gun){this.gun.position.y-=mn;this.gun.updateMatrixWorld(true);}}}
  /* hit box top = top of the head in this pose */
  this.hitTop=B.Head.getWorldPosition(new THREE.Vector3()).y+(this.H-this.headY0*S);
 }
 dispose(){this.skel.dispose();}
 /* the body has just been turned over (the marker went to the other hand): the stride goes on with the leg that is there now, so the steps do not jump */
 over(){this.t1=(this.t1+CLIPS.walk.dur/2)%CLIPS.walk.dur;this.t2=(this.t2+CLIPS.run.dur/2)%CLIPS.run.dur;if(this.fl){this.fl.reverse();for(const F of this.fl){F.o.x*=-1;if(F.L)F.L.x*=-1;F.nw=0;}}}
 /* The reload as the player himself sees it. His body is out of sight, so the left arm gets a shoulder of its own, low at the left edge of
    the view: the forearm comes up out of the corner of the picture and the wrist stays straight. The hand's stations are given on the
    marker (lid, feed opening) and in the view (belt); between them it swings out round the marker, never through it. */
 fpReload(st,cam,dt,root){
  const B=this.B,gun=this.gun,t=st.rl,pod=this.pod,PU=pod.userData,hf=this.hf.Left,V3=THREE.Vector3,W=window.__fpH||FPH,k=1;
  const ce=cam.matrixWorld.elements,X=new V3(ce[0],ce[1],ce[2]),Y=new V3(ce[4],ce[5],ce[6]),Z=new V3(ce[8],ce[9],ce[10]),O=new V3(ce[12],ce[13],ce[14]);
  const vw=a=>new V3().addScaledVector(X,a[0]).addScaledVector(Y,a[1]).addScaledVector(Z,a[2]),at=a=>vw(a).add(O);
  const gr=new V3(1,0,0).applyQuaternion(gun.quaternion),gu=new V3(0,1,0).applyQuaternion(gun.quaternion),gf=new V3(0,0,-1).applyQuaternion(gun.quaternion),gn=a=>new V3().addScaledVector(gr,a[0]).addScaledVector(gu,a[1]).addScaledVector(gf,a[2]);
  const cl=u=>u<0?0:u>1?1:u,sm=rlSmooth;
  if(!this.lap0){this.lap0=B.LeftArm.position.clone();this.lfp0=B.LeftForeArm.position.clone();this.upL=B.LeftArm.getWorldPosition(new V3()).distanceTo(B.LeftForeArm.getWorldPosition(new V3()));}
  /* where the arm is on the marker's foregrip: every way starts and ends there */
  const s0=B.LeftArm.getWorldPosition(new V3()),e0=B.LeftForeArm.getWorldPosition(new V3()),h0=B.LeftHand.getWorldPosition(new V3()),q0=B.LeftHand.getWorldQuaternion(new THREE.Quaternion());
  const LR=prepLid(gun,PU.ballMat),open=lidAt(t),lid=(p,o)=>LR?lidPoint(LR,p,o,gun,new V3()):gun.localToWorld(new V3(0,.25,0));
  const frac=st.rlFrac||0,nPod=podCount(frac),nOut=ballsOut(t,nPod),hole=lid(LR&&LR.info.mid,0);
  /* a hand's stand: fingers f, palm n (made square to f); wrist = the point it works on, less that point's place in the hand (along f, n, thumb side) */
  const stand=(P,f,n,o)=>{f=f.clone().normalize();n=n.clone().addScaledVector(f,-n.dot(f)).normalize();const th=new V3().crossVectors(n,f),q=new THREE.Quaternion();basisQuat(hf.f,hf.p,_qa);_qa.invert();basisQuat(f,n,q);q.multiply(_qa).multiply(hf.q);
   return {p:P.clone().addScaledVector(f,-o[0]).addScaledVector(n,-o[1]).addScaledVector(th,-o[2]),q};};
  const PO=[.045,.036,.064+POD_MOUTH];/* the pod's open end in the hand */
  /* the stations */
  const lf=gn(W.lf),ln=gn(W.ln),side=(W.side&&W.side[gun.userData.model])||0,lidS=o=>{const a=lid(LR&&LR.info.mid,o),b=lid(LR&&LR.info.rear,o).sub(a),r=b.length();return stand(a.addScaledVector(b,W.rim[1]).addScaledVector(gr,-W.rim[0]*r-side),lf,ln,W.tip);};/* the thumb at the lid's back left edge, the hand along the hopper's side */
  const belt=stand(at(W.belt),vw(W.cf),vw(W.cn),[0,0,0]);
  const carry=stand(hole.clone().add(vw(W.co)),vw(W.cf),vw(W.cn),PO);
  const pf=vw(W.pf),pt=vw(W.pt);pt.addScaledVector(pf.normalize(),-pt.dot(pf)).normalize();const pn=new V3().crossVectors(pf,pt);
  const pour=stand(hole.clone().add(gn(W.po)),pf,pn,PO);
  if(t>RL.pour[0]&&t<RL.pour[1]+.006){const a=Math.sin(t*80);pour.p.addScaledVector(pt,a*.006).addScaledVector(X,Math.sin(t*53)*.003);}
  const toss=stand(hole.clone().add(vw(W.to)),vw(W.cf),vw(W.cn),PO);toss.q.slerp(pour.q,.55);toss.p.copy(pour.p).add(vw(W.to));
  const G={p:h0,q:q0},[T0,T1]=RL.lidOpen,[C0,C1]=RL.lidClose,Tf=T0+(T1-T0)*.55,of=lidAt(Tf),Tg=RL.grab,Tx=RL.toss,Te=RL.pour[1]+.006;
  /* from, to, start, end, swing out (view: x, y, z) */
  const go=(a,b,u,out)=>{u=sm(u);const p=a.p.clone().lerp(b.p,u);if(out)p.add(vw(out).multiplyScalar(4*u*(1-u)));return {p,q:a.q.clone().slerp(b.q,u)};};
  let H;
  if(t<T0)H=go(G,lidS(0),t/T0,W.o1);
  else if(t<Tf)H=lidS(open);
  else if(t<Tg)H=go(lidS(of),belt,(t-Tf)/(Tg-Tf-.03),W.o2);
  else if(t<Tg+.015)H=belt;
  else if(t<RL.tilt[0])H=go(belt,carry,(t-Tg-.015)/(RL.tilt[0]-.03-Tg-.015),W.o3);
  else if(t<RL.pour[0])H=go(carry,pour,(t-RL.tilt[0])/(RL.pour[0]-RL.tilt[0]),W.o4);
  else if(t<Te)H=pour;
  else if(t<Tx)H=go(pour,toss,(t-Te)/(Tx-Te));
  else if(t<C0)H=go(toss,lidS(1),(t-Tx)/(C0-Tx),W.o5);
  else if(t<C1+.012)H=lidS(open);
  else H=go(lidS(0),G,(t-C1-.012)/(1-C1-.012),W.o6);
  /* the arm: its own shoulder fades in and out while the hand leaves and comes back */
  const w=sm(t/W.wi)*sm((1-t)/W.wo),sh=s0.clone().lerp(at(W.sh),w),pole=e0.clone().sub(s0).addScaledVector(h0.clone().sub(s0),-.5).normalize().lerp(vw(W.pole).normalize(),w).normalize();
  const c0=TUNE.clvK,c1=TUNE.protMax,wo=t>Tg&&t<Tx?PO:W.tip,tq=hf.q.clone().invert(),spot=(p,q)=>{const h=q.clone().multiply(tq),f=hf.f.clone().applyQuaternion(h),n=hf.p.clone().applyQuaternion(h);return p.clone().addScaledVector(f,wo[0]).addScaledVector(n,wo[1]).addScaledVector(new V3().crossVectors(n,f),wo[2]);};
  TUNE.clvK=0;TUNE.protMax=0;const want=spot(H.p,H.q),goal=H.p.clone();setWorldPos(B.LeftArm,sh);
  /* the upper arm (never in the picture) is as long as it takes: the elbow stays almost straight and out of sight */
  const L2=B.LeftHand.position.length()/this.lfp0.length()*this.upL,Lw=Math.max(this.upL,goal.distanceTo(sh)*W.bend-L2);B.LeftForeArm.position.copy(this.lfp0).multiplyScalar(1+(Math.min(2.2,Lw/this.upL)-1)*w);B.LeftArm.updateMatrixWorld(true);
  for(let it=0;it<3;it++){ik2Arm(this.armBind.Left,B.LeftArm,B.LeftForeArm,B.LeftHand,goal,pole);setWorldQuat(B.LeftHand,H.q);clampWrist(B.LeftForeArm,B.LeftHand,this.hRest.Left,window.__wrD,w);
   const er=want.clone().sub(spot(B.LeftHand.getWorldPosition(new V3()),B.LeftHand.getWorldQuaternion(new THREE.Quaternion())));if(window.__fpD)window.__fpD.push([+t.toFixed(3),it,+er.length().toFixed(4),+sh.distanceTo(goal).toFixed(3)]);if(er.length()<.002)break;goal.addScaledVector(er,w);}
  TUNE.clvK=c0;TUNE.protMax=c1;
  /* the forearm's roll goes on into the upper arm, so the sleeve is not wrung at the elbow */
  {const ab=this.armBind.Left,lq0=ab.a.q.clone().invert().multiply(ab.b.q),ax=_wf.copy(B.LeftHand.position).normalize(),r=lq0.invert().multiply(B.LeftForeArm.quaternion),tw=2*Math.atan2(r.x*ax.x+r.y*ax.y+r.z*ax.z,r.w),a=Math.atan2(Math.sin(tw),Math.cos(tw))*w,fq=B.LeftForeArm.getWorldQuaternion(new THREE.Quaternion());
   B.LeftArm.quaternion.multiply(_qd.setFromAxisAngle(_wa.copy(B.LeftForeArm.position).normalize(),a));B.LeftArm.updateMatrixWorld(true);setWorldQuat(B.LeftForeArm,fq);if(window.__fpD)window.__twl=[tw,a];}
  /* the pod in the hand; thrown aside when it is empty */
  const inHand=t>Tg-.005&&t<Tx,flying=t>=Tx&&this.podFly&&(t-Tx)*RL.T<.5;pod.visible=inHand||!!flying;
  const RI=_im.copy(root.matrixWorld).invert().clone(),rq=root.getWorldQuaternion(new THREE.Quaternion()).invert();/* the pod and the falling balls hang on the arms' own root */
  const hq=B.LeftHand.getWorldQuaternion(new THREE.Quaternion()).multiply(hf.q.clone().invert()),Fh=hf.f.clone().applyQuaternion(hq),Ph=hf.p.clone().applyQuaternion(hq),Th=new V3().crossVectors(Ph,Fh).normalize(),hp=B.LeftHand.getWorldPosition(new V3());
  const c=hp.clone().addScaledVector(Fh,PO[0]).addScaledVector(Ph,PO[1]).addScaledVector(Th,.064);
  if(inHand){pod.position.copy(c);pod.scale.setScalar(k);
   /* its cap hinges on the side of the thumb's back, so it lies back along the tube and not across the opening */
   const hz=Ph.clone().multiplyScalar(-W.hz[0]).addScaledVector(Fh,W.hz[1]).normalize(),hx=new V3().crossVectors(Th,hz);_bm.makeBasis(hx,Th,hz);pod.quaternion.setFromRotationMatrix(_bm);
   this.podFly={p:c.clone(),q:pod.quaternion.clone(),v:vw(W.tv)};
  }else if(flying){const F2=this.podFly,a=(t-Tx)*RL.T;pod.position.copy(F2.p).addScaledVector(F2.v,a).addScaledVector(VUP,-4.9*a*a);pod.quaternion.copy(F2.q).premultiply(_qd.setFromAxisAngle(Z,5.5*a));}
  const podP=pod.position.clone();if(pod.visible){pod.position.applyMatrix4(RI);pod.quaternion.premultiply(rq);}
  PU.cap.rotation.x=2.35*sm((t-RL.cap[0])/(RL.cap[1]-RL.cap[0]));
  {const Ld=Th,down=cl((-Ld.y)*3),left=nPod-nOut,top=Math.max(0,((left-1)/3|0)),slide=(down>.5?1:0)*(Math.max(0,(RL.N/3-1-top))*.0141+.004);
   this.podShift=this.podShift===undefined?slide:this.podShift+(slide-this.podShift)*(1-Math.exp(-dt*25));if(pod.visible)podBalls(pod,inHand?left:0,this.podShift);
   const st2=PU.stream;let ns=0;
   if(inHand&&nOut>0){const mouth=podP.clone().addScaledVector(Ld,POD_MOUTH),fs=RL.fall*RL.T,into=hole.clone().addScaledVector(gu,-.03);_bs.setScalar(1);
    for(let i=Math.max(0,nOut-8);i<nOut;i++){const a=(t-launchT(i))*RL.T;if(a<0||a>fs)continue;const u=a/fs;_bp.copy(mouth).lerp(into,u).addScaledVector(Ld,.02*4*u*(1-u)).addScaledVector(X,((i*37)%7-3)*.0012).applyMatrix4(RI);st2.setMatrixAt(ns++,_bm4.compose(_bp,_bq0,_bs));}}
   st2.count=ns;if(ns)st2.instanceMatrix.needsUpdate=true;}
  /* the fingers: round the pod (solved once), half bent with the thumb out at the lid, loose in between, the grip as the body has it */
  const mine=this.lf||(this.lf={f:this.fingers.filter(f=>f.sd==='Left'),t:this.thumbs.filter(f=>f.sd==='Left')});
  if(inHand&&!this.podQ){this.podQ=new Map();const inP=p=>{_p3.copy(p).sub(c);const h=_p3.dot(Th);if(Math.abs(h)>POD_H)return false;_p3.addScaledVector(Th,-h);return _p3.length()<POD_R+.0085;},pa=new V3(),pb=new V3(),pm=new V3();
   for(const [L,MX] of [[mine.f,[1.5,1.7,1.3]],[mine.t,[.9,1.1,1.1]]])for(const f of L){f.b.quaternion.copy(this.fbind.get(f.b));f.b.updateMatrixWorld(true);}
   for(const [L,MX] of [[mine.f,[1.5,1.7,1.3]],[mine.t,[.9,1.1,1.1]]])for(const f of L){const ch=[f.b];for(let b=f.b;b.children&&b.children.length;){b=b.children.find(q=>q.position);if(!b)break;ch.push(b);}
    const hit=()=>{let n=0;for(let i=0;i+1<ch.length;i++){ch[i].getWorldPosition(pa);ch[i+1].getWorldPosition(pb);pm.copy(pa).add(pb).multiplyScalar(.5);if(inP(pm))n++;if(inP(pb))n++;}return n;};
    const turn=a=>{f.b.quaternion.multiply(_qd.setFromAxisAngle(f.ax,a));f.b.updateMatrixWorld(true);};
    let n0=hit(),bk=0;while(n0>0&&bk<.9){turn(-.06);bk+=.06;n0=hit();}
    let g=0,pv=n0;while(g<MX[f.j]+bk){turn(.06);g+=.06;const n=hit();if(n>pv){turn(-.06);break;}pv=n;}
    this.podQ.set(f.b,f.b.quaternion.clone());}}
  const ps=t<.05?0:t<T1?1:t<Tg-.03?2:t<Tx?3:t<C0-.035?2:t<C1+.02?1:t<.97?2:0,A=[null,W.f1,W.f2],ks=1-Math.exp(-dt*(ps===3?30:20));
  this.fpF=this.fpF||new Map();
  for(const f of [...mine.f,...mine.t]){const th=mine.t.includes(f);let q=null;if(ps===0)q=f.b.quaternion.clone();else if(ps===3)q=(this.podQ&&this.podQ.get(f.b)||f.b.quaternion).clone();else q=this.fbind.get(f.b).clone().multiply(_qd.setFromAxisAngle(f.ax,A[ps][th?1:0][f.j]));
   const pv=this.fpF.get(f.b);if(pv)q.copy(pv.slerp(q,ks));this.fpF.set(f.b,q.clone());f.b.quaternion.copy(q);}
  B.LeftHand.updateMatrixWorld(true);
 }
 /* before the body is posed again: the arm back to its own shape */
 fpEnd(){if(this.lap0){this.B.LeftArm.position.copy(this.lap0);this.B.LeftForeArm.position.copy(this.lfp0);}}
}

return {Soldier,CLIPS,TUNE,slices:cellsOf,capLid:(inner,model)=>{const L=LID[model];if(L&&L.make)makeCapLid(inner,L,false);}};
}

/* ---------- textures: the soldier's own maps, trim recoloured per team (red #ff3b57 / blue #2fa8ff) ---------- */
const TEX={team:[null,null],nrm:null,mr:null};
async function bitmap(url){const r=await fetch(url);if(!r.ok)throw new Error(url+' '+r.status);return createImageBitmap(await r.blob());}
function toCanvas(bmp){const c=document.createElement('canvas');c.width=bmp.width;c.height=bmp.height;c.getContext('2d').drawImage(bmp,0,0);return c;}
export async function initSoldierTex(aniso){
 const [base,nrm,mr]=await Promise.all(['base','nrm','mr'].map(k=>bitmap('assets/soldier_'+k+'.jpg')));
 const n=new THREE.Texture(nrm);aniso=Math.min(4,aniso);n.flipY=false;n.anisotropy=aniso;n.needsUpdate=true;TEX.nrm=n;
 {const c=toCanvas(mr),x=c.getContext('2d'),d=x.getImageData(0,0,c.width,c.height),p=d.data;
  for(let i=0;i<p.length;i+=4){let t=(p[i+2]-80)/40;t=t<0?0:t>1?1:t*t*(3-2*t);p[i]=255;p[i+1]=Math.round((.8+(.35-.8)*t)*255);p[i+2]=Math.round(.8*t*255);}
  x.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);t.flipY=false;TEX.mr=t;}
 const bc=toCanvas(base),TS=bc.width,bd=bc.getContext('2d').getImageData(0,0,TS,bc.height).data;
 let sx=0,sy=0;for(let i=0;i<bd.length;i+=64){const r=bd[i],g=bd[i+1],b=bd[i+2],mx=Math.max(r,g,b),ch=mx-Math.min(r,g,b);
  if(ch>60&&mx>90){let h=mx===r?((g-b)/ch+6)%6:mx===g?(b-r)/ch+2:(r-g)/ch+4;h*=Math.PI/3;sx+=Math.cos(h);sy+=Math.sin(h);}}
 const H0=((Math.atan2(sy,sx)*180/Math.PI)+360)%360;
 [351,204].forEach((hue,ti)=>{
  const cv=document.createElement('canvas');cv.width=TS;cv.height=bc.height;const ctx=cv.getContext('2d'),img=ctx.createImageData(TS,bc.height),o=img.data;o.set(bd);const dh=hue-H0;
  for(let i=0;i<bd.length;i+=4){const r=bd[i],g=bd[i+1],b=bd[i+2],mx=Math.max(r,g,b),ch=mx-Math.min(r,g,b);let w=(ch-28)/40;if(w<=0)continue;if(w>1)w=1;
   const h0=(mx===r?((g-b)/ch+6)%6:mx===g?(b-r)/ch+2:(r-g)/ch+4)*60,h=((h0+dh)%360+360)%360/60,s=ch/mx,v=mx/255;
   const c=v*s,xx=c*(1-Math.abs(h%2-1)),m=v-c,k=h|0;let R,G,B;
   if(k===0){R=c;G=xx;B=0;}else if(k===1){R=xx;G=c;B=0;}else if(k===2){R=0;G=c;B=xx;}else if(k===3){R=0;G=xx;B=c;}else if(k===4){R=xx;G=0;B=c;}else{R=c;G=0;B=xx;}
   o[i]=r+((R+m)*255-r)*w;o[i+1]=g+((G+m)*255-g)*w;o[i+2]=b+((B+m)*255-b)*w;}
  ctx.putImageData(img,0,0);const t=new THREE.CanvasTexture(cv);t.flipY=false;t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=aniso;TEX.team[ti]=single(t);});
}
function soldierMat(team,rim){const m=new THREE.MeshStandardMaterial({map:TEX.team[team?1:0],normalMap:TEX.nrm,roughnessMap:TEX.mr,metalnessMap:TEX.mr,roughness:1,metalness:1,side:THREE.DoubleSide,envMapIntensity:.6});
 if(rim){m.onBeforeCompile=sh=>{sh.uniforms.uTeam={value:TEAM_LIN[team?1:0]};sh.uniforms.uRim={value:.38};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uTeam;uniform float uRim;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+rimGLSL);};m.customProgramCacheKey=()=>'suitT';}
 return m;}

/* the suit in an outfit's cloth: the pattern is laid on from three sides in the standing pose, so it moves with the body;
   the folds and seams of the suit stay, gloves, mask and boots keep their own look */
const HANDJ=new WeakMap(),handJoints=S=>{let a=HANDJ.get(S);if(!a){a=S.bones.map(b=>/(Left|Right)Hand/.test(b.name)?1:0);HANDJ.set(S,a);}return a;};/* which joints move the hands */
function knitMat(base,o,cool,W0,hu,HJ){const m=base.clone(),pv=base.onBeforeCompile;if(base.userData.vmd)calm(m);const M=new THREE.Matrix4().makeScale(1.8/hu,1.8/hu,1.8/hu).multiply(W0);
 m.onBeforeCompile=(s,r)=>{pv&&pv.call(m,s,r);if(s.uniforms.uRim)s.uniforms.uRim={value:.1};s.uniforms.uKn={value:o.tex};s.uniforms.uKM={value:M};s.uniforms.uKs={value:o.ks||2.5};s.uniforms.uKc={value:cool?(o.hue?3:o.helm?2:1):0};s.uniforms.uHJ={value:HJ};s.uniforms.uGl={value:new THREE.Color(...(o.glove||(cool?[.028,.055,.15]:[.03,.11,.045])))};s.uniforms.uTk={value:o.tuck&&A[o.hide[1]]?1:0};s.uniforms.uKh={value:new THREE.Vector3(o.hide&&A[o.hide[1]||'of_boot']?o.hide[0]:-9,o.hide&&A[o.vest]?(o.hue?3:o.helm?2:1):0,o.head===2?(A[o.helm]?2:0):o.head&&A.of_mask&&A.of_hat?1:0)};/* what the boots and the coat cover is not drawn, so nothing pokes through */
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform mat4 uKM;uniform vec3 uKh;uniform float uTk;uniform float uHJ['+HJ.length+'];varying vec3 vKp;varying vec3 vKn;varying float vHd;').replace('#include <begin_vertex>','#include <begin_vertex>\n vHd=dot(skinWeight,vec4(uHJ[int(skinIndex.x)],uHJ[int(skinIndex.y)],uHJ[int(skinIndex.z)],uHJ[int(skinIndex.w)]));vKp=(uKM*vec4(position,1.)).xyz;vKn=normalize(mat3(uKM)*normal);\n /* thick wool: fuller than the tight suit, but not the hands and the neck */\n {float b=smoothstep(1.53,1.46,vKp.y)*smoothstep(.34+.17*uTk,.52+.12*uTk,vKp.y)*(1.-smoothstep(.19,.215,abs(vKp.x))*smoothstep(1.25,1.17,vKp.y)*smoothstep(.84,.87,vKp.y));/* under a vest with open arm holes the flanks stay, drawn in: the lining you see past the arm */float fl=uKh.y>2.5?(1.-smoothstep(.16,.205,abs(vKp.x)))*smoothstep(1.09,1.18,vKp.y)*smoothstep(1.55,1.49,vKp.y):0.;transformed+=normal*(mix(b*.02,-.014,fl)/length(uKM[0].xyz));\n /* trousers tucked into the boots: drawn in towards the shin */\n if(uTk>.5){float w=smoothstep(.62,.49,vKp.y)*.17;vec2 c=vec2(sign(vKp.x)*(.262-.165*vKp.y),-.05);vec3 d=vec3(c.x-vKp.x,0.,c.y-vKp.z)*w;transformed+=(transpose(mat3(uKM))*d)/dot(uKM[0].xyz,uKM[0].xyz);}\n /* under a mask and a hat the helmet shrinks to a head with white hair */\n transformed-=normal*(min(uKh.z,1.)*smoothstep(1.52,1.56,vKp.y)*.022/length(uKM[0].xyz));}');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D uKn;uniform float uKs;uniform float uKc;uniform vec3 uKh;varying vec3 vKp;varying vec3 vKn;varying float vHd;float gKn=0.;float gHd=0.;float gGl=0.;uniform vec3 uGl;')
   .replace('#include <map_fragment>','#include <map_fragment>\n if(vKp.y<uKh.x||(uKh.y>.5&&vKp.y>.9&&vKp.y<(uKh.y>2.5?1.205:1.27)&&abs(vKp.x)<.2)||(uKh.y>1.5&&vKp.y>1.&&vKp.y<1.45&&abs(vKp.x)<(uKh.y>2.5?.07:.165))||(uKh.z>.5&&vKp.y>1.56&&vKp.z>.065)||(uKh.z>1.5&&vKp.y>1.535))discard;\n{vec3 n=pow(abs(vKn),vec3(4.));n/=(n.x+n.y+n.z);vec3 p=vKp*uKs;vec3 k=texture2D(uKn,p.zy).rgb*n.x+texture2D(uKn,p.xz).rgb*n.y+texture2D(uKn,p.xy).rgb*n.z;if(uKc>2.5)'+HUE('k')+'else if(uKc>1.5)k=mix(k,vec3(k.b*.5,k.g*1.2+k.r*.2,k.r*1.35),smoothstep(.012,.07,k.r-max(k.g,k.b)));else if(uKc>.5)k=mix(k,k.bgr*vec3(1.2,1.1,1.),smoothstep(.02,.15,k.r-max(k.g,k.b)));float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));float gl=smoothstep(.35,.65,vHd);float w=smoothstep(1.55,1.5,vKp.y)*smoothstep(.13,.17,vKp.y)*(1.-gl);gKn=w;diffuseColor.rgb=mix(diffuseColor.rgb,k*clamp(.5+l*2.6,.5,1.2),w);diffuseColor.rgb=mix(diffuseColor.rgb,uGl*(1.+.25*smoothstep(.02,.1,l)),gl);gGl=gl;\n gHd=uKh.z>1.5?0.:uKh.z*smoothstep(1.53,1.555,vKp.y);if(gHd>0.){float a=atan(vKp.x,vKp.z-.03),st=.5+.5*sin(a*38.+1.8*sin(vKp.y*55.+a*3.)+.9*sin(vKp.y*130.-a*9.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.91,.89)*mix(.55,1.,st),gHd);}}')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(mix(roughnessFactor,.92,max(gKn,gHd)),.62,gGl);').replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor*=1.-max(max(gKn,gHd),gGl);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n if(gHd>0.)normal=normalize(mix(normal,nonPerturbedNormal,gHd));');};
 const pk=base.customProgramCacheKey?base.customProgramCacheKey():'';m.customProgramCacheKey=()=>pk+'|knit'+(base.userData.vmd?'v':'');return m;}
/* ---------- the marker in the frame the test world's grips were tuned for ----------
   The game's marker (made from the original model) matches the test world's marker after x1.1 and this shift. */
const MKG_K=1.1,MKG_OFF=new THREE.Vector3(.00013,-.05419,.0133);
export const MUZZLE=new THREE.Vector3(0,.0035,-.6153);/* muzzle in that frame */
/* markers whose barrel ends elsewhere (the sniper's is longer and lower) */
const MUZZLES={mk_tea:new THREE.Vector3(0,.013,-.554),mk_boba:new THREE.Vector3(0,.016,-.423),mk_snp:new THREE.Vector3(0,-.034,-.78)};
export const muzzleOf=model=>MUZZLES[model]||MUZZLE;
/* the other markers (mk_rapid, mk_tact, mk_heavy) were fitted into mk_std's own frame when they were made (same pistol grip and trigger),
   so any of them can sit in the same holder */
function gunInner(detail,model){
 let inner;
 if(detail==='hi'||detail==='show')inner=A[model].scene.children[0].clone(true);
 else{const [near,far]=lightOf(model)||lightOf('mk_std'),f=far.clone(true),d=far.clone(true);inner=new THREE.LOD();inner.addLevel(near.clone(true),0);inner.addLevel(f,12);for(const q of [f,d])q.traverse(o=>{if(o.isMesh){o.userData.isLid=true;o.userData.far=1;}});inner.add(shadowOnly(d));}/* the far one keeps its hopper shut */
 inner.userData.of=detail==='hi'||detail==='show'||lightOf(model)?model:'mk_std';/* what it really is: the standard marker stands in until a light model has come */
 inner.traverse(o=>{if(o.isMesh&&!o.customDepthMaterial){o.castShadow=detail==='show';o.receiveShadow=true;}});
 try{soldierLib().capLid(inner,model);}catch(e){}/* a built feed port is part of the marker from the start */
 return inner;
}
function gunForSoldier(detail,model='mk_std'){
 const w=new THREE.Group(),g=new THREE.Group(),inner=gunInner(detail,model);
 g.add(inner);g.scale.setScalar(MKG_K);g.position.copy(MKG_OFF).multiplyScalar(-MKG_K);w.add(g);
 w.userData.inner=inner;w.userData.model=model;
 return w;
}
function swapGun(w,detail,model){const old=w.userData.inner,inner=gunInner(detail,model);old.parent.add(inner);old.parent.remove(old);old.traverse(o=>{if(o.userData.cast)dropCaster(o);});w.userData.inner=inner;w.userData.model=model;try{soldierLib().slices(w);}catch(e){}/* its shape for the hands, now and not in the middle of play */return inner;}
/* a finish and a charm on a marker. The first-person one has its own materials; the others share one dressed copy per finish */
const _skinMats=new Map();
/* far away a finish is just its average colour */
function farSkin(m0,sk){if(sk.id==='none')return m0;const k=m0.uuid+sk.id;let m=_skinMats.get(k);if(m)return m;m=m0.clone();const a=skinAvg(sk);m.roughness=sk.r==null?.4:Math.max(.25,sk.r);m.metalness=(sk.m||0)*.5;
 m.onBeforeCompile=sh=>{sh.uniforms.uAv={value:a};sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uAv;').replace('#include <color_fragment>','#include <color_fragment>\n{float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,uAv*mix(.5,1.35,smoothstep(0.,.42,l)),smoothstep(.004,.03,l));}');};m.customProgramCacheKey=()=>'farskin';_skinMats.set(k,m);return m;}
const CHARM_AT={mk_tea:[-.036,-.035,-.02],mk_boba:[-.042,-.05,.05],mk_std:[-.036,-.03,-.02],mk_rapid:[-.036,-.03,-.02],mk_tact:[-.038,-.03,-.04],mk_train:[-.0615,-.0165,.028],mk_heavy:[-.038,-.03,-.04],mk_snp:[-.04,-.045,-.02]};
/* looks that are a whole marker of their own take no finish */
const WHOLE=new Set(['mk_train','mk_tea','mk_boba']);
export function dressGun(w,skin,charm,fp){
 const sk=skinOf(WHOLE.has(w.userData.model)?'none':skin),g=w.children[0];
 w.userData.inner.traverse(o=>{if(!o.isMesh||o.userData.keep)return;
  if(fp){dressMesh(o,g,sk);return;}
  const m0=o.userData.mat0||(o.userData.mat0=o.material);if(o.userData.far&&!m0.map&&m0.vertexColors){o.material=farSkin(m0,sk);return;}if(!m0.map||!m0.isMeshStandardMaterial)return;
  if(sk.id==='none'){o.material=m0;return;}
  const k=m0.uuid+sk.id;let m=_skinMats.get(k);if(!m){m=m0.clone();m.userData={};_skinMats.set(k,m);o.material=m;dressMesh(o,g,sk);}else o.material=m;});
 const id=charm&&charm!=='none'?charm:'',c=w.userData.charm;if(c&&(w.userData.charmId!==id)){c.parent&&c.parent.remove(c);w.userData.charm=null;}
 if(id){let q=w.userData.charm;if(!q){q=w.userData.charm=makeCharm(id,fp?1.05:1.5,o=>{if(fp){if(o.material.transparent)o.material.userData.key='glass';fpOwn(o);}o.castShadow=false;},fp);w.userData.charmId=id;g.add(q);}
  q.position.fromArray(CHARM_AT[w.userData.model]||CHARM_AT.mk_std);}else w.userData.charmId='';
}
const baseState=()=>({mode:0,speed:1,crouch:false,ads:false,gun:true,dead:false,raw:false,pitch:0,yaw:0,gunS:.82,gx:0,gy:0,gz:0,wr:.07,drop:.55,lean:.2,bodyH:1.8,out:false,slide:false,floorMove:false,clear:true,fing:true});
const _v=new THREE.Vector3(),_v2=new THREE.Vector3(),_m=new THREE.Matrix4();
const _rc=new THREE.Raycaster(),_p=new THREE.Vector3(),_q=new THREE.Vector3(),_d2=new THREE.Vector3(),_lk=new THREE.Matrix4(),_eu=new THREE.Euler(),_ux=new THREE.Vector3(1,0,0),_uy=new THREE.Vector3(0,1,0);

/* ---------- paint on the suit: triangles grouped by the bone that carries them (shared by every soldier) ---------- */
let PIX=null;
function paintIndex(S){
 if(PIX)return PIX;
 const g=S.fullG,p=g.attributes.position.array,ix=g.index.array,sj=g.attributes.skinIndex.array,sw=g.attributes.skinWeight.array,nb=S.bones.length;
 const by=[...Array(nb)].map(()=>[]),acc=new Float32Array(nb);
 for(let t=0;t<ix.length/3;t++){acc.fill(0);for(let j=0;j<3;j++){const v=ix[t*3+j];for(let q=0;q<4;q++)acc[sj[v*4+q]]+=sw[v*4+q];}
  let bj=0;for(let k=1;k<nb;k++)if(acc[k]>acc[bj])bj=k;by[bj].push(t);}
 const par=S.bones.map(b=>S.bones.indexOf(b.parent));
 /* bone stretches: from a bone to each child bone; a bone without children gets none (its region is found through its parent) */
 const segs=[];for(let k=0;k<nb;k++)if(par[k]>=0)segs.push([par[k],k]);
 const cache=new Map();
 const region=j=>{let r=cache.get(j);if(r)return r;const set=new Set([j]);if(par[j]>=0)set.add(par[j]);for(let k=0;k<nb;k++)if(par[k]===j){set.add(k);for(let q=0;q<nb;q++)if(par[q]===k)set.add(q);}
  r=[];for(const k of set)for(const t of by[k])r.push(ix[t*3],ix[t*3+1],ix[t*3+2]);r=new Uint32Array(r);cache.set(j,r);return r;};/* the corners of its triangles, three by three */
 PIX={p,ix,sj,sw,segs,region};return PIX;
}
const _ray=new THREE.Ray(),_ln=new THREE.Line3(),_wv=new THREE.Vector3(),_ow=new THREE.Vector3(),_dw=new THREE.Vector3(),_A=new THREE.Vector3(),_B=new THREE.Vector3(),_C=new THREE.Vector3(),_h=new THREE.Vector3(),_hit=new THREE.Vector3(),_mi=new THREE.Matrix4();

/* The character code (from the character test world) works in a world where the body stands at the origin facing +z:
   it sets bone and marker rotations in world terms. So run it with the body's root at the origin, unturned, then put the root
   where the game wants it and carry the marker (a separate object it placed) along by the same move and turn. */
const _mW=new THREE.Matrix4(),_mG=new THREE.Matrix4();
const RELOAD_T=RL.T,_qr=new THREE.Quaternion(),_qc=new THREE.Quaternion(),_qg=new THREE.Quaternion(),_qdl=new THREE.Quaternion(),_vp=new THREE.Vector3(),_qTilt=new THREE.Quaternion(),_eTilt=new THREE.Euler(0,0,0,'YXZ');
/* first person while reloading: the marker turned so you look down into the hopper (camera space offsets, turn in rad) */
const RL_VIEW={rx:.05,ry:-.2,rz:.6,dy:-.11,dz:-.08,mx:.42,my:.9};/* turn (rad); hopper nudge (m); how far from the middle it may sit (share of the half screen) */
export function setFpTilt(x,y,z){window.__tilt=1;_qTilt.setFromEuler(new THREE.Euler(x,y,z||0,'YXZ'));}/* test hook */
/* lh: held in the left hand. The pose is always worked out for the right hand; for the left one the finished body is turned over about its own
   middle (everything on it with it). The marker keeps its own sides: it only goes to the place on the other side (all of them are the same
   left and right of their middle to a millimetre, so the hands fit just as well) */
const _mX=new THREE.Matrix4().makeScale(-1,1,1);
function ownFrame(root,gun,x,z,ry,fn,lh=false){
 /* the marker is still where the last frame put it in the world: bring it into the body's own frame first, or a marker the hands
    have let go of (dropped on death) gets the body's field position added a second time and lands metres away */
 gun.updateMatrix();_mW.makeRotationY(ry).setPosition(x,0,z).invert();_mG.multiplyMatrices(_mW,gun.matrix);if(root.scale.x<0)_mG.premultiply(_mX).multiply(_mX);_mG.decompose(gun.position,gun.quaternion,gun.scale);
 root.position.set(0,0,0);root.rotation.set(0,0,0);root.scale.set(1,1,1);root.updateMatrixWorld(true);
 fn();
 gun.updateMatrix();_mG.copy(gun.matrix);if(lh)_mG.premultiply(_mX).multiply(_mX);_mG.premultiply(_mW.makeRotationY(ry).setPosition(x,0,z));_mG.decompose(gun.position,gun.quaternion,gun.scale);
 root.position.set(x,0,z);root.rotation.set(0,ry,0);root.scale.set(lh?-1:1,1,1);root.updateMatrixWorld(true);gun.updateMatrixWorld(true);
}

/* first-person depth: squeeze these objects' depth into the front 2% of the depth range, so they are drawn over anything in the world
   (a bunker or wall closer than the marker no longer swallows it) while keeping their own order; one pass, so MSAA and bloom are untouched */
function vmDepthM(m){if(m.userData.vmd)return;m.userData.vmd=1;calm(m);const prev=m.onBeforeCompile;
 m.onBeforeCompile=(s,r)=>{if(prev)prev(s,r);s.vertexShader=s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n gl_Position.z=gl_Position.z*.02-.98*gl_Position.w;');};
 const k='vmDepth'+(m.userData.key||'');m.customProgramCacheKey=()=>k;m.needsUpdate=true;}
function vmDepth(o){vmDepthM(o.material);}
/* a mesh's own copy of its material for the first-person view (a plain clone loses what was built into the shader) */
function fpOwn(o){const m=o.material;o.material=m.clone();if(Object.prototype.hasOwnProperty.call(m,'onBeforeCompile'))o.material.onBeforeCompile=m.onBeforeCompile;vmDepth(o);}

/* ---------- a computer player's body ---------- */
/* paint on the armour (skinned): the ray tested against its middle level as posed now, the splat cut from the posed
   triangles around the hit and carried by the bone that moves that spot most */
const _arM=new THREE.Matrix4(),_arE=new THREE.Euler(),_arL=new THREE.Matrix4(),_arP=new THREE.Vector3(),_arO=new THREE.Vector3();
function armorPaint(AR,P,dir,mat,size,skel){
 const mesh=AR.isLOD?AR.levels[Math.min(1,AR.levels.length-1)].object:AR;if(!mesh||!mesh.isSkinnedMesh)return null;
 mesh.updateMatrixWorld(true);mesh.skeleton.update();
 const g=mesh.geometry,ix=g.index.array,wp=posed(mesh).o;_arO.copy(P).addScaledVector(dir,-.7);const mir=mesh.matrixWorld.determinant()<0?-1:1;if(!ray(wp,ix,_arO,dir,1.1,mesh.material.side===THREE.DoubleSide?0:mir))return null;
 const at=HIT.i,pt=_arO.clone().addScaledVector(dir,HIT.t),n=dir.clone().negate();
 _arL.lookAt(_arP.copy(pt).add(n),pt,Math.abs(n.y)>.9?_ux:_uy);_arE.setFromRotationMatrix(_arL);_arE.z=Math.random()*6.28;
 const c0=cut(wp,ix,null,pt,_arE,_arP.set(size,size,.1));if(!c0.p.length)return null;for(let i=0;i<c0.p.length;i++){c0.n[i]*=mir;c0.p[i]+=c0.n[i]*.003;}
 const dg=new THREE.BufferGeometry();dg.setAttribute('position',new THREE.Float32BufferAttribute(c0.p,3));dg.setAttribute('normal',new THREE.Float32BufferAttribute(c0.n,3));dg.setAttribute('uv',new THREE.Float32BufferAttribute(c0.u,2));
 /* carried by the hit vertex's main bone */
 const sw=g.attributes.skinWeight,sj=g.attributes.skinIndex,vi=ix[at];let bj=sj.getComponent(vi,0),bw=0;for(let c=0;c<4;c++){const w=sw.getComponent(vi,c);if(w>bw){bw=w;bj=sj.getComponent(vi,c);}}
 const bone=mesh.skeleton.bones[bj];bone.updateMatrixWorld(true);dg.applyMatrix4(_arM.copy(bone.matrixWorld).invert());
 const d=new THREE.Mesh(dg,mat);d.userData.isDecal=true;d.renderOrder=2;d.frustumCulled=false;bone.add(d);d.updateMatrixWorld(true);return d;
}
export class Body{
 constructor(team,scene,H=1.8,field=false){
  const L=soldierLib();this.L=L;
  this.gun=gunForSoldier('lod');scene.add(this.gun);/* the rig places the marker in world space */
  const mat0=soldierMat(team,field);this.mats=[];this.mats[team?1:0]=mat0;this.S=new L.Soldier(mat0,()=>this.gun,H);if(field)this.S.team=team;
  /* on the field: whoever is out of view is not drawn, and a light double of body and marker casts the shadow */
  if(field){const S=this.S,m=S.mesh,q=m.geometry.userData.lod;S.field=true;m.frustumCulled=true;m.castShadow=false;
   if(q.length>1){const d=new THREE.SkinnedMesh(q[3]||q[q.length-1],m.material);d.position.copy(m.position);d.quaternion.copy(m.quaternion);d.scale.copy(m.scale);d.bind(S.skel,m.bindMatrix);d.frustumCulled=false;d.userData.noTint=1;shadowOnly(d);d.layers.mask=m.layers.mask;m.parent.add(d);this.dbl=d;}}
  this.root=new THREE.Group();this.root.rotation.order='YXZ';this.root.userData.body=this.gun.userData.body=this;
  this.root.matrixWorldAutoUpdate=false;/* update() places it, bones and all */
  this.root.add(this.S.place);this.root.add(this.S.pod,this.S.pod.userData.stream);this.S.pod.userData.ballMat.color.set(team===0?0xff2a86:0x1fc4ff);
  this.st=baseState();this.st.gunS*=H/1.8;this.st.bodyH=H;this.n=Math.random()*4|0;this.acc=0;this.rel=null;this.was='';
 }
 /* chest armour: loads the model if needed, then puts it on (if nothing else was asked for meanwhile) */
 setArmor(model,detail='lod'){this.wantArmor=model;if(this.fit&&model&&outfitOf(this.fit).vest&&A[outfitOf(this.fit).vest]){const v=outfitOf(this.fit).vest;if(this.S.armorModel!==v)this.S.setArmor(v,detail);return;}if(!model){this.S.setArmor(null);return;}
  loadModel(model).then(()=>{if(this.wantArmor===model&&this.S.armorModel!==model)this.S.setArmor(model,detail);}).catch(e=>console.warn('armour',e));}
 /* the other side's colours: suit, vest, outfit, hat and the balls in the pod */
 setTeam(t){const S=this.S;if(S.team===t)return;const vest=S.armorModel;if(S.setKnit){S.setKnit(null);S.setKnit=null;}S.team=t;S.mesh.material=this.mats[t]||(this.mats[t]=soldierMat(t,!!S.field));
  this.S.pod.userData.ballMat.color.set(t===0?0xff2a86:0x1fc4ff);if(this.hat){this.hat.parent&&this.hat.parent.remove(this.hat);this.hat=null;if(this.hatOn&&!this.fit)this.setHat(true);}
  if(vest)S.setArmor(vest);if(this.fit)this.setOutfit(this.fit,t);}
 /* f: {vx,vz,cr,alive,pitch,slide}; cam for the level of detail */
 update(dt,f,cam){
  const S=this.S,st=this.st,sp=Math.hypot(f.vx||0,f.vz||0),C=this.L.CLIPS;
  const ws=(C.walk.speed||1)*S.S,rs=(C.run.speed||1)*S.S;
  st.mode=sp<.25?0:sp<ws*1.45?1:2;
  st.speed=st.mode===0?1:Math.min(1.5,Math.max(.6,sp/(st.mode===1?ws:rs)));
  st.crouch=(f.cr||0)>.5;st.slide=!!f.slide;st.dead=!f.alive;st.out=false;
  st.pitch=f.alive?Math.min(.9,Math.max(-.6,f.pitch||0)):0;st.yaw=0;st.floorMove=true;st.ads=!!f.aiming&&!(f.reload>0);
  st.rl=f.alive&&f.reload>0?Math.min(1,Math.max(0,1-f.reload/RELOAD_T)):0;st.rlFrac=f.rlFrac||0;
  /* where the game wants the body: the character code's body faces +z, a game yaw of 0 faces -z */
  const X=f.x,Z=f.z,RY=f.yaw+Math.PI;
  this.root.position.set(X,0,Z);this.root.rotation.set(0,RY,0);this.root.updateMatrixWorld(true);
  /* level of detail: the full rig update (IK, fingers, floor contact) costs ~1 ms, so far / off-screen bodies update less often;
     in between, the marker just rides along with the body */
  _v.copy(this.root.position).sub(cam.position);const cd=_v.length();cam.getWorldDirection(_v2);
  /* out of the picture: farther to the side than the corner of the view, with room for an outstretched body */
  const k9=(S.H||1.8)/1.8,ty=Math.tan((cam.fov||75)*Math.PI/360),corner=Math.atan(ty*Math.hypot(1,cam.aspect||1.8))+Math.asin(Math.min(1,1.5*k9/Math.max(cd,1.5*k9))),out=corner<3&&_v.dot(_v2)<Math.cos(corner)*cd,every=out?6:cd>26?4:cd>15?3:cd>7?2:1;
  if(cd<14&&!out&&this.gun.userData.charm)swingCharm(this.gun.userData.charm,dt);
  S.noClr=cd>4.5;st.clear=!S.noClr;st.fing=cd<9;
  if(S.field){const q=S.fullG.userData.lod,k=S.lk=cd<(S.lk===0?3.9:3.4)?0:cd<(S.lk<2?12.6:11.4)?1:2;if(q[k]&&S.mesh.geometry!==q[k])S.mesh.geometry=q[k];}
  this.acc+=dt;this.n++;
  /* which hand: f.lh = the left one. To change, the marker comes to the middle, the body is turned over there, and it goes up to the other shoulder */
  const lh=!!f.lh;let over=false;if(this.lh===undefined)this.lh=lh;
  if(this.lh!==lh&&f.alive&&!(st.rl>0)){this.sw=Math.min(1,(this.sw||0)+dt/.14);if(this.sw>=1){this.lh=lh;over=true;}}else if(this.sw>0)this.sw=Math.max(0,this.sw-dt/.2);
  st.sw=this.sw||0;
  const key=st.dead+'|'+st.crouch+'|'+st.slide,chg=key!==this.was||over;this.was=key;
  if(!chg&&this.n%every&&this.rel){_m.multiplyMatrices(this.root.matrixWorld,this.rel);_m.decompose(this.gun.position,this.gun.quaternion,this.gun.scale);this.gun.updateMatrixWorld(true);}
  else{const dt2=Math.min(this.acc,.1);ownFrame(this.root,this.gun,X,Z,RY,()=>{if(over)S.over();S.update(dt2,st);S.padUpd();},this.lh);this.acc=0;
   this.rel=this.rel||new THREE.Matrix4();_m.copy(this.root.matrixWorld).invert();this.rel.multiplyMatrices(_m,this.gun.matrixWorld);
   /* a foot has just come down: its print in the snow */
   if(SN.on&&S.fl)for(let j=0;j<2;j++){const F=S.fl[j];if(!F.nw)continue;F.nw=0;const sd=j?'Right':'Left',tb=S.toe(j);if(!tb)continue;S.B[sd+'Foot'].getWorldPosition(_v);tb.getWorldPosition(_v2);SN.foot(_v.x,_v.z,_v2.x,_v2.z,S.H/1.8,sp>3.2);}}
 }
 setVisible(v){this.root.visible=v;this.gun.visible=v;}
 /* hold another marker (the lobby soldier shows the one picked in the shop) */
 setGun(model,gripL,detail=this.S.field?'lod':'show'){if(this.gun.userData.model===model&&(this.gunD||'lod')===detail){this.gunD=detail;this.st.gripL=gripL||null;return;}this.gunD=detail;swapGun(this.gun,detail,model);this.st.gripL=gripL||null;this.rel=null;if(this.look)dressGun(this.gun,...this.look,false);}
 /* finish and charm (looks only) */
 setLook(skin,charm){if(!this.look&&(!skin||skin==='none')&&(!charm||charm==='none'))return;this.look=[skin,charm];dressGun(this.gun,skin,charm,false);}
 /* back in play at the start line: standing at once (the fall pose must not blend out over the first second of the new life,
    which looked like a body sliding along the floor), the dropped marker back in the hands, no stale foot anchors */
 revive(){const S=this.S;S.dead=0;S.drop=null;S.gsReset=true;S.fl=null;if(S.hb)S.hb.length=0;S.cr=0;S.w=[1,0,0];this.was='';this.rel=null;this.lh=undefined;this.sw=0;}
 /* a whole outfit (looks only); its vest takes the place of the armour's look, the armour's numbers stay */
 setOutfit(id,team=this.S.team==null?0:this.S.team,detail='lod'){if(!this.S.setKnit){const S=this.S,base=S.mesh.material;S.setKnit=(o,cool)=>{S.mesh.material=o?knitMat(base,o,cool,S.meshInv0.clone().invert(),S.hu,handJoints(S)):base;};}
  const was=this.fit;this.fit=id&&id!=='none'?id:null;if(this.fit&&this.hat)this.hat.visible=false;if(was&&!this.fit&&outfitOf(was).vest){this.S.armorModel=null;const w=this.wantArmor;this.setArmor(w);}
  return wear(this.S,id,{team,detail,armor:v=>{if(this.S.armorModel!==v)this.S.setArmor(v,detail);}});}
 /* only the Santa hat, over the ordinary suit */
 setHat(on){this.hatOn=!!on;if(!on||this.fit){if(this.hat)this.hat.visible=false;return;}if(this.hat){this.hat.visible=true;return;}
  hatOnly(this.S,this.S.team===1).then(h=>{if(!h)return;if(this.hat)h.parent.remove(h);else this.hat=h;this.hat.visible=!!this.hatOn&&!this.fit;}).catch(()=>{});}
 headPos(v){return this.S.B.Head.getWorldPosition(v);}
 /* paint on the suit: find the suit's surface along the ball's path, wrap a splat onto the body's own shape (in the bind pose)
    and skin it to the same bones, so it stays on the suit through every animation. P: where the ball met the hit volume.
    Only the triangles of the bone region that was hit (and its neighbours) are searched, mapped back to the bind pose
    through that bone, so a splat costs a couple of milliseconds. */
 paintAt(P,dir,mat,size){
  /* a ball that meets the armour first paints the armour (the suit underneath would hide it) */
  if(this.S.armor){const am=armorPaint(this.S.armor,P,dir,mat,size);if(am)return am;}
  const S=this.S,mesh=S.mesh,geo=mesh.geometry,X=paintIndex(S),pa=X.p,ix=X.ix;
  this.root.updateMatrixWorld(true);
  /* the bones whose stretch of the body is nearest the hit; each one maps the ray back to the bind pose through its own bone
     (mesh.matrixWorld * bindMatrixInverse * bone.matrixWorld * boneInverse * bindMatrix) and searches its own region */
  const ds=[];for(const [a,b] of X.segs){_p.setFromMatrixPosition(S.bones[a].matrixWorld);_q.setFromMatrixPosition(S.bones[b].matrixWorld);_ln.set(_p,_q);const cp=_ln.closestPointToPoint(P,true,new THREE.Vector3());ds.push([cp.distanceTo(P),a,cp]);}
  ds.sort((u,v)=>u[0]-v[0]);const cands=[];for(const e of ds){if(!cands.includes(e[1]))cands.push(e[1]);if(cands.length>=3)break;}
  let best=1e9,bt=-1,bj=-1,sw=1,d=null;
  const tryRay=(ow,dw)=>{for(const j of cands){
    _m.copy(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(S.bones[j].matrixWorld).multiply(S.skel.boneInverses[j]).multiply(mesh.bindMatrix);_mi.copy(_m).invert();
    const o=_p.copy(ow).applyMatrix4(_mi),dl=_q.copy(dw).transformDirection(_mi);
    if(ray(pa,X.region(j),o,dl,1e9)){_h.copy(o).addScaledVector(dl,HIT.t);const wd=_wv.copy(_h).applyMatrix4(_m).distanceTo(ow);if(wd<best){best=wd;bt=HIT.i;bj=j;_hit.copy(_h);sw=_m.getMaxScaleOnAxis();d=dl.clone();}}}};
  tryRay(_ow.copy(P).addScaledVector(dir,-.7),dir);
  if(bt<0){/* the ball crossed the hit volume beside the suit: paint where it came closest, on the nearest bone's stretch */
   const cp=ds[0][2],d2=_dw.subVectors(cp,P).normalize();tryRay(_ow.copy(P).addScaledVector(d2,-.3),d2.clone());}
  if(bt<0)return null;
  const tris=X.region(bj);
  const Pb=_hit.clone(),i0=tris[bt]*3,i1=tris[bt+1]*3,i2=tris[bt+2]*3;
  _A.set(pa[i0],pa[i0+1],pa[i0+2]);_B.set(pa[i1],pa[i1+1],pa[i1+2]);_C.set(pa[i2],pa[i2+1],pa[i2+2]);
  const nb=THREE.Triangle.getNormal(_A,_B,_C,new THREE.Vector3());if(nb.dot(d)>0)nb.negate();/* out of the suit, towards the shooter */
  if(!isFinite(Pb.x)||nb.lengthSq()<.5)return null;
  /* the triangles near the spot */
  const R=(size*.75)/sw,R2=R*R,near=[];
  for(let t=0;t<tris.length;t+=3)for(let j=0;j<3;j++){const v=tris[t+j]*3,dx=pa[v]-Pb.x,dy=pa[v+1]-Pb.y,dz=pa[v+2]-Pb.z;if(dx*dx+dy*dy+dz*dz<R2){near.push(tris[t],tris[t+1],tris[t+2]);break;}}
  if(!near.length)return null;
  _lk.lookAt(_p.copy(Pb).add(nb),Pb,Math.abs(nb.y)>.9?_ux:_uy);_eu.setFromRotationMatrix(_lk);_eu.z=Math.random()*6.28;
  const nr=geo.attributes.normal,dg=cut(pa,near,(i,v)=>v.fromBufferAttribute(nr,i).normalize(),Pb,_eu,new THREE.Vector3(size/sw,size/sw,.12/sw)),dp=dg.p,dn=dg.n,du=dg.u;if(!dp.length)return null;
  /* bone weights: of the nearest suit vertex, among the few dozen nearest the spot */
  const cand=[...new Set(near)].map(v=>{const q=v*3,dx=pa[q]-Pb.x,dy=pa[q+1]-Pb.y,dz=pa[q+2]-Pb.z;return [dx*dx+dy*dy+dz*dz,v];}).sort((a,b)=>a[0]-b[0]).slice(0,48).map(a=>a[1]);
  const sj=X.sj,swt=X.sw,P2=[],N2=[],U2=[],J2=[],W2=[],lift=.004/sw;
  let sg=0;for(let i=0;i<dn.length;i+=3)sg+=dn[i]*nb.x+dn[i+1]*nb.y+dn[i+2]*nb.z;const fl=sg<0?-1:1;
  for(let t=0;t<dp.length;t+=9){let dsum=0;for(let j=0;j<9;j+=3)dsum+=dn[t+j]*nb.x+dn[t+j+1]*nb.y+dn[t+j+2]*nb.z;if(dsum*fl<=-.3)continue;
   for(let j=0;j<9;j+=3){const i=t+j,x=dp[i],y=dp[i+1],z=dp[i+2];
    P2.push(x+dn[i]*lift*fl,y+dn[i+1]*lift*fl,z+dn[i+2]*lift*fl);N2.push(dn[i]*fl,dn[i+1]*fl,dn[i+2]*fl);U2.push(du[i/3*2],du[i/3*2+1]);
    let bv=cand[0],be=1e18;for(const v of cand){const q=v*3,dx=pa[q]-x,dy=pa[q+1]-y,dz=pa[q+2]-z,dd=dx*dx+dy*dy+dz*dz;if(dd<be){be=dd;bv=v;}}
    const q=bv*4;J2.push(sj[q],sj[q+1],sj[q+2],sj[q+3]);W2.push(swt[q],swt[q+1],swt[q+2],swt[q+3]);}}
  if(!P2.length)return null;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(P2,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N2,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U2,2));
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(J2,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(W2,4));
  const sm=new THREE.SkinnedMesh(g,mat);sm.frustumCulled=false;mesh.parent.add(sm);sm.bind(S.skel,mesh.bindMatrix);
  return sm;
 }
 muzzle(v){return v.copy(muzzleOf(this.gun.userData.model)).applyMatrix4(this.gun.matrixWorld);}
}

/* ---------- the player's arms in first person ----------
   The same rig holds the marker; only the forearms, hands and marker are drawn, and the whole rig is moved
   so the marker sits where a first-person marker belongs in front of the camera. */
const ARM_BONES=/^(Left|Right)(Arm|ForeArm|Hand)/;/* upper arms too: the cut at the shoulder stays below the view */
const _vh=new THREE.Vector3(),_vn=new THREE.Vector3(),_vw=new THREE.Vector3(),_qci=new THREE.Quaternion(),_qr2=new THREE.Quaternion();
export class FPArms{
 constructor(scene){
  const L=soldierLib();this.L=L;
  this.gun=gunForSoldier('hi');this.gun.userData.fp=true;scene.add(this.gun);
  const mat=soldierMat(0);this.mats=[mat];this.team=0;
  this.S=new L.Soldier(mat,()=>this.gun,1.8);
  this.root=new THREE.Group();this.root.rotation.order='YXZ';this.root.add(this.S.place);scene.add(this.root);this.root.matrixWorldAutoUpdate=false;/* placed by update() */
  this.root.add(this.S.pod,this.S.pod.userData.stream);this.S.pod.traverse(o=>{if(o.isMesh){if(o!==this.S.pod.userData.balls)o.material=o.material.clone();vmDepth(o);}});/* the paint pod of a reload, drawn like the arms */
  /* forearm / hand / finger triangles only */
  const geo=this.S.mesh.geometry,ix=geo.index.array,sj=geo.attributes.skinIndex.array,sw=geo.attributes.skinWeight.array;
  const keep=new Uint8Array(sj.length/4);
  this.S.bones.forEach((b,k)=>{if(ARM_BONES.test(b.name.replace('mixamorig:','')))keep[k]=1;});
  const isArm=v=>{let a=0;for(let q=0;q<4;q++)if(keep[sj[v*4+q]])a+=sw[v*4+q];return a>.5;};
  const out=[];for(let t=0;t<ix.length;t+=3){if(isArm(ix[t])&&isArm(ix[t+1])&&isArm(ix[t+2]))out.push(ix[t],ix[t+1],ix[t+2]);}
  const g2=new THREE.BufferGeometry();for(const k in geo.attributes)g2.setAttribute(k,geo.attributes[k]);g2.setIndex(out);
  this.arms=new THREE.SkinnedMesh(g2,mat);this.arms.frustumCulled=false;
  this.S.mesh.parent.add(this.arms);this.arms.bind(this.S.skel,this.S.mesh.bindMatrix);
  this.S.mesh.visible=false;
  /* always in front: walls and bunkers never cut into the first-person arms and marker */
  this.arms.receiveShadow=true;vmDepth(this.arms);this.gun.traverse(o=>{if(o.isMesh){o.material=o.material.clone();vmDepth(o);}});
  /* the marker in your hands takes the streamed detail: sharp baked normals, the dense mesh, a 4096 colour map */
  this.hook('mk_std');
  this.st=baseState();this.st.gunS=.82;this.st.fpv=true;
  this.off=new THREE.Vector3();
 }
 /* p: the player; cam: the camera (already placed this frame); vm: wanted marker position in camera space */
 update(dt,p,cam,vm){
  const S=this.S,st=this.st,sp=Math.hypot(p.vx,p.vz),C=this.L.CLIPS;
  const ws=(C.walk.speed||1)*S.S,rs=(C.run.speed||1)*S.S;
  /* the first-person arms always hold the standing aim pose: the run clip pumps the shoulders and elbows, which looks like
     the forearms twitching around a steady marker. The walk and run feel comes from the camera and marker bob instead */
  st.mode=0;st.speed=1;
  st.crouch=false;st.slide=false;st.dead=false;st.pitch=Math.min(.9,Math.max(-.9,p.pitch));st.yaw=0;st.floorMove=true;st.ads=true;
  st.rl=p.reload>0?Math.min(1,Math.max(0,1-p.reload/RELOAD_T)):0;st.rlFrac=p.rlFrac||0;this.pump(dt,p);const rw=st.rl>0?Math.min(1,st.rl/.14,(1-st.rl)/.12):0,rws=rw*rw*(3-2*rw);
  this.roll(dt,p);
  /* the arms are posed afresh every third frame (every frame while reloading or pumping); in between arms and marker go along with
     the camera as one piece, which looks the same and saves most of the work */
  const K=this.keep=this.keep||{r:new THREE.Matrix4(),g:new THREE.Matrix4(),v:new THREE.Vector3(),n:0,hot:9,acc:0,k:null,gl:null};K.acc+=dt;
  const lh=!!p.lh,sw=p.sww||0;{const c=this.gun.userData.charm;if(c&&c.position.x>0!==lh)c.position.x*=-1;}/* the charm hangs on the side you see */
  if(st.rl>0||p.pumpT!=null||sw>0||K.lh!==lh||K.k!==this.gun.userData.inner||K.gl!==st.gripL||window.__fpRl){K.lh=lh;K.hot=14;K.k=this.gun.userData.inner;K.gl=st.gripL;}
  S.fpEnd();
  if(K.hot>0)K.hot--;else if(++K.n%3&&K.acc<.06){cam.updateMatrixWorld();
   for(const [o,m] of [[this.root,K.r],[this.gun,K.g]]){_m.copy(m);const e=_m.elements;e[12]+=vm.x-K.v.x;e[13]+=vm.y-K.v.y;e[14]+=vm.z-K.v.z;this.put(o,cam,lh);}
   if(this.gun.userData.charm){swingCharm(this.gun.userData.charm,dt);this.gun.userData.charm.updateMatrixWorld(true);}return;}
  const da=Math.min(.1,K.acc);K.acc=0;
  ownFrame(this.root,this.gun,p.x,p.z,p.yaw+Math.PI,()=>S.update(da,st));
  /* line the marker up with the view (the character's aim follows the camera pitch only part of the way), turning the whole rig
     about the marker so the hands stay on it; a touch inward and up, so it points at the crosshair */
  /* the barrel's line runs to the spot under the crosshair, 15 m ahead, wherever in the view the marker is held */
  if(!window.__tilt)_qTilt.setFromEuler(_eTilt.set(Math.atan2(-vm.y,15)+.5*sw,Math.atan2(vm.x,15),-.11-.1*(p.ads||0)+.35*sw));/* and it is canted a little, so the hopper leans out of the way (more, muzzle up, on its way to the other hand) */
  cam.updateMatrixWorld();_qc.setFromRotationMatrix(cam.matrixWorld).multiply(_qTilt);
  /* reloading: cant the hopper toward the left hand and dip the muzzle, a little lower in view */
  const RV=window.__fpRl||RL_VIEW;if(rws>.001)_qc.multiply(_qr.setFromEuler(new THREE.Euler(RV.rx*rws,RV.ry*rws,RV.rz*rws,'YXZ')));
  this.gun.getWorldQuaternion(_qg);_qdl.copy(_qc).multiply(_qg.invert());
  this.gun.getWorldPosition(_vp);
  this.root.position.sub(_vp).applyQuaternion(_qdl).add(_vp);this.root.quaternion.premultiply(_qdl);
  this.gun.quaternion.premultiply(_qdl);this.root.updateMatrixWorld(true);this.gun.updateMatrixWorld(true);
  /* shift the rig so the marker lands on the first-person spot */
  this.gun.updateMatrixWorld(true);this.gun.getWorldPosition(_v);
  _v2.copy(vm);
  /* reloading: the marker turns about its hopper, which stays where it was in view (just a touch lower), so the hands and
     shoulders hardly move; on a narrow window it slides in only as far as needed to keep the hopper on screen */
  if(rws>.001){const R=this.gun.userData.lid,g=this.gun.scale.x;
   _vh.copy(R&&R.info?R.info.mid:_vh.set(0,.17,.05)).sub(MKG_OFF).multiplyScalar(MKG_K*g);
   const hN=_vn.copy(_vh).applyQuaternion(_qTilt).add(vm),hR=_vh.applyQuaternion(_qr2.copy(_qTilt).multiply(_qr)).add(vm);
   const want=_vw.copy(hN);want.y+=RV.dy;want.z+=RV.dz;
   const ty=Math.tan(cam.fov*Math.PI/360),tx=ty*cam.aspect,dd=Math.max(.1,-want.z);
   want.x=Math.max(-RV.mx*dd*tx,Math.min(RV.mx*dd*tx,want.x));want.y=Math.max(-RV.my*dd*ty,want.y);
   _v2.addScaledVector(want.sub(hR),rws);}
  _v2.applyMatrix4(cam.matrixWorld);_v2.sub(_v);
  this.root.position.add(_v2);this.gun.position.add(_v2);
  this.root.updateMatrixWorld(true);this.gun.updateMatrixWorld(true);
  if(st.rl>0)S.fpReload(st,cam,da,this.root);else S.fpF=null;
  _m.copy(cam.matrixWorld).invert();K.r.multiplyMatrices(_m,this.root.matrixWorld);K.g.multiplyMatrices(_m,this.gun.matrixWorld);K.v.copy(vm);
  if(lh)for(const [o,m] of [[this.root,K.r],[this.gun,K.g]]){_m.copy(m);this.put(o,cam,true);}
  if(this.gun.userData.charm){swingCharm(this.gun.userData.charm,dt);this.gun.userData.charm.updateMatrixWorld(true);}
 }
 /* arms or marker (_m: where it is in the view, held in the right hand) into the world; for the left hand the view is turned over, the marker keeps its own sides */
 put(o,cam,lh){if(lh){_m.premultiply(_mX);if(o===this.gun)_m.multiply(_mX);}_m.premultiply(cam.matrixWorld).decompose(o.position,o.quaternion,o.scale);o.updateMatrixWorld(true);
  }
 setVisible(v){this.root.visible=v;this.gun.visible=v;}
 /* the detail of the marker in hand arrives later: sharp baked normals, the dense mesh, a 4096 colour map */
 hook(model){inHands(model);const gm=[];this.gun.userData.inner.traverse(o=>{if(o.isMesh&&!o.userData.isLid)gm.push(o);});const cur=()=>this.gun.userData.model===model;
  onHD(model+':osn',t=>{if(!cur())return;for(const o of gm){o.material.normalMap=t;o.material.needsUpdate=true;}});
  onHD(model+':base',t=>{if(!cur())return;for(const o of gm){o.material.map=t;o.material.needsUpdate=true;}});
  onHD(model,hd=>{if(!cur())return;for(const o of gm){o.geometry=hd.geometry;o.position.copy(hd.position);o.quaternion.copy(hd.quaternion);o.scale.copy(hd.scale);}
   if(this.gun.userData.lid){const R=prepLid(this.gun,this.S.pod.userData.ballMat);setLid(R,0,0);}});}
 /* switch to another marker from the shop */
 setGun(model,gripL){if(this.gun.userData.model===model){this.st.gripL=gripL||null;return;}const inner=swapGun(this.gun,'hi',model);
  inner.traverse(o=>{if(o.isMesh)fpOwn(o);});this.st.gripL=gripL||null;this.hook(model);if(this.look)dressGun(this.gun,...this.look,true);}
 setLook(skin,charm){this.look=[skin,charm];dressGun(this.gun,skin,charm,true);}
 /* your own sleeves and gloves in the colours of your side */
 setTeam(t){if(this.team===t)return;const S=this.S;if(S.setKnit){S.setKnit(null);S.setKnit=null;}this.team=t;if(!this.mats[t]){this.arms.material=this.mats[t]=soldierMat(t);vmDepth(this.arms);}else this.arms.material=this.mats[t];
  S.pod.userData.ballMat.color.set(t===0?0xff2a86:0x1fc4ff);if(S.outfitId&&S.outfitId!=='none')this.setOutfit(S.outfitId,t);}
 setOutfit(id,team=0){const S=this.S;if(!S.setKnit){const base=this.arms.material;S.setKnit=(o,cool)=>{this.arms.material=o?knitMat(base,o,cool,S.meshInv0.clone().invert(),S.hu,handJoints(S)):base;};}
  return wear(S,id,{team,fp:true}).then(()=>{for(const h of S.outfitParts||[])h.traverse(o=>{if(o.isMesh&&!o.userData.vm){o.userData.vm=1;o.material=o.material.clone();vmDepth(o);}});});}
 /* the train's wheels: a push with every shot, and they roll along slowly as you walk */
 roll(dt,p){if(this.gun.userData.model!=='mk_train')return;const T=this.tr=this.tr||{a:REST,v:0,n:0};if(p.shotN!==T.n){if(p.shotN)T.v=Math.max(-26,T.v-11);T.n=p.shotN;}
  T.v*=Math.max(0,1-2.6*dt);const f=-(p.vx*Math.sin(p.yaw)+p.vz*Math.cos(p.yaw)),w=T.v-f*1.5;if(Math.abs(w)<.02)return;T.a=(T.a+w*dt)%6.28318;turnTrain(this.gun.userData.inner,T.a);}
 /* the scatter marker's wooden pump: back and forward again after a shot, the left hand with it */
 pump(dt,p){if(this.gun.userData.model!=='mk_shot'){this.pk=null;return;}
  if(this.pk!==this.gun.userData.inner){this.pk=this.gun.userData.inner;this.pm=null;this.pk.traverse(o=>{if(o.userData.pump)this.pm=o;});this.gl=(this.st.gripL||[0,-.09,-.3,-.3,.3]).slice();}
  if(p.pumpT==null)return;p.pumpT+=dt;const t=p.pumpT,k=t<.16?0:t<.28?(t-.16)/.12:t<.36?1:t<.5?1-(t-.36)/.14:0,q=k*k*(3-2*k)*.06;if(t>.5)p.pumpT=null;
  if(this.pm)this.pm.position.z=q;const l=this.gl.slice();l[2]+=q*1.1;this.st.gripL=l;}
}
