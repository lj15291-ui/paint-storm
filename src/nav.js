/* path-finding for the computer players: a 0.5 m walk grid over the field (cells a body would touch a bunker in are shut),
   A* across it, then the path pulled straight wherever a straight run is clear. Built once, on first use. */
import {OBS,HX,HZ} from './layout.js';
import {collide} from './physics.js';

const C=.5,R=.62;/* bodies are 0.38 m round: a 0.24 m margin keeps them off the bunkers' edges */
let NX=0,NZ=0,OPEN=null;
const cx=i=>-HX+(i+.5)*C,cz=j=>-HZ+(j+.5)*C;
const ix=x=>Math.max(0,Math.min(NX-1,Math.floor((x+HX)/C))),iz=z=>Math.max(0,Math.min(NZ-1,Math.floor((z+HZ)/C)));
function build(){
 NX=Math.ceil(2*HX/C);NZ=Math.ceil(2*HZ/C);OPEN=new Uint8Array(NX*NZ);const p={x:0,z:0};
 for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){p.x=cx(i);p.z=cz(j);collide(p,R);OPEN[j*NX+i]=Math.hypot(p.x-cx(i),p.z-cz(j))<.02?1:0;}
}
const ok=(i,j)=>i>=0&&j>=0&&i<NX&&j<NZ&&OPEN[j*NX+i]===1;
/* nearest open cell to a point (a goal right against a bunker) */
function near(i,j){if(ok(i,j))return [i,j];for(let r=1;r<8;r++)for(let dj=-r;dj<=r;dj++)for(let di=-r;di<=r;di++){if(Math.max(Math.abs(di),Math.abs(dj))!==r)continue;if(ok(i+di,j+dj))return [i+di,j+dj];}return [i,j];}
/* can a body walk the straight line a->b (checked on the grid every quarter metre) */
export function clear(ax,az,bx,bz){if(!OPEN)build();const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/(C*.5));if(!d)return true;
 const px=-(bz-az)/d*.2,pz=(bx-ax)/d*.2;/* the line and two lines 0.2 m either side of it */
 for(let k=1;k<=n;k++){const t=k/n,x=ax+(bx-ax)*t,z=az+(bz-az)*t;
  if(!ok(ix(x),iz(z))||!ok(ix(x+px),iz(z+pz))||!ok(ix(x-px),iz(z-pz))){if(k===n&&d>.3)continue;/* the goal itself may sit tight to a bunker */return false;}}return true;}
/* heap-free A* (the grid is small: ~10k cells); returns waypoints after the start, ending at the goal */
let G_=null,F_=null,P_=null,S_=null,stamp=0;
export function findPath(ax,az,bx,bz){
 if(!OPEN)build();
 if(clear(ax,az,bx,bz))return [{x:bx,z:bz}];
 const N=NX*NZ;if(!G_){G_=new Float32Array(N);F_=new Float32Array(N);P_=new Int32Array(N);S_=new Uint32Array(N);}
 stamp++;
 const [si,sj]=near(ix(ax),iz(az)),[gi,gj]=near(ix(bx),iz(bz)),s=sj*NX+si,g=gj*NX+gi;
 const H=[];/* binary heap of cells by F (stale entries are skipped when popped) */
 const push=n=>{H.push(n);let k=H.length-1;while(k){const q=(k-1)>>1;if(F_[H[q]]<=F_[n])break;H[k]=H[q];k=q;}H[k]=n;};
 const pop=()=>{const top=H[0],last=H.pop();if(H.length){let k=0;const n=H.length;for(;;){let a=2*k+1;if(a>=n)break;if(a+1<n&&F_[H[a+1]]<F_[H[a]])a++;if(F_[H[a]]>=F_[last])break;H[k]=H[a];k=a;}H[k]=last;}return top;};
 G_[s]=0;F_[s]=Math.hypot(gi-si,gj-sj);P_[s]=-1;S_[s]=stamp*2;push(s);
 let found=false,it=0;
 while(H.length&&it++<20000){
  const c=pop();if(S_[c]===stamp*2+1)continue;
  if(c===g){found=true;break;}
  S_[c]=stamp*2+1;const ci=c%NX,cj=(c/NX)|0;
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++){if(!di&&!dj)continue;const ni=ci+di,nj=cj+dj;if(!ok(ni,nj))continue;
   if(di&&dj&&(!ok(ci+di,cj)||!ok(ci,cj+dj)))continue;/* no cutting a bunker's corner */
   const n=nj*NX+ni;if(S_[n]===stamp*2+1)continue;const gg=G_[c]+(di&&dj?1.4142:1);
   if(S_[n]!==stamp*2||gg<G_[n]){G_[n]=gg;F_[n]=gg+Math.hypot(gi-ni,gj-nj);P_[n]=c;S_[n]=stamp*2;push(n);}}
 }
 if(!found)return [{x:bx,z:bz}];
 const pts=[];for(let c=g;c!==-1&&c!==s;c=P_[c])pts.push({x:cx(c%NX),z:cz((c/NX)|0)});pts.reverse();pts[pts.length-1]={x:bx,z:bz};
 /* pull it straight: from each kept point, jump to the farthest point still in a clear line */
 const out=[];let fx=ax,fz=az,k=0;
 while(k<pts.length){let far=k;for(let m=pts.length-1;m>k;m--)if(clear(fx,fz,pts[m].x,pts[m].z)){far=m;break;}
  out.push(pts[far]);fx=pts[far].x;fz=pts[far].z;k=far+1;}
 return out;
}
/* another map: the grid is worked out again */
export const navReset=()=>{OPEN=null;G_=null;};
export const navReady=()=>{if(!OPEN)build();};
