/* 珍奶店: a big bubble tea shop at night. In the middle the tea bar goes round a giant cup, one side is the seating with booths and tables, the
   other the kitchen and the store. The same field size and rules as the other maps, and each side is the other one turned half round. The walls
   are the edge of the field: paint stays on them. Each prop is a model (sh_*) when it is there, else a simple shape of the same size. */
import * as THREE from 'three';
import {addMap,canvasTex,HX,HZ} from './world.js';
import {boxG as G,cylG as C,capG as cap,scaleUV as uvs,mat4 as at,mergeAll as merge,drawPair as pair,loadTex as load,drawBoard as board,hsl} from './forest.js';
import {A,loadModel,lodObject,modelBounds} from './assets.js';

/* size of each prop at scale 1 (metres): can = round, box = turned rectangle. m: the model, y: how far it is turned to face +z */
export const KIND={cup:{w:2.3,h:3.5,d:2.3,s:'can',m:'xs_cup'},counter:{w:3.2,h:1.2,d:1.05,s:'box'},booth:{w:2.3,h:1.38,d:1.55,s:'box'},table:{w:1.56,h:.86,d:1.56,s:'can'},barrel:{w:1.2,h:1.7,d:1.2,s:'can'},boxes:{w:1.9,h:2.2,d:1.2,s:'box'},
 sacks:{w:2.4,h:1.2,d:1.4,s:'box'},fridge:{w:1.76,h:2.25,d:.92,s:'box'},shelf:{w:2,h:2.25,d:.6,s:'box'},kiosk:{w:.86,h:1.8,d:.62,s:'box'},plant:{w:1.1,h:1.9,d:1.1,s:'can'},pillar:{w:.72,h:6.3,d:.72,s:'box',code:1},low:{w:4,h:1.05,d:.3,s:'box',code:1},screen:{w:3.6,h:2.25,d:.26,s:'box',code:1}};
/* one half (the pink side, +z); the other half is this one turned by 180 degrees. [kind, x, z, turn, scale] */
const HALF=[['counter',-3.3,3.75,0,1],['counter',-.1,3.75,0,1],['counter',5.15,1.75,Math.PI/2,1],
 /* seating */
 ['pillar',-11,7.4,0,1],['booth',-16.6,3.1,Math.PI/2,1],['table',-13.1,3.4,0,1],['booth',-19.2,8.6,0,1],['table',-15.6,8.9,0,1],['plant',-21.4,12.4,0,1],['table',-8.1,10.9,0,1],['booth',-12.2,13.6,Math.PI/2,1],['table',-16.6,14.8,0,1],
 ['low',-6.4,15.6,Math.PI/2,1],['booth',-18.7,19.4,0,1],['plant',-10.2,18.7,0,.95],['table',-14.6,21.2,0,1],['booth',-3.4,21.7,.0,1],
 /* order here */
 ['kiosk',-1.9,8.3,.12,1],['kiosk',1.1,8.5,-.1,1],
 /* kitchen and store */
 ['pillar',11,7.4,0,1],['fridge',14.4,2.9,0,1],['sacks',9.2,4.9,.18,1],['boxes',18.3,6.6,.1,1],['barrel',14.6,9.2,0,1],['counter',8.6,12.7,0,1],['shelf',20.6,12.3,Math.PI/2,1],['sacks',15.5,13.9,1.35,1],['boxes',4.3,11.8,.34,.92],
 /* dividers: carved wood with a glass band, tall enough to hide behind */
 ['screen',-6.9,5.9,.0,1],['screen',-15.2,11.5,0,1],['screen',-21.24,16.2,0,.9],['screen',-9.2,22.9,Math.PI/2,.9],['screen',7.2,8.6,Math.PI/2,1],['screen',16.9,11.2,0,1],['screen',9.4,16,0,1],['screen',21.4,18.2,0,.8],['screen',.4,18.7,.06,1],
 ['boxes',-6.2,19.6,.3,.95],['barrel',-3.1,12.2,0,1],['low',-1.6,14.6,0,1],['sacks',4.5,23.3,-.2,1],['shelf',14.6,20.2,0,1],['plant',-8.9,3.3,0,1],['boxes',21.2,3.2,1.5,.95],
 ['barrel',2.4,15.9,0,1],['fridge',18.4,20.9,0,1],['shelf',10.2,19.3,Math.PI/2,1],['boxes',6.6,20.1,-.12,1],['sacks',14.2,22.4,.12,1],['barrel',20.8,22.6,0,1]];
export const SPOTS=[['cup',0,0,0,1]];for(const [k,x,z,r,s] of HALF)SPOTS.push([k,x,z,r,s],[k,-x,-z,r+Math.PI,s]);
const r2=v=>Math.round(v*100)/100,CEIL=6.3;
function footprint(k,x,z,ry,s){const K=KIND[k],w=K.w*s,d=K.d*s,h=K.h*s;
 if(K.s==='can'){const r=Math.min(w,d)/2*.94;return {x,z,w:2*r,d:2*r,h,r,shape:'can',kind:k,tag:k};}
 const c=Math.cos(ry),n=Math.sin(ry),P=[];for(const [a,b] of [[1,1],[-1,1],[-1,-1],[1,-1]]){const lx=a*w/2,lz=b*d/2;P.push(r2(x+lx*c+lz*n),r2(z-lx*n+lz*c));}
 const xs=P.filter((_,i)=>i%2===0),zs=P.filter((_,i)=>i%2);return {x,z,w:Math.max(...xs)-Math.min(...xs),d:Math.max(...zs)-Math.min(...zs),h,shape:'box',kind:k,tag:k,poly:P,wall:1};}

/* ---------- surfaces made here, until (or if) their pictures are there ---------- */
let sd=5;const R=()=>((sd=(sd*16807)%2147483647)/2147483647),rr=(a,b)=>a+(b-a)*R();
/* oak boards laid in a herringbone: one tile = 1.6 m */
const floorT=()=>pair(1024,1024,(g,w,h,f)=>{sd=11;g.fillStyle=f?'#888':'#8a5a33';g.fillRect(0,0,w,h);const L=512,B=128;for(let i=-3;i<8;i++)for(let j=-6;j<12;j++){const x=i*B+j*B,y=j*B-i*B;for(const v of [0,1]){g.save();g.translate(x+(v?B:0),y);if(v){g.translate(B,0);g.rotate(Math.PI/2);}board(g,f,0,0,L,B,rr(24,33),rr(33,47));g.restore();}}},11);
/* glazed tiles, 10 x 20 cm */
const tileT=()=>pair(512,512,(g,w,h,f)=>{g.fillStyle=f?'#333':'#b9aa94';g.fillRect(0,0,w,h);for(let y=0;y<8;y++)for(let x=-1;x<4;x++){const X=x*128+(y%2)*64+3,Y=y*64+3,q=g.createLinearGradient(X,Y,X+122,Y+58),l=rr(86,93);q.addColorStop(0,f?'#ddd':hsl(38,42,l));q.addColorStop(1,f?'#bbb':hsl(34,36,l-5));g.fillStyle=q;g.beginPath();g.roundRect(X,Y,122,58,6);g.fill();}},21);
/* wood panels of the lower wall */
const panelT=()=>pair(512,512,(g,w,h,f)=>{for(let i=0;i<4;i++)board(g,f,i*128,0,128,512,rr(22,28),rr(24,32),false);g.fillStyle=f?'#eee':hsl(26,40,36);g.fillRect(0,0,512,44);g.fillStyle=f?'#111':'rgba(20,10,4,.55)';g.fillRect(0,44,512,8);g.fillStyle=f?'#ddd':hsl(24,38,26);g.fillRect(0,440,512,72);},31);
const plasterT=()=>pair(512,512,(g,w,h,f)=>{g.fillStyle=f?'#888':'#b98f63';g.fillRect(0,0,w,h);for(let i=0;i<900;i++){const x=R()*w,y=R()*h,r=rr(6,50),q=g.createRadialGradient(x,y,0,x,y,r),v=R();q.addColorStop(0,f?(v<.5?'rgba(60,60,60,.05)':'rgba(220,220,220,.05)'):v<.5?'rgba(150,104,62,.03)':'rgba(255,232,196,.035)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(x-r,y-r,2*r,2*r);}},41);
/* the street outside at night, soft and out of focus */
const streetT=()=>canvasTex(2048,512,(g,w,h)=>{sd=3;const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#141a35');q.addColorStop(.55,'#3b2f56');q.addColorStop(1,'#241a22');g.fillStyle=q;g.fillRect(0,0,w,h);for(let i=0;i<34;i++){const x=R()*w,W=rr(70,190),H=rr(170,420);g.fillStyle=hsl(rr(225,275),24,rr(9,18));g.fillRect(x,h-H,W,H);for(let a=0;a<W/22-1;a++)for(let b=0;b<H/30-1;b++)if(R()<.42){g.fillStyle=hsl(rr(30,52),82,rr(48,72),.75);g.fillRect(x+8+a*22,h-H+10+b*30,11,15);}}
 g.filter='blur(7px)';for(let i=0;i<150;i++){const x=R()*w,y=h*rr(.35,.98),r=rr(5,24);g.fillStyle=hsl([32,18,340,190,48][i%5],90,64,rr(.25,.7));g.beginPath();g.arc(x,y,r,0,7);g.fill();}g.filter='none';});
const menuT=()=>canvasTex(2048,512,(g,w,h)=>{g.fillStyle='#2c1a10';g.fillRect(0,0,w,h);sd=8;for(let k=0;k<4;k++){const X=k*512+18;g.fillStyle='#fbe6c4';g.fillRect(X,20,476,472);g.fillStyle=['#c9222c','#8a4b1e','#c9222c','#3f7a4a'][k];g.fillRect(X,20,476,74);for(let i=0;i<6;i++){const y=112+i*62;for(const [dx] of [[0],[238]]){const c=hsl([28,34,95,330,268,20][(i+k+(dx?3:0))%6],56,[52,74,50,70,62,36][(i+k)%6]);g.fillStyle='#fff';g.beginPath();g.roundRect(X+16+dx,y,42,50,8);g.fill();g.fillStyle=c;g.beginPath();g.moveTo(X+20+dx,y+10);g.lineTo(X+54+dx,y+10);g.lineTo(X+50+dx,y+47);g.lineTo(X+24+dx,y+47);g.fill();g.fillStyle='#1a0d06';for(let b=0;b<5;b++){g.beginPath();g.arc(X+28+dx+b*4.6,y+42-(b%2)*5,2.7,0,7);g.fill();}g.fillStyle='#5a3218';g.fillRect(X+70+dx,y+12,rr(80,140),9);g.fillStyle='#a87848';g.fillRect(X+70+dx,y+30,rr(40,90),7);}}}});

/* the frosted glass of the dividers: cups and falling pearls left clear in it */
const frostT=()=>canvasTex(1024,480,(g,w,h)=>{sd=23;const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#cdbf9f');q.addColorStop(1,'#b5a27e');g.fillStyle=q;g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=R()<.5?'rgba(255,248,230,.05)':'rgba(110,86,54,.05)';g.fillRect(R()*w,R()*h,rr(1,5),rr(1,5));}
 const line=c=>{g.strokeStyle=c;g.fillStyle=c;},cup=(x,y,z,t)=>{g.save();g.translate(x,y);g.rotate(t);g.scale(z,z);g.lineWidth=6;g.lineJoin='round';g.lineCap='round';g.beginPath();g.moveTo(-58,-60);g.lineTo(-40,100);g.quadraticCurveTo(0,112,40,100);g.lineTo(58,-60);g.stroke();g.beginPath();g.moveTo(-68,-60);g.lineTo(68,-60);g.stroke();g.beginPath();g.moveTo(-60,-66);g.quadraticCurveTo(0,-140,60,-66);g.stroke();g.lineWidth=9;g.beginPath();g.moveTo(8,-104);g.lineTo(30,-176);g.stroke();for(const [a,b] of [[-26,84],[0,88],[26,84],[-36,60],[-12,64],[13,63],[36,59],[-24,40],[1,42],[26,38]]){g.beginPath();g.arc(a,b,10.5,0,7);g.fill();}g.beginPath();g.lineWidth=5;g.moveTo(-52,-8);g.bezierCurveTo(-26,-26,-14,10,8,-6);g.bezierCurveTo(26,-18,38,2,53,-8);g.stroke();g.restore();};
 for(const [c,d] of [['rgba(255,250,236,.55)',2.5],['#7d5a35',0]]){line(c);g.save();g.translate(d,d);cup(w/2,h/2+34,1.28,.05);cup(w/2-300,h/2+62,.84,-.16);cup(w/2+300,h/2+62,.84,.18);sd=29;for(let i=0;i<46;i++){const x=rr(40,w-40),y=rr(36,h-36);if(Math.abs(x-w/2)<130||(Math.abs(Math.abs(x-w/2)-300)<92&&y>h/2-120))continue;g.beginPath();g.arc(x,y,rr(5,13),0,7);g.fill();}g.lineWidth=5;g.strokeRect(22,22,w-44,h-44);g.lineWidth=2;g.strokeRect(34,34,w-68,h-68);g.restore();}});

/* ---------- simple shapes, in the box the model would fill ---------- */
function plainGeo(k){const {w,h,d}=KIND[k],L=[],/* the grain of a post runs up, the grain of a rail along it */
 grain=(g,a,b)=>{const u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,u.getY(i)*b*.6,u.getX(i)*a*.6);return g;},B=(m,x,y,z,a,b,c,ry=0,rx=0)=>L.push([m,m==='wood'&&b>Math.max(a,c)?grain(G(a,b,c),Math.max(a,c),b):m==='frost'?uvs(G(a,b,c),2,1):uvs(G(a,b,c),Math.max(a,c)*.6,b*.6),at(x,y,z,rx,ry)]),Y=(m,x,y,z,r1,r2,hh,n=18)=>L.push([m,C(r1,r2,hh,n),at(x,y,z)]);
 if(k==='counter'){B('wood',0,.5,0,w,1,d-.06);B('stone',0,h-.05,0,w+.04,.1,d+.02);B('tile',0,.52,d/2-.02,w-.2,.7,.03);}
 else if(k==='booth'){for(const s of [-1,1]){B('red',0,.27,s*(d/2-.3),w,.54,.58);}B('red',0,h/2+.1,0,w,h-.2,.26);B('wood',0,h-.05,0,w+.03,.1,.34);for(const s of [-1,1])B('wood',s*(w/2-.03),.42,0,.07,.84,d);}
 else if(k==='table'){Y('wood',0,h-.04,0,w/2-.06,w/2-.08,.08,28);Y('steel',0,h/2,0,.09,.12,h-.1);Y('steel',0,.03,0,.42,.46,.06,24);for(let i=0;i<4;i++){const a=i*1.571+.78;Y('red',Math.cos(a)*w*.4,.47,Math.sin(a)*w*.4,.17,.17,.1);Y('steel',Math.cos(a)*w*.4,.22,Math.sin(a)*w*.4,.03,.13,.44);}}
 else if(k==='barrel'){Y('steel',0,.98,0,w*.42,w*.42,1.16,26);Y('steel',0,h-.09,0,w*.2,w*.42,.18,26);Y('red',0,1.05,0,w*.43,w*.43,.3,26);B('wood',0,.3,0,w*.94,.12,w*.94);for(const a of [-1,1])for(const b of [-1,1])Y('dark',a*w*.36,.12,b*w*.36,.1,.1,.24,10);}
 else if(k==='boxes'){B('card',-w/4,.36,0,w/2-.02,.72,d-.05);B('card',w/4,.36,0,w/2-.04,.72,d-.1);B('card',-w/4+.03,1.08,0,w/2-.06,.72,d-.1);B('card',w/4-.02,1.08,.02,w/2-.02,.72,d-.12);B('card',.05,1.8,0,w*.62,.72,d*.8,.12);}
 else if(k==='sacks'){for(const [x,y,z,r] of [[-.75,.2,-.3,0],[0,.2,-.32,.1],[.75,.2,-.28,-.1],[-.72,.2,.32,.05],[.02,.2,.33,-.06],[.74,.2,.3,.1],[-.4,.58,0,.2],[.38,.58,.02,-.15],[0,.95,0,.08]])L.push(['sack',uvs(new THREE.SphereGeometry(.5,14,10),1.4,1),at(x,y+.02,z,0,r).multiply(new THREE.Matrix4().makeScale(.86,.5,.72))]);}
 else if(k==='fridge'){B('steel',0,h/2,0,w,h,d);for(const s of [-1,1]){B('cold',s*w/4,h/2+.12,d/2+.005,w/2-.14,h-.52,.02);B('dark',s*.05,h/2,d/2+.04,.03,.7,.04);}B('red',0,h-.12,d/2+.01,w-.06,.18,.02);}
 else if(k==='shelf'){for(const s of [-1,1])for(const t of [-1,1])B('dark',s*(w/2-.04),h/2,t*(d/2-.04),.07,h,.07);for(let i=0;i<4;i++)B('wood',0,.12+i*.66,0,w,.06,d);B('wood',0,h/2,0,w-.1,h-.1,.04);for(let i=0;i<3;i++)for(let j=0;j<7;j++)for(const s of [-1,1])Y(j%3===i%3?'dark':'cream',(j-3)*.36,.34+i*.66,s*.17,.12,.12,.36,12);}
 else if(k==='kiosk'){B('white',0,.45,0,w*.55,.9,d*.7);B('white',0,1.3,0,w,1,.14);B('cold',0,1.32,.075,w-.1,.88,.01);B('dark',0,.04,0,w*.8,.08,d);}
 else if(k==='plant'){Y('white',0,.34,0,.42,.32,.68,24);Y('dark',0,.66,0,.38,.38,.06,20);for(let i=0;i<26;i++){const a=i*2.4,u=(i%13)/13,t=.25+u*.85;L.push(['leaf',uvs(new THREE.SphereGeometry(.5,6,4),1,1),at(Math.cos(a)*.2*(1.4-u*.5),.85+u*.75,Math.sin(a)*.2*(1.4-u*.5),0,-a,t).multiply(new THREE.Matrix4().makeScale(.62,.05,.24))]);}}
 else if(k==='pillar'){B('wood',0,h/2,0,w-.08,h,w-.08);B('panel',0,.62,0,w,1.24,w);B('brass',0,1.27,0,w+.03,.05,w+.03);B('brass',0,h-.5,0,w+.02,.06,w+.02);}
 else if(k==='low'){B('panel',0,h/2-.03,0,w,h-.06,d-.06);B('wood',0,h-.03,0,w+.04,.07,d+.04);for(const s of [-1,1])B('wood',s*(w/2-.05),h/2,0,.12,h+.04,d+.02);}
 else if(k==='screen'){for(const x of [-w/2+.06,0,w/2-.06])B('wood',x,h/2,0,.13,h,d);B('panel',0,.5,0,w-.1,.98,d-.1);for(const y of [1.02,1.92,h-.04])B('wood',0,y,0,w,.09,d-.04);for(const s of [-1,1])for(let i=0;i<5;i++)B('wood',s*w/4+(i-2)*.3,2.05,0,.05,.2,.06);B('frost',0,1.47,0,w-.12,.82,.04);}
 else {Y('white',0,h/2,0,w/2,w*.4,h,28);}
 return merge(L);}

/* models that stand in: [model, matrix] at scale 1 and one plain copy for the paint to land on; null = none, the shape made here */
const WHITE={kiosk:0xa8a29a,fridge:0xb4aea6,barrel:0xc4beb4,shelf:0xe8e4dc,sacks:0xc2baac},MS={},TURN={booth:Math.PI/2};
function modelSet(k){if(k in MS)return MS[k];const K=KIND[k],n=K.m||'sh_'+k;if(K.code||!A[n])return MS[k]=null;const src=A[n].scene.children[0],b=modelBounds(n),S=b.size,v=new THREE.Vector3(),q=TURN[k]||0,sw=Math.abs(Math.sin(q))>.7,c=[(b.min.x+b.max.x)/2,b.min.y,(b.min.z+b.max.z)/2];
 const sx=(sw?K.d:K.w)/S.x,sz=(sw?K.w:K.d)/S.z,sy=K.h/S.y,e=K.s==='can'?sy:0,m=new THREE.Matrix4().makeRotationY(q).multiply(new THREE.Matrix4().makeScale(e||sx,sy,e||sz)).multiply(new THREE.Matrix4().makeTranslation(-c[0],-c[1],-c[2])),pos=[];
 src.updateMatrix();src.traverse(o=>{if(!o.isMesh||pos.length)return;const p=o.geometry.attributes.position,ix=o.geometry.index,M=m.clone().multiply(o===src?o.matrix:src.matrix.clone().multiply(o.matrix));for(let i=0;i<ix.count;i++){v.fromBufferAttribute(p,ix.getX(i)).applyMatrix4(M);pos.push(v.x,v.y,v.z);}});
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();return MS[k]={n,m,col:g};}

let built=null;
export function buildShop(scene,Q,onProgress){return built||(built=(async()=>{
 let have=[];try{const r=await fetch('assets/shop.json');if(r.ok)have=await r.json();}catch(e){}
 const T={},jobs=have.map(n=>/\.webp$/.test(n)?load('assets/'+n).then(t=>{T[n.replace(/^sh_t_|\.webp$/g,'')]=t;if(/_h\./.test(n))t.colorSpace=THREE.NoColorSpace;}):loadModel(n));jobs.push(loadModel('xs_cup'));let d=0;await Promise.all(jobs.map(j=>j.catch(()=>{}).then(()=>onProgress&&onProgress(++d,jobs.length))));
 make(scene,Q,T);return true;})());}
const CM=new THREE.MeshBasicMaterial();
function make(scene,Q,T){
 const grp=new THREE.Group();grp.name='shop';grp.visible=false;scene.add(grp);const o=new THREE.Object3D(),bunkers=[],obs=[],geos={};
 const S=(k,p,o)=>{const [c,h]=T[k]?[T[k],T[k+'_h']||null]:p?p():[null,null];return new THREE.MeshStandardMaterial({map:c,bumpMap:h,...o});},flat=(c,r,m=0,x={})=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...x});
 const wood=pair(512,512,(g,w,h,f)=>{sd=77;for(let i=0;i<4;i++)board(g,f,0,i*128,512,128,rr(23,30),rr(34,42));},19);
 const M={wood:new THREE.MeshStandardMaterial({map:wood[0],bumpMap:wood[1],bumpScale:.6,roughness:.55}),panel:S('panel',panelT,{bumpScale:.8,roughness:.6}),tile:S('tile',tileT,{bumpScale:.8,roughness:.22,color:0xa79a86}),stone:flat(0xc9bba4,.25),steel:flat(0xc9ced3,.28,.85),red:flat(0x8f141b,.6),dark:flat(0x1f1713,.5,.3),
  card:flat(0xb98b57,.85),sack:flat(0xcbb088,.95),white:flat(0xf3ece0,.4),cream:flat(0xe8cfa2,.4),leaf:flat(0x3f7a3a,.6,0,{side:THREE.DoubleSide}),brass:flat(0xd9a441,.3,.8),frost:(t=>new THREE.MeshStandardMaterial({map:t,roughness:.3,emissive:0xffd9a0,emissiveMap:t,emissiveIntensity:.13}))((t=>{t.wrapS=THREE.RepeatWrapping;return t;})(frostT())),cold:flat(0xbfeaf5,.15,0,{emissive:0x7fc8dc,emissiveIntensity:.55})};
 for(const [k,x,z,ry,s] of SPOTS){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;const m0=modelSet(k);let mesh;
  if(m0){const l=lodObject(m0.n,[0,11,22]);l.traverse(q=>{if(q.isMesh&&q.material.metalness>.6)q.material.metalness=k==='barrel'?.45:.8;if(q.isMesh&&WHITE[k])q.material.color.setHex(WHITE[k]);});const t=new THREE.Group();t.matrixAutoUpdate=false;t.matrix.copy(m0.m);t.add(l);const u=new THREE.Group();u.scale.setScalar(s);u.add(t);g.add(u);mesh=new THREE.Mesh(m0.col,CM);}
  else mesh=new THREE.Mesh((geos[k]||(geos[k]={geo:plainGeo(k),at:[]})).geo,CM);
  mesh.scale.setScalar(s);mesh.visible=false;g.add(mesh);grp.add(g);g.updateMatrixWorld(true);if(!m0)geos[k].at.push(mesh.matrixWorld.clone());
  g.userData.col=mesh;g.userData.id=k;g.userData.box=new THREE.Box3().setFromObject(mesh);bunkers.push(g);obs.push(footprint(k,x,z,ry,s));}
 for(const k in geos){const q=geos[k],im=new THREE.InstancedMesh(q.geo,q.geo.userData.mats.map(n=>M[n]),q.at.length);q.at.forEach((x,i)=>im.setMatrixAt(i,x));im.castShadow=im.receiveShadow=true;im.frustumCulled=false;grp.add(im);}
 const plane=(w,h,mt,x,y,z,ry=0,rx=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mt);m.position.set(x,y,z);m.rotation.set(rx,ry,0,'YXZ');m.receiveShadow=true;grp.add(m);return m;},rep=(t,x,y)=>{if(!t)return t;t=t.clone();t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(x,y);t.anisotropy=8;t.needsUpdate=true;return t;};
 const on=(m,x,y)=>{const q=m.clone();q.map=rep(m.map,x,y);q.bumpMap=rep(m.bumpMap,x,y);return q;};
 /* floor: polished oak, tiles in the kitchen half of each side */
 {const f=S('floor',floorT,{bumpScale:.5,roughness:.62,envMapIntensity:.7});plane(2*HX+1,2*HZ+1,on(f,(2*HX+1)/2.6,(2*HZ+1)/2.6),0,0,0,0,-PI2);}
 /* the kitchen half of each side is tiled */
 {const t=pair(512,512,(g,w,h,f)=>{sd=5;g.fillStyle=f?'#444':'#8d7a66';g.fillRect(0,0,w,h);for(let i=0;i<4;i++)for(let j=0;j<4;j++){const dk=(i+j)%2,l=dk?rr(27,31):rr(66,72);g.fillStyle=f?'#ccc':dk?hsl(16,42,l):hsl(36,40,l);g.beginPath();g.roundRect(i*128+2,j*128+2,124,124,5);g.fill();for(let k=0;k<26;k++){g.fillStyle=f?'rgba(90,90,90,.08)':'rgba(90,55,30,.05)';g.beginPath();g.arc(i*128+rr(8,120),j*128+rr(8,120),rr(3,22),0,7);g.fill();}}},61),m=new THREE.MeshStandardMaterial({map:t[0],bumpMap:t[1],bumpScale:.5,roughness:.62,envMapIntensity:.6,polygonOffset:true,polygonOffsetFactor:-.5});
  const x0=7.6,W=HX-x0,L=HZ-1.2;for(const q of [1,-1]){const p=plane(W,L,on(m,W/1.5,L/1.5),q*(x0+W/2),.003,q*(1.2+L/2),0,-PI2);p.renderOrder=-6;}
  const br=new THREE.InstancedMesh(G(1,1,1),M.brass,4);let n=0;for(const q of [1,-1]){o.rotation.set(0,0,0);o.position.set(q*x0,.004,q*(1.2+L/2));o.scale.set(.07,.012,L);o.updateMatrix();br.setMatrixAt(n++,o.matrix);o.position.set(q*(x0+W/2),.004,q*1.2);o.scale.set(W,.012,.07);o.updateMatrix();br.setMatrixAt(n++,o.matrix);}br.frustumCulled=false;grp.add(br);}
 /* cups of bubble tea that people left on the counters, the tables and the low walls */
 {const P=[],N=[],K=[],add=(g,c,y=0,x=0,rz=0)=>{g=g.index?g.toNonIndexed():g;g.applyMatrix4(at(x,y,0,0,0,rz));const p=g.attributes.position;P.push(...p.array);N.push(...g.attributes.normal.array);for(let i=0;i<p.count;i++){const q=typeof c==='function'?c(p.getY(i),Math.atan2(p.getZ(i),p.getX(i))):c;K.push(q.r,q.g,q.b);}},col=h=>new THREE.Color(h),tea=col(0xc58f58),milk=col(0xf0dcb8),prl=col(0x1a0d07);
  add(new THREE.CylinderGeometry(.044,.034,.13,14,6,true),y=>y<-.03?prl:y>.045?milk:tea,.065);add(new THREE.SphereGeometry(.045,14,6,0,6.283,0,1.571),col(0xfbf6ea),.13);add(new THREE.CylinderGeometry(.0058,.0058,.12,7),col(0xd2202c),.2,.012,-.16);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(K,3));const L=[];sd=17;
  for(const [k,x,z,ry,q] of SPOTS){const n={counter:4,table:3,low:2}[k];if(!n)continue;const K0=KIND[k];for(let i=0;i<n;i++){const a=R()*6.28,l=k==='table'?[Math.cos(a)*.3*R(),Math.sin(a)*.3*R()]:[(i-(n-1)/2)*K0.w*.24+rr(-.25,.25),(R()-.5)*K0.d*(k==='low'?.2:.5)],c=Math.cos(ry),s2=Math.sin(ry);L.push([x+l[0]*c+l[1]*s2,K0.h*q+(k==='table'?-.0:0),z-l[0]*s2+l[1]*c,rr(1,1.35),R()*6]);}}
  const im=new THREE.InstancedMesh(g,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.3}),L.length);L.forEach(([x,y,z,q,r],i)=>{o.position.set(x,y,z);o.rotation.set(0,r,0);o.scale.setScalar(q);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.frustumCulled=false;grp.add(im);}
 /* strings of little bulbs from beam to beam */
 {const B=[],cd=[];for(const x of [-13.5,-4.5,4.5,13.5])for(let z=-HZ+2.4;z<HZ-3;z+=8.06){const p=u=>[x+(u-.5)*1.6*(z%2?1:-1),CEIL-.45-Math.sin(u*Math.PI)*.75,z+u*8.06];for(let i=0;i<12;i++){cd.push(...p(i/12),...p((i+1)/12));B.push(p((i+.5)/12));}}
  const im=new THREE.InstancedMesh(new THREE.SphereGeometry(.05,7,6),new THREE.MeshBasicMaterial({color:new THREE.Color(0xffc987).multiplyScalar(1.7),toneMapped:false}),B.length);B.forEach((q,i)=>{o.position.set(q[0],q[1]-.05,q[2]);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.frustumCulled=false;grp.add(im);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(cd,3));grp.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x1c120b})));}
 /* light on the floor under the lamps, dark where things stand */
 const lamps=[];for(let z=-24;z<=24;z+=8)for(const x of [-18,-9,0,9,18])lamps.push([x,z]);
 {const D=62,N=1024,px=v=>(v/D+.5)*N,t=canvasTex(N,N,g=>{g.fillStyle='#6f645a';g.fillRect(0,0,N,N);const u=N/D;g.globalCompositeOperation='lighter';for(const [x,z] of lamps){const q=g.createRadialGradient(px(x),px(z),0,px(x),px(z),5.2*u);q.addColorStop(0,'rgba(66,52,34,1)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,N,N);}g.globalCompositeOperation='source-over';
   for(const b of obs)for(const [bl,al,k] of [['blur(9px)',.5,1.16],['blur(3px)',.55,1.03]]){g.save();g.filter=bl;g.fillStyle=`rgba(38,20,10,${al})`;g.beginPath();if(b.poly)for(let i=0;i<4;i++)g.lineTo(px(b.x+(b.poly[i*2]-b.x)*k),px(b.z+(b.poly[i*2+1]-b.z)*k));else g.arc(px(b.x),px(b.z),b.r*k*u,0,7);g.fill();g.restore();}
   g.save();g.filter='blur(8px)';g.strokeStyle='rgba(40,20,10,.55)';g.lineWidth=16;g.strokeRect(px(-HX),px(-HZ),2*HX*u,2*HZ*u);g.restore();});t.colorSpace=THREE.NoColorSpace;
  const m=new THREE.Mesh(new THREE.PlaneGeometry(D,D),new THREE.MeshBasicMaterial({map:t,blending:THREE.CustomBlending,blendSrc:THREE.DstColorFactor,blendDst:THREE.SrcColorFactor,transparent:true,depthWrite:false,fog:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));m.rotation.x=-PI2;m.position.y=.006;m.renderOrder=-5;grp.add(m);}
 /* walls: panels below; along the sides big windows to the street between posts; behind each start the tiled wall with the menu */
 const wall=S('plaster',plasterT,{roughness:.9});street(grp,T.street||streetT(),!!T.street);const posts=[],bars=[];
 for(const s of [-1,1]){const L=2*HZ,ry=-s*PI2;plane(L,1.2,on(M.panel,L/1.2,1),s*HX,.6,0,ry);plane(L,CEIL-4.4,on(wall,L/3,.62),s*HX,(CEIL+4.4)/2,0,ry);
  for(let i=0;i<=10;i++)posts.push([s*(HX-.02),-HZ+i*L/10,.34]);for(const y of [1.24,4.38,3.3])bars.push([s*(HX-.02),y,0,L,y===3.3?.07:.16,0]);for(let i=0;i<20;i++)if(i%2)posts.push([s*(HX-.01),-HZ+(i)*L/20,.08]);}
 for(const s of [-1,1]){const L=2*HX,ry=s>0?Math.PI:0;plane(L,1.2,on(M.panel,L/1.2,1),0,.6,s*HZ,ry);plane(L,2.1,on(M.tile,L/1.6,1.3),0,2.25,s*HZ,ry);plane(L,CEIL-3.3,on(wall,L/3,1),0,(CEIL+3.3)/2,s*HZ,ry);
  const mt=T.menu||menuT(),mm=new THREE.MeshStandardMaterial({map:mt,emissive:0xffffff,emissiveMap:mt,emissiveIntensity:.3,roughness:.6,color:0xb8b0a6});if(T.menu)for(const i of [0,1]){const p=plane(7.2,2.84,mm,(i?3.75:-3.75)*(s>0?-1:1),4.72,s*(HZ-.07),ry),v=p.geometry.attributes.uv;for(let j=0;j<4;j++)v.setY(j,(1-v.getY(j)+i)/2);}else plane(18,2.79,mm,0,4.55,s*(HZ-.06),ry);bars.push([0,3.32,s*(HZ-.02),L,.08,1],[0,1.24,s*(HZ-.02),L,.12,1]);
  /* a neon cup in the side's colour: you always know which way is home */
  for(const x of [-15.2,-9.2,9.2,15.2])grp.add(neon(s>0?0xff2f86:0x25baff,x,4.45,s*(HZ-.1),ry));}
 {const stand=G(1,1,1),lie=G(1,1,1);for(const [g,a,b] of [[stand,.2,3.6],[lie,14,.1]]){const u=g.attributes.uv;for(let i=0;i<u.count;i++)g===stand?u.setXY(i,u.getY(i)*b,u.getX(i)*a):u.setXY(i,u.getX(i)*a,u.getY(i)*b);}
  const put=(g,L,f)=>{const im=new THREE.InstancedMesh(g,M.wood,L.length);L.forEach((q,i)=>{o.rotation.set(0,0,0);f(q);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.receiveShadow=true;im.frustumCulled=false;grp.add(im);};
  put(stand,posts,([x,z,w])=>{o.position.set(x,w>.2?CEIL/2:2.8,z);o.scale.set(w>.2?.3:.08,w>.2?CEIL:3.2,w);});put(lie,bars,([x,y,z,l,h,al])=>{o.position.set(x,y,z);o.scale.set(al?l:.12,h,al?.12:l);});}
 /* ceiling with beams, and the lamps: brass shades on cords, warm light inside */
 plane(2*HX,2*HZ,new THREE.MeshBasicMaterial({color:0x3a2415}),0,CEIL,0,0,PI2);
 {const B=[];for(let z=-HZ+2.4;z<HZ;z+=4.03)B.push([0,CEIL-.16,z,2*HX,.3,.24]);for(const x of [-11,0,11])B.push([x,CEIL-.34,0,.3,.34,2*HZ]);const im=new THREE.InstancedMesh(G(1,1,1),new THREE.MeshStandardMaterial({map:wood[0],color:0x9a7a5c,roughness:.8,emissive:0x2c1a0e,emissiveIntensity:1}),B.length);B.forEach(([x,y,z,a,b,c],i)=>{o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.set(a,b,c);o.updateMatrix();im.setMatrixAt(i,o.matrix);});im.frustumCulled=false;grp.add(im);}
 {const pr=[];for(let i=0;i<=12;i++){const a=i/12*1.42;pr.push(new THREE.Vector2(.05+Math.sin(a)*.4,.3-(1-Math.cos(a))*.36));}const sh=new THREE.LatheGeometry(pr,22),shade=new THREE.InstancedMesh(sh,new THREE.MeshStandardMaterial({color:0xb3202a,roughness:.35,metalness:.2,side:THREE.DoubleSide,emissive:0x5a0c08,emissiveIntensity:.5}),lamps.length),bulb=new THREE.InstancedMesh(new THREE.SphereGeometry(.12,14,10),new THREE.MeshBasicMaterial({color:new THREE.Color(0xffd49a).multiplyScalar(2.4),toneMapped:false}),lamps.length),cd=[];
  lamps.forEach(([x,z],i)=>{const y=4.05;o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();shade.setMatrixAt(i,o.matrix);o.position.y=y+.04;o.updateMatrix();bulb.setMatrixAt(i,o.matrix);cd.push(x,y+.3,z,x,CEIL,z);});for(const m of [shade,bulb]){m.frustumCulled=false;grp.add(m);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(cd,3));grp.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x140c07})));}
 addMap('shop',{group:grp,obs,bunkers,wall:CEIL,light:{sky:0xffe6c6,gnd:0x6a4428,amb:.72,sun:0xffd9a4,sunI:1.75,sunP:[-9,36,13],fill:0x9db8ff,fillI:.22,fillP:[16,14,-16],bg:new THREE.Color(0x120c08),fog:[0x2a1c12,55,170],env:null}});
}
const PI2=Math.PI/2;
/* the street in front of the windows, a real one: pavement, wet road, and the shops on the other side standing 9 m away, so that there is ground
   when you look down and everything moves as you walk. The road mirrors the shops: they hang upside down under it and shine through where it is wet */
const wetT=()=>canvasTex(2048,1024,(g,w,h)=>{sd=61;const m=h/9,pave=2.1*m,kerb=.18*m;g.clearRect(0,0,w,h);
 g.fillStyle='rgba(30,27,32,.62)';g.fillRect(0,0,w,h);for(let i=0;i<9000;i++){g.fillStyle=R()<.5?'rgba(74,70,78,.16)':'rgba(4,4,8,.2)';g.fillRect(R()*w,R()*h,rr(1,4),rr(1,4));}
 g.globalCompositeOperation='destination-out';for(let i=0;i<46;i++){const x=R()*w,y=rr(pave+40,h),a=rr(40,230),b=rr(12,56),q=g.createRadialGradient(0,0,0,0,0,1),l=rr(.25,.7);q.addColorStop(0,`rgba(0,0,0,${l})`);q.addColorStop(.6,`rgba(0,0,0,${l*.8})`);q.addColorStop(1,'rgba(0,0,0,0)');g.save();g.translate(x,y);g.scale(a,b);g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore();}
 g.globalCompositeOperation='source-over';g.fillStyle='rgba(196,186,160,.55)';for(let x=-60;x<w;x+=3*m){g.fillRect(x,pave+3.9*m,1.7*m,.11*m);}for(let i=0;i<900;i++){g.fillStyle='rgba(22,20,24,.5)';g.fillRect(R()*w,pave+3.9*m+R()*.12*m,rr(2,12),rr(1,3));}
 /* pavement: square slabs, darker where the rain stands */
 g.fillStyle='rgba(58,52,50,.94)';g.fillRect(0,0,w,pave);const s=w/48;for(let y=0;y*s<pave;y++)for(let x=0;x<48;x++){const l=rr(20,29);g.fillStyle=hsl(rr(18,32),8,l,.94);g.fillRect(x*s+1.5,y*s+1.5,s-3,s-3);}for(let i=0;i<30;i++){g.globalCompositeOperation='destination-out';const x=R()*w,y=R()*pave,q=g.createRadialGradient(0,0,0,0,0,1);q.addColorStop(0,'rgba(0,0,0,.42)');q.addColorStop(1,'rgba(0,0,0,0)');g.save();g.translate(x,y);g.scale(rr(40,150),rr(10,34));g.fillStyle=q;g.fillRect(-1,-1,2,2);g.restore();}g.globalCompositeOperation='source-over';
 g.fillStyle='rgba(118,108,98,.96)';g.fillRect(0,pave-kerb,w,kerb);g.fillStyle='rgba(8,7,8,.8)';g.fillRect(0,pave,w,.07*m);for(let x=0;x<w;x+=1.1*m){g.fillStyle='rgba(20,18,18,.7)';g.fillRect(x,pave-kerb,3,kerb);}
 /* light that falls out of our own windows, and out of the shops over there */
 for(const [y0,y1,c] of [[0,2.6*m,'255,196,120'],[h,h-2.8*m,'255,150,84']]){const q=g.createLinearGradient(0,y0,0,y1);q.addColorStop(0,`rgba(${c},.42)`);q.addColorStop(1,`rgba(${c},0)`);g.globalCompositeOperation='source-atop';g.fillStyle=q;g.fillRect(0,Math.min(y0,y1),w,Math.abs(y1-y0));}g.globalCompositeOperation='source-over';});
function street(grp,st,pic){const D=9,H=8.6,W=H*(pic?st.image.width/st.image.height:4),L=2*HZ+44,wet=wetT(),
  /* wet asphalt pulls lights into soft streaks */blur=canvasTex(1024,512,(g,w,h)=>{g.filter='blur(3px)';g.drawImage(st.image,0,0,w,h);g.filter='blur(5px)';for(let i=1;i<9;i++){g.globalAlpha=1/(i+1);g.drawImage(st.image,0,(i%2?1:-1)*i*5,w,h);}}),
  sky=canvasTex(8,256,(g,w,h)=>{const q=g.createLinearGradient(0,h,0,0);q.addColorStop(0,'#2c2036');q.addColorStop(.18,'#1a1730');q.addColorStop(1,'#080a16');g.fillStyle=q;g.fillRect(0,0,w,h);});wet.wrapS=st.wrapS=blur.wrapS=THREE.MirroredRepeatWrapping;wet.wrapT=st.wrapT=blur.wrapT=THREE.ClampToEdgeWrapping;wet.anisotropy=8;
 const add=(w,h,mt,x,y,ry,rx=0,ro=0)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),mt);m.position.set(x,y,0);m.rotation.set(rx,ry,0,'YXZ');m.renderOrder=ro;grp.add(m);return m;};
 for(const s of [-1,1]){const ry=-s*PI2,x=s*(HX+D),up=st.clone(),dn=blur.clone(),f=pic?-1:1;/* loadTex pictures are stored top row first */
  for(const [q,k] of [[up,f],[dn,-1]]){q.repeat.set(L/W,k);q.offset.set(s>0?.37:0,k<0?1:0);q.needsUpdate=true;}
  add(L,H,new THREE.MeshBasicMaterial({map:up,color:0xf2ecf6,fog:false}),x,H/2-.02,ry);add(L,H,new THREE.MeshBasicMaterial({map:dn,color:0xe6dade,fog:false}),x,-H/2-.02,ry);
  add(L,16,new THREE.MeshBasicMaterial({map:sky,fog:false}),x+s*.1,H+7.9,ry);
  const t=wet.clone();t.repeat.set(L/18,1);t.needsUpdate=true;const g=new THREE.Mesh(new THREE.PlaneGeometry(L,D),new THREE.MeshBasicMaterial({map:t,color:0xc4b8b4,transparent:true,depthWrite:false,fog:false}));g.rotation.set(-PI2,0,s*PI2);g.position.set(s*(HX+D/2),.012,0);g.renderOrder=-4;grp.add(g);}}
/* a cup with a straw drawn in light */
function neon(col,x,y,z,ry){const g=new THREE.Group(),m=new THREE.MeshBasicMaterial({color:new THREE.Color(col).multiplyScalar(1.7),toneMapped:false}),tube=(P,r=.035)=>g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(p[0],p[1],0)),false,'catmullrom',.02),P.length*8,r,6),m));
 tube([[-.75,.55],[-.5,-.95],[.5,-.95],[.75,.55]]);tube([[-.9,.55],[.9,.55]]);tube([[-.8,.6],[-.6,1],[0,1.18],[.6,1],[.8,.6]]);tube([[.15,-.1],[.42,1.75]],.045);const b=new THREE.InstancedMesh(new THREE.SphereGeometry(.09,10,8),m,7),o=new THREE.Object3D();[[-.32,-.78],[0,-.8],[.32,-.78],[-.18,-.56],[.16,-.55],[-.36,-.4],[.36,-.38]].forEach(([a,c],i)=>{o.position.set(a,c,0);o.updateMatrix();b.setMatrixAt(i,o.matrix);});g.add(b);g.position.set(x,y,z);g.rotation.y=ry;return g;}
