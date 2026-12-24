/* phone and tablet controls: a joystick wherever the left thumb lands, drag on the right to look (also while holding fire),
   and buttons for fire, aim, jump, crouch, slide, reload, changing hands and pause. The buttons can be resized, made see-through and
   dragged to new places in the settings; the layout is saved with the settings. */
import {G} from './game.js';
import {mouse,keys,press,stick,releaseAll} from './input.js';
import {S,saveSettings} from './settings.js';
import {paintKeys} from './binds.js';

const $=id=>document.getElementById(id);
/* id, label, default centre (fraction of the screen), size in px */
const BTN=[
 {id:'tFire',t:'射擊',x:.86,y:.6,s:92,look:true},
 {id:'tFire2',t:'射擊 2',x:.215,y:.2,s:72},/* for the other hand; can be left out (S.fire2) */
 {id:'tAds',t:'瞄準',x:.72,y:.78,s:64,look:true},
 {id:'tJump',t:'跳',x:.94,y:.84,s:58},
 {id:'tCr',t:'蹲',x:.6,y:.88,s:56},
 {id:'tSl',t:'滑',x:.5,y:.88,s:52},
 {id:'tRl',t:'換彈',x:.94,y:.36,s:56},
 {id:'tPing',t:'標記',x:.84,y:.32,s:46},
 {id:'tSw',t:'換手',x:.72,y:.57,s:50}
];
/* the drawn sign on each button (see .ic in ui.css) */
const ICON={tFire:'fire',tFire2:'fire',tAds:'aim',tJump:'jump',tCr:'crouch',tSl:'slide',tPing:'pin',tRl:'reload',tSw:'swap'};
const R=58;/* joystick reach in px */
let layer,joy,knob,onPause,editing=false,sel=null;
const fingers=new Map();/* touch id -> {kind:'joy'|'look'|'btn', id, x0,y0, x,y} */

export const isTouch=()=>document.body.classList.contains('touch');
function setTouch(){if(isTouch())return;document.body.classList.add('touch');firstTouchDefaults();layout();paintKeys();}
/* the first time on a touch screen: aim assist on, auto-fire while aiming (as in the old version) */
function firstTouchDefaults(){if(S.touchInit)return;S.touchInit=true;S.assist=true;S.af=1;saveSettings();}

export function initTouch(pauseFn){
 onPause=pauseFn;
 layer=$('touch');joy=$('tJoy');knob=$('tKnob');
 layer.insertAdjacentHTML('beforeend',BTN.map(b=>`<button class="tb" id="${b.id}" type="button" aria-label="${b.t}"><i class="ic ${ICON[b.id]}"></i><em>${b.t}</em></button>`).join('')+'<button class="tb tp" id="tPause" type="button" aria-label="暫停"><i class="ic pause"></i></button>');
 if(matchMedia('(pointer:coarse)').matches&&!matchMedia('(any-pointer:fine)').matches)setTouch();
 addEventListener('touchstart',setTouch,{passive:true,capture:true});
 layer.addEventListener('touchstart',down,{passive:false});
 layer.addEventListener('touchmove',move,{passive:false});
 layer.addEventListener('touchend',up,{passive:false});
 layer.addEventListener('touchcancel',up,{passive:false});
 addEventListener('resize',layout);addEventListener('ps2set',layout);addEventListener('ps2tbedit',()=>edit(true));
 /* the controls show during a match on a touch screen (and while editing the layout) */
 setInterval(()=>{const on=isTouch()&&(editing||G.state==='play');layer.hidden=!on;
  $('rot').hidden=!(isTouch()&&G.state==='play'&&innerHeight>innerWidth);
  if(!on&&!editing&&fingers.size){fingers.clear();joyOff();}
  if(G.state!=='play'&&!editing){for(const b of BTN){const e=$(b.id);if(e)e.classList.remove('on');}}},120);
 $('tbOk').onclick=()=>edit(false);
 $('tbTwo').onclick=()=>{S.fire2=!S.fire2;if(!S.fire2&&sel==='tFire2')pick(null);saveSettings();layout();if(S.fire2)pick('tFire2');};
 $('tbReset').onclick=()=>{S.tbl={};S.tbs=1;S.tbo=.85;S.fire2=true;saveSettings();layout();pick(null);};
 $('tbSize').oninput=()=>{if(!sel)return;S.tbl=S.tbl||{};S.tbl[sel]={...(S.tbl[sel]||{}),k:+$('tbSize').value};layout();};
 layout();
}
/* place and size every button from the defaults and the saved layout */
export function layout(){
 if(!layer)return;
 const g=S.tbs||1,op=S.tbo==null?.85:S.tbo,W=innerWidth,H=innerHeight;
 for(const b of BTN){const e=$(b.id);if(!e)continue;const c=(S.tbl||{})[b.id]||{},sz=b.s*g*(c.k||1);let x=(c.x!=null?c.x:b.x)*W,y=(c.y!=null?c.y:b.y)*H;
  if(b.id==='tFire2'){e.hidden=!S.fire2;
   /* its own place: beside the radar, clear of a phone's camera; at the right if the first one was moved over to the left */
   if(c.x==null){const f=(S.tbl||{}).tFire;if(f&&f.x<.5){x=BTN[0].x*W;y=BTN[0].y*H;}else x=(parseFloat(getComputedStyle($('radar')).left)||14)+120+sz/2;}}
  Object.assign(e.style,{width:sz+'px',height:sz+'px',left:(x-sz/2)+'px',top:(y-sz/2)+'px',opacity:editing?1:op,fontSize:Math.max(12,sz*.2)+'px'});}
 const q=$('tbTwo'),t=S.fire2?'拿掉第二個射擊鍵':'加第二個射擊鍵';if(q._t!==t)q.textContent=q._t=t;const s=$('s_fire2');if(s)s.checked=S.fire2;
}
const btnOf=t=>{const e=t.target&&t.target.closest?t.target.closest('.tb'):null;return e&&BTN.find(b=>b.id===e.id)?e:(e&&e.id==='tPause'?e:null);};
function down(e){
 e.preventDefault();
 for(const t of e.changedTouches){
  /* a tap on the score: the scoreboard (this layer lies over it) */
  if(!editing){const r=$('score').getBoundingClientRect();if(t.clientX>r.left&&t.clientX<r.right&&t.clientY<r.bottom+6){$('score').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}));continue;}
   /* and one on the training's last line: the next stage */
   if(document.body.classList.contains('tutm')){const q=$('tpX').getBoundingClientRect();if(q.width&&t.clientX>q.left-8&&t.clientX<q.right+8&&t.clientY>q.top-8&&t.clientY<q.bottom+12){press('KeyN');continue;}}}
  const b=btnOf(t);
  if(editing){if(b&&b.id!=='tPause'){pick(b.id);fingers.set(t.identifier,{kind:'drag',id:b.id});}continue;}
  if(b){const id=b.id;/* a finger on it also turns the view, except on a second fire button at the left: that hand walks */
   fingers.set(t.identifier,{kind:'btn',id,x:t.clientX,y:t.clientY,look:id==='tFire2'?t.clientX>innerWidth/2:BTN.some(q=>q.id===id&&q.look)});pressBtn(id,true);continue;}
  if(t.clientX<innerWidth*.45&&!stick.on){/* joystick where the thumb lands */
   fingers.set(t.identifier,{kind:'joy',x0:t.clientX,y0:t.clientY});stick.on=true;stick.x=stick.z=0;
   joy.hidden=false;joy.style.left=t.clientX+'px';joy.style.top=t.clientY+'px';knob.style.transform='translate(-50%,-50%)';}
  else fingers.set(t.identifier,{kind:'look',x:t.clientX,y:t.clientY});
 }
}
/* a finger turns the view: about 140° for a drag across a phone held sideways */
function look(f,t){const k=1.3;mouse.dx+=(t.clientX-f.x)*k;mouse.dy+=(t.clientY-f.y)*k;f.x=t.clientX;f.y=t.clientY;}
function move(e){
 e.preventDefault();
 for(const t of e.changedTouches){const f=fingers.get(t.identifier);if(!f)continue;
  if(f.kind==='drag'){S.tbl=S.tbl||{};S.tbl[f.id]={...(S.tbl[f.id]||{}),x:Math.min(.96,Math.max(.04,t.clientX/innerWidth)),y:Math.min(.95,Math.max(.06,t.clientY/innerHeight))};layout();}
  else if(f.kind==='joy'){let dx=t.clientX-f.x0,dy=t.clientY-f.y0;const d=Math.hypot(dx,dy);if(d>R){dx*=R/d;dy*=R/d;}
   stick.x=dx/R;stick.z=dy/R;knob.style.transform=`translate(calc(-50% + ${dx}px),calc(-50% + ${dy}px))`;}
  else if(f.kind==='look')look(f,t);
  else if(f.kind==='btn'&&f.look)look(f,t);}
}
function up(e){
 e.preventDefault();
 for(const t of e.changedTouches){const f=fingers.get(t.identifier);if(!f)continue;fingers.delete(t.identifier);
  if(f.kind==='joy')joyOff();else if(f.kind==='btn')pressBtn(f.id,false);else if(f.kind==='drag')saveSettings();}
}
function joyOff(){stick.on=false;stick.x=stick.z=0;if(joy)joy.hidden=true;}
function pressBtn(id,on){
 const e=$(id);
 if(id==='tFire'||id==='tFire2'){mouse.fire=on||[...fingers.values()].some(f=>f.kind==='btn'&&/^tFire2?$/.test(f.id));e.classList.toggle('on',on);}/* two of them: it goes on until both are let go */
 else if(id==='tJump'){keys.Space=on;e.classList.toggle('on',on);}
 else if(id==='tRl'){keys.KeyR=on;e.classList.toggle('on',on);}
 else if(on&&id==='tAds'){mouse.ads=!mouse.ads;e.classList.toggle('on',mouse.ads);}/* tap on, tap off */
 else if(on&&id==='tCr'){keys.KeyC=!keys.KeyC;e.classList.toggle('on',!!keys.KeyC);}
 else if(on&&id==='tPing'){press('KeyZ');e.classList.add('on');setTimeout(()=>e.classList.remove('on'),200);}
 else if(on&&id==='tSw'){press('KeyQ');e.classList.add('on');setTimeout(()=>e.classList.remove('on'),200);}
 else if(on&&id==='tSl'){press('ShiftLeft');e.classList.add('on');setTimeout(()=>e.classList.remove('on'),200);}
 else if(on&&id==='tPause'){releaseAll();fingers.clear();joyOff();onPause&&onPause();}
}
/* the layout editor: drag a button, pick it to change its size, reset, done */
function pick(id){sel=id;for(const b of BTN){const e=$(b.id);if(e)e.classList.toggle('sel',b.id===id);}$('tbSize').disabled=!id;$('tbSize').value=id&&S.tbl&&S.tbl[id]&&S.tbl[id].k||1;}
export function edit(on){
 editing=on;document.body.classList.toggle('tbedit',on);$('tbBar').hidden=!on;layer.hidden=!on&&G.state!=='play';
 if(!on){pick(null);saveSettings();$('settings').hidden=false;}else pick(null);
 layout();
}
