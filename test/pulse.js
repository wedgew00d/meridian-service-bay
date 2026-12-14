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
 assert.equal(p.combat.shots,13);assert.equal(p.combat.hits,13);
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
 const p=deck(),q=deck();p.combat.chargeEnabled=false;
 for(let i=0;i<576;i++){
  const input=pulseTape(i);move(p,input,rangeStep);move(q,{...input,attackHeld:false},rangeStep);
  for(const key of ['x','z','y','vx','vz','vy','fuel','yaw','focus'])assert.equal(p[key],q[key],key+' @ '+i);
 }
 assert.equal(p.quickCount,1);assert.equal(p.combat.shots,47);assert.equal(p.combat.hits,47);
 assert.equal(q.combat.shots,0);
}
console.log('Orbit, reversal and jump identical while firing, 47 / 47 hits');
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

// The shot clock, hit-stop and coasting controls remain independent.
for(const rapid of [true,false]){
 const p=deck(1),f=p.combat,ticks=[],holds=[];
 f.rapid=rapid;f.chargeEnabled=false;
 for(let i=0;i<1200;i++){
  const n=f.shots,last=f.accent;
  move(p,{attackHeld:true},rangeStep);
  if(f.shots!==n)ticks.push(i);
  if(f.accent!==last)holds.push(i);
  assert(f.rounds.length<=22&&f.bursts.length<=10);
 }
 assert.equal(ticks.length,rapid?147:50);
 for(let j=1;j<ticks.length;j++){
  const gap=rapid?[16,13,11,9][j-1]||8:24;
  assert.equal(ticks[j]-ticks[j-1],gap);
 }
 // Count the remaining accents from pulses in flight after release.
 for(let i=0;i<240;i++){
  const last=f.accent;move(p,{},rangeStep);
  if(last!==f.accent)holds.push(1200+i);
 }
 assert.equal(f.rounds.length+f.bursts.length,0);
 assert.equal(f.shots,ticks.length);
 assert.equal(f.shots,f.hits);
 console.log('KITE 02, hold 10 s',f.hits,'hits,',holds.length,'accents');
 assert.equal(holds.length,Math.ceil(ticks.length/8));
}
{
 const p=deck(2),f=p.combat;
 const t=vm.runInNewContext(source+';kiteClock');
 move(p,{attack:true},1);
 assert.equal(f.hits,1);
 const origin=f.stops[2];
 for(let j=0;j<=5;j++)assert(Math.abs(t(p,2,origin+j/120)-origin)<1e-8);
 assert(t(p,2,origin+6/120)>origin);
 assert.equal(t(p,1,origin+.02),origin+.02);
 assert.equal(t(p,2,origin+.21),origin+.21);
 console.log('Only the impacted target holds for five ticks and smoothly rejoins the flight clock');
}
// Maximum charge is a latch, not an automatic release or a second firing mode.
{
 const {chargeLimit,beamBrace,beamDelay,pulseAt,beamTape}=vm.runInNewContext(source+';({chargeLimit,beamBrace,beamDelay,pulseAt,beamTape})');
 for(const hz of [24,30,60,90,120,144]){
  const p=deck(2),f=p.combat;
  for(let i=0;i<hz*2;i++)move(p,{attackHeld:true,side:1,boost:!i,boostHeld:true},1/hz);
  assert.equal(f.shots,27);assert.equal(f.chargeTicks,chargeLimit);assert.equal(f.beams,0);
  const x=p.x;
  move(p,{side:1,boostHeld:true},.16);
  assert.equal(f.beams,1);assert.equal(f.beamHits,1);assert.equal(f.beam.target,2);
  assert.equal(p.v,0);assert.equal(f.chargeTicks,0);
  const pt=[p.x,p.y,p.z];
  move(p,{side:1,boostHeld:true},.54);
  assert.deepEqual([p.x,p.y,p.z],pt);
  move(p,{side:1,boostHeld:true},.25);
  assert(p.v>30&&p.sustain);
  move(p,{},1.25);assert.equal(f.beams,1);assert(!f.beam);
  assert.equal(f.hits,f.shots);assert.equal(f.power[2],f.hits+18);
 }
 console.log('24–144 Hz, 27 pulses, latched charge, one beam, restored movement and boost');
 for(const n of [0,1,30,179,180,254,480]){
  const p=deck(2),f=p.combat;
  move(p,{attackHeld:true},n*rangeStep);
  move(p,{},1);
  assert.equal(f.beams,n>=chargeLimit?1:0);
  assert.equal(f.hits,f.shots);
 }
 const q=deck(),r=deck(),z=deck(-1);
 q.combat.chargeEnabled=false;
 move(q,{attackHeld:true},3);move(q,{},1);assert.equal(q.combat.beams,0);
 move(r,{attackHeld:true},2);move(r,{},rangeStep);move(r,{focus:2},.2);assert.equal(r.combat.beam.target,0);
 z.yaw=Math.PI/2;move(z,{attackHeld:true},2);move(z,{},.30);assert.equal(z.combat.beams,1);assert.equal(z.combat.beamHits,0);
 console.log('Threshold, comparison switch, retarget after release, free miss OK');
 const p=deck(),f=p.combat;
 let y=0,largest=0;
 for(let i=0;i<576;i++){
  move(p,beamTape(i),rangeStep);
  for(const b of f.rounds){
   const mid=pulseAt({},b,b.bend.duration/3);
   largest=Math.max(largest,Math.hypot(b.bend.x,b.bend.y,b.bend.z));
   const back=pulseAt({},b,b.bend.duration);
   for(const k of ['x','y','z']){
    assert(Math.abs(back[k]-(b.origin[k]+b['v'+k]*b.bend.duration))<1e-8);
    assert(Number.isFinite(mid[k]));
   }
  }
  if(i===191||i===477){assert(p.air&&f.beam.slide&&p.vy<0);y=p.y}
  if(i===251)assert(!p.air&&p.landings===1&&p.v>35&&f.beam.tick<beamBrace&&f.beamHits===1);
  if(i===521)assert(p.y<y-5&&p.vy< -17&&f.beam.slide&&f.beamHits===2);
 }
 assert(largest>1&&largest<2.2);
 assert.equal(f.shots,f.hits);assert.equal(f.beamHits,2);
 console.log('Beam reel',f.hits,'/',f.shots,'regular, beams',f.beamHits,'height',y.toFixed(2),'peak offset',largest.toFixed(2));
}
// Check the actual visible interval, independently of the recovery and echoes.
{
 const {beamDelay,beamBrace,beamDuration,beamLevel}=vm.runInNewContext(source+';({beamDelay,beamBrace,beamDuration,beamLevel})');
 assert(Math.abs(beamDuration-2*(.197+.124))<1e-9);
 assert.equal(beamLevel(-rangeStep),0);
 assert.equal(beamLevel(.39),1);
 assert(beamLevel(.53)>.3&&beamLevel(.53)<.6);
 assert.equal(beamLevel(.642),0);
 assert(beamBrace*rangeStep>beamDuration+beamDelay*rangeStep);
 for(const hz of [24,30,60,90,120,144]){
  for(const side of [-1,1]){
   const p=deck(),f=p.combat;
   move(p,{attackHeld:true},1.6);
   move(p,{attackHeld:true,evade:true,side},.125);
   const origin=[p.x,p.z],speed=p.v;
   for(let i=0;i<Math.floor(.70*hz);i++){
    move(p,{},1/hz);
    if(i===0&&hz>120){assert.equal(f.beam,null);continue}
    assert(f.beam.slide&&p.v>34&&p.v<=speed+.001);
    assert(p.rightSpeed*side>33);
   }
   const d=Math.hypot(p.x-origin[0],p.z-origin[1]);
   assert(d>26&&d<35);
   assert.equal(f.beam.waves.length,3);assert.equal(f.beamHits,1);
   const [a,b,c]=f.beam.waves;
   assert.deepEqual(a.origin,f.beam.start);
   assert(a.birth<b.birth&&b.birth<c.birth);
   assert(Math.hypot(c.origin.x-a.origin.x,c.origin.z-a.origin.z)>15);
   assert(Math.hypot(c.origin.x-p.x,c.origin.z-p.z)>5);
   move(p,{},.15);assert(p.v>20);
   move(p,{},1.2);assert.equal(f.beams,1);assert.equal(f.beam,null);
   assert.equal(f.power[0],f.hits+18);
  }
 }
 for(const ticks of [0,1,12,30,36,43,44,55]){
  const p=deck(-1);move(p,{attackHeld:true},1.6);
  if(ticks)move(p,{attackHeld:true,evade:true,side:1},ticks*rangeStep);
  move(p,{evade:!ticks,side:1},.18);
  assert.equal(p.combat.beam.slide,ticks<=43);
  assert(ticks<=43?p.v>26:p.v===0);
 }
 const air=deck();move(air,{attackHeld:true},1.6);
 move(air,{attackHeld:true,jump:true},.48);
 const y=air.y;
 move(air,{},.60);
 assert(air.air&&!air.combat.beam.slide&&air.v===0&&air.y===y&&air.vy===0&&y>1);
 for(const cancel of [{quick:true},{jump:true},{boost:true}]){
  const p=deck();move(p,{attackHeld:true},1.55);
  move(p,{attackHeld:true,evade:true,side:1},.14);
  move(p,{attackHeld:true,...cancel},.045);
  move(p,{},.17);assert(!p.combat.beam.slide&&p.v===0);
 }
 // A held direction may resume cruise after release. The beam itself costs no extra step.
 const hold=deck(-1);
 move(hold,{attackHeld:true},1.6);move(hold,{attackHeld:true,evade:true,side:-1},.13);
 const fuel=hold.fuel;
 move(hold,{side:-1},.73);assert.equal(hold.fuel,fuel);
 move(hold,{side:-1},.24);assert(hold.sustain&&hold.v>50&&hold.fuel>fuel-.03);
 const edge=deck(-1);edge.x=99;move(edge,{attackHeld:true},1.55);
 move(edge,{evade:true,side:1,forward:1},.57);
 assert(edge.x<=104&&edge.z<32&&edge.v>22);
 const near=deck();move(near,{attackHeld:true},1.55);
 move(near,{evade:true,forward:1},.7);
 const dist=vm.runInNewContext(source+';kiteRange')(near);
 assert(dist>=12.98&&dist<14);
 const reverse=deck(-1);
 move(reverse,{attackHeld:true,side:-1,boost:true,boostHeld:true},1.6);
 move(reverse,{evade:true,side:1},.20);
 assert(reverse.combat.beam.slide&&reverse.vx>46);
 console.log('642 ms beam, three detached waves, 24–144 Hz slides, 43-tick grace, air, cancel, restart, reversal, deck and lock limits OK');
}
// Same controls, same flight path. Only the capacitor is disabled on
// the reference pilot. Compare each simulation tick through contact.
{
 const {beamBrace,beamDelay,beamLevel,divingBeam}=vm.runInNewContext(source+';({beamBrace,beamDelay,beamLevel,divingBeam})');
 let cases=0,across=0,before=0,after=0;
 for(const focus of [-1,0])for(const side of [-1,1]){
  for(const [ticks,climb,wait] of [[0,0,.42],[1,0,.89],[0,0,1.325],[15,0,.78],[30,0,1.03],[43,0,.65],[10,1.2,.25]]){
   const p=deck(focus),ref=deck(focus);
   ref.combat.chargeEnabled=false;
   for(const unit of [p,ref]){
    move(unit,{attackHeld:true},1.55);
    if(climb)move(unit,{attackHeld:true,jump:true,jumpHeld:true},climb);
    move(unit,{attackHeld:true,jump:!climb},wait);
    if(ticks)move(unit,{attackHeld:true,evade:true,side},ticks*rangeStep);
   }
   assert(p.air);
   let land=-1,sawDive=false;
   for(let i=0;i<beamBrace;i++){
    const keys={evade:i===0&&!ticks,stepSide:side};
    move(p,keys,rangeStep);move(ref,keys,rangeStep);
    assert(p.combat.beam.slide);
    if(divingBeam(p))sawDive=true;
    assert.equal(p.air,ref.air);
    if(land<0){
     for(const key of ['x','y','z','vx','vy','vz']){
      assert(Math.abs(p[key]-ref[key])<1e-7,[focus,side,ticks,i,key,p[key],ref[key]].join(' '));
     }
     if(!p.air)land=i;
    }
    assert(p.y>=0&&p.y<=28);
    if(i>=beamDelay){
     assert.equal(p.combat.beams,1);
     if(focus>=0)assert.equal(p.combat.beamHits,1);
    }
   }
   assert.equal(p.combat.beam.waves.length,3);
   if(land>=0){
    assert.equal(p.landings,1);assert.equal(p.y,0);assert.equal(p.vy,0);
    assert.equal(p.history.filter(h=>h.type===2&&h.birth>=p.combat.beam.birth).length,1);
    assert(p.v>15&&!divingBeam(p));
    if(land<beamDelay)before++;
    else if(beamLevel((land-beamDelay)*rangeStep)>0)across++;
   }else{
    after++;
    assert(p.vy<0&&sawDive);
    const v=p.vy;move(p,{},rangeStep);
    assert(p.vy<=v||!p.air);
    move(p,{},1);assert.equal(p.landings,1);
   }
   cases++;
  }
 }
 assert(across&&before&&after,JSON.stringify({across,before,after}));
 console.log('Air-step trajectories match through contact:',cases,'cases;',before,'early,',across,'lit,',after,'after recovery');
}
