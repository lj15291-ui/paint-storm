/* every sound is made on the spot (no audio files to download). Sounds that happen somewhere on the field take their place as
   {x,y,z}: they come from the left or the right, get quieter and duller with distance and duller still from behind. */
let ac=null,master=null,vol=.8,wet=null,NB=null,voices=0;
export function setVolume(v){vol=v;if(master)master.gain.value=.62*vol;}
let ambVol=.7;export function setAmbience(v){ambVol=v;if(AMB.g&&ac)AMB.g.gain.setTargetAtTime(v,ac.currentTime,.2);}
/* where you are and which way you look (set by the game every frame) */
const L={x:0,y:1.6,z:0,yaw:0};
export function listener(x,y,z,yaw){L.x=x;L.y=y;L.z=z;L.yaw=yaw;}

/* master -> compressor -> speakers, with a send to a short room reverb (an indoor arena; much drier outdoors) */
export function audioOn(){if(ac){if(ac.state==='suspended')ac.resume().catch(()=>{});return;}
 try{ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.62*vol;
 const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.18;master.connect(comp);comp.connect(ac.destination);
 const len=ac.sampleRate*1.1|0,ir=ac.createBuffer(2,len,ac.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)*(i<ac.sampleRate*.012?0:1);}
 const cv=ac.createConvolver();cv.buffer=ir;wet=ac.createGain();wet.gain.value=.22;wet.connect(cv);cv.connect(comp);
 /* one stretch of noise that every hiss, crack and step takes a piece of */
 NB=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);{const d=NB.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;}
 if(AMB.want)ambience(AMB.want);}catch(e){ac=null;}}
/* a way out for one sound at a place on the field; null = too far to hear */
function at(P,ref=5,max=48){
 if(!ac||!P)return master;const dx=P.x-L.x,dy=(P.y==null?1.2:P.y)-L.y,dz=P.z-L.z,d=Math.hypot(dx,dy,dz);if(d>max)return null;
 const c=Math.cos(L.yaw),s=Math.sin(L.yaw),h=Math.hypot(dx,dz)||1,side=(dx*c-dz*s)/h,front=(-dx*s-dz*c)/h;
 const g=ac.createGain();g.gain.value=ref/(ref+Math.max(0,d-1))*Math.min(1,(max-d)/8);
 const lp=ac.createBiquadFilter();lp.type='lowpass';lp.frequency.value=Math.max(650,15000*Math.exp(-d/26)*(front<0?1+.5*front:1));g.connect(lp);
 let end=lp;if(ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=side*.9*Math.min(1,d/1.2);lp.connect(p);end=p;}
 end.connect(master);if(wet){const w=ac.createGain();w.gain.value=Math.min(1.6,.5+d/16);end.connect(w);w.connect(wet);}
 g.dry=true;return g;
}
function noise(dur,f0,f1,v,type='bandpass',q=1,rv=true,to=master,delay=0){
 if(!ac||!to||voices>46)return;const t=ac.currentTime+delay,s=ac.createBufferSource();s.buffer=NB;
 const f=ac.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(40,f1),t+dur);
 const g=ac.createGain();g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(v*.12+.0001,t+dur*.5);g.gain.exponentialRampToValueAtTime(.0008,t+dur);
 s.connect(f);f.connect(g);g.connect(to);if(wet&&rv&&!to.dry)g.connect(wet);voices++;s.onended=()=>{voices--;};s.start(t,Math.random()*1.6,dur+.02);
}
function tone(f0,f1,dur,v,type='sine',delay=0,rv=false,to=master){if(!ac||!to||voices>46)return;const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);
 g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(v,t+.004);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(to);if(wet&&rv&&!to.dry)g.connect(wet);voices++;o.onended=()=>{voices--;};o.start(t);o.stop(t+dur+.02);}

/* how each marker sounds: crack pitch, thump pitch, crack length, how loud, hiss of gas after it */
const GUNS={std:[3400,150,.05,1,.12],rapid:[4300,190,.035,.82,.09],tact:[3000,128,.06,1.05,.13],heavy:[2500,104,.07,1.12,.15],shot:[1500,84,.11,1.3,.2],snp:[1900,82,.13,1.35,.24],giant:[2100,80,.08,1.2,.14]};
/* paint on the floor of each place: [filter, from, to, length, loudness] */
const FLOOR={shop:['bandpass',420,190,.055,.5],arena:['lowpass',900,260,.075,.3],forest:['bandpass',2400,900,.1,.34],snow:['bandpass',1850,820,.16,.36]};
let surf='arena';export function surface(s){surf=FLOOR[s]?s:'arena';if(wet)wet.gain.value=surf==='arena'?.22:surf==='shop'?.14:surf==='snow'?.05:.07;}
export const sfx={
 /* a shot: the air valve's sharp crack, a low thump, a short hiss of gas; slightly different every time. P: someone else's */
 shoot(v=1,gun='std',P=null){const G=GUNS[gun]||GUNS.std,p=.92+Math.random()*.16,to=P?at(P,6,46):master;if(!to)return;v*=G[3];
  noise(G[2],G[0]*p,900,.6*v,'bandpass',1.1,true,to);tone(G[1]*p,G[1]*.36,.08+G[4]*.2,.34*v,'triangle',0,false,to);if(!P)noise(G[4]+.04,6000,3000,.13*v,'highpass',.7,true,to,.012);},
 /* your ball on someone: body two quick bright ticks, head a clear high ping, a plate a dull clank */
 hit(kind='b'){if(kind==='h'){tone(2093,2093,.16,.2,'triangle',0,true);tone(3136,3136,.2,.11,'sine',.03,true);noise(.03,5200,3800,.18,'bandpass',2);}
  else if(kind==='p'){tone(620,540,.12,.17,'square');tone(930,900,.16,.09,'triangle',.01,true);noise(.05,1800,1200,.2,'bandpass',3);}
  else{tone(1650,1500,.045,.16,'square');tone(2300,2100,.05,.12,'square',.035);}},
 /* hit on you: a wet slap and a dull knock */
 hurt(){noise(.16,1200,250,.55,'lowpass',.8);tone(110,60,.12,.3,'sine');noise(.07,3000,900,.2,'bandpass',1.2);},
 reload(){noise(.05,3000,2000,.3,'highpass');setTimeout(()=>noise(.06,2500,1500,.3,'highpass'),260);},
 /* the marker goes from one hand to the other: a rub of the glove, then the grip */
 swap(){noise(.09,1500,600,.2,'bandpass',.8);setTimeout(()=>{noise(.035,2300,1500,.24,'bandpass',2);tone(230,170,.045,.09,'triangle');},170);},
 slide(P){const F=surf==='snow'?[2600,800]:surf==='forest'?[1600,500]:[700,250];noise(.5,F[0],F[1],.35,'lowpass',.5,false,P?at(P):master);},
 step(v=1,P=null,n=0){const F=FLOOR[surf],k=.88+Math.random()*.24,to=P?at(P,3.2,17):master;if(!to)return;noise(F[3],F[1]*k,F[2]*k,F[4]*v,F[0],surf==='arena'?.8:.6,false,to);
  if(surf==='snow'){/* snow creaks: the crust gives way in many small cracks */for(let i=0;i<5;i++)noise(.016+Math.random()*.022,3300+Math.random()*3200,2300,.1*v*(1-i*.12),'bandpass',1.7,false,to,.01+Math.random()*.11);tone(64*k,42,.07,.13*v,'sine',0,false,to);return;}
  tone((n%2?92:84)*k,46,.06,.16*v,'sine',0,false,to);if(surf==='shop')tone((n%2?210:188)*k,120,.045,.13*v,'triangle',.004,false,to);if(surf==='forest'&&Math.random()<.4)noise(.03,5200,3000,.1*v,'highpass',.7,false,to,.02);},
 land(){noise(.09,700,200,.4,'lowpass',.8,false);tone(90,45,.1,.3,'sine');},
 /* one of theirs going past your ear */
 whizz(P,k=1){const to=at(P,2.4,12);if(!to)return;noise(.13,3200,900,.5*Math.max(.25,k),'bandpass',2.2,false,to);},
 /* an elimination you made: a rising two-note chime (a third note and a crack for a headshot); a title adds a bright chord */
 elim(head,title,streak=1){const u=Math.pow(2,Math.min(5,streak-1)*2/12);tone(880*u,880*u,.12,.2,'triangle');tone(1320*u,1320*u,.16,.2,'triangle',.07,true);if(head){tone(1760*u,1760*u,.2,.16,'triangle',.14,true);noise(.05,5000,3000,.18,'highpass');}
  noise(.18,500,120,.34,'lowpass',.9);if(title)this.title(.28);},
 title(d=0){for(const [f,k] of [[523,0],[659,.06],[784,.12],[1047,.2]])tone(f,f,.5,.12,'sawtooth',d+k,true);},
 /* reload steps: the hopper lid (open/shut), the pod's cap, one ball dropping in, the empty pod hitting the ground */
 /* markers with effects of their own. The train: a chuff of steam with every shot, its whistle when it is loaded again; the snow marker: a soft
    fluff and a tiny chime */
 gunfx(fx,P=null){const to=P?at(P,5,26):master;if(!to)return;if(fx==='snow'){noise(.11,5200,2600,.10,'bandpass',.9,false,to,.012);tone(2600+Math.random()*900,3900,.09,.022,'sine',.02,false,to);return;}noise(.15,2600+Math.random()*500,900,.17,'bandpass',.8,false,to,.015);noise(.09,520,260,.2,'lowpass',.9,false,to,.01);},
 whistle(v=1){if(!ac)return;for(const [t0,d] of [[0,.13],[.2,.42]])for(const [f,k] of [[523,1],[659,.8],[784,.7],[988,.4]]){const t=ac.currentTime+t0,o=ac.createOscillator(),g=ac.createGain();o.type='triangle';o.frequency.setValueAtTime(f*.94,t);o.frequency.linearRampToValueAtTime(f,t+.05);o.frequency.linearRampToValueAtTime(f*.985,t+d);g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.05*k*v,t+.035);g.gain.setValueAtTime(.05*k*v,t+d-.05);g.gain.linearRampToValueAtTime(.0001,t+d+.07);o.connect(g);g.connect(master);if(wet)g.connect(wet);o.start(t);o.stop(t+d+.1);}
  noise(.5,3400,2600,.03*v,'bandpass',1.2,false,master,.02);},
 lid(o){noise(.04,o?1800:1200,o?2600:700,.35,'bandpass',2);tone(o?520:380,o?700:260,.05,.12,'square');},
 cap(){noise(.03,3200,4200,.28,'bandpass',3);},
 ball(){noise(.025,2200+Math.random()*900,1500,.16,'bandpass',4,false);tone(1900+Math.random()*500,1400,.03,.04,'sine');},
 toss(){setTimeout(()=>{noise(.08,600,300,.25,'lowpass',1);tone(240,180,.06,.1,'sine');},380);},
 empty(){noise(.03,2600,1800,.22,'bandpass',4);},
 /* a ball bursting somewhere */
 splat(P){const to=at(P,2.6,25);if(!to)return;const k=.85+Math.random()*.3;noise(.07,1500*k,380,.42,'bandpass',.9,true,to);noise(.03,3800,2000,.12,'highpass',.8,false,to);},
 /* the round: three beeps and the air horn, the last seconds, the end */
 beep(last){tone(last?1175:784,last?1175:784,last?.3:.11,.16,'triangle',0,true);},
 pump(){noise(.05,1500,900,.2,'bandpass',1.4);tone(190,120,.05,.1,'square');setTimeout(()=>{noise(.06,2300,1300,.24,'bandpass',1.6);tone(260,170,.05,.11,'square');},130);},
 horn(){for(const [f,v] of [[311,.13],[392,.12],[466,.1],[156,.14]])tone(f*1.006,f*.994,.75,v,'sawtooth',0,true);noise(.6,900,600,.08,'bandpass',.8);},
 tick(n){tone(n<=3?1320:990,n<=3?1320:990,.05,.1,'square');},
 win(){for(const [f,k,d] of [[523,0,.18],[659,.12,.18],[784,.24,.2],[1047,.36,.6],[784,.36,.6]])tone(f,f,d,.15,'triangle',k,true);},
 lose(){for(const [f,k,d] of [[392,0,.22],[349,.18,.22],[294,.36,.6]])tone(f,f*.985,d,.15,'triangle',k,true);},
 /* a pearl picked up (a soft round pop, higher with each one you carry); a pearl falling into the cup */
 pearl(P,n=1){const to=P?at(P,3,18):master;if(!to)return;const f=300*Math.pow(1.12,n);tone(f,f*1.9,.09,P?.09:.17,'sine',0,false,to);tone(f*2.5,f*3,.05,P?.03:.06,'triangle',.05,false,to);},
 plop(P){const to=P?at(P,5,34):master;if(!to)return;tone(420,150,.11,P?.12:.2,'sine',0,false,to);noise(.13,900,380,P?.07:.12,'bandpass',.9,false,to,.03);tone(230,520,.09,P?.05:.09,'sine',.09,false,to);},
 flag(good){if(good){tone(660,660,.1,.16,'square');tone(990,990,.2,.14,'square',.1,true);}else{tone(440,440,.14,.16,'square');tone(330,330,.24,.16,'square',.14,true);}},
 freeze(P){const to=P?at(P,8,60):master;if(!to)return;noise(.22,5200,1800,.4,'bandpass',1.4,true,to);for(const [f,d] of [[2637,0],[3136,.05],[3951,.1]])tone(f,f*.98,.3,.1,'sine',d,true,to);tone(180,70,.16,.3,'triangle',0,false,to);},
 /* somebody changes colour: a big wet splash and a slide up */
 dye(P){const to=P?at(P,9,60):master;if(!to)return;noise(.34,900,240,.55,'lowpass',.9,true,to);noise(.2,3200,900,.3,'bandpass',1,true,to,.05);tone(180,720,.24,.2,'sine',.03,false,to);tone(523,784,.2,.12,'triangle',.18,true,to);},
 /* paint coming off a team-mate */
 wash(){noise(.07,2600,4200,.16,'bandpass',1.4,false);tone(988,1319,.07,.08,'sine');},
 thaw(P){const to=P?at(P,8,60):master;if(!to)return;noise(.16,2400,5200,.3,'bandpass',1.2,true,to);for(const [f,d] of [[784,0],[988,.06],[1319,.12]])tone(f,f,.22,.13,'triangle',d,true,to);},
 ping(P){const to=P?at(P,14,90):master;if(!to)return;tone(1480,1480,.09,.18,'sine',0,true,to);tone(1976,1976,.16,.16,'sine',.09,true,to);},
 /* menus */
 ui(k){if(k==='go'){tone(392,784,.12,.14,'triangle');tone(1175,1175,.16,.1,'triangle',.09,true);}else if(k==='coin'){tone(1319,1319,.07,.12,'square');tone(1976,1976,.22,.11,'square',.07,true);}
  else if(k==='up'){for(const [f,d] of [[587,0],[740,.09],[880,.18],[1175,.27]])tone(f,f,.3,.13,'triangle',d,true);}else tone(880,760,.035,.07,'triangle');},
};

/* ---------- the place itself: the hall's hum and air, or wind in the trees and birds ---------- */
const AMB={want:null,on:null,g:null,nodes:[],tm:0};
export function ambience(kind){
 AMB.want=kind;if(!ac)return;if(AMB.on===kind)return;AMB.on=kind;clearTimeout(AMB.tm);
 for(const n of AMB.nodes)try{n.stop?n.stop(ac.currentTime+.6):0;}catch(e){}AMB.nodes=[];
 if(AMB.g){const g=AMB.g;g.gain.setTargetAtTime(0,ac.currentTime,.15);setTimeout(()=>{try{g.disconnect();}catch(e){}},1200);AMB.g=null;}
 if(!kind)return;
 const G=ac.createGain();G.gain.value=0;G.gain.setTargetAtTime(ambVol,ac.currentTime,.8);G.connect(master);AMB.g=G;
 const bed=(type,f,q,v,lfo,dep)=>{const s=ac.createBufferSource();s.buffer=NB;s.loop=true;const fl=ac.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=ac.createGain();g.gain.value=v;s.connect(fl);fl.connect(g);g.connect(G);s.start(0,Math.random());AMB.nodes.push(s);
  if(lfo){const o=ac.createOscillator(),og=ac.createGain();o.frequency.value=lfo;og.gain.value=v*dep;o.connect(og);og.connect(g.gain);o.start();AMB.nodes.push(o);}};
 if(kind==='forest'){
  bed('bandpass',420,.5,.07,.11,.6);bed('highpass',3200,.4,.012,.17,.7);bed('lowpass',160,.6,.07,.07,.5);
  /* birds: a few short whistles now and then, from anywhere around */
  const bird=()=>{if(AMB.on!=='forest'||!ac)return;const p=ac.createStereoPanner?ac.createStereoPanner():null;if(p){p.pan.value=Math.random()*1.8-.9;p.connect(G);}const to=p||G,b=2300+Math.random()*2200,n=2+Math.random()*5|0,k=Math.random()<.5?1.18:.84,gap=.09+Math.random()*.1;
   for(let i=0;i<n;i++)tone(b*(1+(i%2)*.06),b*k,gap*.8,.018+Math.random()*.02,'sine',i*gap,false,to);AMB.tm=setTimeout(bird,1400+Math.random()*5200);};
  AMB.tm=setTimeout(bird,900);
 }else if(kind==='shop'){/* fridges, a murmur of voices, a shaker or a glass now and then */
  bed('lowpass',130,.7,.1,.05,.2);bed('bandpass',480,.9,.03,.23,.6);bed('bandpass',900,1.1,.014,.37,.7);
  const clink=()=>{if(AMB.on!=='shop'||!ac)return;const p=ac.createStereoPanner?ac.createStereoPanner():null;if(p){p.pan.value=Math.random()*1.8-.9;p.connect(G);}const to=p||G;if(Math.random()<.4)for(let i=0;i<9;i++)noise(.05,3000,1700,.05,'bandpass',.9,false,to,i*.13);else{const f=1900+Math.random()*1500;tone(f,f*.995,.35,.018,'sine',0,false,to);tone(f*2.71,f*2.7,.2,.009,'sine',0,false,to);}AMB.tm=setTimeout(clink,2600+Math.random()*7000);};AMB.tm=setTimeout(clink,1500);
 }else{bed('lowpass',110,.7,.16,.05,.2);bed('bandpass',620,.35,.016,.09,.3);bed('bandpass',2400,.5,.004,.13,.4);
  for(const [f,v] of [[60,.012],[120,.008]]){const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=f;g.gain.value=v;o.connect(g);g.connect(G);o.start();AMB.nodes.push(o);}}
}
