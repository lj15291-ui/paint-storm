/* rooms without a server of our own. The host's browser is the middle of the room: every friend has a direct line to it (WebRTC), and the match
   travels on those lines only. To find each other the two browsers need an introduction, a few short messages once: a free public
   introducer does that. The game's own server is the second way: it can introduce too, and where a network lets no direct line
   through, it carries the messages itself.
   To net.js a room looks like the old connection: send(obj), close(), onmessage({obj}), onclose(). */
const HOSTS={app:'paint-storm-v1-'},rid=n=>{const A='abcdefghijkmnpqrstuvwxyz23456789',b=crypto.getRandomValues(new Uint8Array(n));let s='';for(const v of b)s+=A[v&31];return s;};
export const P2P={intro:'wss://0.peerjs.com/peerjs?key=peerjs',ice:[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}],relay:null,force:'',how:'',log:[]};
const L=(...a)=>{P2P.log.push(a.join(' '));if(P2P.log.length>60)P2P.log.shift();};
const MAXP=10,wait=(p,ms,e)=>new Promise((ok,no)=>{const t=setTimeout(()=>no(new Error(e||'timeout')),ms);p.then(v=>{clearTimeout(t);ok(v);},x=>{clearTimeout(t);no(x);});});
const err=m=>new Error(m);
const code4=()=>{const A='ABCDEFGHJKLMNPQRSTUVWXYZ',b=crypto.getRandomValues(new Uint8Array(4));let s='';for(const v of b)s+=A[v%24];return s;};
export const canP2P=()=>typeof RTCPeerConnection==='function'&&P2P.force!=='relay';

/* ---------- the introducer ---------- */
/* it speaks the PeerJS way and hangs up on anything else: this is where our short notes are put into its form and back */
const wrap=(k,d,id)=>k==='CANDIDATE'?{candidate:d.c,type:'data',connectionId:id}:{sdp:{type:k==='OFFER'?'offer':'answer',sdp:d.sdp},type:'data',connectionId:id,...(k==='OFFER'?{label:id,reliable:true,serialization:'json'}:{})};
const unwrap=(k,p)=>k==='CANDIDATE'?{c:p.candidate}:{sdp:p.sdp&&p.sdp.sdp};
function intro(id){return new Promise((ok,no)=>{let ws;try{ws=new WebSocket(P2P.intro+'&id='+id+'&token='+rid(10)+'&version=1.5.5');}catch(e){no(e);return;}
 const S={ws,on:null,gone:null,ids:new Map(),send(type,dst,d){let c=S.ids.get(dst);if(!c||type==='OFFER')S.ids.set(dst,c=c&&type!=='OFFER'?c:'dc_'+rid(11));if(ws.readyState===1)ws.send(JSON.stringify({type,payload:wrap(type,d,c),dst}));},close(){clearInterval(S.hb);S.gone=null;try{ws.close();}catch(e){}}};let open=false;
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(x){return;}if(m.type==='OPEN'){open=true;S.hb=setInterval(()=>{if(ws.readyState===1)ws.send('{"type":"HEARTBEAT"}');},5000);ok(S);}else if(m.type==='ID-TAKEN')no(err('taken'));else if(m.type==='ERROR'&&!open)no(err('intro'));else if(S.on&&m.type){const p=m.payload,k=m.type;if(k==='OFFER'||k==='ANSWER'||k==='CANDIDATE'){if(!p||typeof p!=='object'||typeof m.src!=='string')return;if(k==='OFFER'&&typeof p.connectionId==='string'){if(S.ids.size>200)S.ids.clear();S.ids.set(m.src,p.connectionId.slice(0,40));}S.on({type:k,src:m.src,payload:unwrap(k,p)});}else S.on({type:k,src:m.src});}};
 ws.onerror=()=>{if(!open)no(err('intro'));};ws.onclose=()=>{clearInterval(S.hb);if(!open)no(err('intro'));else if(S.gone)S.gone();};});}

/* ---------- one direct line ---------- */
/* line: {send(obj), close(), on(obj), end()} */
function line(pc,dc){const O={kind:'direct',seen:performance.now(),on:null,end:null,dead:false,send(o){O.text(JSON.stringify(o));},
  text(s){if(O.dead||dc.readyState!=='open')return;if(dc.bufferedAmount>1.5e6)return O.stop('stuck');try{dc.send(s);}catch(e){}},
  stop(w){if(O.dead)return;O.dead=true;clearTimeout(O.dt);L('line ended',w);try{dc.close();}catch(e){}setTimeout(()=>{try{pc.close();}catch(e){}},300);const f=O.end;O.end=null;if(f)f(w);},
  close(){O.end=null;if(!O.dead){try{if(dc.readyState==='open')dc.send('{"t":"bye"}');}catch(e){}O.stop('closed');}}};
 dc.onmessage=e=>{O.seen=performance.now();if(typeof e.data!=='string'||e.data.length>65536)return;let m;try{m=JSON.parse(e.data);}catch(x){return;}if(!m||typeof m!=='object')return;if(m.t==='bye')return O.stop('bye');if(m.t==='ping')return;if(O.on)O.on(m);};
 dc.onclose=()=>O.stop('channel');
 pc.addEventListener('connectionstatechange',()=>{const s=pc.connectionState;clearTimeout(O.dt);if(s==='failed'||s==='closed')O.stop(s);else if(s==='disconnected')O.dt=setTimeout(()=>O.stop('lost'),12000);});
 return O;}
const cand=c=>c&&{candidate:c.candidate,sdpMid:c.sdpMid,sdpMLineIndex:c.sdpMLineIndex};
/* the friend rings the host. say(kind,data) goes over whatever introduces them; the answers come in through call.hear */
function ring(say){const pc=new RTCPeerConnection({iceServers:P2P.ice}),dc=pc.createDataChannel('g',{ordered:true}),q=[];let rem=false,ok,no;const done=new Promise((a,b)=>{ok=a;no=b;});done.catch(()=>{});
 const call={done,answered:false,async hear(kind,d){try{if(kind==='ANSWER'){call.answered=true;await pc.setRemoteDescription({type:'answer',sdp:String(d.sdp)});rem=true;for(const c of q.splice(0))await pc.addIceCandidate(c).catch(()=>{});}else if(kind==='CANDIDATE'&&d.c){if(rem)await pc.addIceCandidate(d.c).catch(()=>{});else q.push(d.c);}}catch(e){no(e);}},
  drop(){try{pc.close();}catch(e){}no(err('dropped'));}};
 pc.onicecandidate=e=>{if(e.candidate)say('CANDIDATE',{c:cand(e.candidate)});};pc.addEventListener('connectionstatechange',()=>{L('friend',pc.connectionState);if(pc.connectionState==='failed')no(err('ice'));});
 dc.onopen=()=>ok(line(pc,dc));
 pc.createOffer().then(async o=>{await pc.setLocalDescription(o);say('OFFER',{sdp:o.sdp});}).catch(no);return call;}
/* the host picks up */
function pick(offer,say,onLine){const pc=new RTCPeerConnection({iceServers:P2P.ice}),q=[];let rem=false,up=false;const t=setTimeout(()=>{if(!up)call.drop();},40000);
 const call={pc,async hear(kind,d){if(kind==='CANDIDATE'&&d.c){if(rem)await pc.addIceCandidate(d.c).catch(()=>{});else if(q.length<60)q.push(d.c);}},drop(){clearTimeout(t);if(!up)try{pc.close();}catch(e){}}};
 pc.onicecandidate=e=>{if(e.candidate)say('CANDIDATE',{c:cand(e.candidate)});};
 pc.ondatachannel=e=>{const dc=e.channel,go=()=>{if(up)return;up=true;clearTimeout(t);onLine(line(pc,dc));};if(dc.readyState==='open')go();else dc.onopen=go;};
 (async()=>{await pc.setRemoteDescription({type:'offer',sdp:String(offer.sdp)});rem=true;const a=await pc.createAnswer();await pc.setLocalDescription(a);say('ANSWER',{sdp:a.sdp});for(const c of q.splice(0))await pc.addIceCandidate(c).catch(()=>{});})().catch(x=>{L('pick',x.message);call.drop();});return call;}

/* ---------- the game's own server, as an introducer and as the last way ---------- */
/* first: {t:'create',code} or {t:'join',code}. pipe: say(to,obj) */
function own(first,ms){return wait(new Promise((ok,no)=>{if(!P2P.relay){no(err('none'));return;}let ws;try{ws=new WebSocket(P2P.relay);}catch(e){no(e);return;}
 const S={ws,on:null,gone:null,say(to,o){if(ws.readyState===1)ws.send(JSON.stringify({t:'msg',to,d:o}));},raw(o){if(ws.readyState===1)ws.send(JSON.stringify(o));},close(){clearInterval(S.ka);S.gone=null;S.on=null;try{ws.close();}catch(e){}}};let up=false;S.kill=()=>{if(!up){try{ws.close();}catch(e){}}};own.last=S;
 ws.onopen=()=>ws.send(JSON.stringify(first));
 ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch(x){return;}if(!m||typeof m!=='object')return;
  if(!up&&(m.t==='created'||m.t==='joined')){if(m.t==='created'&&m.code!==first.code){no(err('old'));ws.close();return;}up=true;S.id=m.id;S.ka=setInterval(()=>S.raw({t:'ping'}),15000);ok(S);return;}
  if(!up&&m.t==='error'){const x=err(m.m||'error');x.more=m;no(x);try{ws.close();}catch(q){}return;}
  if(S.on&&m.t!=='pong')S.on(m);};
 ws.onerror=()=>{if(!up)no(err('own'));};ws.onclose=()=>{clearInterval(S.ka);if(!up)no(err('own'));else if(S.gone)S.gone();};}),ms,'own');}
/* a friend reached through the server only */
const pipe=(S,to)=>{const O={kind:'server',seen:performance.now(),on:null,end:null,dead:false,send(o){if(!O.dead)S.say(to,{w:o});},text(s){if(!O.dead&&S.ws.readyState===1)S.ws.send('{"t":"msg","to":'+JSON.stringify(to)+',"d":{"w":'+s+'}}');},stop(w){if(O.dead)return;O.dead=true;const f=O.end;O.end=null;if(f)f(w);},close(){O.end=null;if(!O.dead){O.send({t:'bye'});O.dead=true;}}};return O;};

/* ---------- the host's side ---------- */
export async function openRoom(me,tell){
 const R={readyState:1,onmessage:null,onclose:null,mates:new Map(),code:'',calls:new Map(),pipes:new Map()},emit=o=>{if(R.readyState===1&&R.onmessage)R.onmessage({obj:o});};
 let I=null,own1=null,shut=false;
 const count=()=>{if(own1)own1.raw({t:'n',n:1+R.mates.size});};
 /* a line that says hello becomes a member */
 const greet=ln=>{let id=-1;const t=setTimeout(()=>{if(id<0)ln.close();},15000);
  ln.end=()=>{clearTimeout(t);if(id>0&&R.mates.get(id)===ln){R.mates.delete(id);const s=JSON.stringify({t:'peer-',id});for(const q of R.mates.values())q.text(s);emit({t:'peer-',id});count();}};
  ln.on=m=>{ln.seen=performance.now();
   if(id<0){if(m.t!=='join')return;clearTimeout(t);for(let i=1;i<MAXP;i++)if(!R.mates.has(i)){id=i;break;}
    if(id<0){ln.send({t:'error',m:'full'});setTimeout(()=>ln.close(),400);return;}
    R.mates.set(id,ln);ln.send({t:'joined',code:R.code,id,peers:[0,...R.mates.keys()]});const s=JSON.stringify({t:'peer+',id});for(const [k,q] of R.mates)if(k!==id)q.text(s);emit({t:'peer+',id});count();L('member',id,ln.kind);return;}
   /* the game sends about 30 messages a second; someone who floods is not listened to */
   const n=performance.now();ln.pn=Math.min(130,(ln.pn==null?130:ln.pn)+(n-(ln.pt||n))/1000*130);ln.pt=n;if(--ln.pn<0){if(ln.pn<-1500)ln.stop('flood');return;}
   if(m.t==='bye')return ln.stop('bye');
   if(m.t==='msg'&&m.d&&typeof m.d==='object')emit({t:'msg',from:id,d:m.d});};};
 const callers=(key,kind,d,say)=>{if(kind==='OFFER'){if(R.calls.size>40||typeof d.sdp!=='string'||d.sdp.length>20000)return;const o=R.calls.get(key);if(o)o.drop();R.calls.set(key,pick(d,say,ln=>{R.calls.delete(key);greet(ln);}));setTimeout(()=>R.calls.delete(key),45000);}else{const c=R.calls.get(key);if(c)c.hear(kind,d);}};
 const hearIntro=S=>{S.on=m=>{if(m.src&&m.payload&&typeof m.payload==='object')callers('i'+m.src,m.type,m.payload,(k,d)=>I&&I.send(k,m.src,d));};S.gone=()=>{I=null;let n=0;const again=()=>{if(shut||I)return;intro(HOSTS.app+R.code).then(S2=>{if(shut)return S2.close();I=S2;hearIntro(S2);L('introducer back');},()=>{if(++n<40)setTimeout(again,Math.min(30000,3000*n));});};setTimeout(again,1500);};};
 const hearOwn=S=>{own1=S;S.on=m=>{if(m.t==='peer-'){const p=R.pipes.get(m.id);R.pipes.delete(m.id);if(p)p.stop('gone');return;}
    if(m.t==='error'&&m.m==='ban'){R.close();if(R.onmessage)R.onmessage({obj:m});return;}
    if(m.t!=='msg'||!m.d||typeof m.d!=='object')return;const from=m.from,d=m.d;
    if(d.sig)return callers('o'+from,d.sig,d.p||{},(k,p)=>S.say(from,{sig:k,p}));
    if(d.w&&typeof d.w==='object'){let p=R.pipes.get(from);if(!p||p.dead){if(R.pipes.size>30)return;p=pipe(S,from);R.pipes.set(from,p);greet(p);}p.seen=performance.now();if(p.on)p.on(d.w);}};
   S.gone=()=>{own1=null;for(const p of [...R.pipes.values()])p.stop('server');R.pipes.clear();if(!shut)setTimeout(joinOwn,20000);};count();};
 let tries=0;const joinOwn=()=>{if(shut||own1||tries++>8)return;own({...me,t:'create',code:R.code},75000).then(S=>{if(shut)S.close();else hearOwn(S);},e=>{if(e.more&&e.more.m==='ban'){const m=e.more;R.close();if(R.onmessage)R.onmessage({obj:m});}else L('own server',e.message);});};
 if(canP2P())for(let i=0;i<4&&!I;i++){R.code=code4();try{I=await wait(intro(HOSTS.app+R.code),9000,'intro');hearIntro(I);}catch(e){L('introducer',e.message);if(e.message!=='taken')break;}}
 if(I)joinOwn();
 else{/* no introducer: then the game's own server has to be there */if(tell)tell('own');R.code='';for(let i=0;i<3;i++){const c=code4();try{const S=await own({...me,t:'create',code:c},75000);R.code=c;hearOwn(S);break;}catch(e){if(e.message!=='taken')throw e;}}if(!R.code)throw err('own');}
 const beat=setInterval(()=>{const n=performance.now();for(const q of [...R.mates.values()]){q.text('{"t":"ping"}');if(n-q.seen>80000)q.stop('silent');}},4000);
 const bye=()=>R.close();addEventListener('pagehide',bye);
 R.send=o=>{if(o.t!=='msg')return;const s=JSON.stringify({t:'msg',from:0,d:o.d});if(o.to==='all'){for(const q of R.mates.values())q.text(s);}else{const q=R.mates.get(+o.to);if(q)q.text(s);}};
 R.close=()=>{if(shut)return;shut=true;R.readyState=3;clearInterval(beat);removeEventListener('pagehide',bye);for(const q of [...R.mates.values()]){q.text('{"t":"closed"}');q.close();}for(const c of R.calls.values())c.drop();if(I)I.close();if(own1){const S=own1;setTimeout(()=>S.close(),60);}};
 R.how=()=>({intro:!!I,own:!!own1,lines:[...R.mates].map(([i,q])=>i+':'+q.kind)});
 P2P.room=R;setTimeout(()=>emit({t:'created',code:R.code,id:0}),0);return R;}

/* ---------- the friend's side ---------- */
/* the host is another player, not a server of ours: only the messages a room has, and only numbers where numbers belong */
const pid=v=>Number.isInteger(v)&&v>=0&&v<MAXP;
function clean(m,code){if(m.t==='msg')return m.d&&typeof m.d==='object'?{t:'msg',from:0,d:m.d}:null;if(m.t==='joined')return pid(m.id)&&m.id>0&&Array.isArray(m.peers)?{t:'joined',code,id:m.id,peers:[...new Set(m.peers.filter(pid))]}:null;
 if(m.t==='peer+'||m.t==='peer-')return pid(m.id)?{t:m.t,id:m.id}:null;if(m.t==='error')return {t:'error',m:m.m==='full'?'full':'no_room'};return null;}
export async function joinRoom(code,me,tell){
 let ln=null,why='no_room',met=false,S=null;const id=HOSTS.app+rid(12);
 const tryIntro=async()=>{let call=null;const I=await wait(intro(id),9000,'intro');try{let none;const gone=new Promise((_,no)=>{none=()=>no(err('no_room'));});gone.catch(()=>{});
   call=ring((k,d)=>I.send(k,HOSTS.app+code,d));I.on=m=>{if(m.type==='EXPIRE'){if(!call.answered)none();}else if(m.payload&&typeof m.payload==='object'){met=true;call.hear(m.type,m.payload);}};
   return await wait(Promise.race([call.done,gone]),20000,'ice');}catch(e){if(call)call.drop();throw e;}finally{setTimeout(()=>I.close(),1500);}};
 const tryOwn=async()=>{S=await own({...me,t:'join',code},15000);/* a room that is open there keeps the server awake */
  if(canP2P()){const call=ring((k,p)=>S.say('host',{sig:k,p}));S.on=m=>{if(m.t==='msg'&&m.d&&m.d.sig){met=true;call.hear(m.d.sig,m.d.p||{});}};try{const l=await wait(call.done,met?6000:12000,'ice');const T=S;S=null;setTimeout(()=>T.close(),1500);return l;}catch(e){call.drop();L('direct line',e.message);}}
  const p=pipe(S,'host');const T=S;S.on=m=>{if(m.t==='closed')p.stop('closed');else if(m.t==='msg'&&m.d&&m.d.w){p.seen=performance.now();if(m.d.w.t==='bye')return p.stop('bye');if(p.on)p.on(m.d.w);}};S.gone=()=>p.stop('server');const c=p.close;p.close=()=>{c();setTimeout(()=>T.close(),80);};return p;};
 if(canP2P())try{ln=await tryIntro();}catch(e){L('join',e.message);why=e.message==='no_room'?'no_room':met?'wall':e.message==='ice'?'no_room':'intro';}
 if(!ln){if(tell&&P2P.relay)tell('own');try{ln=await tryOwn();}catch(e){L('own',e.message);const x=err(why==='wall'?'wall':e.more?e.more.m:why==='no_room'?'no_room':'own');x.more=e.more;throw x;}}
 const R={readyState:1,onmessage:null,onclose:null,line:ln,how:()=>({lines:['host:'+ln.kind]})};let beat=0;
 const end=()=>{if(R.readyState!==1)return;R.readyState=3;clearInterval(beat);removeEventListener('pagehide',bye);if(R.onclose)R.onclose();},bye=()=>R.close();
 R.send=o=>{if(o.t==='msg')ln.send({t:'msg',d:o.d});};R.close=()=>{if(R.readyState!==1)return;R.readyState=3;clearInterval(beat);removeEventListener('pagehide',bye);ln.close();};
 ln.end=end;ln.on=m=>{if(m.t==='closed'){if(R.onmessage)R.onmessage({obj:m});return;}const k=clean(m,code);if(k&&R.onmessage)R.onmessage({obj:k});};
 addEventListener('pagehide',bye);beat=setInterval(()=>{ln.text('{"t":"ping"}');if(performance.now()-ln.seen>80000)ln.stop('silent');},4000);
 P2P.room=R;setTimeout(()=>ln.send({t:'join'}),0);return R;}
