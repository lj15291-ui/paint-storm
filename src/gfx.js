/* drawing cheaply without it showing:
   - soft shadows from four samples that the graphics card filters itself, instead of seventeen unpacked by hand
   - the shadows of everything that stands still are drawn once; only those of people are drawn every frame, into a second picture
   - shapes that exist only while the shadow map is drawn (a light stand-in casts the shadow of a detailed thing)
   - a sphere round a moving person, so that whoever is out of view costs nothing */
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

/* a normal that averages out to nothing (small copies of a normal picture, thin triangles) would make a pixel 'not a number', and the
   glow would spread that over the whole screen: a hair's breadth keeps it from ever being exactly zero */
{const C=THREE.ShaderChunk;C.shadowmap_vertex=C.shadowmap_vertex.replace('inverseTransformDirection( transformedNormal, viewMatrix )','inverseTransformDirection( transformedNormal + vec3( 1e-5, 2e-5, 1e-5 ), viewMatrix )');C.normal_fragment_begin=C.normal_fragment_begin.replace('normalize( vNormal );','normalize( vNormal + vec3( 1e-5, 2e-5, 1e-5 ) );');
 C.normal_fragment_maps=C.normal_fragment_maps.replace('normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;','normal = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - vec3( 1.0, 0.9998, 1.0001 );');}
/* must run before the first material is compiled */
export function fastShadowShader(renderer){
 if(!renderer.capabilities.isWebGL2||fastShadowShader.on)return;fastShadowShader.on=true;
 let s=THREE.ShaderChunk.shadowmap_pars_fragment;
 s=s.replace('uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];','uniform highp sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];');
 const i=s.lastIndexOf('#endif');
 /* a smooth 3 x 3 filter: four taps, each a 2 x 2 comparison done by the texture unit, weighted so that the edge moves evenly */
 s=s.slice(0,i)+`
 #if NUM_DIR_LIGHT_SHADOWS > 0
 uniform highp sampler2DShadow uMov;uniform vec4 uMovR;uniform float uMovS;
 float tap4( highp sampler2DShadow sm, vec2 size, float bias, vec4 c ) {
  vec3 p=c.xyz/c.w;p.z+=bias;
  if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;
  vec2 uv=p.xy*size,b=floor(uv+.5),t=1./size;float s=uv.x+.5-b.x,q=uv.y+.5-b.y;b=(b-.5)*t;
  float u0=3.-2.*s,u1=1.+2.*s,v0=3.-2.*q,v1=1.+2.*q;
  float x0=((2.-s)/u0-1.)*t.x,x1=(s/u1+1.)*t.x,y0=((2.-q)/v0-1.)*t.y,y1=(q/v1+1.)*t.y;
  return (u0*v0*texture(sm,vec3(b+vec2(x0,y0),p.z))+u1*v0*texture(sm,vec3(b+vec2(x1,y0),p.z))+u0*v1*texture(sm,vec3(b+vec2(x0,y1),p.z))+u1*v1*texture(sm,vec3(b+vec2(x1,y1),p.z)))*.0625;
 }
 /* what stands still (the light's own map), then the people (uMov: a window of the same view of the field) */
 float getShadow( highp sampler2DShadow sm, vec2 size, float bias, float radius, vec4 c ) {
  float k=tap4(sm,size,bias,c);
  if(uMovR.x>0.&&k>0.){vec4 m=vec4(c.xy*uMovR.xy+uMovR.zw,c.z,1.);if(m.x>.002&&m.x<.998&&m.y>.002&&m.y<.998)k=min(k,tap4(uMov,vec2(uMovS),bias,m));}
  return k;
 }
 #endif
`+s.slice(i);
 THREE.ShaderChunk.shadowmap_pars_fragment=s;
}
/* the light from all round comes out of three's prefiltered picture of the room (all grey), which for every point takes three reads and a
   lot of sums (which side of a cube, where on it, which two blur levels). The same values are laid out here once as a small block:
   the direction folded onto a square x seven levels of blur, so one read does it. Only mirror-like things still use the picture itself.
   Call it before anything with that light is drawn; env: the prefiltered picture */
const ENV={value:null};
export function roomLight(r,env){
 if(ENV.value||!env||!r.capabilities.isWebGL2||!r.getContext().getExtension('EXT_color_buffer_float'))return;const N=64,L=7,h=env.image.height,mm=Math.log2(h)-2;
 const rt=new THREE.WebGLRenderTarget(N,N*L,{type:THREE.FloatType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false}),b=new Float32Array(N*N*L*4),q=new FullScreenQuad(new THREE.ShaderMaterial({depthTest:false,toneMapped:false,uniforms:{envMap:{value:env}},defines:{ENVMAP_TYPE_CUBE_UV:'',CUBEUV_TEXEL_WIDTH:1/(3*Math.max(Math.pow(2,mm),112)),CUBEUV_TEXEL_HEIGHT:1/h,CUBEUV_MAX_MIP:mm.toFixed(1)},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'uniform sampler2D envMap;\n'+THREE.ShaderChunk.cube_uv_reflection_fragment+`\nvoid main(){vec2 f=floor(gl_FragCoord.xy);float k=floor(f.y/${N}.);vec2 o=vec2(f.x,f.y-k*${N}.)/${N-1}.*2.-1.;vec3 d=vec3(o.x,1.-abs(o.x)-abs(o.y),o.y);if(d.y<0.)d.xz=(1.-abs(d.zx))*vec2(d.x>=0.?1.:-1.,d.z>=0.?1.:-1.);gl_FragColor=vec4(bilinearCubeUV(envMap,normalize(d),k-2.),1.);}`}));
 const o=r.getRenderTarget();r.setRenderTarget(rt);q.render(r);r.readRenderTargetPixels(rt,0,0,N,N*L,b);r.setRenderTarget(o);rt.dispose();q.material.dispose();q.dispose();
 const D=new Uint16Array(N*N*L);let top=0,off=0;for(let i=0;i<D.length;i++){const v=b[i*4];top=Math.max(top,v);off=Math.max(off,Math.abs(v-b[i*4+2]));D[i]=THREE.DataUtils.toHalfFloat(v);}
 if(!(top>.01)||off>top*.02)return;/* could not be read, or a light with colours: the usual way then */
 const t=new THREE.Data3DTexture(D,N,N,L);t.format=THREE.RedFormat;t.type=THREE.HalfFloatType;t.minFilter=t.magFilter=THREE.LinearFilter;t.unpackAlignment=1;t.needsUpdate=true;ENV.value=t;
 let c=THREE.ShaderChunk.envmap_physical_pars_fragment;const put=(a,z)=>{if(!c.includes(a))throw new Error('env chunk');c=c.replace(a,z);};
 put('vec3 getIBLIrradiance(',`#ifdef ENVMAP_TYPE_CUBE_UV
 uniform highp sampler3D uEnv;
 vec2 envSq( vec3 d ) { d /= abs( d.x ) + abs( d.y ) + abs( d.z ); return d.y >= 0. ? d.xz : ( 1. - abs( d.zx ) ) * vec2( d.x >= 0. ? 1. : - 1., d.z >= 0. ? 1. : - 1. ); }
 float envAt( vec3 d, float m ) { return texture( uEnv, vec3( envSq( d ) * ${((N-1)/2/N).toFixed(7)} + .5, ( m + 2.5 ) / ${L}. ) ).r; }
 #endif
 vec3 getIBLIrradiance(`);
 put('vec4 envMapColor = textureCubeUV( envMap, worldNormal, 1.0 );','vec3 envMapColor = vec3( envAt( worldNormal, - 2. ) );');put('return PI * envMapColor.rgb * envMapIntensity;','return PI * envMapColor * envMapIntensity;');
 put('vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );','float em = roughnessToMip( roughness ); if ( em <= 4. ) return vec3( envAt( reflectVec, max( em, - 2. ) ) * envMapIntensity );\n vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );');
 THREE.ShaderChunk.envmap_physical_pars_fragment=c;}
/* ---------- pictures ----------
   A picture is held twice, by the page and by the graphics card: the page lets go of its copy as soon as the card has it. src: [file or its
   bytes, how it is decoded], for getting it again. */
const RAW={premultiplyAlpha:'none',colorSpaceConversion:'none'},BLOB=new WeakMap(),SRC=new WeakMap();
const file=async u=>{if(u instanceof Blob)return u;const r=await fetch(u);if(!r.ok)throw new Error(u);return r.blob();};
const shut=t=>{t.onUpdate=()=>{t.onUpdate=null;const b=t.source.data;if(!b)return;const w=b.width,h=b.height;if(b.close)b.close();else if(b.getContext)b.width=b.height=1;else return;t.source.data={width:w,height:h};};return t;};
export function single(t,url,opt){if(!t||!t.source.data)return t;if(url)SRC.set(t,[url,opt||RAW]);if(t.userData.one)return t;t.userData.one=1;return shut(t);}
/* a sharper picture takes the place of the one a texture has: every material that uses it (also copies made for a finish) shows it at once */
export function become(old,t){old.dispose();old.source=t.source;SRC.set(old,SRC.get(t));BLOB.delete(old);old.userData.one=1;old.userData.away=0;old.anisotropy=t.anisotropy;shut(old);old.needsUpdate=true;return old;}
/* a second view (the shop, the season's box) is a graphics card of its own: what it shows gets pictures of its own, and is seen when they
   are there. bag: what this view holds; empty it before the next thing is shown */
export const newBag=()=>({m:new Map(),n:0});
export function emptyBag(b){b.n++;for(const p of b.m.values())p.then(t=>{t.dispose();const d=t.source.data;if(d&&d.close)d.close();},()=>{});b.m.clear();}
export function forView(o,bag){o.traverse(q=>{if(!q.isMesh||q.userData.fv)return;q.userData.fv=1;const J=[],one=m=>{const K=Object.keys(m).filter(k=>m[k]&&m[k].isTexture&&SRC.has(m[k]));if(!K.length)return m;const ud=m.userData;m.userData={};const c=m.clone();c.userData=m.userData=ud;c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;
   for(const k of K){const t=m[k];let p=bag.m.get(t);if(!p)bag.m.set(t,p=(async()=>{const [u,w]=SRC.get(t),n=t.clone();n.userData={};n.source=new THREE.Source(await createImageBitmap(await file(u),w));n.needsUpdate=true;return shut(n);})());J.push(p.then(n=>{c[k]=n;}));}return c;},
   ms=Array.isArray(q.material)?q.material.map(one):one(q.material),v=q.visible,at=bag.n;if(!J.length)return;q.visible=false;Promise.all(J).then(()=>{if(at!==bag.n)return;q.material=ms;q.visible=v;}).catch(e=>console.warn('view',e));});return o;}
/* the pictures of a place nobody is in leave the graphics card (their files, a few hundred kilobytes each, stay at hand); they come back
   before the place is shown again */
const pics=(g,f)=>g.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k in m){const t=m[k];if(t&&t.isTexture&&SRC.has(t)&&t.userData.one)f(t);}});
export async function park(from,here,off){const K=new Set(),L=new Set();pics(here,t=>K.add(t));for(const g of from)pics(g,t=>{if(!t.userData.away&&!K.has(t)&&!t.source.data.close)L.add(t);});
 for(const t of L)try{if(!BLOB.has(t))BLOB.set(t,await file(SRC.get(t)[0]));if(!off())return;t.dispose();t.userData.away=1;}catch(e){}}
export async function unpark(g,r){const L=new Set();pics(g,t=>{if(t.userData.away)L.add(t);});await Promise.all([...L].map(async t=>{t.source.data=await createImageBitmap(BLOB.get(t),SRC.get(t)[1]);t.userData.away=0;shut(t);t.needsUpdate=true;r.initTexture(t);}));}
/* a light's shadow map with a depth picture the card can compare against by itself */
export function shadowTarget(renderer,light){
 const sh=light.shadow;if(!fastShadowShader.on||sh.map)return;const w=sh.mapSize.x,h=sh.mapSize.y;
 const rt=new THREE.WebGLRenderTarget(w,h,{format:THREE.RedFormat,type:THREE.UnsignedByteType,minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,generateMipmaps:false,stencilBuffer:false});
 const d=new THREE.DepthTexture(w,h,THREE.UnsignedIntType);d.format=THREE.DepthFormat;d.minFilter=d.magFilter=THREE.LinearFilter;d.compareFunction=THREE.LessEqualCompare;d.generateMipmaps=false;rt.depthTexture=d;
 const o=renderer.getRenderTarget();renderer.setRenderTarget(rt);renderer.clear();renderer.setRenderTarget(o);
 rt.texture=d;/* what the shaders are given; the frame itself is already set up */
 sh.map=rt;sh.camera.updateProjectionMatrix();
}
/* shadow-only shapes: hidden from the picture (they cost nothing there), shown for the moment a shadow map is drawn.
   moves: goes into the picture that is drawn every frame, else into the one that is drawn once */
const CAST=new Set(),MOVE=new Set(),flat=()=>new THREE.MeshBasicMaterial({colorWrite:false}),cSkin=flat(),cInst=flat(),cMesh=flat();/* one for each kind: a material shared by different kinds is set up anew at every change */
/* white fur and snow close to the camera: in full sun their light went far past white, so they lost their folds and glowed like lamps.
   On these materials the diffuse light eases toward white instead of shooting past it (glints and lamps keep their glow). */
{const L=THREE.ShaderLib.physical,a='vec3 totalSpecular =';if(L.fragmentShader.includes(a))L.fragmentShader=L.fragmentShader.replace(a,`#ifdef CALM_WHITE
	{float l=dot(totalDiffuse,vec3(.3,.59,.11));if(l>.42)totalDiffuse*=(.42+.5*(1.-exp((.42-l)*2.)))/l;}
	#endif
	`+a);}
export const calm=m=>{if(m&&m.isMeshStandardMaterial){m.defines={...m.defines,CALM_WHITE:''};m.needsUpdate=true;}return m;};
export function shadowOnly(o,moves=true){const L=[];o.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=false;m.customDepthMaterial=m.isSkinnedMesh?cSkin:m.isInstancedMesh?cInst:cMesh;L.push(m);}});o.visible=false;o.userData.cast=true;(moves?MOVE:CAST).add(o);return o;}
export function dropCaster(o){CAST.delete(o);MOVE.delete(o);}
/* things that are drawn as usual but move about (or come and go): their shadows belong into the picture of every frame */
const LIVE=new Set();export function moving(o){LIVE.add(o);return o;}
const seen=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
/* the sun: its own map (still things) is drawn when something changed: call stillChanged() */
const SUN={light:null,mov:null,dirty:true,half:23},MV={map:{value:null},r:{value:new THREE.Vector4()},s:{value:2048}},_mp=new THREE.Matrix4(),_mv=new THREE.Vector3(),_mf=new THREE.Vector3();
export const stillChanged=()=>{SUN.dirty=true;};
THREE.Material.prototype.onBuild=function(o,p){p.uniforms.uMov=MV.map;p.uniforms.uMovR=MV.r;p.uniforms.uMovS=MV.s;p.uniforms.uEnv=ENV;};/* the same values for every material */
export function sunShadows(renderer,light,size){
 if(!fastShadowShader.on)return;shadowTarget(renderer,light);
 const d=new THREE.DirectionalLight(),q=d.shadow,L=light.shadow;q.mapSize.set(size,size);shadowTarget(renderer,d);MV.map.value=q.map.texture;MV.s.value=size;SUN.light=light;SUN.mov=d;
 /* a window of the still map's view that goes with the camera, moved in whole texels so that edges do not crawl */
 q.updateMatrices=()=>{const a=L.camera,c=q.camera,h=SUN.half,t=2*h/size;_mv.applyMatrix4(a.matrixWorldInverse);
  const X=Math.max(a.left+h,Math.min(a.right-h,_mv.x)),Y=Math.max(a.bottom+h,Math.min(a.top-h,_mv.y)),x=Math.round((a.right-a.left<2*h?(a.left+a.right)/2:X)/t)*t,y=Math.round((a.top-a.bottom<2*h?(a.top+a.bottom)/2:Y)/t)*t;
  c.matrixWorld.copy(a.matrixWorld);c.matrixWorldInverse.copy(a.matrixWorldInverse);c.left=x-h;c.right=x+h;c.bottom=y-h;c.top=y+h;c.near=a.near;c.far=a.far;c.updateProjectionMatrix();
  _mp.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);q._frustum.setFromProjectionMatrix(_mp);
  const w=a.right-a.left,k=a.top-a.bottom;MV.r.value.set(w/(2*h),k/(2*h),(a.left-(x-h))/(2*h),(a.bottom-(y-h))/(2*h));};
}
const crowd={visible:true,isMesh:false,layers:{test:()=>true},children:[]};
export function hookShadows(renderer){const sm=renderer.shadowMap,r=sm.render;
 if(!fastShadowShader.on)MV.map.value=null;else{const t=new THREE.DirectionalLight();t.shadow.mapSize.set(4,4);shadowTarget(renderer,t);MV.map.value=t.shadow.map.texture;}
 sm.render=(l,s,c)=>{if(!sm.enabled||!l.length||sm.autoUpdate===false&&!sm.needsUpdate)return;
  if(!SUN.light||!l.includes(SUN.light)){MV.r.value.set(0,0,0,0);for(const o of CAST)o.visible=true;for(const o of MOVE)o.visible=true;r.call(sm,l,s,c);for(const o of CAST)o.visible=false;for(const o of MOVE)o.visible=false;}
  else{
   if(SUN.dirty){SUN.dirty=false;/* every prop by its fine shape, however far away it is just now */const L=[];s.traverseVisible(o=>{if(o.isLOD&&o.levels.length>1)L.push([o,o.levels.map(q=>q.object.visible)]);});for(const [o] of L)o.levels.forEach((q,i)=>{q.object.visible=i===0;});
    const H=[...LIVE].filter(o=>o.visible);for(const o of H)o.visible=false;for(const o of CAST)o.visible=true;r.call(sm,[SUN.light],s,c);for(const o of CAST)o.visible=false;for(const o of H)o.visible=true;for(const [o,v] of L)o.levels.forEach((q,i)=>{q.object.visible=v[i];});}
   const K=crowd.children;K.length=0;for(const o of MOVE)if(o.parent&&seen(o.parent)){o.visible=true;K.push(o);}const nk=K.length;for(const o of LIVE){if(!o.parent){LIVE.delete(o);continue;}if(seen(o))K.push(o);}
   c.getWorldDirection(_mf);_mv.setFromMatrixPosition(c.matrixWorld).addScaledVector(_mf,SUN.half*.45);r.call(sm,[SUN.mov],crowd,c);for(let i=0;i<nk;i++)K[i].visible=false;}
  renderer.state.buffers.color.setMask(true);/* the stand-ins do not write colours; the next clear must */};}
/* a person fits in this ball in every pose (standing, sliding, lying): c, r in the world of the rig at rest */
export function ball(mesh,c,r){const m=mesh.matrixWorld.clone().invert(),s=new THREE.Vector3().setFromMatrixScale(m);mesh.boundingSphere=new THREE.Sphere(c.clone().applyMatrix4(m),r*Math.max(s.x,s.y,s.z));mesh.frustumCulled=true;}
/* one static mesh out of many placed ones, in world space, wound outwards: [geometry, matrix] */
export function mergePlaced(list){
 let nv=0,ni=0;for(const [g] of list){nv+=g.attributes.position.count;ni+=g.index.count;}
 const P=new Float32Array(nv*3),I=nv>65535?new Uint32Array(ni):new Uint16Array(ni),v=new THREE.Vector3(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();let o=0,k=0;
 for(const [g,m] of list){const p=g.attributes.position,ix=g.index;for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);P[(o+i)*3]=v.x;P[(o+i)*3+1]=v.y;P[(o+i)*3+2]=v.z;}
  let vol=0;const at=(q,i)=>{const j=(o+ix.getX(i))*3;q.set(P[j],P[j+1],P[j+2]);},c0=new THREE.Vector3().setFromMatrixPosition(m);for(let i=0;i<ix.count;i+=3){at(a,i);at(b,i+1);at(c,i+2);vol+=a.sub(c0).dot(b.sub(c0).cross(c.sub(c0)));}
  for(let i=0;i<ix.count;i+=3){I[k++]=o+ix.getX(i);I[k++]=o+ix.getX(i+(vol<0?2:1));I[k++]=o+ix.getX(i+(vol<0?1:2));}o+=p.count;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(P,3));g.setIndex(new THREE.BufferAttribute(I,1));return g;}
/* the normals of the models are baked in object space, so for instanced copies they are turned along with each copy */
const TM=new Map();export function turned(m){if(TM.has(m))return TM.get(m);const q=m.clone(),pr=m.onBeforeCompile,k=m.customProgramCacheKey();q.onBeforeCompile=(s,r)=>{pr&&pr.call(m,s,r);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying mat3 vTurn;').replace('#include <begin_vertex>','#include <begin_vertex>\n {mat3 im=mat3(instanceMatrix);vTurn=mat3(normalize(im[0]),normalize(im[1]),normalize(im[2]));}');
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying mat3 vTurn;').replace('#include <normal_fragment_maps>',THREE.ShaderChunk.normal_fragment_maps.replace('normal = normalize( normalMatrix * normal );','normal = normalize( normalMatrix * ( vTurn * normal ) );'));};q.customProgramCacheKey=()=>'turned'+k;TM.set(m,q);return q;}
/* called with the camera just before every picture */
export const EACH=new Set();export const eachView=cam=>{if(EACH.size){cam.updateMatrixWorld();for(const f of EACH)f(cam);}};
/* copies of one thing at many places, each drawn by the level that suits its distance and only while it is in view.
   levels: [[InstancedMesh with all the places in it, from this distance on], ...] nearest first; at: [x, y, z, radius] of every place;
   on(): is the place they belong to shown at all. Distances count as seen by an eye of 75 degrees and for things five metres tall */
export function flock(levels,at,on){const n=at.length,L=levels.map(([m,d])=>({m,d,src:m.instanceMatrix.array.slice(),c:0})),is=new Int8Array(n).fill(-1),fr=new THREE.Frustum(),M=new THREE.Matrix4(),b=new THREE.Sphere(),e=new THREE.Vector3();
 for(const l of L){l.m.count=0;l.m.frustumCulled=false;l.m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);}
 EACH.add(cam=>{if(!on())return;fr.setFromProjectionMatrix(M.multiplyMatrices(cam.projectionMatrix,M.copy(cam.matrixWorld).invert()));e.setFromMatrixPosition(cam.matrixWorld);const z=Math.tan(cam.fov*Math.PI/360)/.7673;let ch=false;
  for(let i=0;i<n;i++){const p=at[i];b.center.set(p[0],p[1],p[2]);b.radius=p[3];let k=-1;if(fr.intersectsSphere(b)){const d=Math.hypot(p[0]-e.x,p[1]-e.y,p[2]-e.z)*z*Math.min(1.6,2.5/p[3]);k=0;while(k+1<L.length&&d>L[k+1].d+(is[i]>=0&&is[i]<=k?.7:0))k++;}if(k!==is[i]){is[i]=k;ch=true;}}
  if(!ch)return;for(const l of L)l.c=0;for(let i=0;i<n;i++){const k=is[i];if(k<0)continue;const l=L[k];l.m.instanceMatrix.array.set(l.src.subarray(i*16,i*16+16),16*l.c++);}
  for(const l of L){l.m.count=l.c;l.m.instanceMatrix.needsUpdate=true;}});
 return levels.map(l=>l[0]);}
/* many copies of one model in one draw: [matrix] list */
export function copies(geo,mat,list){const im=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((m,i)=>im.setMatrixAt(i,m));im.computeBoundingSphere();return im;}

/* the finished picture: the field is drawn once with smooth edges into a compact picture that keeps brightness above white, the
   bright parts are blurred at half size and below (the same glow as three's bloom pass), and one last pass over the screen adds
   the glow, the film tone curve and a grain finer than the eye sees, which keeps smooth gradients from banding. The screen itself
   always gets its full number of points: the last pass enlarges the field to it with a sharp curve (Catmull-Rom), so the field can be
   drawn with a few points less where the graphics card would not keep up, and still looks crisp.
   Every full-size copy that the usual chain of passes makes in between is left out: on a laptop's graphics chip those copies
   took longer than drawing the field itself. */
export class Picture{
 constructor(renderer,{samples=4,strength=.28,radius=.22,threshold=1}={}){
  this.r=renderer;const gl=renderer.getContext();let small=false;
  try{gl.getExtension('EXT_color_buffer_float');const m=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.R11F_G11F_B10F,gl.SAMPLES);small=!!m&&m.length>0&&m[0]>=samples;}catch(e){}
  this.small=small;const pack=t=>{if(small){t.texture.format='RGB';t.texture.internalFormat='R11F_G11F_B10F';}t.texture.generateMipmaps=false;return t;};/* 4 bytes a pixel instead of 8 */
  this.rt=pack(new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples}));
  /* the glow of three's bloom pass (five blurs, from a few pixels wide to a third of the screen), each made at half its size
     with half its reach, which looks the same and costs an eighth */
  const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',mat=(f,un)=>new THREE.ShaderMaterial({uniforms:un,vertexShader:vs,fragmentShader:f,depthTest:false,depthWrite:false,toneMapped:false}),tgt=()=>pack(new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false}));
  this.q=new FullScreenQuad();this.L=[0,1,2,3,4].map(()=>[tgt(),tgt()]);this.sum=tgt();
  this.bright=mat('uniform sampler2D a;uniform vec2 p;varying vec2 u;vec3 b(vec2 o){vec3 c=texture2D(a,u+o*p).rgb;float v=dot(c,vec3(.299,.587,.114)),t='+threshold.toFixed(3)+';return v>t&&v<9e3?min(c,vec3(200.))*smoothstep(t,t+.01,v):vec3(0.);}/* what is not a number stays dark */void main(){gl_FragColor=vec4((b(vec2(-1.,-1.))+b(vec2(1.,-1.))+b(vec2(-1.,1.))+b(vec2(1.,1.)))*.25,1.);}',{a:{value:null},p:{value:new THREE.Vector2()}});
  this.blur=[3,5,7,9,11].map(r=>{/* the pass's own bell curve (cut off at its width), taken in steps of two and read between two points where that saves a sample */
   const W=[];for(let i=0;i<=r;i+=1)W.push(i<r?Math.exp(-.5*i*i/(r*r)):0);const w=[],n=Math.ceil(r/2);for(let k=0;k<=n;k++){const at=i=>i<W.length?W[i]:0;w.push(k?at(2*k-1)*.5+at(2*k)+at(2*k+1)*.5:at(0)+at(1));}
   let t=w[0];for(let k=1;k<w.length;k++)t+=2*w[k];let f='vec3 c=texture2D(a,u).rgb*'+(w[0]/t).toFixed(6)+';';for(let k=1;k<w.length;k+=2){const a=w[k],b=w[k+1]||0;if(a+b<=0)continue;const o=(k*a+(k+1)*b)/(a+b);f+='c+=(texture2D(a,u+d*'+o.toFixed(5)+').rgb+texture2D(a,u-d*'+o.toFixed(5)+').rgb)*'+((a+b)/t).toFixed(6)+';';}
   return mat('uniform sampler2D a;uniform vec2 d;varying vec2 u;void main(){'+f+'gl_FragColor=vec4(c,1.);}',{a:{value:null},d:{value:new THREE.Vector2()}});});
  const F=[1,.8,.6,.4,.2].map(f=>(strength*(f+(1.2-f-f)*radius)).toFixed(5));
  this.add=mat('uniform sampler2D a,b,c,d,e;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(a,u).rgb*'+F[0]+'+texture2D(b,u).rgb*'+F[1]+'+texture2D(c,u).rgb*'+F[2]+'+texture2D(d,u).rgb*'+F[3]+'+texture2D(e,u).rgb*'+F[4]+',1.);}',Object.fromEntries('abcde'.split('').map((k,i)=>[k,{value:this.L[i][1].texture}])));
  this.end=new THREE.ShaderMaterial({uniforms:{a:{value:this.rt.texture},b:{value:this.sum.texture},px:{value:new THREE.Vector4(1,1,1,1)},toneMappingExposure:{value:1}},depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:'uniform sampler2D a,b;uniform vec4 px;varying vec2 u;\n'+THREE.ShaderChunk.tonemapping_pars_fragment+`
/* very bright points are pressed together before mixing, so lamps get no dark rims; what is not a number is dark */
vec3 s(float x,float y){vec3 c=texture2D(a,vec2(x,y)).rgb;c=c.g<9e4?c:vec3(0.);return c/(1.+max(c.r,max(c.g,c.b)));}
void main(){vec2 q=u*px.zw-.5,i=floor(q),f=q-i,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),m=w1+w2,l=(i-.5)*px.xy,t=(i+.5+w2/m)*px.xy,h=(i+2.5)*px.xy;
vec3 c=(s(t.x,l.y)*m.x*w0.y+s(l.x,t.y)*w0.x*m.y+s(t.x,t.y)*m.x*m.y+s(h.x,t.y)*w3.x*m.y+s(t.x,h.y)*m.x*w3.y)/(m.x*w0.y+w0.x*m.y+m.x*m.y+w3.x*m.y+m.x*w3.y);c=max(c,vec3(0.));c/=max(1e-3,1.-max(c.r,max(c.g,c.b)));
c=ACESFilmicToneMapping(c+texture2D(b,u).rgb);`+'c=mix(pow(c,vec3(.41666))*1.055-.055,c*12.92,vec3(lessThanEqual(c,vec3(.0031308))));gl_FragColor=vec4(c+(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.,1.);}'});
  this.calls=this.tris=0;
 }
 size(w,h,pr){w=Math.floor(w*pr);h=Math.floor(h*pr);this.rt.setSize(w,h);this.bright.uniforms.p.value.set(1/w,1/h);this.end.uniforms.px.value.set(1/w,1/h,w,h);let x=Math.max(2,Math.round(w/4)),y=Math.max(2,Math.round(h/4));this.sum.setSize(x,y);for(const [a,b] of this.L){a.setSize(x,y);b.setSize(x,y);x=Math.max(2,Math.round(x/2));y=Math.max(2,Math.round(y/2));}}
 draw(scene,cam){const r=this.r,q=this.q,gl=r.getContext(),ac=r.autoClear;
  r.setRenderTarget(this.rt);const P=r.properties.get(this.rt);P.__ignoreDepthValues=true;/* the depth is not needed afterwards */
  r.render(scene,cam);this.calls=r.info.render.calls;this.tris=r.info.render.triangles;
  if(P.__webglMultisampledFramebuffer){r.state.bindFramebuffer(gl.READ_FRAMEBUFFER,P.__webglMultisampledFramebuffer);gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0]);r.state.bindFramebuffer(gl.READ_FRAMEBUFFER,null);}
  r.autoClear=false;const go=(m,t)=>{q.material=m;r.setRenderTarget(t);q.render(r);};
  this.bright.uniforms.a.value=this.rt.texture;go(this.bright,this.L[0][0]);
  let src=this.L[0][0];this.L.forEach(([a,b],i)=>{const m=this.blur[i],u=m.uniforms;
   /* the first glow is blurred where it is; each further one is made from the one before */
   if(i===0){u.a.value=a.texture;u.d.value.set(1/a.width,0);go(m,b);u.a.value=b.texture;u.d.value.set(0,1/a.height);go(m,this.sum);src=this.sum;return;}
   u.a.value=src.texture;u.d.value.set(1/a.width,0);go(m,a);u.a.value=a.texture;u.d.value.set(0,1/a.height);go(m,b);src=b;});
  /* the first one lies in this.sum just now: move it to its place while adding up */
  this.add.uniforms.a.value=this.sum.texture;go(this.add,this.L[0][1]);this.end.uniforms.b.value=this.L[0][1].texture;
  this.end.uniforms.a.value=this.rt.texture;this.end.uniforms.toneMappingExposure.value=r.toneMappingExposure;go(this.end,null);
  r.autoClear=ac;}
}
