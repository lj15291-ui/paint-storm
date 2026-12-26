/* Painted snow that lies on a button or a panel.
   The strip (assets/ui/x_snow.webp, it repeats sideways) is laid column by column along the real upper edge of the thing: round corners,
   slanted sides. It gets thinner toward both ends and rests on the corners, so it never floats beside the shape. Drawn once for each size. */
let SRC='assets/ui/x_snow.webp',SW=1034,SH=165,LINE=50/SH;/* LINE: where in the strip the edge of the thing lies. Every season has a strip of its own (snow, milk foam …) */
let img=null;const waiting=[];
function strip(f){if(img&&img.complete&&img.naturalWidth)return f();waiting.push(f);if(img)return;img=new Image();img.crossOrigin='anonymous';img.onload=()=>{for(const g of waiting.splice(0))g();};img.src=SRC;}
/* the upper edge seen from above: how far below the top it is at each place. w,h size, r corner, k slant (sideways per px down, 0 = upright) */
function edge(w,h,r,k,step){const P=[],X=(x,y)=>x+(h/2-y)*k,put=(x,y)=>P.push([X(x,y),y]);
 r=Math.min(r,w/2,h/2);for(let i=0;i<=24;i++){const a=Math.PI/2*(1-i/24)*.96;put(r-r*Math.sin(a),r-r*Math.cos(a));}for(let i=0;i<=24;i++){const a=Math.PI/2*i/24*.96;put(w-r+r*Math.sin(a),r-r*Math.cos(a));}
 let L=1e9,R=-1e9;for(const p of P){L=Math.min(L,p[0]);R=Math.max(R,p[0]);}
 const n=Math.max(1,Math.ceil((R-L)/step)),Y=new Float32Array(n).fill(1e9);
 for(let i=0;i+1<P.length;i++){let [a,b]=[P[i],P[i+1]];if(b[0]<a[0])[a,b]=[b,a];for(let q=Math.max(0,Math.ceil((a[0]-L)/step-.5));q<n&&L+(q+.5)*step<=b[0];q++){const x=L+(q+.5)*step,y=a[1]+(b[1]-a[1])*(b[0]>a[0]?(x-a[0])/(b[0]-a[0]):0);if(y<Y[q])Y[q]=y;}}
 for(let q=1;q<n;q++)if(Y[q]>1e8)Y[q]=Y[q-1];for(let q=n-2;q>=0;q--)if(Y[q]>1e8)Y[q]=Y[q+1];return {L,R,n,Y};}
/* el: the thing; size: height of the strip on a big and on a low window; r: corner; slant: degrees like skewX; host: put the picture there instead (el scrolls or cuts) */
export function snowcap(el,{size=[27,20],r=0,slant=0,host=null,strip:st=null}={}){
 if(st&&!img){SRC='assets/ui/'+st[0]+'.webp';SW=st[1];SH=st[2];LINE=st[3]/SH;}
 const c=document.createElement('canvas'),k=Math.tan(slant*Math.PI/180),off=Math.random()*SW;c.className='snowcap';c.setAttribute('aria-hidden','true');let was='';
 const lay=()=>{const w=el.offsetWidth,h=el.offsetHeight;if(!w||!h)return;const H=Math.round(Math.min(innerHeight<=520?size[1]:size[0],h*.4)),R=r||parseFloat(getComputedStyle(el).borderTopLeftRadius)||0,d=Math.min(3,Math.max(2,(devicePixelRatio||1)*(w<420?1.5:1)));
  const up=Math.ceil(H*LINE)+2,dn=Math.ceil(H*(1-LINE)+R)+3,E=edge(w,h,R,k,1/d),x0=Math.floor(E.L)-1;
  if(host){c.style.left=el.offsetLeft+x0+'px';c.style.top=el.offsetTop-up+'px';}/* el's offsetParent is host */else{c.style.left=x0-el.clientLeft+'px';c.style.top=-up-el.clientTop+'px';}
  const key=[w,h,H,R,d].join();if(key===was)return;was=key;
  const cw=Math.ceil(E.R)+1-x0,ch=up+dn;c.width=Math.round(cw*d);c.height=Math.round(ch*d);c.style.width=cw+'px';c.style.height=ch+'px';
  const s=document.createElement('canvas'),sw=Math.round(SW*H/SH*d),sh=Math.round(H*d);s.width=sw;s.height=sh;const q=s.getContext('2d');q.imageSmoothingQuality='high';q.drawImage(img,0,0,sw,sh);
  const g=c.getContext('2d'),T=Math.max(6,Math.min(R*1.15,w/3)),o=Math.floor(off/SW*sw),X0=Math.round((E.L-x0)*d);g.imageSmoothingQuality='high';
  for(let i=0;i<E.n;i++){const e=Math.min(i+.5,E.n-i-.5)/d/T,t=e>=1?1:Math.sqrt(1-(1-e)*(1-e)),y=(up+E.Y[i])*d-LINE*sh*t;g.drawImage(s,(o+i)%sw,0,1,sh,X0+i,y,1,sh*t);}
 };
 const again=()=>strip(lay);(host||el).append(c);const ro=new ResizeObserver(again);ro.observe(el);if(host)ro.observe(host);else new MutationObserver(()=>{if(c.parentNode!==el)el.append(c);}).observe(el,{childList:true});addEventListener('resize',again);again();return c;
}
