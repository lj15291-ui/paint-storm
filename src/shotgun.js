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
function build(list,M=mats(),skinned=k=>k==='steel'){const by={},g=new THREE.Group();for(const [k,g0,x] of list){const q=g0.index?g0.toNonIndexed():g0;if(x)q.applyMatrix4(x);(by[k]=by[k]||[]).push(q);}
 for(const k in by){const pos=[],nor=[],uv=[];for(const q of by[k]){pos.push(...q.attributes.position.array);nor.push(...q.attributes.normal.array);uv.push(...q.attributes.uv.array);}const o=new THREE.BufferGeometry();o.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));o.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));o.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const m=new THREE.Mesh(o,M[k]);m.castShadow=m.receiveShadow=true;m.userData.isLid=true;/* leave it alone when the hopper lid is cut */m.userData.keep=!skinned(k);if(M[k].transparent)m.renderOrder=2;/* finishes cover the steel, the oak stays oak */g.add(m);}
 return g;}
/* ---------- 聖誕雪球槍: a candy-cane barrel, a snow globe for a hopper, a Christmas bauble for a tank ---------- */
let MX=null;
function xmats(){if(MX)return MX;const cane=canvasTex(256,256,(g,w,h)=>{g.fillStyle='#f8f5ef';g.fillRect(0,0,w,h);for(let k=-2;k<6;k++){const p=(x0,x1,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(x0,0);g.lineTo(x1,0);g.lineTo(x1+w,h);g.lineTo(x0+w,h);g.fill();};const x=k*128-w;p(x,x+58,'#d0142c');p(x+74,x+82,'#d0142c');}});cane.wrapS=cane.wrapT=THREE.RepeatWrapping;cane.repeat.set(1,4.5);
 const E=(c,k)=>new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:k,roughness:.35});
 return MX={cane:new THREE.MeshStandardMaterial({map:cane,roughness:.16,envMapIntensity:1.1}),gold:new THREE.MeshStandardMaterial({color:0xf2bd42,roughness:.22,metalness:1,envMapIntensity:1.3}),red:new THREE.MeshStandardMaterial({color:0xc50f28,roughness:.14,metalness:.35,envMapIntensity:1.3}),ribbon:new THREE.MeshStandardMaterial({color:0xc4142c,roughness:.6}),green:new THREE.MeshStandardMaterial({color:0x1d6b35,roughness:.85}),tree:new THREE.MeshStandardMaterial({color:0x2f8a48,roughness:.8}),snow:new THREE.MeshStandardMaterial({color:0xf5f9ff,roughness:.9}),wood:new THREE.MeshStandardMaterial({color:0x6b4425,roughness:.8}),
  glass:new THREE.MeshStandardMaterial({color:0xcfe8ff,roughness:.04,metalness:0,transparent:true,opacity:.2,envMapIntensity:2.4,depthWrite:false}),b0:E(0xff3344,1.6),b1:E(0xffc21a,1.6),b2:E(0x2fd46a,1.4),b3:E(0x33a8ff,1.6),star:E(0xffd23f,1.8)};}
function xparts(n){const L=[],m=(k,g,x)=>L.push([k,g,x]),hi=n>10;
 m('cane',new THREE.CylinderGeometry(.0225,.0225,.35,n,1,true),at(0,Y,-.373,-lay));m('gold',new THREE.TorusGeometry(.0195,.0066,hi?10:5,n),at(0,Y,-.55));m('gold',new THREE.CylinderGeometry(.0262,.0262,.018,n),at(0,Y,-.528,-lay));m('wood',new THREE.CircleGeometry(.014,n),at(0,Y,-.5525,0,Math.PI));m('gold',new THREE.CylinderGeometry(.0285,.0285,.03,n),at(0,Y,-.205,-lay));
 /* a little wreath with a bow where the barrel meets the body */
 {const N=hi?26:9;for(let i=0;i<N;i++){const a=i/N*6.283,r=.043+.003*Math.sin(i*5);m('green',new THREE.IcosahedronGeometry(.0125+.002*Math.sin(i*7),hi?1:0),at(Math.cos(a)*r,Y+Math.sin(a)*r,-.243+.003*Math.sin(i*3),i,i*2));if(hi&&i%4===1)m('b0',new THREE.SphereGeometry(.0052,8,6),at(Math.cos(a)*(r+.002),Y+Math.sin(a)*(r+.002),-.2565));}
  for(const s of [-1,1]){const t=new THREE.TorusGeometry(.0125,.0052,6,hi?14:7);t.scale(1.25,.8,1);m('ribbon',t,at(s*.0135,Y+.05,-.252,0,0,s*.5));m('ribbon',bar(.008,.026,.004,.002,4),at(s*.008,Y+.031,-.255,0,0,s*.35));}m('ribbon',new THREE.SphereGeometry(.0068,8,6),at(0,Y+.0465,-.255));}
 /* fairy lights along the barrel */
 for(let i=0;i<(hi?7:4);i++){const z=-.29-i*(hi?.034:.06);m('b'+i%4,new THREE.SphereGeometry(.0072,hi?10:6,hi?8:4),at(Math.sin(i*1.9)*.008,Y+.0265,z));}
 /* the snow globe */
 const gx=0,gy=.103,gz=-.046,R0=.073;m('gold',new THREE.CylinderGeometry(.044,.05,.018,n),at(gx,gy-.069,gz));m('red',new THREE.CylinderGeometry(.05,.034,.02,n),at(gx,gy-.087,gz));
 {const s=new THREE.SphereGeometry(R0-.004,n,hi?14:6,0,6.2832,Math.PI*.68,Math.PI*.32);m('snow',s,at(gx,gy,gz));m('snow',new THREE.CircleGeometry(Math.sin(Math.PI*.68)*(R0-.004),n),at(gx,gy+Math.cos(Math.PI*.68)*(R0-.004),gz,-Math.PI/2));const y0=gy-.037;
  m('wood',new THREE.CylinderGeometry(.005,.006,.014,8),at(gx,y0+.006,gz));for(let k=0;k<3;k++){m('tree',new THREE.ConeGeometry(.03-.0075*k,.03,hi?14:7),at(gx,y0+.026+k*.0175,gz));if(hi)m('snow',new THREE.ConeGeometry(.017-.0045*k,.0135,12),at(gx,y0+.0352+k*.0175,gz));}m('star',new THREE.OctahedronGeometry(.0072),at(gx,y0+.083,gz));
  if(hi){sd=17;for(let i=0;i<34;i++){const a=rr(0,6.28),b=Math.acos(rr(-.55,1)),r=rr(.035,.064);m('snow',new THREE.SphereGeometry(.0021,5,4),at(gx+Math.sin(b)*Math.cos(a)*r,gy+Math.cos(b)*r,gz+Math.sin(b)*Math.sin(a)*r));}for(const [x,z,k] of [[.026,.012,'b0'],[-.022,.02,'b3'],[.01,-.03,'b1']])m(k,new THREE.BoxGeometry(.013,.012,.013),at(gx+x,y0+.004,gz+z,0,x*40));}
  m('glass',new THREE.SphereGeometry(R0,hi?36:n,hi?24:8),at(gx,gy,gz));}
 /* the bauble */
 {m('red',new THREE.SphereGeometry(.066,n,hi?20:8),at(0,-.258,.252));m('gold',new THREE.TorusGeometry(.0662,.0042,hi?8:4,hi?40:12),at(0,-.258,.252,lay));if(hi)for(let i=0;i<14;i++){const a=i/14*6.283;m('gold',new THREE.OctahedronGeometry(.0062),at(Math.cos(a)*.0605,-.258+(i%2?.031:-.031),.252+Math.sin(a)*.0605));}m('gold',new THREE.CylinderGeometry(.017,.02,.02,n),at(0,-.258,.182,-lay));}
 return L;}
export const buildXmas=std=>assemble(std,v=>v.z>-.212&&!(v.z>.172)&&!(v.y>.014)&&!(v.z>-.01&&v.y>-.022),n=>build(xparts(n),xmats(),k=>false));
/* std: the loaded mk_std; returns the same kind of object */
export const buildShotgun=std=>assemble(std,v=>v.z>-.212&&!(v.z>.172),n=>{const [L,Pp]=parts(n),add=build(L),pump=build(Pp);pump.userData.pump=true;add.add(pump);return add;});
function assemble(std,keepIt,make){
 const scene=new THREE.Group(),v=new THREE.Vector3();
 std.scene.children.forEach((c,li)=>{const o=c.clone(true);o.updateMatrix();
  const g0=c.geometry,P=g0.attributes.position,I=g0.index.array,keep=[],ok=new Uint8Array(P.count);
  for(let i=0;i<P.count;i++){v.fromBufferAttribute(P,i).applyMatrix4(o.matrix);ok[i]=keepIt(v)?1:0;}
  for(let t=0;t<I.length;t+=3)if(ok[I[t]]&&ok[I[t+1]]&&ok[I[t+2]])keep.push(I[t],I[t+1],I[t+2]);
  const g=new THREE.BufferGeometry();for(const k in g0.attributes)g.setAttribute(k,g0.attributes[k]);g.setIndex(new THREE.BufferAttribute(new I.constructor(keep),1));o.geometry=g;
  const add=make(li===0?26:li===1?14:7);
  o.matrix.clone().invert().decompose(add.position,add.quaternion,add.scale);o.add(add);scene.add(o);});
 return {scene,userData:{osn:false}};
}
