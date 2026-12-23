/* deep snow you leave tracks in. The snow lies about ten centimetres deep. Every step presses a print into a picture of the field
   (red = how far inside a print, green = how deep it goes; prints join up by taking the larger value), the ground mesh round you sinks
   with it, and the shader does the crumbling edges, the raised rims, the shade inside a print, the blue in the shadows and the glitter.
   Snow keeps falling, so a print slowly fills up again. The same snow lies in the wood and, for 雪人大作戰, over the indoor field. */
import * as THREE from 'three';
import {HX,HZ} from './layout.js';
import {fetchRetry} from './assets.js';
import {SN} from './snowfeet.js';
import {splatMaps} from './paint.js';

export const DEEP=.1;
const RX=24.6,RZ=30.2,TS=2048,PS=1024,BW=512,BH=640,BANK=.17;/* half size of the tracked field, sizes of its pictures, highest bank against a prop */
let R=null,Q=null,tr=null,pn=null,TX=null,stamps=[],splats=[],fadeT=0,scS=null,scP=null,scF=null,camO=null,cur=null,alphas=[];
const U={uTr:{value:null},uPn:{value:null},uNa:{value:null},uNc:{value:null},uNb:{value:null},uR:{value:new THREE.Vector4(RX,RZ,.5/RX,.5/RZ)},uNear:{value:new THREE.Vector4()},uT:{value:0}};

/* ---------- the pictures of the tracks and of the paint ---------- */
function init(r,q){R=r;Q=q;
 const o={depthBuffer:false,stencilBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter};
 tr=new THREE.WebGLRenderTarget(TS,TS,{...o,format:THREE.RGFormat,type:THREE.UnsignedByteType});pn=new THREE.WebGLRenderTarget(PS,PS,o);tr.texture.anisotropy=q.aniso||4;U.uTr.value=tr.texture;U.uPn.value=pn.texture;
 camO=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
 /* one print = a tapering capsule from heel to toe */
 const g=new THREE.BufferGeometry(),n=STM*6;for(const [k,s] of [['position',3],['aA',4],['aB',4]])g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(n*s),s).setUsage(THREE.DynamicDrawUsage));
 const max={depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.MaxEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor};
 const m=new THREE.Mesh(g,new THREE.ShaderMaterial({...max,vertexShader:`attribute vec4 aA,aB;varying vec4 a,b;varying vec2 p;void main(){a=aA;b=aB;p=position.xy;gl_Position=vec4(position.x/${RX.toFixed(2)},position.y/${RZ.toFixed(2)},0.,1.);}`,
  fragmentShader:`varying vec4 a,b;varying vec2 p;
  float h2(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
  float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
  void main(){vec2 d=a.zw-a.xy;float h=max(length(d),.002);d/=h;vec2 q=p-a.xy;q=vec2(abs(q.x*d.y-q.y*d.x),dot(q,d));float r1=b.x,r2=b.y,k=clamp((r1-r2)/h,-.95,.95),e=sqrt(1.-k*k),t=dot(q,vec2(-k,e)),s;
   s=t<0.?length(q)-r1:t>e*h?length(q-vec2(0.,h))-r2:dot(q,vec2(e,k))-r1;s+=(vn(p*31.+b.w)-.5)*.014;/* no two edges break alike */
   float v=clamp(.5-s/.1,0.,1.);gl_FragColor=vec4(v,b.z*smoothstep(.2,.36,v),0.,1.);}`}));m.frustumCulled=false;scS=new THREE.Scene();scS.add(m);scS.m=m;
 /* a splash of paint soaking into the snow */
 const g2=new THREE.BufferGeometry(),n2=SPL*6;for(const [k,s] of [['position',3],['uv',2],['color',3]])g2.setAttribute(k,new THREE.BufferAttribute(new Float32Array(n2*s),s).setUsage(THREE.DynamicDrawUsage));
 const m2=new THREE.Mesh(g2,new THREE.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{t:{value:null}},
  vertexShader:`attribute vec3 color;varying vec3 c;varying vec2 u;void main(){c=color;u=uv;gl_Position=vec4(position.x/${RX.toFixed(2)},position.y/${RZ.toFixed(2)},0.,1.);}`,fragmentShader:'uniform sampler2D t;varying vec3 c;varying vec2 u;void main(){float a=texture2D(t,u).g;gl_FragColor=vec4(c*a,a);}'}));m2.frustumCulled=false;scP=new THREE.Scene();scP.add(m2);scP.m=m2;
 /* snow filling the prints again */
 const m3=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,blending:THREE.CustomBlending,blendEquation:THREE.ReverseSubtractEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'void main(){gl_FragColor=vec4(1.001/255.,1.001/255.,0.,0.);}'}));m3.frustumCulled=false;scF=new THREE.Scene();scF.add(m3);
 clear();}
const STM=96,SPL=24;
function into(t,f){const o=R.getRenderTarget(),ac=R.autoClear;R.autoClear=false;R.setRenderTarget(t);f();R.setRenderTarget(o);R.autoClear=ac;}
function clear(){if(!tr)return;const c=new THREE.Color(),a=R.getClearAlpha();R.getClearColor(c);R.setClearColor(0,0);for(const t of [tr,pn])into(t,()=>R.clear(true,false,false));/* and their small copies */for(const [t,s] of [[tr,scS],[pn,scP]]){s.m.geometry.setDrawRange(0,3);const p=s.m.geometry.attributes.position;p.array.fill(9e3,0,9);p.needsUpdate=true;into(t,()=>R.render(s,camO));}into(tr,()=>R.render(scF,camO));/* (its shader is ready before it is first needed) */R.setClearColor(c,a);stamps.length=splats.length=0;}
/* a print: from a to b with those radii, depth 0..1 */
function put(ax,az,bx,bz,ra,rb,dp){if(Math.abs(ax)>RX+.5||Math.abs(az)>RZ+.5)return;stamps.push([ax,az,bx,bz,ra,rb,dp,Math.random()*50]);}
function flush(){
 if(stamps.length){const G=scS.m.geometry,P=G.attributes.position.array,A=G.attributes.aA.array,B=G.attributes.aB.array;
  while(stamps.length){const L=stamps.splice(0,STM);let i=0;for(const s of L){const m=Math.max(s[4],s[5])+.075,x0=Math.min(s[0],s[2])-m,x1=Math.max(s[0],s[2])+m,z0=Math.min(s[1],s[3])-m,z1=Math.max(s[1],s[3])+m;for(const [x,z] of [[x0,z0],[x1,z0],[x1,z1],[x0,z0],[x1,z1],[x0,z1]]){P[i*3]=x;P[i*3+1]=z;for(let k=0;k<4;k++){A[i*4+k]=s[k];B[i*4+k]=s[4+k];}i++;}}
   G.setDrawRange(0,i);for(const k in G.attributes)G.attributes[k].needsUpdate=true;into(tr,()=>R.render(scS,camO));}}
 if(splats.length){const G=scP.m.geometry,P=G.attributes.position.array,V=G.attributes.uv.array,C=G.attributes.color.array;
  for(let k=0;k<4;k++){let L=splats.filter(s=>s.k===k);while(L.length){const M=L.splice(0,SPL);let i=0;for(const s of M){const c=Math.cos(s.a),n=Math.sin(s.a);for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){const x=(u-.5)*s.w,z=(v-.5)*s.w*.8;P[i*3]=s.x+x*c-z*n;P[i*3+1]=s.z+x*n+z*c;V[i*2]=u;V[i*2+1]=v;C[i*3]=s.c.r;C[i*3+1]=s.c.g;C[i*3+2]=s.c.b;i++;}}
   G.setDrawRange(0,i);for(const q in G.attributes)G.attributes[q].needsUpdate=true;scP.m.material.uniforms.t.value=alphas[k];into(pn,()=>R.render(scP,camO));}}
  splats.length=0;}}

/* ---------- the ground itself ---------- */
const COM=`uniform sampler2D uTr,uBk;uniform vec4 uR,uNear;
 float prs(float r){return smoothstep(.40,.60,r);}
 float hT(vec2 t,float th,float n){float p=prs(t.r);return th*(1.-.91*p*t.g)+.026*smoothstep(.08,.40,t.r)*(1.-smoothstep(.43,.57,t.r))*(.25+n)*(.35+.65*smoothstep(.2,.9,t.g+p));}`;
const NOISE=`float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
 float vn(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
/* three's own light loop, with the print's inner shadow on the sun and the sun's light kept for the glitter */
const LIGHTS=(()=>{const L=THREE.ShaderChunk.lights_fragment_begin,k='getDirectionalLightInfo( directionalLight, directLight );',i=L.indexOf(k)+k.length,j=L.indexOf('RE_Direct( directLight',i);return L.slice(0,i)+'\n#if UNROLLED_LOOP_INDEX == 0\n directLight.color*=gSelf;\n#endif\n'+L.slice(i,j)+'\n#if UNROLLED_LOOP_INDEX == 0\n gSun=directLight.color;\n#endif\n'+L.slice(j);})();
function mat(mode,o){
 const m=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.86,metalness:0,envMapIntensity:.55});m.defines={...m.defines,SNM:mode};if(Q.shadows)m.defines.SHD=1;
 const u={...U,uBk:{value:o.bank},uSh:{value:o.shade},uSunW:{value:new THREE.Vector3(...o.sun).normalize()},uCl:{value:new THREE.Vector2(o.clip?HX:1e4,o.clip?HZ:1e4)},uRl:{value:o.clip?1.9:1}};/* under the lamps of the hall, which hang straight above, the snow needs more relief to be seen */
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;uniform vec2 uCl;\n'+COM+NOISE).replace('#include <begin_vertex>',`vec3 transformed=position;
  #if SNM==0
   transformed.xz+=uNear.xy;
  #endif
  transformed.xz=clamp(transformed.xz,-uCl,uCl);/* indoors only as far as the boards */
  {vec2 p=transformed.xz;float dr=(vn(p*.31)-.5)*.05+(vn(p*1.15+7.)-.5)*.02;
  #if SNM<2
   vec2 q=p*uR.zw+.5;float th=${DEEP.toFixed(3)}+dr+textureLod(uBk,q,0.).r*${BANK.toFixed(3)};
   #if SNM==0
    float ed=smoothstep(uNear.z,uNear.z-1.,max(abs(position.x),abs(position.z)));/* a soft bowl: the crisp edge is drawn by the shading below */vec2 t0=textureLod(uTr,q,1.).rg,t3=textureLod(uTr,q,3.).rg;transformed.y=mix(hT(t3,th,.5),th*(1.-.86*smoothstep(.30,.72,t0.r)*t0.g),ed);
   #else
    transformed.y=hT(textureLod(uTr,q,4.).rg,th,.5)-.004;if(max(abs(p.x-uNear.x),abs(p.y-uNear.y))<uNear.w)transformed.y-=.5;/* under the fine mesh this one ducks away */
   #endif
  #else
   transformed.y=${DEEP.toFixed(3)}+dr;
  #endif
  }vWp=transformed;`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWp;uniform sampler2D uPn,uSh,uNa,uNb,uNc;uniform vec3 uSunW;uniform vec2 uCl;uniform float uRl;\n'+COM+NOISE+'vec3 gN=vec3(0.,1.,0.);float gSelf=1.;float gRg=.86;float gAo=1.;vec3 gSun=vec3(0.);')
   .replace('#include <map_fragment>',`
   {vec2 p=vWp.xz;float dc=distance(cameraPosition,vWp);
    /* untouched snow: grains close by, soft lumps, long swells */
    vec2 n1=texture2D(uNa,p/1.8).xy*2.-1.,n2=texture2D(uNc,p.yx/4.3+.37).yx*2.-1.,n3=texture2D(uNc,p/15.+.71).xy*2.-1.;float fd=1./(1.+dc*.1);
    vec2 g=(n1*.75*fd+n2*.55+n3*.85)*uRl;float cr=0.,pr=0.;
   #if SNM<2
    vec2 q=p*uR.zw+.5,bk=texture2D(uBk,q).rg,qx=dFdx(q),qy=dFdy(q);float nz=.5;
    /* most of the snow is untouched: a small copy of the track picture tells whether there is a print anywhere near, and only then is
       everything about prints worked out (the banks still lean against their props) */
    float th=${DEEP.toFixed(3)}+bk.x*${BANK.toFixed(3)};
    if(textureLod(uTr,q,4.).r>.002){vec2 t=textureGrad(uTr,q,qx,qy).rg;vec3 nb=textureGrad(uNb,p/1.25,qx/uR.zw/1.25,qy/uR.zw/1.25).xyz;nz=nb.z;float e=mix(.011,.03,smoothstep(3.,12.,dc));vec2 ex=vec2(e*uR.z,0.),ez=vec2(0.,e*uR.w);
     float a=hT(textureGrad(uTr,q+ex,qx,qy).rg,th,nb.z),b=hT(textureGrad(uTr,q-ex,qx,qy).rg,th,nb.z),c=hT(textureGrad(uTr,q+ez,qx,qy).rg,th,nb.z),d=hT(textureGrad(uTr,q-ez,qx,qy).rg,th,nb.z);
     pr=prs(t.r)*t.g;cr=smoothstep(.07,.42,t.r)*smoothstep(.0,.2,t.g+t.r*.3);
     g=mix(g,g*.35+(nb.xy*2.-1.)*.62*mix(.55,1.,fd),cr);
     g-=vec2(a-b,c-d)/(2.*e)*.8;
    #if SNM==0
     /* the wall of a print throws its own shadow into it */
     {float h0=hT(t,th,nb.z),tn=uSunW.y/length(uSunW.xz),oc=0.;vec2 sd=normalize(uSunW.xz);for(int i=1;i<6;i++){float s=.017*float(i)*(1.+.22*float(i));oc=max(oc,(hT(textureGrad(uTr,q+sd*s*uR.zw,qx,qy).rg,th,.5)-h0-s*tn)/(.01+s*.16));}gSelf=1.-.95*clamp(oc,0.,1.);}
    #endif
    }
    gAo=1.-.5*pr-.34*bk.y;
   #endif
    gN=normalize(vec3(g.x,1.,g.y));
    vec3 k=vec3(.875,.905,.95)*(.955+.075*texture2D(uNc,p/7.7+.2).b);k=mix(k,k*vec3(.79,.865,.955),pr*.85);
    k*=texture2D(uSh,vec2(p.x,-p.y)/124.+.5).rgb;if(uRl>1.5)k*=vec3(.8,.85,.93)*(.86+.22*vn(p*.35));
   #if SNM<2
    vec4 pc=texture2D(uPn,q);if(pc.a>.02){float w=smoothstep(.12,.55,pc.a);k=mix(k,pc.rgb/pc.a*(.75+.4*nz),w*.94);gRg=mix(gRg,.42,w);}
   #endif
    diffuseColor.rgb=k*gAo;}`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=gRg;')
   .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(gN,0.)).xyz);')
   .replace('#include <lights_fragment_begin>',LIGHTS)
   .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
   {vec3 V=normalize(cameraPosition-vWp);float nl=dot(gN,uSunW),dc=distance(cameraPosition,vWp);
    /* light creeping through the snow on the side away from the sun */
    reflectedLight.directDiffuse+=gSun*diffuseColor.rgb*RECIPROCAL_PI*max(0.,(nl+.5)/1.5-max(nl,0.))*vec3(.62,.8,1.05);
    /* glitter: single crystals that happen to mirror the sun at you */
    float K=exp2(floor(log2(150./max(1.,dc*.55))));vec2 cl=floor(vWp.xz*K);float r=h21(cl);if(r>.955){vec3 rn=normalize(vec3(h21(cl+1.7)-.5,.62,h21(cl+9.1)-.5)+gN*.35);float s=pow(max(dot(reflect(-V,rn),uSunW),0.),64.);totalEmissiveRadiance+=gSun*s*2.4*smoothstep(38.,6.,dc);}}`);};
 m.customProgramCacheKey=()=>'snow'+mode+(Q.shadows?'s':'');return m;}
const sdPoly=(x,z,P)=>{let d=1e9,s=1;const n=P.length/2;for(let i=0,j=n-1;i<n;j=i++){const ax=P[j*2],az=P[j*2+1],bx=P[i*2],bz=P[i*2+1],ex=bx-ax,ez=bz-az,wx=x-ax,wz=z-az,t=Math.max(0,Math.min(1,(wx*ex+wz*ez)/(ex*ex+ez*ez||1))),dx=wx-ex*t,dz=wz-ez*t;d=Math.min(d,dx*dx+dz*dz);if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)s=-s;}return s*Math.sqrt(d);};
/* snow blown against everything that stands on the field (red), and the shade where they meet (green) */
function bankTex(obs,clip){const D=new Uint8Array(BW*BH*4),nz=(x,z)=>.5+.25*Math.sin(x*3.1+z*1.7)+.15*Math.sin(x*7.3-z*5.9)+.1*Math.sin(x*13+z*11);
 const add=(i,h,a)=>{D[i]=Math.max(D[i],h*255);D[i+1]=Math.max(D[i+1],a*255);};
 for(const o of obs){const rr=(o.poly?Math.max(o.w,o.d)*.75:o.r)+1.3,x0=Math.max(0,Math.floor((o.x-rr+RX)/(2*RX)*BW)),x1=Math.min(BW-1,Math.ceil((o.x+rr+RX)/(2*RX)*BW)),z0=Math.max(0,Math.floor((o.z-rr+RZ)/(2*RZ)*BH)),z1=Math.min(BH-1,Math.ceil((o.z+rr+RZ)/(2*RZ)*BH));
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){const x=(i+.5)/BW*2*RX-RX,z=(j+.5)/BH*2*RZ-RZ,d=Math.max(0,o.poly&&o.poly.length?sdPoly(x,z,o.poly):Math.hypot(x-o.x,z-o.z)-o.r*.9),l=Math.hypot(x-o.x,z-o.z)||1,wd=((x-o.x)*.8+(z-o.z)*-.6)/l;
   add((j*BW+i)*4,Math.exp(-d/(.24+.16*Math.max(0,wd)))*(.42+.38*nz(x,z)+.3*Math.max(0,wd)),Math.exp(-d/.2)*.85);}}
 if(clip)for(let j=0;j<BH;j++)for(let i=0;i<BW;i++){const x=(i+.5)/BW*2*RX-RX,z=(j+.5)/BH*2*RZ-RZ,d=Math.max(0,Math.min(HX-Math.abs(x),HZ-Math.abs(z)));if(d<1.4)add((j*BW+i)*4,Math.exp(-d/.3)*(.45+.4*nz(x,z)),Math.exp(-d/.2)*.7);}
 for(let i=3;i<D.length;i+=4)D[i]=255;const t=new THREE.DataTexture(D,BW,BH);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return t;}
let WHITE=null;
/* a field of snow: obs = what stands on it, shade = a picture (124 m across) of soft shade or null, sun = towards the light,
   clip = only as far as the boards. Returns the group; use(group) makes it the one that takes the prints */
export async function makeSnow(renderer,q,{obs,shade=null,sun,clip=false}){
 if(!tr)init(renderer,q);
 if(!TX)TX=(async()=>{const L=await Promise.all(['a','b'].map(async n=>{const b=await createImageBitmap(await (await fetchRetry('assets/snow_'+n+'.webp')).blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'}),t=new THREE.Texture(b);t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;return t;}));U.uNa.value=L[0];U.uNb.value=L[1];const c=L[0].clone();c.anisotropy=1;c.needsUpdate=true;U.uNc.value=c;/* the same picture for the soft lumps, which need no sharpening at a slant */})();
 await TX;WHITE=WHITE||(()=>{const t=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);t.needsUpdate=true;return t;})();
 const o={bank:bankTex(obs,clip),shade:shade||WHITE,sun,clip},g=new THREE.Group();g.name='snowground';
 const grid=(w,d,nx,nz)=>{const b=new THREE.PlaneGeometry(w,d,nx,nz);b.rotateX(-Math.PI/2);return b;};
 /* the land outside: a wide sheet with a hole where the field is */
 const frame=()=>{const X=RX-.1,Z=RZ-.1,ln=e=>{const n=Math.round((100-e)/3.4),k=Math.round(2*e/3.4),a=[];for(let i=0;i<n;i++)a.push(-100+(100-e)*i/n);for(let i=0;i<=k;i++)a.push(-e+2*e*i/k);for(let i=1;i<=n;i++)a.push(e+(100-e)*i/n);return a;},A=ln(X),B=ln(Z),P=[],N=[],I=[],w=A.length;for(const z of B)for(const x of A){P.push(x,0,z);N.push(0,1,0);}for(let j=0;j+1<B.length;j++)for(let i=0;i+1<w;i++){if(A[i]>=-X-1e-4&&A[i+1]<=X+1e-4&&B[j]>=-Z-1e-4&&B[j+1]<=Z+1e-4)continue;const a=j*w+i,b=a+1,c=a+w,d=c+1;I.push(a,c,b,b,c,d);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);return g;};
 const cell=q.shadows?(q.shadowSize>2048?.05:.065):.1,n=q.shadows?(q.shadowSize>2048?208:160):96,add=(geo,mode)=>{const m=new THREE.Mesh(geo,mat(mode,o));m.frustumCulled=false;m.receiveShadow=true;m.renderOrder=1;/* after what stands on it */g.add(m);return m;};
 add(grid(n*cell,n*cell,n,n),0);add(grid(2*RX,2*RZ,Math.round(RX*4),Math.round(RZ*4)),1);if(!clip)add(frame(),2);
 g.userData={cell,half:n*cell/2};return g;}
export function useSnow(g){cur=g;SN.on=!!g;SN.deep=g?DEEP:0;alphas=splatMaps();if(g)clear();}
SN.off=()=>useSnow(null);

/* ---------- who leaves what ---------- */
SN.foot=(ax,az,tx,tz,k,run)=>{let dx=tx-ax,dz=tz-az;const l=Math.hypot(dx,dz)||1;dx/=l;dz/=l;put(ax-dx*.045*k,az-dz*.045*k,ax+dx*.195*k,az+dz*.195*k,.047*k,.056*k,1);
 if(run){const s=.1+Math.random()*.12;put(ax+dx*.2*k,az+dz*.2*k,ax+dx*(.2+s)*k,az+dz*(.2+s)*k,.036*k,.018*k,.4);}/* the toe drags on the way out */
 if(run&&SN.kick)SN.kick(ax,az,1);};
SN.hit=(x,z,r=.05,dp=.6)=>put(x,z,x+.004,z,r,r,dp);
SN.paint=(x,z,w,k,c)=>{if(splats.length<200)splats.push({x,z,w,k,a:Math.random()*6.28,c});SN.hit(x,z,.035+Math.random()*.03,.45);};
SN.reset=()=>{if(tr)clear();};
/* a trough: whoever slides ploughs through */
function plough(f,k){const l=f._sl;if(l&&Math.hypot(f.x-l[0],f.z-l[1])<1.2){if(Math.hypot(f.x-l[0],f.z-l[1])<.05)return;put(l[0],l[1],f.x,f.z,.21*k,.21*k,.8);}f._sl=[f.x,f.z];}
/* your own steps: there is no body of yours to look at, so they follow from the way you move */
function walk(p,dt){
 const sp=Math.hypot(p.vx||0,p.vz||0),k=p.scale||1,s=Math.sin(p.yaw),c=Math.cos(p.yaw),step=(sd,run)=>{const x=p.x+c*.105*sd*k+(p.vx||0)*.03,z=p.z-s*.105*sd*k+(p.vz||0)*.03,a=sd*.12,fx=-Math.sin(p.yaw-a),fz=-Math.cos(p.yaw-a);SN.foot(x-fx*.08*k,z-fz*.08*k,x+fx*.08*k,z+fz*.08*k,k,run);};
 if((p.y||0)>.06){p._air=1;return;}if(p._air){p._air=0;step(1,true);step(-1,true);p._sd=0;}
 if(sp<.35){p._st=(p._st||0)+dt;if(p._st>.18&&!p._two){p._two=1;step(1);step(-1);}return;}
 p._st=0;p._two=0;p._sd=(p._sd||0)+sp*dt;const L=Math.min(1.35,.5+.17*sp)*k*(p.cr>.5?.6:1);if(p._sd<L)return;p._sd=0;p._ft=-(p._ft||1);step(p._ft,sp>3.2);}
const _a=new THREE.Vector3(),_b=new THREE.Vector3();
/* the shape of whoever lies in the snow */
function lie(f){const B=f.s&&f.s.S&&f.s.S.B;if(!B||!B.Hips)return;const at=(n,v)=>B[n].getWorldPosition(v),seg=(m,n,ra,rb)=>{at(m,_a);at(n,_b);if(_a.y>.45||_b.y>.45)return;put(_a.x,_a.z,_b.x,_b.z,ra,rb,.85);};seg('Hips','Spine2',.17,.2);seg('Spine2','Head',.16,.12);for(const s of ['Left','Right']){seg(s+'UpLeg',s+'Leg',.1,.08);seg(s+'Leg',s+'Foot',.08,.07);seg(s+'Arm',s+'ForeArm',.07,.06);seg(s+'ForeArm',s+'Hand',.06,.05);}}
/* once a frame, before the picture is drawn */
export function snowTick(dt,cam,fighters){
 if(!SN.on||!cur)return;
 for(const f of fighters){if(!f.alive||f.frozen){f._sl=null;if(!f.alive&&!f.frozen&&!f._im&&(f._dt=(f._dt||0)+dt)>1.1){f._im=1;lie(f);}continue;}f._im=0;f._dt=0;
  if(f.slide>0){plough(f,f.scale||1);if(SN.kick&&Math.random()<dt*26)SN.kick(f.x,f.z,2);continue;}f._sl=null;if(f.isPlayer)walk(f,dt);}
 fadeT+=dt;if(fadeT>1.05){fadeT=0;into(tr,()=>R.render(scF,camO));}
 flush();
 /* the fine mesh goes with you, a little ahead, in whole cells so that it never swims */
 const g=cur.userData,e=cam.matrixWorld.elements,h=Math.hypot(e[8],e[10])||1,A=g.half*.55,x=cam.position.x-e[8]/h*A,z=cam.position.z-e[10]/h*A;U.uNear.value.set(Math.round(x/g.cell)*g.cell,Math.round(z/g.cell)*g.cell,g.half,g.half-.56);
}
