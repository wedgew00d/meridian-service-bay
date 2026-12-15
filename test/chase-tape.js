// The replay legend is measured on the same input ticks as the WebGL take.
const vm=require('node:vm'),fs=require('node:fs');
const body=['weight','gait','run','boost','jump','pilot','lock','range'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,actionTape,kiteRange,rangeStatus,rangeStep}=vm.runInNewContext(body+'\n;({rangeState,rangeAdvance,actionTape,kiteRange,rangeStatus,rangeStep})');
const p=rangeState(5.624,0),frames=[];
p.combat.support=true;
for(let i=0;i<576;i++){
 const input=actionTape(i);
 if(i%4===0){
  const keys=[];
  if(input.attackHeld)keys.push('SQUARE');if((i>=491&&i<506))keys.push('RELEASE');
  if(i<15||i>=72&&i<87)keys.push('R3');
  if(input.forward)keys.push(input.forward<0?'L DOWN':'L UP');
  if(input.side)keys.push(input.side>0?'L RIGHT':'L LEFT');
  if(Array.from({length:15},(_,lag)=>actionTape(i-lag).evade).some(Boolean))keys.push('L1');
  if(Array.from({length:15},(_,lag)=>actionTape(i-lag).quick).some(Boolean))keys.push('L2');
  if(input.boostHeld)keys.push('R2 HOLD');
  if(p.combat.blade)keys.push(p.combat.blade.heavy?'CHARGED':'CUT '+p.combat.blade.stage);
  else if(p.autoJet)keys.push('AUTO');
  if(input.jumpHeld)keys.push('R1 HOLD');
  else if(Array.from({length:15},(_,lag)=>actionTape(i-lag).jump).some(Boolean))keys.push('R1');
  frames.push([p.time,rangeStatus(p),p.v*3.6,p.focus<0?null:kiteRange(p),keys.join(' + '),p.combat.cutHits,p.combat.swings]);
 }
 rangeAdvance(p,input,rangeStep);
}
console.log(JSON.stringify(frames));
