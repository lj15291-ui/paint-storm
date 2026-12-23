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
})();'ok';
