/* the server stood still from 25 to 31 December 2026: a letter to everybody who was there, with an outfit that is never given out again.
   Who was there: a save from before this version carries no date (meta.js gives it t0 = 1), a newer one says when it began; and the server
   knows who it had seen before (vet). Someone who starts in 2027 does not get it. */
import {SAVE,persist} from './meta.js';
import {sfx} from './sound.js';
const $=id=>document.getElementById(id),END=Date.UTC(2026,11,31,16);/* 1 January 2027, 00:00 in Taipei */
let H=null,vet=false,after=null;
const mine=()=>(SAVE.own.outfit||[]).includes('storm'),was=()=>vet||SAVE.t0<END&&(SAVE.t0===1||SAVE.st.m>0||Date.now()<END&&/github\.io$/i.test(location.hostname));/* on the copy everybody's save is new, so while the server is down everybody there reads it at once; elsewhere somebody new reads it after the first match */
export const sawBefore=()=>{vet=true;};
export function offerLetter(then){if(mine()||!was())return false;after=then;$('sryGo').hidden=false;$('sryOk').hidden=true;$('sorry').hidden=false;$('sorry').querySelector('.sry-t').scrollTop=0;return true;}
const close=()=>{$('sorry').hidden=true;const f=after;after=null;if(f)f();};
export function initSorry(h){H=h;$('sryX').onclick=$('sryOk').onclick=close;
 $('sryGo').onclick=()=>{if(!mine())SAVE.own.outfit.push('storm');SAVE.eq.outfit='storm';persist();sfx.title&&sfx.title();H.equip();$('sryGo').hidden=true;$('sryOk').hidden=false;H.toast('拿到傳奇造型「風暴元老」，已經幫你穿上了！');};}
