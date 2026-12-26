/* the year's theme seasons, one after the other: when each is on and everything that is its own. A season opens and closes by itself on its
   day. The day comes from the web server that sends the game, so a device with a wrong clock sees what everybody else sees. */
import {ADM,PREVIEW} from './meta.js';
const ls=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
/* unit: what is collected; body: its class on the page (colours, see ui.css); cap: the strip lying on buttons [file, width, height, where its edge is];
   lob: the lobby's picture and light (lobbybg.js); title: the one from the box; wear: what computer players put on now and then, looks: their markers */
export const SEASONS=[
 {id:'xmas26',n:'聖誕季',from:'2026-12-20',to:'2027-01-06',cost:10,mode:'snow',odds:[46,32,16,6],unit:'雪花',body:'xmas',title:{id:'santa',n:'聖誕老人'},film:'box_open',lid:2.75,
  cap:['x_snow',1034,165,50],wear:'santa',looks:[['std','xmas']],hat:1,maps:['snow'],
  lob:{img:'lob_xmas',hx:.5,hy:.507,scr:[.37,.34,.63,.535],sky:0xd9ecee,gnd:0x3a2c1c,amb:.6,key:0xffe6c4,keyI:3.1,keyP:[-1.9,4,-2.6],rim:0x5fe6ee,rimI:3,rimP:[2.2,2.4,3],dust:0xffe9bd}},
 {id:'tea27',n:'珍珠奶茶季',from:'2027-01-06',to:'2027-02-01',cost:10,mode:'pearl',odds:[46,32,16,6],unit:'珍珠',body:'tea',title:{id:'teaking',n:'珍奶大王'},film:'box_tea',lid:2.7,
  cap:['x_milk',1024,257,14,1.2],wear:'tea',looks:[['std','tea'],['rapid','boba']],
  lob:{img:'lob_tea',hx:.5,hy:.517,scr:[.403,.253,.597,.45],sky:0xffe9cc,gnd:0x3a2a1c,amb:.62,key:0xffe0b4,keyI:3.2,keyP:[-1.9,4,-2.6],rim:0x7fe8ea,rimI:2.6,rimP:[2.2,2.4,3],dust:0xffdca0}}
];
let off=+ls('ps2_clk')||0;
/* how far this device's clock is off, asked once when the page opens (a small file that is never kept anywhere) */
export const clock=(async()=>{try{const t0=Date.now(),r=await Promise.race([fetch('robots.txt?c='+t0,{method:'HEAD',cache:'no-store'}),new Promise((_,no)=>setTimeout(no,2500))]),d=Date.parse(r.headers.get('date'));
 if(Number.isFinite(d)&&d>Date.UTC(2026,11,20)){const o=d+1000*Math.max(0,+r.headers.get('age')||0)-(t0+Date.now())/2;off=Math.abs(o)>3e5?Math.round(o):0;try{localStorage.setItem('ps2_clk',off);}catch(e){}}}catch(e){}})();
export const today=()=>Date.now()+off;
/* midnight in Taiwan, wherever the player is */
const day=s=>Date.parse(s+'T00:00:00+08:00');
/* in the mode that opens everything, any season can be looked at before its time */
const forced=()=>ADM||/^(127\.0\.0\.1|localhost)$/.test(location.hostname)?(v=>v==='date'?null:v||PREVIEW||null)(ls('ps2_sea')):null;
export const season=()=>{const f=forced();if(f)return SEASONS.find(s=>s.id===f)||null;const t=today();return SEASONS.find(s=>t>=day(s.from)&&t<day(s.to))||null;};
/* open from this day on (in a season looked at before its time: as if that day had come) */
export const since=d=>{const f=forced()&&season();return (f?day(f.from):today())>=day(d);};
export const daysLeft=s=>Math.max(1,Math.ceil((day(s.to)-Math.max(today(),day(s.from)))/864e5));
export const seasonMode=m=>{const s=season();return !!s&&s.mode===m;};
/* holidays inside a season: a present for everybody who opens the game on those days, once each */
export const EVENTS=[
 {id:'break27',from:'2027-01-20',to:'2027-01-27',n:'寒假開始了！',t:'放假就來打一場。這份禮物送給每一位玩家。',coins:300,sea:40}];
export const eventNow=()=>{const t=today();return EVENTS.find(e=>t>=day(e.from)&&t<day(e.to))||null;};
