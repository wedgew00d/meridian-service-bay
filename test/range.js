const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','run','boost','jump','pilot','lock','range','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {at12Profile,createBiped,rangeState,rangeAdvance,rangeStatus,rangeStep,rangeTape,facingTape,bodyYaw,fieldLimit}=vm.runInNewContext(source+'\n;({at12Profile,createBiped,rangeState,rangeAdvance,rangeStatus,rangeStep,rangeTape,facingTape,bodyYaw,fieldLimit})');
const up=new T.Vector3(0,1,0);
function measure(ratio,mode,seed=43,slim=false){
 const rig=createBiped(T,at12Profile(ratio,slim)),p=rangeState(rig.profile.scale,-1,slim);
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const stats={},worst={};
 const tape=mode==='tape'?rangeTape:mode==='facing'?facingTape:null;
 const record=(k,x)=>{if(!(k in stats)||x>stats[k]){stats[k]=x;worst[k]=[tick,rangeStatus(p)]}};
 let prev,prevY=0,prevPos={},input={};
 for(var tick=0;tick<(tape?680:9500);tick++){
  if(tape)input=tape(tick);
  else{
   if(tick%39===0)input={side:Math.floor(rand()*3)-1,forward:Math.floor(rand()*3)-1,turn:Math.floor(rand()*3)-1,
    run:mode==='flight'&&rand()>.58,jumpHeld:mode==='flight'&&rand()>.52};
   input.boost=mode==='flight'&&rand()<.013;
   input.evade=mode==="flight"&&rand()<.012;input.jump=mode==='flight'&&rand()<.009;
   input.look=rand()<.021?rand()*2-1:0;
  }
  // Sample two consecutive contacts before the hover lifts both pads.
  const pose=rangeAdvance(p,tick<3&&!tape?{}:input,rangeStep),frame=rig.sample(()=>pose,p.time);
  assert(Math.abs(p.x)<=fieldLimit&&Math.abs(p.z)<=fieldLimit&&p.y>=0&&p.y<=28&&p.fuel>=0&&p.fuel<=1);
  record('events',p.history.length);record('speed',p.v);record('alt',p.y);record('adjust',-frame.correction);
  const a=frame.contacts[-1],b=frame.contacts[1];
  record('cross',a.centre.x-b.centre.x);
  for(const s of [-1,1]){
   const c=frame.contacts[s],here=c.sole.clone().applyAxisAngle(up,bodyYaw(p)).add(new T.Vector3(p.x,0,p.z));
   record('penetration',-c.low);record('miss',frame.reach[s]);
   record('ankle',frame.values['ankle'+s]);
   if(prev){
    if(c.stage==='flat'&&prev.contacts[s].stage==='flat')record('slip',here.distanceTo(prevPos[s]));
    // Limit articulation relative to the commanded flight path. Bound the
    // independent root translation as well, including contact frames.
    const dy=p.y-prevY;
    assert(Math.abs(dy)<=38*rangeStep+1e-7);
    for(const joint of ['hip','ankle','wrist']){
     const delta=frame.joints[joint+s].clone().sub(prev.joints[joint+s]);
     delta.y-=dy;
     record(joint+'Step',delta.length());
    }
   }
   prevPos[s]=here;
  }
  if(process.env.TRACE&&mode==='tape'&&ratio===1&&tick%30===0)console.log(tick/120,rangeStatus(p),p.x.toFixed(2),p.z.toFixed(2),p.y.toFixed(2),p.history.length);
  prev=frame;prevY=p.y;
 }
 assert(stats.events<=32&&stats.speed<=70.081);
 assert(stats.penetration<1e-6&&stats.miss<1e-6&&stats.slip<1e-6);
 assert(stats.cross< -2&&stats.ankle<49);
 assert(Math.max(stats.hipStep,stats.ankleStep,stats.wristStep)<.43);
 if(mode==='facing')assert(p.v===0&&p.faceOffset===0&&p.focus===0&&p.glide===0);
 if(mode==='tape')assert(p.landings===2&&stats.alt===28&&p.v===0);
 console.log(rig.profile.id,ratio,mode,Object.keys(stats).map(k=>k+'='+stats[k].toFixed(4)+'@'+worst[k][0]).join(' '));
}
for(const ratio of [1,1.16])for(const mode of ['tape','facing','ground','flight'])measure(ratio,mode);
for(const ratio of [1,1.16])for(const mode of ['ground','flight'])measure(ratio,mode,43,true);
function replay(hz){
 const p=rangeState();
 for(let n=0;n<hz*5;n++){
  const t=n/hz;
  rangeAdvance(p,{forward:t<2?1:0,side:t<1?0:t<2?1:t<3?-1:0,
    turn:t<1?1:0,jump:t===1.5,jumpHeld:t>=1.5&&t<2.5,boost:t===1||t===2,
    run:t<1.5,look:t===2?1:0},1/hz);
 }
 return [p.x,p.z,p.yaw,bodyYaw(p),p.faceRate,p.v,p.fuel,p.landings,p.time,p.history.length];
}
for(const hz of [24,30,60,90,144])assert.deepEqual(replay(hz),replay(120));
{
 const p=rangeState();
 rangeAdvance(p,{side:1,boost:true},.3);
 const burst=p.history[0],start=JSON.stringify(burst);
 assert(burst.type===1&&burst.birth<.01&&p.x>5);
 rangeAdvance(p,{side:-1,boost:true,jump:true},.35);
 assert(p.air&&p.vx<0&&p.history.includes(burst)&&p.history.some(e=>e.type===2));
 rangeAdvance(p,{side:1,boost:true},.39);
 assert(p.history.includes(burst)&&JSON.stringify(burst)===start);
 rangeAdvance(p,{},.6);assert(!p.history.includes(burst));
 rangeAdvance(p,{},3);assert.equal(p.history.length,0);
}
{
 const p=rangeState();
 for(let j=0;j<4;j++)rangeAdvance(p,{boost:true},.26);
 assert(p.boostAge>.24&&p.fuel<.213);
 rangeAdvance(p,{boost:true},.05);assert(p.boostAge>.28&&p.fuel<.213);
 rangeAdvance(p,{},3);assert.equal(p.fuel,1);
 rangeAdvance(p,{forward:1,run:true},12);
 rangeAdvance(p,{forward:1,side:1,run:true},.6);
 assert(p.z===-fieldLimit&&p.vx>8&&p.x>3);
 rangeAdvance(p,{jump:true,jumpHeld:true},2.2);
 assert(p.y===28&&p.air&&p.fuel<.5);
 rangeAdvance(p,{},2.4);assert(!p.air&&p.landings===1);
}
{
 const p=rangeState();
 for(let i=0;i<60*120;i++){
  rangeAdvance(p,{side:i%84>42?1:-1,run:true,boost:true,jump:true,jumpHeld:i%120<30},rangeStep);
  assert(p.history.length<=32);
 }
}
console.log('Rate independence, steering, smoke continuity, energy limit and boundary OK');

// A short hop and an inertia jump have distinct envelopes. Measure from
// liftoff to the first contact, without counting the ground dash.
function arc(kind,steer=0,hz=120){
 const p=rangeState(),dt=1/hz;
 let height=0,origin=null,mode,entry;
 for(let n=0;n<hz*4;n++){
  const t=n*dt,first=n===hz/2;
  const input={jump:first,run:t<.5&&kind==='slide',
   forward:t<.5?(kind==='float'?0:kind==='normal'?.5:1):steer,
   side:t<.5&&kind==='float'?1:0,evade:kind==='float'&&n===hz/3,
   boost:kind==='boost'&&n===hz/3};
  rangeAdvance(p,input,dt);
  if(p.air&&!origin){origin=[p.x,p.z];mode=p.arc;entry=p.v}
  height=Math.max(height,p.y);
  if(p.landings){
   assert(origin);
   return {kind,mode,height,entry,distance:Math.hypot(p.x-origin[0],p.z-origin[1])};
  }
 }
 throw Error('Did not land');
}
const hop=arc('float'),leap=arc('normal'),slide=arc('slide'),dash=arc('boost');
assert(hop.mode==='float'&&hop.height>5.15&&hop.height<5.18&&hop.distance>23);
assert(!leap.mode&&slide.mode==='coast'&&dash.mode==='coast');
assert(slide.distance>leap.distance*2&&dash.distance>slide.distance*1.55);
assert(arc('boost',-1).distance<dash.distance*.7);
console.table([hop,leap,slide,dash]);
for(const hz of [24,30,60,90,120,144]){
 const p=rangeState();
 for(let n=0;n<hz*3;n++){
  rangeAdvance(p,{side:n<hz/2?1:-1,evade:n===0||n===hz/2,jump:n===hz/6||n===hz*2/3},1/hz);
  if(n===hz-1)assert(p.arc==='float'&&p.y>1.5&&p.vx< -5&&p.landings===0);
 }
 assert(p.landings===1);
 if(hz===24)globalThis.reference=[p.x,p.z,p.time,p.fuel,p.landings];
 assert.deepEqual([p.x,p.z,p.time,p.fuel,p.landings],globalThis.reference);
}
{
 const p=rangeState();
 rangeAdvance(p,{evade:true,side:1},.32);
 rangeAdvance(p,{jump:true},.13);
 assert(p.air&&p.arc!=='float');
 const empty=rangeState();empty.fuel=.03;empty.refill=1;
 rangeAdvance(empty,{evade:true,side:-1},.2);
 assert(!empty.stepOpen&&empty.fuel===.03);
}
// Hover at every ground speed, with both soles released and no footfall events.
for(const input of [{side:1},{side:-1},{forward:1},{forward:-1},{side:1,forward:1},{side:.5,forward:0}]){
 const p=rangeState();
 rangeAdvance(p,input,1.2);
 assert.equal(rangeStatus(p),'hover');
 assert(Math.abs(p.v-(input.side===.5?6:12))<1e-6&&p.stepCount===0&&p.fuel===1);
 for(const s of [-1,1])assert(p.pose.targets[s].lift>.06&&p.pose.targets[s].stage==='swing');
 rangeAdvance(p,{...input,side:0,forward:1,run:true},.65);
 assert(p.v===16&&rangeStatus(p)==='glide'&&p.stepCount===0);
 rangeAdvance(p,{},1);
 for(const s of [-1,1])assert.equal(p.pose.targets[s].stage,'flat');
 assert.equal(p.v,0);
}
for(const hz of [24,30,60,90,120,144]){
 const p=rangeState();
 rangeAdvance(p,{evade:true,side:1},1/hz);
 rangeAdvance(p,{},1-1/hz);
 assert(p.v===0&&p.x>28.23&&p.x<28.25);
}
{
 const p=rangeState();p.fuel=0;
 rangeAdvance(p,{},.6);assert(p.fuel>.98&&p.fuel<1);
 rangeAdvance(p,{},rangeStep);assert.equal(p.fuel,1);
 rangeAdvance(p,{boost:true},.45);assert(p.fuel<1);
 rangeAdvance(p,{},rangeStep);assert.equal(p.fuel,1);
}
console.log('Hover, step distance, full recovery and single boost recharge OK');
// Holding feeds the original engine with no pulsed launches, including
// during a jump. A spent tank must recharge without a surprise restart.
function runHeld(hz){
 const p=rangeState();
 for(let i=0;i<hz*2;i++){
  rangeAdvance(p,{boost:i===0,boostHeld:true,forward:1,turn:i>=hz/2&&i<hz?1:0,jump:i===hz/2},1/hz);
  assert(p.history.length<=32&&p.fuel>=0&&p.v<64.01);
  if(i>=hz/2)assert(p.sustain&&Math.abs(p.v-58)<.0001);
  assert(p.history.filter(e=>e.type===1&&e.power===1).length<=1);
 }
 assert(p.landings===1&&p.fuel>.62&&p.fuel<.64);
 assert(p.x>30&&p.boostAge>1.98);
 rangeAdvance(p,{},.13);assert(!p.sustain&&p.v<51&&p.history.length>0);
 return [p.x,p.z,p.y,p.v,p.time,p.fuel,p.landings,p.history.length];
}
const heldRun=runHeld(120);
for(const hz of [24,30,60,90,144])assert.deepEqual(runHeld(hz),heldRun);
{
 const p=rangeState();
 let start=null,empty=null,full=null;
 for(let i=0;i<120*11;i++){
  rangeAdvance(p,{boost:i===0,boostHeld:true},rangeStep);
  if(p.sustain&&!start)start=p.time;
  if(p.fuel===0&&!empty)empty=p.time;
  if(empty&&p.fuel===1&&!full)full=p.time;
  if(empty&&p.time>empty)assert(!p.sustain);
 }
 assert(start>.31&&start<.32&&empty>8.59&&empty<8.62&&full>empty&&full-empty<.8);
 assert(p.fuel===1&&p.v===0&&p.boostAge>10.9);
 assert(p.history.every(e=>p.time-e.birth<e.life));
 rangeAdvance(p,{boostHeld:true},.4);assert.equal(p.history.length,0);
 console.log('Hold transition, empty, recharged, resting displacement',start,empty,full,43-p.z);
}
{
 const p=rangeState();
 rangeAdvance(p,{side:-1,boost:true,boostHeld:true},.62);
 const ign=p.history.find(e=>e.power===1&&e.type===1);
 rangeAdvance(p,{evade:true,side:1,boostHeld:true},.13);
 assert(p.stepOpen&&!p.sustain&&p.vx>23);
 rangeAdvance(p,{jump:true,boostHeld:true},.14);
 assert(p.arc==='float'&&!p.sustain&&p.vx>20&&p.history.includes(ign));
 rangeAdvance(p,{boostHeld:true,side:1},.185);assert(p.sustain&&p.vx>35);
 rangeAdvance(p,{},.1);assert(!p.sustain&&p.vx>20&&p.y>1);
}
console.log('Hold / coast, energy depletion, step cancel and thrust resumption OK');

// The end distance includes the longer neutral glide. Use the same
// point, no walls and no further direction.
for(const [action,previous] of [['evade',28.242],['boost',36.493]]){
 for(const hz of [24,30,60,90,120,144]){
  const p=rangeState();
  rangeAdvance(p,{side:1,[action]:true},1/hz);
  rangeAdvance(p,{},1.2-1/hz);
  assert(Math.abs(p.x-previous)<.003&&p.v===0&&!p.autoJet);
 }
}
// A full tank now lasts beyond the length of the deck. The fence stops translation.
{
 const p=rangeState();p.z=100;
 rangeAdvance(p,{boost:true,boostHeld:true},4);
 assert(Math.abs(p.z+fieldLimit)<.005&&p.sustain&&p.v<1e-8);
 console.log('Fence with cruise held',100-p.z);
}
for(const hz of [24,30,60,90,120,144]){
 const p=rangeState();
 for(let n=0;n<hz*2;n++){
  rangeAdvance(p,{side:1,evade:n===0},1/hz);
  if(n<hz*.25)assert(!p.sustain);
  if(n>hz*.36)assert(p.sustain&&p.autoJet&&!p.stepOpen);
 }
 assert(p.history.every(e=>e.type!==1||e.power!==1));
 rangeAdvance(p,{},1);assert(!p.sustain&&!p.autoJet&&p.v===0);
}
for(const sign of [1,-1]){
 const p=rangeState(5.624,0);
 rangeAdvance(p,{side:sign,evade:true},.26);
 rangeAdvance(p,{side:sign,jump:true},.41);
 assert(p.air&&p.arc==='float'&&!p.sustain&&!p.autoJet);
 const s=rangeState();
 rangeAdvance(s,{side:sign,evade:true},.12);
 rangeAdvance(s,{},.055);
 rangeAdvance(s,{side:sign},.4);
 assert(!s.autoJet&&!s.sustain&&s.fuel===1);
 const a=rangeState(5.624,0);
 rangeAdvance(a,{evade:true,side:sign,evadeHeld:true},.28);
 rangeAdvance(a,{evadeHeld:true},.15);
 assert(a.autoJet&&a.sustain&&Math.abs(a.v-58)<.001);
 rangeAdvance(a,{boost:true,boostHeld:true},.065);
 assert(a.sustain&&!a.autoJet&&a.fuel>.82&&a.boost<=0);
 rangeAdvance(a,{},.09);assert(!a.sustain);
 const b=rangeState(5.624,0);
 rangeAdvance(b,{side:sign,evade:true},.267);
 rangeAdvance(b,{side:-sign,evade:true},.095);
 assert(b.stepOpen&&!b.sustain&&b.stepAge<.1);
 rangeAdvance(b,{side:-sign},.39);
 assert(b.autoJet&&b.sustain);
 rangeAdvance(b,{side:-sign},10.3);
 assert(!b.autoJet&&!b.sustain&&b.fuel===1);
}
console.log('Distance scale, hold sources, direction release, late float, transfer and exhaustion OK');

// Compare vertical curves at exact fixed ticks, independent of horizontal input.
function verticalTrial(mode,hz,fastAir){
 const p=rangeState(5.624,0);
 p.fastAir=fastAir;
 let peak=0,airborne=0,down=0,first=null,one=null,up=0,heightAfterRelight=0;
 const wait=hz/2;
 for(let f=0;f<6*hz;f++){
  const n=f-wait,move=mode==='float'||mode==='coast';
  const hold=mode==='full'&&n>=0&&n<2*hz||mode==='long'&&n>=0&&n<hz||
             mode==='relight'&&n>=hz&&n<hz*1.5;
  rangeAdvance(p,{side:move?1:0,evade:mode==='float'&&n===-hz/6,
    boost:mode==='coast'&&n===-hz/6,jump:n===0,jumpHeld:hold},1/hz);
  assert(p.y>=0&&p.y<=28&&p.fuel>=0&&p.fuel<=1);
  if(n===hz-1)one=p.y;
  if(n===hz*1.5-1)heightAfterRelight=p.y;
  if(p.air){
   first??=p.arc;
   airborne+=1/hz;
  }
  peak=Math.max(peak,p.y);down=Math.min(down,p.vy);up=Math.max(up,p.vy);
 }
 assert(p.y===0&&p.landings===1&&p.vy===0&&!p.air);
 assert(up<(fastAir?28.01:23.81)&&down>=-38);
 if(mode==='tap'||mode==='coast')assert(Math.abs(peak-7.315)<.02&&Math.abs(airborne-1.233)<.05);
 if(mode==='float')assert(first==='float'&&Math.abs(peak-5.162)<.02&&Math.abs(airborne-1.183)<.05);
 if(mode==='coast')assert(first==='coast');
 if(mode==='long')assert(Math.abs(one-(fastAir?22.198:17.181))<.01&&Math.abs(peak-(fastAir?28:22.207))<.02);
 if(mode==='full')assert(peak===28&&Math.abs(one-(fastAir?22.198:17.181))<.01);
 if(mode==='relight')assert(heightAfterRelight>one+2);
 return [one,peak.toFixed(2),airborne.toFixed(3),up,down];
}
for(const fast of [false,true])for(const mode of ['tap','coast','float','long','full','relight']){
 for(const hz of [24,30,60,90,144])verticalTrial(mode,hz,fast);
 console.log('Vertical trial',fast,mode,verticalTrial(mode,120,fast));
}

// Repeat the same 0.30 s step with and without the new air tuning.
{
 const unit=fastAir=>Object.assign(rangeState(5.624,-1),{fastAir});
 const advance=(p,input,n)=>rangeAdvance(p,input,n*rangeStep);
 const near=(v,goal)=>assert(Math.abs(v-goal)<.015,v+' vs '+goal);
 for(const fastAir of [false,true]){
  for(const air of [false,true]){
   const p=unit(fastAir);
   if(air)advance(p,{jump:true,jumpHeld:true},66);
   advance(p,{side:1,evade:true,attackHeld:true},13);
   near(p.v,fastAir&&air?70.08:58.4);
   advance(p,{side:1,attackHeld:true},23);
   near(Math.abs(p.x),air?(fastAir?17.89:14.89):14.79);
   assert(!p.sustain);
   advance(p,{side:1,attackHeld:true},1);
   assert(p.autoJet&&p.sustain);
   near(p.v,air?(fastAir?56.89:47.23):43.63);
  }
  const coast=unit(fastAir);
  advance(coast,{boost:true,boostHeld:true,side:1},65);
  advance(coast,{jump:true,jumpHeld:true},7);
  advance(coast,{jumpHeld:true},60);near(coast.v,fastAir?52.39:46.61);
  const hop=unit(fastAir);
  advance(hop,{side:1,evade:true},15);advance(hop,{jump:true},1);
  assert.equal(hop.arc,'float');near(hop.v,fastAir?50.86:38.84);
 }
 console.log('Ground step unchanged, air pace, transfer tick, boost carry and float exit OK');
}
