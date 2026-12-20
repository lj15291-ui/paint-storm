/* synthesised sounds (no audio files to download): marker pop, hit, hurt, reload, slide */
let ac=null,master=null,vol=.8;
/* effects volume from the settings (0..1) */
export function setVolume(v){vol=v;if(master)master.gain.value=.62*vol;}
/* master -> compressor -> speakers, with a send to a short room reverb (an indoor arena) */
let wet=null;
export function audioOn(){if(ac)return;try{ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.62*vol;
 const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.18;master.connect(comp);comp.connect(ac.destination);
 const len=ac.sampleRate*1.1|0,ir=ac.createBuffer(2,len,ac.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)*(i<ac.sampleRate*.012?0:1);}
 const cv=ac.createConvolver();cv.buffer=ir;wet=ac.createGain();wet.gain.value=.22;wet.connect(cv);cv.connect(comp);}catch(e){ac=null;}}
function noise(dur,f0,f1,vol,type='bandpass',q=1,rv=true){
 if(!ac)return;const t=ac.currentTime,n=Math.max(1,ac.sampleRate*dur|0),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
 for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
 const s=ac.createBufferSource();s.buffer=b;const f=ac.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(40,f1),t+dur);
 const g=ac.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+dur);s.connect(f);f.connect(g);g.connect(master);if(wet&&rv)g.connect(wet);s.start(t);
}
function tone(f0,f1,dur,vol,type='sine',delay=0,rv=false){if(!ac)return;const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.004);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(master);if(wet&&rv)g.connect(wet);o.start(t);o.stop(t+dur+.02);}
export const sfx={
 /* a marker shot: the air valve's sharp crack, a low thump, a short hiss of gas; slightly different every shot */
 shoot(v=1){const p=.92+Math.random()*.16;noise(.05,3400*p,900,.6*v,'bandpass',1.1);tone(150*p,55,.08,.32*v,'triangle');noise(.16,6000,3000,.12*v,'highpass',.7);},
 /* hit marker: two quick bright ticks */
 hit(){tone(1650,1500,.045,.16,'square');tone(2300,2100,.05,.12,'square',.035);},
 /* hit on you: a wet slap and a dull knock */
 hurt(){noise(.16,1200,250,.55,'lowpass',.8);tone(110,60,.12,.3,'sine');},
 reload(){noise(.05,3000,2000,.3,'highpass');setTimeout(()=>noise(.06,2500,1500,.3,'highpass'),260);},
 slide(){noise(.5,700,250,.35,'lowpass',.5,false);},
 /* an elimination you made: a rising two-note chime (a third note and a crack for a headshot); a title adds a bright chord */
 elim(head,title){tone(880,880,.12,.2,'triangle');tone(1320,1320,.16,.2,'triangle',.07,true);if(head){tone(1760,1760,.2,.16,'triangle',.14,true);noise(.05,5000,3000,.18,'highpass');}
  if(title)this.title(.28);},
 title(d=0){for(const [f,k] of [[523,0],[659,.06],[784,.12],[1047,.2]])tone(f,f,.5,.12,'sawtooth',d+k,true);},
 /* reload steps: the hopper lid (open/shut), the pod's cap, one ball dropping in, the empty pod hitting the ground */
 lid(o){noise(.04,o?1800:1200,o?2600:700,.35,'bandpass',2);tone(o?520:380,o?700:260,.05,.12,'square');},
 cap(){noise(.03,3200,4200,.28,'bandpass',3);},
 ball(){noise(.025,2200+Math.random()*900,1500,.16,'bandpass',4,false);tone(1900+Math.random()*500,1400,.03,.04,'sine');},
 toss(){setTimeout(()=>{noise(.08,600,300,.25,'lowpass',1);tone(240,180,.06,.1,'sine');},380);},
 /* a ball bursting nearby (v by distance) */
 splat(v=1){if(v<.03)return;noise(.07,1400,400,.4*v,'bandpass',.9);},
};
