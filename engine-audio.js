/* RPM-driven, single-cylinder four-stroke sound synthesis. No recorded samples. */
(function(global){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
class EngineAudio{
 constructor(){this.context=null;this.enabled=false;this.volume=.24;this.error=null}
 async enable(){
  if(!this.context){
   const AC=global.AudioContext||global.webkitAudioContext;
   if(!AC)throw new Error('Web Audio is not supported in this browser.');
   const c=this.context=new AC();
   // Each cycle carries one rapidly rising exhaust pulse and a slower pressure decay.
   const harmonics=42,real=new Float32Array(harmonics+1),imag=new Float32Array(harmonics+1);
   const N=512;for(let n=1;n<=harmonics;n++){let a=0,b=0;for(let i=0;i<N;i++){
    const t=i/N;const pulse=(1-Math.exp(-t*120))*Math.exp(-t*15)-.14*Math.exp(-Math.pow((t-.29)/.11,2));
    a+=pulse*Math.cos(n*2*Math.PI*t);b+=pulse*Math.sin(n*2*Math.PI*t)
   }real[n]=a*2/N;imag[n]=b*2/N}
   const wave=c.createPeriodicWave(real,imag),osc=this.exhaust=c.createOscillator();osc.setPeriodicWave(wave);osc.frequency.value=1600/120;
   const input=this.pulseAmp=c.createGain();input.gain.value=.5;osc.connect(input);
   const body=this.body=c.createBiquadFilter();body.type='bandpass';body.frequency.value=115;body.Q.value=.78;
   const bodyGain=this.bodyGain=c.createGain();bodyGain.gain.value=.65;input.connect(body);body.connect(bodyGain);
   const rasp=this.rasp=c.createBiquadFilter();rasp.type='lowpass';rasp.frequency.value=850;rasp.Q.value=.5;
   const raspGain=this.raspGain=c.createGain();raspGain.gain.value=.27;input.connect(rasp);rasp.connect(raspGain);
   // Cam/crank mechanical tick and secondary pulley whine use distinct shaft speeds.
   const mech=this.mech=c.createOscillator();mech.type='triangle';mech.frequency.value=1600/60;
   const mechFilter=c.createBiquadFilter();mechFilter.type='highpass';mechFilter.frequency.value=95;
   const mechGain=this.mechGain=c.createGain();mechGain.gain.value=.03;mech.connect(mechFilter);mechFilter.connect(mechGain);
   const whine=this.whine=c.createOscillator();whine.type='sine';whine.frequency.value=170;
   const whineGain=this.whineGain=c.createGain();whineGain.gain.value=0;whine.connect(whineGain);
   const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),samples=noise.getChannelData(0);
   for(let i=0;i<samples.length;i++)samples[i]=(Math.random()*2-1)*.7;
   const noiseSrc=c.createBufferSource();noiseSrc.buffer=noise;noiseSrc.loop=true;
   const intake=this.intake=c.createBiquadFilter();intake.type='bandpass';intake.frequency.value=640;intake.Q.value=.55;
   const noiseGain=this.noiseGain=c.createGain();noiseGain.gain.value=0;noiseSrc.connect(intake);intake.connect(noiseGain);
   const mix=c.createGain();mix.gain.value=.65;for(let node of [bodyGain,raspGain,mechGain,whineGain,noiseGain])node.connect(mix);
   const compressor=c.createDynamicsCompressor();compressor.threshold.value=-20;compressor.knee.value=12;compressor.ratio.value=6;compressor.attack.value=.008;compressor.release.value=.18;mix.connect(compressor);
   const master=this.master=c.createGain();master.gain.value=0;compressor.connect(master);master.connect(c.destination);
   osc.start();mech.start();whine.start();noiseSrc.start();
  }
  await this.context.resume();this.enabled=this.context.state==='running';if(!this.enabled)throw new Error('Sound playback could not start. Click sound again.');
  return true
 }
 disable(){this.enabled=false;if(this.context)this.master.gain.setTargetAtTime(0,this.context.currentTime,.035)}
 setVolume(value){this.volume=clamp(value,0,1)}
 update(s,throttle,running){
  const c=this.context;if(!c||!this.master)return;const time=c.currentTime,live=this.enabled&&running&&s.rpm>0&&c.state==='running',rpm=clamp(s.rpm||1600,500,12500),load=clamp(throttle,0,1),ratio=Math.max(.45,s.ratio||2.3),t=(node,value,rate=.055)=>node.setTargetAtTime(value,time,rate);
  t(this.master.gain,live?this.volume*(.43+.57*Math.sqrt(load))*.76:0,.035);
  // One firing event per TWO crank revolutions: fundamental frequency = RPM / 120 Hz.
  t(this.exhaust.frequency,rpm/120,.045);t(this.mech.frequency,rpm/60*2,.045);
  t(this.whine.frequency,clamp(rpm/60/ratio*5.5,60,1900),.07);
  t(this.body.frequency,105+rpm*.009+load*35);t(this.rasp.frequency,650+rpm*.073+load*650);t(this.intake.frequency,480+rpm*.10+load*280);
  t(this.pulseAmp.gain,.45+.47*load);t(this.raspGain.gain,.18+.19*load+rpm/35000);t(this.mechGain.gain,.018+rpm/100000);
  t(this.noiseGain.gain,.015+.066*load+rpm/160000);t(this.whineGain.gain,.006+.025*s.shift+.018*s.coupling+.018*load);
 }
}
global.AeroxSound=EngineAudio;
})(window);
