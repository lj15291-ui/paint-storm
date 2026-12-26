/* the creator's desk: numbers, players, rooms and bans. Loaded only after the creator's password; everything it shows comes from the server, and
   only for a valid pass (server.js, "the creator's desk"). Names come from players: they are only ever set as text */
import {MODES} from './game.js';
import {MAPS} from './world.js';
import {GUNS} from './meta.js';

let H=null,box=null,body=null,tab='sum',D=null,P=null,q='',timer=0,bad=false,open=false,hover=false;
const h=(tag,o,...kids)=>{const [n,...c]=tag.split('.'),e=document.createElement(n);if(c.length)e.className=c.join(' ');
 for(const k in o||{}){const v=o[k];if(k==='translate'){e.translate=!!v;continue;}if(v==null||v===false)continue;if(k==='t')e.textContent=v;else if(k.startsWith('on'))e.addEventListener(k.slice(2),v);else if(k==='css')e.style.cssText=v;else if(k in e)e[k]=v;else e.setAttribute(k,v);}
 for(const x of kids.flat())if(x!=null&&x!==false)e.append(x);return e;};
const who=(n,t)=>h(t||'b',{t:n,translate:n==='玩家'});/* a name is never translated */
const num=n=>(n|0).toLocaleString('en-US');

async function api(u,b){const t=H.pass();if(!t){out();return null;}
 const r=await fetch(u,{method:b?'POST':'GET',cache:'no-store',headers:{authorization:'Bearer '+t,...(b?{'content-type':'application/json'}:{})},body:b?JSON.stringify(b):undefined});
 if(r.status===401){out();return null;}if(!r.ok)throw new Error(r.status);return r.json();}
function out(){H.lock();shut();H.toast('後台鎖上了，請重新輸入創作者密碼',3500);}
function shut(){open=false;clearInterval(timer);if(box)box.hidden=true;}

/* ---------- times ---------- */
const ago=t=>{const s=Math.max(0,(D?D.at:Date.now())-t)/1e3;return !t?'—':s<60?'剛剛':s<3600?`${Math.floor(s/60)} 分鐘前`:s<86400?`${Math.floor(s/3600)} 小時前`:s<86400*30?`${Math.floor(s/86400)} 天前`:date(t);};
const date=t=>{const d=new Date(t);return `${d.getMonth()+1}/${d.getDate()}`;},clock=t=>{const d=new Date(t),p=n=>String(n).padStart(2,'0');return `${date(t)} ${p(d.getHours())}:${p(d.getMinutes())}`;};
const long=s=>s<3600?`${Math.max(1,Math.round(s/60))} 分鐘`:s<86400*2?`${Math.round(s/3600)} 小時`:`${Math.round(s/86400)} 天`;

/* ---------- 總覽 ---------- */
const ZERO={v:0,n:0,ph:0,m:0,o:0,s:0,md:{},mp:{},g:{}};
/* the last n days, also those on which nobody came */
function days(n){const by=Object.fromEntries(D.days.map(d=>[d.d,d])),end=Date.parse(D.today+'T00:00:00Z'),L=[];for(let i=n-1;i>=0;i--){const k=new Date(end-i*864e5).toISOString().slice(0,10);L.push({...ZERO,...by[k],d:k});}return L;}
const md=k=>`${+k.slice(5,7)}/${+k.slice(8,10)}`,WD=['日','一','二','三','四','五','六'];
const tile=(l,v,u,s)=>h('div.dk-tile',{},h('small',{t:l}),h('p',{},h('b',{t:num(v)}),h('span',{t:u})),h('small.dk-s',{t:s}));
const NICE=[4,6,8,10,20,30,40,50,60,80,100,200,300,400,500,600,800,1000,2000,3000,4000,5000,10000,20000,50000,100000];
/* one column a day; its number shows above it when pointed at or reached with the keyboard, today's always */
function cols(title,L,k,unit){
 const top=NICE.find(n=>n>=Math.max(...L.map(d=>d[k])))||1e6,tip=h('div.dk-tip',{hidden:true}),plot=h('div.dk-plot');
 for(const f of [1,.5,0])plot.append(h('div.dk-grid',{css:`bottom:${f*100}%`},h('i',{t:num(top*f)})));
 const row=h('div.dk-cols');L.forEach((d,i)=>{const last=i===L.length-1,t=`${md(d.d)}（${WD[new Date(d.d+'T00:00:00Z').getUTCDay()]}）`,
  c=h('div.dk-col'+(last?'.now':''),{tabIndex:0,'aria-label':`${md(d.d)} ${d[k]} ${unit}`},last&&d[k]?h('em',{t:num(d[k]),css:`bottom:${d[k]/top*100}%`}):null,h('i',{css:`height:${d[k]?Math.max(1.5,d[k]/top*100):0}%`}));
  const on=()=>{hover=true;tip.replaceChildren(h('b',{t:`${num(d[k])} ${unit}`}),h('span',{t:last?'今天（到現在）':t}));tip.hidden=false;tip.style.left=`${(i+.5)/L.length*100}%`;tip.style.bottom=`calc(${d[k]/top*100}% + 10px)`;tip.classList.toggle('l',i<2);tip.classList.toggle('r',i>L.length-3);},off=()=>{hover=false;tip.hidden=true;};
  for(const [n,f] of [['pointerenter',on],['focus',on],['pointerleave',off],['blur',off]])c.addEventListener(n,f);row.append(c);});
 plot.append(row,tip);return h('figure.dk-fig',{},h('figcaption',{},h('b',{t:title}),h('small',{t:`最近 ${L.length} 天`})),plot,h('div.dk-x',{},h('span',{t:md(L[0].d)}),h('span',{t:md(L[L.length>>1].d)}),h('span',{t:'今天'})));}
/* how matches are spread over modes, fields, markers */
function share(title,L,k,name){const T={};for(const d of L)for(const [i,n] of Object.entries(d[k]||{}))T[i]=(T[i]||0)+n;const A=Object.entries(T).sort((a,b)=>b[1]-a[1]).slice(0,6),top=A.length?A[0][1]:1;
 return h('div.dk-box',{},h('b.dk-h',{t:title}),A.length?A.map(([i,n])=>h('div.dk-row',{},h('span',{t:name(i)}),h('i',{},h('u',{css:`width:${n/top*100}%`})),h('b',{t:num(n)}))):h('p.dk-none',{t:'還沒有資料'}));}
const modeN=i=>i==='mis'?'故事任務':(MODES[i]||{}).name||i,mapN=i=>(MAPS[i]||{}).name||i,gunN=i=>(GUNS.find(g=>g.id===i)||{}).name||i;
const doing=o=>o.md?modeN(o.md)+(o.mp?' · '+mapN(o.mp):''):'在大廳';
const stop=(o,t)=>o.h&&o.h===H.me()?h('span.dk-me',{t:'你'}):o.h?h('button.dk-ban',{type:'button',t:t||'封禁',onclick:()=>ask(o)}):null;
let more=false;
function sum(){
 const L=days(14),t=L[13],y=L[12],S=D.sys,up=S.db==='upstash';
 const table=h('details.dk-more',{open:more,ontoggle:e=>{more=e.target.open;}},h('summary',{t:'每天的數字'}),h('div.dk-tw',{},h('table',{},h('thead',{},h('tr',{},['日期','來玩','新玩家','用手機','場數','連線場數','總分鐘'].map(x=>h('th',{t:x})))),h('tbody',{},days(30).filter(d=>d.v||d.m).reverse().map(d=>h('tr',{},[md(d.d),d.v,d.n,d.ph,d.m,d.o,Math.round(d.s/60)].map(x=>h('td',{t:typeof x==='number'?num(x):x}))))))));
 return [h('div.dk-tiles',{},tile('現在在玩',D.on.length,'人 ',D.rooms.length?`開著 ${D.rooms.length} 個房間`:'沒有人開房間'),tile('今天來過',t.v,'人 ',`昨天 ${num(y.v)} 人 · 今天新來 ${num(t.n)} 人`),tile('今天打了',t.m,'場 ',`昨天 ${num(y.m)} 場 · 今天連線 ${num(t.o)} 場`),tile('全部玩家',D.tot.all,'人 ',`打過比賽的 ${num(D.tot.played)} 人`)),
  h('div.dk-2',{},cols('每天來玩的人',L,'v','個人'),cols('每天打幾場',L,'m','場')),
  h('div.dk-3',{},share('最多人玩的模式',L,'md',modeN),share('最多人玩的地圖',L,'mp',mapN),share('最多人用的槍',L,'g',gunN)),
  h('div.dk-2',{},h('div.dk-box',{},h('b.dk-h',{t:'現在在玩的人'}),D.on.length?h('div.dk-list',{},D.on.slice(0,30).map(o=>h('div.dk-li',{},h('span',{},who(o.n),h('small',{},h('span',{t:doing(o)}),h('span',{t:o.dv==='phone'?'用手機':'用電腦'}))),stop(o)))):h('p.dk-none',{t:'現在沒有人開著遊戲'})),
   h('div.dk-box',{},h('b.dk-h',{t:'伺服器'}),h('dl.dk-sys',{},
    h('dt',{t:'資料存在'}),h('dd'+(up&&S.ok!==false?'.ok':'.warn'),{t:up?(S.ok===false?'雲端資料庫：存不進去！':'雲端資料庫：正常'):'只在這台主機：重新部署就會不見'}),h('dt',{t:'上次存檔'}),h('dd',{t:S.at?ago(S.at):'開機後還沒有'}),h('dt',{t:'資料大小'}),h('dd',{t:num(S.kb)+' KB'}),...(S.tr?[h('dt',{t:'這個月的流量'}),h('dd'+(S.tr.b<S.tr.of/2?'.ok':'.warn'),{t:`${num(Math.round(S.tr.b/1e6))} MB（上限 5000 MB）`})]:[]),h('dt',{t:'已經開機'}),h('dd',{t:long(S.up)}),h('dt',{t:'今天輸錯密碼'}),h('dd',{t:`${num(t.pw)} 次`})))),
  table];}

/* ---------- 玩家 ---------- */
const inp=h('input',{type:'search',placeholder:'找暱稱',maxLength:20,autocomplete:'off','aria-label':'找暱稱'});let wait=0;inp.addEventListener('input',()=>{clearTimeout(wait);wait=setTimeout(()=>{q=inp.value;load();},300);});
function people(){
 const L=P||[];return [h('div.dk-find',{},inp,h('small',{t:q?`找到 ${L.length} 人`:`最近來過的 ${L.length} 人`})),
  L.length?h('div.dk-pl',{},h('div.dk-pr.top',{},['玩家','場','勝','淘汰','命中率','最後上線',''].map(x=>h('span',{t:x}))),L.map(p=>h('div.dk-pr'+(p.b?'.ban':''),{},
   h('span.n',{},who(p.n),h('small',{},p.on?h('i.dk-on',{title:'現在在玩'}):null,h('span',{t:p.g?'Google 帳號':'沒登入'}),p.t?h('span',{t:p.t}):null)),
   ...[['場',num(p.m)],['勝',num(p.w)],['淘汰',num(p.k)],['命中率',p.sh>0?Math.round(p.hi/p.sh*100)+'%':'—'],['最後上線',p.on?'現在':ago(p.at)]].map(([l,v])=>h('span.v',{'data-l':l},h('small',{t:l}),h('span',{t:v}))),
   h('span.a',{},p.b?h('button.dk-un',{type:'button',t:'解除',onclick:()=>free(p)}):stop(p))))):h('p.dk-none',{t:q?'沒有這個人':'還沒有玩家'})];}

/* ---------- 房間, 封禁 ---------- */
const rooms=()=>D.rooms.length?D.rooms.map(r=>h('div.dk-box',{},h('div.dk-rh',{},h('b',{t:r.c,translate:false}),h('small',{t:`開了 ${long((D.at-r.at)/1e3)}`}),h('small',{t:`${r.k||r.p.length} 個人`})),h('div.dk-list',{},r.p.map(p=>h('div.dk-li',{},h('span',{},who(p.n),p.host?h('small',{t:'房主'}):null),stop(p)))))):[h('p.dk-none.big0',{t:'現在沒有人開房間'})];
const bans=()=>D.bans.length?[h('div.dk-list',{},D.bans.map(b=>h('div.dk-li.tall',{},h('span',{},who(b.n),h('small',{},h('span',{t:b.u?`到 ${clock(b.u)}`:'永久'}),h('span',{t:b.g?'Google 帳號':'沒登入'}),h('span',{t:`${ago(b.at)}封的`})),b.w?h('em',{t:b.w,translate:false}):null),h('button.dk-un',{type:'button',t:'解除',onclick:()=>free(b)}))))]:[h('p.dk-none.big0',{t:'沒有人被封禁'})];
/* how long, why, sure? */
function ask(p){
 let d=1;const say=h('p.adm-n.bad',{}),why=h('input',{type:'text',maxLength:40,placeholder:'原因（可以不寫，對方會看到）','aria-label':'原因'}),seg=h('div.seg',{},[[1,'1 天'],[7,'7 天'],[30,'30 天'],[0,'永久']].map(([v,t])=>h('button'+(v===d?'.on':''),{type:'button',t,onclick:e=>{d=v;for(const b of seg.children)b.classList.toggle('on',b===e.currentTarget);}})));
 const m=h('div.dk-ask',{},h('div.dk-card',{role:'dialog','aria-modal':'true'},h('div.lb-h',{},h('span',{t:'封禁'}),who(p.n,'span.dk-w')),h('p.note',{t:'他會馬上被踢出房間，打開遊戲只會看到封禁的畫面，也會從排行榜上消失。隨時可以解除。'}),seg,why,say,h('div.two',{},h('button.big.alt',{type:'button',t:'取消',onclick:()=>m.remove()}),h('button.big.dk-go',{type:'button',t:'封禁',onclick:async e=>{const b=e.currentTarget;b.disabled=true;let r=null;try{r=await api('api/desk/ban',{h:p.h,n:p.n,d,w:why.value.trim()});}catch(x){}b.disabled=false;if(r){m.remove();H.toast('封禁了',2200);load();}else say.textContent='沒有成功，再試一次。';}}))));
 box.append(m);why.focus({preventScroll:true});}
async function free(p){let r=null;try{r=await api('api/desk/ban',{h:p.h,off:1});}catch(e){}H.toast(r?'解除封禁了':'沒有成功，再試一次。',2200);load();}

/* ---------- the frame ---------- */
const TABS=[['sum','總覽',sum],['people','玩家 ',people],['rooms','房間',rooms],['bans','封禁 ',bans]];
function draw(force){
 if(!D||hover&&!force)return;const f=TABS.find(t=>t[0]===tab),y=body.scrollTop,typing=document.activeElement===inp;
 for(const b of box.querySelectorAll('.dk-tabs button')){const k=b.dataset.k,n=k==='rooms'?D.rooms.length:k==='bans'?D.bans.length:0;b.classList.toggle('on',k===tab);b.lastElementChild.hidden=!n;b.lastElementChild.textContent=n;}
 body.replaceChildren(...f[2]());body.scrollTop=y;if(typing)inp.focus({preventScroll:true});
 const s=box.querySelector('.dk-up');s.textContent=bad?'連不上伺服器，等一下會再試':`${clock(D.at)} 更新`;s.classList.toggle('bad',bad);}
let turn=0;
async function load(){
 const me=++turn;try{const [d,p]=await Promise.all([api('api/desk'),tab==='people'?api('api/desk/players',{q}):null]);if(me!==turn||!open)return;if(d)D=d;if(p)P=p.p;bad=false;}catch(e){bad=true;if(!D){body.replaceChildren(h('p.dk-none.big0',{t:'連不上伺服器，等一下會再試'}));return;}}
 draw();}
export function showDesk(o){
 H=o;if(!box){
  box=h('div.ov',{id:'desk',hidden:true},h('div.card.dk',{role:'dialog','aria-modal':'true'},h('div.dk-hd',{},h('div.lb-h',{t:'創作者後台'}),h('small.dk-up',{}),h('button.st-btn',{type:'button',t:'鎖上',onclick:()=>{H.lock();shut();H.toast('後台鎖上了',2200);}}),h('button.lb-sq',{type:'button',t:'✕','aria-label':'關閉',onclick:shut})),
   h('div.seg.dk-tabs',{},TABS.map(([k,t])=>h('button',{type:'button','data-k':k,onclick:()=>{tab=k;hover=false;body.scrollTop=0;if(D)draw(true);load();}},h('span',{t}),h('em',{hidden:true})))),body=h('div.dk-body',{})));
  document.body.append(box);addEventListener('keydown',e=>{if(e.key!=='Escape'||!open)return;const m=box.querySelector('.dk-ask');if(m)m.remove();else shut();});}
 open=true;hover=false;box.hidden=false;if(!D)body.replaceChildren(h('p.dk-none.big0',{t:'載入中…'}));clearInterval(timer);timer=setInterval(()=>{if(open&&!document.hidden)load();},10000);load();
}
