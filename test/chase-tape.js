// The replay legend is measured on the same input ticks as the WebGL take.
const vm=require('node:vm'),fs=require('node:fs');
const body=['weight','gait','run','boost','jump','pilot','lock','range'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,skyTape,rangeStatus,rangeStep}=vm.runInNewContext(body+'\n;({rangeState,rangeAdvance,skyTape,rangeStatus,rangeStep})');
const p=rangeState(),previous=rangeState(),frames=[];
p.combat.support=previous.combat.support=true;previous.fastAir=false;
for(let i=0;i<576;i++){
 const input=skyTape(i);
 if(i%4===0){
  const keys=[];
  if(input.attackHeld)keys.push('SQUARE');if((i>=204&&i<219)||(i>=495&&i<510))keys.push('RELEASE');
  if(input.forward)keys.push(input.forward<0?'L DOWN':'L UP');
  if(input.side)keys.push(input.side>0?'L RIGHT':'L LEFT');
  if(Array.from({length:15},(_,lag)=>skyTape(i-lag).evade).some(Boolean))keys.push('L1');
  if(input.boostHeld)keys.push('R2 HOLD');
  if(p.combat.blade&&i>210)keys.push(p.combat.blade.heavy?'CHARGED':'CUT '+p.combat.blade.stage);
  else if(p.autoJet)keys.push('AUTO');
  if(input.jumpHeld)keys.push('R1 HOLD');
  else if(Array.from({length:15},(_,lag)=>skyTape(i-lag).jump).some(Boolean))keys.push('R1');
  frames.push([p.time,rangeStatus(p),p.v*3.6,p.y,keys.join(' + '),previous.v*3.6,previous.y]);
 }
 rangeAdvance(p,input,rangeStep);rangeAdvance(previous,input,rangeStep);
}
console.log(JSON.stringify(frames));
