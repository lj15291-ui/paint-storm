/* inflatable bunkers built in code: taut air-filled shells with sewn colour panels, piping on every seam and tie-down straps.
   Each shape starts as a sharp solid (pyramid, box, cylinder, tube). A point x on its surface is pulled to
   c + (x-c)/F(x-c), where F is a smooth "p-norm" version of the solid's gauge: the edges round off and the
   faces bulge like a pressurised membrane. A panel of the sharp solid maps to a panel of the shell, so colour
   borders and seams stay crisp, and normals come from the gradient of F (smooth shading, no faceting). */
import * as THREE from 'three';

const C=h=>{const c=new THREE.Color(h);return [c.r,c.g,c.b];};/* linear rgb */
export const BK_COL={navy:C(0x16244f),yellow:C(0xf3b40e),red:C(0xd0161d),blue:C(0x1840c8),orange:C(0xff5212),sky:C(0x2a9fe0),
 pipe:C(0x101114),strap:C(0x1a1b1f),ring:C(0x8a8f98)};

/* ---------- gauges (homogeneous of degree 1 in v = x - c) ---------- */
function polyGauge(planes,c,q){
 const P=planes.map(([n,p])=>{const l=Math.hypot(n[0],n[1],n[2]),u=[n[0]/l,n[1]/l,n[2]/l];const d=u[0]*(p[0]-c[0])+u[1]*(p[1]-c[1])+u[2]*(p[2]-c[2]);/* outward: the centre is inside */return [u[0]/d,u[1]/d,u[2]/d];});
 return {
  F(v){let s=0;for(const a of P){const h=a[0]*v[0]+a[1]*v[1]+a[2]*v[2];if(h>0)s+=Math.pow(h,q);}return Math.pow(s,1/q);},
  N(v){let x=0,y=0,z=0;for(const a of P){const h=a[0]*v[0]+a[1]*v[1]+a[2]*v[2];if(h>0){const w=Math.pow(h,q-1);x+=w*a[0];y+=w*a[1];z+=w*a[2];}}const l=Math.hypot(x,y,z)||1;return [x/l,y/l,z/l];}};
}
/* axis 1 = y (upright can) or 0 = x (lying tube); r1, r2 the radii across the axis, H half length */
function cylGauge(axis,r1,r2,H,q){
 const ax=axis,o1=ax===1?0:1,o2=2,qe=q;
 return {
  F(v){const a=v[o1]/r1,b=v[o2]/r2,r=Math.hypot(a,b),e=Math.abs(v[ax])/H;return Math.pow(Math.pow(r,q)+Math.pow(e,qe),1/q);},
  N(v){const a=v[o1]/r1,b=v[o2]/r2,r=Math.hypot(a,b)||1e-9,e=Math.abs(v[ax])/H;
   const k=Math.pow(r,q-1)/r,g=[0,0,0];g[o1]=k*a/r1;g[o2]=k*b/r2;g[ax]=(qe/q)*Math.pow(e,qe-1)*Math.sign(v[ax])/H;
   const l=Math.hypot(g[0],g[1],g[2])||1;return [g[0]/l,g[1]/l,g[2]/l];}};
}

/* ---------- mesh builder ---------- */
class Mesh{
 constructor(sh,off=0){this.sh=sh;this.off=off;this.logos=[];this.p=[];this.n=[];this.c=[];this.u=[];this.i=[];this.lo=[1e9,1e9,1e9];this.hi=[-1e9,-1e9,-1e9];}
 /* a point of the sharp solid -> point + normal of the shell */
 map(x){const c=this.sh.c,v=[x[0]-c[0],x[1]-c[1],x[2]-c[2]],f=this.sh.g.F(v),n=this.sh.g.N(v),o=this.off;return [[c[0]+v[0]/f+n[0]*o,c[1]+v[1]/f+n[1]*o,c[2]+v[2]/f+n[2]*o],n];}
 vert(p,n,col,u,v){this.p.push(p[0],p[1],p[2]);this.n.push(n[0],n[1],n[2]);this.c.push(col[0],col[1],col[2]);this.u.push(u,v);return this.p.length/3-1;}
 tri(a,b,c){/* keep the winding outward */
  const P=this.p,N=this.n;const ux=P[b*3]-P[a*3],uy=P[b*3+1]-P[a*3+1],uz=P[b*3+2]-P[a*3+2],vx=P[c*3]-P[a*3],vy=P[c*3+1]-P[a*3+1],vz=P[c*3+2]-P[a*3+2];
  const fx=uy*vz-uz*vy,fy=uz*vx-ux*vz,fz=ux*vy-uy*vx;if(fx*fx+fy*fy+fz*fz<1e-14)return;
  const nx=N[a*3]+N[b*3]+N[c*3],ny=N[a*3+1]+N[b*3+1]+N[c*3+1],nz=N[a*3+2]+N[b*3+2]+N[c*3+2];
  if(fx*nx+fy*ny+fz*nz<0)this.i.push(a,c,b);else this.i.push(a,b,c);}
 /* a grid patch: X(s,t) on the sharp solid for s,t in [0,1]; uv(s,t) in metres for the fabric texture */
 grid(X,ns,nt,col,uv,clS=.55,clT=.55,wrapS=false){
  const K=(t,a)=>t-a*Math.sin(2*Math.PI*t)/(2*Math.PI);/* denser rows near the seams */
  const base=this.p.length/3,cols=ns+1;
  for(let j=0;j<=nt;j++)for(let i=0;i<=ns;i++){const s=K(i/ns,clS),t=K(j/nt,clT),x=X(s,t),[p,n]=this.map(x),w=uv(s,t);this.vert(p,n,col,w[0],w[1]);for(let k=0;k<3;k++){if(p[k]<this.lo[k])this.lo[k]=p[k];if(p[k]>this.hi[k])this.hi[k]=p[k];}}
  for(let j=0;j<nt;j++)for(let i=0;i<ns;i++){const a=base+j*cols+i,b=a+1,c=a+cols,d=c+1;this.tri(a,b,d);this.tri(a,d,c);}
 }
 /* a seam: piping cord along a curve of the sharp solid */
 pipe(X,n,r,closed,col=BK_COL.pipe,sides=6){
  const pts=[],nrm=[];for(let k=0;k<=n;k++){const [p,nn]=this.map(X(k/n));pts.push(p);nrm.push(nn);}
  const base=this.p.length/3;
  for(let k=0;k<=n;k++){const a=pts[Math.max(0,k-1)],b=pts[Math.min(n,k+1)];let t=[b[0]-a[0],b[1]-a[1],b[2]-a[2]];const tl=Math.hypot(...t)||1;t=t.map(x=>x/tl);
   const N=nrm[k],B=[t[1]*N[2]-t[2]*N[1],t[2]*N[0]-t[0]*N[2],t[0]*N[1]-t[1]*N[0]];
   for(let s=0;s<sides;s++){const a2=s/sides*Math.PI*2,ca=Math.cos(a2),sa=Math.sin(a2);const d=[N[0]*ca+B[0]*sa,N[1]*ca+B[1]*sa,N[2]*ca+B[2]*sa];
    const P=pts[k];this.vert([P[0]+N[0]*r*.35+d[0]*r,P[1]+N[1]*r*.35+d[1]*r,P[2]+N[2]*r*.35+d[2]*r],d,col,k*.05,s/sides);}}
  for(let k=0;k<n;k++)for(let s=0;s<sides;s++){const a=base+k*sides+s,b=base+k*sides+(s+1)%sides,c=a+sides,d=b+sides;this.i.push(a,c,d,a,d,b);}
 }
 /* a box between two points (straps): from p0 to p1, width w, thickness th, facing direction f */
 slab(p0,p1,f,w,th,col){
  const t=[p1[0]-p0[0],p1[1]-p0[1],p1[2]-p0[2]],l=Math.hypot(...t);const T=t.map(x=>x/l);
  let S=[T[1]*f[2]-T[2]*f[1],T[2]*f[0]-T[0]*f[2],T[0]*f[1]-T[1]*f[0]];if(Math.hypot(...S)<1e-6)S=[T[1],-T[0],0];const sl=Math.hypot(...S)||1;S=S.map(x=>x/sl);
  const F=[S[1]*T[2]-S[2]*T[1],S[2]*T[0]-S[0]*T[2],S[0]*T[1]-S[1]*T[0]];
  const cor=[];for(const e of [0,1])for(const a of [-1,1])for(const b of [-1,1]){const P=e?p1:p0;cor.push([P[0]+S[0]*a*w/2+F[0]*b*th/2,P[1]+S[1]*a*w/2+F[1]*b*th/2,P[2]+S[2]*a*w/2+F[2]*b*th/2]);}
  const quad=(i0,i1,i2,i3,n)=>{const b=this.p.length/3;for(const i of [i0,i1,i2,i3])this.vert(cor[i],n,col,0,0);this.tri(b,b+1,b+2);this.tri(b,b+2,b+3);};
  quad(1,3,7,5,F);quad(0,4,6,2,F.map(x=>-x));quad(2,6,7,3,S);quad(0,1,5,4,S.map(x=>-x));
 }
 ring(p,axis,R,r,col){/* a small steel ring around an axis */
  const n=10,m=4,base=this.p.length/3;let a=[0,1,0];if(Math.abs(axis[1])>.9)a=[1,0,0];
  const U=[axis[1]*a[2]-axis[2]*a[1],axis[2]*a[0]-axis[0]*a[2],axis[0]*a[1]-axis[1]*a[0]],ul=Math.hypot(...U);for(let i=0;i<3;i++)U[i]/=ul;
  const V=[axis[1]*U[2]-axis[2]*U[1],axis[2]*U[0]-axis[0]*U[2],axis[0]*U[1]-axis[1]*U[0]];
  for(let i=0;i<=n;i++){const t=i/n*Math.PI*2,d=[U[0]*Math.cos(t)+V[0]*Math.sin(t),U[1]*Math.cos(t)+V[1]*Math.sin(t),U[2]*Math.cos(t)+V[2]*Math.sin(t)];
   for(let j=0;j<=m;j++){const s=j/m*Math.PI*2,nn=[d[0]*Math.cos(s)+axis[0]*Math.sin(s),d[1]*Math.cos(s)+axis[1]*Math.sin(s),d[2]*Math.cos(s)+axis[2]*Math.sin(s)];
    this.vert([p[0]+d[0]*R+nn[0]*r,p[1]+d[1]*R+nn[1]*r,p[2]+d[2]*R+nn[2]*r],nn,col,0,0);}}
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){const a=base+i*(m+1)+j,b=a+1,c=a+m+1,d=c+1;this.i.push(a,c,d,a,d,b);}
 }
 /* a tie-down strap from a point of the sharp solid near the floor, out to a stake ring on the floor */
 tie(x,out){
  const [p,n]=this.map(x);const g=[p[0]+out[0]*.17,0.012,p[2]+out[2]*.17];
  this.slab([p[0]+n[0]*.004,p[1],p[2]+n[2]*.004],g,[n[0],0,n[2]],.035,.005,BK_COL.strap);
  this.ring([g[0]+out[0]*.025,0.03,g[2]+out[2]*.025],[out[2],0,-out[0]],.028,.005,BK_COL.ring);
 }
 geometry(){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));
  g.setIndex(this.p.length/3>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));
  g.computeBoundingBox();g.computeBoundingSphere();return g;}
}

const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>{const l=Math.hypot(a[0],a[1],a[2]);return [a[0]/l,a[1]/l,a[2]/l];};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
/* a flat quad panel A B C D (or a triangle: D = C) of the sharp solid, with uv in metres along its own plane */
function quadPanel(M,A,B,Cc,D,col,ns,nt){
 const e1=unit(sub(B,A)),e2=unit(cross(cross(e1,sub(D,A)),e1));
 const X=(s,t)=>lerp(lerp(A,B,s),lerp(D,Cc,s),t);
 M.grid(X,ns,nt,col,(s,t)=>{const x=sub(X(s,t),A);return [dot(x,e1),dot(x,e2)];});
}
/* seams along straight edges of the sharp solid */
function edgePipe(M,A,B,n,r){M.pipe(t=>lerp(A,B,t),n,r,false);}

/* a printed logo on part of a panel: X(s,t) over the logo's rectangle, row 0 = white print, 1 = navy print */
function logoGeo(sh,X,row,ns=18,nt=6){
 const L=new Mesh(sh,.0035),e=1e-3,p0=X(.5,.5),[,n0]=L.map(p0);
 const flip=dot(cross(sub(X(.5+e,.5),p0),sub(X(.5,.5+e),p0)),n0)<0;/* text reads left to right from outside */
 L.grid(X,ns,nt,[1,1,1],(s,t)=>[flip?1-s:s,row?t*.5:.5+t*.5],0,0);return L.geometry();
}
const quadAt=(A,B,Cc,D)=>(s,t)=>lerp(lerp(A,B,s),lerp(D,Cc,s),t);
const sub01=(X,s0,s1,t0,t1)=>(s,t)=>X(s0+(s1-s0)*s,t0+(t1-t0)*t);

/* ---------- the five bunkers ---------- */
/* res: 1 near, .5 middle, .25 far. All in the bunker's own frame: floor at y=0, centred on x/z. */
function pyramid(w,h,d,res){/* the "tri": a four-sided pyramid, navy and yellow faces */
 const x=w/2,z=d/2,c=[0,h*.3,0],A=[-x,0,-z],B=[x,0,-z],Cc=[x,0,z],D=[-x,0,z],T=[0,h,0];
 const planes=[[[0,-1,0],[0,0,0]]];const ring=[A,B,Cc,D];
 for(let i=0;i<4;i++){const p=ring[i],q=ring[(i+1)%4];planes.push([cross(sub(q,p),sub(T,p)),p]);}
 const M=new Mesh({c,g:polyGauge(planes,c,5.2)});const n=Math.max(4,Math.round(26*res)),cols=[BK_COL.yellow,BK_COL.navy,BK_COL.yellow,BK_COL.navy];
 for(let i=0;i<4;i++){quadPanel(M,ring[(i+1)%4],ring[i],T,T,cols[i],n,n);M.logos.push([sub01(quadAt(ring[(i+1)%4],ring[i],T,T),.3,.7,.13,.25),i%2?0:1]);}
 quadPanel(M,A,B,Cc,D,BK_COL.navy,Math.max(2,n>>1),Math.max(2,n>>1));
 if(res>=.5){const pn=Math.round(40*res),r=.014;for(let i=0;i<4;i++){edgePipe(M,ring[i],T,pn,r);edgePipe(M,ring[i],ring[(i+1)%4],pn,r);}}
 if(res>=1)for(const p of ring){const o=unit([p[0],0,p[2]]);M.tie([p[0]*.9,.15,p[2]*.9],o);}
 return M;
}
function brick(w,h,d,res){/* the big "bean": a tall rounded brick, red with a blue stripe over the top */
 const x=w/2,z=d/2,tx=x*.9,tz=z*.9,c=[0,h*.46,0];
 const b=[[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z]],t=[[-tx,h,-tz],[tx,h,-tz],[tx,h,tz],[-tx,h,tz]];
 const planes=[[[0,-1,0],[0,0,0]],[[0,1,0],[0,h,0]]];
 for(let i=0;i<4;i++){const p=b[i],q=b[(i+1)%4];planes.push([cross(sub(q,p),sub(t[i],p)),p]);}
 const M=new Mesh({c,g:polyGauge(planes,c,4.2)});const n=Math.max(3,Math.round(22*res));
 const s0=.36,s1=.64;/* the stripe runs across the x-faces and the top, between these fractions of the depth */
 const pr=.014,pn=Math.round(36*res);
 /* the z-faces: plain red */
 quadPanel(M,b[1],b[0],t[0],t[1],BK_COL.red,n,n);quadPanel(M,b[3],b[2],t[2],t[3],BK_COL.red,n,n);
 M.logos.push([sub01(quadAt(b[1],b[0],t[0],t[1]),.2,.8,.5,.68),0],[sub01(quadAt(b[3],b[2],t[2],t[3]),.2,.8,.5,.68),0]);
 /* the x-faces and the top in three strips each */
 const strips=(P0,P1,P2,P3)=>{/* P0->P1 runs along z; split at s0,s1 */
  const a=lerp(P0,P1,s0),bq=lerp(P0,P1,s1),c2=lerp(P3,P2,s0),d2=lerp(P3,P2,s1);const m=Math.max(2,Math.round(n*.36)),m2=Math.max(2,Math.round(n*.3));
  quadPanel(M,P0,a,c2,P3,BK_COL.red,m,n);quadPanel(M,a,bq,d2,c2,BK_COL.blue,m2,n);quadPanel(M,bq,P1,P2,d2,BK_COL.red,m,n);
  if(res>=.5){edgePipe(M,a,c2,pn,pr*.8);edgePipe(M,bq,d2,pn,pr*.8);}};
 strips(b[0],b[3],t[3],t[0]);/* -x face */
 strips(b[2],b[1],t[1],t[2]);/* +x face */
 strips(t[0],t[3],t[2],t[1]);/* top */
 quadPanel(M,b[0],b[1],b[2],b[3],BK_COL.red,Math.max(2,n>>1),Math.max(2,n>>1));
 if(res>=.5)for(let i=0;i<4;i++){edgePipe(M,b[i],b[(i+1)%4],pn,pr);edgePipe(M,t[i],t[(i+1)%4],pn,pr);edgePipe(M,b[i],t[i],pn,pr);}
 if(res>=1)for(let i=0;i<4;i++){const o=unit([b[i][0],0,b[i][2]]);M.tie([b[i][0]*.92,.2,b[i][2]*.92],o);}
 return M;
}
function mat(w,h,d,res){/* the upright gym-mat block: firm box, blue front and back, yellow sides and top, two black straps */
 const x=w/2,z=d/2,c=[0,h/2,0];
 const planes=[[[1,0,0],[x,0,0]],[[-1,0,0],[-x,0,0]],[[0,1,0],[0,h,0]],[[0,-1,0],[0,0,0]],[[0,0,1],[0,0,z]],[[0,0,-1],[0,0,-z]]];
 const M=new Mesh({c,g:polyGauge(planes,c,5.5)});const n=Math.max(3,Math.round(20*res));
 const P=(sx,sy,sz)=>[sx*x,sy?h:0,sz*z];
 quadPanel(M,P(-1,0,1),P(1,0,1),P(1,1,1),P(-1,1,1),BK_COL.blue,n,n);quadPanel(M,P(1,0,-1),P(-1,0,-1),P(-1,1,-1),P(1,1,-1),BK_COL.blue,n,n);
 quadPanel(M,P(1,0,1),P(1,0,-1),P(1,1,-1),P(1,1,1),BK_COL.yellow,n,n);quadPanel(M,P(-1,0,-1),P(-1,0,1),P(-1,1,1),P(-1,1,-1),BK_COL.yellow,n,n);
 M.logos.push([sub01(quadAt(P(-1,0,1),P(1,0,1),P(1,1,1),P(-1,1,1)),.18,.82,.42,.58),0],[sub01(quadAt(P(1,0,-1),P(-1,0,-1),P(-1,1,-1),P(1,1,-1)),.18,.82,.42,.58),0]);
 quadPanel(M,P(-1,1,1),P(1,1,1),P(1,1,-1),P(-1,1,-1),BK_COL.yellow,n,n);quadPanel(M,P(-1,0,-1),P(1,0,-1),P(1,0,1),P(-1,0,1),BK_COL.blue,n>>1||2,n>>1||2);
 if(res>=.5){const pn=Math.round(36*res),r=.013;
  for(const sx of [-1,1])for(const sz of [-1,1])edgePipe(M,P(sx,0,sz),P(sx,1,sz),pn,r);
  for(const sy of [0,1]){edgePipe(M,P(-1,sy,-1),P(1,sy,-1),pn,r);edgePipe(M,P(-1,sy,1),P(1,sy,1),pn,r);edgePipe(M,P(-1,sy,-1),P(-1,sy,1),pn,r);edgePipe(M,P(1,sy,-1),P(1,sy,1),pn,r);}
  /* the straps: flat black bands around the block */
  for(const fy of [.3,.72]){const y=h*fy,loop=[[-x,y,-z],[x,y,-z],[x,y,z],[-x,y,z]];
   for(let i=0;i<4;i++)M.pipe(t=>lerp(loop[i],loop[(i+1)%4],t),Math.round(28*res),.02,false,BK_COL.strap,4);}}
 if(res>=1)for(const sx of [-1,1])for(const sz of [-1,1])M.tie([sx*x*.97,.12,sz*z*.97],unit([sx,0,sz]));
 return M;
}
function can(w,h,d,res){/* the upright can: orange, blue bands near the top and bottom, blue lid */
 const R=Math.min(w,d)/2,H=h/2,c=[0,H,0];
 const M=new Mesh({c,g:cylGauge(1,R,R,H,5.5)});const na=Math.max(10,Math.round(44*res)),cl=.0;
 const side=(y0,y1,col,nt)=>M.grid((s,t)=>{const a=s*Math.PI*2;return [R*Math.cos(a),y0+(y1-y0)*t,R*Math.sin(a)];},na,nt,col,(s,t)=>[s*Math.PI*2*R,y0+(y1-y0)*t],cl,.3);
 const bands=[[0,.1,'orange'],[.1,.17,'blue'],[.17,.8,'orange'],[.8,.87,'blue'],[.87,1,'orange']];
 for(const [a,b,k] of bands)side(a*h,b*h,BK_COL[k],Math.max(2,Math.round(28*res*(b-a)/.2)));
 const cap=(y,col)=>M.grid((s,t)=>{const a=s*Math.PI*2,r=R*(1-t);return [r*Math.cos(a),y,r*Math.sin(a)];},na,Math.max(3,Math.round(14*res)),col,(s,t)=>{const a=s*Math.PI*2,r=R*(1-t);return [r*Math.cos(a),r*Math.sin(a)];},0,.35);
 cap(h,BK_COL.blue);cap(0,BK_COL.orange);
 for(const a0 of [Math.PI*.5,Math.PI*1.5])M.logos.push([(s,t)=>{const a=a0+.62-s*1.24;return [R*Math.cos(a),h*(.5+t*.17),R*Math.sin(a)];},0]);
 if(res>=.5){const pn=Math.round(48*res),r=.013;const ringAt=y=>M.pipe(t=>{const a=t*Math.PI*2;return [R*Math.cos(a),y,R*Math.sin(a)];},pn,r,true);
  for(const f of [0,.1,.17,.8,.87,1])ringAt(f*h);
  M.pipe(t=>[R,t*h,0],Math.round(40*res),r*.8,false);}
 if(res>=1)for(let i=0;i<4;i++){const a=i*Math.PI/2+.6,o=[Math.cos(a),0,Math.sin(a)];M.tie([R*o[0],.14,R*o[2]],o);}
 return M;
}
function tube(w,h,d,res){/* the lying tube of the snake: sky blue with red ends and two straps */
 const a=w/2,r1=h/2,r2=d/2,c=[0,r1,0];
 const M=new Mesh({c,g:cylGauge(0,r1,r2,a,5.5)});const na=Math.max(8,Math.round(40*res));
 const side=(x0,x1,col,nt)=>M.grid((s,t)=>{const q=s*Math.PI*2;return [x0+(x1-x0)*t,r1+r1*Math.cos(q),r2*Math.sin(q)];},na,nt,col,(s,t)=>[s*Math.PI*2*(r1+r2)/2,x0+(x1-x0)*t],0,.3);
 const bands=[[0,.13,'red'],[.13,.87,'sky'],[.87,1,'red']];
 for(const [p,q,k] of bands)side(-a+p*w,-a+q*w,BK_COL[k],Math.max(2,Math.round(30*res*(q-p)/.3)));
 const cap=(x,col)=>M.grid((s,t)=>{const q=s*Math.PI*2,f=1-t;return [x,r1+r1*f*Math.cos(q),r2*f*Math.sin(q)];},na,Math.max(3,Math.round(10*res)),col,(s,t)=>{const q=s*Math.PI*2,f=1-t;return [r2*f*Math.cos(q),r1*f*Math.sin(q)];},0,.35);
 cap(-a,BK_COL.red);cap(a,BK_COL.red);
 if(res>=.5){const pn=Math.round(48*res),r=.012;const ringAt=x=>M.pipe(t=>{const q=t*Math.PI*2;return [x,r1+r1*Math.cos(q),r2*Math.sin(q)];},pn,r,true);
  for(const f of [0,.13,.87,1])ringAt(-a+f*w);
  for(const f of [.3,.7]){const x=-a+f*w;M.pipe(t=>{const q=t*Math.PI*2;return [x,r1+r1*Math.cos(q),r2*Math.sin(q)];},pn,.022,true,BK_COL.strap,4);}}
 if(res>=1)for(const f of [.3,.7])for(const s of [-1,1]){const x=-a+f*w;M.tie([x,.1,s*r2*.85],[0,0,s]);}
 return M;
}
const SHAPES={tri:pyramid,bean:brick,mat,can,cyl:tube};

/* ---------- material: coated nylon, a light fabric weave in the normal map ---------- */
let MAT=null,LOGO=null;
function logoTex(){
 const c=document.createElement('canvas');c.width=1024;c.height=640;const g=c.getContext('2d');
 for(const [row,fill] of [[0,'#ffffff'],[1,'#16244f']]){const y0=row*320;
  g.fillStyle=fill;g.textAlign='center';g.textBaseline='alphabetic';
  g.font='900 150px "PingFang TC","Noto Sans TC","Microsoft JhengHei",system-ui,sans-serif';g.fillText('漆彈風暴',512,y0+170);
  g.font='italic 900 92px system-ui,"Helvetica Neue",Arial,sans-serif';
  const txt='PAINT STORM';let w=g.measureText(txt).width;const k=Math.min(1,860/w);g.save();g.translate(512,y0+280);g.scale(k,1);g.fillText(txt,0,0);g.restore();
  g.fillRect(140,y0+296,744,8);}
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
}
function weaveNormal(){
 const N=256,c=document.createElement('canvas');c.width=c.height=N;const g=c.getContext('2d'),id=g.createImageData(N,N),p=id.data;
 const H=new Float32Array(N*N);
 /* height: fine weave + a few soft waves (the membrane is never perfectly flat) */
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const wv=Math.sin(x*Math.PI*2/4)*Math.sin(y*Math.PI*2/4)*.08;
  const lo=Math.sin((x+y*.3)*Math.PI*2/N*2)*2.2+Math.sin((y-x*.4)*Math.PI*2/N*3)*1.6+Math.sin((x*.7+y)*Math.PI*2/N*5)*.7;H[y*N+x]=wv+lo+(Math.random()-.5)*.15;}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const hx=H[y*N+(x+1)%N]-H[y*N+(x+N-1)%N],hy=H[((y+1)%N)*N+x]-H[((y+N-1)%N)*N+x];
  const nx=-hx*.5,ny=-hy*.5,nz=1,l=Math.hypot(nx,ny,nz),i=(y*N+x)*4;p[i]=(nx/l*.5+.5)*255;p[i+1]=(ny/l*.5+.5)*255;p[i+2]=(nz/l*.5+.5)*255;p[i+3]=255;}
 g.putImageData(id,0,0);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;
}
export function bunkerMaterial(Q){
 if(MAT)return MAT;
 const nm=weaveNormal();nm.repeat.set(1.6,1.6);
 const base={vertexColors:true,roughness:.42,metalness:0,normalMap:nm,normalScale:new THREE.Vector2(.18,.18),envMapIntensity:.85};
 MAT=Q&&Q.shadowSize>=4096?new THREE.MeshPhysicalMaterial({...base,clearcoat:.4,clearcoatRoughness:.3}):new THREE.MeshStandardMaterial({...base,roughness:.45});
 LOGO=new THREE.MeshStandardMaterial({map:logoTex(),transparent:true,depthWrite:false,roughness:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 return MAT;
}

/* a LOD object for one bunker; geometry cached per shape and size */
const CACHE=new Map();
/* the rounding pulls corners in: grow the sharp solid until the shell fills the box (the pyramid stays inside: it is turned 30 degrees) */
const FIT={tri:[.9,1,.9],bean:[.98,1,.98],mat:[.99,1,.99],can:[.98,1,.98],cyl:[.99,1,.98]};
function fitted(id,w,h,d){
 const f=FIT[id],t=[w*f[0],h*f[1],d*f[2]];let a=[w,h,d];
 for(let it=0;it<4;it++){const M=SHAPES[id](a[0],a[1],a[2],.5),e=[M.hi[0]-M.lo[0],M.hi[1],M.hi[2]-M.lo[2]];
  if(id==='can'){const k=Math.min(t[0]/e[0],t[2]/e[2]);a=[a[0]*k,a[1]*t[1]/e[1],a[2]*k];}else a=a.map((v,i)=>v*t[i]/e[i]);}
 return a;
}
export function inflatable(id,w,h,d,Q,dists){
 const key=[id,w,h,d].map(v=>typeof v==='number'?v.toFixed(3):v).join('|');
 let G=CACHE.get(key);
 if(!G){const a=fitted(id,w,h,d);G=[1,.5,.22].map(r=>{const M=SHAPES[id](a[0],a[1],a[2],r);return {g:M.geometry(),logos:r>=.5?M.logos.map(([X,row])=>logoGeo(M.sh,X,row,r>=1?18:9,r>=1?6:3)):[]};});CACHE.set(key,G);}
 const lod=new THREE.LOD(),m=bunkerMaterial(Q);
 G.forEach(({g,logos},i)=>{const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;
  for(const lg of logos){const l=new THREE.Mesh(lg,LOGO);l.receiveShadow=true;l.renderOrder=1;o.add(l);}lod.addLevel(o,dists[i]);});
 return lod;
}
