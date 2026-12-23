/* measuring tools for the loaded game */
(()=>{const gl=__renderer.getContext(),px=new Uint8Array(4);window.__sync=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
 const st=a=>{a=a.slice().sort((x,y)=>x-y);const q=p=>+(a[Math.min(a.length-1,a.length*p|0)]||0).toFixed(1);return {n:a.length,med:q(.5),p90:q(.9),p99:q(.99),max:q(1)};};window.__st=st;
 /* n frames as they come, each finished by the card before the next; ms per frame, and the longest ones with the frame's number */
 window.__drive=async(n=120,sync=true,step=null)=>{const T=[],J=[];for(let i=0;i<n;i++){if(__G.player)__G.player.inv=9;step&&step(i);const a=performance.now();__fr();const b=performance.now();if(sync)__sync();const c=performance.now();T.push(c-a);J.push(b-a);if(i%30===29)await new Promise(r=>setTimeout(r,0));}
  const L=T.map((t,i)=>[+t.toFixed(0),i]).sort((x,y)=>y[0]-x[0]).slice(0,6);return {frame:st(T),js:st(J),worst:L.map(x=>x.join('@')).join(' ')};};
 window.__match=async(map,mode='arcade')=>{document.getElementById('daily').hidden=true;if(__G.state!=='lobby')document.getElementById('pauseLobby').click();__G.mode=mode;__G.mapPick=map;const t=performance.now();document.getElementById('play').click();let k=0;while(!(__G.state==='play'&&__G.map===map)){__fr();await new Promise(r=>setTimeout(r,20));if(performance.now()-t>60000)return 'timeout '+__G.state;}
  return {ms:Math.round(performance.now()-t),programs:__renderer.info.programs.length,textures:__renderer.info.memory.textures,err:__errs.slice(0,3)};};
 /* time inside chosen functions, per frame */
 window.__prof=async(n=200)=>{const G=__G,A={},w=(o,k,name)=>{const f=o[k];if(!f||f.__w)return;const g=function(...a){const t=performance.now();const r=f.apply(this,a);A[name]=(A[name]||0)+performance.now()-t;return r;};g.__w=f;o[k]=g;return ()=>{o[k]=f;};};const U=[];
  U.push(w(G.player.arms,'update','arms'));const B=G.fighters.find(f=>f.s).s;U.push(w(Object.getPrototypeOf(B),'update','bodies'));if(window.__post)U.push(w(__post,'draw','draw calls'));const P=Object.getPrototypeOf(B.S);U.push(w(P,'update','rigs(all)'));
  const T=[];for(let i=0;i<n;i++){G.player.inv=9;const a=performance.now();__fr();T.push(performance.now()-a);if(i%20===19){__sync();await new Promise(r=>setTimeout(r,0));}}for(const u of U)u&&u();const o={js:st(T).med};for(const k in A)o[k]=+(A[k]/n).toFixed(2);return o;};
})();
/* ---- v3.1: 50 people shooting, and what each part costs ---- */
(()=>{const gl=__renderer.getContext(),G=__G,nap=ms=>new Promise(r=>setTimeout(r,ms));
 window.__thr=async(n,f)=>{__sync();const a=performance.now();for(let i=0;i<n;i++)f(i);const b=performance.now();__sync();const c=performance.now();await nap(15);return [+((b-a)/n).toFixed(1),+((c-a)/n).toFixed(1)];};
 /* a frame of the game with the player kept alive; time never runs out */
 window.__fu=()=>{if(G.player){G.player.inv=9;G.player.hp=100;}G.time=99;__fr(18.2);};
 window.__crowd=async(map,n=25,mode='arcade')=>{G.crowd=n;G.mad=n>5;const x=await __match(map,mode);for(let i=0;i<30;i++)__fu();return x;};
 window.__at=(x,z,yaw,pitch=0)=>{const p=G.player;p.x=x;p.z=z;p.yaw=yaw;p.pitch=pitch;p.vx=p.vz=0;};
 /* only the drawing, n times, of the frame as it stands: [submit ms, whole ms] */
 window.__pic=n=>__thr(n,()=>__post?__post.draw(__scene,__cam):__renderer.render(__scene,__cam));
 const seen=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
 const label=o=>{let t=0,q=0,m='';o.traverse(k=>{if((k.isMesh||k.isPoints||k.isLine)&&k.visible){q++;const g=k.geometry,c=g.index?g.index.count:g.attributes.position?g.attributes.position.count:0;t+=Math.min(c,g.drawRange.count)/3*(k.isInstancedMesh?k.count:1);if(!m){const a=[].concat(k.material)[0];m=(a.customProgramCacheKey?a.customProgramCacheKey().slice(0,18):'')+'/'+a.type.replace('Mesh','').replace('Material','')+(a.transparent?'~':'')+(a.alphaTest?'!':'');}}});return (o.name||o.type)+' '+m+' x'+q+' '+(t/1e3|0)+'k';};
 /* what the picture costs without each part: the parts are the children of the scene and of the field's group */
 window.__parts=async(n=40,min=.25)=>{const L=[];for(const c of __scene.children){if(!c.visible||c.isLight)continue;if(c.children.length>3&&!c.userData.body){for(const k of c.children)if(k.visible&&!k.isLight&&!k.userData.cast)L.push(k);}else L.push(c);}
  const bodies=L.filter(o=>o.userData.body),rest=L.filter(o=>!o.userData.body);const base=[];const out=[];
  const B=async()=>{const v=(await __pic(n))[1];base.push(v);return v;};await B();await B();let b0=await B();
  const S=[['people+markers',bodies],...rest.map(o=>[label(o),[o]])];
  for(const [nm,os] of S){const vis=os.map(o=>o.visible);os.forEach(o=>o.visible=false);const v=(await __pic(n))[1];os.forEach((o,i)=>o.visible=vis[i]);out.push([+(b0-v).toFixed(2),nm]);if(out.length%6===0)b0=(b0+await B())/2;}
  out.sort((a,b)=>b[0]-a[0]);return {base:base.map(x=>+x.toFixed(1)).join(' '),n:out.length,top:out.filter(x=>x[0]>=min).slice(0,22)};};
 /* sharpening of slanted pictures (anisotropic filtering): k steps for every picture, without loading them again; 0 = back */
 window.__aniso=k=>{const X=gl.getExtension('EXT_texture_filter_anisotropic');if(!X)return 'none';const T=new Set();__scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const q in m)if(m[q]&&m[q].isTexture)T.add(m[q]);});for(const t of window.__extraT||[])T.add(t);let n=0;gl.activeTexture(gl.TEXTURE15);const o=gl.getParameter(gl.TEXTURE_BINDING_2D);for(const t of T){const w=__renderer.properties.get(t).__webglTexture;if(!w)continue;gl.bindTexture(gl.TEXTURE_2D,w);gl.texParameterf(gl.TEXTURE_2D,X.TEXTURE_MAX_ANISOTROPY_EXT,k||t.anisotropy||1);n++;}gl.bindTexture(gl.TEXTURE_2D,o);__renderer.state.reset?__renderer.resetState():0;return n;};
 window.__PRset=p=>{__post.size(innerWidth,innerHeight,p);return p;};
})();'ok';