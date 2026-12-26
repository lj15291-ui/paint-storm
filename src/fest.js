/* the season modes: every theme season brings a way to play of its own. They all run on the arcade rules (out, four seconds, back in) and add
   their own goal. A mode is an entry in FEST: its card, the clock, and what happens; game.js and net.js call it at the right moments:
   start(list) a match begins · clear() the field is left · step(dt,host) every frame (host: this browser decides) · out(f,att) somebody is out ·
   goal(f) an errand for a computer player ({x,z}, or f.ai.adv = go there from cover to cover) · line() the words under the score ·
   marks() places to point at · pack()/unpack(o) what friends' browsers need to know · award(r) what the result shows */
import * as THREE from 'three';
import {HX,HZ} from './layout.js';
import {collide} from './physics.js';
import {burst,TEAM_COL} from './paint.js';
import {A,loadModel,modelBounds} from './assets.js';
import {W} from './world.js';
import {sfx} from './sound.js';

let G=null,H=null;
export const FEST={};
export const initFest=(g,h)=>{G=g;H=h;};
export const fest=()=>G&&FEST[G.mode]||null;
const T0=()=>performance.now()/1000,hyp=Math.hypot,UP=new THREE.Vector3(0,1,0),_v=new THREE.Vector3(),_m=new THREE.Matrix4(),_q=new THREE.Quaternion(),_s=new THREE.Vector3(),_e=new THREE.Euler();
const live=()=>!(G.inter>0)&&!(G.cd>0)&&!G.over;
const name=f=>`<b style="color:${H.css(f.team)}">${f.name}</b>`;

/* ---------- places to point at: a picture over the thing, at the edge of the screen when it is behind you ---------- */
const EL=[];
function pointers(){const box=document.getElementById('omk');if(!box)return;const M=fest(),L=M&&G.state==='play'&&M.marks&&G.player.alive&&!G.over?M.marks():[],cam=G.cam,w=innerWidth,h=innerHeight;let n=0;
 for(const q of L){let el=EL[n];if(!el){el=document.createElement('div');el.innerHTML='<img alt=""><b></b>';EL.push(el);}if(el.parentNode!==box)box.append(el);n++;
  _v.set(q.x,q.y,q.z).project(cam);let x=_v.x,y=_v.y;const back=_v.z>1;if(back){x=-x;y=-.45;if(Math.abs(x)<.35)x=x<0?-.35:.35;}const off=back||Math.abs(x)>.9||Math.abs(y)>.8;x=Math.max(-.9,Math.min(.9,x));y=Math.max(-.72,Math.min(.72,y));
  const k='fmk '+(q.c||'')+(off?' off':'');if(el.className!==k)el.className=k;const im=el.firstChild;if(im._s!==q.img){im._s=q.img;im.src='assets/ui/'+q.img+'.webp';}
  const d=hyp(q.x-G.player.x,q.z-G.player.z),t=(q.t?q.t+' ':'')+d.toFixed(0)+'m',b=el.lastChild;if(b._t!==t)b.textContent=b._t=t;
  el.style.transform=`translate(${((x+1)/2*w).toFixed(1)}px,${((1-y)/2*h).toFixed(1)}px) translate(-50%,-50%)`;el.hidden=false;}
 for(;n<EL.length;n++)EL[n].hidden=true;}

/* ---------- called by the game ---------- */
let was=null;
export function festStart(list){festClear();const M=fest();if(!M)return;was=M;document.body.classList.add('festm');for(const f of list)f.fc=0;M.start(list);}
export function festClear(){if(was){was.clear();was=null;}document.body.classList.remove('festm');for(const e of EL)e.hidden=true;const c=document.getElementById('fcar');if(c)c.hidden=true;}
export function festStep(dt,host){const M=fest();if(!M)return;M.step(dt,host);pointers();}
/* loaded before the match starts */
export const festLoad=m=>FEST[m]&&FEST[m].load?FEST[m].load():Promise.resolve();
/* what you are carrying, in the middle below the crosshair */
let cn=-1;
function carry(n,img,t){const e=document.getElementById('fcar');if(!e)return;const on=n>0&&G.player.alive;if(e.hidden===on)e.hidden=!on;if(!on){cn=-1;return;}if(cn===n)return;cn=n;e.innerHTML=`<img src="assets/ui/${img}.webp" alt=""><b>${n}</b><span>${t}</span>`;e.classList.remove('go');void e.offsetWidth;e.classList.add('go');}

/* ---------- 珍珠大作戰 (bubble tea season) ----------
   Whoever is out drops a big pearl and all those he carried. Pearls also roll out in the middle. Picked up by running over them (five at most),
   poured into the giant cup at your own end. The first side with 50 in its cup wins; in the last 30 seconds each one counts double. */
const PMAX=5,NEED=50,CUP=[[0,HZ-1.02],[0,-(HZ-1.02)]],REACH=2.45,CR=.72;
let P=[],pid=1,mid=0,pour=0,dbl=false,gp=null;
/* a free place near a point */
const spot=(x,z)=>{const p={x:Math.max(-HX+1,Math.min(HX-1,x)),z:Math.max(-HZ+1,Math.min(HZ-1,z))};collide(p,.45);return p;};
function drop(x,z,n,now){for(let i=0;i<n;i++){const a=i*2.4+Math.random(),r=n>1?.55+.22*i:0,p=spot(x+Math.cos(a)*r,z+Math.sin(a)*r);P.push({i:pid++,x:p.x,z:p.z,x0:x,z0:z,t:now,a:0});}while(P.length>70)P.shift();}
function build(){
 gp=new THREE.Group();gp.name='pearls';gp.visible=false;G.scene.add(gp);const N=70;
 const env={roughness:.09,metalness:0,envMapIntensity:1.5};
 const ball=new THREE.InstancedMesh(new THREE.SphereGeometry(.17,22,16),new THREE.MeshPhysicalMaterial({color:0x120a07,clearcoat:1,clearcoatRoughness:.06,...env}),N);
 const own=new THREE.InstancedMesh(new THREE.SphereGeometry(.105,14,10),new THREE.MeshStandardMaterial({color:0x120a07,...env}),64);
 /* a soft gold light on the floor under each, so that black pearls are seen on dark turf */
 const c=document.createElement('canvas');c.width=c.height=128;{const g=c.getContext('2d'),q=g.createRadialGradient(64,64,6,64,64,62);q.addColorStop(0,'rgba(255,214,130,.95)');q.addColorStop(.45,'rgba(255,186,70,.4)');q.addColorStop(1,'rgba(255,170,40,0)');g.fillStyle=q;g.fillRect(0,0,128,128);g.strokeStyle='rgba(255,226,150,.95)';g.lineWidth=5;g.beginPath();g.arc(64,64,40,0,7);g.stroke();}
 const glow=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.15,1.15).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),N);
 for(const m of [ball,own,glow]){m.frustumCulled=false;m.count=0;m.castShadow=false;gp.add(m);}
 /* the two cups, a ring round each in the side's colour, and the heap of pearls that grows in it */
 const cups=[0,1].map(t=>{const g=new THREE.Group();g.position.set(CUP[t][0],0,CUP[t][1]);g.rotation.y=t?0:Math.PI;
  const ring=new THREE.Mesh(new THREE.RingGeometry(REACH-.16,REACH,56),new THREE.MeshBasicMaterial({color:TEAM_COL[t],transparent:true,opacity:.8,side:THREE.DoubleSide,toneMapped:false,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.025;g.add(ring);
  const heap=new THREE.InstancedMesh(ball.geometry,ball.material,NEED);heap.count=0;heap.frustumCulled=false;for(let i=0;i<NEED;i++){const L=i/9|0,k=i%9,a=k*2.4+L*.7,r=k?.18+.1*Math.sqrt(k):0;_m.compose(_v.set(Math.cos(a)*r,L*.13+.02*Math.sin(i*5),Math.sin(a)*r),_q.identity(),_s.setScalar(.92));heap.setMatrixAt(i,_m);}
  heap.position.y=1.98;g.add(heap);gp.add(g);return {g,heap,ring,body:null,wob:0};});
 gp.userData={ball,own,glow,cups};
}
/* the cup's model: the one of your side red, the other one's band blue */
function dressCups(){const M=A.xs_cup;if(!M||!gp)return;const b=modelBounds('xs_cup'),k=2.7/b.size.y,ch=M.scene.children;
 gp.userData.cups.forEach((C,t)=>{if(C.body)return;const l=new THREE.LOD();let mt=ch[0].material;if(t){mt=mt.clone();mt.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+H.hue('diffuseColor.rgb'));};mt.customProgramCacheKey=()=>'cupblue';}
  ch.forEach((q,i)=>{const m=q.clone();m.material=mt;m.castShadow=false;m.receiveShadow=true;l.addLevel(m,[0,14,32][i]);});l.scale.setScalar(k);l.position.set(-(b.min.x+b.max.x)/2*k,-b.min.y*k,-(b.min.z+b.max.z)/2*k);C.g.add(l);C.body=l;});}
const pearl={
 card:{name:'珍珠大作戰',tag:'5v5 · 珍奶季限定',art:'pearl',sea:'tea27',info:'把對手打出局，珍珠直接到你手上，他身上帶的也歸你；場地中間偶爾會滾出珍珠，跑過去就能撿。最多帶 5 顆，帶回自己的大杯子倒進去才算分。打到自己人不會有珍珠，對面的杯子還會多一顆。先裝滿 50 顆的隊伍獲勝，最後 30 秒每顆算兩顆。'},
 time:210,goalText:'打倒對手拿珍珠，倒進自己的大杯子',ev:'pearl',badge:'kcup',unit:'珍珠',maps:['shop','arena','forest'],
 load:()=>loadModel('xs_cup').catch(()=>{}),
 start(){if(!gp)build();dressCups();P=[];pid=1;mid=1.2;pour=0;dbl=false;gp.visible=true;const u=gp.userData;for(const C of u.cups){C.heap.count=0;C.wob=0;}G.score=[0,0];lampsOn(true);},
 clear(){P=[];if(gp)gp.visible=false;lampsOn(false);},
 /* whoever takes an opponent out gets the pearl at once, and those he carried (five at most, the rest is gone): nothing falls on the floor, so
    nobody else can snatch it. by: null when it was somebody of his own side: no pearl for that, and the other side's cup gets one */
 out(f,by){const n=1+(f.fc|0);f.fc=0;if(by){const c=Math.min(PMAX,(by.fc|0)+n)-(by.fc|0);by.fc=(by.fc|0)+c;if(c>0){this.got(by);_v.set(f.x,1.1,f.z);burst(_v,UP,0x2a1409,8,2.6);if(by.isPlayer)H.msg('+'+c+' 珍珠','#ffd23f',.9);}else if(by.isPlayer)H.msg('滿了！先把珍珠倒進杯子','#ffb347',1.4);return;}
  const t=1-f.team;G.score[t]=Math.min(NEED,G.score[t]+1);this.poured({team:t});H.feed('打到自己人！'+H.tname(t)+'的杯子 +1','#ffb347');if(G.score[t]>=NEED)H.end(t,H.tname(t)+'的杯子裝滿了');},
 step(dt,host){
  const now=T0(),u=gp.userData;
  /* nobody walks through a cup */
  for(const f of G.fighters)if(f.alive&&(f.isPlayer||host&&f.net==null))for(const [x,z] of CUP){const dx=f.x-x,dz=f.z-z,d=hyp(dx,dz),R=CR+.36;if(d<R&&d>.001){f.x=x+dx/d*R;f.z=z+dz/d*R;}}
  if(host&&live()){
   if(!dbl&&G.time<=30){dbl=true;H.feed('最後 30 秒！每顆珍珠算兩顆','#ffd23f');H.msg('最後 30 秒！每顆算兩顆','#ffd23f',2.4);sfx.whistle();}
   mid-=dt;if(mid<=0){mid=dbl?3.5:5.5;let n=0;for(const q of P)if(q.m)n++;if(n<4){const a=Math.random()*6.28,r=2+Math.random()*7,p=spot(Math.cos(a)*r*1.5,Math.sin(a)*r*.7);P.push({i:pid++,x:p.x,z:p.z,x0:p.x,z0:p.z,t:now,a:0,m:1});}}
   for(const f of G.fighters){if(!f.alive)continue;const c=CUP[f.team];
    if((f.fc|0)<PMAX)for(let i=0;i<P.length;i++){const q=P[i];if(now-q.t<.35)continue;const dx=q.x-f.x,dz=q.z-f.z;if(dx*dx+dz*dz<1.05){P.splice(i,1);f.fc=(f.fc|0)+1;this.got(f);break;}}
    if(f.fc>0&&hyp(f.x-c[0],f.z-c[1])<REACH){f.ft=(f.ft||0)-dt;if(f.ft<=0){f.ft=.13;f.fc--;if(f.st)f.st.c++;G.score[f.team]=Math.min(NEED,G.score[f.team]+(dbl?2:1));this.poured(f);if(!f.fc)H.feed(name(f)+' 把珍珠倒進杯子','#ffd9a0');
      if(G.score[f.team]>=NEED){H.end(f.team,H.tname(f.team)+'的杯子裝滿了');return;}}}}}
  /* what is seen */
  const s=1+.05*Math.sin(now*3);let n=0;
  for(const q of P){q.a+=dt;const k=Math.min(1,q.a/.45),x=q.x0+(q.x-q.x0)*k,z=q.z0+(q.z-q.z0)*k,y=.36+.07*Math.sin(now*2.6+q.i)+Math.sin(k*Math.PI)*.75*(q.m?.5:1),z1=Math.min(1,q.a*6);
   _m.compose(_v.set(x,y,z),_q.setFromEuler(_e.set(now*1.4+q.i,q.i,0)),_s.setScalar(z1));u.ball.setMatrixAt(n,_m);_m.compose(_v.set(x,.035,z),_q.identity(),_s.setScalar(s*k));u.glow.setMatrixAt(n,_m);n++;}
  u.ball.count=u.glow.count=n;u.ball.instanceMatrix.needsUpdate=u.glow.instanceMatrix.needsUpdate=true;
  n=0;for(const f of G.fighters){if(!f.alive||f.isPlayer)continue;const c=f.fc|0;for(let i=0;i<c&&n<64;i++){const a=now*2.2+i/c*6.283,h=(2.12-.5*(f.cr||0))*(f.scale||1);_m.compose(_v.set(f.x+Math.cos(a)*.24,h+.03*Math.sin(now*5+i),f.z+Math.sin(a)*.24),_q.identity(),_s.setScalar(1));u.own.setMatrixAt(n++,_m);}}
  u.own.count=n;u.own.instanceMatrix.needsUpdate=true;
  u.cups.forEach((C,t)=>{const v=G.score[t];if(C.heap.count!==v){if(v>C.heap.count)C.wob=1;C.heap.count=v;}if(C.wob>0){C.wob=Math.max(0,C.wob-dt*3);const w=Math.sin(C.wob*18)*.035*C.wob;C.g.rotation.z=w;C.g.scale.setScalar(1+Math.sin(C.wob*3.14)*.04);}});
  carry(G.player.fc|0,'cur_tea',(G.player.fc|0)>=PMAX?'滿了，快回杯子':'帶回自己的杯子');},
 got(f){sfx.pearl(f.isPlayer?null:{x:f.x,y:1,z:f.z},f.fc|0);},
 poured(f){const c=CUP[f.team];_v.set(c[0],2.15,c[1]);burst(_v,UP,0xe9cfa4,7,2.2);sfx.plop(f.isPlayer?null:{x:c[0],y:2,z:c[1]});if(f.isPlayer){G.stats.fest=(G.stats.fest|0)+1;H.msg('+'+(dbl?2:1)+' 珍珠','#ffd23f',.8);}},
 /* a computer player fights first: while it sees, hears or has just been hit by somebody it plays as in any other match (cover, peeks, shots).
    Only when it has been quiet around it for a moment it brings its pearls home or fetches one that lies near and that nobody is watching,
    and it keeps looking left and right on the way (ai.look, game.js) */
 goal(f){const n=f.fc|0,c=CUP[f.team],sg=f.team?-1:1,d=hyp(f.x-c[0],f.z-c[1]),ai=f.ai,now=-G.time,E=H.known(f.team),near=(x,z,r)=>E.some(e=>hyp(e.x-x,e.z-z)<r);
  if(ai.quiet==null||ai.quiet>now)ai.quiet=now-9;/* a new match */
  const td=ai.tgt?hyp(ai.tgt.x-f.x,ai.tgt.z-f.z):99;if(ai.tgt||ai.hurtT<1.5||near(f.x,f.z,7))ai.quiet=now;const calm=now-ai.quiet;
  if(n&&d<5)return {x:c[0]+(f.slot%2?1:-1)*1.1,z:c[1]-sg*1.35};/* the cup is right there */
  /* hands full and the opponent far off: away with them, from cover to cover, shooting on the way */
  if(n>=4&&td>13&&ai.hurtT>1.5){ai.look=1;ai.adv={x:c[0],z:c[1]-sg*4};return null;}
  if(ai.tgt||calm<(n>=3?.7:1.3))return null;
  const late=G.time<35,home=n>=3||n>0&&(d<14||late||calm>6||G.score[f.team]+n>=NEED);
  if(home){ai.look=1;if(d<10)return {x:c[0]+(f.slot%2?1:-1)*1.1,z:c[1]-sg*1.35};ai.adv={x:c[0],z:c[1]-sg*4};return null;}
  let best=null,bd=ai.P&&ai.P.k==='rush'?12:8;for(const q of P){const e=hyp(q.x-f.x,q.z-f.z);if(e>=bd||near(q.x,q.z,10))continue;let mate=false;for(const m of G.fighters)if(m!==f&&m.alive&&m.team===f.team&&hyp(q.x-m.x,q.z-m.z)<e+(m.ai&&m.ai.pq===q.i?6:-.4)){mate=true;break;}if(!mate){bd=e;best=q;}}
  ai.pq=best?best.i:0;if(best){ai.look=1;return {x:best.x,z:best.z};}
  return null;},
 line(){const p=G.player.team;return `先裝滿 <b>${NEED}</b> 顆${dbl?' · <b class="up">每顆算兩顆</b>':''} · 你的杯子還差 <b class="${p?'b':'r'}">${Math.max(0,NEED-G.score[p])}</b> 顆`;},
 marks(){const p=G.player,L=[];if((p.fc|0)>0){const c=CUP[p.team];L.push({x:c[0],y:2.9,z:c[1],img:'ic_pour',t:'倒進杯子',c:p.team?'b':'r'});}return L;},
 radar:()=>[...CUP.map((c,t)=>({x:c[0],z:c[1],c:t?'#3cc4ff':'#ff4d86',r:9,k:1})),...P.map(q=>({x:q.x,z:q.z,c:'#1a100b',r:5}))],
 pack:()=>({p:P.map(q=>[q.i,+q.x.toFixed(1),+q.z.toFixed(1),+q.x0.toFixed(1),+q.z0.toFixed(1),q.m?1:0]),c:G.fighters.map(f=>f.fc|0),k:G.fighters.map(f=>f.st?f.st.c|0:0),d:dbl?1:0}),
 unpack(o,num){if(!o||typeof o!=='object')return;const L=Array.isArray(o.p)?o.p.slice(0,70):[],seen=new Map(P.map(q=>[q.i,q])),N=[];
  for(const a of L){if(!Array.isArray(a))continue;const i=num(a[0],0,1e7)|0;let q=seen.get(i);if(!q)q={i,x:num(a[1],-HX,HX),z:num(a[2],-HZ,HZ),x0:num(a[3],-HX,HX),z0:num(a[4],-HZ,HZ),m:a[5]?1:0,t:T0(),a:0};N.push(q);}P=N;
  dbl=!!o.d;G.fighters.forEach((f,i)=>{const c=num(o.c&&o.c[i],0,PMAX)|0,k=num(o.k&&o.k[i],0,9999)|0;if(c>(f.fc|0)){f.fc=c;this.got(f);}f.fc=c;if(f.st){if(k>f.st.c)for(let q=Math.min(5,k-f.st.c);q>0;q--)this.poured(f);f.st.c=k;}});},
 award:r=>({n:r.stats.fest|0,t:'倒進珍珠',row:`倒進珍珠 ${r.stats.fest|0} 顆`,pay:4})
};
FEST.pearl=pearl;
/* paper lanterns and little bulbs over the hall, like a street of tea stalls: two drawings for all of them */
let lamps=null;
function lampsOn(on){const yes=on&&W.map==='arena';if(!lamps){if(!yes)return;lamps=new THREE.Group();lamps.name='lanterns';const o=new THREE.Object3D(),L=[],B=[],cord=[],Y=5.9;
  for(let z=-HZ+3.5;z<HZ;z+=7.6){const n=9;for(let i=0;i<n;i++){const u=i/(n-1),x=(u*2-1)*(HX-1),y=Y-Math.sin(((u*4)%1)*Math.PI)*.55;if(i%2)L.push([x,y-.42,z,.36+.1*((i*7+z)%3)/3]);}
   for(let i=0;i<60;i++)for(const q of [i,i+1]){const u=q/60;cord.push((u*2-1)*HX,Y-Math.sin(((u*4)%1)*Math.PI)*.55,z);}for(let i=0;i<34;i++){const u=(i+.5)/34;B.push([(u*2-1)*HX,Y-.07-Math.sin(((u*4)%1)*Math.PI)*.55,z]);}}
  const c=document.createElement('canvas');c.width=16;c.height=128;{const g=c.getContext('2d'),q=g.createLinearGradient(0,0,0,128);q.addColorStop(0,'#c98a4a');q.addColorStop(.3,'#ffe2ad');q.addColorStop(.62,'#fff1d2');q.addColorStop(1,'#d79a58');g.fillStyle=q;g.fillRect(0,0,16,128);g.fillStyle='rgba(120,70,30,.35)';for(let y=6;y<128;y+=9)g.fillRect(0,y,16,1.6);g.fillStyle='#5a2f14';g.fillRect(0,0,16,5);g.fillRect(0,123,16,5);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.InstancedMesh(new THREE.SphereGeometry(1,20,14).scale(1,.92,1),new THREE.MeshBasicMaterial({map:t}),L.length);L.forEach(([x,y,z,r],i)=>{o.position.set(x,y,z);o.rotation.set(0,i,0);o.scale.setScalar(r);o.updateMatrix();m.setMatrixAt(i,o.matrix);});
  const b=new THREE.InstancedMesh(new THREE.SphereGeometry(.055,6,5),new THREE.MeshBasicMaterial({color:new THREE.Color(0xffd08a).multiplyScalar(1.6),toneMapped:false}),B.length);B.forEach(([x,y,z],i)=>{o.position.set(x,y,z);o.rotation.set(0,0,0);o.scale.setScalar(1);o.updateMatrix();b.setMatrixAt(i,o.matrix);});
  const cg=new THREE.BufferGeometry();cg.setAttribute('position',new THREE.Float32BufferAttribute(cord,3));for(const q of [m,b])q.frustumCulled=false;lamps.add(m,b,new THREE.LineSegments(cg,new THREE.LineBasicMaterial({color:0x3a2414})));W.arena.add(lamps);}
 lamps.visible=yes;}

window.__FEST={info:()=>P.length+' pearls'};
