/* Paint Storm - game site + friends room server. Zero dependencies (Node 18+).
   - serves the game (index.html, style.css, src/, assets/) from the same folder, so the page and the rooms share one address
   - WebSocket relay with rooms: one host (id 0) + up to 9 friends. The host's browser runs the match; this server only passes messages.
   Run:  node server.js        (PORT env var is honoured, default 8080) */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=+process.env.PORT||8080,MAX=10,ROOT=__dirname;
const rooms=new Map();   // code -> {code, peers: Map(id -> sock)}
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
 '.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.mp4':'video/mp4','.mp3':'audio/mpeg','.wav':'audio/wav',
 '.svg':'image/svg+xml','.ico':'image/x-icon','.glb':'model/gltf-binary','.bin':'application/octet-stream','.txt':'text/plain; charset=utf-8'};
const PRIVATE=/^(server\.js|package(-lock)?\.json|node_modules|\.git)/;

const server=http.createServer((req,res)=>{
 let u;try{u=decodeURIComponent(new URL(req.url,'http://x').pathname);}catch(e){res.writeHead(400);return res.end();}
 if(u==='/health'){res.writeHead(200,{'content-type':'text/plain'});return res.end('ok '+rooms.size+' rooms');}
 if(u.endsWith('/'))u+='index.html';
 const rel=path.normalize(u).replace(/^([/\\])+/,'');
 const f=path.join(ROOT,rel);
 if(!f.startsWith(ROOT+path.sep)||PRIVATE.test(rel)){res.writeHead(404);return res.end('not found');}
 fs.stat(f,(e,st)=>{
  if(e||!st.isFile()){res.writeHead(404);return res.end('not found');}
  const ext=path.extname(f).toLowerCase(),html=ext==='.html';
  /* the page itself is always fresh; code and models may be cached briefly, so a new version shows up within minutes */
  res.writeHead(200,{'content-type':TYPES[ext]||'application/octet-stream','content-length':st.size,'cache-control':html?'no-cache':(rel.startsWith('assets')?'public, max-age=3600':'public, max-age=300')});
  if(req.method==='HEAD')return res.end();
  fs.createReadStream(f).pipe(res);
 });
});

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
  if(len>1<<20){sock.destroy();return;}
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
 let m;try{m=JSON.parse(txt);}catch(e){return;}
 if(m.t==='ping'){send(sock,{t:'pong'});return;}
 if(m.t==='create'){
  leave(sock);const c=code(),r={code:c,peers:new Map()};rooms.set(c,r);
  sock.room=r;sock.pid=0;r.peers.set(0,sock);send(sock,{t:'created',code:c,id:0});return;
 }
 if(m.t==='join'){
  leave(sock);const r=rooms.get(String(m.code||'').toUpperCase());
  if(!r)return send(sock,{t:'error',m:'no_room'});
  let id=-1;for(let i=1;i<MAX;i++)if(!r.peers.has(i)){id=i;break;}
  if(id<0)return send(sock,{t:'error',m:'full'});
  sock.room=r;sock.pid=id;r.peers.set(id,sock);
  send(sock,{t:'joined',code:r.code,id,peers:[...r.peers.keys()]});
  for(const s of r.peers.values())if(s!==sock)send(s,{t:'peer+',id});
  return;
 }
 if(m.t==='msg'&&sock.room){
  const r=sock.room,o={t:'msg',from:sock.pid,d:m.d};
  if(m.to==='all'){for(const s of r.peers.values())if(s!==sock)send(s,o);}
  else{const s=r.peers.get(m.to==='host'?0:+m.to);if(s)send(s,o);}
 }
}
server.on('upgrade',(req,sock)=>{
 const k=req.headers['sec-websocket-key'];if(!k){sock.destroy();return;}
 const acc=crypto.createHash('sha1').update(k+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
 sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+acc+'\r\n\r\n');
 sock.setNoDelay(true);sock.room=null;
 sock.on('data',c=>parse(sock,c));
 sock.on('close',()=>leave(sock));sock.on('error',()=>{try{sock.destroy();}catch(e){}});
});
server.listen(PORT,()=>console.log('Paint Storm server on http://localhost:'+PORT));
