/* Paint Storm - game site + friends room server. Zero dependencies (Node 18+).
   - serves the game (index.html, style.css, src/, assets/) from the same folder, so the page and the rooms share one address
   - WebSocket relay with rooms: one host (id 0) + up to 9 friends. The host's browser runs the match; this server only passes messages.
   Run:  node server.js        (PORT env var is honoured, default 8080) */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),zlib=require('zlib');
const PORT=+process.env.PORT||8080,MAX=10,ROOT=__dirname;
const rooms=new Map();   // code -> {code, peers: Map(id -> sock)}
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav',
 '.svg':'image/svg+xml','.ico':'image/x-icon','.glb':'model/gltf-binary','.bin':'application/octet-stream','.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8'};
const PRIVATE=/^(server\.js|package(-lock)?\.json|node_modules|\.git|data)/;

/* one odd request or message must never take the whole site down for everybody */
process.on('uncaughtException',e=>console.log('caught',e&&e.stack||e));process.on('unhandledRejection',e=>console.log('caught',e&&e.stack||e));
/* how often something may happen: a purse of `cap` turns that fills up again by `rate` a second */
const PURSE=new Map();
function turn(key,rate,cap){const now=Date.now();let b=PURSE.get(key);if(!b)PURSE.set(key,b={n:cap,t:now});b.n=Math.min(cap,b.n+(now-b.t)/1000*rate);b.t=now;if(b.n<1)return false;b.n--;return true;}
setInterval(()=>{const now=Date.now();for(const [k,b] of PURSE)if(now-b.t>6e5)PURSE.delete(k);for(const [k,t] of LAST)if(now-t>6e5)LAST.delete(k);for(const [k,q] of SEEN)if(now-q.t>9e5)SEEN.delete(k);},3e5).unref();
/* a whole class can sit behind one address, so the limits by address are generous */
/* cf-connecting-ip is written by the network in front of the site; the first part of x-forwarded-for can be made up by the visitor */
const ipOf=req=>(String(req.headers['cf-connecting-ip']||'')||String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0]).trim().slice(0,64);

/* the heavy files (models, pictures, films: 50 MB and more a visit) come from the copy of this repository on GitHub Pages, which is free, so that
   the small traffic allowance of this server is only spent on the page, the code and the rooms. ASSET_HOST = another address, or 0 = off.
   Only while that copy answers: otherwise this server hands them out itself */
const CDN=process.env.ASSET_HOST==='0'?'':(process.env.ASSET_HOST||'https://lj15291-ui.github.io/paint-storm/');let cdnUp=false;
async function lookCDN(){if(!CDN)return;try{const r=await fetch(CDN+'assets/forest.json',{method:'HEAD',redirect:'follow',signal:AbortSignal.timeout(8000)});const ok=r.ok&&r.headers.get('access-control-allow-origin')==='*';if(ok!==cdnUp)console.log('assets from',ok?CDN:'here');cdnUp=ok;}catch(e){cdnUp=false;}}
const firstLook=lookCDN();setInterval(lookCDN,3e5).unref();
/* text travels packed (about a quarter of the size) and is only sent again when it has changed */
const ZIP=new Map(),PACK=/^\.(html|js|mjs|css|json|svg|txt|xml)$/;
function packed(f,st,cb){const k=f+st.mtimeMs+st.size,h=ZIP.get(k);if(h)return cb(null,h);fs.readFile(f,(e,b)=>{if(e)return cb(e);zlib.gzip(b,{level:9},(e2,z)=>{if(e2)return cb(e2);if(z.length<2e6)ZIP.set(k,z);cb(null,z);});});}

const server=http.createServer((req,res)=>{
 res.on('error',()=>{});req.on('error',()=>{});res.setHeader('x-content-type-options','nosniff');
 let u;try{u=decodeURIComponent(new URL(req.url,'http://x').pathname);}catch(e){res.writeHead(400);return res.end();}
 if(u.includes('\0')||u.length>600){res.writeHead(400);return res.end();}
 if(u.startsWith('/api/'))return api(req,res,u);
 if(u==='/health'){res.writeHead(200,{'content-type':'text/plain'});return res.end('ok '+rooms.size+' rooms');}
 if(u.endsWith('/'))u+='index.html';
 const rel=path.normalize(u).replace(/^([/\\])+/,'');
 const f=path.join(ROOT,rel);
 if(!f.startsWith(ROOT+path.sep)||PRIVATE.test(rel)){res.writeHead(404);return res.end('not found');}
 if(/^assets[/\\]/.test(rel)&&CDN&&!cdnUp&&!lookCDN.once){lookCDN.once=1;return firstLook.then(()=>file(req,res,rel,f));}/* the very first visitors wait for the first look */
 file(req,res,rel,f);
});
function file(req,res,rel,f){
 if(cdnUp&&/^assets[/\\]/.test(rel)&&(req.method==='GET'||req.method==='HEAD')){res.writeHead(302,{location:CDN+rel.split(path.sep).map(encodeURIComponent).join('/'),'access-control-allow-origin':'*','cache-control':'public, max-age=86400','content-length':0});return res.end();}
 fs.stat(f,(e,st)=>{
  if(e||!st.isFile()){res.writeHead(404);return res.end('not found');}
  const ext=path.extname(f).toLowerCase(),html=ext==='.html';
  /* the page itself is always fresh; code and models may be cached briefly, so a new version shows up within minutes */
  /* films are asked for piece by piece (Safari plays nothing else) */
  const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
  if(m&&(m[1]||m[2])&&/^\.(mp4|webm|mp3|wav)$/.test(ext)){let a=m[1]?+m[1]:Math.max(0,st.size-+m[2]),b=m[1]&&m[2]?Math.min(+m[2],st.size-1):st.size-1;if(a>b||a>=st.size){res.writeHead(416,{'content-range':'bytes */'+st.size});return res.end();}
   res.writeHead(206,{'content-type':TYPES[ext],'content-length':b-a+1,'content-range':`bytes ${a}-${b}/${st.size}`,'accept-ranges':'bytes','cache-control':'public, max-age=3600'});if(req.method==='HEAD')return res.end();return pour(fs.createReadStream(f,{start:a,end:b}),res);}
  const tag='W/"'+st.size.toString(36)+'-'+Math.round(st.mtimeMs).toString(36)+'"',H={'content-type':TYPES[ext]||'application/octet-stream',etag:tag,vary:'accept-encoding','cache-control':html?'no-cache':(rel.startsWith('assets')?'public, max-age=86400':'public, max-age=300')};
  if(req.headers['if-none-match']===tag){res.writeHead(304,H);return res.end();}
  const plain=()=>{res.writeHead(200,{...H,'content-length':st.size});if(req.method==='HEAD')return res.end();pour(fs.createReadStream(f),res);};
  if(!PACK.test(ext)||!/\bgzip\b/.test(req.headers['accept-encoding']||''))return plain();
  packed(f,st,(e,z)=>{if(e)return plain();res.writeHead(200,{...H,'content-encoding':'gzip','content-length':z.length});res.end(req.method==='HEAD'?undefined:z);});
 });
}
function pour(st,res){st.on('error',()=>res.destroy());res.on('close',()=>st.destroy());st.pipe(res);}

/* ---- leaderboards, Google sign-in and cloud saves ----
   Kept in one JSON store: on this server's disk (data/store.json), or, if UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
   are set, in an Upstash Redis database (survives redeploys and restarts; the disk copy does not on Render's free plan).
   GOOGLE_CLIENT_ID turns on "sign in with Google". ADMIN_PASSWORD and CREATOR_PASSWORD: see "the two passwords" below. */
const DATA=path.join(ROOT,'data'),STORE=path.join(DATA,'store.json');
const UP=(process.env.UPSTASH_REDIS_REST_URL||'').trim().replace(/^"|"$/g,'').replace(/\/+$/,''),UPT=(process.env.UPSTASH_REDIS_REST_TOKEN||'').trim().replace(/^"|"$/g,''),GID=(process.env.GOOGLE_CLIENT_ID||'').trim();
let DB={p:{},s:{}};let dirty=false,loaded=false;   // p: player id -> record, s: google id -> save, x: bans, d: numbers per day, v: who was here today, k: the key this server signs with
let soft=0;const soon=()=>{if(!soft)soft=Date.now();},SAVED={ok:null,at:0,kb:0};   // small changes (somebody was here) are written every two minutes, results at once
// Writes made before the stored copy has loaded are merged into it, and nothing is written back until a load has
// succeeded, so a bad token or a network hiccup at start-up can never wipe the saved data.
async function dbLoad(){
 try{let got=null;
  if(UP){const r=await fetch(UP+'/get/ps_store',{headers:{Authorization:'Bearer '+UPT}});const j=await r.json();
   if(!r.ok||j.error)throw new Error('upstash '+r.status+' '+(j.error||''));if(j.result)got=JSON.parse(j.result);}
  else if(fs.existsSync(STORE))got=JSON.parse(fs.readFileSync(STORE,'utf8'));
  if(got){got.p=got.p||{};got.s=got.s||{};Object.assign(got.p,DB.p);Object.assign(got.s,DB.s);for(const k of ['b','b_forest','b_snow','b_shop'])if(DB[k]&&!got[k])got[k]=DB[k];DB=got;}
  loaded=true;console.log('store loaded from',UP?'upstash':'disk',Object.keys(DB.p).length,'players');
 }catch(e){console.log('store load failed, retrying in 10 s:',e.message);setTimeout(dbLoad,10000);}
 DB.p=DB.p||{};DB.s=DB.s||{};
}
async function dbSave(){if(!dirty||!loaded)return;dirty=false;soft=0;const txt=JSON.stringify(DB);SAVED.kb=Math.ceil(txt.length/1024);
 try{if(UP){const r=await fetch(UP+'/set/ps_store',{method:'POST',headers:{Authorization:'Bearer '+UPT},body:txt});if(!r.ok)throw new Error('upstash '+r.status);}
  else{fs.mkdirSync(DATA,{recursive:true});fs.writeFileSync(STORE+'.tmp',txt);fs.renameSync(STORE+'.tmp',STORE);}SAVED.ok=true;SAVED.at=Date.now();}catch(e){console.log('store save failed',e.message);dirty=true;SAVED.ok=false;}}
dbLoad();setInterval(()=>{if(soft&&Date.now()-soft>120000)dirty=true;dbSave();},15000);process.on('SIGTERM',()=>{if(soft)dirty=true;dbSave().finally(()=>process.exit(0));});
/* nothing is read or changed before the stored copy is here (a server that has just woken up needs a second or two for it) */
const nap=ms=>new Promise(r=>setTimeout(r,ms));async function ready(){for(let i=0;i<40&&!loaded;i++)await nap(250);return loaded;}
function body(req,max=200000){return new Promise((ok,no)=>{let n=0,b=[];req.on('data',c=>{n+=c.length;if(n>max){no(new Error('big'));req.destroy();}else b.push(c);});req.on('end',()=>{try{ok(JSON.parse(Buffer.concat(b).toString('utf8')||'{}'));}catch(e){no(e);}});req.on('error',no);});}
function json(res,code,o){res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(o));}
const TOK=new Map();   // Google ID token -> {sub,name,exp}
/* Google's own token is good for an hour; after it this server's pass takes over, so an evening's results all go to the same player */
const stay=g=>'s.'+seal({g:g.sub,n:g.name,e:Date.now()+12*36e5});
async function google(token){
 if(!token||typeof token!=='string')return null;if(token.startsWith('s.')){const o=unseal(token.slice(2));return o&&o.g?{sub:String(o.g),name:o.n||'',exp:o.e/1000}:null;}
 if(!GID)return null;const c=TOK.get(token);if(c&&c.exp>Date.now()/1000)return c;
 try{const r=await fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(token));if(!r.ok)return null;const j=await r.json();
  if(j.aud!==GID||!j.sub||+j.exp<Date.now()/1000)return null;const v={sub:j.sub,name:j.given_name||j.name||'',exp:+j.exp};TOK.set(token,v);if(TOK.size>2000)TOK.clear();return v;}catch(e){return null;}
}
const clean=(s,n)=>String(s||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,n);
const LAST=new Map();const BN=180;/* the brain's 4 m grid: 12 x 15 cells */  // id -> last submit time (one result per 15 s)
/* the store keeps at most 4000 players: when it is full, those who played once long ago make room */
function room(){const K=Object.keys(DB.p);if(K.length<4000)return;K.sort((a,b)=>{const x=DB.p[a],y=DB.p[b];return (x.m>2)-(y.m>2)||(x.at||0)-(y.at||0);});for(const k of K.slice(0,400))delete DB.p[k];}
function rec(id){let r=DB.p[id];if(!r){room();r=DB.p[id]={n:'玩家',t:'',k:0,w:0,m:0,hi:0,sh:0,at:0,f:Date.now()};}return r;}

/* ---- who is who ----
   A player is their Google account or, without one, a random number kept in their browser. Other players see neither: what is sent out is a
   short signed form that only this server can turn back */
const hmac=(k,t)=>crypto.createHmac('sha256',k).update(t),key=()=>{if(!DB.k){DB.k=crypto.randomBytes(32).toString('hex');dirty=true;}return DB.k;};
const HID=new Map(),BACK=new Map();
function hid(id){let h=HID.get(id);if(!h){if(HID.size>20000){HID.clear();BACK.clear();}h=hmac(key(),'id|'+id).digest('hex').slice(0,12);HID.set(id,h);BACK.set(h,id);}return h;}
function idOf(h){if(!BACK.has(h))for(const id of [...Object.keys(DB.p),...Object.keys(DB.x||{})])hid(id);return BACK.get(h)||null;}
async function who(b){const dev=/^p:[a-z0-9]{8,32}$/i.test(b.id)?String(b.id):'',g=await google(b.token);return g?{id:'g:'+g.sub,dev}:dev?{id:dev,dev}:null;}
/* a signed pass: anybody can read what it says, only this server can make one */
function seal(o){const b=Buffer.from(JSON.stringify(o)).toString('base64url');return b+'.'+hmac(key(),'pass|'+b).digest('base64url');}
function unseal(t){if(typeof t!=='string'||t.length>700)return null;const [b,m,x]=t.split('.');if(!b||!m||x!==undefined)return null;const a=hmac(key(),'pass|'+b).digest(),c=Buffer.from(m,'base64url');
 if(a.length!==c.length||!crypto.timingSafeEqual(a,c))return null;try{const o=JSON.parse(Buffer.from(b,'base64url').toString('utf8'));return o&&o.e>Date.now()?o:null;}catch(e){return null;}}

/* ---- the two passwords ----
   ADMIN_PASSWORD, typed in the game's settings, opens everything in the shop and the story for that player. CREATOR_PASSWORD, typed after it,
   opens the creator's desk: numbers, players, rooms, bans. Both are set in this server's environment and are nowhere else: not in this
   file (it is public), not in the store, not in anything that is sent out. A new password makes the passes given for the old one worthless */
const word8=v=>String(v||'').trim().normalize('NFC'),PW={a:word8(process.env.ADMIN_PASSWORD),c:word8(process.env.CREATOR_PASSWORD)};
const ver=r=>hmac(key(),'pw|'+r+'|'+PW[r]).digest('hex').slice(0,10),may=(t,r)=>{const o=unseal(t);return !!(o&&o.r===r&&PW[r]&&o.v===ver(r));};
const same=(a,b)=>crypto.timingSafeEqual(crypto.createHash('sha256').update(a).digest(),crypto.createHash('sha256').update(b).digest());
async function pass(req,res){const b=await body(req,3000),r=b.r==='c'?'c':'a',p=word8(typeof b.p==='string'?b.p.slice(0,200):'');
 if(!PW[r])return json(res,404,{e:'off'});if([...PW[r]].length<8)return json(res,409,{e:'short'});
 if(r==='c'){if(PW.a===PW.c)return json(res,409,{e:'same'});if(!may(b.t,'a'))return json(res,401,{e:'admin'});}
 /* ten wrong tries, then one every half minute; and for all visitors together sixty, then one every quarter of a minute */
 const mine='pw '+ipOf(req);if(!turn(mine,1/30,10)||!turn('pw all',1/15,60))return json(res,429,{e:'wait'});
 if(!same(p,PW[r])){const D=day();D.pw=(D.pw|0)+1;soon();console.log('wrong password ('+(r==='c'?'creator':'admin')+')');await nap(400);return json(res,403,{e:'wrong'});}
 PURSE.get(mine).n++;PURSE.get('pw all').n++;/* a right one costs nothing */
 const e=Date.now()+(r==='a'?30*864e5:12*36e5);return json(res,200,{t:seal({r,e,v:ver(r)}),e});}

/* ---- how much this server has sent this month ----
   The free plan stops the site when 5 GB are used up (that happened on 25 December 2026). Counted here, so the creator hears of it in time */
const LINES=new Set();let sent=0;server.on('connection',s=>{s.cnt=0;LINES.add(s);s.on('close',()=>{sent+=s.bytesWritten-s.cnt;LINES.delete(s);});});
function traffic(){for(const s of LINES){const b=s.bytesWritten;sent+=b-s.cnt;s.cnt=b;}const m=dayOf(Date.now()).slice(0,7);if(!DB.tr||DB.tr.m!==m)DB.tr={m,b:0};if(sent){DB.tr.b+=sent;sent=0;soon();}return {b:DB.tr.b,of:5e9};}
setInterval(traffic,60000).unref();
/* ---- numbers per day ---- */
const dayOf=t=>new Date(t+288e5).toISOString().slice(0,10);   // the day in Taiwan
function day(){const d=dayOf(Date.now()),A=DB.d||(DB.d={});if(!A[d]){A[d]={v:0,n:0,ph:0,m:0,o:0,s:0,md:{},mp:{},g:{}};DB.v={};for(const k of Object.keys(A).sort().slice(0,-60))delete A[k];}if(!DB.v)DB.v={};return A[d];}
const tag=v=>typeof v==='string'&&/^[a-z0-9]{1,10}$/.test(v)?v:'',tally=(o,k)=>{if(k&&(Object.prototype.hasOwnProperty.call(o,k)||Object.keys(o).length<24))o[k]=(o[k]|0)+1;};
/* who has the game open: every page says hello when it opens and every four minutes after that */
const SEEN=new Map();
async function hello(req,res){if(!turn('hi '+ipOf(req),1,150))return json(res,429,{e:'slow'});
 const b=await body(req,6000),w=await who(b);if(!w)return json(res,400,{e:'id'});const out={me:hid(w.id),ban:null},now=Date.now();if(b.adm!==undefined)out.adm=may(b.adm,'a');
 const bn=may(b.dk,'c')?null:banOf(w);if(bn){if(w.dev&&w.dev!==w.id&&!DB.x[w.dev]){DB.x[w.dev]={...bn,of:w.id};dirty=true;}SEEN.delete(w.id);out.ban={u:bn.u,w:bn.w,g:w.id===w.dev?0:1};return json(res,200,out);}
 if(may(b.dk,'c'))out.tr=traffic();const old=DB.p[w.id];if(!old&&!turn('new '+ipOf(req),.05,80))return json(res,200,out);
 if(old&&(!old.f||old.f<Date.UTC(2026,11,25,16)))out.vet=1;/* was here before the server stood still */
 const r=rec(w.id),phone=b.dv==='phone',D=day(),h=hid(w.id).slice(0,8);r.n=clean(b.n,12)||(old&&old.n)||'玩家';r.at=now;mine(r,w);
 if(!Object.prototype.hasOwnProperty.call(DB.v,h)&&Object.keys(DB.v).length<5000){DB.v[h]=1;D.v++;if(phone)D.ph++;if(!old)D.n++;}
 SEEN.set(w.id,{t:now,dv:phone?'phone':'pc',md:tag(b.md),mp:tag(b.mp)});soon();return json(res,200,out);}
/* the devices an account was used on (a ban counts for them too) */
function mine(r,w){if(w.dev&&w.id!==w.dev&&!(r.d||[]).includes(w.dev))r.d=[...(r.d||[]),w.dev].slice(-5);}

/* ---- bans ----
   x: id -> {u: until (0 = for good), w: why, at, n: name, of: the account this device belongs to}. Somebody who is signed in is judged by their
   account alone, so others who share the computer can still play with their own */
function banOf(w){const X=DB.x||(DB.x={}),b=X[w.id];if(!b)return null;if(b.u&&b.u<Date.now()){lift(w.id);return null;}return b;}
function lift(id){const X=DB.x||{};delete X[id];for(const k of Object.keys(X))if(X[k].of===id)delete X[k];dirty=true;}
function ban(id,days,why,name){const X=DB.x||(DB.x={}),r=DB.p[id]||{},now=Date.now(),q={u:days?now+days*864e5:0,w:why,at:now,n:name||r.n||'玩家'},ids=[id,...(r.d||[])];X[id]=q;for(const d of r.d||[])X[d]={...q,of:id};
 dirty=true;for(const i of ids)SEEN.delete(i);for(const s of [...SOCKS])if(s.who&&ids.includes(s.who.id)){send(s,{t:'error',m:'ban',u:q.u,w:q.w});leave(s);}}

/* ---- the creator's desk ---- */
function desk(){const now=Date.now(),all=Object.values(DB.p),name=id=>(DB.p[id]||{}).n||'玩家';day();
 return {at:now,today:dayOf(now),
  on:[...SEEN].filter(([,q])=>now-q.t<36e4).sort((a,b)=>b[1].t-a[1].t).slice(0,200).map(([id,q])=>({h:hid(id),n:name(id),g:id[0]==='g'?1:0,dv:q.dv,md:q.md,mp:q.mp,t:q.t})),
  rooms:[...rooms.values()].slice(0,100).map(r=>({c:r.code,at:r.at,k:r.n||r.peers.size,p:[...r.peers.values()].map(q=>({h:q.who?hid(q.who.id):'',n:q.nm||'玩家',host:q.pid===0?1:0}))})),
  days:Object.entries(DB.d).sort((a,b)=>a[0]<b[0]?-1:1).slice(-30).map(([d,v])=>({d,...v})),
  tot:{all:all.length,played:all.filter(r=>r.m>0).length,m:all.reduce((a,r)=>a+(r.m|0),0)},
  bans:Object.entries(DB.x||{}).filter(([,b])=>!b.of&&!(b.u&&b.u<now)).sort((a,b)=>b[1].at-a[1].at).map(([id,b])=>({h:hid(id),n:b.n,g:id[0]==='g'?1:0,u:b.u,w:b.w,at:b.at})),
  sys:{tr:traffic(),up:Math.round(process.uptime()),db:UP?'upstash':'disk',ok:SAVED.ok,at:SAVED.at,kb:SAVED.kb||Math.ceil(JSON.stringify(DB).length/1024)}};}
function players(q){q=String(q||'').trim().toLowerCase().slice(0,20);const now=Date.now(),X=DB.x||{};
 return Object.entries(DB.p).filter(([id,r])=>!q||String(r.n).toLowerCase().includes(q)||hid(id).startsWith(q)).sort((a,b)=>(b[1].at||0)-(a[1].at||0)).slice(0,100)
  .map(([id,r])=>{const b=X[id],s=SEEN.get(id);return {h:hid(id),n:r.n,t:r.t||'',g:id[0]==='g'?1:0,k:r.k|0,w:r.w|0,m:r.m|0,hi:r.hi|0,sh:r.sh|0,at:r.at||0,f:r.f||0,on:s&&now-s.t<36e4?1:0,b:b&&!(b.u&&b.u<now)?{u:b.u,w:b.w}:null};});}
async function deskApi(req,res,u){
 if(!turn('desk '+ipOf(req),3,80))return json(res,429,{e:'slow'});const t=/^Bearer (\S+)$/.exec(req.headers.authorization||'');if(!t||!may(t[1],'c'))return json(res,401,{e:'pass'});
 if(u==='/api/desk'&&req.method==='GET')return json(res,200,desk());
 if(u==='/api/desk/players'&&req.method==='POST')return json(res,200,{p:players((await body(req,2000)).q)});
 if(u==='/api/desk/ban'&&req.method==='POST'){const b=await body(req,2000),id=typeof b.h==='string'?idOf(b.h):null;if(!id)return json(res,404,{e:'id'});
  if(b.off)lift(id);else ban(id,Math.min(3650,Math.max(0,b.d|0)),clean(b.w,60),clean(b.n,12));return json(res,200,{ok:1});}
 return json(res,404,{e:'no'});}

let BC=null;/* the same answer for two seconds: every open board asks every five */
function boards(){if(BC&&Date.now()-BC.at<2000)return BC;
 const now=Date.now(),X=DB.x||{},all=Object.entries(DB.p).filter(([id,r])=>r.m>0&&!(X[id]&&!(X[id].u&&X[id].u<now))).map(([id,r])=>({id,n:r.n,t:r.t,k:r.k|0,w:r.w|0,m:r.m|0,hi:r.hi|0,sh:r.sh|0,at:r.at||0}));
 const pick=(arr,f,v)=>arr.filter(f).sort((a,b)=>v(b)-v(a)||b.at-a.at).slice(0,30).map(r=>({id:hid(r.id),n:r.n,t:r.t,v:+v(r).toFixed(3),m:r.m}));
 return BC={elim:pick(all,r=>r.k>0,r=>r.k),win:pick(all,r=>r.w>0,r=>r.w),acc:pick(all,r=>r.sh>=150,r=>r.hi/r.sh),n:all.length,at:now};
}
async function api(req,res,u){
 try{
  if(u==='/api/config')return json(res,200,{gid:GID,pw:PW.a?1:0});
  if(!(await ready()))return json(res,503,{e:'load'});
  if(u==='/api/hi'&&req.method==='POST')return await hello(req,res);
  if(u==='/api/pass'&&req.method==='POST')return await pass(req,res);
  if(u==='/api/desk'||u.startsWith('/api/desk/'))return await deskApi(req,res,u);
  if(u==='/api/lb'&&req.method==='GET')return json(res,200,boards());
  if(u==='/api/lb'&&req.method==='POST'){const b=await body(req,6000),q=await who(b);if(!q)return json(res,400,{e:'id'});
   const id=q.id,bn=may(b.dk,'c')?null:banOf(q);if(bn)return json(res,403,{e:'ban',ban:{u:bn.u,w:bn.w,g:id===q.dev?0:1}});
   const now=Date.now();if(now-(LAST.get(id)||0)<30000||!turn('lb '+ipOf(req),.2,40))return json(res,429,{e:'slow'});LAST.set(id,now);
   const D=day(),r=rec(id);D.m++;if(b.on)D.o++;D.s+=Math.min(1800,Math.max(0,b.s|0));tally(D.md,tag(b.md));tally(D.mp,tag(b.mp));tally(D.g,tag(b.g));
   r.n=clean(b.n,12)||'玩家';r.t=clean(b.t,8);r.at=now;mine(r,q);
   if(!b.nb){/* a friendly match only counts as played */
    const k=Math.min(60,Math.max(0,b.k|0)),hi=Math.min(400,Math.max(0,b.hi|0)),sh=Math.min(600,Math.max(hi,b.sh|0)),w=b.w?1:0;r.k+=k;r.w+=w;r.m++;r.hi+=hi;r.sh+=sh;}
   dirty=true;return json(res,200,{ok:1,me:hid(id)});}
  if(u==='/api/save'&&req.method==='POST'){const b=await body(req);const g=await google(b.token);if(!g)return json(res,401,{e:'auth'});
   if(b.save&&typeof b.save==='object'){if(JSON.stringify(b.save).length>40000)return json(res,413,{e:'big'});DB.s[g.sub]={save:b.save,at:Date.now()};dirty=true;return json(res,200,{ok:1,s:stay(g)});}
   const s=DB.s[g.sub];return json(res,200,{save:s?s.save:null,at:s?s.at:0,name:g.name,s:stay(g)});}
  /* the shared bot brain: every finished match on the site teaches it a little (see src/brain.js) */
  const bk={'':'b',forest:'b_forest',snow:'b_snow',shop:'b_shop'}[(/[?&]m=([a-z]*)/.exec(req.url)||[,''])[1]]||'b';/* one brain per map */
  if(u==='/api/brain'&&req.method==='GET')return json(res,200,DB[bk]||{n:0});
  if(u==='/api/brain'&&req.method==='POST'){const b=await body(req,30000);
   const k='b:'+ipOf(req),now=Date.now();
   if(now-(LAST.get(k)||0)<45000)return json(res,429,DB[bk]||{n:0});LAST.set(k,now);
   const arr=a=>Array.isArray(a)&&a.length===BN&&a.every(v=>typeof v==='number'&&v>=0&&v<=1)?a:null;
   const occ=arr(b.occ);if(!occ)return json(res,400,{e:'brain'});const kill=arr(b.kill),death=arr(b.death),st=b.st||{};
   const B=DB[bk]||(DB[bk]={n:0,occ:new Array(BN).fill(0),kill:new Array(BN).fill(0),death:new Array(BN).fill(0),st:{push:22,hold:3,crouch:.35}});
   const a=Math.max(.04,1/(B.n+1)),fold=(X,x)=>{if(x)for(let i=0;i<BN;i++)X[i]=+(X[i]*(1-a)+x[i]*a).toFixed(5);};
   fold(B.occ,occ);fold(B.kill,kill);fold(B.death,death);
   const num=(v,lo,hi,d)=>typeof v==='number'&&isFinite(v)?Math.min(hi,Math.max(lo,v)):d;
   B.st.push=+(B.st.push*(1-a)+num(st.push,3,60,B.st.push)*a).toFixed(3);B.st.hold=+(B.st.hold*(1-a)+num(st.hold,.3,15,B.st.hold)*a).toFixed(3);
   B.st.crouch=+(B.st.crouch*(1-a)+num(st.crouch,0,1,B.st.crouch)*a).toFixed(3);B.n++;dirty=true;
   return json(res,200,B);}
  json(res,404,{e:'no'});
 }catch(e){json(res,400,{e:'bad'});}
}

/* ---- minimal RFC 6455 ---- */
function frame(str){
 const p=Buffer.from(str),n=p.length;let h;
 if(n<126)h=Buffer.from([0x81,n]);
 else if(n<65536){h=Buffer.alloc(4);h[0]=0x81;h[1]=126;h.writeUInt16BE(n,2);}
 else{h=Buffer.alloc(10);h[0]=0x81;h[1]=127;h.writeBigUInt64BE(BigInt(n),2);}
 return Buffer.concat([h,p]);
}
function send(s,o){if(s&&!s.destroyed&&s.writable)try{s.write(frame(JSON.stringify(o)));}catch(e){}}
function parse(sock,chunk){
 sock.buf=sock.buf?Buffer.concat([sock.buf,chunk]):chunk;
 for(;;){
  const b=sock.buf;if(b.length<2)return;
  const op=b[0]&15;let len=b[1]&127,off=2;
  if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);off=4;}
  else if(len===127){if(b.length<10)return;len=Number(b.readBigUInt64BE(2));off=10;}
  const masked=(b[1]&128)!==0;if(masked)off+=4;
  if(len>65536||op>7&&len>125){sock.destroy();return;}/* nothing the game sends is that long */
  if(b.length<off+len)return;
  let pl=Buffer.from(b.subarray(off,off+len));
  if(masked){const m=b.subarray(off-4,off);for(let i=0;i<pl.length;i++)pl[i]^=m[i&3];}
  sock.buf=b.subarray(off+len);
  if(op===8){sock.destroy();return;}
  if(op===9){sock.write(Buffer.concat([Buffer.from([0x8a,pl.length]),pl]));continue;}
  if(op===1)handle(sock,pl.toString('utf8'));
 }
}
function code(){const A='ABCDEFGHJKLMNPQRSTUVWXYZ';let c;do{c='';for(let i=0;i<4;i++)c+=A[(Math.random()*A.length)|0];}while(rooms.has(c));return c;}
function leave(sock){
 const r=sock.room;if(!r)return;sock.room=null;
 r.peers.delete(sock.pid);
 if(sock.pid===0){for(const s of r.peers.values()){send(s,{t:'closed'});s.room=null;}rooms.delete(r.code);}
 else for(const s of r.peers.values())send(s,{t:'peer-',id:sock.pid});
}
async function enter(sock,m){
 const w=await ready()?await who(m):null,b=w&&!may(m.dk,'c')?banOf(w):null;if(sock.destroyed)return;if(b)return send(sock,{t:'error',m:'ban',u:b.u,w:b.w});sock.who=w;sock.nm=clean(m.n,12)||'玩家';
 if(m.t==='create'){
  if(rooms.size>=600&&!sock.room)return send(sock,{t:'error',m:'busy'});
  const wish=/^[A-Z]{4}$/.test(m.code||'')?m.code:'';if(wish&&rooms.has(wish)&&rooms.get(wish)!==sock.room)return send(sock,{t:'error',m:'taken'});/* the host's browser has chosen the code already */
  leave(sock);const c=wish||code(),r={code:c,peers:new Map(),at:Date.now()};rooms.set(c,r);
  sock.room=r;sock.pid=0;r.peers.set(0,sock);send(sock,{t:'created',code:c,id:0});return;
 }
 leave(sock);const r=rooms.get(String(m.code||'').slice(0,8).toUpperCase());
 if(!r)return send(sock,{t:'error',m:'no_room'});
 let id=-1;for(let i=1;i<MAX;i++)if(!r.peers.has(i)){id=i;break;}
 if(id<0)return send(sock,{t:'error',m:'full'});
 sock.room=r;sock.pid=id;r.peers.set(id,sock);
 send(sock,{t:'joined',code:r.code,id,peers:[...r.peers.keys()]});
 for(const s of r.peers.values())if(s!==sock)send(s,{t:'peer+',id});
}
function handle(sock,txt){
 /* the game sends about 30 messages a second; someone who floods is not passed on, and after a while cut off */
 const now=Date.now();sock.pn=Math.min(130,(sock.pn==null?130:sock.pn)+(now-(sock.pt||now))/1000*130);sock.pt=now;sock.by=Math.min(9e5,(sock.by==null?9e5:sock.by)+(now-(sock.bt||now))/1000*3e5)-txt.length;sock.bt=now;
 if(--sock.pn<0||sock.by<0){if(sock.pn<-1500||sock.by<-4e6)sock.destroy();return;}
 let m;try{m=JSON.parse(txt);}catch(e){return;}
 if(!m||typeof m!=='object')return;
 if(m.t==='ping'){send(sock,{t:'pong'});return;}
 if(m.t==='create'||m.t==='join'){const n=Date.now();if(n-(sock.jt||0)<700)return send(sock,{t:'error',m:'slow'});sock.jt=n;enter(sock,m).catch(e=>console.log('enter',e.message));return;}
 if(m.t==='n'&&sock.room&&sock.pid===0){sock.room.n=Math.max(1,Math.min(MAX,m.n|0));return;}/* how many are in the room, those on direct lines too */
 if(m.t==='msg'&&sock.room&&m.d&&typeof m.d==='object'){
  const r=sock.room,o={t:'msg',from:sock.pid,d:m.d};
  if(m.to==='all'){for(const s of r.peers.values())if(s!==sock)send(s,o);}
  else{const s=r.peers.get(m.to==='host'?0:+m.to);if(s)send(s,o);}
 }
}
const SOCKS=new Set(),BYIP=new Map();
/* the page says something every 15 seconds (once a minute in a hidden tab): a line that has been silent for two and a half minutes is dead */
setInterval(()=>{const now=Date.now();for(const s of SOCKS)if(now-s.seen>150000)s.destroy();},20000).unref();
server.on('upgrade',(req,sock)=>{
 sock.on('error',()=>{try{sock.destroy();}catch(e){}});
 const k=req.headers['sec-websocket-key'],ip=ipOf(req);if(!k||SOCKS.size>=1500||(BYIP.get(ip)||0)>=80||!turn('ws '+ip,1,45)){sock.destroy();return;}
 SOCKS.add(sock);BYIP.set(ip,(BYIP.get(ip)||0)+1);sock.seen=Date.now();
 const acc=crypto.createHash('sha1').update(k+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+acc+'\r\n\r\n');
 sock.setNoDelay(true);sock.room=null;
 sock.on('data',c=>{sock.seen=Date.now();try{parse(sock,c);}catch(e){console.log('message',e.message);sock.destroy();}});
 sock.on('close',()=>{SOCKS.delete(sock);const n=(BYIP.get(ip)||1)-1;if(n>0)BYIP.set(ip,n);else BYIP.delete(ip);leave(sock);});
});
server.listen(PORT,()=>console.log('Paint Storm server on http://localhost:'+PORT));
