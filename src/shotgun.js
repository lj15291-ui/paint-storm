/* 橡木三管: the scatter marker. The receiver, grip and hopper are mk_std's; its barrel and tank are cut away and three barrels in
   clamps, an oak pump and stock, a brass air bottle and a rack of paint tubes are built on. Made from what is already loaded,
   so there is nothing more to download. Everything here is in the marker model's own space (x across, y up, -z forward). */
import * as THREE from 'three';
import {canvasTex} from './world.js';

const Y=-.053;
let sd=3;const R=()=>((sd=(sd*16807)%2147483647)/2147483647),rr=(a,b)=>a+(b-a)*R();
function oak(){const draw=f=>(g,w,h)=>{sd=11;g.fillStyle=f?'#999':'#8f5529';g.fillRect(0,0,w,h);for(let i=0;i<9;i++){const y=rr(0,h),q=g.createLinearGradient(0,y-40,0,y+40);q.addColorStop(0,'rgba(0,0,0,0)');q.addColorStop(.5,f?'rgba(255,255,255,.12)':'rgba(190,120,62,.5)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,y-40,w,80);}
  for(let i=0;i<230;i++){const y=rr(0,h),a=rr(2,9),p=rr(0,6),k=rr(.004,.012);g.strokeStyle=f?`rgba(${R()<.6?'30,30,30':'240,240,240'},${rr(.06,.3)})`:`rgba(${R()<.7?'44,20,7':'206,138,78'},${rr(.06,.34)})`;g.lineWidth=rr(.5,2.4);g.beginPath();for(let x=0;x<=w;x+=16)g.lineTo(x,y+Math.sin(x*k+p)*a);g.stroke();}
  for(let i=0;i<900;i++){g.fillStyle=f?'rgba(0,0,0,.3)':'rgba(30,12,4,.35)';g.fillRect(rr(0,w),rr(0,h),rr(4,22),1);}};
 const c=canvasTex(1024,256,draw(false)),b=canvasTex(1024,256,draw(true),false);for(const t of [c,b]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;}return [c,b];}
/* brushed metal with worn edges to speckle the light */
function brushed(base){const t=canvasTex(256,256,(g,w,h)=>{sd=29;g.fillStyle=base;g.fillRect(0,0,w,h);for(let i=0;i<900;i++){g.fillStyle=`rgba(${R()<.5?'0,0,0':'255,255,255'},${rr(.02,.1)})`;g.fillRect(rr(-20,w),rr(0,h),rr(10,90),1);}});t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;}
let MT=null;
function mats(){if(MT)return MT;const [c,b]=oak();
 return MT={wood:new THREE.MeshStandardMaterial({map:c,bumpMap:b,bumpScale:.5,roughness:.42,metalness:.02,envMapIntensity:.8}),steel:new THREE.MeshStandardMaterial({map:brushed('#3a3d44'),roughness:.36,metalness:.92,envMapIntensity:1.1}),
  black:new THREE.MeshStandardMaterial({color:0x101114,roughness:.72,metalness:.1}),brass:new THREE.MeshStandardMaterial({map:brushed('#b98a3c'),roughness:.3,metalness:.95,envMapIntensity:1.2}),
  pink:new THREE.MeshStandardMaterial({color:0xff2f86,roughness:.3}),blue:new THREE.MeshStandardMaterial({color:0x20b4ff,roughness:.3}),lime:new THREE.MeshStandardMaterial({color:0xa4e02a,roughness:.3})};}
const at=(x,y,z,rx=0,ry=0,rz=0)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(1,1,1));
const lay=Math.PI/2;/* a cylinder laid along z */
/* a bar of rounded-rectangle section along z, bevelled ends */
function bar(w,h,len,r,seg){const s=new THREE.Shape(),a=w/2,b=h/2;s.moveTo(-a+r,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,-b+r);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(-a+r,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,-b+r);s.quadraticCurveTo(-a,-b,-a+r,-b);
 const g=new THREE.ExtrudeGeometry(s,{depth:len-.008,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:seg>10?3:1,curveSegments:seg>10?6:3});g.translate(0,0,-(len-.008)/2);return g;}
/* wood grain along z from the position itself (extruded shapes have awkward UVs) */
function grain(g,k=5){const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv;for(let i=0;i<p.count;i++){const side=Math.abs(n.getX(i))>Math.abs(n.getY(i));u.setXY(i,p.getZ(i)*k*.55,(side?p.getY(i):p.getX(i)+.3)*k);}return g;}
function parts(sg){
 const L=[],P=[],m=(k,g,x)=>L.push([k,g,x]),n=sg;
 const cyl=(k,r0,r1,len,x,y,z,s=n,open=false)=>m(k,new THREE.CylinderGeometry(r1,r0,len,s,1,open),at(x,y,z,-lay));
 /* three barrels, each with a muzzle ring and a dark bore */
 for(const [x,y] of [[-.0195,Y+.014],[.0195,Y+.014],[0,Y-.019]]){cyl('steel',.0158,.0158,.352,x,y,-.374);cyl('steel',.0185,.0185,.02,x,y,-.545);cyl('steel',.0172,.0172,.006,x,y,-.515);m('black',new THREE.CircleGeometry(.0112,n),at(x,y,-.5556,0,Math.PI));m('steel',new THREE.TorusGeometry(.0145,.0036,Math.max(4,n>>2),n),at(x,y,-.5555));}
 /* clamps that hold them together, with bolts */
 for(const z of [-.226,-.49]){const g=new THREE.CylinderGeometry(.0425,.0425,.024,Math.max(8,n),1);m('steel',g,at(0,Y-.002,z,-lay));if(n>10)for(let i=0;i<3;i++){const a=i*2.094+.52;m('brass',new THREE.CylinderGeometry(.0042,.0042,.028,8),at(Math.cos(a)*.0352,Y-.002+Math.sin(a)*.0352,z,-lay));}}
 cyl('steel',.031,.031,.05,0,Y,-.196);/* into the receiver */
 /* top rib with a bead sight */
 m('black',bar(.0085,.008,.27,.002,n),at(0,Y+.0375,-.36));m('brass',new THREE.SphereGeometry(.0052,n>10?12:6,n>10?8:4),at(0,Y+.0455,-.482));
 /* oak stock: a side outline given thickness, with a steel tang and a rubber pad */
 {const s=new THREE.Shape();s.moveTo(-.118,-.034);s.bezierCurveTo(-.17,-.03,-.2,-.05,-.235,-.052);s.lineTo(-.425,-.058);s.lineTo(-.43,-.196);s.bezierCurveTo(-.36,-.19,-.27,-.135,-.21,-.108);s.bezierCurveTo(-.18,-.096,-.15,-.094,-.118,-.084);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.02,bevelEnabled:true,bevelThickness:.0095,bevelSize:.008,bevelSegments:n>10?5:2,curveSegments:n>10?12:5});g.translate(0,0,-.01);g.rotateY(lay);grain(g,4.2);m('wood',g,null);
  m('black',bar(.036,.146,.02,.01,n),at(0,-.127,.443));m('brass',bar(.0375,.149,.005,.01,n),at(0,-.127,.4315));m('steel',bar(.034,.05,.03,.008,n),at(0,-.056,.118));}
 /* the small brass air bottle on the grip's adapter */
 {const c=new THREE.CapsuleGeometry(.0265,.1,n>10?8:3,n);m('brass',c,at(0,-.262,.258,lay));cyl('steel',.012,.012,.05,0,-.262,.185);cyl('black',.0272,.0272,.014,0,-.262,.225);}
 /* spare paint in a rack on the left side */
 {m('black',bar(.012,.03,.1,.003,n),at(-.0415,-.066,-.075));const c=['pink','lime','blue','pink'];for(let i=0;i<4;i++){m(c[i],new THREE.CapsuleGeometry(.0088,.03,n>10?5:2,Math.max(6,n>>1)),at(-.0535,-.058,-.111+i*.0245));m('steel',new THREE.CylinderGeometry(.0094,.0094,.007,Math.max(6,n>>1)),at(-.0535,-.066,-.111+i*.0245));}}
 /* oak pump under the barrels: slides back after every shot */
 {const p=(k,g,x)=>P.push([k,g,x]);p('wood',grain(bar(.063,.05,.15,.016,n),6),at(0,Y-.05,-.315));if(n>10)for(let i=0;i<6;i++)p('black',bar(.0652,.0515,.0032,.0165,4),at(0,Y-.05,-.365+i*.02));for(const x of [-.027,.027])p('steel',new THREE.CylinderGeometry(.0045,.0045,.2,Math.max(5,n>>1)),at(x,Y-.018,-.31,-lay));}
 return [L,P];}
function build(list){const by={},g=new THREE.Group(),M=mats();for(const [k,g0,x] of list){const q=g0.index?g0.toNonIndexed():g0;if(x)q.applyMatrix4(x);(by[k]=by[k]||[]).push(q);}
 for(const k in by){const pos=[],nor=[],uv=[];for(const q of by[k]){pos.push(...q.attributes.position.array);nor.push(...q.attributes.normal.array);uv.push(...q.attributes.uv.array);}const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));o.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const m=new THREE.Mesh(o,M[k]);m.castShadow=m.receiveShadow=true;m.userData.isLid=true;/* leave it alone when the hopper lid is cut */m.userData.keep=k!=='steel';/* finishes cover the steel, the oak stays oak */g.add(m);}
 return g;}
/* std: the loaded mk_std; returns the same kind of object */
export function buildShotgun(std){
 const scene=new THREE.Group(),v=new THREE.Vector3();
 std.scene.children.forEach((c,li)=>{const o=c.clone(true);o.updateMatrix();
  const g0=c.geometry,P=g0.attributes.position,I=g0.index.array,keep=[],ok=new Uint8Array(P.count);
  for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrix);ok[i]=v.z>-.212&&!(v.z>.172)?1:0;}
  for(let t=0;t<I.length;t+=3)if(ok[I[t]]&&ok[I[t+1]]&&ok[I[t+2]])keep.push(I[t],I[t+1],I[t+2]);
  const g=new THREE.BufferGeometry();for(const k in g0.attributes)g.setAttribute(k,g0.attributes[k]);g.setIndex(new THREE.BufferAttribute(new I.constructor(keep),1));o.geometry=g;
  const [L,Pp]=parts(li===0?26:li===1?14:7),add=build(L),pump=build(Pp);pump.userData.pump=true;add.add(pump);
  o.matrix.clone().invert().decompose(add.position,add.quaternion,add.scale);o.add(add);scene.add(o);});
 return {scene,userData:{osn:false}};
}
