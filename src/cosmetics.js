/* looks only, no effect on play: finishes for the markers and the charms that hang from them.
   Both come from the first version of the game; the finishes are now laid over the markers' own surface detail. */
import * as THREE from 'three';

export const RAR=[{n:'普通',c:'#a9b4c9'},{n:'稀有',c:'#4aa8ff'},{n:'史詩',c:'#b978ff'},{n:'傳說',c:'#ffb81c'}];
const hx6=n=>'#'+('000000'+(n>>>0).toString(16)).slice(-6);
export const SKINS=[
 {id:'none',n:'原廠塗裝',rar:0,price:0},
 {id:'s0',n:'經典黑金',rar:0,price:100,pat:'plain',base:0x23272f,acc:0xffd23f,m:.82,r:.34},
 {id:'s1',n:'軍綠烤漆',rar:0,price:150,pat:'plain',base:0x3b4a2f,acc:0xc9b458,m:.5,r:.5},
 {id:'s2',n:'荒漠沙',rar:0,price:150,pat:'plain',base:0x8a7650,acc:0x3a3326,m:.5,r:.5},
 {id:'s3',n:'叢林迷彩',rar:1,price:300,pat:'camo',base:0x2f3a22,acc:0xc9b458,cols:['#566a36','#6b4f2e','#161a10'],m:.3,r:.6},
 {id:'s4',n:'沙漠數位',rar:1,price:300,pat:'pixel',base:0x9a8458,acc:0x2b2418,cols:['#b49a6a','#7a6642','#d2bd8c','#574830'],m:.3,r:.65},
 {id:'s5',n:'碳纖維',rar:1,price:400,pat:'carbon',base:0x15171b,acc:0xff3b3b,m:.4,r:.3},
 {id:'s6',n:'賽車條紋',rar:1,price:350,pat:'stripe',base:0x16264a,acc:0x2fa8ff,m:.6,r:.3},
 {id:'s7',n:'警示黃黑',rar:2,price:500,pat:'hazard',base:0xf2c200,acc:0x15171d,m:.4,r:.45},
 {id:'s8',n:'蜂巢電路',rar:2,price:600,pat:'hex',base:0x0c1218,acc:0x35e8e0,emis:1,m:.7,r:.35},
 {id:'s9',n:'烈焰',rar:2,price:650,pat:'flame',base:0x120c0a,acc:0xff6a1a,emis:1,m:.5,r:.4},
 {id:'s10',n:'噴漆塗鴉',rar:2,price:700,pat:'splash',base:0x1c1e26,acc:0xff3b57,m:.3,r:.4},
 {id:'s11',n:'銀河星雲',rar:3,price:900,pat:'galaxy',base:0x070716,acc:0xb072ff,emis:1,m:.6,r:.25},
 {id:'s12',n:'熔岩裂紋',rar:3,price:1000,pat:'lava',base:0x14100e,acc:0xff7a1a,emis:1,m:.3,r:.6},
 {id:'s13',n:'鍍金',rar:3,price:1200,pat:'plain',base:0xd9a82e,acc:0x2b2f3a,m:1,r:.16},
 {id:'s14',n:'鏡面鉻',rar:3,price:1200,pat:'plain',base:0xdfe5ee,acc:0x15171d,m:1,r:.07},
 {id:'s15',n:'極光全息',rar:3,price:1500,pat:'holo',base:0x9fb8e8,acc:0xffffff,emis:.35,m:.85,r:.18},
 {id:'x1',n:'糖果手杖',rar:0,sea:'xmas26',price:0,pat:'candy',base:0xf6f4ef,acc:0xd01f33,m:.05,r:.3},
 {id:'x2',n:'聖誕包裝紙',rar:1,sea:'xmas26',price:0,pat:'wrap',base:0xb5162a,acc:0xffd34a,m:.2,r:.4},
 {id:'x3',n:'薑餅屋',rar:1,sea:'xmas26',price:0,pat:'ginger',base:0x8a4f24,acc:0xfdf6ea,m:0,r:.75},
 {id:'x4',n:'雪夜星光',rar:2,sea:'xmas26',price:0,pat:'flake',base:0x0d2147,acc:0xbfe4ff,emis:.9,m:.5,r:.3},
 {id:'x5',n:'北極光',rar:3,sea:'xmas26',price:0,pat:'aurora',base:0x06142a,acc:0xffffff,emis:.9,m:.6,r:.25}
];
export const CHARMS=[
 {n:'不掛吊飾',rar:0,price:0,id:'none'},
 {n:'幸運骰子',rar:0,price:80,id:'dice'},
 {n:'迷你漆彈',rar:0,price:80,id:'ball'},
 {n:'小辣椒',rar:1,price:150,id:'chili'},
 {n:'金幣',rar:1,price:200,id:'coin'},
 {n:'流星',rar:2,price:300,id:'star'},
 {n:'骷髏頭',rar:2,price:350,id:'skull'},
 {n:'皇冠',rar:3,price:600,id:'crown'},
 {n:'小糖果手杖',rar:0,sea:'xmas26',price:0,id:'candy'},
 {n:'聖誕球',rar:0,sea:'xmas26',price:0,id:'orna'},
 {n:'小禮物',rar:0,sea:'xmas26',price:0,id:'gift'},
 {n:'叮噹鈴',rar:1,sea:'xmas26',price:0,id:'bell'},
 {n:'小雪人',rar:1,sea:'xmas26',price:0,id:'snowman'},
 {n:'迷你聖誕樹',rar:2,sea:'xmas26',price:0,id:'tree'},
 {n:'雪花水晶',rar:3,sea:'xmas26',price:0,id:'flake'}
];
export const skinOf=id=>SKINS.find(s=>s.id===id)||SKINS[0],charmOf=id=>CHARMS.find(c=>c.id===id)||CHARMS[0];

/* ---------- the finishes ---------- */
const skinCache={};
function skinTexOf(sk){
 const key=sk.id;if(skinCache[key])return skinCache[key];
 const N=256,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d');
 let e=null,eg=null;
 if(sk.emis){e=document.createElement('canvas');e.width=e.height=N;eg=e.getContext('2d');eg.fillStyle='#000';eg.fillRect(0,0,N,N);}
 let seed=((sk.price||1)*7+13+sk.n.length*31)>>>0;const rn=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 g.fillStyle=hx6(sk.base!==undefined?sk.base:sk.col);g.fillRect(0,0,N,N);
 const wrap=fn=>{for(const ox of [-N,0,N])for(const oy of [-N,0,N])fn(ox,oy);};
 const A=hx6(sk.acc!==undefined?sk.acc:0xffffff);
 const pat=sk.pat||'plain';
 if(pat==='camo'){
  for(let L=0;L<3;L++){g.fillStyle=sk.cols[L];for(let i=0;i<14;i++){const x=rn()*N,y=rn()*N,rx=14+rn()*26,ry=8+rn()*16,a=rn()*3.14;wrap((ox,oy)=>{g.beginPath();g.ellipse(x+ox,y+oy,rx,ry,a,0,7);g.fill();});}}
 }else if(pat==='pixel'){
  const s=8;for(let y=0;y<N;y+=s)for(let x=0;x<N;x+=s){const v=rn();g.fillStyle=sk.cols[v<.4?0:v<.7?1:v<.88?2:3];g.fillRect(x,y,s,s);}
 }else if(pat==='carbon'){
  const s=8;for(let j=0;j<N/s;j++)for(let i=0;i<N/s;i++){const x=i*s,y=j*s,v=(i+j)%2,gr=v?g.createLinearGradient(x,y,x+s,y):g.createLinearGradient(x,y,x,y+s);gr.addColorStop(0,'#2e3238');gr.addColorStop(.5,'#0b0c0f');gr.addColorStop(1,'#272a30');g.fillStyle=gr;g.fillRect(x,y,s-1,s-1);}
 }else if(pat==='stripe'){
  g.fillStyle='#f4f6fa';g.fillRect(N*.40,0,N*.07,N);g.fillRect(N*.62,0,N*.07,N);g.fillStyle=A;g.fillRect(N*.48,0,N*.12,N);
 }else if(pat==='hazard'){
  g.fillStyle='#15171d';for(let k=-N;k<N*2;k+=64){g.beginPath();g.moveTo(k,0);g.lineTo(k+32,0);g.lineTo(k+32-N,N);g.lineTo(k-N,N);g.closePath();g.fill();}
 }else if(pat==='hex'){
  const r=N/12,h=r*Math.sqrt(3);
  const hexP=(ctx,cx,cy,rr)=>{ctx.beginPath();for(let k=0;k<6;k++){const a=k*Math.PI/3;ctx[k?'lineTo':'moveTo'](cx+rr*Math.cos(a),cy+rr*Math.sin(a));}ctx.closePath();};
  for(let row=-1;row<N/h+1;row++)for(let col=-1;col<N/(r*1.5)+1;col++){
   const cx=col*r*1.5,cy=row*h+(col&1?h/2:0);
   if(rn()<.14){g.fillStyle=A;g.globalAlpha=.3;hexP(g,cx,cy,r-3);g.fill();g.globalAlpha=1;eg.fillStyle=A;eg.globalAlpha=.4;hexP(eg,cx,cy,r-3);eg.fill();eg.globalAlpha=1;}
   g.strokeStyle=A;g.lineWidth=2;hexP(g,cx,cy,r-2);g.stroke();eg.strokeStyle=A;eg.lineWidth=2.4;hexP(eg,cx,cy,r-2);eg.stroke();
  }
 }else if(pat==='flame'){
  const tongue=(ctx,x,w,h,cols)=>{const gr=ctx.createLinearGradient(0,N,0,N-h);gr.addColorStop(0,cols[0]);gr.addColorStop(.55,cols[1]);gr.addColorStop(1,cols[2]);ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(x,N);ctx.bezierCurveTo(x-w*.1,N-h*.5,x+w*.25,N-h*.6,x+w*.5+w*.12,N-h);ctx.bezierCurveTo(x+w*.7,N-h*.55,x+w*1.1,N-h*.4,x+w,N);ctx.closePath();ctx.fill();};
  for(let i=0;i<8;i++){const x=i*N/8-6,w=N/8*1.35,h=N*(.4+rn()*.5);
   for(const ctx of [g,eg]){tongue(ctx,x,w,h,['#ffd23f','#ff6a1a','rgba(200,20,10,0)']);tongue(ctx,x+w*.2,w*.6,h*.55,['#fff3b0','#ffc23a','rgba(255,120,20,0)']);}}
 }else if(pat==='splash'){
  const cl=['#ff3b57','#2fa8ff','#ffd23f','#3dff9a','#f5f2ea'],bl=[];
  for(let i=0;i<18;i++){const b={x:rn()*N,y:rn()*N,r:9+rn()*18,c:cl[i%5],sat:[],drip:rn()<.5};for(let k=0;k<6;k++)b.sat.push([rn()*6.28,b.r*(1.1+rn()*.8),b.r*(.2+rn()*.25)]);bl.push(b);}
  for(const b of bl)wrap((ox,oy)=>{g.fillStyle=b.c;g.beginPath();g.arc(b.x+ox,b.y+oy,b.r,0,7);g.fill();for(const s of b.sat){g.beginPath();g.arc(b.x+ox+Math.cos(s[0])*s[1],b.y+oy+Math.sin(s[0])*s[1],s[2],0,7);g.fill();}if(b.drip){g.fillRect(b.x+ox-2,b.y+oy,4,b.r*2.2);g.beginPath();g.arc(b.x+ox,b.y+oy+b.r*2.2,3.5,0,7);g.fill();}});
 }else if(pat==='galaxy'){
  const cs=['120,60,200','50,90,220','210,60,170'];
  for(let i=0;i<8;i++){const x=rn()*N,y=rn()*N,r=50+rn()*60,cl=cs[i%3];wrap((ox,oy)=>{const gr=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);gr.addColorStop(0,'rgba('+cl+',.6)');gr.addColorStop(1,'rgba('+cl+',0)');g.fillStyle=gr;g.fillRect(x+ox-r,y+oy-r,r*2,r*2);});}
  for(let i=0;i<170;i++){const x=rn()*N,y=rn()*N,r=.5+rn()*1.4;g.fillStyle='rgba(255,255,255,'+(.5+rn()*.5)+')';g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  eg.drawImage(c,0,0);
 }else if(pat==='lava'){
  for(let i=0;i<500;i++){g.fillStyle='rgba('+(30+rn()*30|0)+','+(24+rn()*20|0)+',20,'+(.3+rn()*.4)+')';g.fillRect(rn()*N,rn()*N,2+rn()*4,2+rn()*4);}
  for(let i=0;i<10;i++){let x=rn()*N,y=rn()*N,a=rn()*6.28;for(const ctx of [g,eg]){ctx.strokeStyle=ctx===g?'#ff8a2a':'#ffa040';ctx.lineWidth=ctx===g?2.6:3;ctx.shadowColor='#ff5a00';ctx.shadowBlur=ctx===g?7:10;}
   const pts=[[x,y]];for(let k=0;k<9;k++){a+=rn()*1.2-.6;x+=Math.cos(a)*14;y+=Math.sin(a)*14;pts.push([x,y]);}
   for(const ctx of [g,eg]){ctx.beginPath();pts.forEach((p,k)=>ctx[k?'lineTo':'moveTo'](p[0],p[1]));ctx.stroke();ctx.shadowBlur=0;}}
 }else if(pat==='holo'){
  const gr=g.createLinearGradient(0,0,N,N),cs=['#ff9ad5','#ffe29a','#9affc8','#9ad0ff','#d49aff','#ff9ad5'];cs.forEach((c2,i)=>gr.addColorStop(i/(cs.length-1),c2));g.fillStyle=gr;g.fillRect(0,0,N,N);
  g.fillStyle='rgba(255,255,255,.18)';for(let k=-N;k<N*2;k+=64){g.beginPath();g.moveTo(k,0);g.lineTo(k+16,0);g.lineTo(k+16-N,N);g.lineTo(k-N,N);g.closePath();g.fill();}
  for(let i=0;i<60;i++){g.fillStyle='rgba(255,255,255,'+(.4+rn()*.6)+')';g.beginPath();g.arc(rn()*N,rn()*N,.6+rn()*1.5,0,7);g.fill();}
  eg.drawImage(c,0,0);
 }else if(pat==='candy'){
  for(let k=-N;k<N*2;k+=64){const st=(w,o,c)=>{g.fillStyle=c;g.beginPath();g.moveTo(k+o,0);g.lineTo(k+o+w,0);g.lineTo(k+o+w-N,N);g.lineTo(k+o-N,N);g.closePath();g.fill();};st(26,0,A);st(5,34,A);st(4,52,'#2f8f4e');}
 }else if(pat==='wrap'){
  const star=(x,y,r)=>{g.beginPath();for(let i=0;i<10;i++){const q=i%2?r*.42:r,a=-1.571+i*.6283;g[i?'lineTo':'moveTo'](x+Math.cos(a)*q,y+Math.sin(a)*q);}g.closePath();g.fill();};
  for(let j=0;j<8;j++)for(let i=0;i<8;i++){const x=i*32+(j%2?16:0),y=j*32+16;g.fillStyle=(i+j)%3?A:'#f8f2e6';if((i+j)%3)star(x%N,y,7);else{g.beginPath();g.arc(x%N,y,3.6,0,7);g.fill();}}
  g.fillStyle='rgba(255,211,74,.9)';g.fillRect(0,0,N,2.5);g.fillRect(0,128,N,2.5);
 }else if(pat==='ginger'){
  for(let i=0;i<900;i++){g.fillStyle=rn()<.5?'rgba(60,28,8,.22)':'rgba(214,150,84,.2)';g.beginPath();g.arc(rn()*N,rn()*N,.6+rn()*2,0,7);g.fill();}
  g.strokeStyle=A;g.lineWidth=5;g.lineCap='round';for(let y=32;y<N;y+=64){g.beginPath();for(let x=0;x<=N;x+=4){const q=y+Math.sin(x/N*6.2832*4)*9;x?g.lineTo(x,q):g.moveTo(x,q);}g.stroke();}
  const cl=['#d8283b','#2f9e55','#ffc92e','#f8f2e6'];for(let j=0;j<4;j++)for(let i=0;i<8;i++){g.fillStyle=cl[(i+j)%4];g.beginPath();g.arc(i*32+16,j*64+4,5.5,0,7);g.fill();g.fillStyle='rgba(255,255,255,.5)';g.beginPath();g.arc(i*32+14.5,j*64+2,1.6,0,7);g.fill();}
 }else if(pat==='flake'){
  const fl=(ctx,x,y,r,a0)=>{ctx.strokeStyle=A;ctx.lineWidth=Math.max(1,r*.12);ctx.lineCap='round';for(let k=0;k<6;k++){const a=a0+k*1.0472,cx=Math.cos(a),cy=Math.sin(a);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+cx*r,y+cy*r);for(const u of [.5,.75])for(const s of [-1,1]){const b=a+s*.9;ctx.moveTo(x+cx*r*u,y+cy*r*u);ctx.lineTo(x+cx*r*u+Math.cos(b)*r*.28,y+cy*r*u+Math.sin(b)*r*.28);}ctx.stroke();}};
  for(let i=0;i<22;i++){const x=rn()*N,y=rn()*N,r=8+rn()*17,a=rn()*1;wrap((ox,oy)=>{fl(g,x+ox,y+oy,r,a);fl(eg,x+ox,y+oy,r,a);});}
  for(let i=0;i<120;i++){const x=rn()*N,y=rn()*N,r=.5+rn();for(const ctx of [g,eg]){ctx.fillStyle='rgba(255,255,255,.8)';ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}}
 }else if(pat==='aurora'){
  for(const [h,y0,am,al] of [[150,70,22,.85],[175,120,30,.7],[285,180,20,.75],[135,220,26,.6]])for(let x=0;x<N;x+=2){const y=y0+Math.sin(x/N*6.2832*2+h)*am+Math.sin(x/N*6.2832*5+h)*am*.3,H=54+Math.sin(x/N*6.2832*3+h)*18,gr=g.createLinearGradient(0,y,0,y-H);gr.addColorStop(0,`hsla(${h},90%,62%,${al})`);gr.addColorStop(1,`hsla(${h+40},90%,55%,0)`);g.fillStyle=gr;g.fillRect(x,y-H,2,H);}
  for(let i=0;i<90;i++){g.fillStyle='rgba(255,255,255,'+(.4+rn()*.6)+')';g.beginPath();g.arc(rn()*N,rn()*N,.5+rn(),0,7);g.fill();}eg.drawImage(c,0,0);
 }else{
  for(let i=0;i<260;i++){g.fillStyle=rn()<.5?'rgba(255,255,255,.05)':'rgba(0,0,0,.07)';g.fillRect(0,rn()*N,N,1);}
 }
 const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=4;
 let etex=null;if(e){etex=new THREE.CanvasTexture(e);etex.colorSpace=THREE.SRGBColorSpace;etex.wrapS=etex.wrapT=THREE.RepeatWrapping;}
 return skinCache[key]={tex,etex,cv:c};
}
/* a small square of a finish for the shop */
export function skinUrl(sk){if(sk.id==='none')return '';const t=skinTexOf(sk);if(!t.url)t.url=t.cv.toDataURL('image/jpeg',.8);return t.url;}

/* put a finish on one mesh of a marker. The pattern is projected from the side, the top and the front in the marker's own frame
   (so it lies straight along the body), and the light and dark of the original surface is kept: panel lines, screws, wear */
export function dressMesh(o,frame,sk){
 if(o.userData.keep)return;/* oak and candy canes stay as they are */
 const m=o.material;if(!m||!m.isMeshStandardMaterial||!m.map)return;
 let u=m.userData.sk;
 if(!u){if(!sk||sk.id==='none')return;
  u=m.userData.sk={uSk:{value:0},uSkM:{value:new THREE.Matrix4()},uSkT:{value:null},uSkE:{value:null},uSkEc:{value:new THREE.Color()},uSkP:{value:new THREE.Vector4()}};
  const prev=m.onBeforeCompile,pk=m.customProgramCacheKey?m.customProgramCacheKey():'';
  m.onBeforeCompile=(sh,r)=>{if(prev)prev.call(m,sh,r);Object.assign(sh.uniforms,u);
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSkP;uniform mat4 uSkM;').replace('#include <begin_vertex>','#include <begin_vertex>\n vSkP=(uSkM*vec4(position,1.)).xyz;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSkP;uniform float uSk;uniform sampler2D uSkT;uniform sampler2D uSkE;uniform vec3 uSkEc;uniform vec4 uSkP;vec3 skE=vec3(0.);float skM=0.;')
    .replace('#include <map_fragment>',`#include <map_fragment>
    if(uSk>.5){vec3 sn=abs(normalize(cross(dFdx(vSkP),dFdy(vSkP))));sn=pow(sn,vec3(4.));sn/=sn.x+sn.y+sn.z;vec3 q=vSkP*4.2;
     vec3 sc=texture2D(uSkT,q.zy).rgb*sn.x+texture2D(uSkT,q.zx).rgb*sn.y+texture2D(uSkT,q.xy).rgb*sn.z;
     float l=dot(diffuseColor.rgb,vec3(.3,.59,.11));float shade=mix(.5,1.35,smoothstep(.0,.42,l));
     skM=smoothstep(.004,.03,l)*uSk;/* the blackest rubber parts stay as they are */
     diffuseColor.rgb=mix(diffuseColor.rgb,sc*shade,skM);
     if(uSkP.z>0.)skE=(texture2D(uSkE,q.zy).rgb*sn.x+texture2D(uSkE,q.zx).rgb*sn.y+texture2D(uSkE,q.xy).rgb*sn.z)*uSkEc*uSkP.z*skM;}`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,clamp(uSkP.x*.6+roughnessFactor*.5,.05,1.),skM);')
    .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n metalnessFactor=mix(metalnessFactor,uSkP.y,skM);')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance+=skE;');};
  m.customProgramCacheKey=()=>pk+'|skin';m.needsUpdate=true;}
 const M=u.uSkM.value.identity();for(let n=o;n&&n!==frame;n=n.parent){n.updateMatrix();M.premultiply(n.matrix);}
 if(!sk||sk.id==='none'){u.uSk.value=0;u.uSkP.value.z=0;if(!u.uSkT.value){const t=skinTexOf(SKINS[1]);u.uSkT.value=u.uSkE.value=t.tex;}return;}
 const t=skinTexOf(sk);u.uSk.value=1;u.uSkT.value=t.tex;u.uSkE.value=t.etex||t.tex;u.uSkEc.value.set(sk.acc||0xffffff);u.uSkP.value.set(sk.r==null?.4:sk.r,sk.m==null?.4:sk.m,t.etex?(sk.emis||1)*1.3:0,0);
}

/* ---------- charms ---------- */
const std=(c,r,m,o)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m,...o});
const COLN=[0xff2a86,0x1fc4ff];
/* hanging charm model: origin = the point it hangs from, hangs down -y */
function charmModel(k,team){
 const g=new THREE.Group();
 const add=(geo,mat,x,y,z,rx,ry,rz)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);if(rx||ry||rz)m.rotation.set(rx||0,ry||0,rz||0);m.castShadow=false;g.add(m);return m;};
 const gold=std(0xf2c14a,.25,1),white=std(0xf4f4f0,.5,0),dark=std(0x15171d,.5,.1);
 if(k==='dice'){
  const dg=new THREE.Group();dg.position.y=-.02;dg.rotation.set(.5,.6,0);g.add(dg);
  const dm=new THREE.Mesh(new THREE.BoxGeometry(.034,.034,.034),white);dm.castShadow=false;dg.add(dm);
  const PL={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],5:[[-1,-1],[1,-1],[0,0],[-1,1],[1,1]],6:[[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]};
  for(const [nx,ny,nz,c] of [[0,1,0,1],[0,-1,0,6],[1,0,0,2],[-1,0,0,5],[0,0,1,3],[0,0,-1,4]])for(const [a,b] of PL[c]){
   const u=nx?[0,1,0]:[1,0,0],v=nz?[0,1,0]:[0,0,1],d=.0085;
   const pip=new THREE.Mesh(new THREE.SphereGeometry(.0042,8,6),dark);pip.castShadow=false;
   pip.position.set(nx*.0172+u[0]*a*d+v[0]*b*d,ny*.0172+u[1]*a*d+v[1]*b*d,nz*.0172+u[2]*a*d+v[2]*b*d);
   pip.scale.set(nx?.45:1,ny?.45:1,nz?.45:1);dg.add(pip);
  }
 }else if(k==='ball'){
  add(new THREE.SphereGeometry(.02,12,10),std(COLN[team],.15,0,{envMapIntensity:1.4}),0,-.022,0);
  add(new THREE.SphereGeometry(.006,6,5),std(0xffffff,.1,0),.008,-.015,-.016);
 }else if(k==='chili'){
  add(new THREE.ConeGeometry(.013,.07,8),std(0xe0261c,.35,.05),0,-.04,0,Math.PI);
  add(new THREE.CylinderGeometry(.005,.007,.016,6),std(0x2f9a3a,.6,0),0,-.003,0);
 }else if(k==='coin'){
  add(new THREE.CylinderGeometry(.024,.024,.005,18),gold,0,-.028,0,Math.PI/2);
  add(new THREE.CylinderGeometry(.016,.016,.0055,18),std(0xd69a1a,.3,1),0,-.028,0,Math.PI/2);
 }else if(k==='star'){
  const s=new THREE.Shape();for(let i=0;i<10;i++){const r=i%2?.011:.026,a=-Math.PI/2+i*Math.PI/5;s[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}s.closePath();
  add(new THREE.ExtrudeGeometry(s,{depth:.008,bevelEnabled:false}),std(0xffd23f,.3,.6,{emissive:0xffa000,emissiveIntensity:.5}),0,-.03,-.004);
 }else if(k==='skull'){
  const bone=std(0xeee8d8,.55,0);
  add(new THREE.SphereGeometry(.022,12,10),bone,0,-.026,0).scale.set(1,.9,.95);
  add(new THREE.BoxGeometry(.022,.012,.02),bone,0,-.048,.002);
  for(const sx of [-1,1])add(new THREE.SphereGeometry(.0065,6,5),dark,sx*.009,-.026,-.017);
 }else if(k==='candy'){
  const cv=document.createElement('canvas');cv.width=64;cv.height=64;const x=cv.getContext('2d');x.fillStyle='#fbf8f2';x.fillRect(0,0,64,64);x.fillStyle='#d01f33';for(let q=-64;q<128;q+=32){x.beginPath();x.moveTo(q,0);x.lineTo(q+15,0);x.lineTo(q+15-64,64);x.lineTo(q-64,64);x.fill();}const t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,1);t.colorSpace=THREE.SRGBColorSpace;
  const P=[];for(let i=0;i<=10;i++)P.push(new THREE.Vector3(.011,-.066+i*.0045,0));for(let i=1;i<=10;i++){const a=i/10*3.3;P.push(new THREE.Vector3(Math.cos(a)*.011,-.021+Math.sin(a)*.013,0));}
  const m=std(0xffffff,.25,.05);m.map=t;add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P),50,.0052,10),m,0,0,0);
 }else if(k==='orna'){
  add(new THREE.SphereGeometry(.024,22,16),std(0xc9182c,.12,.75),0,-.034,0);add(new THREE.TorusGeometry(.0241,.0016,6,30),gold,0,-.034,0,Math.PI/2);for(const y of [-.024,-.044])add(new THREE.TorusGeometry(.0218,.0011,6,30),white,0,y,0,Math.PI/2);add(new THREE.CylinderGeometry(.007,.007,.008,12),gold,0,-.008,0);
 }else if(k==='gift'){
  add(new THREE.BoxGeometry(.04,.034,.04),std(0x1c7a45,.4,.1),0,-.034,0);add(new THREE.BoxGeometry(.0412,.0348,.009),std(0xe02b3c,.3,.1),0,-.034,0);add(new THREE.BoxGeometry(.009,.0348,.0412),std(0xe02b3c,.3,.1),0,-.034,0);for(const q of [-1,1])add(new THREE.TorusGeometry(.0075,.0024,6,16),std(0xe02b3c,.3,.1),q*.0075,-.012,0,0,0,q*.5);
 }else if(k==='bell'){
  const pr=[[0,0],[.007,-.001],[.0135,-.008],[.016,-.02],[.0185,-.031],[.026,-.04],[.0262,-.043],[.022,-.0425]].map(q=>new THREE.Vector2(q[0],q[1]));add(new THREE.LatheGeometry(pr,28),std(0xffc531,.2,.95,{side:THREE.DoubleSide}),0,-.006,0);add(new THREE.SphereGeometry(.0068,12,10),std(0xc98a12,.3,.9),0,-.052,0);for(const q of [-1,1])add(new THREE.TorusGeometry(.008,.0027,6,16),std(0xd01f33,.45,0),q*.0085,-.007,.006,0,0,q*.6);
 }else if(k==='snowman'){
  const sn=std(0xf6fbff,.9,0);add(new THREE.SphereGeometry(.021,18,14),sn,0,-.054,0);add(new THREE.SphereGeometry(.0155,18,14),sn,0,-.028,0);add(new THREE.TorusGeometry(.0135,.0035,8,20),std(0xd01f33,.8,0),0,-.0385,0,Math.PI/2);add(new THREE.ConeGeometry(.0026,.015,8),std(0xff7a1a,.6,0),0,-.027,-.021,-Math.PI/2);for(const q of [-1,1])add(new THREE.SphereGeometry(.0021,8,6),dark,q*.0055,-.0225,-.0135);add(new THREE.CylinderGeometry(.0165,.0165,.0022,20),dark,0,-.0145,0);add(new THREE.CylinderGeometry(.0105,.011,.014,20),dark,0,-.007,0);
 }else if(k==='tree'){
  for(let i=0;i<4;i++)add(new THREE.ConeGeometry(.026-.0052*i,.024,14),std(0x1d7a42,.75,0),0,-.055+i*.0125,0);add(new THREE.CylinderGeometry(.0045,.005,.009,8),std(0x6b4426,.8,0),0,-.0705,0);const cl=[0xff3344,0xffc21a,0x33a8ff,0xf4f4f0];for(let i=0;i<16;i++){const y=i/16,a=i*2.4,r=.0225*(1-y*.82);add(new THREE.SphereGeometry(.0026,8,6),std(cl[i%4],.3,.2,{emissive:cl[i%4],emissiveIntensity:.7}),Math.cos(a)*r,-.062+y*.046,Math.sin(a)*r);}add(new THREE.OctahedronGeometry(.0058),std(0xffd44a,.25,.7,{emissive:0xffa000,emissiveIntensity:.8}),0,-.0035,0);
 }else if(k==='flake'){
  const ice=std(0xd6f1ff,.08,.25,{emissive:0x5ab8ff,emissiveIntensity:.35});const fg=new THREE.Group();fg.position.y=-.036;g.add(fg);for(let i=0;i<6;i++){const a=i*Math.PI/3,arm=new THREE.Group();arm.rotation.z=a;fg.add(arm);const bar=(w,l,x,y,r)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,l,.0042),ice);m.position.set(x,y,0);m.rotation.z=r||0;arm.add(m);};bar(.0036,.032,0,.016);for(const q of [-1,1]){bar(.0028,.0115,q*.004,.0165,-q*.85);bar(.0026,.008,q*.003,.0255,-q*.85);}}const hx=new THREE.Mesh(new THREE.CylinderGeometry(.0075,.0075,.0055,6),ice);hx.rotation.x=Math.PI/2;fg.add(hx);
 }else if(k==='crown'){
  add(new THREE.CylinderGeometry(.026,.022,.014,12,1,true),gold,0,-.02,0);
  for(let i=0;i<5;i++){const a=i/5*6.283;add(new THREE.ConeGeometry(.006,.02,5),gold,Math.cos(a)*.024,-.005,Math.sin(a)*.024);}
  add(new THREE.SphereGeometry(.008,8,6),std(0xff2a4a,.15,.2,{emissive:0xff1030,emissiveIntensity:.8}),0,-.02,-.024);
 }
 return g;
}

/* a charm on its little chain, hanging true to gravity from a spot on the marker and swinging as the marker moves */
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_p=new THREE.Vector3(),_e=new THREE.Euler();
export function makeCharm(id,scale=1.25){
 const pv=new THREE.Group();pv.name='charm';pv.scale.setScalar(scale);
 const steel=std(0xaeb6c2,.3,1);for(let i=0;i<4;i++){const l=new THREE.Mesh(new THREE.TorusGeometry(.0042,.0012,5,10),steel);l.position.y=-.004-i*.0066;l.rotation.y=i%2?Math.PI/2:0;pv.add(l);}
 const cm=charmModel(id,0);cm.position.y=-.029;pv.add(cm);
 pv.userData.sw={ax:0,az:0,vx:0,vz:0,p:null,v:new THREE.Vector3()};return pv;
}
export function swingCharm(pv,dt){
 if(!pv||!pv.parent)return;const w=pv.userData.sw;pv.getWorldPosition(_p);
 if(!w.p||dt<=0||w.p.distanceTo(_p)>1.5){w.p=_p.clone();w.v.set(0,0,0);}
 else{const ix=1/Math.max(dt,.008),nx=(_p.x-w.p.x)*ix,nz=(_p.z-w.p.z)*ix,k=Math.min(1,dt*18);const ax=(nx-w.v.x)*k*ix*.16,az=(nz-w.v.z)*k*ix*.16;w.v.x+=(nx-w.v.x)*k;w.v.z+=(nz-w.v.z)*k;w.p.copy(_p);
  const h=Math.min(dt,.033);w.vx+=(-150*w.ax-5.5*w.vx-Math.max(-40,Math.min(40,az))*1.1)*h;w.vz+=(-150*w.az-5.5*w.vz+Math.max(-40,Math.min(40,ax))*1.1)*h;w.ax=Math.max(-1.1,Math.min(1.1,w.ax+w.vx*h));w.az=Math.max(-1.1,Math.min(1.1,w.az+w.vz*h));}
 pv.parent.getWorldQuaternion(_q).invert();_q2.setFromEuler(_e.set(w.ax,pv.userData.ry||0,w.az));pv.quaternion.copy(_q).multiply(_q2);
}
