/* the computer players learn from how people play.
   While a real match runs (on your own or hosting a room), every person on the field is watched: where they spend their time,
   where they stand when they take someone out, where they get taken out, how soon they push up to the middle, how long they
   hold a spot and how much they crouch. After the match this is folded into a slowly changing "brain" (a little of each
   match, so one odd match does not change much), kept in this browser and, on the game site, added to one shared brain that
   everyone's matches teach. The bots then
   - like the spots where people score and stay away from the spots where people get caught,
   - expect people to be where people usually are, and watch / hide from there when they have no sighting,
   - push and hold more like people do.
   Positions are stored from each side's own point of view (own end = +z), on a 4 m grid. */
import {HX,HZ} from './layout.js';

const C=4,NX=Math.ceil(2*HX/C),NZ=Math.ceil(2*HZ/C),N=NX*NZ;
let KEY='ps2_brain',WHERE='arena';
const blank=()=>({n:0,occ:new Array(N).fill(0),kill:new Array(N).fill(0),death:new Array(N).fill(0),st:{push:22,hold:3,crouch:.35}});
let LOCAL=blank(),GLOBAL=null,EFF=null;
try{const j=JSON.parse(localStorage.getItem(KEY)||'null');if(j&&j.occ&&j.occ.length===N)LOCAL=j;}catch(e){}
const cell=(x,zn)=>{const i=Math.max(0,Math.min(NX-1,Math.floor((x+HX)/C))),j=Math.max(0,Math.min(NZ-1,Math.floor((zn+HZ)/C)));return j*NX+i;};
export const zOwn=(team,z)=>team===0?z:-z;/* team 0 starts at +z */

/* every map has its own brain: people hold different spots in a forest */
export function brainMap(id){if(id===WHERE)return;WHERE=id;KEY=id==='arena'?'ps2_brain':'ps2_brain_'+id;LOCAL=blank();GLOBAL=null;EFF=null;try{const j=JSON.parse(localStorage.getItem(KEY)||'null');if(j&&j.occ&&j.occ.length===N)LOCAL=j;}catch(e){}loadShared();}
const API=()=>'api/brain'+(WHERE==='arena'?'':'?m='+WHERE);
/* what the bots use: the shared brain where there is one, mixed with this browser's own */
function eff(){
 if(EFF)return EFF;
 const L=LOCAL,Gb=GLOBAL;
 if(!Gb||!Gb.n){EFF=L;return EFF;}
 if(!L.n){EFF=Gb;return EFF;}
 const w=Math.min(.5,L.n/(L.n+6));const mix=(a,b)=>a.map((v,i)=>v*(1-w)+b[i]*w);
 EFF={n:Gb.n+L.n,occ:mix(Gb.occ,L.occ),kill:mix(Gb.kill,L.kill),death:mix(Gb.death,L.death),
  st:{push:Gb.st.push*(1-w)+L.st.push*w,hold:Gb.st.hold*(1-w)+L.st.hold*w,crouch:Gb.st.crouch*(1-w)+L.st.crouch*w}};
 return EFF;
}
export const brainN=()=>eff().n|0;
/* how sure the bots are about what they learned: nothing at first, fully after about 12 matches */
const conf=()=>Math.min(1,(eff().n||0)/12);

/* ---- watching a match ---- */
let M=null;
export function watchStart(){M={occ:new Array(N).fill(0),kill:new Array(N).fill(0),death:new Array(N).fill(0),t:0,push:[],hold:[],cr:0,crN:0,p:{}};}
export function watchStop(){M=null;}
/* every frame, for each person on the field */
export function watch(dt,people,roundT){
 if(!M)return;
 for(const f of people){if(!f.alive)continue;
  const zn=zOwn(f.team,f.z),k=cell(f.x,zn);M.occ[k]+=dt;M.t+=dt;
  M.cr+=(f.cr||0)*dt;M.crN+=dt;
  const s=M.p[f.id]||(M.p[f.id]={still:0,pushed:false,life:0});s.life+=dt;
  const sp=Math.hypot(f.vx||0,f.vz||0);
  if(sp<.6)s.still+=dt;else{if(s.still>.6)M.hold.push(Math.min(15,s.still));s.still=0;}
  if(!s.pushed&&zn<6){s.pushed=true;M.push.push(Math.min(60,s.life));}}
}
export function watchSpawn(f){if(M&&M.p[f.id]){M.p[f.id].pushed=false;M.p[f.id].life=0;M.p[f.id].still=0;}}
export function watchKill(att){if(M&&att)M.kill[cell(att.x,zOwn(att.team,att.z))]+=1;}
export function watchDeath(v){if(M&&v)M.death[cell(v.x,zOwn(v.team,v.z))]+=1;}

/* after the match: fold it in a little */
const norm=a=>{const s=a.reduce((x,y)=>x+y,0);return s>0?a.map(v=>v/s):null;};
const avg=(a,d)=>a.length?a.reduce((x,y)=>x+y,0)/a.length:d;
export function learn(){
 if(!M||M.t<20){M=null;return null;}/* too short to say anything */
 const occ=norm(M.occ);if(!occ){M=null;return null;}
 const kill=norm(M.kill),death=norm(M.death);
 const one={occ,kill:kill||occ.map(()=>0),death:death||occ.map(()=>0),st:{push:avg(M.push,LOCAL.st.push),hold:avg(M.hold,LOCAL.st.hold),crouch:M.crN?M.cr/M.crN:LOCAL.st.crouch},hasK:!!kill,hasD:!!death};
 const a=Math.max(.12,1/(LOCAL.n+1));/* the first matches count fully, later ones a little each */
 const fold=(B,x,on)=>on?B.map((v,i)=>v*(1-a)+x[i]*a):B;
 LOCAL.occ=fold(LOCAL.occ,one.occ,1);LOCAL.kill=fold(LOCAL.kill,one.kill,one.hasK);LOCAL.death=fold(LOCAL.death,one.death,one.hasD);
 for(const k of ['push','hold','crouch'])LOCAL.st[k]=LOCAL.st[k]*(1-a)+one.st[k]*a;
 LOCAL.n++;EFF=null;
 try{localStorage.setItem(KEY,JSON.stringify(LOCAL));}catch(e){}
 M=null;
 return one;
}

/* ---- shared brain on the game site ---- */
export function loadShared(){const w=WHERE;return fetch(API()).then(r=>r.ok?r.json():null).then(j=>{if(w===WHERE&&j&&j.occ&&j.occ.length===N){GLOBAL=j;EFF=null;}}).catch(()=>{});}
export function sendShared(one){if(!one)return;const r=a=>a.map(v=>Math.round(v*1e4)/1e4);
 fetch(API(),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({occ:r(one.occ),kill:one.hasK?r(one.kill):null,death:one.hasD?r(one.death):null,st:one.st})})
 .then(r=>r.ok?r.json():null).then(j=>{if(j&&j.occ&&j.occ.length===N){GLOBAL=j;EFF=null;}}).catch(()=>{});}

/* ---- what the bots ask ---- */
const MAXC=new Map();
function rel(arr,k){const B=eff();let m=MAXC.get(arr);if(!m||m.n!==B.n||m.b!==B){m={n:B.n,b:B,v:Math.max(1e-6,...arr)};MAXC.set(arr,m);}return arr[k]/m.v;}
/* extra score for a cover spot at (x,z) for a bot of this team: where people score, a bonus; where people get caught, less */
export function spotValue(team,x,z){
 const c=conf();if(c<=0)return 0;const B=eff(),k=cell(x,zOwn(team,z));
 return c*(2*rel(B.occ,k)+3.5*rel(B.kill,k)-3*rel(B.death,k));
}
/* where people on the other side most likely are now (field coordinates), when the bot has no sighting at all:
   the busiest cell people use, on the near half of their own side or the middle */
export function likelyFoe(team,near){
 const c=conf();if(c<.25)return null;const B=eff(),foe=1-team;let best=-1,bv=0;
 for(let k=0;k<N;k++){const zn=-HZ+((k/NX|0)+.5)*C;if(zn>14||zn<-10)continue;/* their forward half, from their point of view */
  const x=-HX+(k%NX+.5)*C,z=foe===0?zn:-zn,d=near?Math.hypot(x-near.x,z-near.z):0;
  const v=B.occ[k]+.6*B.kill[k]-d*.002;if(v>bv){bv=v;best=k;}}
 if(best<0)return null;
 const x=-HX+(best%NX+.5)*C,zn=-HZ+((best/NX|0)+.5)*C;return {x,z:foe===0?zn:-zn,guess:true};
}
/* how people play: push sooner / later, hold longer / shorter, crouch more / less (1 = like the bots already do) */
export function styleOf(){const c=conf();if(c<=0)return {push:1,hold:1};const s=eff().st;
 return {push:1+c*.6*(Math.max(.6,Math.min(1.7,22/Math.max(6,s.push)))-1),hold:1+c*.6*(Math.max(.5,Math.min(2,s.hold/3))-1)};}
