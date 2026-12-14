// The replay legend is measured on the same input ticks as the WebGL take.
const vm=require('node:vm'),fs=require('node:fs');
const body=['weight','gait','run','boost','jump','pilot','lock','range'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,beamTape,rangeStatus,rangeStep}=vm.runInNewContext(body+'\n;({rangeState,rangeAdvance,beamTape,rangeStatus,rangeStep})');
const p=rangeState(),frames=[];
for(let i=0;i<576;i++){
 const input=beamTape(i);
 if(i%4===0){
  const keys=[];
  if(input.attackHeld)keys.push('SQUARE');if(i>=191&&i<226||i>=477&&i<512)keys.push('RELEASE');
  if(input.forward)keys.push(input.forward<0?'L DOWN':'L UP');
  if(input.side)keys.push(input.side>0?'L RIGHT':'L LEFT');
  if(Array.from({length:15},(_,lag)=>beamTape(i-lag).evade).some(Boolean))keys.push('L1');
  if(input.boostHeld)keys.push('R2 HOLD');
  if(rangeStatus(p)==='beam'&&p.combat.beam.slide)keys.push(p.air&&p.vy<0?'DIVE':'SLIDE');
  else if(p.autoJet)keys.push('AUTO');
  if(input.jumpHeld)keys.push('R1 HOLD');
  else if(Array.from({length:15},(_,lag)=>beamTape(i-lag).jump).some(Boolean))keys.push('R1');
  frames.push([p.time,rangeStatus(p),p.v*3.6,p.y,keys.join(' + '),Math.round(p.fuel*100)]);
 }
 rangeAdvance(p,input,rangeStep);
}
console.log(JSON.stringify(frames));
