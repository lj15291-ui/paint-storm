/* Paint Storm - friends room server. Zero dependencies (Node 18+).
   - serves paintball.html from the same folder (so the page and the websocket share one address)
   - WebSocket relay with rooms: one host (id 0) + up to 4 friends. The host's browser runs the match; this server only relays messages.
   Run:  node server.js        (PORT env var is honoured, default 8080) */
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const PORT=+process.env.PORT||8080,MAX=5;
const rooms=new Map();   // code -> {code, peers: Map(id -> sock)}

const server=http.createServer((req,res)=>{
 if(req.url==='/health'){res.writeHead(200,{'content-type':'text/plain'});return res.end('ok '+rooms.size+' rooms');}
 const f=path.join(__dirname,require('fs').existsSync(path.join(__dirname,'index.html'))?'index.html':'paintball.html');
 fs.readFile(f,(e,d)=>{
  if(e){res.writeHead(404);return res.end('paintball.html not found next to server.js');}
  res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache'});res.end(d);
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
