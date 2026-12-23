/* keyboard + mouse. With pointer lock the turn is movementX/Y; without it (embedded previews) it is how far the cursor
   really moved (clientX/Y), so a still mouse can never turn the view */
export const keys={};
/* a fresh key press (not auto-repeat), taken once by the game: slide is one press = one slide */
const taps={};export function tapped(code){const t=taps[code];taps[code]=false;return !!t;}
/* the true modifier state rides on every key and mouse event: a Shift whose release went elsewhere (a macOS shortcut such as
   Cmd+Shift+5 for screen recording, an input-method switch) is cleared as soon as the mouse moves */
function syncMods(e){if(!e.shiftKey){keys.ShiftLeft=keys.ShiftRight=false;}if(!e.ctrlKey){keys.ControlLeft=keys.ControlRight=false;}if(!e.altKey){keys.AltLeft=keys.AltRight=false;}}
function clearKeys(){for(const k in keys)keys[k]=false;for(const k in taps)taps[k]=false;}
export const mouse={dx:0,dy:0,fire:false,ads:false,locked:false,noLock:false};
let canvas,last=null,skip=0;

export function initInput(cv,onPause){
 canvas=cv;
 addEventListener('keydown',e=>{
  if(e.metaKey||e.code==='MetaLeft'||e.code==='MetaRight'){clearKeys();return;}/* Cmd shortcuts: macOS never sends their key releases */
  keys[e.code]=true;if(!e.repeat)taps[e.code]=true;syncMods(e);if(e.code.startsWith('Shift'))keys[e.code]=true;if(e.code.startsWith('Control'))keys[e.code]=true;if(['Space','Tab','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();if(e.code==='Escape'||e.code==='KeyP')onPause&&onPause();});
 addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='MetaLeft'||e.code==='MetaRight')clearKeys();syncMods(e);});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys();});
 addEventListener('blur',()=>{clearKeys();mouse.fire=mouse.ads=false;last=null;});
 document.addEventListener('pointerlockchange',()=>{mouse.locked=document.pointerLockElement===canvas;if(mouse.locked){refused=0;mouse.noLock=false;}skip=2;last=null;if(!mouse.locked&&!mouse.noLock)onPause&&onPause();});
 document.addEventListener('pointerlockerror',()=>{mouse.noLock=true;});
 addEventListener('mousemove',e=>{
  syncMods(e);const pv=last;last={x:e.clientX,y:e.clientY};
  if(skip>0){skip--;return;}
  let dx,dy;
  if(mouse.locked){dx=e.movementX;dy=e.movementY;}
  else if(mouse.noLock&&pv){dx=e.clientX-pv.x;dy=e.clientY-pv.y;}
  else return;
  if(!dx&&!dy)return;
  if(Math.abs(dx)+Math.abs(dy)>400)return;/* the odd huge jump some browsers report */
  mouse.dx+=dx;mouse.dy+=dy;
 });
 document.addEventListener('mouseout',e=>{if(!e.relatedTarget)last=null;});
 canvas.addEventListener('mousedown',e=>{syncMods(e);if(e.button===0)mouse.fire=true;if(e.button===2)mouse.ads=mouse.adsToggle?!mouse.ads:true;});/* aim mode: hold, or click to switch */
 addEventListener('mouseup',e=>{if(e.button===0)mouse.fire=false;if(e.button===2&&!mouse.adsToggle)mouse.ads=false;});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
}
/* the browser refuses the lock for about a second after Esc, and without a fresh click. Then the free pointer turns the view for the moment
   (it stops at the edge of the window) and the next click tries again; where it never works (an embedded page) three clicks are enough to know */
let refused=0;
export function lock(click){
 if(document.body.classList.contains('touch')){mouse.noLock=true;return;}/* phones: no pointer lock, the touch controls turn the view */
 if(click&&refused>=3)return;mouse.noLock=false;const no=()=>{if(!mouse.locked){mouse.noLock=true;if(click)refused++;}};
 try{const r=canvas.requestPointerLock({unadjustedMovement:true});if(r&&r.catch)r.catch(()=>{try{const r2=canvas.requestPointerLock();if(r2&&r2.catch)r2.catch(no);}catch(e){no();}});}
 catch(e){try{canvas.requestPointerLock();}catch(e2){no();}}
}
/* touch controls feed the same inputs: a fresh press (slide), and the joystick (x right, z back, length up to 1) */
export function press(code){taps[code]=true;}
export const stick={x:0,z:0,on:false};
export function releaseAll(){clearKeys();mouse.fire=mouse.ads=false;stick.x=stick.z=0;stick.on=false;}
export function takeMouse(){const d={dx:mouse.dx,dy:mouse.dy};mouse.dx=mouse.dy=0;return d;}
