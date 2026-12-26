/* looks only, no effect on play: finishes for the markers and the charms that hang from them.
   Both come from the first version of the game; the finishes are now laid over the markers' own surface detail. */
import * as THREE from 'three';
import {A,loadModel,modelBounds} from './assets.js';

export const RAR=[{n:'普通',c:'#a9b4c9'},{n:'稀有',c:'#4aa8ff'},{n:'史詩',c:'#b978ff'},{n:'傳奇',c:'#ffb81c'}];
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
 {id:'x5',n:'北極光',rar:3,sea:'xmas26',price:0,pat:'aurora',base:0x06142a,acc:0xffffff,emis:.9,m:.6,r:.25},
 {id:'t1',n:'黑糖虎紋',rar:0,sea:'tea27',price:0,pat:'tiger',base:0xf1dfc2,acc:0x4a2008,m:.05,r:.32},
 {id:'t2',n:'滿滿珍珠',rar:1,sea:'tea27',price:0,pat:'boba',base:0xc99565,acc:0x140a06,m:.05,r:.2},
 {id:'t3',n:'抹茶拿鐵',rar:1,sea:'tea27',price:0,pat:'latte',base:0x7f9a3c,acc:0xf6f2dc,m:.05,r:.35},
 {id:'t4',n:'芋頭霓虹',rar:2,sea:'tea27',price:0,pat:'taro',base:0x4b2f78,acc:0xe7b6ff,emis:.9,m:.35,r:.3},
 {id:'t5',n:'流心黑糖',rar:3,sea:'tea27',price:0,pat:'syrup',base:0x150a06,acc:0xffa63a,emis:1,m:.35,r:.16}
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
 {n:'聖誕襪',rar:0,sea:'xmas26',price:0,id:'orna'},
 {n:'小禮物',rar:0,sea:'xmas26',price:0,id:'gift'},
 {n:'薑餅人',rar:1,sea:'xmas26',price:0,id:'ginger'},
 {n:'叮噹鈴',rar:1,sea:'xmas26',price:0,id:'bell'},
 {n:'小雪人',rar:1,sea:'xmas26',price:0,id:'snowman'},
 {n:'迷你聖誕樹',rar:2,sea:'xmas26',price:0,id:'tree'},
 {n:'小麋鹿',rar:2,sea:'xmas26',price:0,id:'deer'},
 {n:'水晶雪球',rar:3,sea:'xmas26',price:0,id:'flake'},
 {n:'微笑珍珠',rar:0,sea:'tea27',price:0,id:'pearl'},
 {n:'焦糖布丁',rar:0,sea:'tea27',price:0,id:'pudding'},
 {n:'雪克杯',rar:1,sea:'tea27',price:0,id:'shaker'},
 {n:'鯛魚燒',rar:1,sea:'tea27',price:0,id:'taiyaki'},
 {n:'迷你珍奶',rar:2,sea:'tea27',price:0,id:'boba'},
 {n:'珍奶招財貓',rar:3,sea:'tea27',price:0,id:'teacat'}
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
 }else if(pat==='tiger'){/* brown sugar running down a cup of milk */
  for(let i=0;i<13;i++){let x=i/13*N+rn()*8;const w=5+rn()*11,L=N*(.35+rn()*.65),y0=rn()*N;wrap((ox,oy)=>{const q=g.createLinearGradient(0,y0+oy,0,y0+oy+L);q.addColorStop(0,'rgba(74,32,8,.95)');q.addColorStop(.6,'rgba(122,60,20,.8)');q.addColorStop(1,'rgba(150,84,36,0)');g.fillStyle=q;g.beginPath();g.moveTo(x+ox-w/2,y0+oy);for(let k=0;k<=12;k++)g.lineTo(x+ox-w/2*(1-k/14)+Math.sin(k*.9+i)*5,y0+oy+L*k/12);for(let k=12;k>=0;k--)g.lineTo(x+ox+w/2*(1-k/14)+Math.sin(k*.9+i+.5)*5,y0+oy+L*k/12);g.fill();});}
 }else if(pat==='boba'){
  for(let i=0;i<26;i++){const x=rn()*N,y=rn()*N,r=22+rn()*34;wrap((ox,oy)=>{const q=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);q.addColorStop(0,'rgba(240,210,170,.4)');q.addColorStop(1,'rgba(240,210,170,0)');g.fillStyle=q;g.fillRect(x+ox-r,y+oy-r,2*r,2*r);});}
  const T=[];for(let i=0;i<400&&T.length<44;i++){const x=rn()*N,y=rn()*N,r=10+rn()*7;let ok=true;for(const t of T){const dx=Math.min(Math.abs(t[0]-x),N-Math.abs(t[0]-x)),dy=Math.min(Math.abs(t[1]-y),N-Math.abs(t[1]-y));if(Math.hypot(dx,dy)<t[2]+r+3){ok=false;break;}}if(ok)T.push([x,y,r]);}
  for(const [x,y,r] of T)wrap((ox,oy)=>{const q=g.createRadialGradient(x+ox-r*.35,y+oy-r*.4,r*.1,x+ox,y+oy,r);q.addColorStop(0,'#6a4632');q.addColorStop(.35,'#24130b');q.addColorStop(1,'#0d0604');g.fillStyle=q;g.beginPath();g.arc(x+ox,y+oy,r,0,7);g.fill();g.fillStyle='rgba(255,255,255,.85)';g.beginPath();g.ellipse(x+ox-r*.38,y+oy-r*.42,r*.22,r*.13,-.6,0,7);g.fill();});
 }else if(pat==='latte'){/* green tea and milk running into each other */
  const D=g.getImageData(0,0,N,N),d=D.data,W=6.2832/N;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x*W,v=y*W,p=Math.sin(u*2+1.6*Math.sin(v*2+1)+.8*Math.sin(u+v*3)),q=Math.sin(v*3+1.9*Math.sin(u*2+2)+p*1.1),k=Math.max(0,Math.min(1,.5+.62*q)),f=k*k*(3-2*k),i=(y*N+x)*4;d[i]=112+f*134;d[i+1]=140+f*102;d[i+2]=48+f*172;}g.putImageData(D,0,0);
 }else if(pat==='taro'){
  const cs=['150,96,220','96,60,170','214,150,240'];for(let i=0;i<10;i++){const x=rn()*N,y=rn()*N,r=40+rn()*60,cl=cs[i%3];wrap((ox,oy)=>{const q=g.createRadialGradient(x+ox,y+oy,0,x+ox,y+oy,r);q.addColorStop(0,'rgba('+cl+',.6)');q.addColorStop(1,'rgba('+cl+',0)');g.fillStyle=q;g.fillRect(x+ox-r,y+oy-r,2*r,2*r);});}
  for(let i=0;i<26;i++){const x=rn()*N,y=rn()*N,r=4+rn()*9;for(const ctx of [g,eg])wrap((ox,oy)=>{ctx.strokeStyle=ctx===g?'#f0ccff':'#d79aff';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(x+ox,y+oy,r,0,7);ctx.stroke();if(i%3===0){ctx.fillStyle=ctx.strokeStyle;ctx.beginPath();ctx.arc(x+ox,y+oy,r*.42,0,7);ctx.fill();}});}
 }else if(pat==='syrup'){/* thick black syrup with hot caramel shining through */
  const D=g.getImageData(0,0,N,N),d=D.data,E=eg.getImageData(0,0,N,N),e2=E.data,W=6.2832/N;for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x*W,v=y*W,p=Math.sin(u*2+2*Math.sin(v+1)+1.2*Math.sin(u*3-v*2)),q=Math.sin(v*2+2.2*Math.sin(u*2+.6)+p*1.3),k=Math.max(0,1-Math.abs(q)/.30),f=k*k,i=(y*N+x)*4;d[i]=21+f*234;d[i+1]=10+f*150;d[i+2]=6+f*42;e2[i]=f*255;e2[i+1]=f*128;e2[i+2]=f*26;}g.putImageData(D,0,0);eg.putImageData(E,0,0);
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
/* the average colour of a finish, for markers seen from far away */
export function skinAvg(sk){const t=skinTexOf(sk);if(!t.avg){const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('2d');g.drawImage(t.tex.image,0,0,1,1);const p=g.getImageData(0,0,1,1).data;t.avg=new THREE.Color().setRGB(p[0]/255,p[1]/255,p[2]/255,THREE.SRGBColorSpace);}return t.avg;}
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

/* a charm on its little chain, hanging true to gravity from a spot on the marker and swinging as the marker moves */
const _q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_p=new THREE.Vector3(),_e=new THREE.Euler();
/* every charm is a real model made for it (work/charms, Blender) with its own eye to hang by: [model, height in metres, glow] */
const CM={dice:['ch_dice',.058],ball:['ch_ball',.056],chili:['ch_chili',.064],coin:['ch_coin',.054],star:['ch_star',.066,.22],skull:['ch_skull',.056],crown:['ch_crown',.054],
 candy:['ch_candy',.064],orna:['ch_sock',.064],gift:['ch_gift',.058],ginger:['ch_ginger',.062],bell:['ch_bell',.057],snowman:['ch_snowman',.064],tree:['ch_tree',.064],deer:['ch_deer',.064],flake:['ch_globe',.064],
 pearl:['ch_pearl',.058],pudding:['ch_pudding',.058],shaker:['ch_shaker',.066],taiyaki:['ch_taiyaki',.056],boba:['ch_boba',.07],teacat:['ch_teacat',.07]};
/* the glass of the snow globe: clear in the middle, bright towards its rim, with the light's reflections on it */
let GLASS=null;const glass=()=>{if(!GLASS){GLASS=std(0xeaf6ff,.03,0,{transparent:true,envMapIntensity:1.6,depthWrite:false});GLASS.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','#include <opaque_fragment>\n{float f=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);vec3 s=reflectedLight.directSpecular+reflectedLight.indirectSpecular;gl_FragColor=vec4(mix(s,vec3(.62,.78,.92),f*.45),clamp(.03+f*.62+dot(s,vec3(.4)),0.,1.));}');};GLASS.customProgramCacheKey=()=>'glass';}return GLASS;};
const LINK=[];/* one oval link of the chain, for near and far */
/* each(mesh): what the caller wants done to every mesh, also to those that arrive later; userData.ready: when the model is there */
export function makeCharm(id,scale=1.25,each=null,near=true){
 const pv=new THREE.Group();pv.name='charm';pv.scale.setScalar(scale);
 const lk=near?1:0;LINK[lk]=LINK[lk]||[new THREE.TorusGeometry(.0036,.00105,near?10:5,near?22:9).scale(1,1.32,1),std(0xc3cad6,.22,1,{envMapIntensity:1.25})];for(let i=0;i<4;i++){const l=new THREE.Mesh(...LINK[lk]);l.position.y=-.004-i*.0066;l.rotation.y=(i%2?Math.PI/2:0)+.35;pv.add(l);}
 const put=cm=>{cm.position.y=-.029;pv.add(cm);if(each)cm.traverse(o=>{if(o.isMesh)each(o);});},q=CM[id];
 if(each)pv.traverse(o=>{if(o.isMesh)each(o);});
 if(q){const fill=()=>{const ch=A[q[0]].scene.children,b=modelBounds(q[0]),k=q[1]/b.size.y,m=ch[near?0:Math.min(1,ch.length-1)].clone(),g=new THREE.Group(),t=new THREE.Group();g.add(m);g.position.set(0,-b.max.y*k+.002,0);if(q[2]){const c=m.material=m.material.clone();c.emissive=new THREE.Color(0xffffff);c.emissiveMap=c.map;c.emissiveIntensity=q[2];}g.scale.setScalar(k);t.rotation.y=Math.PI;t.add(g);
   if(id==='flake'){const s=new THREE.Mesh(new THREE.SphereGeometry(.62,near?48:20,near?32:14),glass());s.position.set(0,-1.03,0);s.renderOrder=3;g.add(s);}
   const w=new THREE.Group();w.add(t);put(w);};
  pv.userData.ready=A[q[0]]?Promise.resolve(fill()):loadModel(q[0]).then(fill).catch(()=>{});}
 pv.userData.sw={ax:0,az:0,vx:0,vz:0,p:null,v:new THREE.Vector3()};return pv;
}
export function swingCharm(pv,dt){
 if(!pv||!pv.parent)return;const w=pv.userData.sw;pv.getWorldPosition(_p);
 if(!w.p||dt<=0||w.p.distanceTo(_p)>1.5){w.p=_p.clone();w.v.set(0,0,0);}
 else{const ix=1/Math.max(dt,.008),nx=(_p.x-w.p.x)*ix,nz=(_p.z-w.p.z)*ix,k=Math.min(1,dt*18);const ax=(nx-w.v.x)*k*ix*.16,az=(nz-w.v.z)*k*ix*.16;w.v.x+=(nx-w.v.x)*k;w.v.z+=(nz-w.v.z)*k;w.p.copy(_p);
  const h=Math.min(dt,.033);w.vx+=(-150*w.ax-5.5*w.vx-Math.max(-40,Math.min(40,az))*1.1)*h;w.vz+=(-150*w.az-5.5*w.vz+Math.max(-40,Math.min(40,ax))*1.1)*h;w.ax=Math.max(-1.1,Math.min(1.1,w.ax+w.vx*h));w.az=Math.max(-1.1,Math.min(1.1,w.az+w.vz*h));}
 pv.parent.getWorldQuaternion(_q).invert();_q2.setFromEuler(_e.set(w.ax,pv.userData.ry||0,w.az));pv.quaternion.copy(_q).multiply(_q2);
}
