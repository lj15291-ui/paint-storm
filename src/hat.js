/* the Santa hat: a drooping velvet cone, a fluffy brim and a bobble. One mesh shared by everybody who wears it */
import * as THREE from 'three';
let G=null;
function geo(){if(G)return G;const parts=[];const n=26,m=16,pos=[],nor=[],col=[],idx=[];
 const red=new THREE.Color(0xc4142a).convertSRGBToLinear(),wh=new THREE.Color(0xf4f6fa).convertSRGBToLinear();
 /* the cone follows a line that rises, then falls over to the back and one side */
 const cv=new THREE.CatmullRomCurve3([[0,0,0],[.004,.065,-.004],[.026,.122,-.022],[.078,.15,-.05],[.132,.118,-.078],[.158,.052,-.092]].map(p=>new THREE.Vector3(...p)));
 const rad=u=>.121*Math.pow(1-u,.98)+.015,v=new THREE.Vector3(),t=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3();
 for(let j=0;j<=m;j++){const u=j/m;cv.getPoint(u,v);cv.getTangent(u,t);a.set(1,0,0).addScaledVector(t,-t.x).normalize();b.crossVectors(t,a);for(let i=0;i<=n;i++){const q=i/n*6.2832,f=1+.05*Math.sin(q*3+u*9)*u+.03*Math.sin(q*5-u*14),r=rad(u)*f,c=Math.cos(q),s=Math.sin(q);
  pos.push(v.x+(a.x*c+b.x*s)*r,v.y+(a.y*c+b.y*s)*r,v.z+(a.z*c+b.z*s)*r);nor.push(0,0,0);const k=.86+.2*Math.sin(q*3+u*9);col.push(red.r*k,red.g*k,red.b*k);}}
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){const p=j*(n+1)+i;idx.push(p,p+1,p+n+1,p+1,p+n+2,p+n+1);}
 const add=(g,x,y,z,sx=1,sy=1,sz=1)=>{const P=g.attributes.position,I=g.index.array,o=pos.length/3;for(let i=0;i<P.count;i++){let X=P.getX(i),Y=P.getY(i),Z=P.getZ(i);const l=Math.sin(X*170+Y*90)*Math.sin(Z*150-Y*120)*.0045;const h=Math.hypot(X,Y,Z)||1;pos.push(x+X*sx*(1+l/h),y+Y*sy*(1+l/h),z+Z*sz*(1+l/h));nor.push(0,0,0);const k=.9+l*18;col.push(wh.r*k,wh.g*k,wh.b*k);}for(const i of I)idx.push(o+i);};
 const br=new THREE.TorusGeometry(.128,.033,12,40);br.rotateX(Math.PI/2);add(br,0,.002,0,1,1.05,1.06);
 add(new THREE.SphereGeometry(.041,18,14),.162,.024,-.094);
 G=new THREE.BufferGeometry();G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));G.setAttribute('color',new THREE.Float32BufferAttribute(col,3));G.setIndex(idx);G.computeVertexNormals();return G;}
let MAT=null;
export function santaHat(){MAT=MAT||new THREE.MeshStandardMaterial({vertexColors:true,roughness:.93,envMapIntensity:.55,side:THREE.DoubleSide});const m=new THREE.Mesh(geo(),MAT);m.castShadow=true;return m;}
