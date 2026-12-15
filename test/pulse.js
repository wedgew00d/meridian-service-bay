// Regressions for single-button fire, time-of-flight, and the separate quick burst.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['weight','gait','run','boost','jump','pilot','lock','range'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,rangeStep,pulseTape}=vm.runInNewContext(source+';({rangeState,rangeAdvance,rangeStep,pulseTape})');
// Isolate main-fire damage and burst counts in the single-weapon tests.
const deck=(focus=0)=>{
 const p=rangeState(5.624,focus);
 p.combat.support=false;
 return p;
};
const move=rangeAdvance;
assert.equal(rangeState().combat.support,true);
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
  assert(p.v>50&&p.sustain);assert.equal(f.chargeTicks,0);
  const pt=[p.x,p.y,p.z];
  move(p,{side:1,boostHeld:true},.54);
  assert(Math.hypot(p.x-pt[0],p.z-pt[2])>20&&p.sustain);
  move(p,{side:1,boostHeld:true},.25);
  assert(p.v>30&&p.sustain);
  move(p,{},1.25);assert.equal(f.beams,1);assert(!f.beam);
  assert.equal(f.hits,f.shots);assert.equal(f.power[2],f.hits+18);
 }
 console.log('24–144 Hz, 27 pulses, latched charge, one beam, uninterrupted boost');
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
  // Extra upward carry means the second dive starts later in the flight.
  if(i===521)assert(p.y<y-3.9&&p.vy< -17&&f.beam.slide&&f.beamHits===2);
  if(i===529)assert(p.y<y-5&&p.vy< -20&&f.beam.slide&&f.beamHits===2);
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
  assert(p.combat.beam.slide&&p.v>26);
 }
 const air=deck();move(air,{attackHeld:true},1.6);
 move(air,{attackHeld:true,jump:true},.48);
 const y=air.y;
 move(air,{},.60);
 assert(air.air&&air.combat.beam.slide&&air.v===0&&air.y<y&&air.vy<0&&y>1);
 for(const cancel of [{quick:true},{jump:true},{boost:true}]){
  const p=deck();move(p,{attackHeld:true},1.55);
  move(p,{attackHeld:true,evade:true,side:1},.14);
  move(p,{attackHeld:true,...cancel},.045);
  move(p,{},.17);assert(p.combat.beam.slide&&p.v>27);
 }
 // A held direction may resume cruise after release. The beam itself costs no extra step.
 const hold=deck(-1);
 move(hold,{attackHeld:true},1.6);move(hold,{attackHeld:true,evade:true,side:-1},.13);
 const fuel=hold.fuel;
 move(hold,{side:-1},.73);assert(hold.sustain&&hold.fuel<fuel);
 move(hold,{side:-1},.24);assert(hold.sustain&&hold.v>50&&hold.fuel>fuel-.095);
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
 console.log('642 ms beam, three detached waves, 24–144 Hz slides, no cut-off, air, cancel, restart, reversal, deck and lock limits OK');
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

// Crossing the threshold in either direction must not switch a held attack.
{
 const {bladeTarget,bladeTape,kiteRange,clearCharge}=vm.runInNewContext(source+';({bladeTarget,bladeTape,kiteRange,clearCharge})');
 const close=(focus=0)=>{const p=deck(focus);p.z=26;return p};
 for(const hz of [24,30,60,90,120,144]){
  for(const full of [false,true]){
   const p=deck(),f=p.combat;
   for(let i=0;i<(full?1.6:.33)*hz;i++)move(p,{attackHeld:true},1/hz);
   const shots=f.shots;
   for(let i=0;i<.60*hz;i++)move(p,{attackHeld:true,boost:!i,boostHeld:true,forward:1},1/hz);
   assert.equal(bladeTarget(p),0);assert.equal(f.kind,'pulse');assert.equal(f.swings,0);
   assert(f.shots>shots+4);assert.equal(f.beams,0);
   move(p,{},.05);assert.equal(f.chargedCuts,+full);assert.equal(f.swings,+full);
   if(!full)move(p,{attack:true},0);
   move(p,{},.39);
   assert.equal(f.chargedCuts,+full);assert.equal(f.beams,0);
   assert.equal(f.cutHits,1);assert.equal(f.cutTarget,0);assert.equal(f.cutPower,full?32:7);
   assert.equal(f.power[0],f.hits+f.cutPower);
  }
 }
 const p=close(),f=p.combat;
 move(p,{attackHeld:true},.6);p.z=43;
 move(p,{attackHeld:true},.7);assert.equal(f.swings,1);assert.equal(f.shots,0);
 move(p,{},.03);move(p,{attack:true},.2);assert.equal(f.shots,1);
 console.log('Held attack identity, normal re-press and charged release at 24–144 Hz OK');
 // A nearby bystander must not take priority over a distant lock.
 const other=close(1);assert.equal(bladeTarget(other),-1);
 move(other,{attack:true},.7);assert.equal(other.combat.lastId,1);assert.equal(other.combat.swings,0);
 const free=close(-1);move(free,{attack:true},.38);
 assert.equal(free.combat.cutTarget,0);assert.equal(free.focus,-1);assert.equal(free.yaw,Math.PI);
 for(const degrees of [0,23.99,24.1,90,180]){
  const q=close(-1);q.yaw=Math.PI+degrees*Math.PI/180;
  move(q,{attack:true},.38);assert.equal(q.combat.cutHits,+(degrees<24));assert.equal(q.focus,-1);
  assert.equal(q.combat.shots,+(degrees>24));
 }
 const z=close();z.z=29;assert.equal(bladeTarget(z),0);
 z.z+=.001;assert.equal(bladeTarget(z),-1);
 z.z=25;z.y=18;assert.equal(bladeTarget(z),-1);
 console.log('Locked target precedence, free cone, range and height gates OK');
 for(const edge of ['clear','disable','repress','release','retarget']){
  const q=deck(),a=q.combat;
  move(q,{attackHeld:true},1.55);q.z=27;
  move(q,{},0); // no fixed tick yet
  if(edge==='clear')clearCharge(a);
  if(edge==='disable')a.chargeEnabled=false;
  move(q,edge==='repress'?{attack:true,attackHeld:true}:edge==='retarget'?{focus:1}:{},.36);
  const expected=+!['clear','disable'].includes(edge);
  assert.equal(a.chargedCuts,expected);assert.equal(a.swings,expected);
  assert.equal(a.cutHits,expected);assert.equal(a.beams,0);
  if(expected)assert.equal(a.cutTarget,0);
 }
 for(const action of ['evade','boost','quick']){
  const q=close(),a=q.combat;
  move(q,{attack:true},.09);move(q,{attack:true},.01);
  assert.equal(a.buffer,1);move(q,{[action]:true,side:1},.05);
  assert.equal(a.cancels,1);assert(!a.blade&&!a.buffer&&a.ribbon.length>0);
  move(q,{},.7);assert(!a.ribbon.length&&!a.cutHits&&a.swings===1);
 }
 const q=close();for(let i=0;i<5;i++)move(q,{attack:true},.05);
 move(q,{},1.23);
 assert.equal(q.combat.swings,3);assert.equal(q.combat.cutHits,3);assert.equal(q.combat.power[0],31);
 const take=deck(),a=take.combat;
 const tags=[];
 for(let i=0;i<576;i++){
  const prev=a.cutHits;
  move(take,bladeTape(i),rangeStep);
  if(a.cutHits>prev)tags.push([a.cutPower,take.air]);
 }
 assert.deepEqual(tags,[[32,false],[7,true],[9,true],[15,true]]);assert.equal(a.beams,0);
 assert.equal(a.shots,a.hits);assert.equal(a.chargedCuts,1);assert.equal(a.cancels,1);
 console.log('Charge lifetime, buffered chain, three cancels, afterimage and air replay OK');
}
// Sweep the three live paths from the front and both sides, including the
// entry boundary and airborne approaches. Exclude genuinely out-of-reach poses.
{
 const {bladeTarget,kiteAt,selectKite}=vm.runInNewContext(source+';({bladeTarget,kiteAt,selectKite})');
 let attempts=0;
 for(const id of [0,1,2])for(const t of [0,3,6,10,16])
 for(const side of [-1,0,1])for(const d of [14,18,20])for(const height of [0,6,9]){
  const p=deck(id),a=kiteAt(id,t);
  p.time=t;p.air=!!height;p.y=height;p.x=a.x+d*side;p.z=a.z+(side?0:d);
  selectKite(p,id,true);
  if(bladeTarget(p)<0)continue;
  attempts++;
  for(let i=0;i<3;i++)move(p,{attack:true},.3);
  move(p,{},.45);
  assert.equal(p.combat.swings,3);
  assert.equal(p.combat.cutHits,3,JSON.stringify({id,t,side,d,height}));
  assert.equal(p.combat.cutTarget,id);
 }
 assert(attempts>=350);
 console.log('Three-hit chains across heights, directions, distances and drone paths:',attempts);
}

// Keeping X/R2 down through a fresh close press is not a boost cancel.
// A lock switch during the stroke must not move the original contact away.
{
 const p=deck();
 move(p,{boost:true,boostHeld:true,forward:1},.56);
 move(p,{attack:true,boostHeld:true},.04);
 assert.equal(p.combat.blade.target,0);
 move(p,{boostHeld:true,focus:1},.25);
 assert(p.sustain&&p.combat.cutHits===1&&p.combat.cutTarget===0);
 move(p,{boostHeld:true,side:1},.6);assert(p.sustain&&p.v>50);
 move(p,{},.14);assert(!p.sustain);
 console.log('Held manual boost and contact identity survive a mid-strike lock change');
}

// One release chooses an attack using the locked target, even at the
// boundary. Before release, the selected near target cannot stop autofire.
{
 const {bladeTarget,kiteRange,flowTape}=vm.runInNewContext(source+';({bladeTarget,kiteRange,flowTape})');
 for(const focus of [-1,0,1]){
  for(const d of [19.95,20,20.05]){
   const p=deck(focus),f=p.combat;
   move(p,{attackHeld:true},1.55);
   p.z=9+d;
   move(p,{attackHeld:true},.08);
   assert(!f.beams&&!f.swings&&f.shots>20);
   const cut=focus<=0&&d<=20;
   assert.equal(bladeTarget(p),cut?0:-1);
   move(p,{},.09);
   if(cut){
    assert(f.blade.heavy&&f.chargedCuts===1&&p.v>70);
    assert(kiteRange(p,0)<d-3);
   }
   move(p,{},.27);
   assert.equal(f.beams,+!cut);assert.equal(f.cutHits,+cut);
   assert.equal(f.chargedCuts,+cut);assert.equal(p.focus,focus);
  }
 }
 const rear=deck(-1);move(rear,{attackHeld:true},1.55);rear.z=26;rear.yaw=0;
 move(rear,{},.36);assert.equal(rear.combat.beams,1);assert(!rear.combat.swings);
 const close=deck();close.z=28;
 move(close,{attackHeld:true},1.62);assert.equal(close.combat.swings,1);
 move(close,{},.4);assert.equal(close.combat.cutHits,2);assert.equal(close.combat.chargedCuts,1);
 const crossing=deck();
 move(crossing,{attackHeld:true},1.55);move(crossing,{boost:true,forward:1},.45);
 assert(kiteRange(crossing)<20&&crossing.combat.beamHits===1&&!crossing.combat.swings);
 const demo=deck();for(let i=0;i<576;i++)move(demo,flowTape(i),rangeStep);
 assert(demo.combat.cutHits===1&&demo.combat.chargedCuts===1&&demo.combat.beamHits===1&&demo.stepCount===1);
 console.log('Release at either side of 20 m, rush, charge after melee, crossing during beam and replay OK');
}
// The beam is an upper-body layer. Test a jump from rest, air steps, float,
// hover, continued thrust, and a new boost or quick boost during emission.
{
 const {beamLevel,beamDelay}=vm.runInNewContext(source+';({beamLevel,beamDelay})');
 for(const hz of [24,30,60,90,120,144]){
  for(const action of ['jump','float','boost','quick','hover','dash','rise','airStep']){
   const p=deck(),f=p.combat;
   move(p,{attackHeld:true},1.56);
   if(action==='hover')move(p,{side:-1,attackHeld:true},.38);
   if(action==='dash')move(p,{side:1,boost:true,boostHeld:true,attackHeld:true},.62);
   if(action==='rise'||action==='airStep')move(p,{jump:true,attackHeld:true},.34);
   const y=p.y,start=p.x,startZ=p.z;
   const run=(t,input={})=>{for(let i=0;i<Math.round(t*hz);i++)move(p,input,1/hz)};
   run(.15);
   assert(f.beamHits===1&&beamLevel((f.beam.tick-beamDelay)*rangeStep)===1);
   if(action==='rise'||action==='airStep')assert(p.y>y+1&&p.vy>0);
   if(action==='hover')assert(p.v>10&&p.x<start-1);
   if(action==='dash')assert(p.v>49&&Math.hypot(p.x-start,p.z-startZ)>6&&p.rightSpeed>48);
   if(action==='float'||action==='airStep'){
    move(p,{side:1,evade:true},1/hz);run(.1);
    assert(p.stepCount===1&&p.v>47);
   }
   if(action==='jump'||action==='float'){
    move(p,{jump:true},1/hz);run(.17);
    assert(p.y>1&&p.vy>0);
    if(action==='float')assert.equal(p.arc,'float');
   }
   if(action==='quick'||action==='boost'){
    move(p,{[action]:true,side:1},1/hz);run(.1);
    assert(p.v>(action==='quick'?80:42));
   }
   assert(beamLevel((f.beam.tick-beamDelay)*rangeStep)>.55);
   run(.44);
   assert.equal(f.beams,1);assert.equal(f.beamHits,1);
   assert.equal(f.beam.waves.length,3);assert.equal(f.power[0],f.hits+18);
  }
 }
 console.log('48 mobile beam cases at 24–144 Hz, one continuous hit and three independent waves');
}

// The optional follow-up never consumes a button edge or alters the pilot.
{
 const {skyTape}=vm.runInNewContext(source+';({skyTape})');
 for(const fastAir of [false,true]){
  const a=rangeState(5.624,0),b=deck();a.fastAir=b.fastAir=fastAir;
  for(let i=0;i<576;i++){
   for(const p of [a,b])move(p,skyTape(i),rangeStep);
   for(const key of ['x','y','z','vx','vy','vz','fuel','air','arc','stepCount','autoJet','landings'])
    assert.equal(a[key],b[key],key+' at tick '+i);
   for(const key of ['kind','shots','hits','chargeTicks','beams','beamHits','swings','chain'])
    assert.equal(a.combat[key],b.combat[key],key+' at tick '+i);
   if(i===245)assert(a.autoJet&&a.vy<0&&a.combat.beam);
   if(i===530)assert(a.arc==='float'&&a.vy>0&&a.combat.beam);
  }
  const f=a.combat;
  // One echo group has landed, the second is suspended at the cut.
  assert.equal(f.auxShots,32);assert.equal(f.auxHits,28);assert.equal(f.echoHits,4);assert.equal(b.combat.auxShots,0);
  assert.equal(f.shots,45);assert.equal(f.hits,45);assert.equal(f.beamHits,2);
  assert.equal(f.power[0]-b.combat.power[0],48);
  move(a,{},1);assert.equal(f.auxHits,32);assert.equal(f.echoHits,8);
 }
 for(const d of [24,30,30.01,34,44.99,45,71]){
  const p=deck(),f=p.combat;f.support=true;p.z=d+9;
  move(p,{attackHeld:true},.50);
  assert.equal(f.auxShots,4);
  assert(f.wings.every(w=>w.target===0&&w.near===(d<=30)&&w.high===(d>=45)));
  if(d>30){
   const frozen=JSON.stringify(f.wings.filter(w=>!w.near).map(w=>w.at));
   assert(f.wings.every(w=>w.at===w.anchor&&!w.lit));
   move(p,{side:1,boost:true,attackHeld:true},.1);
   assert(Math.abs(p.x)>1);
   assert.equal(frozen,JSON.stringify(f.wings.filter(w=>!w.near).map(w=>w.at)));
   move(p,{side:1,attackHeld:true},.07);
   assert.equal(f.wings.filter(w=>!w.near&&w.lit).length,1);
  }else assert(f.auxHits>0);
  // Turning the feature off stops new waves, not the one in progress.
  f.support=false;move(p,{focus:1},1.4);
  assert.equal(p.focus,1);assert.equal(f.auxHits,d<=30?4:8);assert.equal(f.wings.length,0);
  assert.equal(f.power[0]-f.hits,d<=30?4:12);assert.equal(f.power[1],0);
 }
 for(const [target,d,button] of [[-1,34,{attackHeld:true}],[0,34,{attack:true}],[0,17,{attackHeld:true}]]){
  const p=deck(target);p.z=d+9;p.combat.support=true;
  move(p,button,1.6);assert.equal(p.combat.auxShots,0);
 }
 const p=deck(2),f=p.combat;f.support=true;
 move(p,{attackHeld:true},6);assert(f.salvos>=4&&f.wings.length<=8);
 move(p,{},1.6);assert.equal(f.auxHits,f.auxShots);assert.equal(f.wings.length,0);
 console.log('Hover, stagger, lock changes, short and high arcs, cleanup and primary input parity OK');
}

// Every trigger hold is identical with or without support. Only the auxiliary
// lights, their hit flashes and the training score may differ.
{
 const {relayTape}=vm.runInNewContext(source+';({relayTape})');
 for(const fastAir of [true,false]){
  const a=rangeState(5.624,0),b=deck();a.fastAir=b.fastAir=fastAir;
  const batches=[];
  for(let i=0;i<576;i++){
   const f=a.combat,n=f.auxShots;
   for(const p of [a,b])move(p,relayTape(i),rangeStep);
   for(const k of ['x','y','z','vx','vy','vz','focus','fuel','air','arc','autoJet','stepCount'])
    assert.equal(a[k],b[k],k+' @ '+i);
   for(const k of ['kind','shots','hits','chargeTicks','swings','beams','beamHits','chain'])
    assert.equal(f[k],b.combat[k],k+' @ '+i);
   if(n!==f.auxShots){
    const w=f.wings.at(-1);
    batches.push([i,w.echo?'echo':w.between?'waist':w.near?'close':w.follow?'low':w.high?'high':'first']);
   }
  }
  assert.deepEqual(batches,[[36,'first'],[62,'waist'],[88,'low'],[216,'close'],[288,'close'],[360,'high'],[386,'waist'],[412,'low'],[541,'echo']]);
  assert.equal(a.combat.auxShots,36);assert.equal(a.combat.auxHits,32);
  assert.equal(a.combat.hits,59);assert.equal(a.combat.beamHits,1);
  assert.equal(a.combat.power[0]-b.combat.power[0],48);
 }
 for(const hz of [24,30,60,90,120,144]){
  const p=deck(),f=p.combat;f.support=true;
  for(let i=0;i<hz/2;i++)move(p,{attackHeld:true},1/hz);
  const a=f.wings[0];assert.equal(f.auxShots,4);assert(f.wingFollow);
  for(let i=0;i<hz/2;i++)move(p,{side:1,boost:i===0,focus:i===0?1:undefined},1/hz);
  const g=f.wings.filter(w=>w.follow);
  assert.equal(g.length,4);assert.equal(f.auxShots,12);assert.equal(f.wingFollow,null);assert.equal(f.hipFollow,null);
  assert(Math.abs(g[0].birth-a.birth-52/120)<1e-6);
  assert(Math.abs(g[0].start.x-a.start.x)>5);
  assert(g.every(w=>w.target===0&&w.anchor.y<a.anchor.y&&w.wait<a.wait+.1));
  assert(g[0].arc<0&&a.arc>0);
  move(p,{},1.2);
  assert.equal(p.focus,1);assert.equal(f.auxHits,12);
  assert.equal(f.power[1],0);assert.equal(f.wings.length,0);
 }
 const close=deck(),f=close.combat,calls=[];
 f.support=true;close.z=34;
 close.auxSocket=(q,side)=>{calls.push([q.time,side]);return {x:q.x+side*3.63,y:q.y+11.55,z:q.z}};
 move(close,{attackHeld:true},.54);move(close,{},.6);
 assert.equal(f.auxShots,4);assert.equal(f.auxHits,4);assert.equal(f.wingFollow,null);
 assert.deepEqual(calls.map(x=>x[1]),[-1,1,-1,1]);
 assert(calls.every(([t],i)=>!i||Math.abs(t-calls[i-1][0]-.066)<.009));
 console.log('Two distinct groups, moving emission, retained lock, per-shoulder timing and 24–144 Hz OK');
}
