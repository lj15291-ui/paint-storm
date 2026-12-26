/* the game's heavy files (assets/) stay in this browser, so that opening the game again downloads nothing. files.json, written with every
   new version, names each file with the fingerprint of its content: a file is only taken from here when it is the right one, and only put
   here when it is whole. Everything else, and anything that goes wrong, goes to the network as if this were not here. */
const BOX='ps-files',ROOT=new URL('./',self.location).href;
let LIST=null,asked=0;
const text=async r=>{const j=await r.json();if(!j||typeof j.f!=='object')throw 0;return j;};
function list(fresh){if(LIST&&!fresh)return LIST;asked=Date.now();
 return LIST=(async()=>{const box=await caches.open(BOX);
  try{const r=await Promise.race([fetch(ROOT+'files.json',{cache:'no-cache'}),new Promise((_,no)=>setTimeout(no,6000))]);if(!r.ok)throw 0;const c=r.clone(),j=await text(r);await box.put(ROOT+'files.json',c).catch(()=>{});tidy(box,j);return j;}
  catch(e){const r=await box.match(ROOT+'files.json');return r?await text(r).catch(()=>null):null;}})().catch(()=>null);}
/* files of older versions make room */
async function tidy(box,j){try{for(const q of await box.keys()){const u=new URL(q.url),h=u.searchParams.get('h');if(h===null)continue;if(j.off||j.f[decodeURIComponent(u.href.slice(ROOT.length).split('?')[0])]!==h)await box.delete(q);}}catch(e){}}
const print=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-1',b))].slice(0,6).map(x=>x.toString(16).padStart(2,'0')).join('');
async function keep(box,key,h,r){try{const b=await r.arrayBuffer();if(await print(b)!==h)return false;const H={'content-length':String(b.byteLength)},t=r.headers.get('content-type');if(t)H['content-type']=t;await box.put(key,new Response(b,{headers:H}));return true;}catch(e){return false;}}
/* films are asked for piece by piece (Safari plays nothing else): the piece is cut from the whole file */
async function part(q,r){const m=/^bytes=(\d*)-(\d*)$/.exec(q.headers.get('range')||'');if(!m||!m[1]&&!m[2])return r;const b=await r.arrayBuffer(),n=b.byteLength,a=m[1]?+m[1]:Math.max(0,n-+m[2]),z=m[1]&&m[2]?Math.min(+m[2],n-1):n-1;
 if(a>z||a>=n)return new Response(null,{status:416,headers:{'content-range':'bytes */'+n}});return new Response(b.slice(a,z+1),{status:206,headers:{'content-type':r.headers.get('content-type')||'video/mp4','content-range':`bytes ${a}-${z}/${n}`,'content-length':String(z-a+1),'accept-ranges':'bytes'}});}
const nameOf=u=>{if(!u.startsWith(ROOT+'assets/'))return null;const s=u.slice(ROOT.length).split(/[?#]/)[0];try{return decodeURIComponent(s);}catch(e){return null;}};
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;
 if(q.mode==='navigate'){if(Date.now()-asked>3000)e.waitUntil(list(true));return;}/* a new visit: which files are the right ones now */
 const n=nameOf(q.url);if(!n)return;const film=/\.(mp4|webm)$/.test(n);if(q.headers.has('range')&&!film)return;
 e.respondWith((async()=>{let j=null,box=null,h='';try{j=await list();h=j&&!j.off&&j.f[n];if(h){box=await caches.open(BOX);const r=await box.match(ROOT+n+'?h='+h);if(r)return film?part(q,r):r;}}catch(x){h='';}
  if(!h)return fetch(q);
  let r;try{r=await fetch(ROOT+n,{cache:'no-cache',mode:'cors',credentials:'same-origin'});}catch(x){return fetch(q);}
  if(!r.ok)return r;if(r.status===200)e.waitUntil(keep(box,ROOT+n+'?h='+h,h,r.clone()));return film&&r.status===200?part(q,r):r;})());});
/* the first visit: the page has its files before this script is there. It says which, and they are taken over from the browser's own store */
self.addEventListener('message',e=>{const L=e.data&&e.data.have;if(!Array.isArray(L))return;e.waitUntil((async()=>{const j=await list();if(!j||j.off)return;const box=await caches.open(BOX);
 for(const u of L.slice(0,400)){const n=nameOf(String(u)),h=n&&j.f[n];if(!h)continue;const k=ROOT+n+'?h='+h;if(await box.match(k))continue;try{const r=await fetch(ROOT+n,{cache:'force-cache',mode:'cors',credentials:'same-origin'});if(r.status===200)await keep(box,k,h,r);}catch(x){}}})());});
