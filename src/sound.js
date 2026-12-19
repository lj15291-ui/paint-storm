/* synthesised sounds (no audio files to download): marker pop, hit, hurt, reload, slide */
let ac=null,master=null,vol=.8;
/* effects volume from the settings (0..1) */
export function setVolume(v){vol=v;if(master)master.gain.value=.62*vol;}
export function audioOn(){if(ac)return;try{ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.62*vol;master.connect(ac.destination);}catch(e){ac=null;}}
function noise(dur,f0,f1,vol,type='bandpass',q=1){
 if(!ac)return;const t=ac.currentTime,n=Math.max(1,ac.sampleRate*dur|0),b=ac.createBuffer(1,n,ac.sampleRate),d=b.getChannelData(0);
 for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);
 const s=ac.createBufferSource();s.buffer=b;const f=ac.createBiquadFilter();f.type=type;f.Q.value=q;f.frequency.setValueAtTime(f0,t);f.frequency.exponentialRampToValueAtTime(Math.max(40,f1),t+dur);
 const g=ac.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(master);s.start(t);
}
function tone(f0,f1,dur,vol,type='sine'){if(!ac)return;const t=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur);}
export const sfx={
 shoot(v=1){noise(.09,2600,500,.55*v,'bandpass',.8);tone(180,70,.07,.25*v,'triangle');},
 hit(){tone(1400,900,.06,.18,'square');},
 hurt(){noise(.18,900,200,.6,'lowpass',.7);},
 reload(){noise(.05,3000,2000,.3,'highpass');setTimeout(()=>noise(.06,2500,1500,.3,'highpass'),260);},
 slide(){noise(.5,700,250,.35,'lowpass',.5);},
 /* reload steps: the hopper lid (open/shut), the pod's cap, one ball dropping in, the empty pod hitting the ground */
 lid(o){noise(.04,o?1800:1200,o?2600:700,.35,'bandpass',2);tone(o?520:380,o?700:260,.05,.12,'square');},
 cap(){noise(.03,3200,4200,.28,'bandpass',3);},
 ball(){noise(.025,2200+Math.random()*900,1500,.16,'bandpass',4);},
 toss(){setTimeout(()=>{noise(.08,600,300,.25,'lowpass',1);},380);},
};
