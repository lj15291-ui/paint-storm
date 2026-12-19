/* 故事模式 from the old version: three chapters of the club season. Each chapter is a match with set rules, a talk before it
   and after it; a win unlocks the next chapter, enough eliminations earn the second star; stars pay coins the first time. */
import {G} from './game.js';
import {SAVE,persist,addCoins} from './meta.js';

const $=id=>document.getElementById(id);
const WHO={fe:{n:'小楓',r:'社長',c:'#ff5c8a'},co:{n:'教練',r:'漆彈社',c:'#f2b705'},kai:{n:'阿凱',r:'社內第二強',c:'#3fa9ff'},me:{n:'我',r:'新社員',c:'#e8ecf4'}};
export const CHAP=[
{t:'第一章　入社測試',d:'淘汰賽 · 新手難度 · 先贏 2 回合',m:'elim',df:0,wr:2,rw:100,goal:2,
 pre:[['fe','你就是新來的？歡迎加入漆彈社！我是社長小楓。'],['fe','社團有個傳統：新人要跟新生組打一場入社測試。規則很簡單，先贏 2 回合就過關。'],['co','先戴好面罩再上場。漆彈是運動，安全第一，別亂衝，看清楚再動。'],['me','（深呼吸……面罩戴好、槍檢查好，上場！）']],
 win:[['fe','漂亮！掩體用得很穩，你過關了！'],['co','記住這種感覺：不是靠蠻力，是靠判斷。'],['kai','哼，新人運氣不錯。下次練習賽，我們來比奪旗。']],
 lose:[['fe','沒關係，每個人第一次都會緊張。'],['co','想想剛才是在哪裡被打到的，再來一次。']]},
{t:'第二章　社內奪旗賽',d:'奪旗賽 · 標準難度 · 先贏 3 回合',m:'ctf',df:1,wr:3,rw:150,goal:3,
 pre:[['kai','我是阿凱，社內第二強。聽說你贏了入社測試？'],['kai','敢不敢跟我們比奪旗？輸的人要請大家喝飲料。'],['fe','奪旗的重點是分工：一個人去搶旗，其他人掩護，不要全部擠在一起。'],['me','好，我們來。']],
 win:[['kai','……好吧，你贏了。飲料我請。'],['fe','你看，大家一起打的時候，比一個人強多了。'],['co','下個月有校際盃，我想讓你們這組上場。']],
 lose:[['kai','哈！飲料就拜託你了。'],['fe','別氣餒，溝通和分工才是關鍵，再試一次。']]},
{t:'第三章　校際盃決賽',d:'淘汰賽 · 地獄難度 · 先贏 3 回合',m:'elim',df:2,wr:3,rw:300,goal:3,
 pre:[['co','決賽對手是去年的冠軍，每個人都很強。'],['kai','我們社團的名聲，就靠這場了。'],['fe','別怕，我們練了一整個學期。一起打。'],['me','我們可以的。']],
 win:[['fe','我們是冠軍！！！'],['kai','我服了你。以後我也要跟你練。'],['co','比賽會結束，但你們學到的：練習、溝通、信任隊友，這些會跟你一輩子。'],['me','（這個學期，我找到了一群很棒的夥伴。）']],
 lose:[['co','差一點。冠軍也是從輸球開始的。'],['fe','休息一下，我們再來一次。']]}];

/* ---------- talk: one line at a time, typed out; click, Space or Enter to go on ---------- */
let D=null;
function line(){
 const [w,txt]=D.lines[D.i],p=WHO[w];
 $('dlgA').textContent=p.n.slice(0,1);$('dlgA').style.background=p.c;$('dlgN').innerHTML=`${p.n}<small>${p.r}</small>`;
 D.txt=txt;D.k=0;$('dlgT').textContent='';clearInterval(D.tm);
 D.tm=setInterval(()=>{D.k=Math.min(D.txt.length,D.k+1);$('dlgT').textContent=D.txt.slice(0,D.k);if(D.k>=D.txt.length)clearInterval(D.tm);},28);
}
function next(){if(!D)return;if(D.k<D.txt.length){D.k=D.txt.length;$('dlgT').textContent=D.txt;clearInterval(D.tm);return;}D.i++;if(D.i>=D.lines.length)end();else line();}
function end(){if(!D)return;clearInterval(D.tm);const d=D.done;D=null;$('dlg').hidden=true;d&&d();}
export function talk(lines,title,done){D={lines,i:0,done};$('dlgH').textContent=title||'';$('dlg').hidden=false;line();}
addEventListener('keydown',e=>{if(!D)return;if(e.code==='Space'||e.code==='Enter'){e.preventDefault();next();}if(e.code==='Escape')end();});

/* ---------- the chapter list ---------- */
let H=null;
export function initStory(h){
 H=h;
 $('dlg').addEventListener('click',e=>{if(e.target.id==='dlgSkip')end();else next();});
 $('storyX').onclick=()=>{$('story').hidden=true;};
}
export function openStory(){
 const el=$('storyL');
 el.innerHTML=CHAP.map((c,i)=>{const lk=i>SAVE.story.c,st=SAVE.story.s[i]||0;
  return `<button class="chp${lk?' lock':''}" data-i="${i}"><span class="n">${i+1}</span><span class="t"><b>${lk?'🔒 ':''}${c.t}</b><small>${c.d}</small></span><span class="stars">${'★'.repeat(st)}${'☆'.repeat(2-st)}</span></button>`;}).join('');
 for(const b of el.children)b.onclick=()=>{if(b.classList.contains('lock'))return;startChapter(+b.dataset.i);};
 $('story').hidden=false;
}
export function startChapter(i){
 const c=CHAP[i];$('story').hidden=true;
 G.story={i};G.mode=c.m;G.diff=c.df;G.winAt=c.wr;
 talk(c.pre,c.t,()=>H.play());
}
/* after a story match: stars and coins, the talk, then the result screen with the chapter buttons */
export function storyOver(r,show){
 const i=G.story.i,c=CHAP[i],win=r.win>0;
 let stars=0,gain=0;
 if(win){stars=r.stats.elims>=c.goal?2:1;const was=SAVE.story.s[i]||0;
  if(was<1)gain+=c.rw;if(stars>=2&&was<2)gain+=Math.round(c.rw/2);if(!gain)gain=Math.round(c.rw*.2);
  SAVE.story.s[i]=Math.max(was,stars);if(SAVE.story.c<=i&&i<CHAP.length-1)SAVE.story.c=i+1;persist();if(gain)addCoins(gain);}
 const info={stars,gain,goal:c.goal,next:win&&i<CHAP.length-1?i+1:null,title:c.t};
 talk(win?c.win:c.lose,c.t,()=>show(info));
}
