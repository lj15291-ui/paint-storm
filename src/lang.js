/* the English version. The whole game is written in Chinese; here the words change on their way to the screen: every text and label that
   gets onto the page is looked up in en.js before it is painted, and goes back to the Chinese one when the language is changed back (the
   setting S.lang: 0 = Chinese, 1 = English). Things marked translate="no" (names people type) stay as they are.
   T(text) does the same for words that are drawn on a picture, measured, or written letter by letter. */
export const LANG={en:false};
let D=null,P=null;const memo=new Map();
const CJ=/[\u3001-\u303f\u3400-\u9fff\uff01-\uff5e]/,ATT=['title','placeholder','aria-label'];
export const MISS=new Set();/* what has no English yet (the tests look at it) */
/* $1 = a part as it is, @1 = that part in English too, ~1 = a name: in English if it is one of the game's own */
const fill=(f,m)=>f.replace(/([$@~])(\d)/g,(_,k,i)=>{const s=m[i]||'';return k==='$'||!CJ.test(s)?s:k==='~'?look(s,true):look(s);});
function look(s,quiet){
 if(D.has(s))return D.get(s);const a=/^\s*/.exec(s)[0],b=/\s*$/.exec(s.slice(a.length))[0],c=s.slice(a.length,s.length-b.length);
 if(D.has(c))return a+D.get(c)+b;
 for(const [re,f] of P){const m=re.exec(c);if(m)return a+fill(f,m)+b;}
 if(c.includes(' · '))return a+c.split(' · ').map(q=>CJ.test(q)?look(q,quiet):q).join(' · ')+b;
 if(!quiet)MISS.add(c);return s;}
function tr(s){let r=memo.get(s);if(r===undefined){if(memo.size>3000)memo.clear();memo.set(s,r=look(s));}return r;}
export const T=s=>LANG.en&&CJ.test(s)?tr(String(s)):s;
/* a computer player's name (小紅2 -> Ruby2) */
export const NAME=z=>{const m=LANG.en&&/^(.+?)(\d*)$/.exec(z),t=m&&D.get('bot:'+m[1]);return t?t+m[2]:z;};

const was=new WeakMap(),wasA=new WeakMap();/* the Chinese that stood there */
const keep=e=>!!(e&&e.closest('[translate="no"],script,style'));
function word(n){const s=n.data;if(!CJ.test(s)||keep(n.parentElement))return;const t=tr(s);if(t!==s){was.set(n,[s,t]);n.data=t;}}
function label(e,a){const s=e.getAttribute(a);if(!s||!CJ.test(s)||keep(e))return;const t=tr(s);if(t!==s){let o=wasA.get(e);if(!o)wasA.set(e,o={});o[a]=[s,t];e.setAttribute(a,t);}}
function walk(n){
 if(n.nodeType===3){word(n);return;}if(n.nodeType!==1)return;
 const w=document.createTreeWalker(n,NodeFilter.SHOW_TEXT);for(let q;q=w.nextNode();)word(q);
 for(const a of ATT){if(n.hasAttribute(a))label(n,a);for(const e of n.querySelectorAll('['+a+']'))label(e,a);}}
const watch=new MutationObserver(L=>{for(const m of L){if(m.type==='characterData')word(m.target);else if(m.type==='attributes')label(m.target,m.attributeName);else for(const n of m.addedNodes)walk(n);}});
export async function setLang(en){
 const R=document.documentElement;
 if(en){if(!D){const m=await import('./en.js');D=m.D;P=m.P;}LANG.en=true;walk(document.body);watch.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATT});}
 else{LANG.en=false;watch.disconnect();const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);for(let n;n=w.nextNode();){const o=was.get(n);if(o&&n.data===o[1])n.data=o[0];}
  for(const e of document.querySelectorAll('[title],[placeholder],[aria-label]')){const o=wasA.get(e);if(o)for(const a in o)if(e.getAttribute(a)===o[a][1])e.setAttribute(a,o[a][0]);}}
 R.lang=en?'en':'zh-Hant';R.classList.toggle('en',en);R.classList.remove('en0');document.title=en?'Paint Storm 漆彈風暴 | Free 3D paintball browser game':'漆彈風暴 Paint Storm｜免費 3D 漆彈對戰網頁遊戲';}
/* the stored choice counts from the very first screen on */
{let en=false;try{en=JSON.parse(localStorage.getItem('ps2_set')||'{}').lang===1;}catch(e){}if(en)try{await setLang(true);}catch(e){document.documentElement.classList.remove('en0');console.warn('English',e);}}
