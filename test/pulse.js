// Regressions for single-button fire, time-of-flight, and the separate quick burst.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['weight','gait','run','boost','jump','pilot','lock','range'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,rangeStep,pulseTape}=vm.runInNewContext(source+';({rangeState,rangeAdvance,rangeStep,pulseTape})');
const deck=(focus=0)=>rangeState(5.624,focus),move=rangeAdvance;
for(const hz of [24,30,60,90,120,144]){
 const p=deck();
 move(p,{attack:true},0); // A click entirely between two frames.
 for(let i=0;i<hz;i++)move(p,{},1/hz);
 assert.equal(p.combat.shots,1);assert.equal(p.combat.hits,1);
 for(let i=0;i<hz;i++)move(p,{attackHeld:true},1/hz);
 move(p,{},.55);
 assert.equal(p.combat.shots,6);assert.equal(p.combat.hits,6);
 assert.equal(p.combat.rounds.length,0);
}
console.log('Tap and repeat at 24–144 Hz OK');
{
 const p=deck();move(p,{attack:true},.125);
 assert.equal(p.combat.hits,0);assert.equal(p.combat.rounds.length,1);
 move(p,{focus:1},.30);
 assert.equal(p.focus,1);assert.equal(p.combat.lastId,0);
 move(p,{attack:true},.80);
 assert.equal(p.combat.lastId,1);assert.equal(p.combat.hits,2);
 const free=deck(-1);free.yaw=Math.PI/2;
 move(free,{attack:true},2);
 assert.equal(free.combat.shots,1);assert.equal(free.combat.hits,0);
 assert.equal(free.combat.rounds.length,0);
}
console.log('Flight time, retarget in flight, hit, miss and expiry OK');
{
 const p=deck(),q=deck();
 for(let i=0;i<576;i++){
  const input=pulseTape(i);move(p,input,rangeStep);move(q,{...input,attackHeld:false},rangeStep);
  for(const key of ['x','z','y','vx','vz','vy','fuel','yaw','focus'])assert.equal(p[key],q[key],key+' @ '+i);
 }
 assert.equal(p.quickCount,1);assert.equal(p.combat.shots,18);assert.equal(p.combat.hits,18);
 assert.equal(q.combat.shots,0);
}
console.log('Orbit, reversal and jump identical while firing, 18 / 18 hits');
{
 const p=deck(-1);move(p,{boost:true,boostHeld:true},.50);
 assert.equal(p.v,58);const energy=p.fuel;
 move(p,{quick:true,boostHeld:true},.12);assert.equal(p.v,86);
 assert(Math.abs(energy-p.fuel-.14-.095*14/120)<.0001);
 move(p,{quick:true,boostHeld:true},.30);
 assert(p.sustain&&p.v===58&&p.quickCount===1);
 move(p,{quick:true,side:1,boostHeld:true},.13);assert.equal(p.quickCount,2);
 const low=deck();low.fuel=.11;low.refill=1;
 move(low,{quick:true},.16);assert.equal(low.quickCount,0);
 const air=deck(-1);move(air,{jump:true},.4);move(air,{side:1,quick:true},.125);
 assert(air.air&&air.quickCount===1&&air.vx>75);
 const rear=deck();move(rear,{boost:true,boostHeld:true,forward:-1},.65);
 move(rear,{attack:true,boostHeld:true,forward:-1},.36);
 assert.equal(rear.combat.shots,1);
}
console.log('Burst overlay, cooldown, low EN, mid-air and rear boost firing OK');
