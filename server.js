/* Paint Storm - game site + friends room server. Zero dependencies (Node 18+).
   - serves the game (index.html, style.css, src/, assets/) from the same folder, so the page and the rooms share one address
   - WebSocket relay with rooms: one host (id 0) + up to 9 friends. The host's browser runs the match; this server only passes messages.
   Run:  node server.js        (PORT env var is honoured, default 8080) */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=+process.env.PORT||8080,MAX=10,ROOT=__dirname;
const rooms=new Map();   // code -> {code, peers: Map(id -> sock)}
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav',
 '.svg':'image/svg+xml','.ico':'image/x-icon','.glb':'model/gltf-binary','.bin':'application/octet-stream','.txt':'text/plain; charset=utf-8'};
const PRIVATE=/^(server\.js|package(-lock)?\.json|node_modules|\.git|data)/;

/* one odd request or message must never take the whole site down for everybody */
process.on('uncaughtException',e=>console.log('caught',e&&e.stack||e));process.on('unhandledRejection',e=>console.log('caught',e&&e.stack||e));
/* how often something may happen: a purse of `cap` turns that fills up again by `rate` a second */
const PURSE=new Map();
function turn(key,rate,cap){const now=Date.now();let b=PURSE.get(key);if(!b)PURSE.set(key,b={n:cap,t:now});b.n=Math.min(cap,b.n+(now-b.t)/1000*rate);b.t=now;if(b.n<1)return false;b.n--;return true;}
setInterval(()=>{const now=Date.now();for(const [k,b] of PURSE)if(now-b.t>6e5)PURSE.delete(k);for(const [k,t] of LAST)if(now-t>6e5)LAST.delete(k);},3e5).unref();
/* a whole class can sit behind one address, so the limits by address are generous */
const ipOf=req=>String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim().slice(0,64);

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
 fs.stat(f,(e,st)=>{
  if(e||!st.isFile()){res.writeHead(404);return res.end('not found');}
  const ext=path.extname(f).toLowerCase(),html=ext==='.html';
  /* the page itself is always fresh; code and models may be cached briefly, so a new version shows up within minutes */
  /* films are asked for piece by piece (Safari plays nothing else) */
  const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
  if(m&&(m[1]||m[2])&&/^\.(mp4|webm|mp3|wav)$/.test(ext)){let a=m[1]?+m[1]:Math.max(0,st.size-+m[2]),b=m[1]&&m[2]?Math.min(+m[2],st.size-1):st.size-1;if(a>b||a>=st.size){res.writeHead(416,{'content-range':'bytes */'+st.size});return res.end();}
   res.writeHead(206,{'content-type':TYPES[ext],'content-length':b-a+1,'content-range':`bytes ${a}-${b}/${st.size}`,'accept-ranges':'bytes','cache-control':'public, max-age=3600'});if(req.method==='HEAD')return res.end();return pour(fs.createReadStream(f,{start:a,end:b}),res);}
  res.writeHead(200,{'content-type':TYPES[ext]||'application/octet-stream','content-length':st.size,'cache-control':html?'no-cache':(rel.startsWith('assets')?'public, max-age=3600':'public, max-age=300')});
  if(req.method==='HEAD')return res.end();
  pour(fs.createReadStream(f),res);
 });
});
function pour(st,res){st.on('error',()=>res.destroy());res.on('close',()=>st.destroy());st.pipe(res);}

/* ---- leaderboards, Google sign-in and cloud saves ----
   Kept in one JSON store: on this server's disk (data/store.json), or, if UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN
   are set, in an Upstash Redis database (survives redeploys and restarts; the disk copy does not on Render's free plan).
   GOOGLE_CLIENT_ID turns on "sign in with Google". */
const DATA=path.join(ROOT,'data'),STORE=path.join(DATA,'store.json');
const UP=(process.env.UPSTASH_REDIS_REST_URL||'').trim().replace(/^"|"$/g,'').replace(/\/+$/,''),UPT=(process.env.UPSTASH_REDIS_REST_TOKEN||'').trim().replace(/^"|"$/g,''),GID=(process.env.GOOGLE_CLIENT_ID||'').trim();
let DB={p:{},s:{}};let dirty=false,loaded=false;   // p: player id -> record, s: google id -> save
// Writes made before the stored copy has loaded are merged into it, and nothing is written back until a load has
// succeeded, so a bad token or a network hiccup at start-up can never wipe the saved data.
async function dbLoad(){
 try{let got=null;
  if(UP){const r=await fetch(UP+'/get/ps_store',{headers:{Authorization:'Bearer '+UPT}});const j=await r.json();
   if(!r.ok||j.error)throw new Error('upstash '+r.status+' '+(j.error||''));if(j.result)got=JSON.parse(j.result);}
  else if(fs.existsSync(STORE))got=JSON.parse(fs.readFileSync(STORE,'utf8'));
  if(got){got.p=got.p||{};got.s=got.s||{};Object.assign(got.p,DB.p);Object.assign(got.s,DB.s);for(const k of ['b','b_forest','b_snow'])if(DB[k]&&!got[k])got[k]=DB[k];DB=got;}
  loaded=true;console.log('store loaded from',UP?'upstash':'disk',Object.keys(DB.p).length,'players');
 }catch(e){console.log('store load failed, retrying in 10 s:',e.message);setTimeout(dbLoad,10000);}
 DB.p=DB.p||{};DB.s=DB.s||{};
}
async function dbSave(){if(!dirty||!loaded)return;dirty=false;const txt=JSON.stringify(DB);
 try{if(UP){const r=await fetch(UP+'/set/ps_store',{method:'POST',headers:{Authorization:'Bearer '+UPT},body:txt});if(!r.ok)throw new Error('upstash '+r.status);}
  else{fs.mkdirSync(DATA,{recursive:true});fs.writeFileSync(STORE+'.tmp',txt);fs.renameSync(STORE+'.tmp',STORE);}}catch(e){console.log('store save failed',e.message);dirty=true;}}
dbLoad();setInterval(dbSave,15000);process.on('SIGTERM',()=>{dbSave().finally(()=>process.exit(0));});
function body(req,max=200000){return new Promise((ok,no)=>{let n=0,b=[];req.on('data',c=>{n+=c.length;if(n>max){no(new Error('big'));req.destroy();}else b.push(c);});req.on('end',()=>{try{ok(JSON.parse(Buffer.concat(b).toString('utf8')||'{}'));}catch(e){no(e);}});req.on('error',no);});}
function json(res,code,o){res.writeHead(code,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(o));}
const TOK=new Map();   // Google ID token -> {sub,name,exp}
async function google(token){
 if(!GID||!token||typeof token!=='string')return null;const c=TOK.get(token);if(c&&c.exp>Date.now()/1000)return c;
 try{const r=await fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(token));if(!r.ok)return null;const j=await r.json();
  if(j.aud!==GID||!j.sub||+j.exp<Date.now()/1000)return null;const v={sub:j.sub,name:j.given_name||j.name||'',exp:+j.exp};TOK.set(token,v);if(TOK.size>2000)TOK.clear();return v;}catch(e){return null;}
}
const clean=(s,n)=>String(s||'').replace(/[\u0000-\u001f<>]/g,'').trim().slice(0,n);
const LAST=new Map();const BN=180;/* the brain's 4 m grid: 12 x 15 cells */  // id -> last submit time (one result per 15 s)
/* the store keeps at most 4000 players: when it is full, those who played once long ago make room */
function room(){const K=Object.keys(DB.p);if(K.length<4000)return;K.sort((a,b)=>{const x=DB.p[a],y=DB.p[b];return (x.m>2)-(y.m>2)||(x.at||0)-(y.at||0);});for(const k of K.slice(0,400))delete DB.p[k];}
function boards(){
 const all=Object.entries(DB.p).map(([id,r])=>({id,n:r.n,t:r.t,k:r.k|0,w:r.w|0,m:r.m|0,hi:r.hi|0,sh:r.sh|0,at:r.at||0}));
 const pick=(arr,f,v)=>arr.filter(f).sort((a,b)=>v(b)-v(a)||b.at-a.at).slice(0,30).map(r=>({id:r.id,n:r.n,t:r.t,v:+v(r).toFixed(3),m:r.m}));
 return {elim:pick(all,r=>r.k>0,r=>r.k),win:pick(all,r=>r.w>0,r=>r.w),acc:pick(all,r=>r.sh>=150,r=>r.hi/r.sh),n:all.length,at:Date.now()};
}
async function api(req,res,u){
 try{
  if(u==='/api/config')return json(res,200,{gid:GID});
  if(u==='/api/lb'&&req.method==='GET')return json(res,200,boards());
  if(u==='/api/lb'&&req.method==='POST'){const b=await body(req,4000);
   let id=clean(b.id,40);const g=await google(b.token);if(g)id='g:'+g.sub;
   if(!/^(p:[a-z0-9]{8,32}|g:\d+)$/i.test(id))return json(res,400,{e:'id'});
   const now=Date.now();if(now-(LAST.get(id)||0)<30000||!turn('lb '+ipOf(req),.2,40))return json(res,429,{e:'slow'});LAST.set(id,now);
   if(!DB.p[id])room();
   const k=Math.min(60,Math.max(0,b.k|0)),hi=Math.min(400,Math.max(0,b.hi|0)),sh=Math.min(600,Math.max(hi,b.sh|0)),w=b.w?1:0;
   const r=DB.p[id]||(DB.p[id]={k:0,w:0,m:0,hi:0,sh:0});
   r.n=clean(b.n,12)||'玩家';r.t=clean(b.t,8);r.k+=k;r.w+=w;r.m++;r.hi+=hi;r.sh+=sh;r.at=now;dirty=true;
   return json(res,200,{ok:1,me:id});}
  if(u==='/api/save'&&req.method==='POST'){const b=await body(req);const g=await google(b.token);if(!g)return json(res,401,{e:'auth'});
   if(b.save&&typeof b.save==='object'){if(JSON.stringify(b.save).length>40000)return json(res,413,{e:'big'});DB.s[g.sub]={save:b.save,at:Date.now()};dirty=true;return json(res,200,{ok:1});}
   const s=DB.s[g.sub];return json(res,200,{save:s?s.save:null,at:s?s.at:0,name:g.name});}
  /* the shared bot brain: every finished match on the site teaches it a little (see src/brain.js) */
  const bk={'':'b',forest:'b_forest',snow:'b_snow'}[(/[?&]m=([a-z]*)/.exec(req.url)||[,''])[1]]||'b';/* one brain per map */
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
function handle(sock,txt){
 /* the game sends about 30 messages a second; someone who floods is not passed on, and after a while cut off */
 const now=Date.now();sock.pn=Math.min(130,(sock.pn==null?130:sock.pn)+(now-(sock.pt||now))/1000*130);sock.pt=now;sock.by=Math.min(9e5,(sock.by==null?9e5:sock.by)+(now-(sock.bt||now))/1000*3e5)-txt.length;sock.bt=now;
 if(--sock.pn<0||sock.by<0){if(sock.pn<-1500||sock.by<-4e6)sock.destroy();return;}
 let m;try{m=JSON.parse(txt);}catch(e){return;}
 if(!m||typeof m!=='object')return;
 if(m.t==='ping'){send(sock,{t:'pong'});return;}
 if(m.t==='create'||m.t==='join'){const n=Date.now();if(n-(sock.jt||0)<700)return send(sock,{t:'error',m:'slow'});sock.jt=n;}
 if(m.t==='create'){
  if(rooms.size>=600&&!sock.room)return send(sock,{t:'error',m:'busy'});
  leave(sock);const c=code(),r={code:c,peers:new Map()};rooms.set(c,r);
  sock.room=r;sock.pid=0;r.peers.set(0,sock);send(sock,{t:'created',code:c,id:0});return;
 }
 if(m.t==='join'){
  leave(sock);const r=rooms.get(String(m.code||'').slice(0,8).toUpperCase());
  if(!r)return send(sock,{t:'error',m:'no_room'});
  let id=-1;for(let i=1;i<MAX;i++)if(!r.peers.has(i)){id=i;break;}
  if(id<0)return send(sock,{t:'error',m:'full'});
  sock.room=r;sock.pid=id;r.peers.set(id,sock);
  send(sock,{t:'joined',code:r.code,id,peers:[...r.peers.keys()]});
  for(const s of r.peers.values())if(s!==sock)send(s,{t:'peer+',id});
  return;
 }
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
