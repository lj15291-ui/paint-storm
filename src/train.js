/* 聖誕特快: the whole-gun look of the long marker, a little steam train (made in Blender: work/gun/express.py). Its wheels and rods come as
   extra nodes of the model; fit() puts them on both sides of the body, turn() moves them. Marker space: x across, y up, -z forward */
import * as THREE from 'three';
const W1=-.16,W2=-.07,WY=-.1345,PR=.019,ML=.04,HY=-.1215;/* wheel places, crank radius, main rod, height of the piston rod */
export const REST=-.61;/* how the wheels stand when nothing moves (rad) */
export function fit(sc){
 const by={};for(const c of [...sc.children]){by[c.name]=c;sc.remove(c);}
 const g=new THREE.Group();g.name='lod0';g.add(by.lod0);
 for(const s of [-1,1])for(const k of ['wheel','wheel','rodc','rodm','head']){const src=by[k];if(!src)continue;const pv=new THREE.Group(),o=src.clone();o.userData.isLid=true;pv.add(o);pv.name='mv_'+k+(k==='wheel'&&!g.children.some(c=>c.name==='mv_wheel1_'+s)?'1':k==='wheel'?'2':'')+'_'+s;g.add(pv);}
 turn(g,REST);sc.add(g);return sc;
}
const PV=new WeakMap();
function pivots(g){let L=PV.get(g);if(!L){L=[];g.traverse(o=>{const m=/^mv_(\w+?)_(-?1)$/.exec(o.name);if(m)L.push([o,m[1],+m[2]]);});PV.set(g,L);}return L;}
/* a: how far the wheels have turned; rolling forward makes it smaller */
export function turn(g,a){
 for(const [o,k,s] of pivots(g)){const th=s<0?a:a+Math.PI/2,c=Math.cos(th)*PR,q=Math.sin(th)*PR;
  if(k==='wheel1'||k==='wheel2'){o.position.set(s*.044,WY,k==='wheel1'?W1:W2);o.rotation.set(s<0?th+Math.PI:th,s<0?Math.PI:0,0);}
  else if(k==='rodc')o.position.set(s*.0535,WY+q,W2-c);
  else{const dy=HY-(WY+q),dz=Math.sqrt(Math.max(1e-6,ML*ML-dy*dy));if(k==='rodm'){o.position.set(s*.0565,WY+q,W1-c);o.rotation.x=Math.atan2(dy,dz);}else o.position.set(s*.0475,HY,W1-c-dz);}}
}
/* where the steam comes out, and the muzzle */
export const CHIMNEY=new THREE.Vector3(0,.041,-.333);
