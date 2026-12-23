/* turns this page into the game of one commit of the art branch, with a clock of my own (the pane may be hidden: no animation frames) */
window.__load=async(commit,q='high',dir='',W=1408,H=780,D=2)=>{const R='https://raw.githubusercontent.com/lj15291-ui/paint-storm/'+commit+'/';
 const [h,js,nw]=await Promise.all(['bench.html','bench.js','new.json'].map(f=>fetch(R+dir+f).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.text();})));const NEW=new Set(JSON.parse(nw));
 try{localStorage.setItem('ps2_q2',q);localStorage.removeItem('ps2_pr_'+q);}catch(e){}
 const pre=`<script>(()=>{const NEW=new Set(${JSON.stringify([...NEW])}),R=${JSON.stringify(R)},MAIN='https://raw.githubusercontent.com/lj15291-ui/paint-storm/${dir?'0573aca':'main'}/',f0=window.fetch.bind(window);
  const map=u=>{let s=typeof u==='string'?u:u&&u.url||String(u);const m=s.match(/assets\\/.*$/);if(m&&!/^(blob|data):/.test(s)){const p=m[0].split('?')[0];return (NEW.has(p)?R+'b/':MAIN)+p;}return s;};
  window.fetch=(u,o)=>f0(map(u),o);
  for(const [k,v] of [['innerWidth',${W}],['innerHeight',${H}],['devicePixelRatio',${D}]])Object.defineProperty(window,k,{get:()=>v,configurable:true});
  window.__q=[];window.requestAnimationFrame=f=>{__q.push(f);return __q.length;};window.cancelAnimationFrame=()=>{};window.__now=performance.now();
  window.__fr=(dt=1000/60)=>{__now+=dt;const L=__q;__q=[];for(const f of L)try{f(__now);}catch(e){(window.__errs=window.__errs||[]).push(String(e&&e.stack||e).slice(0,300));}};
  window.__errs=[];addEventListener('error',e=>__errs.push(String(e.message).slice(0,300)));addEventListener('unhandledrejection',e=>__errs.push('rej '+String(e.reason&&e.reason.stack||e.reason).slice(0,300)));
 })();<\/script>`;
 const url=URL.createObjectURL(new Blob([js],{type:'text/javascript'}));
 const html=h.replace(/(<head[^>]*>)/,(m)=>m+pre).replace('</body>','<script type="module" src="'+url+'"><\/script></body>');
 document.open();document.write(html.includes(url)?html:pre+html+'<script type="module" src="'+url+'"><\/script>');document.close();return 'written '+js.length;};
