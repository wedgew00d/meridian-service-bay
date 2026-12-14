// Small diegetic score, mixed through the same bay impulse as the workshop.
// Sample envelopes from the absolute film clock so speed, cue and hold agree.
function inspectionSound(ctx,master,reverb,noise){
 function voice(hz,pan,send){
  const osc=ctx.createOscillator(),level=ctx.createGain(),space=ctx.createStereoPanner();
  osc.frequency.value=hz;level.gain.value=0;space.pan.value=pan;
  osc.connect(level);level.connect(space);space.connect(master);
  const tail=ctx.createGain();tail.gain.value=send;space.connect(tail);tail.connect(reverb);
  osc.start();
  return {hz,f:osc.frequency,a:level.gain}
 }
 const tones=[[55,0,.4],[110.08,-.28,.44],[164.8,.35,.64],[220.1,-.53,.54],
  [261.63,.48,.52],[329.63,-.34,.72],[440.2,.22,.71],[658.9,.48,.48],[987.7,-.27,.47]];
 const group=tones.map(t=>voice(...t));
 const mist=ctx.createBiquadFilter(),air=ctx.createGain(),pan=ctx.createStereoPanner();
 mist.type='bandpass';mist.Q.value=.66;air.gain.value=0;
 noise.connect(mist);mist.connect(air);air.connect(pan);pan.connect(master);pan.connect(reverb);
 const pulse=(t,start,decay)=>t<start?0:(1-Math.exp(-85*(t-start)))*Math.exp(-decay*(t-start));
 let hot=false;
 return (time,now,running)=>{
  if(time<0&&!hot)return;
  const t=Math.max(0,time);
  hot=time>=0;
  const amount=hot&&running?duty(t,0,.26)*(1-duty(t,17.56,18)):0;
  const open=windowAt(t,.14,2.66,4.01,6.05);
  const end=windowAt(t,12.1,15.98,17.38,18);
  const hit=pulse(t,4.15,4.9)+pulse(t,15.95,2.9);
  const lock=pulse(t,9.78,8)+.64*pulse(t,11.6,8);
  const chime=pulse(t,14.66,2.65),scan=windowAt(t,12.29,12.94,13.71,14.44);
  const weights=[.033*(open+end)+.048*hit,.013+.013*end,.012*open+.019*end,
    .012*open+.012*end+.019*lock,.009*end,.008*open+.014*end,.011*chime+.004*scan,
    .013*chime+.005*scan,.009*pulse(t,14.85,3.12)];
  for(let i=0;i<group.length;i++){
   const a=group[i],detune=i===0?6*hit:i>5?scan*9:.12*Math.sin(t*.61+i);
   a.f.setTargetAtTime(a.hz+detune,now,.055);
   a.a.setTargetAtTime(weights[i]*amount,now,.032)
  }
  const blast=windowAt(t,0,.41,1.11,2.41);
  mist.frequency.setTargetAtTime(420+1020*blast+1400*scan,now,.083);
  pan.pan.setTargetAtTime(-.57*blast+.25*scan,now,.14);
  air.gain.setTargetAtTime(amount*(.116*blast+.022*scan+.061*lock),now,.072)
 };
}
