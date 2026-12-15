// Run the same flight controller and equipment sockets as the single-file build.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring impact rival kinematics rig-at12 kit wreck detonation impact-view';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const lab={};
const {burstPosition,burstPaths,rivalClouds,makeSpall,rivalCentre,rivalResultDelay,rangeState,rangeAdvance,rangeStep,openDrill,openDuel,openRival,aceInfo,classicRivalTape,rivalTape,strikeRival,breakLinks,rivalOpening,
 kiteLive,kiteRange,at12Profile,createBiped,attachKit,pulseSocket,dorsalSocket,shoulderSocket}
 =vm.runInNewContext(source+'\n;({burstPosition,burstPaths,rivalClouds,makeSpall,rivalCentre,rivalResultDelay,rangeState,rangeAdvance,rangeStep,openDrill,openDuel,openRival,aceInfo,classicRivalTape,rivalTape,strikeRival,breakLinks,rivalOpening,kiteLive,kiteRange,at12Profile,createBiped,attachKit,pulseSocket,dorsalSocket,shoulderSocket})',{T,lab,cockpit:{motion:true}});
function create(slim=true,ratio=1.16){
 const rig=lab.rig=createBiped(T,at12Profile(ratio,slim)),p=rangeState(rig.profile.scale,0,slim);
 p.autoFocus=true;p.socket=pulseSocket;p.backSocket=dorsalSocket;p.auxSocket=shoulderSocket;attachKit(p);
 openDrill(p);
 return p;
}
const step=(p,n,input={})=>rangeAdvance(p,input,n*rangeStep);
// Retain all pre-1.23 frame-specific regressions with the original opponent.
function sortie(s=true,r=1.16){
 const p=create(s,r);
 openDuel(p);openRival(p,true,false);return p;
}
{
 const p=sortie(),a=p.ace,e=a.unit;
 assert.equal(p.focus,0);assert(kiteLive(p,0)&&!kiteLive(p,1)&&!kiteLive(p,2));
 assert.equal(p.duel.pilots.length,0);
 assert.equal(e.rig.profile.slim,true);
 assert.notEqual(e.rig,lab.rig);
 assert.notEqual(e.duel,p.duel);
 // Actual incoming hits trigger delayed decisions. Merely pressing fire
 // does not make the computer change direction before a round arrives.
 step(p,77);p.duel.next=60;
 assert(!a.evades&&e.fuel===1&&e.stepCount===0);
 strikeRival(p,'pulse',1,1);
 const gap=a.react-p.time;
 assert(gap>=.21&&gap<=.2751);
 step(p,24);assert.equal(e.stepCount,0);
 step(p,11);assert.equal(e.stepCount,1);assert(e.fuel<1);
 step(p,20);assert.equal(e.arc,'float');assert.equal(a.evades,1);
 step(p,361);assert(e.duel.shield===60);
 assert.equal(p.duel.shield,60);
 console.log('Independent S, delayed reaction, EN charge and float OK');
}
{
 const p=sortie(),e=p.ace.unit;
 p.duel.next=60;
 step(p,140);strikeRival(p,'beam',18,1);
 assert.equal(e.duel.shield,42);
 step(p,350);assert(!e.duel.regen&&e.duel.shield===42);
 step(p,70);assert(e.duel.regen&&e.duel.shield>49&&e.duel.shield<50);
 step(p,100);assert.equal(e.duel.shield,60);
 const bag=[{birth:0},{birth:p.time+.2},{birth:0,near:true},{birth:0,hit:true}];
 p.combat.wings=bag;
 breakLinks(p);
 assert(bag[0].lost&&bag.slice(1).every(b=>!b.lost));
 const last=bag[0].lost;e.z+=8;breakLinks(p);assert.equal(last,bag[0].lost);
 assert.equal(p.ace.cutLinks,1);
 console.log('3 s regen and severed/queued guidance OK');
}
{
 const p=sortie(),d=p.duel,e=p.ace.unit;
 step(p,220);assert.equal(d.bolts.length,2);
 step(p,1,{evade:true,stepSide:-1});assert.equal(d.cutBolts,2);
 assert(d.bolts.every(b=>!b.guided));
 step(p,122);assert.equal(d.contacts,0);
 assert.equal(p.focus,0);
 // Cancel the wind-up by collapsing the opponent's shield.
 while(!d.warning&&p.time<5)step(p,1);
 assert(d.warning);
 strikeRival(p,'beam',60,1);
 assert(!d.warning&&e.duel.shield===0&&rivalOpening(p));
 strikeRival(p,'heavy',32,-1);assert.equal(e.duel.hp,72);
 assert.equal(p.ace.counters,1);
 step(p,142);assert(!rivalOpening(p));
 assert.equal(p.ace.beams,0);
 console.log('Lock maintained, actual bolts cut, SH break interrupts, counter window OK');
}
{
 const p=sortie();
 step(p,500);assert.equal(p.ace.beams,1);
 assert(!rivalOpening(p));assert.equal(p.duel.shield,0);
 step(p,59);assert(rivalOpening(p));
 step(p,178);assert.equal(p.duel.warning.kind,'slash');
 step(p,22);step(p,1,{evade:true,stepSide:1});
 assert(p.duel.warning.cut);
 step(p,137);assert.equal(p.duel.hp,120);
 assert.equal(p.impact.stops,0);assert.equal(p.ace.unit.impact.stops,0);
 assert.equal(p.ace.swings,1);assert.equal(p.duel.cutCount,1);
 console.log('No early counter on active beam, step beats committed slash OK');
}
let verdict;
for(const hz of [24,60,120,144]){
 const p=sortie();
 for(let frame=0;frame<hz*18;frame++)rangeAdvance(p,{},1/hz);
 const info=aceInfo(p);
 assert.equal(info.result,'loss');
 assert(info.shots&&info.beams&&info.slashes&&info.floats&&info.boosts);
 assert.equal(p.duel.hp,0);
 if(verdict)assert.deepEqual(info,verdict);
 verdict=info;
 step(p,100,{attack:true,boost:true});assert.deepEqual(aceInfo(p),info);
 console.log(hz+' Hz', info.result, info.finish.toFixed(3)+' s, one verdict');
}
{
 const p=sortie(),d=p.duel;
 let coast=false;
 for(let n=0;n<1740;n++){
  step(p,1,classicRivalTape(n));
  const e=p.ace.unit;
  if(e.arc==='coast')coast=true;
  assert(e.fuel>=0&&e.fuel<=1&&e.duel.shield>=0&&e.duel.shield<=60);
  assert(Math.abs(e.time-p.time)<1e-7);
 }
 const a=aceInfo(p);
 assert(coast&&a.steps&&a.floats&&a.reactions&&a.cutLinks);
 assert.equal(a.result,'win');assert.equal(p.arena.kills,1);
 assert.equal(a.counters,2);assert.equal(d.cutCount,3);
 assert.equal(d.contacts,1);assert.equal(p.combat.cutHits,5);
 assert(a.finish>12&&a.finish<13&&p.arena.lastBlast>a.finish);
 assert.equal(d.hp,120);assert.equal(a.hp,0);
 console.log('Tape',a.finish.toFixed(3)+' s,',a.result,'/',a.counters,'counters,',a.cutLinks,'lost links');
}
{
 const p=sortie(),e=p.ace.unit;
 step(p,1);
 strikeRival(p,'beam',60,1);
 assert.equal(e.duel.hp,120);
 assert(e.impact.hit.broken&&!e.impact.hit.hull);
 assert.equal(e.impact.hit.travel,0);assert.equal(e.impact.scars.length,0);
 assert.equal(e.impact.stops,0);
 step(p,12);assert.equal(e.impact.travel,0);
 strikeRival(p,'heavy',32,1);
 const k=e.impact,pose=p.pose,other=e.pose;
 assert.equal(k.scars.length,1);
 step(p,9);assert.equal(p.pose,pose);assert.equal(e.pose,other);
 step(p,1);assert.notEqual(p.pose,pose);assert.notEqual(e.pose,other);
 step(p,42);assert(Math.abs(k.travel-3.65)<1e-5);
 step(p,158);assert(!k.events.length&&k.scars.length===1);
 console.log('Exact SH depletion, nine-tick brace and single knockback OK');
}
for(const hit of [946,973]){
 const p=sortie(),e=p.ace.unit;
 for(let i=0;i<hit;i++)step(p,1,classicRivalTape(i));
 assert(p.impact.hold&&e.impact.hold);
 const en=p.fuel,steps=p.stepCount;
 step(p,1,{evade:true,stepSide:1});
 assert.equal(p.stepCount,steps+1);assert(p.fuel<en);
 assert(!p.impact.hold&&e.impact.hold);
 console.log('Step on first tick after',hit===946?'giving':'receiving','a slash OK');
}
for(const mode of ['enhanced','legacy','motionOff']){
 const p=sortie(),e=p.ace.unit;
 p.impact.enabled=e.impact.enabled=mode!=='legacy';
 p.ace.slow=mode!=='motionOff';
 const holds=[];
 let minimum=1,peak=0;
 for(let i=0;i<1896;i++){
  const prior=p.impact.stops;
  step(p,1,classicRivalTape(i));
  if(p.impact.rate<1)assert(p.ace.result);
  if(p.impact.stops>prior)holds.push(Math.round((p.impact.hold.until-p.time)/rangeStep));
  minimum=Math.min(minimum,p.impact.rate);
  peak=Math.max(peak,p.impact.events.length+e.impact.events.length);
  assert(e.impact.scars.length<=3&&p.impact.scars.length<=3);
 }
 assert.equal(p.ace.result,'win');assert.equal(p.arena.kills,1);
 assert.equal(p.ace.counters,2);assert.equal(p.impact.stops,e.impact.stops);
 assert.deepEqual(holds,mode==='legacy'?[]:[9,9,9,4,4,7]);
 assert.equal(minimum,mode==='enhanced'?.31:1);
 assert(peak<26);
 assert.equal(e.impact.off,mode==='legacy'?0:2);
 assert.equal(p.impact.scars.length,0);
 console.log(mode,'peak events',peak,'speed floor',minimum,'finish',p.ace.finish.toFixed(3));
}
// Same input sequence and tick clock. Compare the new finish with the
// previous effect; the KO time, number of contacts and counters must match.
{
 const p=sortie(),enamel=new T.Group(),debris=makeSpall(enamel);
 let pose,checked=false;
 for(let i=0;i<1992;i++){
  step(p,1,classicRivalTape(i));
  const a=p.ace,k=a.burst;
  if(!k)continue;
  assert(a.result==='win'&&k.birth-a.finish>=.55);
  const u=p.time-k.birth;
  assert.equal(rivalCentre(p,p.time).x,k.x);
  assert.equal(rivalCentre(p,p.time).z,k.z);
  if(u<rangeStep){
   assert.equal(p.arena.events.filter(h=>h.kind==='blast').length,1);
   const pieces=burstPaths(k);
   assert.equal(pieces.length,10);
   const points=()=>pieces.map(d=>burstPosition(d,.38,new T.Vector3()).toArray());
   pose=points();
   for(const d of pieces)for(const age of [0,.21,.39,.9,1.3,1.94]){
    const pos=burstPosition(d,age,new T.Vector3());
    assert(pos.y>=0&&Number.isFinite(pos.length()));
   }
   for(const d of pieces)burstPosition(d,1.18,new T.Vector3());
   assert.deepEqual(points(),pose);
   assert.equal(rivalResultDelay(p),1.46);
  }
  if(u>.44&&u<.44+rangeStep){
   const density=[];
   rivalClouds(k,u,(...point)=>density.push(point),true,true);
   assert(density.length<=92&&density.length>=42&&density.flat().every(Number.isFinite));
   // Older cut fragments continue to fall through the detonation.
   debris({...p,arena:{events:[]}});
   const previous=enamel.children[0].count;
   debris(p);
   assert.equal(enamel.children[0].count-previous,87);
   a.fullBurst=false;debris(p);
   assert.equal(enamel.children[0].count-previous,29);
   assert.equal(rivalResultDelay(p),.83);
   a.fullBurst=true;
   checked=true;
   console.log('Detonation',density.length,'billboards, 87 vs. 29 plates, 10 detached sections');
  }
 }
 debris(p);
 assert(checked&&pose&&p.ace.finish>12&&p.arena.kills===1&&p.ace.counters===2);
 assert.equal(enamel.children[0].count,0);
 assert(!p.arena.events.length);
 const f=sortie();
 assert(!f.ace.burst);
 debris(f);assert.equal(enamel.children[0].count,0);
 console.log('Blast anchor, analytic trajectories, impact cleanup and restart OK');
}
if(process.argv.includes('--balance')){
 for(const mode of ['held','stepFire','rush']){
  const p=sortie(),d=p.duel;
  for(let i=0;i<120*40&&!p.ace.result;i++){
   const evade=d.warning&&!d.warning.cut&&p.time-d.warning.birth>d.warning.duration-.21;
   step(p,1,mode==='held'?{attackHeld:true}:mode==='stepFire'?{attackHeld:i%291<245,evade,stepSide:i%2?1:-1}:
    {forward:1,boost:i%120===0,attack:i%27===14});
  }
  const a=aceInfo(p);
  console.log(mode,a.finish.toFixed(3)+' s',a.result,'pilot HP',Math.ceil(d.hp),'rival HP',a.hp);
  assert.equal(a.result,mode==='held'?'loss':'win');
 }
}

// v1.23: do not prescribe a move to the opponent. All inputs are for AT–12.
function tactical(){
 const p=create();openDuel(p);openRival(p);
 assert.equal(aceInfo(p).ai,'tactical');
 return p;
}
{
 const near=tactical(),enemy=near.ace.unit;
 step(near,1,{boost:true,forward:1});step(near,75,{forward:1});
 assert.equal(aceInfo(near).mode,'peel');
 assert(enemy.stepOpen&&enemy.fuel<1);
 const far=tactical(),e=far.ace.unit;
 far.z=100;
 step(far,72);assert.equal(aceInfo(far).mode,'pursuit');
 assert(e.boost>0&&e.fuel<1);
 step(far,33);assert(e.arc==='coast'&&e.air);
 const drained=tactical(),machine=drained.ace.unit;
 machine.fuel=.23;machine.refill=.26;
 step(drained,44);
 assert.equal(drained.ace.stage,'cool');
 assert.equal(machine.stepCount,0);
 assert(kiteRange(drained,0)>29);
 step(drained,62);assert(!machine.cpu.plan.rest&&machine.fuel>.8);
 assert.equal(aceInfo(drained).rests,1);
 console.log('Peel from rush, distant boost jump, low EN separation and ground recovery OK');
}
{
 const p=tactical(),a=p.ace,d=p.duel,e=a.unit,s=e.cpu.plan;
 // The same unobserved taps that a player could enter between samples
 // cannot change course or consume enemy energy.
 step(p,77);d.next=60;
 step(p,1,{attackHeld:true});assert(!a.evades&&!e.stepCount);
 strikeRival(p,'pulse',1,1);
 assert(a.react-p.time>=.21&&a.react-p.time<=.276);
 step(p,23);assert.equal(e.stepCount,0);
 step(p,12);assert.equal(e.stepCount,1);
 step(p,18);assert.equal(e.arc,'float');
 // Committed warning and the queued return are both stopped on break.
 s.echo=true;d.warning={id:0,kind:'salvo',birth:p.time,duration:.63};
 strikeRival(p,'beam',60,1);
 assert(!s.echo&&!d.warning&&rivalOpening(p));
 const before=e.duel.hp;
 strikeRival(p,'pulse',180,1);
 assert(e.duel.hp<before&&aceInfo(p).overdrive);
 const hot=s.hot;step(p,80);assert.equal(a.stage,'broken');
 assert(!d.warning&&a.breaks===1);
 strikeRival(p,'pulse',1,1);assert.equal(s.hot,hot);
 assert(!aceInfo(tactical()).overdrive);
 console.log('Delayed reaction, interruption, one ignition and clean rematch OK');
}
{
 const p=tactical(),d=p.duel,a=p.ace;
 let first,second;
 // Cut wave one in flight. Verify the new selection starts at its
 // own cue, then cut the second cue before launch.
 for(let n=0;n<1660&&!second;n++){
  if(!first&&a.unit.cpu.plan.echo&&d.bolts.some(b=>b.guided&&!b.end)){
   first=d.bolts.filter(b=>b.guided&&!b.end);
   step(p,1,{evade:true,stepSide:1});continue;
  }
  if(first)assert(first.every(b=>!b.guided));
  if(first&&d.warning?.echo){
   const w=d.warning;
   assert(!w.cut&&w.birth-first[0].birth>=.43&&w.duration>=.55);
   step(p,10);step(p,1,{evade:true,stepSide:-1});
   assert(w.cut);
   const at={...w.aim};
   step(p,60);
   second=d.bolts.filter(b=>b.birth>w.birth);
   assert(second.length===2&&second.every(b=>!b.guided&&b.rise<2));
   assert(second.every(b=>b.goal.x===at.x&&b.goal.z===at.z));
  }
  step(p,1);
 }
 assert(first&&second&&a.unit.cpu.plan.echoes===1);
 console.log('Independent warnings and permanent sever on both moving volleys OK');
}
let ending;
for(const hz of [24,60,120,144]){
 const p=tactical();
 for(let k=0;k<18*hz;k++)rangeAdvance(p,{},1/hz);
 const verdict=aceInfo(p);
 assert.equal(verdict.result,'loss');
 assert(verdict.shots&&verdict.beams&&verdict.slashes&&verdict.echoes&&verdict.dives);
 if(ending)assert.deepEqual(verdict,ending);
 ending=verdict;
}
console.log('24/60/120/144 Hz identical tactical verdict',ending.finish.toFixed(3));
{
 const p=tactical(),a=p.ace,e=a.unit,d=p.duel,s=e.cpu.plan;
 let air=0,pass=0,peak=0,turn=0,bank=0,dive=0,wings=0;
 let shot,slash;
 for(let i=0;i<2136;i++){
  step(p,1,rivalTape(i));
  if(!a.result&&e.air)air++;
  if(e.y>3&&p.y>3)pass++;
  peak=Math.max(peak,e.y);turn=Math.max(turn,Math.abs(s.bank));
  bank=Math.min(bank,s.bank);dive=Math.max(dive,s.pitch);wings=Math.max(wings,s.wakes.length);
  if(a.slash){slash=a.slash;assert(slash.cut)}
  if(d.warning?.echo)shot=d.warning;
  assert(e.fuel>=0&&e.fuel<=1&&e.y>=0&&e.y<=28);
  assert([e.x,e.z,e.yaw,...e.pose.pelvisAngles,e.pose.targets[-1].lift,e.pose.targets[1].lift].every(Number.isFinite));
  assert(Math.abs(e.time-p.time)<1e-7);
 }
 assert(air>780&&pass>310&&peak>15&&turn>.88&&bank<-.88&&dive>.8);
 assert(wings>6&&wings<=10&&!s.wakes.length);
 assert(s.departures&&s.dives&&s.passes&&s.pushes&&s.echoes&&shot&&slash&&!slash.hit);
 assert(s.hot>9&&s.hot<10&&a.counters===2&&a.burst&&a.result==='win');
 assert(Math.abs(a.finish-1688/120)<1e-6&&d.cutCount===4&&p.arena.kills===1);
 console.log('Tactical tape',a.finish.toFixed(3),'s, 4 cuts, 2 counters. Enemy / simultaneous air ticks',air,pass);
}
if(process.argv.includes('--balance')){
 for(const mode of ['held','stepFire','rush','climb']){
  const p=tactical(),d=p.duel;
  let coast=false,high=0;
  for(let i=0;i<120*40&&!p.ace.result;i++){
   const evade=d.warning&&!d.warning.cut&&p.time-d.warning.birth>d.warning.duration-.21;
   step(p,1,mode==='held'?{attackHeld:true}:mode==='stepFire'?{attackHeld:i%291<245,evade,stepSide:i%2?1:-1}:
    mode==='rush'?{forward:1,boost:i%120===0,attack:i%27===14}:
    {jump:i%316===10,jumpHeld:i%316<172,forward:-.7,boost:i%316===53});
   const e=p.ace.unit;
   coast||=e.arc==='coast';high=Math.max(high,e.y);
  }
  const a=aceInfo(p);
  console.log('Tactical',mode,a.finish.toFixed(3),a.result,Math.ceil(d.hp),a.hp,'max altitude',high.toFixed(2),'rests',a.rests);
  if(mode==='climb'){assert(coast&&high>17&&a.rests>0);continue}
  assert.equal(a.result,mode==='held'?'loss':'win');
 }
}
