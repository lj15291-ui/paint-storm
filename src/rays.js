/* balls and splats against models of a few thousand triangles, on plain numbers: where a ball meets a surface, and the piece of that
   surface a splat covers (the same result as three's Raycaster and DecalGeometry, a hundred times quicker, so a hit never makes the
   picture stop) */
import * as THREE from 'three';

const _v=new THREE.Vector3(),_m=new THREE.Matrix4(),_mi=new THREE.Matrix4();
/* the corners of a standing thing in the world, worked out once */
export function soup(mesh){if(mesh.userData.soup)return mesh.userData.soup;mesh.updateWorldMatrix(true,false);
 const g=mesh.geometry,p=g.attributes.position,P=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){_v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);P[i*3]=_v.x;P[i*3+1]=_v.y;P[i*3+2]=_v.z;}
 const I=g.index?g.index.array:Uint32Array.from({length:p.count},(_,i)=>i),s=[].concat(mesh.material)[0].side;
 return mesh.userData.soup={P,I,/* which way round a side counts: 0 = both */side:s===THREE.DoubleSide?0:(s===THREE.BackSide?-1:1)*(mesh.matrixWorld.determinant()<0?-1:1)};}
/* the first triangle a line meets within far: distance in HIT.t, triangle in HIT.i */
export const HIT={t:0,i:-1};
export function ray(P,I,o,d,far,side=0){const ox=o.x,oy=o.y,oz=o.z,dx=d.x,dy=d.y,dz=d.z;let best=far,at=-1;
 for(let k=0;k<I.length;k+=3){const a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3,ax=P[a],ay=P[a+1],az=P[a+2],ux=P[b]-ax,uy=P[b+1]-ay,uz=P[b+2]-az,wx=P[c]-ax,wy=P[c+1]-ay,wz=P[c+2]-az;
  const px=dy*wz-dz*wy,py=dz*wx-dx*wz,pz=dx*wy-dy*wx,det=ux*px+uy*py+uz*pz;if(side?det*side<1e-12:det<1e-12&&det>-1e-12)continue;
  const f=1/det,tx=ox-ax,ty=oy-ay,tz=oz-az,u=(tx*px+ty*py+tz*pz)*f;if(u<0||u>1)continue;const qx=ty*uz-tz*uy,qy=tz*ux-tx*uz,qz=tx*uy-ty*ux,v=(dx*qx+dy*qy+dz*qz)*f;if(v<0||u+v>1)continue;
  const t=(wx*qx+wy*qy+wz*qz)*f;if(t>=0&&t<best){best=t;at=k;}}
 HIT.t=best;HIT.i=at;return at>=0;}
/* the triangles inside a projector's box, cut off at its walls. P: corners, I: triangles, nor(vertex, target) or null (flat sides);
   at, e (Euler), s (size): the projector. Gives {p, n, u} as plain lists. */
const A=new Float64Array(180),B=new Float64Array(180),C6=new Float64Array(9),NV=[new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
export function cut(P,I,nor,at,e,s){
 _m.makeRotationFromEuler(e);_m.setPosition(at);_mi.copy(_m).invert();const E=_mi.elements,F=_m.elements,H=[s.x/2,s.y/2,s.z/2],R=Math.hypot(H[0],H[1],H[2]),X0=at.x-R,X1=at.x+R,Y0=at.y-R,Y1=at.y+R,Z0=at.z-R,Z1=at.z+R,p=[],n=[],u=[];
 for(let k=0;k<I.length;k+=3){const a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3;
  let q0=P[a],q1=P[b],q2=P[c];if(q0<X0&&q1<X0&&q2<X0||q0>X1&&q1>X1&&q2>X1)continue;q0=P[a+1];q1=P[b+1];q2=P[c+1];if(q0<Y0&&q1<Y0&&q2<Y0||q0>Y1&&q1>Y1&&q2>Y1)continue;q0=P[a+2];q1=P[b+2];q2=P[c+2];if(q0<Z0&&q1<Z0&&q2<Z0||q0>Z1&&q1>Z1&&q2>Z1)continue;
  if(nor)for(let j=0;j<3;j++)nor(I[k+j],NV[j]);else{const ux=P[b]-P[a],uy=P[b+1]-P[a+1],uz=P[b+2]-P[a+2],wx=P[c]-P[a],wy=P[c+1]-P[a+1],wz=P[c+2]-P[a+2];NV[0].set(uy*wz-uz*wy,uz*wx-ux*wz,ux*wy-uy*wx).normalize();NV[1].copy(NV[0]);NV[2].copy(NV[0]);}
  let S=A,D=B,m=3;for(let j=0;j<3;j++){const i=I[k+j]*3,x=P[i],y=P[i+1],z=P[i+2],o=j*6;S[o]=E[0]*x+E[4]*y+E[8]*z+E[12];S[o+1]=E[1]*x+E[5]*y+E[9]*z+E[13];S[o+2]=E[2]*x+E[6]*y+E[10]*z+E[14];S[o+3]=NV[j].x;S[o+4]=NV[j].y;S[o+5]=NV[j].z;}
  for(let w=0;w<6&&m;w++){const ax=w>>1,sg=w&1?-1:1,h=H[ax];let out=0;for(let j=0;j<m;j++)if(S[j*6+ax]*sg>h)out++;if(!out)continue;if(out===m){m=0;break;}
   let r=0;for(let j=0;j<m;j++){const o=j*6,z=(j+1)%m*6,d0=S[o+ax]*sg-h,d1=S[z+ax]*sg-h;if(d0<=0){for(let i=0;i<6;i++)D[r*6+i]=S[o+i];r++;}if(d0<=0!==d1<=0){const f=d0/(d0-d1);for(let i=0;i<6;i++)D[r*6+i]=S[o+i]+(S[z+i]-S[o+i])*f;r++;}}
   const t=S;S=D;D=t;m=r;}
  for(let j=2;j<m;j++)for(const i of [0,j-1,j]){const o=i*6,x=S[o],y=S[o+1],z=S[o+2];p.push(F[0]*x+F[4]*y+F[8]*z+F[12],F[1]*x+F[5]*y+F[9]*z+F[13],F[2]*x+F[6]*y+F[10]*z+F[14]);n.push(S[o+3],S[o+4],S[o+5]);u.push(.5+x/s.x,.5+y/s.y);}}
 return {p,n,u};}
/* where every corner of a posed (skinned) mesh is in the world right now */
export function posed(mesh){const g=mesh.geometry,at=g.attributes;let K=g.userData.pose;
 if(!K){const n=at.position.count,p=new Float32Array(n*3),j=new Uint16Array(n*4),w=new Float32Array(n*4);for(let i=0;i<n;i++){p[i*3]=at.position.getX(i);p[i*3+1]=at.position.getY(i);p[i*3+2]=at.position.getZ(i);for(let c=0;c<4;c++){j[i*4+c]=at.skinIndex.getComponent(i,c);w[i*4+c]=at.skinWeight.getComponent(i,c);}}K=g.userData.pose={n,p,j,w,o:new Float32Array(n*3)};}
 const sk=mesh.skeleton,M=sk.boneMatrices,b=mesh.bindMatrix.elements,{n,p,j,w,o}=K;_m.multiplyMatrices(mesh.matrixWorld,mesh.bindMatrixInverse);const f=_m.elements;
 for(let i=0;i<n;i++){const x0=p[i*3],y0=p[i*3+1],z0=p[i*3+2],x=b[0]*x0+b[4]*y0+b[8]*z0+b[12],y=b[1]*x0+b[5]*y0+b[9]*z0+b[13],z=b[2]*x0+b[6]*y0+b[10]*z0+b[14];let X=0,Y=0,Z=0;
  for(let c=0;c<4;c++){const v=w[i*4+c];if(!v)continue;const q=j[i*4+c]*16;X+=v*(M[q]*x+M[q+4]*y+M[q+8]*z+M[q+12]);Y+=v*(M[q+1]*x+M[q+5]*y+M[q+9]*z+M[q+13]);Z+=v*(M[q+2]*x+M[q+6]*y+M[q+10]*z+M[q+14]);}
  o[i*3]=f[0]*X+f[4]*Y+f[8]*Z+f[12];o[i*3+1]=f[1]*X+f[5]*Y+f[9]*Z+f[13];o[i*3+2]=f[2]*X+f[6]*Y+f[10]*Z+f[14];}
 return K;}
