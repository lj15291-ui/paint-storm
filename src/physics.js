/* walking collision against the bunker footprints (polygons from v1.3, cans are circles) and the field boards */
import {OBS,HX,HZ} from './layout.js';

/* push a circle (x,z,r) out of every footprint it overlaps; returns the corrected position */
export function collide(p,r){
 for(const o of OBS){
  if(p.x<o.x-o.w/2-r-1||p.x>o.x+o.w/2+r+1||p.z<o.z-o.d/2-r-1||p.z>o.z+o.d/2+r+1)continue;
  if(o.shape==='can'){const dx=p.x-o.x,dz=p.z-o.z,d=Math.hypot(dx,dz),R=o.r+r;if(d<R){const k=(R-d)/(d||1);p.x+=dx*k;p.z+=dz*k;}continue;}
  const P=o.poly;if(!P)continue;
  /* closest point on the polygon outline, inside test by crossings */
  let best=1e9,bx=0,bz=0,inside=false;const n=P.length/2;
  for(let i=0,j=n-1;i<n;j=i++){
   const ax=P[j*2],az=P[j*2+1],cx=P[i*2],cz=P[i*2+1];
   if(((cz>p.z)!==(az>p.z))&&(p.x<(ax-cx)*(p.z-cz)/(az-cz)+cx))inside=!inside;
   const ex=cx-ax,ez=cz-az,l2=ex*ex+ez*ez||1;let t=((p.x-ax)*ex+(p.z-az)*ez)/l2;t=t<0?0:t>1?1:t;
   const qx=ax+ex*t,qz=az+ez*t,d=(p.x-qx)**2+(p.z-qz)**2;if(d<best){best=d;bx=qx;bz=qz;}
  }
  const d=Math.sqrt(best);
  if(inside){const dx=bx-p.x,dz=bz-p.z,l=d||1;p.x=bx+dx/l*r;p.z=bz+dz/l*r;}
  else if(d<r){const dx=p.x-bx,dz=p.z-bz,l=d||1;p.x=bx+dx/l*r;p.z=bz+dz/l*r;}
 }
 p.x=Math.max(-HX+r,Math.min(HX-r,p.x));p.z=Math.max(-HZ+r,Math.min(HZ-r,p.z));
 return p;
}

function crosses(P,ax,az,bx,bz){const n=P.length/2;for(let i=0,j=n-1;i<n;j=i++){const cx=P[j*2],cz=P[j*2+1],dx=P[i*2],dz=P[i*2+1],d1=(bx-ax)*(cz-az)-(bz-az)*(cx-ax),d2=(bx-ax)*(dz-az)-(bz-az)*(dx-ax),d3=(dx-cx)*(az-cz)-(dz-cz)*(ax-cx),d4=(dx-cx)*(bz-cz)-(dz-cz)*(bx-cx);if(d1*d2<0&&d3*d4<0)return true;}return false;}
/* is the straight line a->b (on the floor plan, at height y) blocked by a bunker? cheap line-of-sight for the bots */
export function blocked(ax,az,bx,bz,y){
 for(const o of OBS){
  if(y>o.h)continue;
  if(o.wall){/* a long thin wall: does the line really cross its footprint */if(crosses(o.poly,ax,az,bx,bz))return true;continue;}
  const r=Math.max(o.w,o.d)/2;
  /* distance from bunker centre to the segment */
  const ex=bx-ax,ez=bz-az,l2=ex*ex+ez*ez||1;let t=((o.x-ax)*ex+(o.z-az)*ez)/l2;t=t<0?0:t>1?1:t;
  const d=Math.hypot(ax+ex*t-o.x,az+ez*t-o.z);
  if(d<r*.8&&t>.02&&t<.98)return true;
 }
 return false;
}
