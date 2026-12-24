/* the keys of the game, as the player set them (settings, 鍵位). The game itself only knows its usual keys (KeyW, ShiftLeft, Mouse0 …):
   what is pressed is translated on its way in, from the real key to the usual key of what it is set to. With E set to 換手, E arrives as
   KeyQ and Q itself does nothing. Texts that name a key are written with {hand}, {crouch} … and filled in by KT() */
export const ACTS=[
 {id:'fwd',t:'前進',def:'KeyW',alt:['ArrowUp']},{id:'back',t:'後退',def:'KeyS',alt:['ArrowDown']},{id:'left',t:'左移',def:'KeyA'},{id:'right',t:'右移',def:'KeyD'},
 {id:'fire',t:'射擊',def:'Mouse0'},{id:'aim',t:'瞄準',def:'Mouse2'},{id:'jump',t:'跳',def:'Space'},{id:'crouch',t:'蹲下',def:'KeyC',alt:['ControlLeft']},
 {id:'slide',t:'滑鏟',def:'ShiftLeft',alt:['ShiftRight']},{id:'rl',t:'換彈',def:'KeyR'},{id:'hand',t:'換手',def:'KeyQ'},{id:'ping',t:'標記',def:'KeyZ',alt:['Mouse1']},
 {id:'score',t:'計分板',def:'Tab'},{id:'pause',t:'暫停',def:'KeyP'},{id:'skip',t:'跳過教學關卡',def:'KeyN'}];
const OF={},DEF=new Set();for(const a of ACTS){OF[a.id]=a;DEF.add(a.def);}
/* keys the browser or the system keeps for itself, or that do not tell when they are let go */
const NO=/^(|Escape|Meta.*|OS.*|ContextMenu|CapsLock|NumLock|PrintScreen|F5|F11|F12|Fn.*|Unidentified|Lang\d|Convert|NonConvert|KanaMode)$/;
export const canUse=c=>typeof c==='string'&&/^\w{1,24}$/.test(c)&&!NO.test(c);
let own={},MAP={};/* own: what differs from the usual keys */
export const codeOf=id=>own[id]||OF[id].def;
/* a second key (the arrows, Ctrl, the right Shift, the wheel) counts as long as nothing else is set to it */
function build(){MAP={};for(const a of ACTS)for(const q of a.alt||[])MAP[q]=a.def;for(const a of ACTS)MAP[codeOf(a.id)]=a.def;}
build();
export const bound=c=>!!MAP[c];
/* the usual key behind a real one; null: a usual key that was set to something else and does nothing now */
export const usual=c=>MAP[c]||(DEF.has(c)?null:c);
export const binds=()=>({...own});
/* what was stored: only actions and keys there are, and never two actions on one key */
export function setBinds(o){own={};const used=new Set();
 if(o&&typeof o==='object'&&!Array.isArray(o))for(const a of ACTS){const c=Object.prototype.hasOwnProperty.call(o,a.id)?o[a.id]:null;if(canUse(c)&&c!==a.def&&!used.has(c)){own[a.id]=c;used.add(c);}}
 if(ACTS.some(a=>!own[a.id]&&used.has(a.def)))own={};
 build();}
/* a new key for an action. If another action has that key the two change places (and that one is returned) */
export function rebind(id,c){const old=codeOf(id);if(c===old)return null;const o=ACTS.find(a=>a.id!==id&&codeOf(a.id)===c)||null,put=(i,q)=>{if(q===OF[i].def)delete own[i];else own[i]=q;};
 put(id,c);if(o)put(o.id,old);build();return o;}

/* ---------- names ---------- */
const NAMES={Space:'空白鍵',ShiftLeft:'Shift',ShiftRight:'右 Shift',ControlLeft:'Ctrl',ControlRight:'右 Ctrl',AltLeft:'Alt',AltRight:'右 Alt',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',
 Mouse0:'左鍵',Mouse1:'中鍵',Mouse2:'右鍵',Mouse3:'側鍵 1',Mouse4:'側鍵 2',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',
 PageUp:'PgUp',PageDown:'PgDn',NumpadAdd:'數字區 +',NumpadSubtract:'數字區 -',NumpadMultiply:'數字區 *',NumpadDivide:'數字區 /',NumpadDecimal:'數字區 .',NumpadEnter:'數字區 Enter'};
const MAC=/Mac|iPhone|iPad/.test(navigator.platform||'');if(MAC){NAMES.AltLeft='Option';NAMES.AltRight='右 Option';NAMES.ControlLeft='Control';NAMES.ControlRight='右 Control';}
export const label=c=>NAMES[c]||(/^Key[A-Z]$/.test(c)?c[3]:/^Digit\d$/.test(c)?c[5]:/^Numpad\d$/.test(c)?'數字區 '+c[6]:c);
const touch=()=>document.body.classList.contains('touch');
/* on a phone there are no keys, only the buttons on the screen */
const WALK=['fwd','left','back','right'];
export const keyName=id=>touch()?(WALK.includes(id)?'搖桿':OF[id].t+'鈕'):label(codeOf(id));
/* the four ways to walk together: WASD, ↑←↓→ */
function moveName(){if(touch())return '搖桿';const L=WALK.map(keyName);return L.join(L.every(q=>q.length===1)?'':' ');}
export const KT=s=>s.replace(/\{(\w+)\}/g,(m,k)=>k==='move'?moveName():OF[k]?keyName(k):m);
/* everything on the page written with data-kt="… {hand} …" */
export function paintKeys(){for(const e of document.querySelectorAll('[data-kt]')){const t=KT(e.dataset.kt);if(e._kt!==t)e.textContent=e._kt=t;}}
